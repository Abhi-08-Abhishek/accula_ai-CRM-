'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
    Upload, Check, ChevronRight, ChevronLeft, Download,
    FileText, Database, Settings, Table,
    Play, RotateCcw, HelpCircle, AlertCircle, AlertTriangle,
    Package, Truck, Users, Landmark, Import, ChevronDown,
    Shield, Zap, CheckCircle2, XCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { importApi } from '@/lib/api-client';
import * as XLSX from 'xlsx';

const SAMPLE_TEMPLATES: Record<string, Record<string, any[]>> = {
    generic: {
        customers: [
            { name: 'Acme Corp', email: 'contact@acme.com', phone: '9876543210', gstin: '27ABCDE1234F1Z5', address: '123 Business Park', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
            { name: 'John Doe', email: 'john@example.com', phone: '9988776655', gstin: '', address: '456 Civil Lines', city: 'Delhi', state: 'Delhi', pincode: '110001' }
        ],
        vendors: [
            { name: 'Office Supplies Ltd', email: 'sales@officesupplies.com', phone: '1234567890', gstin: '07XYZAB5678C1Z2', address: '789 Industrial Area', city: 'Bangalore', state: 'Karnataka', pincode: '560001' }
        ],
        products: [
            { name: 'Consulting Service', sku: 'SERV-001', type: 'Service', hsn: '998311', price: 5000, unit: 'Hour', taxRate: 18 },
            { name: 'Office Chair', sku: 'FURN-101', type: 'Goods', hsn: '9403', price: 12000, unit: 'Nos', taxRate: 18 }
        ],
        accounts: [
            { name: 'HDFC Bank', code: 'BANK-001', type: 'Asset', category: 'Bank', openingBalance: 100000 },
            { name: 'Office Rent', code: 'EXP-001', type: 'Expense', category: 'Operating Expense', openingBalance: 0 }
        ],
        invoices: [
            { transactionNumber: 'INV-101', transactionDate: '2024-01-15', dueDate: '2024-01-30', name: 'Acme Corp', totalAmount: 5000, itemName: 'Consulting', itemQuantity: 1, itemRate: 5000, itemGstRate: 18, itemTotal: 5900 }
        ],
        bills: [
            { transactionNumber: 'BILL-202', transactionDate: '2024-01-15', dueDate: '2024-01-30', name: 'Vendor A', totalAmount: 2000, itemName: 'Server Rent', itemQuantity: 1, itemRate: 2000, itemGstRate: 18, itemTotal: 2360 }
        ],
        sales_orders: [
            { transactionNumber: 'SO-303', transactionDate: '2024-01-15', name: 'Acme Corp', totalAmount: 10000, itemName: 'Software Licenses', itemQuantity: 10, itemRate: 1000, itemGstRate: 18, itemTotal: 11800 }
        ],
        purchase_orders: [
            { transactionNumber: 'PO-404', transactionDate: '2024-01-15', name: 'Vendor B', totalAmount: 5000, itemName: 'Laptops', itemQuantity: 2, itemRate: 2500, itemGstRate: 18, itemTotal: 5900 }
        ],
        vendor_tds: [
            { vendorName: 'Vendor A', tdsApplicable: 'Yes', tdsSection: '194C', tdsRate: 1, pan: 'ABCDE1234F' },
            { vendorName: 'Vendor B', tdsApplicable: 'Yes', tdsSection: '194J', tdsRate: 10, pan: 'FGHIJ5678K' }
        ],
        tds_challans: [
            { bsrCode: '0123456', challanDate: '2024-01-15', challanNumber: '00123', amount: 5000, financialYear: '2023-24', section: '194C' }
        ]
    },
    zoho_books: {
        customers: [
            { "Customer Name": "Acme Corp", "Company Name": "Acme Corp", "Customer Email": "contact@acme.com", "Customer Phone": "9876543210", "GST Identification Number": "27ABCDE1234F1Z5", "Billing Address": "123 Business Park", "Billing City": "Mumbai", "Billing State": "Maharashtra", "Billing Zip Code": "400001" }
        ],
        products: [
            { "Item Name": "Consulting Service", "SKU": "SERV-001", "Rate": 5000, "Tax Percentage": 18, "Item Type": "Service" }
        ]
    },
    tally_prime: {
        customers: [
            { "Party Name": "Acme Corp", "Mailing Name": "Acme Corp", "Address": "123 Business Park", "State": "Maharashtra", "Pincode": "400001", "Email": "contact@acme.com", "Mobile No": "9876543210", "GstinUin": "27ABCDE1234F1Z5" }
        ],
        products: [
            { "Item Name": "Consulting Service", "Part No": "SERV-001", "Unit": "Hour", "Standard Rate": 5000, "Gst Rate": 18 }
        ]
    },
    busy: {
        customers: [
            { "Account Name": "Acme Corp", "Print Name": "Acme Corp", "Address": "123 Business Park", "City": "Mumbai", "State": "Maharashtra", "Pincode": "400001", "Email": "contact@acme.com", "Mobile No": "9876543210", "GST No.": "27ABCDE1234F1Z5" }
        ],
        products: [
            { "Item Name": "Consulting Service", "Alias": "SERV-001", "Print Name": "Consulting Service", "Unit": "Hour", "Sale Price": 5000, "Tax Rate": 18 }
        ],
        invoices: [
            { "Account Name": "Acme Corp", "Bill No.": "INV-101", "Date": "2024-01-15", "Net Amount": 5900, "Notes": "Historical migration" }
        ],
        bills: [
            { "Account Name": "Office Supplies Ltd", "Bill No.": "PUR-99", "Date": "2024-01-10", "Net Amount": 1200, "Notes": "Stationery" }
        ]
    },
    quickbooks: {
        customers: [
            { "Customer": "Acme Corp", "Email": "contact@acme.com", "Phone": "9876543210", "City": "Mumbai", "Main Address": "123 Business Park" }
        ],
        invoices: [
            { "No.": "INV-1001", "Date": "03/01/2024", "Customer": "Acme Corp", "Amount": 5900, "Product/Service": "Consulting", "Qty": 1, "Rate": 5000, "Tax": "GST 18%" }
        ]
    },
    sap_b1: {
        customers: [
            { "Card Name": "Acme Corp", "Card Code": "C0001", "E-Mail": "contact@acme.com", "Tax Id 0": "27ABCDE1234F1Z5", "Phone 1": "9876543210" }
        ],
        invoices: [
            { "Doc. No.": "10001", "Doc. Date": "20240301", "Card Name": "Acme Corp", "Doc. Total": 5900, "Item No.": "ITEM-001", "Item Description": "Consulting Service", "Quantity": 1, "Price": 5000 }
        ]
    }
};

const STEPS = [
    { id: 1, title: 'Select Source', icon: Database },
    { id: 2, title: 'Data Type', icon: Package },
    { id: 3, title: 'Upload File', icon: Upload },
    { id: 4, title: 'Map Fields', icon: Settings },
    { id: 5, title: 'Preview', icon: Table },
    { id: 6, title: 'Import', icon: Play },
];

const SOURCES = [
    { id: 'zoho_books', name: 'Zoho Books', description: 'Import from Zoho Books CSV exports' },
    { id: 'tally_prime', name: 'Tally Prime', description: 'Import from Tally XML/Excel exports' },
    { id: 'busy', name: 'Busy', description: 'Import from Busy Excel/CSV exports' },
    { id: 'quickbooks', name: 'QuickBooks', description: 'Import from QuickBooks CSV/Excel' },
    { id: 'sap_b1', name: 'SAP Business One', description: 'Import from SAP B1 Excel exports' },
    { id: 'generic', name: 'Generic CSV', description: 'Common data template' },
];

const DATA_CATEGORIES = [
    {
        name: 'Master Data',
        description: 'Core entities and ledger setup',
        types: [
            { id: 'customers', name: 'Customers', icon: Users },
            { id: 'vendors', name: 'Vendors', icon: Truck },
            { id: 'products', name: 'Items (Stock)', icon: Package },
            { id: 'accounts', name: 'Chart of Accounts', icon: Landmark },
            { id: 'opening_balances', name: 'Opening Balances', icon: RotateCcw },
        ]
    },
    {
        name: 'Transactions',
        description: 'Sales and purchase history',
        types: [
            { id: 'invoices', name: 'Invoices', icon: FileText },
            { id: 'bills', name: 'Vendor Bills', icon: Landmark },
            { id: 'sales_orders', name: 'Sales Orders', icon: Package },
            { id: 'purchase_orders', name: 'Purchase Orders', icon: Truck },
        ]
    },
    {
        name: 'Tax & Compliance',
        description: 'Indian tax specialization',
        types: [
            { id: 'vendor_tds', name: 'Vendor TDS Settings', icon: Settings },
            { id: 'tds_challans', name: 'TDS Challans', icon: FileText },
        ]
    }
];

const DATA_TYPES = DATA_CATEGORIES.flatMap(c => c.types);

function ImportWizardContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const { activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [step, setStep] = useState(1);
    const [source, setSource] = useState('');
    const [dataType, setDataType] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [parsedData, setParsedData] = useState<any[]>([]);
    const [finalMappedData, setFinalMappedData] = useState<any[]>([]);
    const [headers, setHeaders] = useState<string[]>([]);
    const [mapping, setMapping] = useState<Record<string, string>>({});
    const [importResults, setImportResults] = useState<any>(null);
    const [previewResults, setPreviewResults] = useState<any>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [skipInvalid, setSkipInvalid] = useState(true);
    const [overwrite, setOverwrite] = useState(false);
    const [merge, setMerge] = useState(false);
    const [autoCreateEntities, setAutoCreateEntities] = useState(false);
    const [batchProgress, setBatchProgress] = useState<string>('');
    const [expandedRow, setExpandedRow] = useState<number | null>(null);

    // Deep-linking support
    useEffect(() => {
        const type = searchParams.get('type');
        if (type && DATA_TYPES.some(d => d.id === type)) {
            setDataType(type);
            setSource('generic'); // Default source for shortcuts
            setStep(3); // Skip to upload
        }
    }, [searchParams]);

    // Auto-redirect if not logged in or no company selected
    useEffect(() => {
        if (!authLoading && !activeCompany) {
            toast({ title: 'Select a company first', variant: 'destructive' });
            router.push('/dashboard');
        }
    }, [activeCompany, authLoading]);

    const nextStep = () => setStep(s => Math.min(s + 1, 6));
    const prevStep = () => setStep(s => Math.max(s - 1, 1));

    const handleDownloadSample = () => {
        const sourceTemplates = SAMPLE_TEMPLATES[source] || SAMPLE_TEMPLATES.generic;
        const data = sourceTemplates[dataType] || SAMPLE_TEMPLATES.generic[dataType];

        if (!data) {
            toast({ title: 'Error', description: 'No sample template available for this selection', variant: 'destructive' });
            return;
        }

        const ws = XLSX.utils.json_to_sheet(data as any[]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Sample");
        XLSX.writeFile(wb, `${source || 'generic'}_${dataType}_sample.xlsx`);

        toast({ title: 'Success', description: 'Sample template downloaded' });
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            setFile(selectedFile);
            parseFile(selectedFile);
        }
    };

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const droppedFile = e.dataTransfer.files?.[0];
        if (droppedFile && /\.(csv|xlsx|xls|xml)$/i.test(droppedFile.name)) {
            setFile(droppedFile);
            parseFile(droppedFile);
        } else {
            toast({ title: 'Invalid file', description: 'Please upload a CSV, Excel, or XML file', variant: 'destructive' });
        }
    }, [source, dataType]);

    const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); }, []);
    const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); }, []);

    const downloadFailedRows = () => {
        if (!previewResults?.results) return;
        const failed = previewResults.results
            .filter((r: any) => !r.isValid)
            .map((r: any, i: number) => ({ ...r.row, _errors: r.errors.join('; ') }));
        if (failed.length === 0) { toast({ title: 'No errors', description: 'All rows are valid!' }); return; }
        const ws = XLSX.utils.json_to_sheet(failed);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Failed Rows');
        XLSX.writeFile(wb, `${dataType}_failed_rows.xlsx`);
        toast({ title: 'Downloaded', description: `${failed.length} failed rows exported` });
    };

    const downloadErrorReport = () => {
        if (!importResults?.errorLog) return;
        const ws = XLSX.utils.json_to_sheet(importResults.errorLog.map((e: any) => ({ ...e.row, _error: e.error })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Error Report');
        XLSX.writeFile(wb, `${dataType}_error_report.xlsx`);
    };

    const parseFile = async (selectedFile: File) => {
        setIsProcessing(true);
        try {
            if (selectedFile.name.endsWith('.xml') && source === 'tally_prime') {
                const text = await selectedFile.text();
                const response = await importApi.parseTally(text);
                // Tally parsing returns structured JSON directly
                setParsedData(response.data[dataType] || []);
                nextStep(); // Skip mapping if already structured from specialized parser? 
                // Or go to mapping if we want manual match
            } else {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const ab = e.target?.result;
                    const wb = XLSX.read(ab, { type: 'array' });
                    const ws = wb.Sheets[wb.SheetNames[0]];
                    const json: any[] = XLSX.utils.sheet_to_json(ws, { header: 1 });

                    if (json.length > 0) {
                        const fileHeaders = json[0] as string[];
                        setHeaders(fileHeaders);
                        setParsedData(json.slice(1));

                        // Auto-map: source-aware field matching for Busy, Tally, Zoho, QuickBooks, SAP
                        const defaultMapping: Record<string, string> = {};
                        const genericTemplate = SAMPLE_TEMPLATES.generic[dataType];

                        // Map of source-specific header aliases → generic system field
                        const HEADER_ALIASES: Record<string, string> = {
                            // Name
                            'item name': 'name', 'customer': 'name',
                            'opening balance': 'openingBalance', 'opening bal': 'openingBalance',
                            'opening amount': 'openingBalance', 'opening stock': 'quantity',
                            'stock': 'quantity', 'qty': 'quantity',
                            // Email
                            'email address': 'email', 'email id': 'email', 'customer email': 'email',
                            'contact email': 'email', 'e-mail': 'email',
                            // Phone
                            'mobile no': 'phone', 'mobile no.': 'phone', 'phone number': 'phone',
                            'mobile number': 'phone', 'contact number': 'phone', 'phone 1': 'phone',
                            // GSTIN
                            'gst no.': 'gstin', 'gst no': 'gstin', 'gst number': 'gstin',
                            'gst identification number': 'gstin', 'gstinuin': 'gstin',
                            'gstin/uin': 'gstin', 'tax id 0': 'gstin', 'lictradnum': 'gstin',
                            // SKU
                            'part no': 'sku', 'part no.': 'sku', 'item code': 'sku', 'alias': 'sku',
                            // Rate/Price
                            'sale price': 'rate', 'standard rate': 'rate', 'unit price': 'rate',
                            // Tax
                            'tax rate': 'gstRate', 'gst rate': 'gstRate', 'tax percentage': 'gstRate', 'tax %': 'gstRate',
                            // HSN
                            'hsn/sac': 'hsnCode', 'hsn code': 'hsnCode',
                            // Address
                            'billing address': 'address', 'main address': 'address',
                            'billing city': 'city', 'billing state': 'state',
                            'billing zip code': 'pincode', 'zip code': 'pincode',
                            // Transaction
                            'bill no.': 'transactionNumber', 'bill no': 'transactionNumber',
                            'invoice no.': 'transactionNumber', 'invoice number': 'transactionNumber',
                            'doc. no.': 'transactionNumber', 'voucher no': 'transactionNumber',
                            'no.': 'transactionNumber', 'order number': 'transactionNumber',
                            'doc. date': 'transactionDate', 'invoice date': 'transactionDate',
                            'bill date': 'transactionDate',
                            'net amount': 'totalAmount', 'doc. total': 'totalAmount',
                            // TDS
                            'pan/it no.': 'pan', 'pan no': 'pan', 'pan number': 'pan',
                            'tds applicable': 'tdsApplicable', 'tds nature of payment': 'tdsSection',
                            'wtax code': 'tdsSection',
                        };

                        if (genericTemplate) {
                            const templateKeys = Object.keys(genericTemplate[0]);
                            templateKeys.forEach(key => {
                                // 1. Exact match with generic key
                                let match = fileHeaders.find(h => h.toLowerCase() === key.toLowerCase());

                                // 2. Source-aware: find file header that aliases to this generic key
                                if (!match) {
                                    match = fileHeaders.find(h => HEADER_ALIASES[h.toLowerCase()] === key);
                                }

                                // 3. Try source-specific template key match
                                if (!match) {
                                    const srcTemplate = SAMPLE_TEMPLATES[source]?.[dataType];
                                    if (srcTemplate) {
                                        const srcKey = Object.keys(srcTemplate[0]).find(sk =>
                                            fileHeaders.some(fh => fh.toLowerCase() === sk.toLowerCase())
                                        );
                                        // Check if this source key corresponds to the same generic key position
                                        if (srcKey) {
                                            const srcKeys = Object.keys(srcTemplate[0]);
                                            const genKeys = Object.keys(genericTemplate[0]);
                                            const srcIdx = srcKeys.indexOf(srcKey);
                                            if (srcIdx !== -1 && genKeys[srcIdx] === key) {
                                                match = fileHeaders.find(fh => fh.toLowerCase() === srcKey.toLowerCase());
                                            }
                                        }
                                    }
                                }

                                if (match) defaultMapping[key] = match;
                            });
                        }
                        setMapping(defaultMapping);
                        nextStep();
                    }
                };
                reader.readAsArrayBuffer(selectedFile);
            }
        } catch (err) {
            toast({ title: 'Parsing Error', description: 'Failed to read file content', variant: 'destructive' });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleApplyMapping = async () => {
        const mapped = parsedData.map(row => {
            const newRow: any = {};

            // 1. Preserve ALL raw data using original headers (Backend's normalizeRow needs this)
            headers.forEach((header, idx) => {
                if (header) {
                    const cleanKey = header.toString().toLowerCase().replace(/[^a-z0-9]/g, '');
                    newRow[cleanKey] = row[idx];
                    // Also keep original case just in case
                    newRow[header] = row[idx];
                }
            });

            // 2. Overlay explicit mappings
            Object.keys(mapping).forEach(systemField => {
                const fileColumn = mapping[systemField];
                if (fileColumn) {
                    const colIdx = headers.indexOf(fileColumn);
                    if (colIdx !== -1) {
                        newRow[systemField] = row[colIdx];
                    }
                }
            });
            return newRow;
        });

        // Use a separate state for the final data to send to import/preview
        // to avoid corrupting the original parsedData if user goes back
        setFinalMappedData(mapped);

        // Auto-trigger preview when mapping is applied
        setIsProcessing(true);
        try {
            const previewResp = await importApi.preview({ source, dataType, data: mapped });
            setPreviewResults(previewResp.data?.data || previewResp.data);
            nextStep();
        } catch (err: any) {
            toast({
                title: 'Validation Failed',
                description: err.response?.data?.message || 'Error validating data',
                variant: 'destructive'
            });
        } finally {
            setIsProcessing(false);
        }
    };

    const startImport = async () => {
        setIsProcessing(true);
        try {
            let dataToImport = finalMappedData.length > 0 ? finalMappedData : parsedData;

            // If skipInvalid is on, filter out invalid rows based on preview
            if (skipInvalid && previewResults?.results) {
                const validIndices = previewResults.results
                    .map((r: any, i: number) => r.isValid ? i : -1)
                    .filter((i: number) => i !== -1);
                dataToImport = validIndices.map((i: number) => dataToImport[i]);
            }

            if (dataToImport.length === 0) {
                toast({ title: 'No valid data', description: 'No valid rows to import. Please fix errors and try again.', variant: 'destructive' });
                setIsProcessing(false);
                return;
            }

            const response = await importApi.execute({
                source,
                dataType,
                data: dataToImport,
                fileName: file?.name,
                options: { overwrite, merge, autoCreateEntities }
            });

            const initialBatch = response.data?.data || response.data;
            const batchId = initialBatch.id;

            if (!batchId) {
                setImportResults(initialBatch);
                nextStep();
                return;
            }

            // Start Polling for Progress
            let isDone = false;
            let pollCount = 0;
            const maxPolls = 120; // 10 minutes at 5s interval

            while (!isDone && pollCount < maxPolls) {
                const batchResp = await importApi.getBatch(batchId);
                const batch = batchResp.data?.data || batchResp.data;

                setBatchProgress(batch.status);

                if (['completed', 'failed', 'rolled_back'].includes(batch.status)) {
                    setImportResults(batch);
                    isDone = true;
                    nextStep();
                } else {
                    await new Promise(resolve => setTimeout(resolve, 3000));
                    pollCount++;
                }
            }
        } catch (err: any) {
            toast({ title: 'Import Failed', description: err.response?.data?.message || 'Error executing import', variant: 'destructive' });
        } finally {
            setIsProcessing(false);
            setBatchProgress('');
        }
    };

    if (authLoading) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Import Data</h1>
                        <div className={`h-4 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Phase: {STEPS[step - 1].title}</span>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => router.push('/import/history')} className={isDark ? 'text-gray-400 hover:text-white' : ''}>
                        View History <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                </header>

                {/* Wizard Progress */}
                <div className={`px-6 py-4 border-b ${isDark ? 'bg-[#1e2125] border-[#2d3136]' : 'bg-white border-gray-100'}`}>
                    <div className="flex items-center justify-between max-w-4xl mx-auto">
                        {STEPS.map((s, idx) => (
                            <div key={s.id} className="flex items-center flex-1 last:flex-initial">
                                <div className="flex flex-col items-center gap-1.5 relative z-10">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${step === s.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20 scale-110' :
                                        step > s.id ? 'bg-green-500 text-white' :
                                            isDark ? 'bg-[#2d3136] text-gray-500' : 'bg-gray-100 text-gray-400'
                                        }`}>
                                        {step > s.id ? <Check className="w-4 h-4" /> : s.id}
                                    </div>
                                    <span className={`text-[10px] whitespace-nowrap font-medium ${step === s.id ? 'text-blue-500' : isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        {s.title}
                                    </span>
                                </div>
                                {idx < STEPS.length - 1 && (
                                    <div className={`flex-1 h-0.5 mx-4 transition-colors duration-500 ${step > s.id ? 'bg-green-500' : isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}></div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                <main className="flex-1 overflow-y-auto p-8">
                    <div className="w-full max-w-4xl mx-auto pb-20">
                        <AnimatePresence mode="wait">
                            {/* Step 1: Select Source */}
                            {step === 1 && (
                                <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                                    <div className="text-center mb-8">
                                        <h2 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>Where is your data coming from?</h2>
                                        <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Select the source of your backup or export files</p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        {SOURCES.map((s) => (
                                            <Card
                                                key={s.id}
                                                onClick={() => { setSource(s.id); nextStep(); }}
                                                className={`p-6 cursor-pointer group transition-all duration-200 border-2 ${source === s.id ? 'border-blue-600 ring-4 ring-blue-500/10 shadow-xl' :
                                                    isDark ? 'bg-[#232629] border-[#2d3136] hover:border-blue-500/50' : 'bg-white border-gray-200 hover:border-blue-200 shadow-sm'
                                                    }`}
                                            >
                                                <div className="flex items-start gap-4">
                                                    <div className={`p-3 rounded-xl transition-colors ${source === s.id ? 'bg-blue-600 text-white' : isDark ? 'bg-[#2d3136] text-gray-400 group-hover:bg-blue-500/10 group-hover:text-blue-500' : 'bg-blue-50 text-blue-600 group-hover:bg-blue-100'}`}>
                                                        <Database className="w-6 h-6" />
                                                    </div>
                                                    <div>
                                                        <h3 className={`font-semibold mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>{s.name}</h3>
                                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{s.description}</p>
                                                    </div>
                                                </div>
                                            </Card>
                                        ))}
                                    </div>
                                </motion.div>
                            )}

                            {/* Step 2: Select Data Type */}
                            {step === 2 && (
                                <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8 w-full">
                                    <div className="text-center">
                                        <h2 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>What do you want to import?</h2>
                                        <p className={`${isDark ? 'text-gray-400' : 'text-gray-500'} mb-8`}>Select a data type to begin the mapping process</p>
                                    </div>

                                    <div className="space-y-10">
                                        {DATA_CATEGORIES.map((category) => (
                                            <div key={category.name} className="space-y-4">
                                                <div className="flex items-center gap-3 px-2">
                                                    <h3 className={`font-bold text-sm tracking-widest uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        {category.name}
                                                    </h3>
                                                    <div className={`flex-1 h-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}></div>
                                                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${isDark ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                                                        {category.description}
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                                                    {category.types.map((t) => (
                                                        <Card
                                                            key={t.id}
                                                            onClick={() => { setDataType(t.id); nextStep(); }}
                                                            className={`p-6 flex flex-col items-center gap-4 cursor-pointer transition-all duration-300 border-2 group ${dataType === t.id ? 'border-blue-600 bg-blue-600/5 shadow-lg' : isDark ? 'bg-[#232629] border-[#2d3136] hover:border-blue-500/50 hover:bg-[#2d3136]/50' : 'bg-white border-gray-100 hover:border-blue-200 hover:bg-gray-50 shadow-sm'
                                                                }`}
                                                        >
                                                            <div className={`p-4 rounded-2xl transition-all duration-300 ${dataType === t.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/40' : isDark ? 'bg-[#2d3136] text-gray-400 group-hover:bg-blue-500/10 group-hover:text-blue-500' : 'bg-blue-50 text-blue-600 group-hover:bg-blue-100'}`}>
                                                                <t.icon className="w-8 h-8" />
                                                            </div>
                                                            <span className={`font-semibold text-sm ${isDark ? 'text-white' : 'text-gray-800'}`}>{t.name}</span>
                                                        </Card>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="flex justify-center pt-8">
                                        <Button variant="ghost" onClick={prevStep} className="text-gray-500 hover:bg-transparent">
                                            <ChevronLeft className="w-4 h-4 mr-2" /> Change Data Source
                                        </Button>
                                    </div>
                                </motion.div>
                            )}

                            {/* Step 3: Upload */}
                            {step === 3 && (
                                <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                                    <div className="text-center mb-8">
                                        <h2 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>Upload {DATA_TYPES.find(d => d.id === dataType)?.name} File</h2>
                                        <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Drag & drop or click to browse — CSV, Excel, or XML</p>
                                    </div>

                                    <div
                                        onDrop={handleDrop}
                                        onDragOver={handleDragOver}
                                        onDragLeave={handleDragLeave}
                                        className={`relative border-2 border-dashed rounded-2xl p-16 text-center transition-all duration-300 ${isDragging
                                            ? 'border-blue-500 bg-blue-500/10 scale-[1.02] shadow-xl shadow-blue-500/10'
                                            : file
                                                ? isDark ? 'border-green-500/50 bg-green-500/5' : 'border-green-400 bg-green-50/50'
                                                : isDark ? 'border-[#3d4148] bg-[#232629]/50 hover:bg-[#232629] hover:border-blue-500/50' : 'border-gray-200 bg-white hover:border-blue-400 hover:bg-blue-50/20'
                                            }`}
                                    >
                                        <input type="file" id="import-file" className="hidden" accept=".csv,.xlsx,.xls,.xml" onChange={handleFileChange} disabled={isProcessing} />
                                        <label htmlFor="import-file" className="cursor-pointer">
                                            <motion.div
                                                animate={isDragging ? { scale: 1.15, y: -5 } : { scale: 1, y: 0 }}
                                                className={`w-20 h-20 rounded-2xl mx-auto flex items-center justify-center mb-6 transition-colors ${isDragging ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                                                    : file ? 'bg-green-500/20 text-green-500'
                                                        : isDark ? 'bg-[#2d3136] text-blue-400' : 'bg-blue-100 text-blue-600'
                                                    }`}
                                            >
                                                {isProcessing ? <RotateCcw className="w-9 h-9 animate-spin" /> : file ? <CheckCircle2 className="w-9 h-9" /> : <Upload className="w-9 h-9" />}
                                            </motion.div>
                                            <h3 className={`font-semibold text-lg mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                {isDragging ? 'Drop your file here!' : file ? file.name : 'Click to browse or drag & drop'}
                                            </h3>
                                            {file && <p className={`text-sm mb-1 ${isDark ? 'text-green-400' : 'text-green-600'}`}>✓ File loaded — {(file.size / 1024).toFixed(1)} KB</p>}
                                            <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Supported: .CSV, .XLSX, .XLS, .XML (max 10MB)</p>
                                        </label>
                                    </div>

                                    <div className={`flex justify-between items-center p-4 rounded-xl ${isDark ? 'bg-blue-500/10 border border-blue-500/20' : 'bg-blue-50 border border-blue-100'}`}>
                                        <div className="flex items-center gap-3">
                                            <HelpCircle className="text-blue-500 w-5 h-5" />
                                            <span className={`text-sm font-medium ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>Need a template for {dataType}?</span>
                                        </div>
                                        <Button size="sm" variant="outline" onClick={handleDownloadSample} className="bg-transparent border-blue-500/50 text-blue-500 hover:bg-blue-500/20">
                                            <Download className="w-4 h-4 mr-2" /> Download Sample
                                        </Button>
                                    </div>

                                    <div className="flex justify-between mt-8">
                                        <Button variant="ghost" onClick={prevStep} className="text-gray-500">Back</Button>
                                    </div>
                                </motion.div>
                            )}

                            {/* Step 4: Map Fields */}
                            {step === 4 && (
                                <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                                    <div className="text-center mb-8">
                                        <h2 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>Map Your Columns</h2>
                                        <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Match your file columns to Accula's system fields</p>
                                    </div>

                                    <Card className={`p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-2 gap-4 pb-2 border-b border-gray-200 dark:border-gray-700 font-medium text-sm text-gray-500">
                                                <span>System Field</span>
                                                <span>Your File Column</span>
                                            </div>
                                            {SAMPLE_TEMPLATES.generic[dataType] && Object.keys(SAMPLE_TEMPLATES.generic[dataType][0]).map((field) => (
                                                <div key={field} className="grid grid-cols-2 gap-4 items-center">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{field}</span>
                                                        {mapping[field] && <Badge className="text-[10px] px-1.5 py-0 bg-green-500/10 text-green-500 border-green-500/20">Auto</Badge>}
                                                    </div>
                                                    <select
                                                        className={`w-full p-2.5 rounded-lg border text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'bg-white border-gray-300 text-gray-900'} focus:ring-2 focus:ring-blue-500 outline-none`}
                                                        value={mapping[field] || ''}
                                                        onChange={(e) => setMapping(prev => ({ ...prev, [field]: e.target.value }))}
                                                    >
                                                        <option value="">Select Column</option>
                                                        {headers.map(h => (
                                                            <option key={h} value={h}>{h}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            ))}
                                        </div>
                                    </Card>

                                    <div className="flex justify-between mt-8">
                                        <Button variant="ghost" onClick={prevStep} className="text-gray-500">Back</Button>
                                        <Button onClick={handleApplyMapping} disabled={isProcessing} className="bg-blue-600 hover:bg-blue-700">
                                            {isProcessing ? <><RotateCcw className="w-4 h-4 mr-2 animate-spin" /> Validating...</> : 'Continue to Preview'}
                                        </Button>
                                    </div>
                                </motion.div>
                            )}

                            {/* Step 5: Preview & Validate */}
                            {step === 5 && (
                                <motion.div key="step5" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6 w-full">
                                    <div className="flex items-center justify-between mb-2">
                                        <h2 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Preview &amp; Validate</h2>
                                        <div className="flex items-center gap-3">
                                            {previewResults?.summary && (
                                                <Button size="sm" variant="outline" onClick={downloadFailedRows} disabled={previewResults.summary.invalidRows === 0}
                                                    className={`text-xs ${isDark ? 'border-[#3d4148] text-gray-400 hover:text-white' : ''}`}>
                                                    <Download className="w-3.5 h-3.5 mr-1.5" /> Export Errors
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Readiness Score Bar */}
                                    {previewResults?.summary && (
                                        <div className={`rounded-2xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                            <div className="flex items-center justify-between mb-3">
                                                <span className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-800'}`}>
                                                    <Zap className="w-4 h-4 inline mr-1.5 text-blue-500" />Data Readiness
                                                </span>
                                                <span className={`text-2xl font-bold ${previewResults.summary.readinessScore >= 80 ? 'text-green-500' :
                                                    previewResults.summary.readinessScore >= 50 ? 'text-yellow-500' : 'text-red-500'
                                                    }`}>{previewResults.summary.readinessScore}%</span>
                                            </div>
                                            <div className={`w-full h-3 rounded-full overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-100'}`}>
                                                <motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${previewResults.summary.readinessScore}%` }}
                                                    transition={{ duration: 1, ease: 'easeOut' }}
                                                    className={`h-full rounded-full ${previewResults.summary.readinessScore >= 80 ? 'bg-gradient-to-r from-green-500 to-emerald-400' :
                                                        previewResults.summary.readinessScore >= 50 ? 'bg-gradient-to-r from-yellow-500 to-amber-400' : 'bg-gradient-to-r from-red-500 to-rose-400'
                                                        }`}
                                                />
                                            </div>
                                            <div className="grid grid-cols-4 gap-4 mt-4 text-center">
                                                <div>
                                                    <p className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{previewResults.summary.totalRows}</p>
                                                    <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total</p>
                                                </div>
                                                <div>
                                                    <p className="text-lg font-bold text-green-500">{previewResults.summary.validRows}</p>
                                                    <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Valid</p>
                                                </div>
                                                <div>
                                                    <p className="text-lg font-bold text-red-500">{previewResults.summary.invalidRows}</p>
                                                    <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Errors</p>
                                                </div>
                                                <div>
                                                    <p className="text-lg font-bold text-yellow-500">{previewResults.summary.conflicts}</p>
                                                    <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Conflicts</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Preview Table */}
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <div className="max-h-[380px] overflow-y-auto">
                                            <table className="w-full text-sm text-left">
                                                <thead className={`sticky top-0 z-10 ${isDark ? 'bg-[#1a1d21] text-gray-400 border-b border-[#2d3136]' : 'bg-gray-50 text-gray-600 border-b border-gray-200'}`}>
                                                    <tr>
                                                        <th className="px-4 py-3 font-medium w-12">#</th>
                                                        <th className="px-4 py-3 font-medium">Name/Title</th>
                                                        <th className="px-4 py-3 font-medium">Key Field</th>
                                                        <th className="px-4 py-3 font-medium text-right">Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {previewResults?.results?.slice(0, 100).map((res: any, i: number) => (
                                                        <React.Fragment key={i}>
                                                            <tr
                                                                onClick={() => setExpandedRow(expandedRow === i ? null : i)}
                                                                className={`border-b cursor-pointer transition-colors ${expandedRow === i
                                                                    ? isDark ? 'bg-blue-500/5 border-blue-500/20' : 'bg-blue-50/50 border-blue-100'
                                                                    : isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50 text-gray-300' : 'border-gray-50 hover:bg-gray-50/80 text-gray-700'
                                                                    }`}
                                                            >
                                                                <td className="px-4 py-3 text-xs text-gray-500">{i + 1}</td>
                                                                <td className="px-4 py-3 truncate max-w-[180px] font-medium">
                                                                    {res.row.name || res.row.title || res.row.transactionNumber || 'unnamed'}
                                                                </td>
                                                                <td className={`px-4 py-3 text-xs truncate max-w-[150px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                    {res.row.gstin || res.row.sku || res.row.transactionNumber || res.row.email || res.row.bsrCode || '-'}
                                                                </td>
                                                                <td className="px-4 py-3 text-right">
                                                                    <div className="flex items-center justify-end gap-2">
                                                                        {res.isValid ? (
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-500/10 text-green-500">
                                                                                <CheckCircle2 className="w-3 h-3 mr-1" /> Valid
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/10 text-red-500">
                                                                                <XCircle className="w-3 h-3 mr-1" /> {res.errors.length} error{res.errors.length > 1 ? 's' : ''}
                                                                            </span>
                                                                        )}
                                                                        {res.warnings.length > 0 && (
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-yellow-500/10 text-yellow-600">
                                                                                <AlertTriangle className="w-3 h-3 mr-1" /> {res.warnings.length}
                                                                            </span>
                                                                        )}
                                                                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expandedRow === i ? 'rotate-180' : ''} ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                            {/* Expanded Detail Row */}
                                                            <AnimatePresence>
                                                                {expandedRow === i && (
                                                                    <tr>
                                                                        <td colSpan={4} className="p-0">
                                                                            <motion.div
                                                                                initial={{ height: 0, opacity: 0 }}
                                                                                animate={{ height: 'auto', opacity: 1 }}
                                                                                exit={{ height: 0, opacity: 0 }}
                                                                                transition={{ duration: 0.2 }}
                                                                                className="overflow-hidden"
                                                                            >
                                                                                <div className={`px-6 py-4 ${isDark ? 'bg-[#1a1d21] border-b border-[#2d3136]' : 'bg-gray-50 border-b border-gray-100'}`}>
                                                                                    {res.errors.length > 0 && (
                                                                                        <div className="mb-3">
                                                                                            <p className="text-xs font-semibold text-red-500 mb-1.5">Errors:</p>
                                                                                            {res.errors.map((err: string, ei: number) => (
                                                                                                <p key={ei} className="text-xs text-red-400 flex items-start gap-1.5 mb-1">
                                                                                                    <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" /> {err}
                                                                                                </p>
                                                                                            ))}
                                                                                        </div>
                                                                                    )}
                                                                                    {res.warnings.length > 0 && (
                                                                                        <div className="mb-3">
                                                                                            <p className="text-xs font-semibold text-yellow-500 mb-1.5">Warnings:</p>
                                                                                            {res.warnings.map((w: string, wi: number) => (
                                                                                                <p key={wi} className="text-xs text-yellow-500 flex items-start gap-1.5 mb-1">
                                                                                                    <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" /> {w}
                                                                                                </p>
                                                                                            ))}
                                                                                        </div>
                                                                                    )}
                                                                                    <div className="flex flex-wrap gap-x-6 gap-y-1.5 mt-2">
                                                                                        {Object.entries(res.row).filter(([k]) => !k.startsWith('_')).slice(0, 10).map(([k, v]) => (
                                                                                            <div key={k} className="text-[11px]">
                                                                                                <span className={isDark ? 'text-gray-600' : 'text-gray-400'}>{k}: </span>
                                                                                                <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{String(v || '-')}</span>
                                                                                            </div>
                                                                                        ))}
                                                                                    </div>
                                                                                </div>
                                                                            </motion.div>
                                                                        </td>
                                                                    </tr>
                                                                )}
                                                            </AnimatePresence>
                                                        </React.Fragment>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {parsedData.length > 100 && (
                                        <p className={`text-xs text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Showing first 100 of {parsedData.length} records. Click any row for details.</p>
                                    )}

                                    {/* Import Options + Action Bar */}
                                    <div className={`p-6 rounded-2xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-100 shadow-sm'}`}>
                                        <h4 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Import Settings</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                                            {/* Skip Invalid Toggle */}
                                            <label className="flex items-center gap-3 cursor-pointer group">
                                                <div className={`relative w-10 h-5 rounded-full transition-colors ${skipInvalid ? 'bg-blue-600' : isDark ? 'bg-[#3d4148]' : 'bg-gray-200'}`}
                                                    onClick={() => setSkipInvalid(!skipInvalid)}>
                                                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${skipInvalid ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                </div>
                                                <div>
                                                    <span className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Skip invalid rows</span>
                                                    <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Import only valid rows</p>
                                                </div>
                                                {skipInvalid && previewResults?.summary && (
                                                    <Badge className="text-[10px] bg-blue-500/10 text-blue-500 border-blue-500/20">
                                                        {previewResults.summary.validRows} will import
                                                    </Badge>
                                                )}
                                            </label>

                                            {/* Overwrite Toggle */}
                                            <label className="flex items-center gap-3 cursor-pointer group">
                                                <div className={`relative w-10 h-5 rounded-full transition-colors ${overwrite ? 'bg-orange-500' : isDark ? 'bg-[#3d4148]' : 'bg-gray-200'}`}
                                                    onClick={() => setOverwrite(!overwrite)}>
                                                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${overwrite ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                </div>
                                                <div>
                                                    <span className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Overwrite existing</span>
                                                    <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Update duplicates instead of skip</p>
                                                </div>
                                                {overwrite && (
                                                    <Badge className="text-[10px] bg-orange-500/10 text-orange-500 border-orange-500/20">Active</Badge>
                                                )}
                                            </label>

                                            {/* Auto-Create Entities Toggle (only for transactions) */}
                                            {['invoices', 'bills', 'sales_orders', 'purchase_orders'].includes(dataType) && (
                                                <label className="flex items-center gap-3 cursor-pointer group">
                                                    <div className={`relative w-10 h-5 rounded-full transition-colors ${autoCreateEntities ? 'bg-green-500' : isDark ? 'bg-[#3d4148]' : 'bg-gray-200'}`}
                                                        onClick={() => setAutoCreateEntities(!autoCreateEntities)}>
                                                        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${autoCreateEntities ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </div>
                                                    <div>
                                                        <span className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Auto-create entities</span>
                                                        <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Create missing customers/vendors</p>
                                                    </div>
                                                    {autoCreateEntities && (
                                                        <Badge className="text-[10px] bg-green-500/10 text-green-500 border-green-500/20">Active</Badge>
                                                    )}
                                                </label>
                                            )}

                                            {/* Merge Toggle (Only shown if Overwrite is ON) */}
                                            {overwrite && (
                                                <label className="flex items-center gap-3 cursor-pointer group">
                                                    <div className={`relative w-10 h-5 rounded-full transition-colors ${merge ? 'bg-indigo-500' : isDark ? 'bg-[#3d4148]' : 'bg-gray-200'}`}
                                                        onClick={() => setMerge(!merge)}>
                                                        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${merge ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </div>
                                                    <div>
                                                        <span className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Merge fields</span>
                                                        <p className={`text-[11px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Keep existing data for empty columns</p>
                                                    </div>
                                                    {merge && (
                                                        <Badge className="text-[10px] bg-indigo-500/10 text-indigo-500 border-indigo-500/20">Partial Update</Badge>
                                                    )}
                                                </label>
                                            )}
                                        </div>
                                        <div className="flex justify-between items-center text-center">
                                            <Button variant="outline" onClick={() => setStep(3)} className={isDark ? 'border-[#2d3136]' : ''}>Re-upload</Button>
                                            <div className="flex flex-col items-end gap-2">
                                                {isProcessing && batchProgress && (
                                                    <p className="text-xs text-blue-500 animate-pulse font-medium">{batchProgress}...</p>
                                                )}
                                                <Button onClick={startImport} disabled={isProcessing} className="bg-blue-600 hover:bg-blue-700 px-6 min-w-[140px]">
                                                    {isProcessing ? <RotateCcw className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
                                                    {isProcessing ? 'Importing...' : 'Start Import'}
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {/* Step 6: Import Results */}
                            {step === 6 && (
                                <motion.div key="step6" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className={`space-y-8 text-center p-12 rounded-3xl border shadow-2xl ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-100'}`}>
                                    <motion.div
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.2 }}
                                        className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${importResults?.errorCount === importResults?.totalRows ? 'bg-red-500' : 'bg-green-500'
                                            } text-white`}
                                    >
                                        {importResults?.errorCount === importResults?.totalRows ? <XCircle className="w-10 h-10" /> : <Check className="w-10 h-10" />}
                                    </motion.div>
                                    <div>
                                        <h2 className={`text-3xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {importResults?.errorCount === importResults?.totalRows ? 'Import Failed' : 'Import Complete!'}
                                        </h2>
                                        <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                            {importResults?.errorCount === importResults?.totalRows
                                                ? 'All rows failed. Download the error report to see details.'
                                                : 'Data successfully migrated to Accula'}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-3 gap-6 max-w-lg mx-auto py-8">
                                        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}
                                            className="bg-green-500/10 p-5 rounded-2xl border border-green-500/20">
                                            <p className="text-xs font-semibold text-green-600 uppercase mb-1">Success</p>
                                            <p className="text-3xl font-bold text-green-500">{importResults?.successCount || 0}</p>
                                        </motion.div>
                                        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }}
                                            className="bg-yellow-500/10 p-5 rounded-2xl border border-yellow-500/20">
                                            <p className="text-xs font-semibold text-yellow-600 uppercase mb-1">Skipped</p>
                                            <p className="text-3xl font-bold text-yellow-500">{importResults?.skippedCount || 0}</p>
                                        </motion.div>
                                        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }}
                                            className="bg-red-500/10 p-5 rounded-2xl border border-red-500/20">
                                            <p className="text-xs font-semibold text-red-600 uppercase mb-1">Errors</p>
                                            <p className="text-3xl font-bold text-red-500">{importResults?.errorCount || 0}</p>
                                        </motion.div>
                                    </div>

                                    <div className="flex gap-4 justify-center mt-4 flex-wrap">
                                        <Button onClick={() => router.push(`/${dataType}`)} variant="default" className="bg-blue-600 hover:bg-blue-700 px-8">
                                            View Imported {DATA_TYPES.find(d => d.id === dataType)?.name}
                                        </Button>
                                        {importResults?.errorLog?.length > 0 && (
                                            <Button onClick={downloadErrorReport} variant="outline" className={isDark ? 'border-red-500/30 text-red-400 hover:bg-red-500/10' : 'border-red-200 text-red-600 hover:bg-red-50'}>
                                                <Download className="w-4 h-4 mr-2" /> Download Error Report
                                            </Button>
                                        )}
                                        <Button onClick={() => setStep(1)} variant="outline" className={isDark ? 'border-[#2d3136] text-gray-400' : ''}>Import More</Button>
                                    </div>

                                    {/* Inline Error Log */}
                                    {importResults?.errorLog?.length > 0 && (
                                        <div className="mt-8 text-left">
                                            <h4 className={`text-sm font-semibold mb-3 ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                                                <AlertCircle className="w-4 h-4 inline mr-2" />
                                                Failed Rows ({importResults.errorLog.length})
                                            </h4>
                                            <div className="space-y-2 max-h-64 overflow-y-auto">
                                                {importResults.errorLog.slice(0, 20).map((err: any, i: number) => (
                                                    <div key={i} className={`p-3 rounded-xl border ${isDark ? 'bg-red-500/5 border-red-500/15' : 'bg-red-50/50 border-red-100'}`}>
                                                        <div className="flex items-start gap-2">
                                                            <XCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                                                            <div className="flex-1 min-w-0">
                                                                <p className={`text-xs font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                                    {err.row?.name || `Row ${i + 1}`}
                                                                    {err.field && (
                                                                        <Badge className="ml-2 text-[9px] bg-red-500/10 text-red-500 border-red-500/20">{err.field}</Badge>
                                                                    )}
                                                                </p>
                                                                <p className={`text-[11px] mt-0.5 ${isDark ? 'text-red-400/80' : 'text-red-600/80'}`}>{err.error}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                                {importResults.errorLog.length > 20 && (
                                                    <p className={`text-xs text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        +{importResults.errorLog.length - 20} more errors. Download for full report.
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </main >
            </div >
        </div >
    );
}

export default function ImportWizard() {
    return (
        <Suspense fallback={
            <div className="flex h-screen items-center justify-center bg-[#1a1d21]">
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent"></div>
            </div>
        }>
            <ImportWizardContent />
        </Suspense>
    );
}
