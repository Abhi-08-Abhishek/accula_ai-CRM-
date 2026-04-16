'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import {
    History, RotateCcw, ChevronLeft,
    CheckCircle2, AlertCircle, Clock, Trash2,
    Filter, Calendar, FileText, ChevronRight
} from 'lucide-react';
import { importApi } from '@/lib/api-client';
import { format } from 'date-fns';

export default function ImportHistory() {
    const router = useRouter();
    const { toast } = useToast();
    const { activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [history, setHistory] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRollingBack, setIsRollingBack] = useState<string | null>(null);

    useEffect(() => {
        if (!authLoading && activeCompany) {
            fetchHistory();
        }
    }, [activeCompany, authLoading]);

    const fetchHistory = async () => {
        setIsLoading(true);
        try {
            const response = await importApi.getHistory();
            setHistory(response.data.data || []);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to fetch history', variant: 'destructive' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleRollback = async (batchId: string) => {
        if (!confirm('Are you sure you want to rollback this import? All records created in this batch will be deleted.')) return;

        setIsRollingBack(batchId);
        try {
            await importApi.rollback(batchId);
            toast({ title: 'Success', description: 'Import rolled back successfully' });
            fetchHistory();
        } catch (err: any) {
            toast({ title: 'Rollback Failed', description: err.response?.data?.message || 'Error executing rollback', variant: 'destructive' });
        } finally {
            setIsRollingBack(null);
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
                        <Button variant="ghost" size="icon" onClick={() => router.push('/import')} className="-ml-2">
                            <ChevronLeft className="w-5 h-5" />
                        </Button>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Import History</h1>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={fetchHistory} disabled={isLoading} className={isDark ? 'border-[#2d3136]' : ''}>
                            <RotateCcw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-6xl mx-auto space-y-6">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1">
                                <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Migration Logs</h2>
                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Track and manage all data import activities for {activeCompany?.name}</p>
                            </div>
                        </div>

                        {isLoading ? (
                            <div className="grid gap-4">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className={`h-24 rounded-xl animate-pulse ${isDark ? 'bg-[#232629]' : 'bg-gray-200'}`}></div>
                                ))}
                            </div>
                        ) : history.length === 0 ? (
                            <Card className={`p-12 text-center border-dashed ${isDark ? 'bg-[#1e2125] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex flex-col items-center gap-4">
                                    <div className={`p-4 rounded-full ${isDark ? 'bg-[#2d3136] text-gray-500' : 'bg-gray-100 text-gray-400'}`}>
                                        <History className="w-12 h-12" />
                                    </div>
                                    <div>
                                        <h3 className={`font-semibold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>No import history found</h3>
                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Start your first data migration using the Import Wizard.</p>
                                    </div>
                                    <Button onClick={() => router.push('/import')} className="bg-blue-600 hover:bg-blue-700">Go to Import Wizard</Button>
                                </div>
                            </Card>
                        ) : (
                            <div className="space-y-4">
                                {history.map((batch) => (
                                    <Card key={batch.id} className={`p-5 transition-all hover:shadow-lg ${isDark ? 'bg-[#232629] border-[#2d3136] hover:bg-[#252830]' : 'bg-white border-gray-100 shadow-sm'}`}>
                                        <div className="flex items-start justify-between">
                                            <div className="flex gap-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${batch.status === 'completed' ? 'bg-green-500/10 text-green-500' :
                                                    batch.status === 'processing' ? 'bg-blue-500/10 text-blue-500' :
                                                        batch.status === 'rolled_back' ? 'bg-orange-500/10 text-orange-500' :
                                                            'bg-red-500/10 text-red-500'
                                                    }`}>
                                                    {batch.status === 'completed' ? <CheckCircle2 className="w-6 h-6" /> :
                                                        batch.status === 'rolled_back' ? <RotateCcw className="w-6 h-6" /> :
                                                            batch.status === 'processing' ? <Clock className="w-6 h-6 animate-pulse" /> :
                                                                <AlertCircle className="w-6 h-6" />}
                                                </div>
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className={`font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                            Import {batch.dataType.charAt(0).toUpperCase() + batch.dataType.slice(1)} ({batch.source.toUpperCase()})
                                                        </h3>
                                                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${batch.status === 'completed' ? 'bg-green-500/10 text-green-500' :
                                                            batch.status === 'rolled_back' ? 'bg-orange-500/10 text-orange-500' :
                                                                isDark ? 'bg-[#2d3136] text-gray-500' : 'bg-gray-100 text-gray-500'
                                                            }`}>
                                                            {batch.status.replace('_', ' ')}
                                                        </span>
                                                    </div>
                                                    <div className={`flex items-center gap-4 text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {format(new Date(batch.createdAt), 'PPp')}</span>
                                                        <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> {batch.fileName}</span>
                                                    </div>
                                                    <div className="grid grid-cols-4 gap-8 mt-4">
                                                        <div>
                                                            <p className={`text-[10px] uppercase font-bold tracking-tight ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Total Rows</p>
                                                            <p className={`text-base font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{batch.totalRows}</p>
                                                        </div>
                                                        <div>
                                                            <p className={`text-[10px] uppercase font-bold tracking-tight text-green-500/70`}>Success</p>
                                                            <p className={`text-base font-bold text-green-500`}>{batch.successCount}</p>
                                                        </div>
                                                        <div>
                                                            <p className={`text-[10px] uppercase font-bold tracking-tight text-red-500/70`}>Errors</p>
                                                            <p className={`text-base font-bold text-red-500`}>{batch.errorCount}</p>
                                                        </div>
                                                        <div>
                                                            <p className={`text-[10px] uppercase font-bold tracking-tight text-yellow-500/70`}>Skipped</p>
                                                            <p className={`text-base font-bold text-yellow-500`}>{batch.skippedCount}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex gap-2">
                                                {batch.status === 'completed' && batch.successCount > 0 && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleRollback(batch.id)}
                                                        disabled={isRollingBack === batch.id}
                                                        className={`text-orange-500 border-orange-500/20 hover:bg-orange-500/10 dark:hover:bg-orange-500/5 ${isRollingBack === batch.id ? 'opacity-50' : ''}`}
                                                    >
                                                        <RotateCcw className={`w-4 h-4 mr-2 ${isRollingBack === batch.id ? 'animate-spin' : ''}`} />
                                                        Rollback
                                                    </Button>
                                                )}
                                                <Button variant="ghost" size="icon" className={isDark ? 'text-gray-600' : 'text-gray-300'}>
                                                    <ChevronRight className="w-5 h-5" />
                                                </Button>
                                            </div>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
