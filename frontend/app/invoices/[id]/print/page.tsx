'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { invoiceApi } from '@/lib/api-client';
import { Loader2, ArrowLeft, Printer, FileText } from 'lucide-react';
import { paginateItems, aggregateHSN } from './invoicePrintUtils';
import ClassicTemplate from './ClassicTemplate';
import ModernTemplate from './ModernTemplate';

/* ═══════════════════════════════════════════════════════ */
/*         PRINT INVOICE PAGE — Template Controller       */
/* ═══════════════════════════════════════════════════════ */
export default function PrintInvoicePage() {
    const { id } = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user, employee, activeCompany } = useAuth();
    const [invoice, setInvoice] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    // Template selection from query param (default: classic)
    const template = searchParams.get('template') || 'classic';

    useEffect(() => {
        if ((user || employee) && activeCompany && id) {
            invoiceApi.getById(id as string)
                .then(res => setInvoice(res.data?.invoice || res.data?.data || res.data))
                .catch(() => { })
                .finally(() => setLoading(false));
        }
    }, [user, employee, activeCompany, id]);

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
            <Loader2 className="animate-spin" style={{ width: 40, height: 40, color: '#2563eb' }} />
        </div>
    );

    if (!invoice) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: 12 }}>
            <p>Invoice not found</p>
            <button onClick={() => router.back()}>Go Back</button>
        </div>
    );

    const company = activeCompany as any;
    const customer = invoice.customer || {};
    const items: any[] = invoice.items || [];

    // Paginate items (10 per page)
    const pages = paginateItems(items);
    const hsnRows = aggregateHSN(items);

    const handlePrint = () => window.print();

    const templateProps = { invoice, company, customer, items, pages, hsnRows };

    return (
        <>
            {/* ── Print Bar ── */}
            <style jsx global>{`
                @media print { .no-print { display: none !important; } }
                .print-bar {
                  max-width: 210mm; margin: 12px auto 0; display: flex; gap: 10px; justify-content: space-between; align-items: center;
                }
                .print-bar-actions { display: flex; gap: 10px; }
                .print-bar button {
                  display: inline-flex; align-items: center; gap: 6px; padding: 8px 18px;
                  border: 1px solid #d1d5db; border-radius: 6px; background: #fff;
                  font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.15s;
                }
                .print-bar button:hover { background: #f3f4f6; }
                .print-bar .btn-primary { background: #2563eb; color: #fff; border-color: #2563eb; }
                .print-bar .btn-primary:hover { background: #1d4ed8; }
                .print-bar .template-switcher {
                  display: flex; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;
                }
                .print-bar .template-btn {
                  padding: 8px 16px; font-size: 12px; font-weight: 500; border: none;
                  background: #fff; cursor: pointer; transition: all 0.15s; display: flex; align-items: center; gap: 6px;
                }
                .print-bar .template-btn:hover { background: #f3f4f6; }
                .print-bar .template-btn.active { background: #6366f1; color: #fff; }
            `}</style>

            <div className="print-bar no-print">
                <div className="template-switcher">
                    <button
                        className={`template-btn ${template === 'classic' ? 'active' : ''}`}
                        onClick={() => router.replace(`/invoices/${id}/print?template=classic`)}
                    >
                        <FileText size={14} /> Classic
                    </button>
                    <button
                        className={`template-btn ${template === 'modern' ? 'active' : ''}`}
                        onClick={() => router.replace(`/invoices/${id}/print?template=modern`)}
                    >
                        <FileText size={14} /> Modern
                    </button>
                </div>
                <div className="print-bar-actions">
                    <button onClick={() => router.back()}><ArrowLeft size={16} /> Back</button>
                    <button className="btn-primary" onClick={handlePrint}><Printer size={16} /> Print</button>
                </div>
            </div>

            {/* ── Selected Template ── */}
            {template === 'modern'
                ? <ModernTemplate {...templateProps} />
                : <ClassicTemplate {...templateProps} />
            }
        </>
    );
}
