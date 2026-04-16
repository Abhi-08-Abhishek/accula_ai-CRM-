"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
    Settings,
    Truck,
    Plus,
    Check,
    X,
    AlertTriangle,
    ChevronRight,
    TestTube,
    Eye,
    EyeOff,
    Loader2,
    RefreshCw
} from "lucide-react";
import { logisticsApi } from "@/lib/api-client";

interface Carrier {
    id: string;
    name: string;
    code: string;
    type: string;
    trackingUrl: string | null;
    apiEndpoint: string | null;
    apiKey: string | null;
    apiSecret: string | null;
    webhookSecret: string | null;
    isActive: boolean;
    isDefault: boolean;
    supportsPickup: boolean;
    supportsCOD: boolean;
    supportsReverseShip: boolean;
    supportedModes: string[];
    baseRate: number | null;
    perKgRate: number | null;
    codCharge: number | null;
    fuelSurcharge: number | null;
    contactName: string | null;
    contactPhone: string | null;
    contactEmail: string | null;
    _count?: { shipments: number };
}

interface SupportedCarrier {
    code: string;
    name: string;
    integrated: boolean;
    description: string;
    requiredFields: string[];
    features: string[];
}

const CARRIER_PRESETS: SupportedCarrier[] = [
    {
        code: "SHIPROCKET",
        name: "Shiprocket",
        integrated: true,
        description: "Full integration with Shiprocket aggregator",
        requiredFields: ["apiKey", "apiSecret"],
        features: ["createShipment", "tracking", "labels", "pickup", "returns"]
    },
    {
        code: "DELHIVERY",
        name: "Delhivery",
        integrated: true,
        description: "Direct Delhivery API integration",
        requiredFields: ["apiKey"],
        features: ["createShipment", "tracking", "labels", "pickup", "returns"]
    },
    {
        code: "BLUEDART",
        name: "Blue Dart",
        integrated: false,
        description: "Coming soon",
        requiredFields: ["apiKey", "apiSecret"],
        features: []
    },
    {
        code: "MANUAL",
        name: "Manual / Own Fleet",
        integrated: true,
        description: "Manual tracking updates without API",
        requiredFields: [],
        features: []
    }
];

export default function CarrierSettingsPage() {
    const router = useRouter();
    const [carriers, setCarriers] = useState<Carrier[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedCarrier, setSelectedCarrier] = useState<Carrier | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [formMode, setFormMode] = useState<"create" | "edit">("create");
    const [testingConnection, setTestingConnection] = useState<string | null>(null);
    const [testResult, setTestResult] = useState<{ carrierId: string; success: boolean; message: string } | null>(null);
    const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

    useEffect(() => {
        fetchCarriers();
    }, []);

    const fetchCarriers = async () => {
        try {
            setLoading(true);
            const response = await logisticsApi.getCarriers();
            setCarriers(response.data.data || []);
        } catch (error) {
            console.error("Failed to fetch carriers:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleTestConnection = async (carrierId: string) => {
        try {
            setTestingConnection(carrierId);
            setTestResult(null);

            const response = await logisticsApi.testCarrierConnection(carrierId);
            setTestResult({
                carrierId,
                success: response.data.success,
                message: response.data.message
            });
        } catch (error: any) {
            setTestResult({
                carrierId,
                success: false,
                message: error.response?.data?.message || "Connection test failed"
            });
        } finally {
            setTestingConnection(null);
        }
    };

    const handleToggleStatus = async (carrier: Carrier) => {
        try {
            await logisticsApi.toggleCarrierStatus(carrier.id);
            fetchCarriers();
        } catch (error) {
            console.error("Failed to toggle carrier status:", error);
        }
    };

    const handleSetDefault = async (carrierId: string) => {
        try {
            await logisticsApi.setDefaultCarrier(carrierId);
            fetchCarriers();
        } catch (error) {
            console.error("Failed to set default carrier:", error);
        }
    };

    const getCarrierPreset = (code: string) => {
        return CARRIER_PRESETS.find(p => p.code === code.toUpperCase());
    };

    const getIntegrationBadge = (carrier: Carrier) => {
        const preset = getCarrierPreset(carrier.code);
        if (!preset) return null;

        if (preset.integrated && carrier.apiKey) {
            return (
                <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-green-500/20 text-green-400">
                    Integrated
                </span>
            );
        } else if (preset.integrated) {
            return (
                <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-yellow-500/20 text-yellow-400">
                    Setup Required
                </span>
            );
        }
        return (
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-gray-500/20 text-gray-400">
                Manual
            </span>
        );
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
            {/* Header */}
            <div className="max-w-7xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-500/20 rounded-xl">
                            <Settings className="w-8 h-8 text-blue-400" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold">Carrier Settings</h1>
                            <p className="text-gray-400">Configure carrier integrations and API connections</p>
                        </div>
                    </div>
                    <button
                        onClick={() => router.push("/logistics/carriers/new")}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                    >
                        <Plus className="w-5 h-5" />
                        Add Carrier
                    </button>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                    <div className="bg-gray-800/50 backdrop-blur-lg rounded-xl p-4 border border-gray-700/50">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-500/20 rounded-lg">
                                <Truck className="w-5 h-5 text-blue-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold">{carriers.length}</p>
                                <p className="text-sm text-gray-400">Total Carriers</p>
                            </div>
                        </div>
                    </div>
                    <div className="bg-gray-800/50 backdrop-blur-lg rounded-xl p-4 border border-gray-700/50">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-green-500/20 rounded-lg">
                                <Check className="w-5 h-5 text-green-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold">{carriers.filter(c => c.isActive).length}</p>
                                <p className="text-sm text-gray-400">Active</p>
                            </div>
                        </div>
                    </div>
                    <div className="bg-gray-800/50 backdrop-blur-lg rounded-xl p-4 border border-gray-700/50">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-purple-500/20 rounded-lg">
                                <Settings className="w-5 h-5 text-purple-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold">{carriers.filter(c => c.apiKey).length}</p>
                                <p className="text-sm text-gray-400">API Integrated</p>
                            </div>
                        </div>
                    </div>
                    <div className="bg-gray-800/50 backdrop-blur-lg rounded-xl p-4 border border-gray-700/50">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-yellow-500/20 rounded-lg">
                                <AlertTriangle className="w-5 h-5 text-yellow-400" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold">{carriers.filter(c => !c.apiKey && getCarrierPreset(c.code)?.integrated).length}</p>
                                <p className="text-sm text-gray-400">Setup Required</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Carrier List */}
                <div className="bg-gray-800/50 backdrop-blur-lg rounded-xl border border-gray-700/50 overflow-hidden">
                    <div className="p-4 border-b border-gray-700/50 flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Configured Carriers</h2>
                        <button
                            onClick={fetchCarriers}
                            className="text-gray-400 hover:text-white transition-colors"
                        >
                            <RefreshCw className="w-5 h-5" />
                        </button>
                    </div>

                    {carriers.length === 0 ? (
                        <div className="p-8 text-center">
                            <Truck className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                            <p className="text-gray-400">No carriers configured yet</p>
                            <button
                                onClick={() => router.push("/logistics/carriers/new")}
                                className="mt-4 text-blue-400 hover:text-blue-300"
                            >
                                Add your first carrier
                            </button>
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-700/50">
                            {carriers.map((carrier) => (
                                <div
                                    key={carrier.id}
                                    className="p-4 hover:bg-gray-700/30 transition-colors"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg ${carrier.isActive ? "bg-blue-500/20 text-blue-400" : "bg-gray-600/20 text-gray-500"
                                                }`}>
                                                {carrier.code.substring(0, 2)}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-semibold text-lg">{carrier.name}</h3>
                                                    {carrier.isDefault && (
                                                        <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-blue-500/20 text-blue-400">
                                                            Default
                                                        </span>
                                                    )}
                                                    {getIntegrationBadge(carrier)}
                                                </div>
                                                <div className="flex items-center gap-3 text-sm text-gray-400 mt-1">
                                                    <span>Code: {carrier.code}</span>
                                                    <span>•</span>
                                                    <span>{carrier._count?.shipments || 0} shipments</span>
                                                    {carrier.apiEndpoint && (
                                                        <>
                                                            <span>•</span>
                                                            <span className="text-green-400">API Connected</span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {/* Test Connection Button */}
                                            {carrier.apiKey && (
                                                <button
                                                    onClick={() => handleTestConnection(carrier.id)}
                                                    disabled={testingConnection === carrier.id}
                                                    className="flex items-center gap-2 px-3 py-1.5 text-sm bg-purple-500/20 text-purple-400 rounded-lg hover:bg-purple-500/30 transition-colors disabled:opacity-50"
                                                >
                                                    {testingConnection === carrier.id ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <TestTube className="w-4 h-4" />
                                                    )}
                                                    Test
                                                </button>
                                            )}

                                            {/* Status Toggle */}
                                            <button
                                                onClick={() => handleToggleStatus(carrier)}
                                                className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${carrier.isActive
                                                        ? "bg-green-500/20 text-green-400 hover:bg-green-500/30"
                                                        : "bg-gray-600/30 text-gray-400 hover:bg-gray-600/40"
                                                    }`}
                                            >
                                                {carrier.isActive ? "Active" : "Inactive"}
                                            </button>

                                            {/* Set Default */}
                                            {!carrier.isDefault && carrier.isActive && (
                                                <button
                                                    onClick={() => handleSetDefault(carrier.id)}
                                                    className="px-3 py-1.5 text-sm bg-gray-600/30 text-gray-300 rounded-lg hover:bg-gray-600/40 transition-colors"
                                                >
                                                    Set Default
                                                </button>
                                            )}

                                            {/* Edit Button */}
                                            <button
                                                onClick={() => router.push(`/logistics/carriers/${carrier.id}`)}
                                                className="p-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-lg transition-colors"
                                            >
                                                <ChevronRight className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Test Result */}
                                    {testResult && testResult.carrierId === carrier.id && (
                                        <div className={`mt-3 p-3 rounded-lg ${testResult.success ? "bg-green-500/10 border border-green-500/30" : "bg-red-500/10 border border-red-500/30"
                                            }`}>
                                            <div className="flex items-center gap-2">
                                                {testResult.success ? (
                                                    <Check className="w-5 h-5 text-green-400" />
                                                ) : (
                                                    <X className="w-5 h-5 text-red-400" />
                                                )}
                                                <span className={testResult.success ? "text-green-400" : "text-red-400"}>
                                                    {testResult.message}
                                                </span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Features */}
                                    {getCarrierPreset(carrier.code)?.features && getCarrierPreset(carrier.code)!.features.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-2">
                                            {getCarrierPreset(carrier.code)!.features.map((feature) => (
                                                <span
                                                    key={feature}
                                                    className="px-2 py-1 text-xs bg-gray-700/50 text-gray-300 rounded-md"
                                                >
                                                    {feature}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Available Integrations */}
                <div className="mt-8 bg-gray-800/50 backdrop-blur-lg rounded-xl border border-gray-700/50 overflow-hidden">
                    <div className="p-4 border-b border-gray-700/50">
                        <h2 className="text-lg font-semibold">Available Integrations</h2>
                        <p className="text-sm text-gray-400 mt-1">Pre-built carrier integrations ready to use</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4">
                        {CARRIER_PRESETS.map((preset) => {
                            const isConfigured = carriers.some(c => c.code.toUpperCase() === preset.code);
                            return (
                                <div
                                    key={preset.code}
                                    className={`p-4 rounded-lg border ${preset.integrated
                                            ? "border-blue-500/30 bg-blue-500/5"
                                            : "border-gray-700/50 bg-gray-800/30"
                                        }`}
                                >
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="font-semibold">{preset.name}</h3>
                                        {preset.integrated ? (
                                            <span className="text-xs text-green-400">Available</span>
                                        ) : (
                                            <span className="text-xs text-gray-500">Coming Soon</span>
                                        )}
                                    </div>
                                    <p className="text-sm text-gray-400 mb-3">{preset.description}</p>
                                    {isConfigured ? (
                                        <span className="text-sm text-blue-400">✓ Configured</span>
                                    ) : preset.integrated ? (
                                        <button
                                            onClick={() => router.push(`/logistics/carriers/new?preset=${preset.code}`)}
                                            className="text-sm text-blue-400 hover:text-blue-300"
                                        >
                                            + Add Integration
                                        </button>
                                    ) : null}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
