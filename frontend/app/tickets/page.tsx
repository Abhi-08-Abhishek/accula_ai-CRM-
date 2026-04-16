'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ticketApi } from '@/lib/api-client';
import { formatDate } from '@/lib/utils';
import { motion } from 'framer-motion';
import {
    Search, RefreshCw, MessageSquare, Clock, CheckCircle, AlertCircle,
    Building2, Filter, ChevronRight, User
} from 'lucide-react';

interface Ticket {
    id: string;
    ticketNumber: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    createdAt: string;
    customer: { id: string; name: string; email: string };
    _count: { replies: number };
}

interface Stats {
    total: number;
    open: number;
    inProgress: number;
    waitingOnCustomer: number;
    resolved: number;
    closed: number;
}

const statusColors: Record<string, string> = {
    'Open': 'border-blue-500 text-blue-500',
    'InProgress': 'border-purple-500 text-purple-500',
    'WaitingOnCustomer': 'border-amber-500 text-amber-500',
    'Resolved': 'border-green-500 text-green-500',
    'Closed': 'border-gray-500 text-gray-500',
};

const priorityColors: Record<string, string> = {
    'Low': 'border-gray-400 text-gray-400',
    'Medium': 'border-blue-400 text-blue-400',
    'High': 'border-orange-500 text-orange-500',
    'Urgent': 'border-red-500 text-red-500',
};

export default function TicketsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [priorityFilter, setPriorityFilter] = useState('all');

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [authLoading, user, employee, router]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            fetchTickets();
            fetchStats();
        }
    }, [user, employee, activeCompany, statusFilter, priorityFilter]);

    const fetchTickets = async () => {
        setLoading(true);
        try {
            const params: any = {};
            if (statusFilter !== 'all') params.status = statusFilter;
            if (priorityFilter !== 'all') params.priority = priorityFilter;
            const res = await ticketApi.getAll(params);
            setTickets(res.data.tickets || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load tickets', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const fetchStats = async () => {
        try {
            const res = await ticketApi.getStats();
            setStats(res.data.stats);
        } catch { }
    };

    const filteredTickets = tickets.filter(t =>
        t.subject.toLowerCase().includes(search.toLowerCase()) ||
        t.ticketNumber.toLowerCase().includes(search.toLowerCase()) ||
        t.customer.name.toLowerCase().includes(search.toLowerCase())
    );

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-purple-600 border-t-transparent"></div>
            </div>
        );
    }
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <MessageSquare className={`w-5 h-5 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Support Tickets</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchTickets} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <RefreshCw className="w-4 h-4 mr-1.5" />Refresh
                        </Button>
                        <ThemeToggle /><CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex flex-col items-center justify-center h-full">
                            <Building2 className={`w-12 h-12 mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company</p>
                        </div>
                    ) : (
                        <div className="max-w-7xl mx-auto space-y-6">
                            {/* Stats */}
                            {stats && (
                                <div className="grid grid-cols-6 gap-3">
                                    {[
                                        { label: 'Total', value: stats.total, color: 'purple', icon: MessageSquare },
                                        { label: 'Open', value: stats.open, color: 'blue', icon: AlertCircle },
                                        { label: 'In Progress', value: stats.inProgress, color: 'purple', icon: Clock },
                                        { label: 'Waiting', value: stats.waitingOnCustomer, color: 'amber', icon: Clock },
                                        { label: 'Resolved', value: stats.resolved, color: 'green', icon: CheckCircle },
                                        { label: 'Closed', value: stats.closed, color: 'gray', icon: CheckCircle },
                                    ].map((stat, i) => (
                                        <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                                            className={`p-3 rounded-lg border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                            <div className="flex items-center justify-between">
                                                <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</span>
                                                <stat.icon className={`w-4 h-4 text-${stat.color}-500`} />
                                            </div>
                                            <p className={`text-xl font-bold mt-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                                        </motion.div>
                                    ))}
                                </div>
                            )}

                            {/* Filters */}
                            <div className={`flex items-center gap-4 p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="relative flex-1">
                                    <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                    <Input placeholder="Search tickets..." value={search} onChange={e => setSearch(e.target.value)}
                                        className={`pl-10 ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`} />
                                </div>
                                <Select value={statusFilter} onValueChange={setStatusFilter}>
                                    <SelectTrigger className={`w-40 ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`}>
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                        <SelectItem value="all">All Status</SelectItem>
                                        <SelectItem value="Open">Open</SelectItem>
                                        <SelectItem value="InProgress">In Progress</SelectItem>
                                        <SelectItem value="WaitingOnCustomer">Waiting</SelectItem>
                                        <SelectItem value="Resolved">Resolved</SelectItem>
                                        <SelectItem value="Closed">Closed</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                                    <SelectTrigger className={`w-32 ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`}>
                                        <SelectValue placeholder="Priority" />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                        <SelectItem value="all">All Priority</SelectItem>
                                        <SelectItem value="Low">Low</SelectItem>
                                        <SelectItem value="Medium">Medium</SelectItem>
                                        <SelectItem value="High">High</SelectItem>
                                        <SelectItem value="Urgent">Urgent</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Tickets Table */}
                            <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                {loading ? (
                                    <div className="p-8 text-center">
                                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-purple-600 border-t-transparent mx-auto"></div>
                                    </div>
                                ) : filteredTickets.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Ticket #</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Subject</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Customer</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Priority</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Replies</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Created</TableHead>
                                                <TableHead></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredTickets.map(ticket => (
                                                <TableRow key={ticket.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`}
                                                    onClick={() => router.push(`/tickets/${ticket.id}`)}>
                                                    <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{ticket.ticketNumber}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-300' : ''}>{ticket.subject.substring(0, 50)}{ticket.subject.length > 50 ? '...' : ''}</TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-2">
                                                            <User className="w-4 h-4 text-gray-400" />
                                                            <span className={isDark ? 'text-gray-300' : ''}>{ticket.customer.name}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell><Badge variant="outline" className={statusColors[ticket.status]}>{ticket.status === 'WaitingOnCustomer' ? 'Waiting' : ticket.status}</Badge></TableCell>
                                                    <TableCell><Badge variant="outline" className={priorityColors[ticket.priority]}>{ticket.priority}</Badge></TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : ''}>{ticket._count.replies}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{formatDate(ticket.createdAt)}</TableCell>
                                                    <TableCell><ChevronRight className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} /></TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="p-8 text-center">
                                        <MessageSquare className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No tickets found</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}


