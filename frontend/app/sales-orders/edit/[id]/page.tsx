'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Plus, Trash2, Save, Loader2, ShoppingBag } from 'lucide-react';
import { salesOrderApi, customerApi, itemApi, brokerApi } from '@/lib/api-client';

interface Customer {
    id: string;
    name: string;
    email?: string;
    phone?: string;
}

interface Product {
    id: string;
    title: string;
    rate: number;
    gstRate?: number;
    unit?: string;
}

interface OrderItem {
    itemId: string;
    title: string;
    description: string;
    quantity: string;
    rate: string;
    gstRate: string;
    unit: string;
    discount?: string;
}

export default function EditSalesOrderPage() {
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const orderId = params.id as string;
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [brokers, setBrokers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        customerId: '',
        orderNumber: '',
        orderDate: new Date().toISOString().split('T')[0],
        expectedShipmentDate: '',
        reference: '',
        notes: '',
        terms: '',
        // Shipping Address
        shippingName: '', shippingAddress: '', shippingCity: '', shippingState: '',
        shippingPincode: '', shippingGstin: '', shippingPhone: '',
        // Transport Details
        vehicleNumber: '', driverName: '', driverLicense: '', driverMobile: '',
        truckOwner: '', engineNumber: '', chassisNumber: '', transporterName: '',
        transporterPhone: '', biltyNumber: '', saleOrderNumber: '',
        reverseCharge: false, salesPersonName: '',
        brokerId: '', brokerage: 0, cd: 0,
        items: [{ itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }] as (OrderItem & { hsnCode: string })[],
    });

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [user, employee, authLoading, router]);

    useEffect(() => {
        if ((user || employee) && activeCompany && orderId) {
            fetchData();
        }
    }, [user, employee, activeCompany, orderId]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [customersRes, productsRes, brokersRes, orderRes] = await Promise.all([
                customerApi.getAll(),
                itemApi.getAll(),
                brokerApi.getAll(),
                salesOrderApi.getById(orderId),
            ]);
            setCustomers(customersRes.data?.customers || []);
            setProducts(productsRes.data?.items || []);
            setBrokers(brokersRes.data?.brokers || []);

            const order = orderRes.data?.data || orderRes.data?.salesOrder;
            if (order) {
                // Redirect if not in Draft status
                if (order.status?.toLowerCase() !== 'draft') {
                    toast({ title: 'Cannot Edit', description: 'Only draft sales orders can be edited', variant: 'destructive' });
                    router.push(`/sales-orders/${orderId}`);
                    return;
                }

                setFormData({
                    customerId: order.customerId || '',
                    orderNumber: order.orderNumber || '',
                    orderDate: order.date ? order.date.split('T')[0] : order.orderDate?.split('T')[0] || new Date().toISOString().split('T')[0],
                    expectedShipmentDate: order.expectedDate ? order.expectedDate.split('T')[0] : order.expectedShipmentDate?.split('T')[0] || '',
                    reference: order.referenceNumber || order.reference || '',
                    notes: order.notes || '',
                    terms: order.terms || '',
                    // Shipping Address
                    shippingName: order.shippingName || '',
                    shippingAddress: order.shippingAddress || '',
                    shippingCity: order.shippingCity || '',
                    shippingState: order.shippingState || '',
                    shippingPincode: order.shippingPincode || '',
                    shippingGstin: order.shippingGstin || '',
                    shippingPhone: order.shippingPhone || '',
                    // Transport Details
                    vehicleNumber: order.vehicleNumber || '',
                    driverName: order.driverName || '',
                    driverLicense: order.driverLicense || '',
                    driverMobile: order.driverMobile || '',
                    truckOwner: order.truckOwner || '',
                    engineNumber: order.engineNumber || '',
                    chassisNumber: order.chassisNumber || '',
                    transporterName: order.transporterName || '',
                    transporterPhone: order.transporterPhone || '',
                    biltyNumber: order.biltyNumber || '',
                    saleOrderNumber: order.saleOrderNumber || '',
                    reverseCharge: !!order.reverseCharge,
                    salesPersonName: order.salesPersonName || '',
                    brokerId: order.brokerId || '',
                    brokerage: order.brokerage || 0,
                    cd: order.cd || 0,
                    items: order.items?.length > 0
                        ? order.items.map((item: any) => ({
                            itemId: item.itemId || '',
                            title: item.title || item.description || item.item?.title || '',
                            description: item.description || '',
                            quantity: String(item.quantity || 1),
                            rate: String(item.rate || item.unitPrice || 0),
                            gstRate: String(item.gstRate ?? item.taxRate ?? 0),
                            unit: item.unit || 'pcs',
                            hsnCode: item.hsnCode || '',
                            discount: String(item.discount || 0),
                        }))
                        : [{ itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }],
                });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load sales order', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleAddItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }],
        });
    };

    const handleRemoveItem = (index: number) => {
        const newItems = formData.items.filter((_, i) => i !== index);
        setFormData({
            ...formData,
            items: newItems.length ? newItems : [{ itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }],
        });
    };

    const handleItemChange = (index: number, field: string, value: string) => {
        const newItems = [...formData.items];
        newItems[index] = { ...newItems[index], [field]: value };

        if (field === 'itemId' && value && value !== 'custom') {
            const product = products.find(p => p.id === value);
            if (product) {
                newItems[index].title = product.title;
                newItems[index].rate = String(product.rate || 0);
                newItems[index].gstRate = String(product.gstRate ?? 0);
                newItems[index].unit = product.unit || 'pcs';
            }
        }

        setFormData({ ...formData, items: newItems });
    };

    const calculateItemTotal = (item: OrderItem & { hsnCode?: string }) => {
        const qty = parseFloat(item.quantity) || 0;
        const rate = parseFloat(item.rate) || 0;
        const disc = parseFloat(item.discount || '0') || 0;
        const gst = parseFloat(item.gstRate) || 0;
        const base = (qty * rate) - disc;
        const gstAmount = base * (gst / 100);
        return { base, gstAmount, total: base + gstAmount };
    };

    const calculateTotals = () => {
        let rawSubtotal = 0;
        let totalDiscount = 0;
        let totalGst = 0;
        formData.items.forEach(item => {
            const calc = calculateItemTotal(item);
            rawSubtotal += (parseFloat(item.quantity) || 0) * (parseFloat(item.rate) || 0);
            totalDiscount += parseFloat(item.discount || '0') || 0;
            totalGst += calc.gstAmount;
        });
        const taxableAmount = rawSubtotal - totalDiscount;
        return { subTotal: rawSubtotal, totalDiscount, taxableAmount, totalGst, total: taxableAmount + totalGst };
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.customerId) {
            toast({ title: 'Error', description: 'Please select a customer', variant: 'destructive' });
            return;
        }

        const validItems = formData.items.filter(i => i.title && parseFloat(i.rate) > 0);
        if (!validItems.length) {
            toast({ title: 'Error', description: 'Add at least one valid item', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            const totals = calculateTotals();
            const payload = {
                customerId: formData.customerId,
                dueDate: formData.expectedShipmentDate || undefined,
                referenceNumber: formData.reference || undefined,
                expectedDelivery: formData.expectedShipmentDate || undefined,
                notes: formData.notes || undefined,
                terms: formData.terms || undefined,
                // Shipping Address
                shippingName: formData.shippingName || undefined,
                shippingAddress: formData.shippingAddress || undefined,
                shippingCity: formData.shippingCity || undefined,
                shippingState: formData.shippingState || undefined,
                shippingPincode: formData.shippingPincode || undefined,
                shippingGstin: formData.shippingGstin || undefined,
                shippingPhone: formData.shippingPhone || undefined,
                // Transport Details
                vehicleNumber: formData.vehicleNumber || undefined,
                driverName: formData.driverName || undefined,
                driverLicense: formData.driverLicense || undefined,
                driverMobile: formData.driverMobile || undefined,
                truckOwner: formData.truckOwner || undefined,
                engineNumber: formData.engineNumber || undefined,
                chassisNumber: formData.chassisNumber || undefined,
                transporterName: formData.transporterName || undefined,
                transporterPhone: formData.transporterPhone || undefined,
                biltyNumber: formData.biltyNumber || undefined,
                saleOrderNumber: formData.saleOrderNumber || undefined,
                reverseCharge: formData.reverseCharge,
                salesPersonName: formData.salesPersonName || undefined,
                brokerId: formData.brokerId && formData.brokerId !== 'none' ? formData.brokerId : undefined,
                brokerage: formData.brokerage || 0,
                cd: formData.cd || 0,
                items: validItems.map(i => ({
                    itemId: i.itemId && i.itemId !== 'custom' ? i.itemId : undefined,
                    title: i.title,
                    description: i.description || '',
                    quantity: parseFloat(i.quantity) || 1,
                    rate: parseFloat(i.rate) || 0,
                    gstRate: parseFloat(i.gstRate) || 0,
                    hsnCode: i.hsnCode || undefined,
                    unit: i.unit || 'pcs',
                    discount: parseFloat(i.discount || '0') || 0,
                })),
            };

            await salesOrderApi.update(orderId, payload);
            toast({ title: 'Success', description: 'Sales order updated successfully' });
            router.push(`/sales-orders/${orderId}`);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to update sales order', variant: 'destructive' });
        } finally {
            setSubmitting(false);
        }
    };

    const totals = calculateTotals();

    if (authLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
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
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-300' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-1" /> Back
                        </Button>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            <ShoppingBag className="w-5 h-5 inline mr-2" />
                            Edit Sales Order
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-6">
                        {/* Customer & Details */}
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <h2 className={`text-sm font-semibold mb-4 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Order Details</h2>
                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Customer *</Label>
                                    <Select value={formData.customerId} onValueChange={(val) => setFormData({ ...formData, customerId: val })}>
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                            <SelectValue placeholder="Select customer" />
                                        </SelectTrigger>
                                        <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                            {customers.map(c => (
                                                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Order Number</Label>
                                    <Input
                                        value={formData.orderNumber}
                                        disabled
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Reference</Label>
                                    <Input
                                        placeholder="PO#, Quote#, etc."
                                        value={formData.reference}
                                        onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mt-4">
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Order Date</Label>
                                    <Input
                                        type="date"
                                        value={formData.orderDate}
                                        onChange={(e) => setFormData({ ...formData, orderDate: e.target.value })}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Expected Shipment Date</Label>
                                    <Input
                                        type="date"
                                        value={formData.expectedShipmentDate}
                                        onChange={(e) => setFormData({ ...formData, expectedShipmentDate: e.target.value })}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                                <div className="col-span-1">
                                    <Label className={isDark ? 'text-gray-400' : ''}>Broker</Label>
                                    <Select value={formData.brokerId} onValueChange={(val) => setFormData({ ...formData, brokerId: val })}>
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                            <SelectValue placeholder="Select broker" />
                                        </SelectTrigger>
                                        <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                            <SelectItem value="none">None</SelectItem>
                                            {brokers.map(b => (
                                                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Brokerage (₹)</Label>
                                    <Input
                                        type="number"
                                        placeholder="0.00"
                                        value={formData.brokerage}
                                        onChange={(e) => setFormData({ ...formData, brokerage: parseFloat(e.target.value) || 0 })}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>CD (%)</Label>
                                    <Input
                                        type="number"
                                        placeholder="0.00"
                                        value={formData.cd}
                                        onChange={(e) => setFormData({ ...formData, cd: parseFloat(e.target.value) || 0 })}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Shipping Address */}
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <h2 className={`text-sm font-semibold mb-4 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Shipping Address</h2>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2 md:col-span-1">
                                    <Label className={isDark ? 'text-gray-400' : ''}>Shipping Name</Label>
                                    <Input value={formData.shippingName} onChange={(e) => setFormData({ ...formData, shippingName: e.target.value })} placeholder="Recipient name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div className="col-span-2 md:col-span-1">
                                    <Label className={isDark ? 'text-gray-400' : ''}>Phone</Label>
                                    <Input value={formData.shippingPhone} onChange={(e) => setFormData({ ...formData, shippingPhone: e.target.value })} placeholder="Phone" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div className="col-span-2">
                                    <Label className={isDark ? 'text-gray-400' : ''}>Address</Label>
                                    <Input value={formData.shippingAddress} onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })} placeholder="Street address" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>City</Label>
                                    <Input value={formData.shippingCity} onChange={(e) => setFormData({ ...formData, shippingCity: e.target.value })} placeholder="City" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>State</Label>
                                    <Input value={formData.shippingState} onChange={(e) => setFormData({ ...formData, shippingState: e.target.value })} placeholder="State" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Pincode</Label>
                                    <Input value={formData.shippingPincode} onChange={(e) => setFormData({ ...formData, shippingPincode: e.target.value })} placeholder="Pincode" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>GSTIN</Label>
                                    <Input value={formData.shippingGstin} onChange={(e) => setFormData({ ...formData, shippingGstin: e.target.value })} placeholder="GSTIN" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                            </div>
                        </div>

                        {/* Transport Details */}
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <h2 className={`text-sm font-semibold mb-4 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Transport & Logistics</h2>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Vehicle No</Label>
                                    <Input value={formData.vehicleNumber} onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })} placeholder="MP09XY1234" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Driver Name</Label>
                                    <Input value={formData.driverName} onChange={(e) => setFormData({ ...formData, driverName: e.target.value })} placeholder="Driver Name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Driver License</Label>
                                    <Input value={formData.driverLicense} onChange={(e) => setFormData({ ...formData, driverLicense: e.target.value })} placeholder="DL-XXXXX" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Driver Mobile</Label>
                                    <Input value={formData.driverMobile} onChange={(e) => setFormData({ ...formData, driverMobile: e.target.value })} placeholder="9876543210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Truck Owner</Label>
                                    <Input value={formData.truckOwner} onChange={(e) => setFormData({ ...formData, truckOwner: e.target.value })} placeholder="Owner Name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Engine No</Label>
                                    <Input value={formData.engineNumber} onChange={(e) => setFormData({ ...formData, engineNumber: e.target.value })} placeholder="Engine #" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Chassis No</Label>
                                    <Input value={formData.chassisNumber} onChange={(e) => setFormData({ ...formData, chassisNumber: e.target.value })} placeholder="Chassis #" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Transporter</Label>
                                    <Input value={formData.transporterName} onChange={(e) => setFormData({ ...formData, transporterName: e.target.value })} placeholder="Transport Co." className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Transporter Phone</Label>
                                    <Input value={formData.transporterPhone} onChange={(e) => setFormData({ ...formData, transporterPhone: e.target.value })} placeholder="9876543210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Bilty Number</Label>
                                    <Input value={formData.biltyNumber} onChange={(e) => setFormData({ ...formData, biltyNumber: e.target.value })} placeholder="LR-XXXXX" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Sales Person</Label>
                                    <Input value={formData.salesPersonName} onChange={(e) => setFormData({ ...formData, salesPersonName: e.target.value })} placeholder="Name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div className="flex items-center gap-2 mt-4">
                                    <input type="checkbox" checked={formData.reverseCharge} onChange={(e) => setFormData({ ...formData, reverseCharge: e.target.checked })} className="w-4 h-4 rounded" />
                                    <Label className={isDark ? 'text-gray-300' : ''}>Reverse Charge</Label>
                                </div>
                            </div>
                        </div>

                        {/* Items */}
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center justify-between mb-4">
                                <h2 className={`text-sm font-semibold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Line Items</h2>
                                <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className={isDark ? 'border-[#3d4148]' : ''}>
                                    <Plus className="w-4 h-4 mr-1" /> Add Item
                                </Button>
                            </div>

                            {/* Column Headers - Removed for two-row layout */}

                            <div className="space-y-4">
                                {formData.items.map((item, index) => (
                                    <div key={index} className={`p-4 rounded-xl border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'} shadow-sm`}>
                                        <div className="space-y-4">
                                            {/* Row 1: Product Selection, Title & Quantity */}
                                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                                <div className="col-span-1 md:col-span-4">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Select Product</Label>
                                                    <Select value={item.itemId} onValueChange={(val) => handleItemChange(index, 'itemId', val)}>
                                                        <SelectTrigger className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}>
                                                            <SelectValue placeholder="Select product" />
                                                        </SelectTrigger>
                                                        <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                                            <SelectItem value="custom">Custom Item</SelectItem>
                                                            {products.map(p => (
                                                                <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="col-span-1 md:col-span-4">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Item Title / Description *</Label>
                                                    <Input
                                                        placeholder="Enter item title or description"
                                                        value={item.title}
                                                        onChange={(e) => handleItemChange(index, 'title', e.target.value)}
                                                        className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-2">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Quantity *</Label>
                                                    <Input
                                                        type="number"
                                                        step="any"
                                                        placeholder="Qty"
                                                        min={0}
                                                        value={item.quantity}
                                                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                                        className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-2 flex justify-end">
                                                    <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveItem(index)} className="text-red-500 hover:text-red-600 hover:bg-red-50 h-10 w-10 mt-6">
                                                        <Trash2 className="w-5 h-5 text-red-500" />
                                                    </Button>
                                                </div>
                                            </div>

                                            {/* Row 2: Numeric Fields */}
                                            <div className="grid grid-cols-2 md:grid-cols-12 gap-4 items-end">
                                                <div className="col-span-1 md:col-span-2">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Rate *</Label>
                                                    <Input
                                                        type="number"
                                                        step="any"
                                                        placeholder="Rate"
                                                        value={item.rate}
                                                        onChange={(e) => handleItemChange(index, 'rate', e.target.value)}
                                                        className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-2">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Unit</Label>
                                                    <Input
                                                        placeholder="Unit"
                                                        value={item.unit || 'pcs'}
                                                        onChange={(e) => handleItemChange(index, 'unit', e.target.value)}
                                                        className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-2">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>HSN/SAC</Label>
                                                    <Input
                                                        placeholder="HSN"
                                                        value={item.hsnCode}
                                                        onChange={(e) => handleItemChange(index, 'hsnCode', e.target.value)}
                                                        className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-2">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Discount</Label>
                                                    <Input
                                                        type="number"
                                                        step="any"
                                                        placeholder="Disc"
                                                        value={item.discount || '0'}
                                                        onChange={(e) => handleItemChange(index, 'discount', e.target.value)}
                                                        className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                    />
                                                </div>
                                                {activeCompany?.enableGst !== false && (
                                                    <div className="col-span-1 md:col-span-2">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>GST%</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            placeholder="GST%"
                                                            value={item.gstRate}
                                                            onChange={(e) => handleItemChange(index, 'gstRate', e.target.value)}
                                                            className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                        />
                                                    </div>
                                                )}
                                                <div className={`col-span-1 ${activeCompany?.enableGst !== false ? 'md:col-span-2' : 'md:col-span-4'} text-right`}>
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Amount</Label>
                                                    <div className={`h-10 flex items-center justify-end px-3 rounded-md border ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'bg-gray-100 border-gray-200 text-gray-900'} font-bold`}>
                                                        ₹{calculateItemTotal(item).total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Totals */}
                            <div className={`mt-4 pt-4 border-t ${isDark ? 'border-[#3d4148]' : 'border-gray-200'}`}>
                                <div className="flex justify-end">
                                    <div className="w-64 space-y-2">
                                        <div className="flex justify-between">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Subtotal</span>
                                            <span className={isDark ? 'text-white' : 'text-gray-900'}>₹{totals.subTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                        </div>
                                        {totals.totalDiscount > 0 && (
                                            <div className="flex justify-between">
                                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Discount</span>
                                                <span className="font-medium text-red-500">-₹{totals.totalDiscount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                            </div>
                                        )}
                                        {totals.totalDiscount > 0 && (
                                            <div className="flex justify-between">
                                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Taxable Amount</span>
                                                <span className={isDark ? 'text-white' : 'text-gray-900'}>₹{totals.taxableAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                            </div>
                                        )}
                                        {activeCompany?.enableGst !== false && (
                                            <div className="flex justify-between text-sm">
                                                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>GST</span>
                                                <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>₹{totals.totalGst.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                            </div>
                                        )}
                                        <div className={`flex justify-between pt-2 border-t font-semibold ${isDark ? 'border-[#3d4148] text-white' : 'border-gray-200 text-gray-900'}`}>
                                            <span>Total</span>
                                            <span>₹{totals.total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Notes */}
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Notes</Label>
                                    <Textarea
                                        placeholder="Internal notes..."
                                        value={formData.notes}
                                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                        rows={3}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-400' : ''}>Terms & Conditions</Label>
                                    <Textarea
                                        placeholder="Terms shown on order..."
                                        value={formData.terms}
                                        onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                                        rows={3}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex justify-end gap-3">
                            <Button type="button" variant="outline" onClick={() => router.back()} className={isDark ? 'border-[#3d4148]' : ''}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submitting} className="bg-blue-600 hover:bg-blue-700">
                                {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                                {submitting ? 'Saving...' : 'Update Sales Order'}
                            </Button>
                        </div>
                    </form>
                </main>
            </div>
        </div>
    );
}
