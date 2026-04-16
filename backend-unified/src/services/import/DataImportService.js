import prisma from "../../utils/prisma.js";
import { createId } from '@paralleldrive/cuid2';

const GST_REGISTRATION_TYPES = [
    "Regular", "Composition", "Unregistered",
    "Consumer", "Overseas", "SEZ", "UIN"
];

// Prisma enum values (must match schema.prisma exactly)
const INVOICE_STATUS_MAP = {
    'unpaid': 'Unpaid', 'paid': 'Paid', 'partiallypaid': 'PartiallyPaid',
    'draft': 'draft', 'sent': 'sent', 'proforma': 'Proforma',
    'partially paid': 'PartiallyPaid', 'partial': 'PartiallyPaid',
    'overdue': 'Unpaid', 'pending': 'Unpaid', 'outstanding': 'Unpaid'
};

const SALES_ORDER_STATUS = ['Draft', 'Confirmed', 'Delivered', 'Cancelled', 'Invoiced'];
const PURCHASE_ORDER_STATUS = ['Draft', 'Sent', 'Received', 'Cancelled', 'Billed'];

class DataImportService {
    /**
     * Preview and validate data
     */
    /**
     * Preview and validate data with Deep Scan
     */
    async preview(companyId, source, dataType, data) {
        return await this.deepScan(companyId, dataType, data);
    }

    /**
     * Execute import in a transaction
     */
    async execute(companyId, createdById, source, dataType, data, fileName, options = {}) {
        // 0. Validate createdById exists (Bug Fix #12)
        if (!createdById) {
            throw new Error('createdById is required for import. Please ensure you are logged in.');
        }

        // 1. Concurrency Lock: Prevent multiple concurrent imports for same type/company
        const activeBatch = await prisma.importBatch.findFirst({
            where: { companyId, dataType, status: { startsWith: "processing" } }
        });

        if (activeBatch && !options.force) {
            throw new Error(`An import for ${dataType} is already in progress for this company. Please wait for it to complete.`);
        }

        // 2. Multi-tenant Quota Check
        await this.checkQuotas(companyId, dataType, data.length);

        const batch = await prisma.importBatch.create({
            data: {
                companyId,
                createdById,
                source,
                dataType,
                fileName,
                totalRows: data.length,
                status: "processing"
            }
        });

        // 3. Transaction Grouping (for multi-row invoices/bills)
        const transactionTypes = ['invoices', 'bills', 'sales_orders', 'purchase_orders'];
        let processedData = data;
        if (transactionTypes.includes(dataType)) {
            const normalizedData = data.map(row => this.normalizeRow(row));
            processedData = this.groupRowsByTransaction(normalizedData);
        }

        let successCount = 0;
        let errorCount = 0;
        let skippedCount = 0;
        const errorLog = [];
        const createdIds = [];

        // Per-row error isolation (Bug Fix #8 — one bad row no longer kills the chunk)
        const chunks = this.chunkArray(processedData, 50);
        let processedRowCount = 0;

        for (const chunk of chunks) {
            // Process each row in its own transaction for error isolation
            for (const row of chunk) {
                try {
                    await prisma.$transaction(async (tx) => {
                        const result = await this.importRow(tx, companyId, dataType, row, { ...options, createdById });
                        if (result.skipped) {
                            skippedCount++;
                        } else {
                            successCount++;
                            // Only track IDs of TRULY created records for rollback safety
                            if (result.id && !result.isUpdate) {
                                createdIds.push(result.id);
                            }
                        }
                    });
                } catch (error) {
                    errorCount++;
                    const logRow = Array.isArray(row) ? row[0] : row;
                    const rowName = logRow?.name || logRow?.transactionNumber || logRow?.title || 'Unknown';
                    errorLog.push({
                        row: { name: rowName, ...this._safeRowSummary(logRow) },
                        error: error.message,
                        field: this._extractFieldFromError(error.message)
                    });
                }
            }
            processedRowCount += chunk.length;
            await prisma.importBatch.update({
                where: { id: batch.id },
                data: {
                    status: `processing (${Math.round((processedRowCount / processedData.length) * 100)}%)`
                }
            });
        }

        const completedBatch = await prisma.importBatch.update({
            where: { id: batch.id },
            data: {
                successCount,
                errorCount,
                skippedCount,
                status: errorCount === data.length ? "failed" : "completed",
                errorLog: errorLog.length > 0 ? errorLog : null,
                createdIds,
                completedAt: new Date()
            }
        });

        return completedBatch;
    }

    /**
     * SaaS Multi-tenant Usage Quota Check
     */
    async checkQuotas(companyId, dataType, incomingCount) {
        const subscription = await prisma.subscription.findUnique({
            where: { companyId },
            include: { plan: true }
        });

        if (!subscription || !subscription.plan) return; // Open if no plan (fallback)

        const features = subscription.plan.features || {};
        const model = this.getModelName(dataType);

        // Define limit mapping
        const limitMap = {
            'customers': features.maxCustomers || 5000,
            'vendors': features.maxVendors || 2000,
            'products': features.maxItems || 10000,
            'accounts': features.maxAccounts || 500
        };

        const limit = limitMap[dataType];
        if (!limit) return;

        const currentCount = await prisma[model].count({ where: { companyId } });

        if (currentCount + incomingCount > limit) {
            throw new Error(`Quota Exceeded: Your plan allows up to ${limit} ${dataType}. Current: ${currentCount}, Incoming: ${incomingCount}. Please upgrade your plan.`);
        }
    }

    /**
     * Ensure related entities (Category, Parent Account) belong to the same tenant
     */
    async isValidReference(tx, companyId, modelName, id) {
        if (!id) return true;
        const record = await tx[modelName].findFirst({
            where: { id, companyId },
            select: { id: true }
        });
        return !!record;
    }

    /**
     * Rollback an import batch
     */
    async rollback(companyId, batchId) {
        const batch = await prisma.importBatch.findFirst({
            where: { id: batchId, companyId }
        });

        if (!batch) throw new Error("Batch not found");
        if (batch.status === "rolled_back") throw new Error("Batch already rolled back");

        const model = this.getModelName(batch.dataType);

        // Delete all records created in this batch
        await prisma[model].deleteMany({
            where: {
                id: { in: batch.createdIds },
                companyId
            }
        });

        return await prisma.importBatch.update({
            where: { id: batchId },
            data: { status: "rolled_back" }
        });
    }

    /**
     * Helper: Map internal data type to Prisma model
     */
    getModelName(dataType) {
        const mapping = {
            'customers': 'customer',
            'vendors': 'vendor',
            'products': 'item',
            'accounts': 'account',
            'invoices': 'invoice',
            'sales_orders': 'salesOrder',
            'purchase_orders': 'purchaseOrder',
            'bills': 'vendorBillSubmission',
            'vendor_tds': 'vendor',
            'tds_challans': 'tdsChallan',
            'opening_balances': 'account'
        };
        return mapping[dataType];
    }

    /**
     * Helper: Chunk array for processing
     */
    chunkArray(array, size) {
        const chunks = [];
        for (let i = 0; i < array.length; i += size) {
            chunks.push(array.slice(i, i + size));
        }
        return chunks;
    }

    /**
     * Deep Scan: Comprehensive validation, deduplication check, and readiness score
     */
    async deepScan(companyId, dataType, data) {
        const results = [];
        const internalDuplicates = this._checkInternalDuplicates(dataType, data);

        // Batch check for database conflicts - Optimized to avoid O(N) queries
        let dbConflicts;
        try {
            dbConflicts = await this._checkDatabaseConflictsBatched(companyId, dataType, data);
        } catch (error) {
            console.warn(`[DataImportService] Batched conflict check failed, falling back to sequential: ${error.message}`);
            dbConflicts = await this._checkDatabaseConflicts(companyId, dataType, data);
        }

        for (let i = 0; i < data.length; i++) {
            const rawRow = data[i];
            const row = this.normalizeRow(rawRow);
            const validationResult = this.validateRow(dataType, row);
            const errors = [...validationResult.errors];
            const warnings = [];

            // Add internal duplicate warning
            if (internalDuplicates.has(i)) {
                warnings.push("Duplicate record found within the import file.");
            }

            // Add DB conflict warning/info
            const dbConflict = dbConflicts.get(i);
            if (dbConflict) {
                warnings.push(`Record already exists in the database (${dbConflict.matchField}: ${dbConflict.matchValue}). Will be ${dbConflict.action === 'overwrite' ? 'overwritten' : 'skipped'}.`);
            }

            results.push({
                row,
                errors,
                warnings,
                isValid: errors.length === 0,
                hasConflicts: !!dbConflict || internalDuplicates.has(i)
            });
        }

        const validCount = results.filter(r => r.isValid).length;
        const readinessScore = data.length > 0 ? (validCount / data.length) * 100 : 0;

        return {
            summary: {
                totalRows: data.length,
                validRows: validCount,
                invalidRows: data.length - validCount,
                conflicts: results.filter(r => r.hasConflicts).length,
                readinessScore: Math.round(readinessScore)
            },
            results
        };
    }

    /**
     * Helper: Detect duplicates within the import payload itself
     */
    _checkInternalDuplicates(dataType, data) {
        const seen = new Map();
        const duplicates = new Set();

        data.forEach((row, index) => {
            const key = this._getDedupeKey(dataType, this.normalizeRow(row));
            if (!key) return;

            if (seen.has(key)) {
                duplicates.add(index);
                duplicates.add(seen.get(key));
            } else {
                seen.set(key, index);
            }
        });

        return duplicates;
    }

    /**
     * Helper: Detect conflicts with existing database records (Batched Optimized)
     */
    async _checkDatabaseConflictsBatched(companyId, dataType, data) {
        const conflicts = new Map();
        const model = this.getModelName(dataType);
        if (!model) return conflicts;

        const isTransaction = ['invoices', 'sales_orders', 'purchase_orders', 'bills', 'tds_challans'].includes(dataType.toLowerCase()) ||
            ['invoice', 'salesOrder', 'purchaseOrder', 'bill', 'tdsChallan'].includes(model);

        console.log(`[DataImportService] Conflict check for ${dataType} (Model: ${model}, isTransaction: ${isTransaction})`);

        // Specialized: vendor_tds should behave like vendors for conflict check but with PAN priority
        const effectiveDataType = dataType === 'vendor_tds' ? 'vendors' : dataType;

        // Collect all potential matching values to perform a single batch query
        const identifiers = {
            gstin: new Set(),
            name: new Set(),
            sku: new Set(),
            code: new Set(),
            email: new Set(),
            pan: new Set(),
            transactionNumber: new Set(),
            bsrCode: new Set(),
            challanNumber: new Set()
        };

        data.forEach(rawRow => {
            const row = this.normalizeRow(rawRow);
            if (row.gstin) identifiers.gstin.add(row.gstin);
            if (row.name) identifiers.name.add(row.name);
            if (row.sku) identifiers.sku.add(row.sku);
            if (row.code) identifiers.code.add(row.code);
            if (row.email) identifiers.email.add(row.email);
            if (row.pan) identifiers.pan.add(row.pan);
            if (row.transactionNumber) identifiers.transactionNumber.add(row.transactionNumber.toString());
            if (row.bsrCode) identifiers.bsrCode.add(row.bsrCode.toString());
            if (row.challanNumber) identifiers.challanNumber.add(row.challanNumber.toString());
        });

        // Build a unified OR filter
        const orFilter = [];
        const select = { id: true };

        if (isTransaction) {
            if (identifiers.transactionNumber.size === 0) return conflicts;

            const fieldMap = {
                'invoices': 'invoiceNumber',
                'invoice': 'invoiceNumber',
                'sales_orders': 'orderNumber',
                'salesOrder': 'orderNumber',
                'purchase_orders': 'poNumber',
                'purchaseOrder': 'poNumber',
                'bills': 'billNumber',
                'bill': 'billNumber'
            };

            // Special handling for TDS Challans (uses compound key: bsrCode + challanNumber)
            if (dataType === 'tds_challans') {
                if (identifiers.bsrCode.size === 0 && identifiers.challanNumber.size === 0) return conflicts;
                const challanOrFilter = [];
                if (identifiers.bsrCode.size > 0) challanOrFilter.push({ bsrCode: { in: Array.from(identifiers.bsrCode) } });
                if (identifiers.challanNumber.size > 0) challanOrFilter.push({ challanNumber: { in: Array.from(identifiers.challanNumber) } });
                orFilter.push(...challanOrFilter);
                select.bsrCode = true;
                select.challanNumber = true;
            } else {
                if (identifiers.transactionNumber.size === 0) return conflicts;
                const field = fieldMap[dataType] || fieldMap[model];
                if (!field) return conflicts;
                orFilter.push({ [field]: { in: Array.from(identifiers.transactionNumber) } });
                select[field] = true;
            }
        } else {
            if (identifiers.gstin.size > 0) orFilter.push({ gstin: { in: Array.from(identifiers.gstin) } });
            if (identifiers.name.size > 0) {
                if (dataType === 'products') orFilter.push({ title: { in: Array.from(identifiers.name) } });
                else orFilter.push({ name: { in: Array.from(identifiers.name) } });
            }
            if (identifiers.sku.size > 0 && dataType === 'products') orFilter.push({ sku: { in: Array.from(identifiers.sku) } });
            if (identifiers.code.size > 0 && dataType === 'accounts') orFilter.push({ code: { in: Array.from(identifiers.code) } });
            if (identifiers.email.size > 0 && (dataType === 'customers' || dataType === 'vendors')) orFilter.push({ email: { in: Array.from(identifiers.email) } });
            if (identifiers.pan.size > 0 && (dataType === 'vendors' || dataType === 'vendor_tds')) orFilter.push({ pan: { in: Array.from(identifiers.pan) } });

            if (dataType === 'products') {
                select.title = true;
                select.sku = true;
            } else if (dataType === 'opening_balances') {
                select.name = true; // For accounts
                select.title = true; // For items
            } else {
                if (identifiers.name.size > 0) select.name = true;
                if (dataType === 'accounts') select.code = true;
                if (identifiers.pan.size > 0) select.pan = true;
                else if (identifiers.gstin.size > 0) select.gstin = true; // Customers & Vendors
            }
        }

        if (orFilter.length === 0) return conflicts;

        // Specialized: opening_balances needs to check two models
        if (dataType === 'opening_balances') {
            const [accounts, items] = await Promise.all([
                prisma.account.findMany({ where: { companyId, name: { in: Array.from(identifiers.name) } }, select: { id: true, name: true } }),
                prisma.item.findMany({ where: { companyId, title: { in: Array.from(identifiers.name) } }, select: { id: true, title: true } })
            ]);

            data.forEach((rawRow, index) => {
                const row = this.normalizeRow(rawRow);
                const foundAccount = accounts.find(a => a.name.toLowerCase() === row.name?.toLowerCase());
                const foundItem = items.find(i => i.title.toLowerCase() === row.name?.toLowerCase());

                if (foundAccount || foundItem) {
                    conflicts.set(index, {
                        type: 'update',
                        existing: foundAccount || foundItem,
                        field: 'name'
                    });
                }
            });
            return conflicts;
        }

        const existingRecords = await prisma[model].findMany({
            where: {
                companyId,
                OR: orFilter
            },
            select
        });

        if (existingRecords.length === 0) return conflicts;

        // Map existing records back to row indexes for quick lookup
        const dbMap = new Map();
        existingRecords.forEach(rec => {
            if (rec.gstin) dbMap.set(`gstin:${rec.gstin}`, rec);
            if (rec.name) dbMap.set(`name:${rec.name}`, rec);
            if (rec.title) dbMap.set(`name:${rec.title}`, rec); // Product 'name' maps to 'title' in DB
            if (rec.sku) dbMap.set(`sku:${rec.sku}`, rec);
            if (rec.code) dbMap.set(`code:${rec.code}`, rec);
            if (rec.pan) dbMap.set(`pan:${rec.pan}`, rec);
            // Transactions
            if (rec.invoiceNumber) dbMap.set(`tx:${rec.invoiceNumber}`, rec);
            if (rec.orderNumber) dbMap.set(`tx:${rec.orderNumber}`, rec);
            if (rec.poNumber) dbMap.set(`tx:${rec.poNumber}`, rec);
            if (rec.billNumber) dbMap.set(`tx:${rec.billNumber}`, rec);
            // TDS Challans
            if (rec.bsrCode && rec.challanNumber) dbMap.set(`challan:${rec.bsrCode}-${rec.challanNumber}`, rec);
        });

        // Re-iterate through data to assign conflicts
        data.forEach((rawRow, index) => {
            const row = this.normalizeRow(rawRow);
            let match = null;
            let field = '';

            if (row.transactionNumber && dbMap.has(`tx:${row.transactionNumber}`)) {
                match = dbMap.get(`tx:${row.transactionNumber}`);
                field = 'transactionNumber';
            } else if (!isTransaction && row.gstin && dbMap.has(`gstin:${row.gstin}`)) {
                match = dbMap.get(`gstin:${row.gstin}`);
                field = 'gstin';
            } else if (!isTransaction && row.name && dbMap.has(`name:${row.name}`)) {
                match = dbMap.get(`name:${row.name}`);
                field = 'name';
            } else if (!isTransaction && row.sku && dbMap.has(`sku:${row.sku}`)) {
                match = dbMap.get(`sku:${row.sku}`);
                field = 'sku';
            } else if (!isTransaction && row.code && dbMap.has(`code:${row.code}`)) {
                match = dbMap.get(`code:${row.code}`);
                field = 'code';
            } else if (!isTransaction && row.pan && dbMap.has(`pan:${row.pan}`)) {
                match = dbMap.get(`pan:${row.pan}`);
                field = 'pan';
            } else if (row.bsrCode && row.challanNumber && dbMap.has(`challan:${row.bsrCode}-${row.challanNumber}`)) {
                match = dbMap.get(`challan:${row.bsrCode}-${row.challanNumber}`);
                field = 'challan';
            }

            if (match) {
                conflicts.set(index, {
                    id: match.id,
                    matchField: field === 'transactionNumber' ? 'Number' : field,
                    matchValue: row[field] || row.transactionNumber,
                    action: 'overwrite'
                });
            }
        });

        return conflicts;
    }

    /**
     * Helper: Detect conflicts with existing database records (Sequential Fallback)
     */
    async _checkDatabaseConflicts(companyId, dataType, data) {
        const conflicts = new Map();
        const model = this.getModelName(dataType);

        for (let i = 0; i < data.length; i++) {
            const row = this.normalizeRow(data[i]);
            const dedupeFilter = this._getDedupeFilter(dataType, companyId, row);

            if (Object.keys(dedupeFilter).length === 0) continue;

            const existing = await prisma[model].findFirst({
                where: dedupeFilter,
                select: { id: true }
            });

            if (existing) {
                const filter = dedupeFilter.OR ? dedupeFilter.OR[0] : dedupeFilter;
                const matchField = Object.keys(filter).find(k => k !== 'companyId') || 'Number';

                conflicts.set(i, {
                    id: existing.id,
                    matchField: matchField.replace('invoiceNumber', 'Invoice Number').replace('orderNumber', 'Order Number').replace('poNumber', 'PO Number').replace('billNumber', 'Bill Number'),
                    matchValue: filter[matchField],
                    action: 'overwrite'
                });
            }
        }
        return conflicts;
    }

    /**
     * Helper: Generate a key for internal deduplication
     */
    _getDedupeKey(dataType, row) {
        if (dataType === 'customers' || dataType === 'vendors') return row.gstin || row.email || row.name;
        if (dataType === 'products') return row.sku || row.name;
        if (dataType === 'accounts') return row.code || row.name;
        if (dataType === 'vendor_tds') return row.pan || row.name || row.gstin;
        if (['invoices', 'sales_orders', 'purchase_orders', 'bills'].includes(dataType)) return row.transactionNumber;
        if (dataType === 'tds_challans') return `${row.bsrCode}-${row.challanNumber}`;
        return null;
    }

    /**
     * Helper: Generate a filter for database deduplication
     */
    _getDedupeFilter(dataType, companyId, row) {
        if (dataType === 'customers' || dataType === 'vendors') {
            const or = [];
            if (row.gstin) or.push({ gstin: row.gstin });
            if (row.name) or.push({ name: row.name });
            return { companyId, OR: or.length > 0 ? or : undefined };
        }
        if (dataType === 'products') {
            const or = [];
            if (row.sku) or.push({ sku: row.sku });
            if (row.name) or.push({ title: row.name });
            return { companyId, OR: or.length > 0 ? or : undefined };
        }
        if (dataType === 'accounts') {
            const or = [];
            if (row.code) or.push({ code: row.code });
            if (row.name) or.push({ name: row.name });
            return { companyId, OR: or.length > 0 ? or : undefined };
        }
        // Transactions
        if (dataType === 'invoices') return { companyId, invoiceNumber: row.transactionNumber?.toString() };
        if (dataType === 'sales_orders') return { companyId, orderNumber: row.transactionNumber?.toString() };
        if (dataType === 'purchase_orders') return { companyId, poNumber: row.transactionNumber?.toString() };
        if (dataType === 'bills') return { companyId, billNumber: row.transactionNumber?.toString() };
        if (dataType === 'tds_challans') {
            if (row.bsrCode && row.challanNumber) {
                return { companyId, bsrCode: row.bsrCode.toString(), challanNumber: row.challanNumber.toString() };
            }
            return {};
        }
        if (dataType === 'vendor_tds') {
            const or = [];
            if (row.pan) or.push({ pan: row.pan });
            if (row.name) or.push({ name: row.name });
            return { companyId, OR: or.length > 0 ? or : undefined };
        }

        return {};
    }

    /**
     * Helper: Normalize row keys using strict deterministic mapping
     * Supports: Tally, Zoho Books, Busy, and Generic CSVs
     */
    normalizeRow(row) {
        const FIELD_ALIASES = {
            // Unifying Name Fields
            name: [
                'name', 'title',
                'partyname', 'displayname', 'customername', 'vendorname', // Tally/Zoho
                'ledgername', 'accountname', 'printname', 'mailingname', // Busy/Tally
                'buyername', 'billtoname', 'consigneename', 'contactperson', 'companyname',
                'party', 'ledger', 'firmname', 'company', 'customer', 'vendor', 'account',
                'client', 'cardname', 'customer/vendor' // QuickBooks/SAP B1
            ],

            // Unifying Email Fields
            email: ['email', 'emailaddress', 'emailid', 'buyeremail', 'contactemail', 'primaryemail', 'contactpersonemail'],

            // Unifying Phone Fields
            phone: [
                'phone', 'phonenumber', 'phoneno',
                'mobile', 'mobilenumber', 'mobileno', // Tally: "Mobile No."
                'contactnumber', 'contactno', 'buyerphonenumber', 'workphone', 'primaryphone'
            ],

            // Unifying Tax IDs
            gstin: [
                'gstin', 'gstnumber', 'gstno',
                'gstidentificationnumber', // Zoho
                'gstinuin', // Tally
                'tinno', 'taxid', 'registrationnumber', 'vat', 'uin',
                'taxregno', 'vatregno', 'lictradnum' // SAP B1
            ],

            // Unifying Identifiers
            pan: ['pan', 'pannumber', 'permanentaccountnumber', 'incometaxnumber'],

            // Unifying Address Components
            address: [
                'address', 'addressline1', 'street',
                'billingaddress', 'shippingaddress', // Zoho
                'billtoaddress', 'mailingaddress'
            ],
            city: ['city', 'town', 'cityname', 'billtocity', 'shippingcity'],
            state: [
                'state', 'province', 'region',
                'statename', // Tally
                'placeofsupply', 'billtostate'
            ],
            pincode: [
                'pincode', 'postalcode', 'zipcode', 'zip', 'postal',
                'billtopostalcode', 'shippingpostalcode', 'billingcode', 'shippingcode',
                'billingzipcode', 'shippingzipcode'
            ],
            country: ['country', 'billtocountry', 'shippingcountry', 'billingcountry'],
            placeOfSupply: ['placeofsupply', 'pos', 'supplystate', 'billingstatecode'],
            paymentTerms: ['paymentterms', 'terms', 'term', 'creditperiod'],
            website: ['website', 'url', 'webpage'],
            currency: ['currency', 'currencycode', 'symbol', 'isocode'],
            shippingCharges: ['shippingcharges', 'shipping', 'freight'],
            adjustment: ['adjustment', 'adjustments', 'roundoff', 'billsundry'],

            // Base Identifiers
            name: [
                'name', 'customername', 'vendorname', 'contactname', 'partyname',
                'ledgername', 'accountname', 'tradename', 'companyname', 'displayname',
                'mailingname', 'printname', 'clientname', 'account', 'accountgroup'
            ],
            sku: ['sku', 'productid', 'itemid', 'partnumber', 'itemcode', 'busyitemcode', 'alias', 'partno'],
            hsnCode: ['hsn', 'hsncode', 'hsnsac', 'saccode', 'hsn/sac', 'commoditycode'],
            description: ['description', 'itemdescription', 'salesdescription', 'purchasedescription'],
            rate: ['rate', 'price', 'saleprice', 'unitprice', 'standardrate', 'mrp'],
            gstRate: ['taxrate', 'gstrate', 'gst', 'tax', 'igst', 'taxpercent', 'gst%'],
            unit: ['unit', 'uom', 'baseunit', 'unitofmeasurement'],
            quantity: ['quantity', 'qty', 'openingstock', 'stock', 'openingbalance', 'itemquantity'],
            openingBalance: ['openingbalance', 'openingbal', 'openingamount', 'balancetobepaid', 'openingdebt'],

            // Metadata
            externalId: ['externalid', 'id', 'remoteid', 'guid'],

            // Tax Verification
            gstRegistrationType: ['gstregistrationtype', 'gstregtype', 'registrationtype', 'gsttype'],

            // Unifying Category & Warehouse
            category: [
                'category', 'group', 'itemgroup', 'productgroup', 'categoryname', 'groupname',
                'itemgroupname', 'productcategory', 'parentgroup'
            ],
            warehouse: [
                'warehouse', 'godown', 'location', 'storage', 'warehousename', 'godownname',
                'storagelocation', 'primarywarehouse', 'defaultwarehouse'
            ],

            // Transaction Fields
            transactionNumber: [
                'invoicenumber', 'invoiceno', 'billnumber', 'billno', 'vouchernumber', 'voucherno',
                'ordernumber', 'orderno', 'salesordernumber', 'salesorderno', 'purchaseordernumber', 'purchaseorderno',
                'ponumber', 'pono', 'reference', 'referencenumber', 'refno',
                'docno', 'docnum', 'no', 'number', 'voucherno', // QuickBooks/SAP B1
                'billno.', 'voucherno.' // Busy
            ],
            transactionDate: [
                'date', 'issuedate', 'invoicedate', 'billdate', 'voucherdate', 'orderdate', 'podate',
                'billingdate', 'transactiondate'
            ],
            dueDate: ['duedate', 'paymentdate', 'expirydate'],
            totalAmount: [
                'total', 'totalamount', 'amount', 'netamount', 'grandtotal', 'voucheramount',
                'billamount', 'invoiceamount', 'orderamount'
            ],
            subTotal: ['subtotal', 'taxablevalue', 'taxableamount', 'value'],
            taxAmount: ['taxamount', 'gstamount', 'totaltax'],
            notes: ['notes', 'remarks', 'description', 'narration', 'comment'],
            currency: ['currency', 'currencycode', 'symbol'],

            // Item/Line Fields
            itemName: [
                'itemname', 'productname', 'product', 'item', 'particulars', 'title',
                'product/service', 'item/service', 'itemcode', 'service',
                'description', 'particular' // Busy/Tally
            ],
            itemQuantity: ['quantity', 'qty', 'units', 'nos', 'itemquantity', 'quantity/unit'],
            itemRate: ['rate', 'price', 'unitprice', 'salesprice', 'itemrate', 'priceperunit'],
            itemGstRate: ['gstrate', 'taxrate', 'tax', 'itemtax', 'tax%'],
            itemTotal: ['itemtotal', 'linetotal', 'lineamount', 'amount', 'total'],

            // TDS/Compliance Fields
            tdsApplicable: [
                'tdsapplicable', 'istdsapplicable', 'tds',
                'applicabletds', 'tdsstatus'
            ],
            tdsSection: [
                'tdssection', 'section', 'tdscode', 'sectioncode',
                'tdsnatureofpayment', 'natureofpayment', 'tdstype', // Tally
                'wtaxcode', 'wtaxtype' // SAP B1
            ],
            tdsRate: [
                'tdsrate', 'rateoftax', 'taxrate',
                'taxpercent', 'tdspercent', 'rateofdeduction'
            ],
            bsrCode: [
                'bsrcode', 'bankbsrcode', 'bankcode',
                'bsr', 'branchcoderbi'
            ],
            challanNumber: [
                'challannumber', 'challanno', 'cin', 'challancin',
                'challanreferencenr', 'vouchernr'
            ],
            challanDate: [
                'challandate', 'dateofpayment', 'paidon',
                'paymentdate', 'challandatepaid'
            ],
            financialYear: [
                'financialyear', 'fy', 'year',
                'assessmentyear', 'ay'
            ],
            pan: [
                'pan', 'pannumber', 'permanentaccountnumber', 'incometaxnumber',
                'panitno', 'panno', 'itno' // Tally/SAP
            ]
        };

        const normalized = {};

        for (const [key, value] of Object.entries(row)) {
            if (value === null || value === undefined || value === '') continue;

            // Remove all non-alphanumeric characters for matching (e.g. "Mobile No." -> "mobileno")
            const strictKey = key.toString().toLowerCase().replace(/[^a-z0-9]/g, '');
            let mapped = false;

            // Check against known aliases
            for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
                if (aliases.includes(strictKey)) {
                    normalized[field] = value;
                    mapped = true;
                    break;
                }
            }

            // Keep original normalized key if not mapped
            if (!mapped) {
                normalized[strictKey] = value;
            }
        }

        if (normalized.transactionNumber) {
            // console.log(`[Debug] Normalized row ${normalized.transactionNumber}: name=${normalized.name}, itemName=${normalized.itemName}`);
        }

        // Safeguard: Robust name resolution (includes itemName for Busy/Tally product imports)
        if (!normalized.name) {
            normalized.name = normalized.title || normalized.itemName || normalized.tradename || normalized.companyname ||
                normalized.accountname || normalized.displayname || normalized.partyname ||
                normalized.ledgername || normalized.buyername || normalized.printname ||
                normalized.mailingname;
        }

        if (normalized.name && !normalized.title) normalized.title = normalized.name;
        if (!normalized.name && normalized.title) normalized.name = normalized.title;

        // Smart date format auto-detection (DD/MM/YYYY, MM/DD/YYYY, YYYYMMDD, DD-Mon-YYYY, Excel serial, etc.)
        const dateFields = ['transactionDate', 'dueDate', 'challanDate'];
        for (const df of dateFields) {
            if (!normalized[df]) continue;
            const raw = normalized[df].toString().trim();
            let parsed = null;

            // Excel serial date (e.g., 45301 = 2024-01-15)
            if (/^\d{5}$/.test(raw)) {
                const excelEpoch = new Date(1900, 0, 1);
                const days = parseInt(raw, 10) - 2; // Excel counts from 1 and has a leap year bug
                excelEpoch.setDate(excelEpoch.getDate() + days);
                if (!isNaN(excelEpoch.getTime())) parsed = excelEpoch.toISOString().split('T')[0];
            }
            // YYYYMMDD (SAP B1: "20240301")
            else if (/^\d{8}$/.test(raw)) {
                parsed = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
            }
            // YYYY-MM-DD (ISO)
            else if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(raw)) {
                parsed = raw.replace(/\//g, '-');
            }
            // DD/MM/YYYY or DD-MM-YYYY (Indian standard)
            else if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(raw)) {
                const parts = raw.split(/[-/]/);
                const day = parseInt(parts[0], 10);
                const month = parseInt(parts[1], 10);
                if (day > 12) {
                    parsed = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                } else if (month > 12) {
                    parsed = `${parts[2]}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
                } else {
                    parsed = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                }
            }
            // DD-Mon-YYYY (e.g. "15-Jan-2024")
            else if (/^\d{1,2}[-\s]\w{3}[-\s]\d{4}$/.test(raw)) {
                const d = new Date(raw);
                if (!isNaN(d.getTime())) parsed = d.toISOString().split('T')[0];
            }

            // Final fallback: try native Date parsing
            if (!parsed) {
                const fallback = new Date(raw);
                if (!isNaN(fallback.getTime())) {
                    parsed = fallback.toISOString().split('T')[0];
                }
            }

            // Apply parsed date or set null (never let Invalid Date through)
            if (parsed) {
                const verify = new Date(parsed);
                normalized[df] = !isNaN(verify.getTime()) ? parsed : null;
            } else {
                // Can't parse this date — set to null so Prisma doesn't crash
                normalized[df] = null;
            }
        }

        return normalized;
    }

    /**
     * Helper: Normalize Enum (Case-insensitive)
     */
    _normalizeEnum(value, allowedValues) {
        if (!value) return null;
        const normalizedInput = value.toString().trim().toLowerCase();
        return allowedValues.find(v => v.toLowerCase() === normalizedInput) || null;
    }

    /**
     * Row level validation
     */
    validateRow(dataType, row) {
        const errors = [];
        const norm = this.normalizeRow(row);

        // Basic common validation
        if (['customers', 'vendors', 'accounts', 'products'].includes(dataType)) {
            if (!norm.name) errors.push("Name/Title is required");
        }


        if (dataType === 'customers' || dataType === 'vendors') {
            if (norm.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(norm.gstin)) {
                errors.push("Invalid GSTIN format");
            }
            if (norm.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(norm.email)) {
                errors.push("Invalid email format");
            }
            // Strict Enum Validation for GST Registration Type
            if (norm.gstRegistrationType && !this._normalizeEnum(norm.gstRegistrationType, GST_REGISTRATION_TYPES)) {
                errors.push(`Invalid GST Registration Type. Allowed: ${GST_REGISTRATION_TYPES.join(", ")}`);
            }
        }

        if (dataType === 'products') {
            if (norm.rate && isNaN(parseFloat(norm.rate))) errors.push("Rate must be a number");
        }

        // Transaction validation
        if (['invoices', 'bills', 'sales_orders', 'purchase_orders'].includes(dataType)) {
            if (!norm.transactionNumber) errors.push("Transaction/Invoice/Bill Number is required");
            if (!norm.name) errors.push("Customer/Vendor name is required");
        }

        // TDS Challan validation
        if (dataType === 'tds_challans') {
            if (!norm.bsrCode) errors.push("BSR Code is required");
            if (!norm.challanNumber) errors.push("Challan Number is required");
        }

        return { row, errors, isValid: errors.length === 0 };
    }

    async importRow(tx, companyId, dataType, row, options) {
        // Normalize raw row before processing (if it's not already a pre-normalized group)
        const normRow = Array.isArray(row) ? row : this.normalizeRow(row);

        if (dataType === 'customers') {
            return this.importCustomer(tx, companyId, normRow, options);
        } else if (dataType === 'vendors') {
            return this.importVendor(tx, companyId, normRow, options);
        } else if (dataType === 'products') {
            return this.importProduct(tx, companyId, normRow, options);
        } else if (dataType === 'accounts') {
            return this.importAccount(tx, companyId, normRow, options);
        } else if (dataType === 'invoices') {
            return this.importInvoice(tx, companyId, normRow, options);
        } else if (dataType === 'bills') {
            return this.importBill(tx, companyId, normRow, options);
        } else if (dataType === 'sales_orders') {
            return this.importSalesOrder(tx, companyId, normRow, options);
        } else if (dataType === 'purchase_orders') {
            return this.importPurchaseOrder(tx, companyId, normRow, options);
        } else if (dataType === 'vendor_tds') {
            return this.importVendorTds(tx, companyId, normRow, options);
        } else if (dataType === 'tds_challans') {
            return this.importTdsChallan(tx, companyId, normRow, options);
        } else if (dataType === 'opening_balances') {
            return this.importOpeningBalance(tx, companyId, normRow, options);
        }
        throw new Error(`Import for ${dataType} not implemented yet`);
    }

    async importCustomer(tx, companyId, row, options) {
        if (!row.name) {
            throw new Error('Customer name is required');
        }

        // Bug Fix #9: Only include gstin in OR if it's a real value
        const orConditions = [{ name: row.name }];
        if (row.gstin && row.gstin.trim()) orConditions.push({ gstin: row.gstin.trim() });
        if (row.email && row.email.trim()) orConditions.push({ email: row.email.trim() });

        let existing = await tx.customer.findFirst({
            where: { companyId, OR: orConditions }
        });

        if (existing && !options.overwrite) return { skipped: true };

        const data = this.mapCustomerData(row);
        if (!data.name) throw new Error('Customer name is required after mapping');

        if (existing && options.overwrite) {
            const updateData = options.merge
                ? Object.fromEntries(Object.entries(data).filter(([_, v]) => v !== null && v !== undefined && v !== ''))
                : data;
            const updated = await tx.customer.update({
                where: { id: existing.id },
                data: updateData
            });
            return { id: updated.id, isUpdate: true };
        }

        const created = await tx.customer.create({
            data: {
                ...data,
                company: { connect: { id: companyId } },
                creator: { connect: { id: options.createdById } }
            }
        });
        return { id: created.id };
    }

    async importVendor(tx, companyId, row, options) {
        if (!row.name) throw new Error('Vendor name is required');

        // Bug Fix #3: Only include gstin/email in OR if real values exist
        const orConditions = [{ name: row.name }];
        if (row.gstin && row.gstin.trim()) orConditions.push({ gstin: row.gstin.trim() });
        // Don't search by email — @@unique([companyId, email]) causes crash with nulls

        let existing = await tx.vendor.findFirst({
            where: { companyId, OR: orConditions }
        });

        if (existing && !options.overwrite) return { skipped: true };

        const data = this.mapVendorData(row);

        if (existing && options.overwrite) {
            const updateData = options.merge
                ? Object.fromEntries(Object.entries(data).filter(([_, v]) => v !== null && v !== undefined && v !== ''))
                : data;
            const updated = await tx.vendor.update({
                where: { id: existing.id },
                data: updateData
            });
            return { id: updated.id, isUpdate: true };
        }

        // Bug Fix #4: Use cuid for vendorCode to avoid collision in batch imports
        const vendorCode = row.vendorCode || `V-${createId()}`;

        // Bug Fix #3: Handle email unique constraint — null out empty emails
        const cleanEmail = (row.email && row.email.trim()) ? row.email.trim() : null;

        const created = await tx.vendor.create({
            data: {
                ...data,
                email: cleanEmail,
                vendorCode,
                company: { connect: { id: companyId } },
                createdBy: { connect: { id: options.createdById } }
            }
        });
        return { id: created.id };
    }

    async importProduct(tx, companyId, row, options) {
        // Bug Fix #5: Only search by SKU if it's a real value; also search by title
        let existing = null;
        if (row.sku && row.sku.trim()) {
            existing = await tx.item.findFirst({
                where: { companyId, sku: row.sku.trim() }
            });
        }
        if (!existing && row.name) {
            existing = await tx.item.findFirst({
                where: { companyId, title: row.name }
            });
        }

        if (existing && !options.overwrite) return { skipped: true };

        // Resolve Category & Warehouse from Names
        const category = await this._resolveCategory(tx, companyId, row.category || row.categoryId);
        const warehouse = await this._resolveWarehouse(tx, companyId, row.warehouse || row.warehouseId);

        const data = this.mapProductData(row);
        if (category) data.categoryId = category.id;
        if (warehouse) data.warehouseId = warehouse.id;

        if (existing && options.overwrite) {
            const updateData = options.merge
                ? Object.fromEntries(Object.entries(data).filter(([_, v]) => v !== null && v !== undefined && v !== ''))
                : data;
            const updated = await tx.item.update({
                where: { id: existing.id },
                data: updateData
            });
            return { id: updated.id, isUpdate: true };
        }

        const created = await tx.item.create({
            data: {
                ...data,
                company: { connect: { id: companyId } },
                creator: { connect: { id: options.createdById } }
            }
        });
        return { id: created.id };
    }

    async importAccount(tx, companyId, row, options) {
        let existing = null;

        // Bug Fix #6: Case-insensitive name + code matching for accounts
        if (row.code && row.code.trim()) {
            existing = await tx.account.findFirst({
                where: { companyId, code: { equals: row.code.trim(), mode: 'insensitive' } }
            });
        }

        if (!existing && row.name) {
            existing = await tx.account.findFirst({
                where: { companyId, name: { equals: row.name, mode: 'insensitive' } }
            });
        }

        if (existing && !options.overwrite) return { skipped: true };

        if (row.parentAccountId && !(await this.isValidReference(tx, companyId, 'account', row.parentAccountId))) {
            throw new Error(`Invalid parentAccountId: Reference does not belong to your company.`);
        }

        const data = this.mapAccountData(row);
        if (row.parentAccountId) data.parentAccountId = row.parentAccountId;

        if (existing && options.overwrite) {
            const updateData = options.merge
                ? Object.fromEntries(Object.entries(data).filter(([_, v]) => v !== null && v !== undefined && v !== ''))
                : data;
            const updated = await tx.account.update({
                where: { id: existing.id },
                data: updateData
            });
            return { id: updated.id, isUpdate: true };
        }

        const created = await tx.account.create({
            data: {
                ...data,
                company: { connect: { id: companyId } },
                creator: { connect: { id: options.createdById } }
            }
        });
        return { id: created.id };
    }

    async importOpeningBalance(tx, companyId, row, options) {
        if (!row.name) throw new Error('Name/Account is required for opening balance');

        const amount = parseFloat(row.openingBalance || row.balance || row.quantity || 0);

        // Strategy: Try to find an Account first, then an Item
        let account = await tx.account.findFirst({
            where: { companyId, name: { equals: row.name, mode: 'insensitive' } }
        });

        if (account) {
            const updated = await tx.account.update({
                where: { id: account.id },
                data: { balance: amount }
            });
            return { id: updated.id, type: 'account', isUpdate: true };
        }

        let item = await tx.item.findFirst({
            where: { companyId, title: { equals: row.name, mode: 'insensitive' } }
        });

        if (item) {
            const updated = await tx.item.update({
                where: { id: item.id },
                data: { quantity: amount }
            });
            return { id: updated.id, type: 'item', isUpdate: true };
        }

        throw new Error(`Target entity "${row.name}" not found in Accounts or Items. Opening balance requires an existing record.`);
    }

    async importInvoice(tx, companyId, rows, options) {
        const headerRow = Array.isArray(rows) ? rows[0] : rows;
        const lineItems = Array.isArray(rows) ? rows : [rows];

        // Resolve customer — auto-create if option is enabled
        let customer = await this._resolveEntity(tx, companyId, 'customer', headerRow);
        if (!customer && options.autoCreateEntities) {
            customer = await tx.customer.create({
                data: {
                    name: headerRow.name || `Customer-${headerRow.transactionNumber}`,
                    company: { connect: { id: companyId } },
                    creator: { connect: { id: options.createdById } }
                }
            });
        }
        if (!customer) throw new Error(`Customer "${headerRow.name || 'unknown'}" not found for invoice ${headerRow.transactionNumber}. Enable 'Auto-create entities' to create missing customers.`);

        let existing = await tx.invoice.findFirst({
            where: { companyId, invoiceNumber: headerRow.transactionNumber?.toString() }
        });

        if (existing && !options.overwrite) return { skipped: true };

        // Bug Fix #7: Calculate subTotal from line items if not provided
        let subTotal = parseFloat(headerRow.subTotal || 0);
        if (!subTotal || subTotal === 0) {
            subTotal = lineItems.reduce((sum, item) => {
                return sum + (parseFloat(item.itemQuantity || 1) * parseFloat(item.itemRate || 0));
            }, 0);
        }
        const totalAmount = parseFloat(headerRow.totalAmount || 0) || subTotal;

        // Bug Fix #2: Use proper InvoiceStatus enum value
        const rawStatus = (headerRow.status || 'unpaid').toString().toLowerCase().trim();
        const status = INVOICE_STATUS_MAP[rawStatus] || 'Unpaid';

        // Safe date parsing
        const issueDate = headerRow.transactionDate ? new Date(headerRow.transactionDate) : new Date();
        const dueDate = headerRow.dueDate ? new Date(headerRow.dueDate) : null;

        const data = {
            invoiceNumber: headerRow.transactionNumber?.toString(),
            issueDate: !isNaN(issueDate.getTime()) ? issueDate : new Date(),
            dueDate: dueDate && !isNaN(dueDate.getTime()) ? dueDate : null,
            subTotal,
            totalAmount,
            notes: headerRow.notes || null,
            status,
            customerId: customer.id,
            companyId
        };

        let invoice;
        if (existing && options.overwrite) {
            invoice = await tx.invoice.update({
                where: { id: existing.id },
                data,
                include: { items: true }
            });
            // Clear old items for clean overwrite
            await tx.invoiceItem.deleteMany({ where: { invoiceId: invoice.id } });
        } else if (!existing) {
            invoice = await tx.invoice.create({ data });
        }

        // Create Invoice Items
        for (const item of lineItems) {
            if (!item.itemName) continue; // Skip rows without items
            const product = await this._resolveEntity(tx, companyId, 'item', { name: item.itemName });
            await tx.invoiceItem.create({
                data: {
                    invoice: { connect: { id: invoice.id } },
                    item: product?.id ? { connect: { id: product.id } } : undefined,
                    title: item.itemName || "Item",
                    description: item.notes || "",
                    quantity: parseFloat(item.itemQuantity) || 1,
                    rate: parseFloat(item.itemRate) || 0,
                    gstRate: parseFloat(item.itemGstRate) || 18,
                    total: parseFloat(item.itemTotal) || 0,
                    hsnCode: product?.hsnCode || null,
                    unit: product?.unit || null
                }
            });
        }

        return { id: invoice.id };
    }

    async importBill(tx, companyId, rows, options) {
        const headerRow = Array.isArray(rows) ? rows[0] : rows;
        const lineItems = Array.isArray(rows) ? rows : [rows];

        // Auto-create vendor if option is enabled
        let vendor = await this._resolveEntity(tx, companyId, 'vendor', headerRow);
        if (!vendor && options.autoCreateEntities) {
            vendor = await tx.vendor.create({
                data: {
                    name: headerRow.name || `Vendor-${headerRow.transactionNumber}`,
                    vendorCode: `V-${createId()}`,
                    company: { connect: { id: companyId } },
                    createdBy: { connect: { id: options.createdById } }
                }
            });
        }
        if (!vendor) throw new Error(`Vendor "${headerRow.name || 'unknown'}" not found for bill ${headerRow.transactionNumber}. Enable 'Auto-create entities' to create missing vendors.`);

        let existing = await tx.vendorBillSubmission.findFirst({
            where: { companyId, billNumber: headerRow.transactionNumber?.toString() }
        });

        if (existing && !options.overwrite) return { skipped: true };

        // For bills, lineItems are stored as JSON
        const processedItems = lineItems.map(item => ({
            itemName: item.itemName,
            quantity: parseFloat(item.itemQuantity || 1),
            rate: parseFloat(item.itemRate || 0),
            gstRate: parseFloat(item.itemGstRate || 18),
            total: parseFloat(item.itemTotal || (parseFloat(item.itemQuantity || 1) * parseFloat(item.itemRate || 0)))
        })).filter(i => i.itemName);

        // Safe date parsing
        const billDate = headerRow.transactionDate ? new Date(headerRow.transactionDate) : new Date();
        const dueDate = headerRow.dueDate ? new Date(headerRow.dueDate) : null;

        const data = {
            billNumber: headerRow.transactionNumber?.toString(),
            billDate: !isNaN(billDate.getTime()) ? billDate : new Date(),
            dueDate: dueDate && !isNaN(dueDate.getTime()) ? dueDate : null,
            totalAmount: parseFloat(headerRow.totalAmount || 0),
            notes: headerRow.notes || null,
            status: 'Pending',
            vendorId: vendor.id,
            lineItems: processedItems,
            companyId
        };

        if (existing && options.overwrite) {
            const updated = await tx.vendorBillSubmission.update({ where: { id: existing.id }, data });
            return { id: updated.id };
        }

        const created = await tx.vendorBillSubmission.create({ data });
        return { id: created.id };
    }

    async importSalesOrder(tx, companyId, rows, options) {
        const headerRow = Array.isArray(rows) ? rows[0] : rows;
        const lineItems = Array.isArray(rows) ? rows : [rows];

        const customer = await this._resolveEntity(tx, companyId, 'customer', headerRow);
        if (!customer) throw new Error(`Customer not found for sales order ${headerRow.transactionNumber}`);

        let existing = await tx.salesOrder.findFirst({
            where: { companyId, orderNumber: headerRow.transactionNumber?.toString() }
        });

        if (existing && !options.overwrite) return { skipped: true };

        const data = {
            orderNumber: headerRow.transactionNumber?.toString(),
            orderDate: new Date(headerRow.transactionDate || Date.now()),
            dueDate: headerRow.dueDate ? new Date(headerRow.dueDate) : null,
            subTotal: parseFloat(headerRow.subTotal || headerRow.totalAmount || 0),
            totalAmount: parseFloat(headerRow.totalAmount || 0),
            notes: headerRow.notes || null,
            status: 'Draft',
            customerId: customer.id,
            companyId
        };

        let so;
        if (existing && options.overwrite) {
            so = await tx.salesOrder.update({ where: { id: existing.id }, data });
            await tx.salesOrderItem.deleteMany({ where: { salesOrderId: so.id } });
        } else {
            so = await tx.salesOrder.create({ data });
        }

        for (const item of lineItems) {
            if (!item.itemName) continue;
            const product = await this._resolveEntity(tx, companyId, 'item', { name: item.itemName });
            await tx.salesOrderItem.create({
                data: {
                    salesOrderId: so.id,
                    itemId: product?.id || null,
                    title: item.itemName,
                    quantity: parseFloat(item.itemQuantity || 1),
                    rate: parseFloat(item.itemRate || 0),
                    gstRate: parseFloat(item.itemGstRate || 18),
                    total: parseFloat(item.itemTotal || (parseFloat(item.itemQuantity || 1) * parseFloat(item.itemRate || 0)))
                }
            });
        }

        return { id: so.id };
    }

    async importPurchaseOrder(tx, companyId, rows, options) {
        const headerRow = Array.isArray(rows) ? rows[0] : rows;
        const lineItems = Array.isArray(rows) ? rows : [rows];

        const vendor = await this._resolveEntity(tx, companyId, 'vendor', headerRow);
        if (!vendor) throw new Error(`Vendor not found for purchase order ${headerRow.transactionNumber}`);

        let existing = await tx.purchaseOrder.findFirst({
            where: { companyId, poNumber: headerRow.transactionNumber?.toString() }
        });

        if (existing && !options.overwrite) return { skipped: true };

        const data = {
            poNumber: headerRow.transactionNumber?.toString(),
            date: new Date(headerRow.transactionDate || Date.now()),
            totalAmount: parseFloat(headerRow.totalAmount || 0),
            notes: headerRow.notes || null,
            status: 'Draft',
            vendorId: vendor.id,
            companyId,
            createdById: options.createdById
        };

        let po;
        if (existing && options.overwrite) {
            po = await tx.purchaseOrder.update({ where: { id: existing.id }, data });
            await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: po.id } });
        } else {
            po = await tx.purchaseOrder.create({ data });
        }

        for (const item of lineItems) {
            if (!item.itemName) continue;
            const product = await this._resolveEntity(tx, companyId, 'item', { name: item.itemName });
            await tx.purchaseOrderItem.create({
                data: {
                    purchaseOrderId: po.id,
                    itemId: product?.id || null,
                    title: item.itemName,
                    quantity: parseFloat(item.itemQuantity || 1),
                    rate: parseFloat(item.itemRate || 0),
                    gstRate: parseFloat(item.itemGstRate || 18),
                    total: parseFloat(item.itemTotal || (parseFloat(item.itemQuantity || 1) * parseFloat(item.itemRate || 0)))
                }
            });
        }

        return { id: po.id };
    }

    /**
     * Helper: Resolve Customer/Vendor/Item entity from row data (name or gstin)
     * Bug Fix #9: Strict null checks — never pass empty strings to Prisma
     */
    async _resolveEntity(tx, companyId, model, row) {
        const or = [];
        const nameField = (model === 'item' || model === 'products') ? 'title' : 'name';

        if (row.name && row.name.toString().trim()) or.push({ [nameField]: row.name.toString().trim() });
        if (row.gstin && row.gstin.toString().trim() && model !== 'item' && model !== 'products') {
            or.push({ gstin: row.gstin.toString().trim() });
        }

        if (or.length === 0) return null;

        return await tx[model].findFirst({
            where: { companyId, OR: or }
        });
    }

    mapCustomerData(row) {
        return {
            name: row.name,
            email: row.email || null,
            phone: row.phone || null,
            gstin: row.gstin || null,
            pan: row.pan || null,
            address: row.address || null,
            city: row.city || null,
            state: row.state || null,
            pincode: row.pincode || null,
            country: row.country || "India",
            gstRegistrationType: this._normalizeEnum(row.gstRegistrationType, GST_REGISTRATION_TYPES) || "Unregistered",
            tradeName: row.tradeName || row.name
        };
    }

    mapVendorData(row) {
        return {
            name: row.name,
            email: row.email || null,
            phone: row.phone || null,
            gstin: row.gstin || null,
            addressLine1: row.address || null,
            city: row.city || null,
            state: row.state || null,
            zipcode: row.pincode || null,
            country: row.country || "India",
            gstRegistrationType: this._normalizeEnum(row.gstRegistrationType, GST_REGISTRATION_TYPES) || "Unregistered"
        };
    }

    mapProductData(row) {
        const quantity = parseFloat(row.quantity || row.openingstock || row.stock || 0);
        const rate = parseFloat(row.rate || row.unitprice || row.sellingprice || 0);
        const openingValue = parseFloat(row.openingvalue || row.openingamount || 0);

        // If rate is 0 but openingValue and quantity exist, derive the rate
        const derivedRate = (rate === 0 && quantity > 0 && openingValue > 0) ? (openingValue / quantity) : rate;

        return {
            title: row.itemName || row.name || row.itemname || 'Unknown Item',
            description: row.description || null,
            sku: row.sku || null,
            hsnCode: row.hsnCode || null,
            rate: derivedRate,
            quantity: quantity,
            unit: row.unit || "pcs",
            gstRate: parseFloat(row.gstRate || 18)
        };
    }

    mapAccountData(row) {
        return {
            name: row.name,
            code: row.code || null,
            type: row.type || "Asset",
            category: row.category || "Current Asset",
            balance: parseFloat(row.openingBalance || row.balance || 0),
            isActive: true
        };
    }

    groupRowsByTransaction(data) {
        const groups = {};
        let currentTxNumber = null;

        for (const row of data) {
            // Fill-down logic: If transactionNumber is missing, use the previous row's number
            // This is common in Busy/Zoho where line items don't repeat the header ID
            if (row.transactionNumber) {
                currentTxNumber = row.transactionNumber.toString();
            }

            const key = row.transactionNumber?.toString() || currentTxNumber || `fallback_${createId()}`;
            if (!groups[key]) groups[key] = [];
            groups[key].push(row);
        }
        return Object.values(groups);
    }

    /**
     * Resolves a Warehouse or Category by name, creating if necessary OR returning primary
     */
    async _resolveWarehouse(tx, companyId, name) {
        if (!name) {
            // Fallback to primary warehouse
            return await tx.warehouse.findFirst({
                where: { companyId, isPrimary: true }
            }) || await tx.warehouse.findFirst({
                where: { companyId }
            });
        }

        const normalizedName = name.toString().trim();
        let warehouse = await tx.warehouse.findFirst({
            where: { companyId, name: { equals: normalizedName, mode: 'insensitive' } }
        });

        // Create if missing and looks like a real name
        if (!warehouse && normalizedName.length > 1) {
            warehouse = await tx.warehouse.create({
                data: {
                    name: normalizedName,
                    companyId: companyId,
                    isPrimary: false
                }
            });
        }

        return warehouse;
    }

    async _resolveCategory(tx, companyId, name) {
        if (!name) return null;

        const normalizedName = name.toString().trim();
        let category = await tx.productCategory.findFirst({
            where: { companyId, name: { equals: normalizedName, mode: 'insensitive' } }
        });

        if (!category && normalizedName.length > 1) {
            category = await tx.productCategory.create({
                data: {
                    name: normalizedName,
                    companyId: companyId
                }
            });
        }

        return category;
    }

    async getTemplate(dataType) {
        const templates = {
            customers: { name: "Sample Customer", email: "cust@example.com", phone: "9876543210", gstin: "22AAAAA0000A1Z5", address: "123 Main St", city: "Mumbai", state: "Maharashtra", pincode: "400001", "Opening Balance": "5000" },
            vendors: { name: "Sample Vendor", email: "vendor@example.com", phone: "9876543211", gstin: "22BBBBB0000B1Z5", address: "456 Industrial Ave", city: "Delhi", state: "Delhi", pincode: "110001", "Opening Balance": "2500" },
            products: { "Item Name": "Laptop", SKU: "LAP-001", "HSN Code": "8471", "Selling Price": "45000", "GST Rate": "18", "Opening Stock": "10", Unit: "nos" },
            accounts: { name: "Bank of India", code: "BOI-001", type: "Asset", category: "Bank", "Opening Balance": "100000" },
            invoices: { "Invoice Number": "INV-001", "Customer Name": "Rahul Sharma", Date: "2024-02-20", "Item Name": "Laptop", Quantity: "1", Rate: "45000", "Taxable Value": "45000", "GST Rate": "18", Total: "53100" },
            zoho_books: { "Contact Name": "Sample", "GST Treatment": "Regular", "GSTIN": "22AAAAA0000A1Z5", "Billing Address": "..." },
            busy: { "Party Name": "Sample", "GST Registration Type": "Regular", "GSTIN No.": "22AAAAA0000A1Z5", "Opening Bal": "1000" }
        };
        return templates[dataType] || templates.customers;
    }

    /**
     * Detects the source platform based on headers
     */
    detectPlatform(headers) {
        if (!headers || headers.length === 0) return 'generic';

        const headerStr = headers.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, '')).join(',');

        if (headerStr.includes('gstidentificationnumber') || headerStr.includes('partyname') || headerStr.includes('ledgername')) {
            if (headerStr.includes('voucherno') || headerStr.includes('partyname') || headerStr.includes('gstinuin')) return 'tally_prime';
            if (headerStr.includes('displayname') || headerStr.includes('customername') || headerStr.includes('vendorname')) return 'zoho_books';
            return 'generic';
        }

        if (headerStr.includes('docno') || headerStr.includes('docnum') || headerStr.includes('cardname') || headerStr.includes('lictradnum')) {
            return 'sap_b1';
        }

        if (headerStr.includes('productservice') || headerStr.includes('customermainaddress') || headerStr.includes('billtoname')) {
            return 'quickbooks';
        }

        if (headerStr.includes('accountname') && headerStr.includes('printname')) {
            return 'busy';
        }

        return 'generic';
    }

    /**
     * Specialized: Import/Update Vendor TDS Settings
     */
    async importVendorTds(tx, companyId, row, options) {
        // Try to find vendor by PAN first, then Name
        const existing = await tx.vendor.findFirst({
            where: {
                companyId,
                OR: [
                    { pan: row.pan || undefined },
                    { name: row.name || undefined }
                ]
            }
        });

        if (!existing) {
            throw new Error(`Vendor not found for "${row.name || row.pan || 'unknown'}". Please import vendors first.`);
        }

        // Map TDS specific fields
        const tdsApplicable = row.tdsApplicable?.toString().toLowerCase() === 'yes' || row.tdsApplicable === true;

        const updated = await tx.vendor.update({
            where: { id: existing.id },
            data: {
                tdsApplicable,
                tdsSection: row.tdsSection || existing.tdsSection,
                tdsRate: row.tdsRate ? parseFloat(row.tdsRate) : existing.tdsRate,
                pan: row.pan || existing.pan
            }
        });

        return { id: updated.id };
    }

    /**
     * Specialized: Import TDS Challans
     */
    async importTdsChallan(tx, companyId, row, options) {
        const challanDate = row.challanDate ? new Date(row.challanDate) : new Date();
        const totalAmount = parseFloat(row.totalAmount || row.amount || 0);

        // Deduplication: Avoid duplicate challans
        const existing = await tx.tdsChallan.findFirst({
            where: {
                companyId,
                bsrCode: row.bsrCode?.toString(),
                challanNumber: row.challanNumber?.toString(),
                challanDate
            }
        });

        if (existing && !options.overwrite) return { skipped: true };

        const data = {
            bsrCode: row.bsrCode?.toString(),
            challanNumber: row.challanNumber?.toString(),
            challanDate,
            amount: totalAmount,
            totalAmount,
            financialYear: row.financialYear || '2023-24', // Fallback or dynamic detection
            quarter: row.quarter || this._detectQuarter(challanDate),
            notes: row.notes || 'Bulk imported'
        };

        if (existing && options.overwrite) {
            const updated = await tx.tdsChallan.update({
                where: { id: existing.id },
                data
            });
            return { id: updated.id };
        }

        const created = await tx.tdsChallan.create({
            data: {
                ...data,
                company: { connect: { id: companyId } }
            }
        });

        return { id: created.id };
    }

    /**
     * Helper to detect fiscal quarter (April-March)
     */
    _detectQuarter(date) {
        const month = date.getMonth(); // 0-11
        if (month >= 3 && month <= 5) return 'Q1';
        if (month >= 6 && month <= 8) return 'Q2';
        if (month >= 9 && month <= 11) return 'Q3';
        return 'Q4';
    }

    /**
     * Helper: Create a safe summary of a row for error logging (no huge fields)
     */
    _safeRowSummary(row) {
        if (!row) return {};
        const safe = {};
        const importantFields = ['email', 'gstin', 'phone', 'sku', 'transactionNumber', 'transactionDate'];
        for (const field of importantFields) {
            if (row[field]) safe[field] = row[field].toString().substring(0, 50);
        }
        return safe;
    }

    /**
     * Helper: Extract the field name from a Prisma error message
     */
    _extractFieldFromError(message) {
        if (!message) return null;
        // Prisma unique constraint: "Unique constraint failed on the fields: (`companyId`,`email`)"
        const uniqueMatch = message.match(/Unique constraint failed on the fields: \((.+?)\)/);
        if (uniqueMatch) return uniqueMatch[1];
        // Prisma required field: "Argument `name` is missing"
        const reqMatch = message.match(/Argument `(\w+)` is missing/);
        if (reqMatch) return reqMatch[1];
        // General field mention
        const fieldMatch = message.match(/field[:\s]+[`'"]?(\w+)[`'"]?/i);
        if (fieldMatch) return fieldMatch[1];
        return null;
    }
}

export default new DataImportService();
