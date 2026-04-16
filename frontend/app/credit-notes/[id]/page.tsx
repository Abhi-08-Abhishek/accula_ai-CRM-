'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { creditNoteApi } from '@/lib/api-client';
import { useToast } from '@/components/ui/use-toast';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Loader2, ArrowLeft, Edit, Building2, User2, FileText, CheckCircle, XCircle, Package } from 'lucide-react';
import { format } from 'date-fns';

const statusConfig: Record<string, { color: string; bg: string; icon: any; borderColor: string }> = {
    Open: { color: 'text-blue-600', bg: 'bg-blue-100', icon: FileText, borderColor: 'border-blue-300' },
    Closed: { color: 'text-green-600', bg: 'bg-green-100', icon: CheckCircle, borderColor: 'border-green-300' },
    Void: { color: 'text-gray-600', bg: 'bg-gray-100', icon: XCircle, borderColor: 'border-gray-300' },
};

export default function ViewCreditNotePage() {
    const { id } = useParams();
    const { user, employee, activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [creditNote, setCreditNote] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const formatCurrency = (v: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(v || 0);

    useEffect(() => {
        if ((user || employee) && activeCompany && id) fetchCreditNote();
    }, [user, employee, activeCompany, id]);

    const fetchCreditNote = async () => {
        try {
            setLoading(true);
            const res = await creditNoteApi.getById(id as string);
            setCreditNote(res.data?.creditNote || res.data);
        } catch (err: any) {
            console.error('Failed to load credit note:', err);
            toast({ title: 'Error', description: 'Failed to load credit note', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <Loader2 className="animate-spin h-10 w-10 text-green-600 mx-auto" />
                    <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading credit note...</p>
                </div>
            </div>
        );
    }

    if (!creditNote) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <Package className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                    <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Credit note not found</p>
                    <Button variant="outline" className="mt-4" onClick={() => router.push('/credit-notes')}>
                        Back to Credit Notes
                    </Button>
                </div>
            </div>
        );
    }

    const config = statusConfig[creditNote.status] || statusConfig.Open;
    const StatusIcon = config.icon;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.push('/credit-notes')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Credit Note {creditNote.creditNoteNumber}
                        </h1>
                        <Badge variant="outline" className={cn("inline-flex items-center gap-1.5", config.bg, config.color, config.borderColor)}>
                            <StatusIcon size={12} />{creditNote.status}
                        </Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto space-y-6">
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                            <div className={`rounded-xl border p-8 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                {/* Header Section */}
                                <div className="flex justify-between flex-wrap gap-6 border-b pb-6 mb-6" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                    <div>
                                        <div className="flex items-center gap-2 mb-2">
                                            <Building2 className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                            <span className={`text-xs uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>From</span>
                                        </div>
                                        <h3 className={`font-semibold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{activeCompany?.name}</h3>
                                        <div className={`text-sm mt-1 space-y-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                            <p>{activeCompany?.addressLine1}</p>
                                            <p>{activeCompany?.city}, {activeCompany?.state}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Credit Note Date</div>
                                        <div className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {creditNote.date ? format(new Date(creditNote.date), 'dd MMM yyyy') : '-'}
                                        </div>
                                        {creditNote.referenceNumber && (
                                            <>
                                                <div className={`text-xs mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Reference</div>
                                                <div className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{creditNote.referenceNumber}</div>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Customer */}
                                <div className="border-b pb-6 mb-6" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                    <div className="flex items-center gap-2 mb-2">
                                        <User2 className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                        <span className={`text-xs uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Customer</span>
                                    </div>
                                    <h4 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{creditNote.customer?.name}</h4>
                                    <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                        {creditNote.customer?.email} {creditNote.customer?.phone && `• ${creditNote.customer.phone}`}
                                    </div>
                                </div>

                                {/* Items Table */}
                                {creditNote.items?.length > 0 && (
                                    <div className={`rounded-lg border overflow-hidden ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                        <Table>
                                            <TableHeader>
                                                <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                                    <TableHead className={`text-center ${isDark ? 'text-gray-400' : ''}`}>Qty</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Rate</TableHead>
                                                    <TableHead className={`text-center ${isDark ? 'text-gray-400' : ''}`}>Tax</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {creditNote.items.map((item: any, i: number) => (
                                                    <TableRow key={i} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                        <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{item.description}</TableCell>
                                                        <TableCell className={`text-center ${isDark ? 'text-gray-300' : ''}`}>{item.quantity}</TableCell>
                                                        <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{formatCurrency(item.rate)}</TableCell>
                                                        <TableCell className={`text-center ${isDark ? 'text-gray-300' : ''}`}>{item.taxRate || 0}%</TableCell>
                                                        <TableCell className={`text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(item.amount)}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}

                                {/* Totals */}
                                <div className="flex justify-end mt-6">
                                    <div className="w-72 space-y-2">
                                        <div className="flex justify-between">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Subtotal</span>
                                            <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(creditNote.subtotal || 0)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Tax</span>
                                            <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(creditNote.taxAmount || 0)}</span>
                                        </div>
                                        <div className={`border-t pt-2 flex justify-between text-lg font-bold ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                            <span className={isDark ? 'text-white' : 'text-gray-900'}>Total</span>
                                            <span className="text-green-600">{formatCurrency(creditNote.totalAmount || 0)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Applied</span>
                                            <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{formatCurrency(creditNote.appliedAmount || 0)}</span>
                                        </div>
                                        <div className="flex justify-between font-semibold">
                                            <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>Balance</span>
                                            <span className="text-green-500">{formatCurrency(creditNote.balanceAmount || 0)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Reason & Notes */}
                                {creditNote.reason && (
                                    <div className="mt-6 pt-6 border-t" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                        <div className={`text-xs uppercase tracking-wide mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Reason</div>
                                        <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>{creditNote.reason}</p>
                                    </div>
                                )}
                                {creditNote.notes && (
                                    <div className="mt-6 pt-6 border-t" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                        <div className={`text-xs uppercase tracking-wide mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Notes</div>
                                        <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>{creditNote.notes}</p>
                                    </div>
                                )}
                            </div>
                        </motion.div>

                        {/* Actions */}
                        <div className="flex justify-end gap-3">
                            {creditNote.status === 'Open' && (
                                <Button variant="outline" onClick={() => router.push(`/credit-notes/edit/${creditNote.id}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                    <Edit className="w-4 h-4 mr-2" />Edit
                                </Button>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
