"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
    ArrowLeft,
    Package,
    Truck,
    MapPin,
    Clock,
    CheckCircle2,
    AlertCircle,
    Send,
    FileText,
    Edit,
    MoreHorizontal,
    Phone,
    Mail,
    Calendar,
    Weight,
    Box,
    DollarSign,
    RefreshCw,
    Copy,
    ExternalLink,
    Circle,
    ChevronDown,
    User,
    UserPlus,
    UserMinus,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { logisticsApi } from "@/lib/api-client";
import { format, formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { PortalLiveMap } from "@/components/portal/PortalLiveMap";
import { useTheme } from "@/contexts/theme-context";
import { useLogisticsSocket } from "@/hooks/useLogisticsSocket";
import { cn } from "@/lib/utils";

// Types
interface ShipmentEvent {
    id: string;
    eventType: string;
    status: string;
    location?: string;
    city?: string;
    state?: string;
    description?: string;
    remarks?: string;
    carrierStatus?: string;
    eventTime: string;
    createdByType: string;
}

interface ShipmentItem {
    id: string;
    title: string;
    description?: string;
    quantity: number;
    weight?: number;
    sku?: string;
    unitPrice: number;
    totalValue: number;
    item?: { id: string; title: string; sku: string };
}

interface ShipmentPackage {
    id: string;
    packageNumber: string;
    length?: number;
    width?: number;
    height?: number;
    weight?: number;
    packageType: string;
    status: string;
}

interface Shipment {
    id: string;
    shipmentNumber: string;
    trackingNumber?: string;
    type: string;
    priority: string;
    mode: string;
    status: string;
    paymentMode: string;
    // Origin
    originName?: string;
    originCompany?: string;
    originPhone?: string;
    originEmail?: string;
    originAddressLine1?: string;
    originAddressLine2?: string;
    originCity?: string;
    originState?: string;
    originPincode?: string;
    // Destination
    destName?: string;
    destCompany?: string;
    destPhone?: string;
    destEmail?: string;
    destAddressLine1?: string;
    destAddressLine2?: string;
    destCity?: string;
    destState?: string;
    destPincode?: string;
    // Dates
    scheduledPickup?: string;
    actualPickup?: string;
    estimatedDelivery?: string;
    actualDelivery?: string;
    // Weight
    declaredWeight?: number;
    chargeableWeight?: number;
    totalBoxes: number;
    // COD
    codAmount: number;
    // Costs
    totalShippingCost: number;
    // Relations
    carrier?: any;
    customer?: any;
    vendor?: any;
    salesOrder?: any;
    purchaseOrder?: any;
    invoice?: any;
    items: ShipmentItem[];
    packages: ShipmentPackage[];
    events: ShipmentEvent[];
    // Notes
    notes?: string;
    specialInstructions?: string;
    createdAt: string;
    updatedAt: string;
    // GPS Tracking
    currentLat?: number;
    currentLng?: number;
    currentHeading?: number;
    currentSpeed?: number;
    lastLocationAt?: string;
    distanceRemaining?: number;
    // Geocoded locations for routing
    originLat?: number;
    originLng?: number;
    destLat?: number;
    destLng?: number;
    // Driver assignment
    driverId?: string;
    driver?: {
        id: string;
        name: string;
        phone: string;
        vehicleType: string;
        vehicleNumber?: string;
        status: string;
        currentLat?: number;
        currentLng?: number;
    };
    assignedAt?: string;
}

// Status color mapping
const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
        Draft: "bg-gray-100 text-gray-800 border-gray-300",
        Pending: "bg-yellow-100 text-yellow-800 border-yellow-300",
        AwaitingPickup: "bg-blue-100 text-blue-800 border-blue-300",
        PickedUp: "bg-indigo-100 text-indigo-800 border-indigo-300",
        InTransit: "bg-purple-100 text-purple-800 border-purple-300",
        OutForDelivery: "bg-orange-100 text-orange-800 border-orange-300",
        Delivered: "bg-green-100 text-green-800 border-green-300",
        Failed: "bg-red-100 text-red-800 border-red-300",
        Cancelled: "bg-stone-100 text-stone-800 border-stone-300",
    };
    return colors[status] || "bg-gray-100 text-gray-800 border-gray-300";
};

const getEventIcon = (status: string) => {
    const icons: Record<string, React.ReactNode> = {
        Created: <Circle className="w-4 h-4" />,
        Confirmed: <CheckCircle2 className="w-4 h-4" />,
        PickupScheduled: <Clock className="w-4 h-4" />,
        PickupCompleted: <Truck className="w-4 h-4" />,
        InTransit: <Truck className="w-4 h-4" />,
        OutForDelivery: <MapPin className="w-4 h-4" />,
        Delivered: <CheckCircle2 className="w-4 h-4" />,
        DeliveryFailed: <AlertCircle className="w-4 h-4" />,
    };
    return icons[status] || <Circle className="w-4 h-4" />;
};

// Enhanced Timeline Component with animations
const ShipmentTimeline = ({ events, isDark }: { events: ShipmentEvent[]; isDark?: boolean }) => {
    const [expandedEvent, setExpandedEvent] = useState<string | null>(null);

    const getEventColor = (status: string, isFirst: boolean) => {
        if (isFirst) return "bg-blue-500 ring-4 ring-blue-500/20";
        const colors: Record<string, string> = {
            Delivered: "bg-emerald-500",
            PickupCompleted: "bg-purple-500",
            InTransit: "bg-purple-500",
            OutForDelivery: "bg-orange-500",
            DeliveryFailed: "bg-red-500",
        };
        return colors[status] || "bg-gray-400";
    };

    return (
        <div className="space-y-1">
            {events.map((event, index) => {
                const isFirst = index === 0;
                const isLast = index === events.length - 1;
                const isExpanded = expandedEvent === event.id;

                return (
                    <div
                        key={event.id}
                        className={cn(
                            "relative pl-10 pb-6 cursor-pointer transition-all duration-200",
                            isExpanded && (isDark ? "bg-gray-800/50" : "bg-gray-50"),
                            "rounded-lg mx-1 py-3"
                        )}
                        onClick={() => setExpandedEvent(isExpanded ? null : event.id)}
                    >
                        {/* Connector line */}
                        {!isLast && (
                            <div className={cn(
                                "absolute left-[18px] top-10 w-0.5 h-[calc(100%-16px)]",
                                isDark ? "bg-gray-700" : "bg-gray-200"
                            )} />
                        )}

                        {/* Event dot with pulse on first */}
                        <div className={cn(
                            "absolute left-2 top-3 w-5 h-5 rounded-full flex items-center justify-center text-white transition-transform duration-200",
                            getEventColor(event.status, isFirst),
                            isFirst && "animate-pulse"
                        )}>
                            <div className="w-2 h-2 rounded-full bg-white" />
                        </div>

                        {/* Event content */}
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className={cn(
                                    "font-semibold text-sm",
                                    isDark ? "text-white" : "text-gray-900"
                                )}>
                                    {event.status.replace(/([A-Z])/g, " $1").trim()}
                                </span>
                                <Badge variant="outline" className={cn(
                                    "text-xs px-1.5 py-0",
                                    isDark ? "border-gray-600 text-gray-400" : ""
                                )}>
                                    {event.eventType}
                                </Badge>
                                {isFirst && (
                                    <Badge className="bg-blue-500/10 text-blue-500 text-xs px-1.5 py-0">
                                        Latest
                                    </Badge>
                                )}
                            </div>

                            <p className={cn(
                                "text-xs",
                                isDark ? "text-gray-500" : "text-gray-400"
                            )}>
                                {format(new Date(event.eventTime), "MMM dd, yyyy 'at' hh:mm a")}
                                <span className="mx-1">•</span>
                                {formatDistanceToNow(new Date(event.eventTime), { addSuffix: true })}
                            </p>

                            {/* Expanded content */}
                            {(isExpanded || event.description || event.location) && (
                                <div className={cn(
                                    "mt-2 space-y-1 transition-all duration-200",
                                    !isExpanded && "hidden"
                                )}>
                                    {event.description && (
                                        <p className={cn(
                                            "text-sm",
                                            isDark ? "text-gray-300" : "text-gray-600"
                                        )}>
                                            {event.description}
                                        </p>
                                    )}
                                    {event.location && (
                                        <p className="text-sm flex items-center gap-1 text-gray-500">
                                            <MapPin className="w-3 h-3" />
                                            {event.location}
                                            {event.city && `, ${event.city}`}
                                            {event.state && `, ${event.state}`}
                                        </p>
                                    )}
                                    {event.remarks && (
                                        <p className={cn(
                                            "text-sm italic",
                                            isDark ? "text-gray-400" : "text-gray-500"
                                        )}>
                                            "{event.remarks}"
                                        </p>
                                    )}
                                    {event.carrierStatus && (
                                        <Badge variant="secondary" className="text-xs">
                                            Carrier: {event.carrierStatus}
                                        </Badge>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

// Enhanced Address Card
const AddressCard = ({
    title,
    name,
    company,
    address1,
    address2,
    city,
    state,
    pincode,
    phone,
    email,
    isDark,
    type = "origin", // "origin" or "destination"
}: any) => {
    const isOrigin = type === "origin";

    return (
        <Card className={cn(
            "border-0 shadow-sm overflow-hidden",
            isDark ? "bg-[#1e2124]" : "bg-white"
        )}>
            <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                    <div className={cn(
                        "p-2 rounded-lg",
                        isOrigin
                            ? (isDark ? "bg-blue-500/10" : "bg-blue-50")
                            : (isDark ? "bg-emerald-500/10" : "bg-emerald-50")
                    )}>
                        <MapPin className={cn(
                            "w-4 h-4",
                            isOrigin
                                ? (isDark ? "text-blue-400" : "text-blue-600")
                                : (isDark ? "text-emerald-400" : "text-emerald-600")
                        )} />
                    </div>
                    <CardTitle className={cn(
                        "text-sm font-semibold uppercase tracking-wide",
                        isDark ? "text-gray-400" : "text-gray-500"
                    )}>
                        {title}
                    </CardTitle>
                </div>
            </CardHeader>
            <CardContent className="space-y-2">
                <p className={cn(
                    "font-semibold text-lg",
                    isDark ? "text-white" : "text-gray-900"
                )}>
                    {name || "—"}
                </p>
                {company && (
                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                        {company}
                    </p>
                )}
                <div className={cn(
                    "text-sm space-y-0.5 pt-1",
                    isDark ? "text-gray-300" : "text-gray-600"
                )}>
                    <p>{address1}{address2 && `, ${address2}`}</p>
                    <p className="font-medium">
                        {city}{state && `, ${state}`} {pincode && <span className="font-bold">{pincode}</span>}
                    </p>
                </div>
                {(phone || email) && (
                    <div className={cn(
                        "flex flex-wrap gap-3 pt-2 mt-2 border-t",
                        isDark ? "border-gray-700" : "border-gray-100"
                    )}>
                        {phone && (
                            <a
                                href={`tel:${phone}`}
                                className={cn(
                                    "text-sm flex items-center gap-1.5 hover:underline",
                                    isDark ? "text-blue-400" : "text-blue-600"
                                )}
                            >
                                <Phone className="w-3.5 h-3.5" />
                                {phone}
                            </a>
                        )}
                        {email && (
                            <a
                                href={`mailto:${email}`}
                                className={cn(
                                    "text-sm flex items-center gap-1.5 hover:underline",
                                    isDark ? "text-blue-400" : "text-blue-600"
                                )}
                            >
                                <Mail className="w-3.5 h-3.5" />
                                {email}
                            </a>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

export default function ShipmentDetailPage() {
    const params = useParams();
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const [loading, setLoading] = useState(true);
    const [shipment, setShipment] = useState<Shipment | null>(null);
    const [statusDialogOpen, setStatusDialogOpen] = useState(false);
    const [newStatus, setNewStatus] = useState("");
    const [statusDescription, setStatusDescription] = useState("");
    const [updating, setUpdating] = useState(false);

    // Driver assignment state
    const [driverDialogOpen, setDriverDialogOpen] = useState(false);
    const [availableDrivers, setAvailableDrivers] = useState<any[]>([]);
    const [selectedDriverId, setSelectedDriverId] = useState("");
    const [assigningDriver, setAssigningDriver] = useState(false);
    const [loadingDrivers, setLoadingDrivers] = useState(false);

    // Socket Hook for real-time updates
    const {
        isConnected,
        connect,
        subscribeToShipment,
        unsubscribeFromShipment,
        on
    } = useLogisticsSocket();

    const shipmentId = params?.id as string;

    const fetchShipment = useCallback(async () => {
        try {
            setLoading(true);
            const response = await logisticsApi.getShipment(params.id as string);
            if (response.data.success) {
                setShipment(response.data.data);
            }
        } catch (error) {
            console.error("Failed to fetch shipment:", error);
            toast.error("Failed to load shipment details");
        } finally {
            setLoading(false);
        }
    }, [params.id]);

    useEffect(() => {
        fetchShipment();
    }, [fetchShipment]);

    // Initialize socket connection
    useEffect(() => {
        if (shipmentId) {
            connect();
            subscribeToShipment(shipmentId);
        }
        return () => {
            if (shipmentId) unsubscribeFromShipment(shipmentId);
        };
    }, [shipmentId, connect, subscribeToShipment, unsubscribeFromShipment]);

    // Listen for socket updates
    useEffect(() => {
        const cleanupLocation = on('shipmentLocation', (data: any) => {
            setShipment(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    currentLat: data.latitude,
                    currentLng: data.longitude,
                    currentHeading: data.heading,
                    currentSpeed: data.speed,
                    lastLocationAt: data.timestamp,
                    distanceRemaining: data.distanceRemaining || prev.distanceRemaining,
                    status: data.status || prev.status,
                };
            });
        });

        const cleanupStatus = on('statusUpdate', (data: any) => {
            if (data.shipmentId === shipmentId) {
                setShipment(prev => {
                    if (!prev) return null;
                    return {
                        ...prev,
                        status: data.status,
                    };
                });
                // Refresh full data to get new timeline event
                fetchShipment();
            }
        });

        return () => {
            cleanupLocation();
            cleanupStatus();
        };
    }, [on, shipmentId, fetchShipment]);

    const handleUpdateStatus = async () => {
        if (!newStatus) return;
        try {
            setUpdating(true);
            const response = await logisticsApi.updateStatus(params.id as string, {
                status: newStatus,
                description: statusDescription,
            });
            if (response.data.success) {
                toast.success("Status updated successfully");
                setStatusDialogOpen(false);
                setNewStatus("");
                setStatusDescription("");
                fetchShipment();
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to update status");
        } finally {
            setUpdating(false);
        }
    };

    const handleGenerateLabel = async () => {
        try {
            const response = await logisticsApi.generateLabel(params.id as string);
            if (response.data.success) {
                toast.success("Label generated successfully");
                // Label data available in response.data.data if needed for download
            }
        } catch (error) {
            toast.error("Failed to generate label");
        }
    };

    // Driver assignment functions
    const fetchAvailableDrivers = async () => {
        try {
            setLoadingDrivers(true);
            const response = await logisticsApi.getAvailableDrivers();
            if (response.data.success) {
                setAvailableDrivers(response.data.data);
            }
        } catch (error) {
            toast.error("Failed to load available drivers");
        } finally {
            setLoadingDrivers(false);
        }
    };

    const handleOpenDriverDialog = () => {
        fetchAvailableDrivers();
        setDriverDialogOpen(true);
    };

    const handleAssignDriver = async () => {
        if (!selectedDriverId) return;
        try {
            setAssigningDriver(true);
            const response = await logisticsApi.assignDriver(shipmentId, selectedDriverId);
            if (response.data.success) {
                toast.success("Driver assigned successfully");
                setDriverDialogOpen(false);
                setSelectedDriverId("");
                fetchShipment();
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to assign driver");
        } finally {
            setAssigningDriver(false);
        }
    };

    const handleUnassignDriver = async () => {
        if (!confirm("Are you sure you want to unassign this driver?")) return;
        try {
            setAssigningDriver(true);
            const response = await logisticsApi.unassignDriver(shipmentId);
            if (response.data.success) {
                toast.success("Driver unassigned");
                fetchShipment();
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to unassign driver");
        } finally {
            setAssigningDriver(false);
        }
    };

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        toast.success(`${label} copied to clipboard`);
    };

    if (loading) {
        return (
            <div className="container mx-auto py-6 px-4 space-y-6">
                <Skeleton className="h-8 w-64" />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                        <Skeleton className="h-48" />
                        <Skeleton className="h-64" />
                    </div>
                    <div className="space-y-6">
                        <Skeleton className="h-48" />
                        <Skeleton className="h-64" />
                    </div>
                </div>
            </div>
        );
    }

    if (!shipment) {
        return (
            <div className="container mx-auto py-6 px-4">
                <div className="text-center py-12">
                    <Package className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">Shipment not found</h3>
                    <Link href="/logistics">
                        <Button variant="outline">
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            Back to Shipments
                        </Button>
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen overflow-y-auto">
            {/* Main Header - Sticky */}
            <header className={cn(
                "h-16 px-6 flex items-center justify-between border-b transition-colors z-20 sticky top-0",
                isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <div className="flex items-center gap-4">
                    <Link href="/logistics">
                        <Button variant="ghost" size="icon" className={cn("rounded-full", isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-100')}>
                            <ArrowLeft className={cn("w-5 h-5", isDark ? "text-gray-400" : "text-gray-600")} />
                        </Button>
                    </Link>
                    <div className={cn("p-2 rounded-lg", isDark ? "bg-purple-500/10" : "bg-purple-50")}>
                        <Package className={cn("w-5 h-5", isDark ? "text-purple-400" : "text-purple-600")} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className={cn("text-lg font-bold", isDark ? 'text-white' : 'text-gray-900')}>{shipment.shipmentNumber}</h1>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-auto p-1"
                                onClick={() => copyToClipboard(shipment.shipmentNumber, "Shipment number")}
                            >
                                <Copy className={cn("w-3.5 h-3.5", isDark ? "text-gray-500" : "text-gray-400")} />
                            </Button>
                        </div>
                        {shipment.trackingNumber && (
                            <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                AWB: {shipment.trackingNumber}
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <Badge className={getStatusColor(shipment.status)}>
                        {shipment.status.replace(/([A-Z])/g, " $1").trim()}
                    </Badge>

                    <div className={cn("h-6 w-px mx-1", isDark ? 'bg-[#2d3136]' : 'bg-gray-200')} />

                    <Button variant="outline" size="sm" onClick={handleGenerateLabel} className={isDark ? 'border-[#3d4148]' : ''}>
                        <FileText className="w-4 h-4 mr-2" />
                        Label
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setStatusDialogOpen(true)} className={isDark ? 'border-[#3d4148]' : ''}>
                        <Truck className="w-4 h-4 mr-2" />
                        Update Status
                    </Button>
                    <Button variant="outline" size="sm" className={isDark ? 'border-[#3d4148]' : ''}>
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                    </Button>
                </div>
            </header>

            <div className="container mx-auto py-6 px-4 space-y-6 pb-20">

                {/* Quick Actions Bar */}
                <Card className={cn("p-3", isDark && "bg-[#232629] border-[#2d3136]")}>
                    <div className="flex flex-wrap gap-2">
                        <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => toast.info("Schedule pickup coming soon")}>
                            <Send className="w-4 h-4 mr-1.5" />Schedule Pickup
                        </Button>
                        <Button size="sm" variant="outline" className={isDark ? 'border-[#3d4148]' : ''} onClick={handleGenerateLabel}>
                            <FileText className="w-4 h-4 mr-1.5" />Print Label
                        </Button>
                        <Button size="sm" variant="outline" className={isDark ? 'border-[#3d4148]' : ''} onClick={() => setStatusDialogOpen(true)}>
                            <Truck className="w-4 h-4 mr-1.5" />Update Status
                        </Button>
                        {/* Driver Assignment Button */}
                        {shipment.driver ? (
                            <Button size="sm" variant="outline" className="bg-purple-50 text-purple-700 border-purple-300 hover:bg-purple-100" onClick={handleOpenDriverDialog}>
                                <User className="w-4 h-4 mr-1.5" />{shipment.driver.name}
                            </Button>
                        ) : (
                            <Button size="sm" variant="outline" className="bg-blue-50 text-blue-700 border-blue-300 hover:bg-blue-100" onClick={handleOpenDriverDialog}>
                                <UserPlus className="w-4 h-4 mr-1.5" />Assign Driver
                            </Button>
                        )}
                        {shipment.status !== 'Delivered' && shipment.status !== 'RtoDelivered' && (
                            <Button size="sm" variant="outline" className="text-orange-600 border-orange-300 hover:bg-orange-50" onClick={() => toast.info("RTO initiation coming soon")}>
                                <AlertCircle className="w-4 h-4 mr-1.5" />Initiate RTO
                            </Button>
                        )}
                        <div className="flex-1" />
                        <Button size="sm" variant="outline" className={isDark ? 'border-[#3d4148]' : ''} onClick={() => window.open(`/logistics/tracking?id=${shipment.id}`, '_blank')}>
                            <MapPin className="w-4 h-4 mr-1.5" />Live Track
                        </Button>
                    </div>
                </Card>

                {/* Assigned Driver Card */}
                {shipment.driver && (
                    <Card className={cn("p-4", isDark && "bg-[#232629] border-[#2d3136]")}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center">
                                    <User className="w-6 h-6 text-purple-600" />
                                </div>
                                <div>
                                    <p className={cn("font-semibold text-lg", isDark && "text-white")}>{shipment.driver.name}</p>
                                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                        <span className="flex items-center gap-1">
                                            <Phone className="w-3 h-3" />{shipment.driver.phone}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Truck className="w-3 h-3" />{shipment.driver.vehicleType}
                                            {shipment.driver.vehicleNumber && ` • ${shipment.driver.vehicleNumber}`}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Badge className={cn(
                                    "gap-1",
                                    shipment.driver.status === "OnDelivery"
                                        ? "bg-blue-100 text-blue-800"
                                        : "bg-green-100 text-green-800"
                                )}>
                                    {shipment.driver.status}
                                </Badge>
                                <Button size="sm" variant="ghost" onClick={handleUnassignDriver} disabled={assigningDriver}>
                                    <UserMinus className="w-4 h-4 text-red-500" />
                                </Button>
                            </div>
                        </div>
                    </Card>
                )}

                {/* Live Tracking Map */}
                {(shipment.currentLat || (shipment.status === 'InTransit' || shipment.status === 'OutForDelivery' || shipment.status === 'Delivered')) && (
                    <PortalLiveMap
                        shipmentId={shipment.id}
                        currentLocation={shipment.currentLat && shipment.currentLng ? {
                            latitude: shipment.currentLat,
                            longitude: shipment.currentLng,
                            heading: shipment.currentHeading,
                            speed: shipment.currentSpeed,
                            lastLocationAt: shipment.lastLocationAt,
                            distanceRemaining: shipment.distanceRemaining,
                            estimatedDelivery: shipment.estimatedDelivery
                        } : undefined}
                        destinationLat={shipment.destLat}
                        destinationLng={shipment.destLng}
                        destinationLabel={shipment.destCity || "Destination"}
                        originLat={shipment.originLat}
                        originLng={shipment.originLng}
                        originLabel={shipment.originCity || "Origin"}
                        status={shipment.status}
                        isDark={isDark}
                    />
                )}


                {/* Main Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column - Main Content */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Overview Card */}
                        <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                            <CardHeader>
                                <CardTitle className={cn(isDark && "text-white")}>Shipment Overview</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div>
                                        <p className="text-sm text-muted-foreground">Type</p>
                                        <p className="font-medium">{shipment.type}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Priority</p>
                                        <p className="font-medium">{shipment.priority}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Mode</p>
                                        <p className="font-medium">{shipment.mode}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Payment</p>
                                        <p className="font-medium">{shipment.paymentMode}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Carrier</p>
                                        <p className="font-medium">
                                            {shipment.carrier?.name || "Not assigned"}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Weight</p>
                                        <p className="font-medium">
                                            {shipment.chargeableWeight || shipment.declaredWeight || "—"}{" "}
                                            kg
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Packages</p>
                                        <p className="font-medium">{shipment.totalBoxes}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Shipping Cost</p>
                                        <p className="font-medium">
                                            ₹{shipment.totalShippingCost.toFixed(2)}
                                        </p>
                                    </div>
                                </div>

                                {shipment.codAmount > 0 && (
                                    <>
                                        <Separator className="my-4" />
                                        <div className="flex items-center gap-4 p-3 bg-orange-50 rounded-lg">
                                            <DollarSign className="w-5 h-5 text-orange-600" />
                                            <div>
                                                <p className="font-medium text-orange-800">
                                                    Cash on Delivery
                                                </p>
                                                <p className="text-sm text-orange-600">
                                                    ₹{shipment.codAmount.toFixed(2)} to collect
                                                </p>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </CardContent>
                        </Card>

                        {/* Addresses */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <AddressCard
                                title="Origin"
                                name={shipment.originName}
                                company={shipment.originCompany}
                                address1={shipment.originAddressLine1}
                                address2={shipment.originAddressLine2}
                                city={shipment.originCity}
                                state={shipment.originState}
                                pincode={shipment.originPincode}
                                phone={shipment.originPhone}
                                email={shipment.originEmail}
                                isDark={isDark}
                                type="origin"
                            />
                            <AddressCard
                                title="Destination"
                                name={shipment.destName}
                                company={shipment.destCompany}
                                address1={shipment.destAddressLine1}
                                address2={shipment.destAddressLine2}
                                city={shipment.destCity}
                                state={shipment.destState}
                                pincode={shipment.destPincode}
                                phone={shipment.destPhone}
                                email={shipment.destEmail}
                                isDark={isDark}
                                type="destination"
                            />
                        </div>

                        {/* Items */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Items ({shipment.items.length})</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {shipment.items.length === 0 ? (
                                    <p className="text-muted-foreground text-center py-4">
                                        No items in this shipment
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {shipment.items.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                                            >
                                                <div>
                                                    <p className="font-medium">{item.title}</p>
                                                    {item.sku && (
                                                        <p className="text-xs text-muted-foreground">
                                                            SKU: {item.sku}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-medium">Qty: {item.quantity}</p>
                                                    {item.weight && (
                                                        <p className="text-xs text-muted-foreground">
                                                            {item.weight} kg
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right Column - Timeline & Details */}
                    <div className="space-y-6">
                        {/* Timeline */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle>Tracking Timeline</CardTitle>
                                    <Button variant="ghost" size="sm" onClick={fetchShipment}>
                                        <RefreshCw className="w-4 h-4" />
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {shipment.events.length === 0 ? (
                                    <p className="text-muted-foreground text-center py-4">
                                        No tracking events yet
                                    </p>
                                ) : (
                                    <ShipmentTimeline events={shipment.events} isDark={isDark} />
                                )}
                            </CardContent>
                        </Card>

                        {/* Dates */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-sm">Important Dates</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-sm text-muted-foreground">Created</span>
                                    <span className="text-sm">
                                        {format(new Date(shipment.createdAt), "MMM dd, yyyy")}
                                    </span>
                                </div>
                                {shipment.scheduledPickup && (
                                    <div className="flex justify-between">
                                        <span className="text-sm text-muted-foreground">
                                            Scheduled Pickup
                                        </span>
                                        <span className="text-sm">
                                            {format(new Date(shipment.scheduledPickup), "MMM dd, yyyy")}
                                        </span>
                                    </div>
                                )}
                                {shipment.actualPickup && (
                                    <div className="flex justify-between">
                                        <span className="text-sm text-muted-foreground">
                                            Picked Up
                                        </span>
                                        <span className="text-sm">
                                            {format(new Date(shipment.actualPickup), "MMM dd, yyyy")}
                                        </span>
                                    </div>
                                )}
                                {shipment.estimatedDelivery && (
                                    <div className="flex justify-between">
                                        <span className="text-sm text-muted-foreground">ETA</span>
                                        <span className="text-sm">
                                            {format(new Date(shipment.estimatedDelivery), "MMM dd, yyyy")}
                                        </span>
                                    </div>
                                )}
                                {shipment.actualDelivery && (
                                    <div className="flex justify-between">
                                        <span className="text-sm text-muted-foreground">
                                            Delivered
                                        </span>
                                        <span className="text-sm text-green-600 font-medium">
                                            {format(new Date(shipment.actualDelivery), "MMM dd, yyyy")}
                                        </span>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Notes */}
                        {(shipment.notes || shipment.specialInstructions) && (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-sm">Notes</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    {shipment.notes && (
                                        <p className="text-sm">{shipment.notes}</p>
                                    )}
                                    {shipment.specialInstructions && (
                                        <div className="p-2 bg-yellow-50 rounded text-sm text-yellow-800">
                                            <strong>Special:</strong> {shipment.specialInstructions}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {/* Cost Breakdown */}
                        <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                            <CardHeader>
                                <CardTitle className={cn("text-sm", isDark && "text-white")}>Cost Breakdown</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex justify-between">
                                    <span className={cn("text-sm", isDark ? "text-gray-400" : "text-muted-foreground")}>Shipping Charges</span>
                                    <span className={cn("text-sm font-medium", isDark && "text-white")}>₹{shipment.totalShippingCost.toFixed(2)}</span>
                                </div>
                                {shipment.codAmount > 0 && (
                                    <div className="flex justify-between">
                                        <span className={cn("text-sm", isDark ? "text-gray-400" : "text-muted-foreground")}>COD Amount</span>
                                        <span className="text-sm font-medium text-orange-500">₹{shipment.codAmount.toFixed(2)}</span>
                                    </div>
                                )}
                                <Separator className={isDark ? "bg-[#3d4148]" : ""} />
                                <div className="flex justify-between">
                                    <span className={cn("text-sm font-medium", isDark && "text-white")}>Total</span>
                                    <span className={cn("text-lg font-bold", isDark ? "text-white" : "text-gray-900")}>₹{shipment.totalShippingCost.toFixed(2)}</span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Linked Entities */}
                        <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                            <CardHeader>
                                <CardTitle className={cn("text-sm", isDark && "text-white")}>Linked Documents</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2">
                                {shipment.salesOrder && (
                                    <Link
                                        href={`/sales-orders/${shipment.salesOrder.id}`}
                                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted transition-colors"
                                    >
                                        <span className="text-sm">
                                            Sales Order: {shipment.salesOrder.orderNumber}
                                        </span>
                                        <ExternalLink className="w-4 h-4 text-muted-foreground" />
                                    </Link>
                                )}
                                {shipment.purchaseOrder && (
                                    <Link
                                        href={`/purchase-orders/${shipment.purchaseOrder.id}`}
                                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted transition-colors"
                                    >
                                        <span className="text-sm">
                                            PO: {shipment.purchaseOrder.poNumber}
                                        </span>
                                        <ExternalLink className="w-4 h-4 text-muted-foreground" />
                                    </Link>
                                )}
                                {shipment.invoice && (
                                    <Link
                                        href={`/invoices/${shipment.invoice.id}`}
                                        className="flex items-center justify-between p-2 rounded-lg hover:bg-muted transition-colors"
                                    >
                                        <span className="text-sm">
                                            Invoice: {shipment.invoice.invoiceNumber}
                                        </span>
                                        <ExternalLink className="w-4 h-4 text-muted-foreground" />
                                    </Link>
                                )}
                                {!shipment.salesOrder &&
                                    !shipment.purchaseOrder &&
                                    !shipment.invoice && (
                                        <p className="text-sm text-muted-foreground">
                                            No linked documents
                                        </p>
                                    )}
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* Update Status Dialog */}
                <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Update Shipment Status</DialogTitle>
                            <DialogDescription>
                                Change the status of shipment {shipment.shipmentNumber}
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div>
                                <Label>New Status</Label>
                                <Select value={newStatus} onValueChange={setNewStatus}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Pending">Pending</SelectItem>
                                        <SelectItem value="AwaitingPickup">Awaiting Pickup</SelectItem>
                                        <SelectItem value="PickedUp">Picked Up</SelectItem>
                                        <SelectItem value="InTransit">In Transit</SelectItem>
                                        <SelectItem value="OutForDelivery">Out for Delivery</SelectItem>
                                        <SelectItem value="Delivered">Delivered</SelectItem>
                                        <SelectItem value="Failed">Failed</SelectItem>
                                        <SelectItem value="RtoInitiated">RTO Initiated</SelectItem>
                                        <SelectItem value="Cancelled">Cancelled</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label>Description (optional)</Label>
                                <Textarea
                                    placeholder="Add a note for this status change..."
                                    value={statusDescription}
                                    onChange={(e) => setStatusDescription(e.target.value)}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button
                                variant="outline"
                                onClick={() => setStatusDialogOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button onClick={handleUpdateStatus} disabled={!newStatus || updating}>
                                {updating ? "Updating..." : "Update Status"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Driver Assignment Dialog */}
                <Dialog open={driverDialogOpen} onOpenChange={setDriverDialogOpen}>
                    <DialogContent className="max-w-md">
                        <DialogHeader>
                            <DialogTitle>Assign Driver</DialogTitle>
                            <DialogDescription>
                                {shipment.driver
                                    ? `Currently assigned: ${shipment.driver.name}. Select a new driver to reassign.`
                                    : 'Select an available driver for this shipment.'}
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            {loadingDrivers ? (
                                <div className="flex items-center justify-center py-8">
                                    <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                                </div>
                            ) : availableDrivers.length === 0 ? (
                                <div className="text-center py-8">
                                    <User className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                                    <p className="text-muted-foreground">No available drivers</p>
                                    <p className="text-sm text-muted-foreground">All drivers are currently busy or offline</p>
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-[300px] overflow-y-auto">
                                    {availableDrivers.map((driver) => (
                                        <div
                                            key={driver.id}
                                            onClick={() => setSelectedDriverId(driver.id)}
                                            className={cn(
                                                "p-3 rounded-lg border cursor-pointer transition-colors",
                                                selectedDriverId === driver.id
                                                    ? "border-blue-500 bg-blue-50"
                                                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center text-sm font-medium text-purple-700">
                                                    {driver.name.charAt(0)}
                                                </div>
                                                <div className="flex-1">
                                                    <p className="font-medium">{driver.name}</p>
                                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                        <span>{driver.vehicleType}</span>
                                                        {driver.vehicleNumber && (
                                                            <>
                                                                <span>•</span>
                                                                <span>{driver.vehicleNumber}</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                                {driver.rating && (
                                                    <Badge variant="secondary">★ {driver.rating.toFixed(1)}</Badge>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setDriverDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button
                                onClick={handleAssignDriver}
                                disabled={!selectedDriverId || assigningDriver}
                                className="bg-blue-600 hover:bg-blue-700"
                            >
                                {assigningDriver ? "Assigning..." : "Assign Driver"}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
