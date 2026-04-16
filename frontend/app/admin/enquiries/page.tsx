'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminProvider, useAdmin } from '@/contexts/admin-context';
import { useTheme } from '@/contexts/theme-context';
import { AdminSidebar } from '@/components/admin-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import {
    Mail, Phone, Building2, Clock, User, MessageSquare,
    Loader2, Trash2, CheckCircle, XCircle, Eye, Filter, RefreshCw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { format } from 'date-fns';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
    fetchAdminEnquiries, updateAdminEnquiryStatus, deleteAdminEnquiry,
    selectAdminEnquiries, selectAdminEnquiriesLoading
} from '@/store/slices/adminSlice';

interface Enquiry {
    id: string;
    name: string;
    email: string;
    phone?: string;
    company?: string;
    message: string;
    status: 'New' | 'Contacted' | 'Resolved' | 'Closed';
    createdAt: string;
    updatedAt: string;
}

function EnquiriesContent() {
    const { admin, logout, isLoading, isAuthenticated } = useAdmin();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const dispatch = useAppDispatch();
    const enquiries = useAppSelector(selectAdminEnquiries);
    const loading = useAppSelector(selectAdminEnquiriesLoading);
    const [filter, setFilter] = useState<string>('');
    const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            router.push('/admin');
        }
    }, [isLoading, isAuthenticated, router]);

    const loadEnquiries = () => {
        dispatch(fetchAdminEnquiries(filter || undefined));
    };

    useEffect(() => {
        if (isAuthenticated) {
            loadEnquiries();
        }
    }, [filter, isAuthenticated, dispatch]);

    const handleUpdateStatus = async (id: string, status: string) => {
        try {
            await dispatch(updateAdminEnquiryStatus({ id, status })).unwrap();
            loadEnquiries();
        } catch (err) {
            console.error('Failed to update status:', err);
        }
    };

    const handleDeleteEnquiry = async (id: string) => {
        if (!confirm('Are you sure you want to delete this enquiry?')) return;
        try {
            await dispatch(deleteAdminEnquiry(id)).unwrap();
            loadEnquiries();
            setSelectedEnquiry(null);
        } catch (err) {
            console.error('Failed to delete enquiry:', err);
        }
    };

    const statusColors: Record<string, string> = {
        New: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
        Contacted: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
        Resolved: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
        Closed: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
    };

    if (isLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto" />
                    <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <AdminSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Enquiries</h1>
                        <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Manage contact form submissions</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={loadEnquiries} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{admin?.email}</span>
                        <Badge className={isDark ? 'bg-blue-600/20 text-blue-400' : 'bg-blue-100 text-blue-600'}>{admin?.role}</Badge>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {/* Stats */}
                    <div className="grid grid-cols-4 gap-4 mb-6">
                        {[
                            { label: 'Total Enquiries', value: enquiries.length, color: 'blue' },
                            { label: 'New', value: enquiries.filter(e => e.status === 'New').length, color: 'blue' },
                            { label: 'Contacted', value: enquiries.filter(e => e.status === 'Contacted').length, color: 'yellow' },
                            { label: 'Resolved', value: enquiries.filter(e => e.status === 'Resolved').length, color: 'emerald' },
                        ].map((stat, i) => (
                            <div key={i} className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</p>
                                <p className={`text-2xl font-bold text-${stat.color}-500`}>{stat.value}</p>
                            </div>
                        ))}
                    </div>

                    {/* Filter */}
                    <div className="flex items-center gap-2 mb-6">
                        <Filter className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                        <select
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className={`rounded-lg px-3 py-2 text-sm border ${isDark ? 'bg-[#232629] border-[#2d3136] text-white' : 'bg-white border-gray-200 text-gray-900'}`}
                        >
                            <option value="">All Status</option>
                            <option value="New">New</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Resolved">Resolved</option>
                            <option value="Closed">Closed</option>
                        </select>
                    </div>

                    {/* Content */}
                    <div className="grid lg:grid-cols-2 gap-6">
                        {/* Enquiries List */}
                        <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                            <CardHeader>
                                <CardTitle className={isDark ? 'text-white' : 'text-gray-900'}>Recent Enquiries</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex justify-center py-8">
                                        <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
                                    </div>
                                ) : enquiries.length === 0 ? (
                                    <p className={`text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No enquiries found</p>
                                ) : (
                                    <div className="space-y-3 max-h-[600px] overflow-y-auto">
                                        {enquiries.map((enquiry) => (
                                            <div
                                                key={enquiry.id}
                                                onClick={() => setSelectedEnquiry(enquiry)}
                                                className={`p-4 rounded-lg border cursor-pointer transition-all ${selectedEnquiry?.id === enquiry.id
                                                    ? isDark ? 'bg-blue-500/10 border-blue-500/30' : 'bg-blue-50 border-blue-200'
                                                    : isDark ? 'bg-[#1a1d21] border-[#2d3136] hover:border-[#3d4146]' : 'bg-gray-50 border-gray-100 hover:border-gray-200'
                                                    }`}
                                            >
                                                <div className="flex items-start justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                                                            <User className="w-5 h-5 text-blue-400" />
                                                        </div>
                                                        <div>
                                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{enquiry.name}</p>
                                                            <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{enquiry.email}</p>
                                                        </div>
                                                    </div>
                                                    <Badge className={statusColors[enquiry.status]}>{enquiry.status}</Badge>
                                                </div>
                                                <p className={`text-sm mt-2 line-clamp-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{enquiry.message}</p>
                                                <p className={`text-xs mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    {format(new Date(enquiry.createdAt), 'MMM d, yyyy h:mm a')}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Enquiry Details */}
                        <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                            <CardHeader>
                                <CardTitle className={isDark ? 'text-white' : 'text-gray-900'}>Enquiry Details</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {selectedEnquiry ? (
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-4">
                                            <div className="w-16 h-16 rounded-full bg-blue-500/20 flex items-center justify-center">
                                                <User className="w-8 h-8 text-blue-400" />
                                            </div>
                                            <div>
                                                <p className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{selectedEnquiry.name}</p>
                                                <Badge className={statusColors[selectedEnquiry.status]}>{selectedEnquiry.status}</Badge>
                                            </div>
                                        </div>

                                        <div className={`space-y-3 p-4 rounded-lg ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                                            <div className="flex items-center gap-2 text-sm">
                                                <Mail className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                <span className={isDark ? 'text-white' : 'text-gray-900'}>{selectedEnquiry.email}</span>
                                            </div>
                                            {selectedEnquiry.phone && (
                                                <div className="flex items-center gap-2 text-sm">
                                                    <Phone className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                    <span className={isDark ? 'text-white' : 'text-gray-900'}>{selectedEnquiry.phone}</span>
                                                </div>
                                            )}
                                            {selectedEnquiry.company && (
                                                <div className="flex items-center gap-2 text-sm">
                                                    <Building2 className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                    <span className={isDark ? 'text-white' : 'text-gray-900'}>{selectedEnquiry.company}</span>
                                                </div>
                                            )}
                                            <div className="flex items-center gap-2 text-sm">
                                                <Clock className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                    {format(new Date(selectedEnquiry.createdAt), 'MMMM d, yyyy h:mm a')}
                                                </span>
                                            </div>
                                        </div>

                                        <div className={`p-4 rounded-lg ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                                            <div className="flex items-center gap-2 mb-2">
                                                <MessageSquare className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                <span className={`text-sm font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Message</span>
                                            </div>
                                            <p className={`whitespace-pre-wrap ${isDark ? 'text-white' : 'text-gray-900'}`}>{selectedEnquiry.message}</p>
                                        </div>

                                        {/* Status Actions */}
                                        <div className="flex flex-wrap gap-2">
                                            {['New', 'Contacted', 'Resolved', 'Closed'].map((status) => (
                                                <Button
                                                    key={status}
                                                    size="sm"
                                                    variant={selectedEnquiry.status === status ? 'default' : 'outline'}
                                                    onClick={() => handleUpdateStatus(selectedEnquiry.id, status)}
                                                    className={selectedEnquiry.status === status ? 'bg-blue-600' : ''}
                                                >
                                                    {status}
                                                </Button>
                                            ))}
                                        </div>

                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => handleDeleteEnquiry(selectedEnquiry.id)}
                                            className="w-full"
                                        >
                                            <Trash2 className="w-4 h-4 mr-2" />
                                            Delete Enquiry
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="text-center py-12">
                                        <Eye className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Select an enquiry to view details</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </main>
            </div>
        </div>
    );
}

export default function EnquiriesPage() {
    return (
        <AdminProvider>
            <EnquiriesContent />
        </AdminProvider>
    );
}
