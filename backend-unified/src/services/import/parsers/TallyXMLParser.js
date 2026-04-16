import { Parser } from "xml2js";

class TallyXMLParser {
    constructor() {
        this.parser = new Parser({ explicitArray: false, mergeAttrs: true });
    }

    async parse(xmlString) {
        return new Promise((resolve, reject) => {
            this.parser.parseString(xmlString, (err, result) => {
                if (err) return reject(new Error(`XML Parsing error: ${err.message}`));

                try {
                    const extractedData = this.extractData(result);
                    resolve(extractedData);
                } catch (e) {
                    reject(new Error(`Data extraction error: ${e.message}`));
                }
            });
        });
    }

    extractData(result) {
        // Tally XML structure usually has ENVELOPE -> BODY -> DATA -> COLLECTION -> VOUCHER/LEDGER/STOCKITEM
        const envelope = result.ENVELOPE || result;
        const body = envelope.BODY || {};
        const data = body.DATA || {};
        const collection = data.TALLYMESSAGE || data.COLLECTION || [];

        const messages = Array.isArray(collection) ? collection : [collection];

        const customers = [];
        const vendors = [];
        const accounts = [];
        const products = [];

        for (const msg of messages) {
            // Process Ledgers (Customers, Vendors, Accounts)
            if (msg.LEDGER) {
                const ledger = msg.LEDGER;
                const parent = ledger.PARENT || "";
                const mappedLedger = {
                    name: ledger.NAME || ledger["_"] || "",
                    externalId: ledger.GUID || ledger.REMOTEID || null,
                    address: ledger.ADDRESS || "",
                    city: ledger["LEDGERCITY"] || "",
                    state: ledger["LEDGERSTATENAME"] || "",
                    pincode: ledger["PINCODE"] || "",
                    gstin: ledger["GSTO_REG_DETAILS"]?.["GSTO_REGISTRATION_NUMBER"] || ledger["PARTYGSTIN"] || "",
                    email: ledger["EMAIL"] || "",
                    phone: ledger["LEDGERPHONE"] || "",
                    gstRegistrationType: this.mapTallyGSTType(ledger["GSTREGISTRATIONTYPE"]),
                    openingBalance: parseFloat(ledger["OPENINGBALANCE"] || 0)
                };

                if (parent.includes("Sundry Debtors")) {
                    customers.push(mappedLedger);
                } else if (parent.includes("Sundry Creditors")) {
                    vendors.push(mappedLedger);
                } else {
                    // General ledger for chart of accounts
                    accounts.push({
                        ...mappedLedger,
                        type: this.inferAccountType(parent),
                        subType: parent
                    });
                }
            }

            // Process Stock Items (Products)
            if (msg.STOCKITEM) {
                const item = msg.STOCKITEM;
                products.push({
                    name: item.NAME || item["_"] || "",
                    externalId: item.GUID || item.REMOTEID || null,
                    description: item.DESCRIPTION || "",
                    sku: item.PARTNUMBER || "",
                    hsn: item.HSNCODE || "",
                    unit: item.BASEUNITS || "pcs",
                    openingStock: parseFloat(item.OPENINGBALANCE || 0),
                    rate: parseFloat(item.OPENINGRATE || 0)
                });
            }
        }

        return { customers, vendors, accounts, products, totalFound: messages.length };
    }

    inferAccountType(parent) {
        const p = parent.toLowerCase();
        if (p.includes("bank") || p.includes("cash") || p.includes("asset")) return "Asset";
        if (p.includes("loan") || p.includes("liability") || p.includes("payable")) return "Liability";
        if (p.includes("income") || p.includes("sales") || p.includes("revenue")) return "Income";
        if (p.includes("expense") || p.includes("purchase") || p.includes("direct")) return "Expense";
        if (p.includes("equity") || p.includes("capital")) return "Equity";
        return "Asset"; // Default
    }

    mapTallyGSTType(tallyType) {
        if (!tallyType) return "Unregistered";
        const type = tallyType.trim();
        if (type === 'Regular') return "Regular";
        if (type === 'Composition') return "Composition";
        if (type === 'Unregistered') return "Unregistered";
        if (type === 'Consumer') return "Consumer";
        if (type === 'UIN') return "UIN";
        return "Unregistered";
    }
}

export default new TallyXMLParser();
