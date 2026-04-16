// components/ai-chat/ChatWidget.tsx
'use client';

import { useState, useRef, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { streamQuestion, clearMessages, fetchChatHistory, clearChatHistory } from '@/store/slices/chatbotSlice';
import { MessageCircle, X, Send, Sparkles, TrendingUp, FileText, DollarSign, Calendar, ExternalLink, Mic, Copy, Check, CheckSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ChatChart from './ChatChart';
import ChatBusinessCard from './ChatBusinessCard';

export default function ChatWidget() {
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [isListening, setIsListening] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const dispatch = useAppDispatch();
    const { messages, loading } = useAppSelector((state) => state.chatbot);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        if (isOpen && messages.length === 0) {
            dispatch(fetchChatHistory({}));
        }
    }, [isOpen, dispatch, messages.length]);

    const handleCopy = (text: string, id: string) => {
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Voice Support (Speech to Text)
    const startSpeechRecognition = () => {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

        if (!SpeechRecognition) {
            alert("Speech recognition is not supported in this browser. Please use a modern browser like Chrome or Edge.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = navigator.language || 'en-US';

        recognition.onstart = () => {
            setIsListening(true);
        };

        recognition.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;
            setInput(prev => (prev ? prev + ' ' : '') + transcript);
            setIsListening(false);
        };

        recognition.onerror = (event: any) => {
            console.error("Speech recognition error:", event.error);
            if (event.error === 'not-allowed') {
                alert("Microphone access denied. Please enable it in your browser settings.");
            }
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        try {
            recognition.start();
        } catch (err) {
            console.error("Failed to start recognition:", err);
            setIsListening(false);
        }
    };

    const handleSend = async () => {
        if (!input.trim() || loading) return;

        const question = input.trim();
        setInput('');

        // Pass page context for intelligence
        const context = {
            path: window.location.pathname,
            title: document.title
        };

        await dispatch(streamQuestion({ question, context }));
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const quickActions = [
        { icon: TrendingUp, label: "Cash Forecast", query: "Forecast my cash flow for the next 3 months" },
        { icon: DollarSign, label: 'Bank Summary', query: 'Give me a summary of my bank accounts' },
        { icon: FileText, label: 'Pending Bills', query: 'Show me pending vendor bills' },
        { icon: Calendar, label: 'Support Tickets', query: 'What are my open support tickets?' },
        // New HR Actions
        { icon: CheckSquare, label: 'My Attendance', query: 'Get my attendance summary' },
    ];

    return (
        <>
            {/* Floating Button */}
            <AnimatePresence>
                {!isOpen && (
                    <motion.button
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setIsOpen(true)}
                        className="fixed bottom-6 right-6 z-50 bg-gradient-to-r from-blue-600 to-purple-600 text-white p-4 rounded-full shadow-2xl hover:shadow-blue-500/50 transition-all duration-300"
                    >
                        <Sparkles className="w-6 h-6" />
                    </motion.button>
                )}
            </AnimatePresence>

            {/* Chat Window */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 100, scale: 0.8 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 100, scale: 0.8 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                        className="fixed bottom-6 right-6 z-50 w-[380px] h-[550px] bg-white dark:bg-gray-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 dark:border-gray-800"
                    >
                        {/* Header */}
                        <div className="bg-[#075E54] p-4 flex items-center justify-between border-b border-[#128C7E]">
                            <div className="flex items-center gap-3">
                                <div className="bg-[#25D366] p-2 rounded-full shadow-lg">
                                    <MessageCircle className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-white font-bold text-sm">Accula Business Bot</h3>
                                    <div className="flex items-center gap-1">
                                        <div className="w-2 h-2 bg-[#25D366] rounded-full animate-pulse" />
                                        <p className="text-[#DCF8C6] text-[10px] font-medium">Synced with WhatsApp</p>
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsOpen(false)}
                                className="text-white/80 hover:text-white transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#E5DDD5] dark:bg-gray-950">
                            {messages.length === 0 && (
                                <div className="text-center py-12 px-6">
                                    <div className="bg-[#25D366] w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl">
                                        <Sparkles className="w-8 h-8 text-white" />
                                    </div>
                                    <h4 className="text-[#075E54] dark:text-white font-bold text-lg mb-2">
                                        WhatsApp Synced AI
                                    </h4>
                                    <p className="text-gray-600 dark:text-gray-400 text-sm mb-8">
                                        I'm your professional assistant. All our conversations here are synced with your WhatsApp for 24/7 access.
                                    </p>

                                    <div className="grid grid-cols-2 gap-2 mt-6">
                                        {quickActions.map((action) => (
                                            <button
                                                key={action.label}
                                                onClick={() => {
                                                    setInput(action.query);
                                                    setTimeout(() => {
                                                        const btn = document.getElementById('chat-send-btn');
                                                        btn?.click();
                                                    }, 0);
                                                }}
                                                className="flex flex-col items-center justify-center p-3 rounded-xl bg-white dark:bg-[#1E2428] hover:bg-gray-50 dark:hover:bg-[#323739] transition-all text-center shadow-sm border-none group"
                                            >
                                                <div className="w-10 h-10 rounded-full bg-[#E7F8F7] dark:bg-[#075E54]/20 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                                                    <action.icon className="w-5 h-5 text-[#075E54] dark:text-[#25D366]" />
                                                </div>
                                                <span className="text-[10px] font-bold text-[#075E54] dark:text-[#DCF8C6]">{action.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {messages.map((message, idx) => (
                                <div key={message.id || `msg-${idx}-${message.timestamp}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'} mb-4`}>
                                    {message.role === 'user' ? (
                                        <div className="bg-[#DCF8C6] dark:bg-[#056162] text-gray-800 dark:text-white px-4 py-2 rounded-lg rounded-tr-none max-w-[85%] shadow-sm relative">
                                            <p className="text-sm leading-relaxed">{message.content}</p>
                                            <div className="absolute top-0 -right-2 w-0 h-0 border-t-[8px] border-t-[#DCF8C6] dark:border-t-[#056162] border-r-[8px] border-r-transparent" />
                                        </div>
                                    ) : (
                                        <div className="bg-white dark:bg-[#1E2428] px-4 py-3 rounded-lg rounded-tl-none max-w-[90%] shadow-sm border-none relative group">
                                            <div className="absolute top-0 -left-2 w-0 h-0 border-t-[8px] border-t-white dark:border-t-[#1E2428] border-l-[8px] border-l-transparent" />
                                            <div className="flex items-start gap-2">
                                                <div className="flex-1">
                                                    <p className="text-[13px] text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed outline-none">
                                                        {message.content}
                                                    </p>

                                                    {message.status && (
                                                        <p className="text-[10px] text-emerald-500/70 mt-1 italic animate-pulse">{message.status}</p>
                                                    )}

                                                    {message.chart && (
                                                        <ChatChart
                                                            type={message.chart.type}
                                                            data={message.chart.data}
                                                            title={message.chart.title}
                                                            keys={message.chart.keys}
                                                            insight={message.chart.insight}
                                                            onItemClick={(query: string) => {
                                                                setInput(query);
                                                                // Short delay to allow state update before sending
                                                                setTimeout(() => {
                                                                    const btn = document.getElementById('chat-send-btn');
                                                                    btn?.click();
                                                                }, 0);
                                                            }}
                                                        />
                                                    )}

                                                    {message.card && (
                                                        <ChatBusinessCard
                                                            title={message.card.title}
                                                            value={message.card.value}
                                                            change={message.card.change}
                                                            status={message.card.status}
                                                            description={message.card.description}
                                                            footer={message.card.footer}
                                                        />
                                                    )}

                                                    {message.actions && message.actions.length > 0 && (
                                                        <div className="flex flex-wrap gap-2 mt-4">
                                                            {message.actions.map((action, i) => (
                                                                <button
                                                                    key={`${message.id}-action-${i}`}
                                                                    onClick={() => {
                                                                        if (action.type === 'query') {
                                                                            setInput(action.payload);
                                                                            handleSend();
                                                                        } else if (action.type === 'link') {
                                                                            window.open(action.payload, '_blank');
                                                                        }
                                                                    }}
                                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#E7F8F7] dark:bg-[#075E54]/30 text-[#075E54] dark:text-[#25D366] rounded-full text-[11px] font-bold hover:bg-[#D1F2F0] transition-colors border border-[#D1F2F0] dark:border-[#075E54]"
                                                                >
                                                                    {action.type === 'link' && <ExternalLink className="w-3 h-3" />}
                                                                    {action.label}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {message.suggestions && message.suggestions.length > 0 && (
                                                        <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700/50">
                                                            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2 px-1">Suggested Questions</p>
                                                            <div className="flex flex-col gap-1.5">
                                                                {message.suggestions.map((suggestion, i) => (
                                                                    <button
                                                                        key={`${message.id}-suggest-${i}`}
                                                                        onClick={() => {
                                                                            setInput(suggestion);
                                                                            handleSend();
                                                                        }}
                                                                        className="text-left py-1.5 px-3 rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#323739] transition-colors text-[12px] text-[#075E54] dark:text-[#25D366] font-medium border border-transparent hover:border-[#D1F2F0] dark:hover:border-[#075E54]"
                                                                    >
                                                                        {suggestion}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Action Bar (Visible on Hover) */}
                                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                                <button
                                                    onClick={() => handleCopy(message.content, message.id)}
                                                    className="p-1.5 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-500 dark:text-gray-400 transition-colors"
                                                    title="Copy to clipboard"
                                                >
                                                    {copiedId === message.id ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}

                            {loading && (
                                <div className="flex justify-start">
                                    <div className="bg-white dark:bg-gray-800 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm border border-gray-200 dark:border-gray-700">
                                        <div className="flex items-center gap-2">
                                            <div className="flex gap-1">
                                                <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                                <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                                <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                            </div>
                                            <span className="text-xs text-gray-500">AI is thinking...</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>

                        {/* Input */}
                        <div className="p-3 bg-[#F0F2F5] dark:bg-[#1E2428] border-t border-[#D1D7DB] dark:border-[#323739]">
                            <div className="flex items-center gap-2">
                                <div className="relative flex-1">
                                    <input
                                        type="text"
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        onKeyPress={handleKeyPress}
                                        placeholder="Type a message..."
                                        disabled={loading}
                                        className="w-full pl-4 pr-10 py-2.5 bg-white dark:bg-[#323739] rounded-lg focus:outline-none text-[14px] text-gray-900 dark:text-white placeholder-gray-500 disabled:opacity-50 border-none shadow-sm"
                                    />
                                    <button
                                        onClick={startSpeechRecognition}
                                        disabled={loading || isListening}
                                        className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors ${isListening ? 'text-red-500 animate-pulse' : 'text-gray-400 hover:text-[#075E54]'
                                            }`}
                                    >
                                        <Mic className="w-5 h-5" />
                                    </button>
                                </div>
                                <button
                                    id="chat-send-btn"
                                    onClick={handleSend}
                                    disabled={!input.trim() || loading}
                                    className="bg-[#25D366] text-white p-2.5 rounded-full hover:bg-[#128C7E] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                                >
                                    <Send className="w-5 h-5" />
                                </button>
                            </div>

                            {messages.length > 0 && (
                                <button
                                    onClick={() => dispatch(clearChatHistory())}
                                    className="text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 mt-2"
                                >
                                    Clear conversation
                                </button>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence >
        </>
    );
}
