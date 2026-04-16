"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
    RotateCcw,
    Plus,
    Check,
    X,
    Clock,
    Truck,
    Package,
    ChevronRight,
    Loader2,
    RefreshCw,
    Search,
    Filter,
    Camera,
    CheckCircle,
    AlertCircle,
    DollarSign,
    ArrowRight,
    ArrowLeft,
    TrendingUp,
    Inbox,
    ArrowUpRight
} from "lucide-react";
import { logisticsApi } from "@/lib/api-client";
import { useTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";


interface ReturnRequest {
    id: string;
    returnNumber: string;
    type: string;
    status: string;
    reason: string | null;
    reasonCategory: string | null;
    pickupName: string | null;
    pickupCity: string | null;
    pickupPincode: string | null;
    pickupScheduled: string | null;
    qcStatus: string | null;
    resolution: string | null;
    refundAmount: number | null;
    createdAt: string;
    customer?: {
        id: string;
        name: string;
        email: string;
    };
    originalShipment?: {
        id: string;
        shipmentNumber: string;
        trackingNumber: string | null;
    };
    returnShipment?: {
        id: string;
        shipmentNumber: string;
        trackingNumber: string | null;
        status: string;
    };
}

interface ReturnStats {
    total: number;
    byStatus: {
        requested: number;
        approved: number;
        inTransit: number;
        received: number;
        completed: number;
        rejected: number;
    };
}

const STATUS_COLORS: Record<string, { bg: string; text: string; icon: any }> = {
    Requested: { bg: "bg-blue-500/20", text: "text-blue-400", icon: Clock },
    Pending: { bg: "bg-yellow-500/20", text: "text-yellow-400", icon: Clock },
    Approved: { bg: "bg-green-500/20", text: "text-green-400", icon: Check },
    Rejected: { bg: "bg-red-500/20", text: "text-red-400", icon: X },
    PickupScheduled: { bg: "bg-purple-500/20", text: "text-purple-400", icon: Truck },
    InTransit: { bg: "bg-blue-500/20", text: "text-blue-400", icon: Truck },
    Received: { bg: "bg-teal-500/20", text: "text-teal-400", icon: Package },
    InspectionPending: { bg: "bg-orange-500/20", text: "text-orange-400", icon: Camera },
    Inspected: { bg: "bg-cyan-500/20", text: "text-cyan-400", icon: CheckCircle },
    ProcessingRefund: { bg: "bg-green-500/20", text: "text-green-400", icon: DollarSign },
    Completed: { bg: "bg-gray-500/20", text: "text-gray-400", icon: Check },
    Cancelled: { bg: "bg-red-500/20", text: "text-red-400", icon: X },
};

const TYPE_LABELS: Record<string, string> = {
    CustomerReturn: "Customer Return",
    RTO: "RTO",
    Exchange: "Exchange",
    Defective: "Defective",
    Warranty: "Warranty",
    Damaged: "Damaged",
};

export default function ReturnsPage() {
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const [returns, setReturns] = useState<ReturnRequest[]>([]);
    const [stats, setStats] = useState<ReturnStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [statusFilter, setStatusFilter] = useState<string>("");
    const [typeFilter, setTypeFilter] = useState<string>("");
    const [searchQuery, setSearchQuery] = useState("");
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    useEffect(() => {
        fetchData();
    }, [statusFilter, typeFilter]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [returnsRes, statsRes] = await Promise.all([
                logisticsApi.getReturns({
                    status: statusFilter || undefined,
                    type: typeFilter || undefined,
                    search: searchQuery || undefined
                }),
                logisticsApi.getReturnStats()
            ]);
            setReturns(returnsRes.data.returns || []);
            setStats(statsRes.data.stats);
        } catch (error) {
            console.error("Failed to fetch returns:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (id: string) => {
        try {
            setActionLoading(id);
            await logisticsApi.approveReturn(id);
            fetchData();
        } catch (error: any) {
            console.error("Failed to approve return:", error);
            alert(error.response?.data?.message || "Failed to approve return");
        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async (id: string) => {
        const reason = prompt("Enter rejection reason:");
        if (!reason) return;

        try {
            setActionLoading(id);
            await logisticsApi.rejectReturn(id, { reason });
            fetchData();
        } catch (error: any) {
            console.error("Failed to reject return:", error);
            alert(error.response?.data?.message || "Failed to reject return");
        } finally {
            setActionLoading(null);
        }
    };

    const handleMarkReceived = async (id: string) => {
        try {
            setActionLoading(id);
            await logisticsApi.markReturnReceived(id, { notes: "Received at warehouse" });
            fetchData();
        } catch (error: any) {
            console.error("Failed to mark received:", error);
            alert(error.response?.data?.message || "Failed to mark received");
        } finally {
            setActionLoading(null);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    if (loading && !refreshing) {
        return (
            <div className={cn(
                "min-h-screen flex items-center justify-center",
                isDark ? "bg-[#1a1d21]" : "bg-gray-50"
            )}>
                <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
            </div>
        );
    }

    // Calculate completion rate
    const completionRate = stats?.total ? Math.round((stats.byStatus.completed / stats.total) * 100) : 0;

    return (
        <div className={cn(
            "min-h-screen",
            isDark ? "bg-[#1a1d21]" : "bg-gray-50"
        )}>
            <div className="max-w-7xl mx-auto p-6 space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => router.push("/logistics")}
                            className={isDark ? "hover:bg-gray-800" : ""}
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                        <div className={cn(
                            "p-3 rounded-xl",
                            isDark ? "bg-orange-500/10" : "bg-orange-50"
                        )}>
                            <RotateCcw className={cn(
                                "w-8 h-8",
                                isDark ? "text-orange-400" : "text-orange-600"
                            )} />
                        </div>
                        <div>
                            <h1 className={cn(
                                "text-2xl font-bold",
                                isDark ? "text-white" : "text-gray-900"
                            )}>Returns & RTO</h1>
                            <p className={isDark ? "text-gray-500" : "text-gray-500"}>
                                Manage return requests and reverse shipments
                            </p>
                        </div>
                    </div>
                    <Button
                        onClick={() => router.push("/logistics/returns/new")}
                        className="bg-orange-600 hover:bg-orange-700"
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Create Return
                    </Button>
                </div>

                {/* Return Flow Pipeline */}
                {stats && (
                    <Card className={cn(
                        "border-0 shadow-sm",
                        isDark ? "bg-[#1e2124]" : "bg-white"
                    )}>
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className={cn(
                                        "text-sm font-medium uppercase tracking-wider",
                                        isDark ? "text-gray-500" : "text-gray-400"
                                    )}>Return Pipeline</h3>
                                    <p className={cn(
                                        "text-2xl font-bold mt-1",
                                        isDark ? "text-white" : "text-gray-900"
                                    )}>
                                        {stats.total} Total Returns
                                    </p>
                                </div>
                                <div className={cn(
                                    "px-3 py-1.5 rounded-lg",
                                    isDark ? "bg-emerald-500/10" : "bg-emerald-50"
                                )}>
                                    <span className="text-emerald-500 text-sm font-semibold">
                                        {completionRate}% Completion Rate
                                    </span>
                                </div>
                            </div>

                            {/* Visual Pipeline */}
                            <div className="flex items-center justify-between relative pt-4">
                                {/* Connecting line */}
                                <div className={cn(
                                    "absolute top-8 left-16 right-16 h-0.5",
                                    isDark ? "bg-gray-700" : "bg-gray-200"
                                )} />

                                {[
                                    { key: "requested", label: "Requested", count: stats.byStatus.requested, color: "blue", icon: Clock },
                                    { key: "approved", label: "Approved", count: stats.byStatus.approved, color: "green", icon: Check },
                                    { key: "inTransit", label: "In Transit", count: stats.byStatus.inTransit, color: "purple", icon: Truck },
                                    { key: "received", label: "Received", count: stats.byStatus.received, color: "teal", icon: Package },
                                    { key: "completed", label: "Completed", count: stats.byStatus.completed, color: "gray", icon: CheckCircle },
                                ].map((stage, index) => {
                                    const StageIcon = stage.icon;
                                    const colorMap: Record<string, { bg: string; border: string; text: string }> = {
                                        blue: { bg: isDark ? "bg-blue-500/10" : "bg-blue-50", border: "border-blue-500", text: isDark ? "text-blue-400" : "text-blue-600" },
                                        green: { bg: isDark ? "bg-emerald-500/10" : "bg-emerald-50", border: "border-emerald-500", text: isDark ? "text-emerald-400" : "text-emerald-600" },
                                        purple: { bg: isDark ? "bg-purple-500/10" : "bg-purple-50", border: "border-purple-500", text: isDark ? "text-purple-400" : "text-purple-600" },
                                        teal: { bg: isDark ? "bg-teal-500/10" : "bg-teal-50", border: "border-teal-500", text: isDark ? "text-teal-400" : "text-teal-600" },
                                        gray: { bg: isDark ? "bg-gray-500/10" : "bg-gray-50", border: "border-gray-500", text: isDark ? "text-gray-400" : "text-gray-600" },
                                    };
                                    const colors = colorMap[stage.color];
                                    const isActive = statusFilter === stage.label || (stage.key === "inTransit" && statusFilter === "InTransit");

                                    return (
                                        <div
                                            key={stage.key}
                                            onClick={() => setStatusFilter(stage.key === "inTransit" ? "InTransit" : stage.label === "Requested" ? "Requested" : stage.label === "Approved" ? "Approved" : stage.label === "Received" ? "Received" : "Completed")}
                                            className={cn(
                                                "relative z-10 flex flex-col items-center cursor-pointer group transition-all",
                                                isActive && "scale-105"
                                            )}
                                        >
                                            <div className={cn(
                                                "w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all",
                                                colors.bg,
                                                isActive ? colors.border : isDark ? "border-gray-700" : "border-gray-200",
                                                "group-hover:scale-110",
                                                isDark ? "bg-[#1e2124]" : "bg-white"
                                            )}>
                                                <StageIcon className={cn("w-5 h-5", colors.text)} />
                                            </div>
                                            <p className={cn(
                                                "text-xl font-bold mt-2",
                                                colors.text
                                            )}>{stage.count}</p>
                                            <p className={cn(
                                                "text-xs",
                                                isDark ? "text-gray-500" : "text-gray-400"
                                            )}>{stage.label}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Filters */}
                <Card className={cn(
                    "border-0 shadow-sm",
                    isDark ? "bg-[#1e2124]" : "bg-white"
                )}>
                    <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                            <div className="relative flex-1">
                                <Search className={cn(
                                    "w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2",
                                    isDark ? "text-gray-500" : "text-gray-400"
                                )} />
                                <Input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && fetchData()}
                                    placeholder="Search by return number or reason..."
                                    className={cn(
                                        "pl-10",
                                        isDark && "bg-[#232629] border-[#2d3136]"
                                    )}
                                />
                            </div>
                            <Select value={typeFilter} onValueChange={setTypeFilter}>
                                <SelectTrigger className={cn(
                                    "w-[180px]",
                                    isDark && "bg-[#232629] border-[#2d3136]"
                                )}>
                                    <SelectValue placeholder="All Types" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Types</SelectItem>
                                    <SelectItem value="CustomerReturn">Customer Return</SelectItem>
                                    <SelectItem value="RTO">RTO</SelectItem>
                                    <SelectItem value="Exchange">Exchange</SelectItem>
                                    <SelectItem value="Defective">Defective</SelectItem>
                                </SelectContent>
                            </Select>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={fetchData}
                                className={isDark ? "bg-[#232629] border-[#2d3136] hover:bg-[#2d3136]" : ""}
                            >
                                <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Returns List */}
                <Card className={cn(
                    "border-0 shadow-sm",
                    isDark ? "bg-[#1e2124]" : "bg-white"
                )}>
                    <CardHeader className="pb-3 border-b">
                        <div className="flex items-center justify-between">
                            <CardTitle className={cn(
                                "text-base font-semibold",
                                isDark ? "text-white" : "text-gray-900"
                            )}>
                                Return Requests
                            </CardTitle>
                            <Badge className={cn(
                                "font-normal",
                                isDark ? "bg-orange-500/10 text-orange-400" : "bg-orange-50 text-orange-600"
                            )}>
                                {returns.length} records
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {returns.length === 0 ? (
                            <div className="p-12 text-center">
                                <Inbox className={cn(
                                    "w-12 h-12 mx-auto mb-4",
                                    isDark ? "text-gray-600" : "text-gray-300"
                                )} />
                                <p className={cn(
                                    "text-lg font-medium mb-2",
                                    isDark ? "text-white" : "text-gray-900"
                                )}>No return requests found</p>
                                <p className={isDark ? "text-gray-500" : "text-gray-400"}>
                                    All returns matching your filters will appear here
                                </p>
                            </div>
                        ) : (
                            <div className={cn(
                                "divide-y",
                                isDark ? "divide-[#2d3136]" : "divide-gray-100"
                            )}>
                                {returns.map((returnReq) => {
                                    const statusConfig = STATUS_COLORS[returnReq.status] || STATUS_COLORS.Pending;
                                    const StatusIcon = statusConfig.icon;

                                    return (
                                        <div
                                            key={returnReq.id}
                                            className="p-4 hover:bg-gray-700/30 transition-colors"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-12 h-12 rounded-xl ${statusConfig.bg} flex items-center justify-center`}>
                                                        <StatusIcon className={`w-6 h-6 ${statusConfig.text}`} />
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h3 className="font-semibold text-lg">{returnReq.returnNumber}</h3>
                                                            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${statusConfig.bg} ${statusConfig.text}`}>
                                                                {returnReq.status}
                                                            </span>
                                                            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-600/30 text-gray-300">
                                                                {TYPE_LABELS[returnReq.type] || returnReq.type}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-3 text-sm text-gray-400 mt-1">
                                                            {returnReq.customer && (
                                                                <span>{returnReq.customer.name}</span>
                                                            )}
                                                            {returnReq.originalShipment && (
                                                                <>
                                                                    <span>•</span>
                                                                    <span>Order: {returnReq.originalShipment.shipmentNumber}</span>
                                                                </>
                                                            )}
                                                            <span>•</span>
                                                            <span>{formatDate(returnReq.createdAt)}</span>
                                                        </div>
                                                        {returnReq.reason && (
                                                            <p className="text-sm text-gray-500 mt-1">
                                                                Reason: {returnReq.reason}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    {/* Action buttons based on status */}
                                                    {(returnReq.status === "Requested" || returnReq.status === "Pending") && (
                                                        <>
                                                            <button
                                                                onClick={() => handleApprove(returnReq.id)}
                                                                disabled={actionLoading === returnReq.id}
                                                                className="flex items-center gap-2 px-3 py-1.5 text-sm bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors disabled:opacity-50"
                                                            >
                                                                {actionLoading === returnReq.id ? (
                                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                                ) : (
                                                                    <Check className="w-4 h-4" />
                                                                )}
                                                                Approve
                                                            </button>
                                                            <button
                                                                onClick={() => handleReject(returnReq.id)}
                                                                disabled={actionLoading === returnReq.id}
                                                                className="flex items-center gap-2 px-3 py-1.5 text-sm bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors disabled:opacity-50"
                                                            >
                                                                <X className="w-4 h-4" />
                                                                Reject
                                                            </button>
                                                        </>
                                                    )}

                                                    {returnReq.status === "InTransit" && (
                                                        <button
                                                            onClick={() => handleMarkReceived(returnReq.id)}
                                                            disabled={actionLoading === returnReq.id}
                                                            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-teal-500/20 text-teal-400 rounded-lg hover:bg-teal-500/30 transition-colors disabled:opacity-50"
                                                        >
                                                            {actionLoading === returnReq.id ? (
                                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                            ) : (
                                                                <Package className="w-4 h-4" />
                                                            )}
                                                            Mark Received
                                                        </button>
                                                    )}

                                                    {returnReq.refundAmount && (
                                                        <span className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-500/10 text-green-400 rounded-lg">
                                                            <DollarSign className="w-4 h-4" />
                                                            ₹{returnReq.refundAmount.toLocaleString()}
                                                        </span>
                                                    )}

                                                    <button
                                                        onClick={() => router.push(`/logistics/returns/${returnReq.id}`)}
                                                        className="p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-lg transition-colors"
                                                    >
                                                        <ChevronRight className="w-5 h-5" />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Return Shipment Info */}
                                            {returnReq.returnShipment && (
                                                <div className="mt-3 flex items-center gap-2 text-sm text-purple-400">
                                                    <Truck className="w-4 h-4" />
                                                    Return Shipment: {returnReq.returnShipment.shipmentNumber}
                                                    {returnReq.returnShipment.trackingNumber && (
                                                        <span className="text-gray-400">
                                                            (AWB: {returnReq.returnShipment.trackingNumber})
                                                        </span>
                                                    )}
                                                    <span className={`px-2 py-0.5 text-xs rounded-full ${STATUS_COLORS[returnReq.returnShipment.status]?.bg || "bg-gray-600/30"} ${STATUS_COLORS[returnReq.returnShipment.status]?.text || "text-gray-400"}`}>
                                                        {returnReq.returnShipment.status}
                                                    </span>
                                                </div>
                                            )}

                                            {/* QC Status */}
                                            {returnReq.qcStatus && (
                                                <div className="mt-2 flex items-center gap-2 text-sm">
                                                    <Camera className="w-4 h-4 text-orange-400" />
                                                    <span className="text-gray-400">QC Status:</span>
                                                    <span className={returnReq.qcStatus === "Passed" ? "text-green-400" : returnReq.qcStatus === "Failed" ? "text-red-400" : "text-yellow-400"}>
                                                        {returnReq.qcStatus}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
