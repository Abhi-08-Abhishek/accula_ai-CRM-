'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ticketApi } from '@/lib/api-client';
import { formatDate, formatDateTime } from '@/lib/utils';
import { motion } from 'framer-motion';
import { ArrowLeft, MessageSquare, User, Clock, Send, Building2, Headphones, RefreshCw } from 'lucide-react';

interface Reply {
    id: string;
    message: string;
    isStaff: boolean;
    createdAt: string;
}

interface Ticket {
    id: string;
    ticketNumber: string;
    subject: string;
    description: string;
    category: string;
    priority: string;
    status: string;
    createdAt: string;
    customer: { id: string; name: string; email: string; phone?: string };
    replies: Reply[];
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

export default function TicketDetailPage() {
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [ticket, setTicket] = useState<Ticket | null>(null);
    const [replyMessage, setReplyMessage] = useState('');
    const [replying, setReplying] = useState(false);
    const [updatingStatus, setUpdatingStatus] = useState(false);

    const ticketId = params.id as string;

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [authLoading, user, employee, router]);

    useEffect(() => {
        if ((user || employee) && activeCompany && ticketId) fetchTicket();
    }, [user, employee, activeCompany, ticketId]);

    const fetchTicket = async () => {
        setLoading(true);
        try {
            const res = await ticketApi.getById(ticketId);
            setTicket(res.data.ticket);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load ticket', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleReply = async () => {
        if (!replyMessage.trim()) {
            toast({ title: 'Error', description: 'Please enter a message', variant: 'destructive' });
            return;
        }
        setReplying(true);
        try {
            await ticketApi.addReply(ticketId, replyMessage.trim());
            toast({ title: 'Reply sent' });
            setReplyMessage('');
            fetchTicket();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to send reply', variant: 'destructive' });
        } finally {
            setReplying(false);
        }
    };

    const handleStatusChange = async (newStatus: string) => {
        setUpdatingStatus(true);
        try {
            await ticketApi.updateStatus(ticketId, newStatus);
            toast({ title: `Ticket ${newStatus.toLowerCase()}` });
            fetchTicket();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to update status', variant: 'destructive' });
        } finally {
            setUpdatingStatus(false);
        }
    };

    if (authLoading || loading) {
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
                        <Button variant="ghost" size="sm" onClick={() => router.push('/tickets')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{ticket?.ticketNumber || 'Ticket'}</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchTicket} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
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
                    ) : ticket ? (
                        <div className="max-w-4xl mx-auto space-y-6">
                            {/* Ticket Info */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                                className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-start justify-between mb-4">
                                    <div>
                                        <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{ticket.subject}</h2>
                                        <div className="flex items-center gap-3 mt-2">
                                            <Badge variant="outline" className={statusColors[ticket.status]}>{ticket.status === 'WaitingOnCustomer' ? 'Waiting on Customer' : ticket.status}</Badge>
                                            <Badge variant="outline" className={priorityColors[ticket.priority]}>{ticket.priority}</Badge>
                                            <Badge variant="outline" className={isDark ? 'border-gray-600' : ''}>{ticket.category}</Badge>
                                        </div>
                                    </div>
                                    <Select value={ticket.status} onValueChange={handleStatusChange} disabled={updatingStatus}>
                                        <SelectTrigger className={`w-40 ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`}>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                            <SelectItem value="Open">Open</SelectItem>
                                            <SelectItem value="InProgress">In Progress</SelectItem>
                                            <SelectItem value="WaitingOnCustomer">Waiting on Customer</SelectItem>
                                            <SelectItem value="Resolved">Resolved</SelectItem>
                                            <SelectItem value="Closed">Closed</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Customer Info */}
                                <div className={`p-3 rounded-lg mb-4 ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                                    <div className="flex items-center gap-2 mb-1">
                                        <User className="w-4 h-4 text-purple-500" />
                                        <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{ticket.customer.name}</span>
                                    </div>
                                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{ticket.customer.email}</p>
                                    {ticket.customer.phone && <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{ticket.customer.phone}</p>}
                                </div>

                                {/* Original Description */}
                                <div className={`p-4 rounded-lg border-l-4 border-purple-500 ${isDark ? 'bg-[#1a1d21]' : 'bg-purple-50'}`}>
                                    <p className={`text-sm whitespace-pre-wrap ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{ticket.description}</p>
                                    <p className={`text-xs mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}><Clock className="w-3 h-3 inline mr-1" />{formatDateTime(ticket.createdAt)}</p>
                                </div>
                            </motion.div>

                            {/* Replies */}
                            <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Conversation ({ticket.replies.length})</h3>
                                </div>
                                <div className="p-4 space-y-4 max-h-80 overflow-y-auto">
                                    {ticket.replies.length > 0 ? ticket.replies.map(reply => (
                                        <div key={reply.id} className={`p-3 rounded-lg ${reply.isStaff
                                            ? isDark ? 'bg-purple-500/20 border-l-4 border-purple-500' : 'bg-purple-50 border-l-4 border-purple-500'
                                            : isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'
                                            }`}>
                                            <div className="flex items-center gap-2 mb-1">
                                                {reply.isStaff
                                                    ? <Headphones className="w-4 h-4 text-purple-500" />
                                                    : <User className="w-4 h-4 text-gray-400" />
                                                }
                                                <span className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    {reply.isStaff ? 'Support Team' : ticket.customer.name}
                                                </span>
                                            </div>
                                            <p className={`text-sm whitespace-pre-wrap ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{reply.message}</p>
                                            <p className={`text-xs mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{formatDateTime(reply.createdAt)}</p>
                                        </div>
                                    )) : (
                                        <p className={`text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No replies yet</p>
                                    )}
                                </div>

                                {/* Reply Input */}
                                {ticket.status !== 'Closed' && (
                                    <div className={`p-4 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                        <Textarea placeholder="Type your reply..." value={replyMessage} onChange={e => setReplyMessage(e.target.value)}
                                            className={`mb-3 ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`} rows={3} />
                                        <div className="flex justify-end">
                                            <Button onClick={handleReply} disabled={replying} className="bg-purple-600 hover:bg-purple-700">
                                                {replying ? 'Sending...' : <><Send className="w-4 h-4 mr-1.5" />Send Reply</>}
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full">
                            <MessageSquare className={`w-12 h-12 mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Ticket not found</p>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}
