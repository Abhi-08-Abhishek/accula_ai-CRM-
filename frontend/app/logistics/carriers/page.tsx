"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
    ArrowLeft,
    Building2,
    Plus,
    Edit,
    Trash2,
    Star,
    ToggleLeft,
    ToggleRight,
    Truck,
    Package,
    Phone,
    Mail,
    Globe,
    Settings,
    MoreHorizontal,
    Check,
    X,
    RefreshCw,
    TrendingUp,
    BarChart3,
    Target,
    Copy,
    Link2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { logisticsApi } from "@/lib/api-client";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { CompanySwitcher } from "@/components/company-switcher";
import { useTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

interface Carrier {
    id: string;
    name: string;
    code: string;
    type: string;
    trackingUrl?: string;
    isActive: boolean;
    isDefault: boolean;
    supportsPickup: boolean;
    supportsCOD: boolean;
    supportsReverseShip: boolean;
    supportedModes: string[];
    baseRate?: number;
    perKgRate?: number;
    codCharge?: number;
    fuelSurcharge?: number;
    contactName?: string;
    contactPhone?: string;
    contactEmail?: string;
    _count?: { shipments: number };
    onTimeRate?: number;
    avgDeliveryDays?: number;
}

const carrierTypes = [
    { value: "Courier", label: "Courier" },
    { value: "Express", label: "Express" },
    { value: "Freight", label: "Freight" },
    { value: "Postal", label: "Postal" },
    { value: "SelfDelivery", label: "Self Delivery" },
    { value: "Hyperlocal", label: "Hyperlocal" },
];

// Carrier Form Dialog
const CarrierFormDialog = ({
    open,
    onOpenChange,
    carrier,
    onSave,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    carrier?: Carrier | null;
    onSave: () => void;
}) => {
    const [loading, setLoading] = useState(false);
    const [name, setName] = useState("");
    const [code, setCode] = useState("");
    const [type, setType] = useState("Courier");
    const [trackingUrl, setTrackingUrl] = useState("");
    const [supportsPickup, setSupportsPickup] = useState(false);
    const [supportsCOD, setSupportsCOD] = useState(false);
    const [supportsReverseShip, setSupportsReverseShip] = useState(false);
    const [baseRate, setBaseRate] = useState("");
    const [perKgRate, setPerKgRate] = useState("");
    const [codCharge, setCodCharge] = useState("");
    const [fuelSurcharge, setFuelSurcharge] = useState("");
    const [contactName, setContactName] = useState("");
    const [contactPhone, setContactPhone] = useState("");
    const [contactEmail, setContactEmail] = useState("");
    const [webhookSecret, setWebhookSecret] = useState("");

    const webhookUrl = carrier?.id
        ? `${typeof window !== 'undefined' ? window.location.origin : ''}/api/v1/webhooks/logistics/${carrier.id}`
        : null;

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        toast.success('Copied to clipboard');
    };

    useEffect(() => {
        if (carrier) {
            setName(carrier.name);
            setCode(carrier.code);
            setType(carrier.type);
            setTrackingUrl(carrier.trackingUrl || "");
            setSupportsPickup(carrier.supportsPickup);
            setSupportsCOD(carrier.supportsCOD);
            setSupportsReverseShip(carrier.supportsReverseShip);
            setBaseRate(carrier.baseRate?.toString() || "");
            setPerKgRate(carrier.perKgRate?.toString() || "");
            setCodCharge(carrier.codCharge?.toString() || "");
            setFuelSurcharge(carrier.fuelSurcharge?.toString() || "");
            setContactName(carrier.contactName || "");
            setContactPhone(carrier.contactPhone || "");
            setContactEmail(carrier.contactEmail || "");
            setWebhookSecret(""); // Don't populate secret for security
        } else {
            // Reset form
            setName("");
            setCode("");
            setType("Courier");
            setTrackingUrl("");
            setSupportsPickup(false);
            setSupportsCOD(false);
            setSupportsReverseShip(false);
            setBaseRate("");
            setPerKgRate("");
            setCodCharge("");
            setFuelSurcharge("");
            setContactName("");
            setContactPhone("");
            setContactEmail("");
            setWebhookSecret("");
        }
    }, [carrier, open]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !code) {
            toast.error("Name and code are required");
            return;
        }

        try {
            setLoading(true);
            const payload = {
                name,
                code,
                type,
                trackingUrl: trackingUrl || undefined,
                supportsPickup,
                supportsCOD,
                supportsReverseShip,
                baseRate: baseRate ? parseFloat(baseRate) : undefined,
                perKgRate: perKgRate ? parseFloat(perKgRate) : undefined,
                codCharge: codCharge ? parseFloat(codCharge) : undefined,
                fuelSurcharge: fuelSurcharge ? parseFloat(fuelSurcharge) : undefined,
                contactName: contactName || undefined,
                contactPhone: contactPhone || undefined,
                contactEmail: contactEmail || undefined,
            };

            if (carrier) {
                await logisticsApi.updateCarrier(carrier.id, payload);
                toast.success("Carrier updated successfully");
            } else {
                await logisticsApi.createCarrier(payload);
                toast.success("Carrier created successfully");
            }
            onSave();
            onOpenChange(false);
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to save carrier");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {carrier ? "Edit Carrier" : "Add New Carrier"}
                    </DialogTitle>
                    <DialogDescription>
                        {carrier
                            ? "Update carrier details and settings"
                            : "Add a new shipping carrier to your account"}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit}>
                    <div className="space-y-6 py-4">
                        {/* Basic Info */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label>Carrier Name *</Label>
                                <Input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. BlueDart"
                                    required
                                />
                            </div>
                            <div>
                                <Label>Carrier Code *</Label>
                                <Input
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                                    placeholder="e.g. BLUEDART"
                                    required
                                />
                            </div>
                            <div>
                                <Label>Type</Label>
                                <Select value={type} onValueChange={setType}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {carrierTypes.map((t) => (
                                            <SelectItem key={t.value} value={t.value}>
                                                {t.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label>Tracking URL</Label>
                                <Input
                                    value={trackingUrl}
                                    onChange={(e) => setTrackingUrl(e.target.value)}
                                    placeholder="https://track.carrier.com/?awb={tracking}"
                                />
                            </div>
                        </div>

                        {/* Capabilities */}
                        <div>
                            <Label className="text-base font-medium">Capabilities</Label>
                            <div className="grid grid-cols-3 gap-4 mt-2">
                                <div className="flex items-center justify-between p-3 rounded-lg border">
                                    <span className="text-sm">Pickup Support</span>
                                    <Switch
                                        checked={supportsPickup}
                                        onCheckedChange={setSupportsPickup}
                                    />
                                </div>
                                <div className="flex items-center justify-between p-3 rounded-lg border">
                                    <span className="text-sm">COD Support</span>
                                    <Switch
                                        checked={supportsCOD}
                                        onCheckedChange={setSupportsCOD}
                                    />
                                </div>
                                <div className="flex items-center justify-between p-3 rounded-lg border">
                                    <span className="text-sm">Reverse Shipping</span>
                                    <Switch
                                        checked={supportsReverseShip}
                                        onCheckedChange={setSupportsReverseShip}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Rate Card */}
                        <div>
                            <Label className="text-base font-medium">Rate Card</Label>
                            <div className="grid grid-cols-4 gap-4 mt-2">
                                <div>
                                    <Label className="text-xs">Base Rate (₹)</Label>
                                    <Input
                                        type="number"
                                        step="any"
                                        value={baseRate}
                                        onChange={(e) => setBaseRate(e.target.value)}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">Per Kg Rate (₹)</Label>
                                    <Input
                                        type="number"
                                        step="any"
                                        value={perKgRate}
                                        onChange={(e) => setPerKgRate(e.target.value)}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">COD Charge (₹)</Label>
                                    <Input
                                        type="number"
                                        step="any"
                                        value={codCharge}
                                        onChange={(e) => setCodCharge(e.target.value)}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">Fuel Surcharge (%)</Label>
                                    <Input
                                        type="number"
                                        step="any"
                                        value={fuelSurcharge}
                                        onChange={(e) => setFuelSurcharge(e.target.value)}
                                        placeholder="0.0"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Contact Info */}
                        <div>
                            <Label className="text-base font-medium">Contact Information</Label>
                            <div className="grid grid-cols-3 gap-4 mt-2">
                                <div>
                                    <Label className="text-xs">Contact Name</Label>
                                    <Input
                                        value={contactName}
                                        onChange={(e) => setContactName(e.target.value)}
                                        placeholder="Account Manager"
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">Phone</Label>
                                    <Input
                                        value={contactPhone}
                                        onChange={(e) => setContactPhone(e.target.value)}
                                        placeholder="+91 9876543210"
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">Email</Label>
                                    <Input
                                        type="email"
                                        value={contactEmail}
                                        onChange={(e) => setContactEmail(e.target.value)}
                                        placeholder="support@carrier.com"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Webhook Configuration */}
                        {carrier && (
                            <div className="p-4 rounded-lg bg-muted/50 border">
                                <Label className="text-base font-medium flex items-center gap-2">
                                    <Link2 className="w-4 h-4" />
                                    Webhook Configuration
                                </Label>
                                <div className="mt-3 space-y-3">
                                    <div>
                                        <Label className="text-xs">Webhook URL</Label>
                                        <div className="flex items-center gap-2 mt-1">
                                            <Input
                                                value={webhookUrl || ''}
                                                readOnly
                                                className="bg-muted font-mono text-xs"
                                            />
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => copyToClipboard(webhookUrl || '')}
                                            >
                                                <Copy className="w-4 h-4" />
                                            </Button>
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Configure this URL in your carrier's dashboard for status updates
                                        </p>
                                    </div>
                                    <div>
                                        <Label className="text-xs">Webhook Secret (HMAC)</Label>
                                        <Input
                                            type="password"
                                            value={webhookSecret}
                                            onChange={(e) => setWebhookSecret(e.target.value)}
                                            placeholder="Enter secret for signature verification"
                                        />
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Optional. Used to verify webhook signatures (x-webhook-signature header)
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? "Saving..." : carrier ? "Update Carrier" : "Add Carrier"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

// Main Component
export default function CarriersPage() {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const [loading, setLoading] = useState(true);
    const [carriers, setCarriers] = useState<Carrier[]>([]);
    const [formOpen, setFormOpen] = useState(false);
    const [editingCarrier, setEditingCarrier] = useState<Carrier | null>(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [deletingCarrier, setDeletingCarrier] = useState<Carrier | null>(null);
    const [stats, setStats] = useState({
        totalCarriers: 0,
        activeCarriers: 0,
        totalShipments: 0,
        avgOnTimeRate: 0,
    });

    const fetchCarriers = useCallback(async () => {
        try {
            setLoading(true);
            const response = await logisticsApi.getCarriers();
            if (response.data.success) {
                const carrierData = response.data.data;
                setCarriers(carrierData);

                // Calculate stats
                const totalShipments = carrierData.reduce((sum: number, c: Carrier) => sum + (c._count?.shipments || 0), 0);
                setStats({
                    totalCarriers: carrierData.length,
                    activeCarriers: carrierData.filter((c: Carrier) => c.isActive).length,
                    totalShipments,
                    avgOnTimeRate: 0, // Would be calculated from carrier stats API
                });
            }
        } catch (error) {
            console.error("Failed to fetch carriers:", error);
            toast.error("Failed to load carriers");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchCarriers();
    }, [fetchCarriers]);

    const handleEdit = (carrier: Carrier) => {
        setEditingCarrier(carrier);
        setFormOpen(true);
    };

    const handleAddNew = () => {
        setEditingCarrier(null);
        setFormOpen(true);
    };

    const handleToggleStatus = async (carrier: Carrier) => {
        try {
            await logisticsApi.toggleCarrierStatus(carrier.id);
            toast.success(
                `Carrier ${carrier.isActive ? "deactivated" : "activated"} successfully`
            );
            fetchCarriers();
        } catch (error) {
            toast.error("Failed to update carrier status");
        }
    };

    const handleSetDefault = async (carrier: Carrier) => {
        try {
            await logisticsApi.setDefaultCarrier(carrier.id);
            toast.success(`${carrier.name} set as default carrier`);
            fetchCarriers();
        } catch (error) {
            toast.error("Failed to set default carrier");
        }
    };

    const handleDelete = async () => {
        if (!deletingCarrier) return;
        try {
            await logisticsApi.deleteCarrier(deletingCarrier.id);
            toast.success("Carrier deleted successfully");
            setDeleteDialogOpen(false);
            setDeletingCarrier(null);
            fetchCarriers();
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to delete carrier");
        }
    };

    const confirmDelete = (carrier: Carrier) => {
        setDeletingCarrier(carrier);
        setDeleteDialogOpen(true);
    };

    return (
        <>
            {/* Header */}
            <header className={cn(
                "h-14 px-6 flex items-center justify-between border-b",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
            )}>
                <div className="flex items-center gap-4">
                    <Link href="/logistics">
                        <Button variant="ghost" size="sm" className={isDark ? "hover:bg-[#2d3136]" : ""}>
                            <ArrowLeft className="w-4 h-4" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                            Shipping Carriers
                        </h1>
                        <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                            Manage carrier integrations
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={fetchCarriers}
                        disabled={loading}
                        className={isDark ? "hover:bg-[#2d3136]" : ""}
                    >
                        <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                    </Button>
                    <div className={cn("h-6 w-px", isDark ? "bg-[#2d3136]" : "bg-gray-200")} />
                    <ThemeToggle />
                    <CompanySwitcher />
                    <Button onClick={handleAddNew} size="sm" className="bg-blue-600 hover:bg-blue-700">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Carrier
                    </Button>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto p-6">
                <div className="max-w-6xl mx-auto space-y-6">
                    {/* Enhanced Stats Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Card className={cn(
                            "border-0 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 group",
                            isDark ? "bg-[#1e2124]" : "bg-white"
                        )}>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <p className={cn(
                                            "text-xs font-medium uppercase tracking-wide",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )}>Total Carriers</p>
                                        <p className={cn(
                                            "text-2xl font-bold tracking-tight",
                                            isDark ? "text-white" : "text-gray-900"
                                        )}>{stats.totalCarriers}</p>
                                        <p className={cn(
                                            "text-xs",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )}>Configured</p>
                                    </div>
                                    <div className={cn(
                                        "w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                                        isDark ? "bg-blue-500/10" : "bg-blue-50"
                                    )}>
                                        <Truck className={cn("w-5 h-5", isDark ? "text-blue-400" : "text-blue-600")} />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                        <Card className={cn(
                            "border-0 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 group",
                            isDark ? "bg-[#1e2124]" : "bg-white"
                        )}>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <p className={cn(
                                            "text-xs font-medium uppercase tracking-wide",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )}>Active</p>
                                        <p className={cn(
                                            "text-2xl font-bold tracking-tight",
                                            isDark ? "text-white" : "text-gray-900"
                                        )}>{stats.activeCarriers}</p>
                                        <p className={cn(
                                            "text-xs",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )}>Ready to ship</p>
                                    </div>
                                    <div className="relative">
                                        {stats.totalCarriers > 0 && (
                                            <svg className="w-12 h-12 -rotate-90 absolute -top-0 -right-0">
                                                <circle
                                                    cx="24" cy="24" r="18"
                                                    fill="none" strokeWidth="3"
                                                    className={isDark ? "stroke-gray-700" : "stroke-gray-100"}
                                                />
                                                <circle
                                                    cx="24" cy="24" r="18"
                                                    fill="none" strokeWidth="3"
                                                    strokeLinecap="round"
                                                    className="stroke-emerald-500"
                                                    style={{
                                                        strokeDasharray: 2 * Math.PI * 18,
                                                        strokeDashoffset: 2 * Math.PI * 18 - ((stats.activeCarriers / stats.totalCarriers) * 2 * Math.PI * 18),
                                                        transition: "stroke-dashoffset 0.5s ease"
                                                    }}
                                                />
                                            </svg>
                                        )}
                                        <div className={cn(
                                            "w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                                            isDark ? "bg-emerald-500/10" : "bg-emerald-50"
                                        )}>
                                            <Check className={cn("w-5 h-5", isDark ? "text-emerald-400" : "text-emerald-600")} />
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                        <Card className={cn(
                            "border-0 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 group",
                            isDark ? "bg-[#1e2124]" : "bg-white"
                        )}>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <p className={cn(
                                            "text-xs font-medium uppercase tracking-wide",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )}>Total Shipments</p>
                                        <p className={cn(
                                            "text-2xl font-bold tracking-tight",
                                            isDark ? "text-white" : "text-gray-900"
                                        )}>{stats.totalShipments.toLocaleString()}</p>
                                        <p className={cn(
                                            "text-xs",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )}>Across all carriers</p>
                                    </div>
                                    <div className={cn(
                                        "w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                                        isDark ? "bg-purple-500/10" : "bg-purple-50"
                                    )}>
                                        <Package className={cn("w-5 h-5", isDark ? "text-purple-400" : "text-purple-600")} />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                        <Card className={cn(
                            "border-0 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 group",
                            isDark ? "bg-[#1e2124]" : "bg-white"
                        )}>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <p className={cn(
                                            "text-xs font-medium uppercase tracking-wide",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )}>Avg On-Time</p>
                                        <p className={cn(
                                            "text-2xl font-bold tracking-tight",
                                            isDark ? "text-white" : "text-gray-900"
                                        )}>{stats.avgOnTimeRate}%</p>
                                        <p className={cn(
                                            "text-xs",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )}>Delivery rate</p>
                                    </div>
                                    <div className="relative">
                                        {stats.avgOnTimeRate > 0 && (
                                            <svg className="w-12 h-12 -rotate-90 absolute -top-0 -right-0">
                                                <circle
                                                    cx="24" cy="24" r="18"
                                                    fill="none" strokeWidth="3"
                                                    className={isDark ? "stroke-gray-700" : "stroke-gray-100"}
                                                />
                                                <circle
                                                    cx="24" cy="24" r="18"
                                                    fill="none" strokeWidth="3"
                                                    strokeLinecap="round"
                                                    className="stroke-amber-500"
                                                    style={{
                                                        strokeDasharray: 2 * Math.PI * 18,
                                                        strokeDashoffset: 2 * Math.PI * 18 - ((stats.avgOnTimeRate / 100) * 2 * Math.PI * 18),
                                                        transition: "stroke-dashoffset 0.5s ease"
                                                    }}
                                                />
                                            </svg>
                                        )}
                                        <div className={cn(
                                            "w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                                            isDark ? "bg-amber-500/10" : "bg-amber-50"
                                        )}>
                                            <Target className={cn("w-5 h-5", isDark ? "text-amber-400" : "text-amber-600")} />
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Carriers List */}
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
                                    All Carriers
                                </CardTitle>
                                <Badge className={cn(
                                    "font-normal",
                                    isDark ? "bg-blue-500/10 text-blue-400" : "bg-blue-50 text-blue-600"
                                )}>
                                    {carriers.length} carriers
                                </Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            {loading ? (
                                <div className="p-4 space-y-3">
                                    {[...Array(3)].map((_, i) => (
                                        <Skeleton key={i} className="h-16 w-full" />
                                    ))}
                                </div>
                            ) : carriers.length === 0 ? (
                                <div className="text-center py-12">
                                    <Truck className={cn(
                                        "w-12 h-12 mx-auto mb-4",
                                        isDark ? "text-gray-600" : "text-gray-300"
                                    )} />
                                    <h3 className={cn(
                                        "text-lg font-medium mb-2",
                                        isDark ? "text-white" : "text-gray-900"
                                    )}>No carriers configured</h3>
                                    <p className={cn(
                                        "mb-4",
                                        isDark ? "text-gray-500" : "text-gray-400"
                                    )}>
                                        Add your first carrier to start creating shipments
                                    </p>
                                    <Button onClick={handleAddNew}>
                                        <Plus className="w-4 h-4 mr-2" />
                                        Add Carrier
                                    </Button>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? "border-[#2d3136]" : ""}>
                                            <TableHead className={isDark ? "text-gray-400" : ""}>Carrier</TableHead>
                                            <TableHead className={isDark ? "text-gray-400" : ""}>Type</TableHead>
                                            <TableHead className={isDark ? "text-gray-400" : ""}>Capabilities</TableHead>
                                            <TableHead className={isDark ? "text-gray-400" : ""}>Base Rate</TableHead>
                                            <TableHead className={isDark ? "text-gray-400" : ""}>Shipments</TableHead>
                                            <TableHead className={isDark ? "text-gray-400" : ""}>Status</TableHead>
                                            <TableHead className={cn("text-right", isDark ? "text-gray-400" : "")}>Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {carriers.map((carrier) => (
                                            <TableRow
                                                key={carrier.id}
                                                className={cn(
                                                    "group cursor-pointer transition-colors",
                                                    isDark ? "hover:bg-[#232629] border-[#2d3136]" : "hover:bg-gray-50"
                                                )}
                                            >
                                                <TableCell>
                                                    <div className="flex items-center gap-3">
                                                        <div className={cn(
                                                            "w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm",
                                                            isDark ? "bg-blue-500/10 text-blue-400" : "bg-blue-50 text-blue-600"
                                                        )}>
                                                            {carrier.code.substring(0, 2)}
                                                        </div>
                                                        <div>
                                                            <div className={cn(
                                                                "font-medium flex items-center gap-2",
                                                                isDark ? "text-white" : "text-gray-900"
                                                            )}>
                                                                {carrier.name}
                                                                {carrier.isDefault && (
                                                                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                                                                )}
                                                            </div>
                                                            <div className={cn(
                                                                "text-xs",
                                                                isDark ? "text-gray-500" : "text-gray-400"
                                                            )}>
                                                                {carrier.code}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className={isDark ? "border-[#2d3136]" : ""}>{carrier.type}</Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex gap-1">
                                                        {carrier.supportsPickup && (
                                                            <Badge variant="secondary" className="text-xs">
                                                                Pickup
                                                            </Badge>
                                                        )}
                                                        {carrier.supportsCOD && (
                                                            <Badge variant="secondary" className="text-xs">
                                                                COD
                                                            </Badge>
                                                        )}
                                                        {carrier.supportsReverseShip && (
                                                            <Badge variant="secondary" className="text-xs">
                                                                RTO
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    {carrier.baseRate ? `₹${carrier.baseRate}` : "—"}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">
                                                        {carrier._count?.shipments || 0}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge
                                                        className={
                                                            carrier.isActive
                                                                ? "bg-green-100 text-green-800"
                                                                : "bg-gray-100 text-gray-800"
                                                        }
                                                    >
                                                        {carrier.isActive ? "Active" : "Inactive"}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="opacity-0 group-hover:opacity-100"
                                                            >
                                                                <MoreHorizontal className="w-4 h-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem onClick={() => handleEdit(carrier)}>
                                                                <Edit className="w-4 h-4 mr-2" />
                                                                Edit
                                                            </DropdownMenuItem>
                                                            {!carrier.isDefault && (
                                                                <DropdownMenuItem
                                                                    onClick={() => handleSetDefault(carrier)}
                                                                >
                                                                    <Star className="w-4 h-4 mr-2" />
                                                                    Set as Default
                                                                </DropdownMenuItem>
                                                            )}
                                                            <DropdownMenuItem
                                                                onClick={() => handleToggleStatus(carrier)}
                                                            >
                                                                {carrier.isActive ? (
                                                                    <>
                                                                        <ToggleLeft className="w-4 h-4 mr-2" />
                                                                        Deactivate
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <ToggleRight className="w-4 h-4 mr-2" />
                                                                        Activate
                                                                    </>
                                                                )}
                                                            </DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                className="text-destructive"
                                                                onClick={() => confirmDelete(carrier)}
                                                            >
                                                                <Trash2 className="w-4 h-4 mr-2" />
                                                                Delete
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>

                    {/* Form Dialog */}
                    <CarrierFormDialog
                        open={formOpen}
                        onOpenChange={setFormOpen}
                        carrier={editingCarrier}
                        onSave={fetchCarriers}
                    />

                    {/* Delete Confirmation Dialog */}
                    <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Delete Carrier</DialogTitle>
                                <DialogDescription>
                                    Are you sure you want to delete {deletingCarrier?.name}? This action
                                    cannot be undone.
                                </DialogDescription>
                            </DialogHeader>
                            <DialogFooter>
                                <Button
                                    variant="outline"
                                    onClick={() => setDeleteDialogOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button variant="destructive" onClick={handleDelete}>
                                    Delete
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </main>
        </>
    );
}
