'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import {
    MessageSquare, Plus, Clock, CheckCircle, AlertCircle, X, Send, Loader2,
    ChevronRight, ArrowLeft, User, Headphones
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';

interface Ticket {
    id: string;
    ticketNumber: string;
    subject: string;
    description: string;
    category: string;
    status: string;
    priority: string;
    createdAt: string;
    _count?: { replies: number };
    replies?: Reply[];
}

interface Reply {
    id: string;
    message: string;
    isStaff: boolean;
    createdAt: string;
}

const categories = ['General', 'Billing', 'Technical', 'Account', 'Other'];
const priorities = ['Low', 'Medium', 'High', 'Urgent'];

const getStatusBadge = (status: string, isDark: boolean) => {
    switch (status) {
        case 'Open':
            return { icon: AlertCircle, color: isDark ? 'text-blue-400 bg-blue-500/20' : 'text-blue-600 bg-blue-100' };
        case 'InProgress':
            return { icon: Clock, color: isDark ? 'text-amber-400 bg-amber-500/20' : 'text-amber-600 bg-amber-100' };
        case 'WaitingOnCustomer':
            return { icon: Clock, color: isDark ? 'text-purple-400 bg-purple-500/20' : 'text-purple-600 bg-purple-100' };
        case 'Resolved':
        case 'Closed':
            return { icon: CheckCircle, color: isDark ? 'text-green-400 bg-green-500/20' : 'text-green-600 bg-green-100' };
        default:
            return { icon: MessageSquare, color: isDark ? 'text-gray-400 bg-gray-500/20' : 'text-gray-600 bg-gray-100' };
    }
};

const getPriorityColor = (priority: string, isDark: boolean) => {
    switch (priority) {
        case 'Urgent': return isDark ? 'text-red-400' : 'text-red-600';
        case 'High': return isDark ? 'text-amber-400' : 'text-amber-600';
        default: return isDark ? 'text-gray-400' : 'text-gray-500';
    }
};

export default function PortalSupportPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout, customer } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [stats, setStats] = useState({ total: 0, open: 0, resolved: 0, pending: 0 });
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
    const [creating, setCreating] = useState(false);
    const [replying, setReplying] = useState(false);
    const [replyText, setReplyText] = useState('');

    // Form state
    const [form, setForm] = useState({ subject: '', description: '', category: 'General', priority: 'Medium' });

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchTickets();
            fetchStats();
        }
    }, [isAuthenticated]);

    const fetchTickets = async () => {
        try {
            const res = await portalDataApi.getTickets();
            setTickets(res.data?.data?.tickets || res.data?.tickets || []);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load tickets', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const fetchStats = async () => {
        try {
            const res = await portalDataApi.getTicketStats();
            setStats(res.data?.data?.stats || res.data?.stats || { total: 0, open: 0, resolved: 0, pending: 0 });
        } catch (err) { }
    };

    const fetchTicketDetails = async (id: string) => {
        try {
            const res = await portalDataApi.getTicket(id);
            setSelectedTicket(res.data?.data?.ticket || res.data?.ticket);
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load ticket', variant: 'destructive' });
        }
    };

    const handleCreate = async () => {
        if (!form.subject || !form.description) {
            toast({ title: 'Error', description: 'Subject and description are required', variant: 'destructive' });
            return;
        }
        setCreating(true);
        try {
            await portalDataApi.createTicket(form);
            toast({ title: 'Success', description: 'Ticket created successfully' });
            setShowCreateModal(false);
            setForm({ subject: '', description: '', category: 'General', priority: 'Medium' });
            fetchTickets();
            fetchStats();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to create ticket', variant: 'destructive' });
        } finally {
            setCreating(false);
        }
    };

    const handleReply = async () => {
        if (!replyText.trim() || !selectedTicket) return;
        setReplying(true);
        try {
            await portalDataApi.addTicketReply(selectedTicket.id, { message: replyText });
            setReplyText('');
            fetchTicketDetails(selectedTicket.id);
            toast({ title: 'Success', description: 'Reply sent' });
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to send reply', variant: 'destructive' });
        } finally {
            setReplying(false);
        }
    };

    const handleClose = async () => {
        if (!selectedTicket) return;
        try {
            await portalDataApi.closeTicket(selectedTicket.id);
            toast({ title: 'Success', description: 'Ticket closed' });
            setSelectedTicket(null);
            fetchTickets();
            fetchStats();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to close ticket', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    if (authLoading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }
    if (!isAuthenticated) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-3">
                        {selectedTicket && (
                            <button onClick={() => setSelectedTicket(null)} className={isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}>
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                        )}
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            {selectedTicket ? `Ticket #${selectedTicket.ticketNumber}` : 'Support'}
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        {!selectedTicket && (
                            <Button onClick={() => setShowCreateModal(true)} className="bg-blue-600 hover:bg-blue-700">
                                <Plus className="w-4 h-4 mr-2" />
                                New Ticket
                            </Button>
                        )}
                        <ThemeToggle />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto">
                        {selectedTicket ? (
                            /* Ticket Detail View */
                            <div className="space-y-4">
                                <div className={cn("p-5 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                    <div className="flex items-start justify-between mb-4">
                                        <div>
                                            <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                {selectedTicket.subject}
                                            </h2>
                                            <div className="flex items-center gap-3 mt-1 text-xs">
                                                <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>{selectedTicket.category}</span>
                                                <span className={getPriorityColor(selectedTicket.priority, isDark)}>{selectedTicket.priority}</span>
                                                <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>{formatDate(selectedTicket.createdAt)}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {selectedTicket.status !== 'Closed' && (
                                                <Button variant="outline" size="sm" onClick={handleClose} className={isDark ? 'border-[#3d4148]' : ''}>
                                                    Close Ticket
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{selectedTicket.description}</p>
                                </div>

                                {/* Replies */}
                                <div className={cn("rounded-xl border overflow-hidden", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                    <div className={cn("px-5 py-3 border-b", isDark ? 'border-[#2d3136]' : 'border-gray-200')}>
                                        <h3 className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Conversation</h3>
                                    </div>
                                    <div className="p-5 space-y-4 max-h-80 overflow-y-auto">
                                        {selectedTicket.replies?.length === 0 ? (
                                            <p className={`text-sm text-center py-6 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No replies yet</p>
                                        ) : (
                                            selectedTicket.replies?.map((reply) => (
                                                <div key={reply.id} className={cn("flex gap-3", reply.isStaff ? '' : 'flex-row-reverse')}>
                                                    <div className={cn(
                                                        "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
                                                        reply.isStaff
                                                            ? (isDark ? 'bg-blue-500/20' : 'bg-blue-100')
                                                            : (isDark ? 'bg-green-500/20' : 'bg-green-100')
                                                    )}>
                                                        {reply.isStaff
                                                            ? <Headphones className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                                            : <User className={`w-4 h-4 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
                                                        }
                                                    </div>
                                                    <div className={cn(
                                                        "max-w-[75%] p-3 rounded-lg",
                                                        reply.isStaff
                                                            ? (isDark ? 'bg-[#2d3136]' : 'bg-gray-100')
                                                            : (isDark ? 'bg-blue-600' : 'bg-blue-600')
                                                    )}>
                                                        <p className={cn("text-sm", reply.isStaff ? (isDark ? 'text-gray-300' : 'text-gray-700') : 'text-white')}>
                                                            {reply.message}
                                                        </p>
                                                        <p className={cn("text-[10px] mt-1", reply.isStaff ? (isDark ? 'text-gray-500' : 'text-gray-400') : 'text-blue-200')}>
                                                            {formatDate(reply.createdAt)}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                    {selectedTicket.status !== 'Closed' && (
                                        <div className={cn("p-4 border-t flex gap-2", isDark ? 'border-[#2d3136]' : 'border-gray-200')}>
                                            <Input
                                                placeholder="Type your reply..."
                                                value={replyText}
                                                onChange={(e) => setReplyText(e.target.value)}
                                                onKeyPress={(e) => e.key === 'Enter' && handleReply()}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                            <Button onClick={handleReply} disabled={replying} className="bg-blue-600 hover:bg-blue-700">
                                                {replying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            /* Ticket List View */
                            <div className="space-y-4">
                                {/* Stats */}
                                <div className="grid grid-cols-4 gap-4">
                                    {[
                                        { label: 'Total', value: stats.total, color: 'blue' },
                                        { label: 'Open', value: stats.open, color: 'amber' },
                                        { label: 'Resolved', value: stats.resolved, color: 'green' },
                                        { label: 'Pending', value: stats.pending, color: 'purple' },
                                    ].map((stat, i) => (
                                        <div key={i} className={cn("p-4 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                            <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.label}</p>
                                            <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                                        </div>
                                    ))}
                                </div>

                                {/* Ticket List */}
                                <div className={cn("rounded-xl border overflow-hidden", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                    {loading ? (
                                        <div className="p-12 text-center">
                                            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                                        </div>
                                    ) : tickets.length === 0 ? (
                                        <div className="p-12 text-center">
                                            <MessageSquare className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                            <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No support tickets</p>
                                            <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Create a ticket to get help</p>
                                        </div>
                                    ) : (
                                        tickets.map((ticket, i) => {
                                            const status = getStatusBadge(ticket.status, isDark);
                                            const StatusIcon = status.icon;
                                            return (
                                                <div
                                                    key={ticket.id}
                                                    onClick={() => fetchTicketDetails(ticket.id)}
                                                    className={cn(
                                                        "p-4 flex items-center gap-4 cursor-pointer transition-all",
                                                        isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50',
                                                        i !== tickets.length - 1 && (isDark ? 'border-b border-[#2d3136]' : 'border-b border-gray-200')
                                                    )}
                                                >
                                                    <div className={cn("p-2 rounded-lg", status.color)}>
                                                        <StatusIcon className="w-4 h-4" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className={`text-xs font-mono ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                #{ticket.ticketNumber}
                                                            </span>
                                                            <span className={`text-xs px-2 py-0.5 rounded-full ${isDark ? 'bg-[#2d3136] text-gray-400' : 'bg-gray-100 text-gray-500'}`}>
                                                                {ticket.category}
                                                            </span>
                                                        </div>
                                                        <p className={`font-medium truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>{ticket.subject}</p>
                                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                            {formatDate(ticket.createdAt)} · {ticket._count?.replies || 0} replies
                                                        </p>
                                                    </div>
                                                    <ChevronRight className={`w-4 h-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>

            {/* Create Ticket Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className={cn("w-full max-w-md p-6 rounded-xl", isDark ? 'bg-[#232629]' : 'bg-white')}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Create Support Ticket</h2>
                            <button onClick={() => setShowCreateModal(false)}>
                                <X className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                            </button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Subject</Label>
                                <Input
                                    value={form.subject}
                                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    placeholder="Brief description of your issue"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>Category</Label>
                                    <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>Priority</Label>
                                    <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {priorities.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Description</Label>
                                <Textarea
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    className={cn("min-h-[120px]", isDark ? 'bg-[#2d3136] border-[#3d4148]' : '')}
                                    placeholder="Describe your issue in detail..."
                                />
                            </div>
                            <div className="flex gap-3">
                                <Button variant="outline" onClick={() => setShowCreateModal(false)} className={cn("flex-1", isDark && 'border-[#3d4148]')}>
                                    Cancel
                                </Button>
                                <Button onClick={handleCreate} disabled={creating} className="flex-1 bg-blue-600 hover:bg-blue-700">
                                    {creating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
                                    Create Ticket
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
