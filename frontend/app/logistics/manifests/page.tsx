"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
    Package,
    Plus,
    Check,
    X,
    Clock,
    Truck,
    FileText,
    ChevronRight,
    Loader2,
    RefreshCw,
    Calendar,
    Download,
    AlertCircle,
    Eye
} from "lucide-react";
import { logisticsApi } from "@/lib/api-client";
import { DocumentPreviewModal } from "@/components/document-preview-modal";

interface Manifest {
    id: string;
    manifestNumber: string;
    manifestDate: string;
    status: "Open" | "Closed" | "PickupScheduled" | "PickedUp" | "HandedOver" | "Completed" | "Cancelled";
    totalShipments: number;
    totalWeight: number;
    totalPieces: number;
    carrierManifestUrl: string | null;
    manifestUrl: string | null;
    pickupScheduled: string | null;
    pickupLocation: string | null;
    handedOverAt: string | null;
    closedAt: string | null;
    createdAt: string;
    carrier: {
        id: string;
        name: string;
        code: string;
    };
    _count?: {
        items: number;
    };
}

interface ManifestStats {
    open: number;
    closed: number;
    pickupScheduled: number;
    todayHandovers: number;
}

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
    Open: { bg: "bg-blue-500/20", text: "text-blue-400" },
    Closed: { bg: "bg-yellow-500/20", text: "text-yellow-400" },
    PickupScheduled: { bg: "bg-purple-500/20", text: "text-purple-400" },
    PickedUp: { bg: "bg-green-500/20", text: "text-green-400" },
    HandedOver: { bg: "bg-green-500/20", text: "text-green-400" },
    Completed: { bg: "bg-gray-500/20", text: "text-gray-400" },
    Cancelled: { bg: "bg-red-500/20", text: "text-red-400" },
};

export default function ManifestsPage() {
    const router = useRouter();
    const [manifests, setManifests] = useState<Manifest[]>([]);
    const [stats, setStats] = useState<ManifestStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<string>("");
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    // Preview state
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ url: string; title: string; id: string } | null>(null);

    useEffect(() => {
        fetchData();
    }, [statusFilter]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [manifestsRes, statsRes] = await Promise.all([
                logisticsApi.getManifests({ status: statusFilter || undefined }),
                logisticsApi.getManifestStats()
            ]);
            setManifests(manifestsRes.data.manifests || []);
            setStats(statsRes.data.stats);
        } catch (error) {
            console.error("Failed to fetch manifests:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleCloseManifest = async (id: string) => {
        try {
            setActionLoading(id);
            await logisticsApi.closeManifest(id);
            fetchData();
        } catch (error: any) {
            console.error("Failed to close manifest:", error);
            alert(error.response?.data?.message || "Failed to close manifest");
        } finally {
            setActionLoading(null);
        }
    };

    const handleSchedulePickup = async (id: string) => {
        try {
            setActionLoading(id);
            await logisticsApi.scheduleManifestPickup(id, {
                scheduledDate: new Date().toISOString().split('T')[0],
                timeSlot: "10:00 - 12:00"
            });
            fetchData();
        } catch (error: any) {
            console.error("Failed to schedule pickup:", error);
            alert(error.response?.data?.message || "Failed to schedule pickup");
        } finally {
            setActionLoading(null);
        }
    };

    const handleHandover = async (id: string) => {
        try {
            setActionLoading(id);
            await logisticsApi.markManifestHandover(id, {
                handoverPerson: "Staff"
            });
            fetchData();
        } catch (error: any) {
            console.error("Failed to mark handover:", error);
            alert(error.response?.data?.message || "Failed to mark handover");
        } finally {
            setActionLoading(null);
        }
    };

    const handleDownload = async (manifest: Manifest) => {
        try {
            const res = await logisticsApi.getManifestDownloadUrl(manifest.id);
            const downloadUrl = res.data.data?.downloadUrl;
            if (downloadUrl) {
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.setAttribute('download', `${manifest.manifestNumber}.pdf`);
                document.body.appendChild(link);
                link.click();
                link.remove();
            }
        } catch (error) {
            console.error("Failed to download manifest:", error);
        }
    };

    const handleView = (manifest: Manifest) => {
        setPreviewData({
            url: manifest.carrierManifestUrl || manifest.manifestUrl || '',
            title: `Manifest ${manifest.manifestNumber}`,
            id: manifest.id
        });
        setPreviewOpen(true);
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white p-6">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-purple-500/20 rounded-xl">
                            <FileText className="w-8 h-8 text-purple-400" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold">Manifests</h1>
                            <p className="text-gray-400">Group shipments for carrier handover</p>
                        </div>
                    </div>
                    <button
                        onClick={() => router.push("/logistics/manifests/new")}
                        className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
                    >
                        <Plus className="w-5 h-5" />
                        Create Manifest
                    </button>
                </div>

                {/* Stats Cards */}
                {stats && (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                        <div
                            onClick={() => setStatusFilter("Open")}
                            className={`bg-gray-800/50 backdrop-blur-lg rounded-xl p-4 border cursor-pointer transition-all ${statusFilter === "Open" ? "border-blue-500" : "border-gray-700/50 hover:border-gray-600"
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/20 rounded-lg">
                                    <Package className="w-5 h-5 text-blue-400" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats.open}</p>
                                    <p className="text-sm text-gray-400">Open</p>
                                </div>
                            </div>
                        </div>
                        <div
                            onClick={() => setStatusFilter("Closed")}
                            className={`bg-gray-800/50 backdrop-blur-lg rounded-xl p-4 border cursor-pointer transition-all ${statusFilter === "Closed" ? "border-yellow-500" : "border-gray-700/50 hover:border-gray-600"
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-yellow-500/20 rounded-lg">
                                    <Clock className="w-5 h-5 text-yellow-400" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats.closed}</p>
                                    <p className="text-sm text-gray-400">Ready for Pickup</p>
                                </div>
                            </div>
                        </div>
                        <div
                            onClick={() => setStatusFilter("PickupScheduled")}
                            className={`bg-gray-800/50 backdrop-blur-lg rounded-xl p-4 border cursor-pointer transition-all ${statusFilter === "PickupScheduled" ? "border-purple-500" : "border-gray-700/50 hover:border-gray-600"
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-500/20 rounded-lg">
                                    <Calendar className="w-5 h-5 text-purple-400" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats.pickupScheduled}</p>
                                    <p className="text-sm text-gray-400">Pickup Scheduled</p>
                                </div>
                            </div>
                        </div>
                        <div
                            onClick={() => setStatusFilter("")}
                            className={`bg-gray-800/50 backdrop-blur-lg rounded-xl p-4 border cursor-pointer transition-all ${statusFilter === "" ? "border-green-500" : "border-gray-700/50 hover:border-gray-600"
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-green-500/20 rounded-lg">
                                    <Check className="w-5 h-5 text-green-400" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats.todayHandovers}</p>
                                    <p className="text-sm text-gray-400">Today's Handovers</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Manifest List */}
                <div className="bg-gray-800/50 backdrop-blur-lg rounded-xl border border-gray-700/50 overflow-hidden">
                    <div className="p-4 border-b border-gray-700/50 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <h2 className="text-lg font-semibold">All Manifests</h2>
                            {statusFilter && (
                                <span className={`px-2 py-1 text-xs rounded-full ${STATUS_COLORS[statusFilter]?.bg} ${STATUS_COLORS[statusFilter]?.text}`}>
                                    {statusFilter}
                                </span>
                            )}
                        </div>
                        <button
                            onClick={fetchData}
                            className="text-gray-400 hover:text-white transition-colors"
                        >
                            <RefreshCw className="w-5 h-5" />
                        </button>
                    </div>

                    {manifests.length === 0 ? (
                        <div className="p-8 text-center">
                            <FileText className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                            <p className="text-gray-400">No manifests found</p>
                            <button
                                onClick={() => router.push("/logistics/manifests/new")}
                                className="mt-4 text-purple-400 hover:text-purple-300"
                            >
                                Create your first manifest
                            </button>
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-700/50">
                            {manifests.map((manifest) => (
                                <div
                                    key={manifest.id}
                                    className="p-4 hover:bg-gray-700/30 transition-colors"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
                                                <FileText className="w-6 h-6 text-purple-400" />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-semibold text-lg">{manifest.manifestNumber}</h3>
                                                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_COLORS[manifest.status]?.bg} ${STATUS_COLORS[manifest.status]?.text}`}>
                                                        {manifest.status}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-3 text-sm text-gray-400 mt-1">
                                                    <span className="flex items-center gap-1">
                                                        <Truck className="w-4 h-4" />
                                                        {manifest.carrier.name}
                                                    </span>
                                                    <span>•</span>
                                                    <span>{manifest.totalShipments} shipments</span>
                                                    <span>•</span>
                                                    <span>{manifest.totalWeight.toFixed(1)} kg</span>
                                                    <span>•</span>
                                                    <span>{formatDate(manifest.manifestDate)}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {/* Action buttons based on status */}
                                            {manifest.status === "Open" && (
                                                <button
                                                    onClick={() => handleCloseManifest(manifest.id)}
                                                    disabled={actionLoading === manifest.id}
                                                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-yellow-500/20 text-yellow-400 rounded-lg hover:bg-yellow-500/30 transition-colors disabled:opacity-50"
                                                >
                                                    {actionLoading === manifest.id ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <X className="w-4 h-4" />
                                                    )}
                                                    Close
                                                </button>
                                            )}

                                            {manifest.status === "Closed" && (
                                                <button
                                                    onClick={() => handleSchedulePickup(manifest.id)}
                                                    disabled={actionLoading === manifest.id}
                                                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-purple-500/20 text-purple-400 rounded-lg hover:bg-purple-500/30 transition-colors disabled:opacity-50"
                                                >
                                                    {actionLoading === manifest.id ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <Calendar className="w-4 h-4" />
                                                    )}
                                                    Schedule Pickup
                                                </button>
                                            )}

                                            {(manifest.status === "Closed" || manifest.status === "PickupScheduled") && (
                                                <button
                                                    onClick={() => handleHandover(manifest.id)}
                                                    disabled={actionLoading === manifest.id}
                                                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors disabled:opacity-50"
                                                >
                                                    {actionLoading === manifest.id ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <Check className="w-4 h-4" />
                                                    )}
                                                    Handover
                                                </button>
                                            )}

                                            {(manifest.carrierManifestUrl || manifest.manifestUrl) && (
                                                <button
                                                    onClick={() => handleView(manifest)}
                                                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-600/30 text-gray-300 rounded-lg hover:bg-gray-600/40 transition-colors"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                    View
                                                </button>
                                            )}

                                            <button
                                                onClick={() => router.push(`/logistics/manifests/${manifest.id}`)}
                                                className="p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-lg transition-colors"
                                            >
                                                <ChevronRight className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Pickup Info */}
                                    {manifest.pickupScheduled && (
                                        <div className="mt-3 flex items-center gap-2 text-sm text-purple-400">
                                            <Calendar className="w-4 h-4" />
                                            Pickup scheduled: {formatDate(manifest.pickupScheduled)}
                                            {manifest.pickupLocation && ` at ${manifest.pickupLocation}`}
                                        </div>
                                    )}

                                    {/* Handover Info */}
                                    {manifest.handedOverAt && (
                                        <div className="mt-2 flex items-center gap-2 text-sm text-green-400">
                                            <Check className="w-4 h-4" />
                                            Handed over: {formatDate(manifest.handedOverAt)}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <DocumentPreviewModal
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
                title={previewData?.title || 'Manifest Preview'}
                url={previewData?.url || ''}
                onDownload={previewData ? () => handleDownload(manifests.find(m => m.id === previewData.id) as Manifest) : undefined}
            />
        </div>
    );
}
