"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
    ArrowLeft,
    Package,
    Truck,
    MapPin,
    Plus,
    X,
    Search,
    FileText,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { logisticsApi, salesOrderApi, purchaseOrderApi, customerApi, invoiceApi } from "@/lib/api-client";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { CompanySwitcher } from "@/components/company-switcher";
import { useTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

interface Carrier {
    id: string;
    name: string;
    code: string;
    isDefault: boolean;
}

export default function NewShipmentPage() {
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const [loading, setLoading] = useState(false);
    const [carriers, setCarriers] = useState<Carrier[]>([]);

    // Form state
    const [type, setType] = useState("Outbound");
    const [priority, setPriority] = useState("Standard");
    const [mode, setMode] = useState("Surface");
    const [paymentMode, setPaymentMode] = useState("Prepaid");
    const [carrierId, setCarrierId] = useState("");
    const [linkedSalesOrderId, setLinkedSalesOrderId] = useState<string | null>(null);
    const [linkedCustomerId, setLinkedCustomerId] = useState<string | null>(null);
    const searchParams = useSearchParams();

    // Origin
    const [originName, setOriginName] = useState("");
    const [originCompany, setOriginCompany] = useState("");
    const [originPhone, setOriginPhone] = useState("");
    const [originEmail, setOriginEmail] = useState("");
    const [originAddressLine1, setOriginAddressLine1] = useState("");
    const [originAddressLine2, setOriginAddressLine2] = useState("");
    const [originCity, setOriginCity] = useState("");
    const [originState, setOriginState] = useState("");
    const [originPincode, setOriginPincode] = useState("");

    // Destination
    const [destName, setDestName] = useState("");
    const [destCompany, setDestCompany] = useState("");
    const [destPhone, setDestPhone] = useState("");
    const [destEmail, setDestEmail] = useState("");
    const [destAddressLine1, setDestAddressLine1] = useState("");
    const [destAddressLine2, setDestAddressLine2] = useState("");
    const [destCity, setDestCity] = useState("");
    const [destState, setDestState] = useState("");
    const [destPincode, setDestPincode] = useState("");

    // Package details
    const [declaredWeight, setDeclaredWeight] = useState("");
    const [totalBoxes, setTotalBoxes] = useState("1");

    // COD
    const [isCOD, setIsCOD] = useState(false);
    const [codAmount, setCodAmount] = useState("");

    // Items
    const [items, setItems] = useState<any[]>([
        { title: "", description: "", quantity: 1, weight: "" },
    ]);

    // Notes
    const [notes, setNotes] = useState("");
    const [specialInstructions, setSpecialInstructions] = useState("");

    // Scheduling
    const [scheduledPickup, setScheduledPickup] = useState("");
    const [estimatedDelivery, setEstimatedDelivery] = useState("");

    const [invoiceLoading, setInvoiceLoading] = useState(false);
    const [invoices, setInvoices] = useState<any[]>([]);
    const [linkedInvoiceId, setLinkedInvoiceId] = useState<string | null>(null);
    const [isInvoicePaid, setIsInvoicePaid] = useState(false);
    const [salesOrders, setSalesOrders] = useState<any[]>([]);
    const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
    const [fetchingOrders, setFetchingOrders] = useState(false);

    useEffect(() => {
        fetchCarriers();
        fetchInvoices();
        fetchOrders();
    }, []);

    const fetchOrders = async () => {
        setFetchingOrders(true);
        try {
            const [soRes, poRes] = await Promise.all([
                salesOrderApi.getAll(),
                purchaseOrderApi.getAll()
            ]);
            setSalesOrders(soRes.data?.salesOrders || soRes.data?.data || []);
            setPurchaseOrders(poRes.data?.purchaseOrders || poRes.data?.data || []);
        } catch (error) {
            console.error("Failed to fetch orders:", error);
        } finally {
            setFetchingOrders(false);
        }
    };

    const fetchInvoices = async () => {
        try {
            setInvoiceLoading(true);
            // Filter out 'draft' status. Only fetch valid statuses.
            const response = await invoiceApi.getAll({ status: 'Paid,Unpaid,PartiallyPaid,sent' });
            if (response.data.success) {
                // Controller returns { success: true, invoices: [...], ... }
                setInvoices(response.data.invoices || []);
            }
        } catch (error) {
            console.error("Failed to fetch invoices:", error);
            toast.error("Failed to load invoices");
        } finally {
            setInvoiceLoading(false);
        }
    };

    const fetchCarriers = async () => {
        try {
            const response = await logisticsApi.getCarriers({ isActive: true });
            if (response.data.success) {
                setCarriers(response.data.data);
                // Set default carrier
                const defaultCarrier = response.data.data.find((c: Carrier) => c.isDefault);
                if (defaultCarrier) {
                    setCarrierId(defaultCarrier.id);
                }
            }
        } catch (error) {
            console.error("Failed to fetch carriers:", error);
        }
    };

    // Prefill from sales order if provided in URL
    useEffect(() => {
        const salesOrderId = searchParams.get('salesOrderId');
        if (salesOrderId) {
            prefillFromSalesOrder(salesOrderId);
        }
    }, [searchParams]);

    const prefillFromSalesOrder = async (orderId: string) => {
        try {
            const res = await salesOrderApi.getById(orderId);
            const order = res.data.data || res.data.salesOrder;
            if (order) {
                setLinkedSalesOrderId(orderId);
                setLinkedInvoiceId(null); // Clear invoice if SO selected
                setLinkedCustomerId(order.customerId);

                // Set destination from customer
                if (order.customer) {
                    setDestName(order.customer.name || '');
                    setDestEmail(order.customer.email || '');
                    setDestPhone(order.customer.phone || '');
                    setDestAddressLine1(order.customer.addressLine1 || '');
                    setDestAddressLine2(order.customer.addressLine2 || '');
                    setDestCity(order.customer.city || '');
                    setDestState(order.customer.state || '');
                    setDestPincode(order.customer.zipcode || '');
                }

                // Set items from order items
                if (order.items && order.items.length > 0) {
                    setItems(order.items.map((item: any) => ({
                        title: item.item?.title || item.description || 'Item',
                        description: item.description || '',
                        quantity: item.quantity || 1,
                        weight: '',
                        itemId: item.itemId,
                    })));
                }

                toast.success('Prefilled from sales order');
            }
        } catch (error) {
            console.error('Failed to load sales order:', error);
            toast.error('Failed to load sales order data');
        }
    };

    const prefillFromPurchaseOrder = async (orderId: string) => {
        try {
            const res = await purchaseOrderApi.getById(orderId);
            const order = res.data.data || res.data.purchaseOrder;
            if (order) {
                setLinkedSalesOrderId(null);
                setLinkedInvoiceId(null);
                setLinkedCustomerId(order.vendorId); // Vendor is treated as customer for inbound shipment logic

                if (order.vendor) {
                    setDestName(order.vendor.name || '');
                    setDestEmail(order.vendor.email || '');
                    setDestPhone(order.vendor.phone || '');
                    setDestAddressLine1(order.vendor.addressLine1 || '');
                    setDestAddressLine2(order.vendor.addressLine2 || '');
                    setDestCity(order.vendor.city || '');
                    setDestState(order.vendor.state || '');
                    setDestPincode(order.vendor.zipcode || '');
                }

                if (order.items && order.items.length > 0) {
                    setItems(order.items.map((item: any) => ({
                        title: item.product?.name || item.title || 'Item',
                        description: item.description || '',
                        quantity: item.quantity || 1,
                        weight: '',
                        itemId: item.itemId,
                    })));
                }
                toast.success('Prefilled from purchase order');
            }
        } catch (error) {
            console.error('Failed to load purchase order:', error);
            toast.error('Failed to load purchase order data');
        }
    };

    const prefillFromInvoice = async (invoiceId: string) => {
        try {
            const res = await invoiceApi.getById(invoiceId);
            const invoice = res.data.data || res.data.invoice;
            if (invoice) {
                setLinkedInvoiceId(invoiceId);
                setLinkedSalesOrderId(null); // Clear SO if invoice selected
                setLinkedCustomerId(invoice.customerId);

                // Check if invoice is already paid
                const isPaid = invoice.status === 'Paid';
                if (isPaid) {
                    setIsCOD(false);
                }
                // Store paid status to control UI
                setIsInvoicePaid(isPaid);

                if (invoice.customer) {
                    setDestName(invoice.customer.name || '');
                    setDestEmail(invoice.customer.email || '');
                    setDestPhone(invoice.customer.phone || '');
                    setDestAddressLine1(invoice.customer.addressLine1 || '');
                    setDestAddressLine2(invoice.customer.addressLine2 || '');
                    setDestCity(invoice.customer.city || '');
                    setDestState(invoice.customer.state || '');
                    setDestPincode(invoice.customer.zipcode || '');
                }

                // Set items from invoice items
                // Set items from invoice items
                if (invoice.items && invoice.items.length > 0) {
                    setItems(invoice.items.map((invItem: any) => {
                        const product = invItem.item || {};
                        return {
                            title: invItem.title || invItem.description || product.title || 'Item',
                            description: invItem.description || product.description || '',
                            quantity: invItem.quantity || 1,

                            // Prefill weight from product catalog if available
                            weight: product.weight || '',

                            // Prefill dimensions
                            length: product.length || '',
                            width: product.width || '',
                            height: product.height || '',

                            // Prefill other details
                            sku: product.sku || '',
                            hsnCode: product.hsnCode || '',

                            // Financials
                            unitPrice: invItem.rate || 0,
                            totalValue: invItem.total || 0,

                            invoiceItemId: invItem.id,
                            itemId: product.id
                        };
                    }));

                    // Auto-calculate total weight if possible
                    setTimeout(() => {
                        // logic could go here to update total weight state if needed
                    }, 100);
                }

                toast.success('Prefilled from invoice');
            }
        } catch (error) {
            console.error('Failed to load invoice:', error);
            toast.error('Failed to load invoice data');
        }
    };

    const addItem = () => {
        setItems([...items, { title: "", description: "", quantity: 1, weight: "" }]);
    };

    const removeItem = (index: number) => {
        if (items.length > 1) {
            setItems(items.filter((_, i) => i !== index));
        }
    };

    const updateItem = (index: number, field: string, value: any) => {
        const updated = [...items];
        updated[index] = { ...updated[index], [field]: value };
        setItems(updated);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validation
        if (!destName || !destAddressLine1 || !destCity || !destPincode) {
            toast.error("Please fill in destination address details");
            return;
        }

        if (items.filter((i) => i.title).length === 0) {
            toast.error("Please add at least one item");
            return;
        }

        try {
            setLoading(true);

            const payload = {
                type,
                priority,
                mode,
                paymentMode: isCOD ? "COD" : paymentMode,
                carrierId: carrierId || undefined,
                // Origin
                originName,
                originCompany,
                originPhone,
                originEmail,
                originAddressLine1,
                originAddressLine2,
                originCity,
                originState,
                originPincode,
                // Destination
                destName,
                destCompany,
                destPhone,
                destEmail,
                destAddressLine1,
                destAddressLine2,
                destCity,
                destState,
                destPincode,
                // Package
                declaredWeight: declaredWeight ? parseFloat(declaredWeight) : undefined,
                totalBoxes: parseInt(totalBoxes) || 1,
                // COD
                codAmount: isCOD && codAmount ? parseFloat(codAmount) : 0,
                // Linked documents
                salesOrderId: linkedSalesOrderId || undefined,
                invoiceId: linkedInvoiceId || undefined,
                customerId: linkedCustomerId || undefined,

                // Items
                items: items
                    .filter((i) => i.title)
                    .map((i) => ({
                        title: i.title,
                        description: i.description,
                        quantity: parseFloat(i.quantity) || 1,
                        weight: i.weight ? parseFloat(i.weight) : undefined,
                    })),
                // Notes
                notes,
                specialInstructions,
                // Scheduling
                scheduledPickup: scheduledPickup || undefined,
                estimatedDelivery: estimatedDelivery || undefined,
            };

            const response = await logisticsApi.createShipment(payload);
            if (response.data.success) {
                toast.success("Shipment created successfully");
                router.push(`/logistics/${response.data.data.id}`);
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to create shipment");
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            {/* Enhanced Header */}
            <header className={cn(
                "h-16 px-6 flex items-center justify-between border-b sticky top-0 z-10",
                isDark ? "bg-[#1a1d21] border-[#2d3136]" : "bg-white border-gray-200"
            )}>
                <div className="flex items-center gap-4">
                    <Link href="/logistics">
                        <Button variant="ghost" size="sm" type="button" className={cn(
                            "rounded-full w-9 h-9 p-0",
                            isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-100"
                        )}>
                            <ArrowLeft className="w-4 h-4" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className={cn("text-lg font-bold", isDark ? "text-white" : "text-gray-900")}>
                            Create New Shipment
                        </h1>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className={cn(
                                "text-xs px-2 py-0.5 rounded-full font-medium",
                                type === "Outbound" && "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400",
                                type === "Inbound" && "bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400",
                                type === "Return" && "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400",
                                type === "Transfer" && "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400"
                            )}>
                                {type}
                            </span>
                            <span className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                {linkedInvoiceId ? "From Invoice" : "Manual Entry"}
                            </span>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <ThemeToggle />
                    <CompanySwitcher />
                    <div className={cn("h-8 w-px", isDark ? "bg-gray-700" : "bg-gray-200")} />
                    <Link href="/logistics">
                        <Button variant="outline" type="button" size="sm" className={cn(
                            isDark ? "border-gray-700 hover:bg-gray-800" : ""
                        )}>
                            Cancel
                        </Button>
                    </Link>
                    <Button
                        type="submit"
                        form="shipment-form"
                        disabled={loading}
                        size="sm"
                        className="bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-600/25"
                    >
                        {loading ? (
                            <>
                                <Package className="w-4 h-4 mr-2 animate-pulse" />
                                Creating...
                            </>
                        ) : (
                            <>
                                <Package className="w-4 h-4 mr-2" />
                                Create Shipment
                            </>
                        )}
                    </Button>
                </div>
            </header>

            {/* Form Progress Indicator */}
            <div className={cn(
                "px-6 py-3 border-b",
                isDark ? "bg-[#1e2124] border-[#2d3136]" : "bg-gray-50 border-gray-200"
            )}>
                <div className="max-w-6xl mx-auto">
                    <div className="flex items-center gap-8">
                        <div className="flex items-center gap-2">
                            <div className={cn(
                                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                                linkedInvoiceId ? "bg-emerald-500 text-white" : "bg-blue-500 text-white"
                            )}>
                                {linkedInvoiceId ? "✓" : "1"}
                            </div>
                            <span className={cn("text-sm font-medium", isDark ? "text-white" : "text-gray-900")}>
                                Source
                            </span>
                        </div>
                        <div className={cn("flex-1 h-0.5", isDark ? "bg-gray-700" : "bg-gray-200")} />
                        <div className="flex items-center gap-2">
                            <div className={cn(
                                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                                destName ? "bg-emerald-500 text-white" : "bg-gray-300 dark:bg-gray-600 text-gray-600 dark:text-gray-300"
                            )}>
                                {destName ? "✓" : "2"}
                            </div>
                            <span className={cn("text-sm", destName ? (isDark ? "text-white" : "text-gray-900") : "text-gray-400")}>
                                Addresses
                            </span>
                        </div>
                        <div className={cn("flex-1 h-0.5", isDark ? "bg-gray-700" : "bg-gray-200")} />
                        <div className="flex items-center gap-2">
                            <div className={cn(
                                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                                items.filter(i => i.title).length > 0 ? "bg-emerald-500 text-white" : "bg-gray-300 dark:bg-gray-600 text-gray-600 dark:text-gray-300"
                            )}>
                                {items.filter(i => i.title).length > 0 ? "✓" : "3"}
                            </div>
                            <span className={cn("text-sm", items.filter(i => i.title).length > 0 ? (isDark ? "text-white" : "text-gray-900") : "text-gray-400")}>
                                Items
                            </span>
                        </div>
                        <div className={cn("flex-1 h-0.5", isDark ? "bg-gray-700" : "bg-gray-200")} />
                        <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold bg-gray-300 dark:bg-gray-600 text-gray-600 dark:text-gray-300">
                                4
                            </div>
                            <span className="text-sm text-gray-400">
                                Review
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <main className="flex-1 overflow-y-auto p-6">
                <div className="max-w-6xl mx-auto">
                    <form id="shipment-form" onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Main Form */}
                            <div className="lg:col-span-2 space-y-6">
                                {/* Linked Document */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <CardTitle className={cn("flex items-center gap-2", isDark && "text-white")}>
                                            <FileText className="w-5 h-5" />
                                            Source Document
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <div>
                                                <Label className={cn(isDark && "text-gray-300")}>Select Invoice</Label>
                                                <Select
                                                    value={linkedInvoiceId || ""}
                                                    onValueChange={(val) => prefillFromInvoice(val)}
                                                >
                                                    <SelectTrigger className={cn(isDark && "bg-[#2d3136] border-[#3d4148]")}>
                                                        <SelectValue placeholder="Choose invoice..." />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {invoices.map((inv) => (
                                                            <SelectItem key={inv.id} value={inv.id}>
                                                                {inv.invoiceNumber} - {inv.customer?.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div>
                                                <Label className={cn(isDark && "text-gray-300")}>Select Sales Order</Label>
                                                <Select
                                                    value={linkedSalesOrderId || ""}
                                                    onValueChange={(val) => prefillFromSalesOrder(val)}
                                                >
                                                    <SelectTrigger className={cn(isDark && "bg-[#2d3136] border-[#3d4148]")}>
                                                        <SelectValue placeholder="Choose SO..." />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {salesOrders.map((so) => (
                                                            <SelectItem key={so.id} value={so.id}>
                                                                {so.orderNumber} - {so.customer?.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div>
                                                <Label className={cn(isDark && "text-gray-300")}>Select Purchase Order</Label>
                                                <Select
                                                    value={""} // Always show placeholder as starting point
                                                    onValueChange={(val) => prefillFromPurchaseOrder(val)}
                                                >
                                                    <SelectTrigger className={cn(isDark && "bg-[#2d3136] border-[#3d4148]")}>
                                                        <SelectValue placeholder="Choose PO..." />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {purchaseOrders.map((po) => (
                                                            <SelectItem key={po.id} value={po.id}>
                                                                {po.poNumber} - {po.vendor?.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Shipment Type */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <CardTitle className={cn(isDark && "text-white")}>Shipment Details</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                            <div>
                                                <Label className={cn(isDark && "text-gray-300")}>Type</Label>
                                                <Select value={type} onValueChange={setType}>
                                                    <SelectTrigger className={cn(isDark && "bg-[#2d3136] border-[#3d4148]")}>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="Outbound">Outbound</SelectItem>
                                                        <SelectItem value="Inbound">Inbound</SelectItem>
                                                        <SelectItem value="Return">Return</SelectItem>
                                                        <SelectItem value="Transfer">Transfer</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div>
                                                <Label className={cn(isDark && "text-gray-300")}>Priority</Label>
                                                <Select value={priority} onValueChange={setPriority}>
                                                    <SelectTrigger className={cn(isDark && "bg-[#2d3136] border-[#3d4148]")}>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="Critical">Critical</SelectItem>
                                                        <SelectItem value="Express">Express</SelectItem>
                                                        <SelectItem value="Standard">Standard</SelectItem>
                                                        <SelectItem value="Economy">Economy</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div>
                                                <Label className={cn(isDark && "text-gray-300")}>Mode</Label>
                                                <Select value={mode} onValueChange={setMode}>
                                                    <SelectTrigger className={cn(isDark && "bg-[#2d3136] border-[#3d4148]")}>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="Surface">Surface</SelectItem>
                                                        <SelectItem value="Air">Air</SelectItem>
                                                        <SelectItem value="Express">Express</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div>
                                                <Label className={cn(isDark && "text-gray-300")}>Carrier</Label>
                                                <Select value={carrierId} onValueChange={setCarrierId}>
                                                    <SelectTrigger className={cn(isDark && "bg-[#2d3136] border-[#3d4148]")}>
                                                        <SelectValue placeholder="Select carrier" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {carriers.map((carrier) => (
                                                            <SelectItem key={carrier.id} value={carrier.id}>
                                                                {carrier.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Origin Address */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <CardTitle className={cn("flex items-center gap-2", isDark && "text-white")}>
                                            <MapPin className="w-5 h-5" />
                                            Origin Address
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <Label>Contact Name</Label>
                                                <Input
                                                    value={originName}
                                                    onChange={(e) => setOriginName(e.target.value)}
                                                    placeholder="Sender name"
                                                />
                                            </div>
                                            <div>
                                                <Label>Company</Label>
                                                <Input
                                                    value={originCompany}
                                                    onChange={(e) => setOriginCompany(e.target.value)}
                                                    placeholder="Company name"
                                                />
                                            </div>
                                            <div>
                                                <Label>Phone</Label>
                                                <Input
                                                    value={originPhone}
                                                    onChange={(e) => setOriginPhone(e.target.value)}
                                                    placeholder="Phone number"
                                                />
                                            </div>
                                            <div>
                                                <Label>Email</Label>
                                                <Input
                                                    value={originEmail}
                                                    onChange={(e) => setOriginEmail(e.target.value)}
                                                    placeholder="Email address"
                                                    type="email"
                                                />
                                            </div>
                                            <div className="col-span-2">
                                                <Label>Address Line 1</Label>
                                                <Input
                                                    value={originAddressLine1}
                                                    onChange={(e) => setOriginAddressLine1(e.target.value)}
                                                    placeholder="Street address"
                                                />
                                            </div>
                                            <div className="col-span-2">
                                                <Label>Address Line 2</Label>
                                                <Input
                                                    value={originAddressLine2}
                                                    onChange={(e) => setOriginAddressLine2(e.target.value)}
                                                    placeholder="Apartment, suite, etc."
                                                />
                                            </div>
                                            <div>
                                                <Label>City</Label>
                                                <Input
                                                    value={originCity}
                                                    onChange={(e) => setOriginCity(e.target.value)}
                                                    placeholder="City"
                                                />
                                            </div>
                                            <div>
                                                <Label>State</Label>
                                                <Input
                                                    value={originState}
                                                    onChange={(e) => setOriginState(e.target.value)}
                                                    placeholder="State"
                                                />
                                            </div>
                                            <div>
                                                <Label>Pincode</Label>
                                                <Input
                                                    value={originPincode}
                                                    onChange={(e) => setOriginPincode(e.target.value)}
                                                    placeholder="Pincode"
                                                />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Destination Address */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <CardTitle className={cn("flex items-center gap-2", isDark && "text-white")}>
                                            <MapPin className="w-5 h-5" />
                                            Destination Address *
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <Label>Contact Name *</Label>
                                                <Input
                                                    value={destName}
                                                    onChange={(e) => setDestName(e.target.value)}
                                                    placeholder="Receiver name"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <Label>Company</Label>
                                                <Input
                                                    value={destCompany}
                                                    onChange={(e) => setDestCompany(e.target.value)}
                                                    placeholder="Company name"
                                                />
                                            </div>
                                            <div>
                                                <Label>Phone</Label>
                                                <Input
                                                    value={destPhone}
                                                    onChange={(e) => setDestPhone(e.target.value)}
                                                    placeholder="Phone number"
                                                />
                                            </div>
                                            <div>
                                                <Label>Email</Label>
                                                <Input
                                                    value={destEmail}
                                                    onChange={(e) => setDestEmail(e.target.value)}
                                                    placeholder="Email address"
                                                    type="email"
                                                />
                                            </div>
                                            <div className="col-span-2">
                                                <Label>Address Line 1 *</Label>
                                                <Input
                                                    value={destAddressLine1}
                                                    onChange={(e) => setDestAddressLine1(e.target.value)}
                                                    placeholder="Street address"
                                                    required
                                                />
                                            </div>
                                            <div className="col-span-2">
                                                <Label>Address Line 2</Label>
                                                <Input
                                                    value={destAddressLine2}
                                                    onChange={(e) => setDestAddressLine2(e.target.value)}
                                                    placeholder="Apartment, suite, etc."
                                                />
                                            </div>
                                            <div>
                                                <Label>City *</Label>
                                                <Input
                                                    value={destCity}
                                                    onChange={(e) => setDestCity(e.target.value)}
                                                    placeholder="City"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <Label>State</Label>
                                                <Input
                                                    value={destState}
                                                    onChange={(e) => setDestState(e.target.value)}
                                                    placeholder="State"
                                                />
                                            </div>
                                            <div>
                                                <Label>Pincode *</Label>
                                                <Input
                                                    value={destPincode}
                                                    onChange={(e) => setDestPincode(e.target.value)}
                                                    placeholder="Pincode"
                                                    required
                                                />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Items */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <CardTitle className={cn("flex items-center gap-2", isDark && "text-white")}>
                                                <Package className="w-5 h-5" />
                                                Items
                                            </CardTitle>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={addItem}
                                            >
                                                <Plus className="w-4 h-4 mr-2" />
                                                Add Item
                                            </Button>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-4">
                                            {items.map((item, index) => (
                                                <div
                                                    key={index}
                                                    className="grid grid-cols-12 gap-3 items-start p-3 rounded-lg bg-muted/50"
                                                >
                                                    <div className="col-span-4">
                                                        <Label>Title *</Label>
                                                        <Input
                                                            value={item.title}
                                                            onChange={(e) =>
                                                                updateItem(index, "title", e.target.value)
                                                            }
                                                            placeholder="Item name"
                                                        />
                                                    </div>
                                                    <div className="col-span-3">
                                                        <Label>Description</Label>
                                                        <Input
                                                            value={item.description}
                                                            onChange={(e) =>
                                                                updateItem(index, "description", e.target.value)
                                                            }
                                                            placeholder="Optional"
                                                        />
                                                    </div>
                                                    <div className="col-span-2">
                                                        <Label>Qty</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            min="1"
                                                            value={item.quantity}
                                                            onChange={(e) =>
                                                                updateItem(index, "quantity", e.target.value)
                                                            }
                                                        />
                                                    </div>
                                                    <div className="col-span-2">
                                                        <Label>Weight (kg)</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            value={item.weight}
                                                            onChange={(e) =>
                                                                updateItem(index, "weight", e.target.value)
                                                            }
                                                            placeholder="0.0"
                                                        />
                                                    </div>
                                                    <div className="col-span-1 flex items-end">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => removeItem(index)}
                                                            disabled={items.length === 1}
                                                            className="text-destructive"
                                                        >
                                                            <X className="w-4 h-4" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Right Column */}
                            <div className="space-y-6">
                                {/* Package Details */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <CardTitle className={cn(isDark && "text-white")}>Package Details</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div>
                                            <Label className={cn(isDark && "text-gray-300")}>Total Weight (kg)</Label>
                                            <Input
                                                type="number"
                                                step="any"
                                                value={declaredWeight}
                                                onChange={(e) => setDeclaredWeight(e.target.value)}
                                                placeholder="0.0"
                                            />
                                        </div>
                                        <div>
                                            <Label>Number of Boxes</Label>
                                            <Input
                                                type="number"
                                                step="any"
                                                min="1"
                                                value={totalBoxes}
                                                onChange={(e) => setTotalBoxes(e.target.value)}
                                            />
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Payment */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <CardTitle className={cn(isDark && "text-white")}>Payment</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <div className="space-y-0.5">
                                                <Label className={cn(isDark && "text-gray-300")}>Cash on Delivery</Label>
                                                {isInvoicePaid && (
                                                    <p className="text-xs text-green-500 font-medium">Invoice is Paid</p>
                                                )}
                                            </div>
                                            <Switch
                                                checked={isCOD}
                                                onCheckedChange={setIsCOD}
                                                disabled={isInvoicePaid}
                                            />
                                        </div>
                                        {isCOD && (
                                            <div>
                                                <Label>COD Amount (₹)</Label>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    value={codAmount}
                                                    onChange={(e) => setCodAmount(e.target.value)}
                                                    placeholder="0.00"
                                                />
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* Scheduling */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <CardTitle className={cn(isDark && "text-white")}>Scheduling</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div>
                                            <Label className={cn(isDark && "text-gray-300")}>Scheduled Pickup</Label>
                                            <Input
                                                type="date"
                                                value={scheduledPickup}
                                                onChange={(e) => setScheduledPickup(e.target.value)}
                                                className={cn(isDark && "bg-[#2d3136] border-[#3d4148]")}
                                            />
                                        </div>
                                        <div>
                                            <Label>Estimated Delivery</Label>
                                            <Input
                                                type="date"
                                                value={estimatedDelivery}
                                                onChange={(e) => setEstimatedDelivery(e.target.value)}
                                            />
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Notes */}
                                <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                    <CardHeader>
                                        <CardTitle className={cn(isDark && "text-white")}>Notes</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div>
                                            <Label className={cn(isDark && "text-gray-300")}>Notes</Label>
                                            <Textarea
                                                value={notes}
                                                onChange={(e) => setNotes(e.target.value)}
                                                placeholder="Additional notes..."
                                                rows={2}
                                            />
                                        </div>
                                        <div>
                                            <Label>Special Instructions</Label>
                                            <Textarea
                                                value={specialInstructions}
                                                onChange={(e) => setSpecialInstructions(e.target.value)}
                                                placeholder="Handling instructions..."
                                                rows={2}
                                            />
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </div>
                    </form>
                </div>
            </main>
        </>
    );
}
