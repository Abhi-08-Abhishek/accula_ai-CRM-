'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { usePermissions } from '@/hooks/usePermissions';
import CanDisable from '@/components/CanDisable';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchProducts, createProduct, updateProduct, deleteProduct } from '@/store/slices/productSlice';
import { fetchEmployeeProducts, selectEmployeeProducts, selectEmployeeProductsLoading } from '@/store/slices/employeeSlice';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Package, Edit, Trash2, Search, RefreshCw, Building2, FolderTree, Box, Briefcase, AlertTriangle, PlusCircle, MinusCircle, Settings2, Loader2, Warehouse, BarChart3, Bell, History, ArrowUpDown, DollarSign, TrendingDown, Import } from 'lucide-react';
import { motion } from 'framer-motion';
import { itemApi, categoryApi, unitApi, inventoryApi, vendorApi } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import UnitSelect from '@/components/products/UnitSelect';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';

interface Category {
  id: string;
  name: string;
  _count?: { items: number };
}

export default function ProductsPage() {
  const { user, employee, activeCompany, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { can } = usePermissions();
  const router = useRouter();
  const { toast } = useToast();
  const dispatch = useAppDispatch();

  const reduxItems = useAppSelector((s) => s.products.products);
  const reduxLoading = useAppSelector((s) => s.products.loading);
  const employeeItems = useAppSelector(selectEmployeeProducts);
  const employeeLoading = useAppSelector(selectEmployeeProductsLoading);

  const items = employee ? employeeItems : reduxItems;
  const loading = employee ? employeeLoading : reduxLoading;

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filterCategoryId, setFilterCategoryId] = useState('all');
  const [productType, setProductType] = useState<'all' | 'goods' | 'services'>('all');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [formData, setFormData] = useState({
    title: '', description: '', quantity: '', rate: '', gstRate: '0',
    unit: 'pcs',
    unitId: '',
    sku: '', hsnCode: '', categoryId: 'none', type: 'goods', warehouseId: 'none'
  });

  // Stock Adjustment Modal
  const [stockAdjustOpen, setStockAdjustOpen] = useState(false);
  const [adjustingItem, setAdjustingItem] = useState<any>(null);
  const [stockAdjustForm, setStockAdjustForm] = useState({
    adjustmentType: 'add' as 'add' | 'remove' | 'set',
    quantity: '',
    reason: '',
    notes: ''
  });

  // Inventory tabs & data
  const [activeTab, setActiveTab] = useState<'products' | 'warehouses' | 'valuation'>('products');
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [valuationReport, setValuationReport] = useState<any>(null);
  const [showWarehouseModal, setShowWarehouseModal] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<any>(null);
  const [warehouseForm, setWarehouseForm] = useState({ name: '', code: '', address: '', city: '', state: '', pincode: '', isPrimary: false });
  const [showReorderModal, setShowReorderModal] = useState<any>(null);
  const [reorderForm, setReorderForm] = useState({ reorderPoint: 0, reorderQuantity: 0, preferredVendorId: '' });
  const [vendors, setVendors] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [user, employee, authLoading]);
  useEffect(() => { if (employee && !can('product', 'view')) { toast({ title: 'Access Denied', variant: 'destructive' }); router.push('/dashboard'); } }, [employee, can]);

  const fetchItems = async () => {
    if (employee) {
      dispatch(fetchEmployeeProducts({ force: true }));
    } else {
      dispatch(fetchProducts({ force: true }));
    }
  };

  const fetchCategoriesData = async () => {
    try {
      const res = await categoryApi.getAll({ flat: 'true' });
      setCategories(res.data?.categories || []);
    } catch (e) {
      console.error('Failed to fetch categories', e);
    }
  };

  useEffect(() => { if ((user || employee) && activeCompany) { fetchItems(); fetchCategoriesData(); } }, [user, employee, activeCompany]);

  const handleCreate = () => {
    setEditingItem(null);
    setFormData({ title: '', description: '', quantity: '', rate: '', gstRate: '0', sku: '', hsnCode: '', unit: 'pcs', unitId: '', categoryId: 'none', type: 'goods', warehouseId: 'none' });
    setShowNewCategory(false);
    setNewCategoryName('');
    setDialogOpen(true);
  };

  const handleEdit = (item: any) => {
    setEditingItem(item);
    setFormData({
      title: item.title ?? '', description: item.description ?? '', quantity: String(item.quantity ?? ''),
      rate: String(item.rate ?? ''), gstRate: String(item.gstRate ?? '0'),
      unit: item.unit || 'pcs',
      unitId: item.unitId || '',
      sku: item.sku || '', hsnCode: item.hsnCode ?? '',
      categoryId: item.categoryId ?? 'none', type: item.type ?? 'goods', warehouseId: item.warehouseId ?? 'none'
    });
    setShowNewCategory(false);
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this product?')) return;
    try {
      await dispatch(deleteProduct(id)).unwrap();
      toast({ title: 'Deleted' });
      fetchItems();
    } catch (e: any) {
      toast({ title: 'Error', description: e || 'Failed', variant: 'destructive' });
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const res = await categoryApi.create({ name: newCategoryName.trim() });
      const newCat = res.data?.category;
      if (newCat) {
        setCategories([...categories, newCat]);
        setFormData({ ...formData, categoryId: newCat.id });
        setShowNewCategory(false);
        setNewCategoryName('');
        toast({ title: 'Category created' });
      }
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed', variant: 'destructive' });
    }
  };

  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);

  const handleEditCategory = (cat: Category) => {
    setEditingCategory(cat);
    setEditCategoryName(cat.name);
    setCategoryDialogOpen(true);
  };

  const handleSaveCategory = async () => {
    if (!editingCategory || !editCategoryName.trim()) return;
    try {
      await categoryApi.update(editingCategory.id, { name: editCategoryName.trim() });
      toast({ title: 'Category updated' });
      setCategoryDialogOpen(false);
      setEditingCategory(null);
      fetchCategoriesData();
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed', variant: 'destructive' });
    }
  };

  const handleDeleteCategory = async (id: string, itemCount: number) => {
    if (itemCount > 0) {
      toast({ title: 'Cannot delete', description: `Move ${itemCount} products to another category first`, variant: 'destructive' });
      return;
    }
    if (!confirm('Delete this category?')) return;
    try {
      await categoryApi.delete(id);
      toast({ title: 'Category deleted' });
      if (filterCategoryId === id) setFilterCategoryId('all');
      fetchCategoriesData();
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed', variant: 'destructive' });
    }
  };

  // --- Inventory Handlers ---
  const fetchWarehouses = async () => {
    try {
      const res = await inventoryApi.getWarehouses();
      if (res.data?.success) setWarehouses(res.data.data || []);
    } catch (e) { console.error('Failed to fetch warehouses', e); }
  };

  const fetchValuation = async () => {
    try {
      const res = await inventoryApi.getValuation({});
      if (res.data?.success) setValuationReport(res.data);
    } catch (e) { console.error('Failed to fetch valuation', e); }
  };

  const fetchVendors = async () => {
    try {
      const res = await vendorApi.getAll();
      if (res.data?.success) setVendors(res.data.data || []);
    } catch (e) { console.error('Failed to fetch vendors', e); }
  };

  const handleCreateWarehouse = async () => {
    try {
      if (editingWarehouse) {
        await inventoryApi.updateWarehouse(editingWarehouse.id, warehouseForm);
        toast({ title: 'Warehouse updated' });
      } else {
        await inventoryApi.createWarehouse(warehouseForm);
        toast({ title: 'Warehouse created' });
      }
      setShowWarehouseModal(false);
      setEditingWarehouse(null);
      setWarehouseForm({ name: '', code: '', address: '', city: '', state: '', pincode: '', isPrimary: false });
      fetchWarehouses();
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed', variant: 'destructive' });
    }
  };

  const handleEditWarehouse = (wh: any) => {
    setEditingWarehouse(wh);
    setWarehouseForm({
      name: wh.name || '',
      code: wh.code || '',
      address: wh.address || '',
      city: wh.city || '',
      state: wh.state || '',
      pincode: wh.pincode || '',
      isPrimary: !!wh.isPrimary
    });
    setShowWarehouseModal(true);
  };

  const handleDeleteWarehouse = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete warehouse "${name}"?`)) return;
    try {
      await inventoryApi.deleteWarehouse(id);
      toast({ title: 'Warehouse deleted' });
      fetchWarehouses();
    } catch (e: any) {
      toast({
        title: 'Delete failed',
        description: e.response?.data?.message || 'Check if warehouse has items/movements first',
        variant: 'destructive'
      });
    }
  };

  const handleUpdateReorder = async () => {
    if (!showReorderModal) return;
    try {
      await inventoryApi.setReorderConfig(showReorderModal.id, reorderForm);
      setShowReorderModal(null);
      toast({ title: 'Reorder settings saved' });
      fetchItems();
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed', variant: 'destructive' });
    }
  };

  const handleOpenStockAdjust = (item: any) => {
    setAdjustingItem(item);
    setStockAdjustForm({
      adjustmentType: 'add',
      quantity: '',
      reason: '',
      notes: ''
    });
    setStockAdjustOpen(true);
  };

  const handleStockAdjust = async () => {
    if (!adjustingItem || !stockAdjustForm.quantity) return;
    try {
      setSubmitting(true);
      const amount = Number(stockAdjustForm.quantity);
      let quantity = amount;

      if (stockAdjustForm.adjustmentType === 'remove') {
        quantity = -amount;
      } else if (stockAdjustForm.adjustmentType === 'set') {
        quantity = amount - (adjustingItem.quantity || 0);
      }

      const res = await inventoryApi.adjustStock(adjustingItem.id, {
        quantity,
        type: 'Adjustment',
        notes: stockAdjustForm.notes || stockAdjustForm.reason,
        warehouseId: adjustingItem.warehouseId || undefined
      });
      if (res.data?.success) {
        toast({ title: 'Stock adjusted successfully' });
        setStockAdjustOpen(false);
        fetchItems();
        fetchWarehouses();
        fetchValuation();
      }
    } catch (e: any) {
      toast({ title: 'Adjustment failed', description: e.response?.data?.message || 'Error', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

  useEffect(() => {
    if ((user || employee) && activeCompany) { fetchWarehouses(); fetchVendors(); }
  }, [user, employee, activeCompany]);

  useEffect(() => {
    if (activeTab === 'valuation') fetchValuation();
  }, [activeTab]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        title: formData.title,
        description: formData.description,
        sku: formData.sku,
        hsnCode: formData.hsnCode,
        unit: formData.unit,
        quantity: Number(formData.quantity),
        rate: Number(formData.rate),
        gstRate: Number(formData.gstRate),
        categoryId: formData.categoryId === 'none' ? null : formData.categoryId,
        type: formData.type as 'goods' | 'services',
        warehouseId: formData.warehouseId === 'none' ? null : formData.warehouseId,
        unitId: formData.unitId || null
      };
      if (editingItem) {
        await dispatch(updateProduct({ id: editingItem.id, data: payload })).unwrap();
        toast({ title: 'Updated' });
      } else {
        await dispatch(createProduct({ ...payload, companyId: activeCompany?.id })).unwrap();
        toast({ title: 'Created' });
      }
      setDialogOpen(false);
      setEditingItem(null);
      fetchItems();
      fetchCategoriesData();
      fetchWarehouses();
    } catch (e: any) {
      toast({ title: 'Error', description: e || 'Failed', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  // Filter items
  const filteredItems = items.filter((item: any) => {
    const matchesCategory = filterCategoryId === 'all' || item.categoryId === filterCategoryId;
    const matchesSearch = !search || item.title?.toLowerCase().includes(search.toLowerCase()) || item.sku?.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const totalValue = filteredItems.reduce((sum: number, i: any) => {
    const baseValue = (i.rate || 0) * (i.quantity || 0);
    const gstAmount = baseValue * ((i.gstRate || 0) / 100);
    return sum + baseValue + gstAmount;
  }, 0);
  const lowStockCount = items.filter((i: any) => i.quantity <= 10).length;

  if (authLoading || loading) {
    return (
      <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
          <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading...</p>
        </div>
      </div>
    );
  }

  if (!user && !employee) return null;

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex overflow-hidden">
        {/* Category Sidebar */}
        {activeCompany && (
          <div className={`w-56 border-r flex flex-col ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
            <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
              <h3 className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Categories</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              <button
                onClick={() => setFilterCategoryId('all')}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-colors ${filterCategoryId === 'all'
                  ? isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700'
                  : isDark ? 'text-gray-400 hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-gray-100'
                  }`}
              >
                <Package className="w-4 h-4 inline mr-2" />All Products ({items.length})
              </button>
              {categories.map((cat) => (
                <div key={cat.id} className="group relative">
                  <button
                    onClick={() => setFilterCategoryId(cat.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-colors ${filterCategoryId === cat.id
                      ? isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-700'
                      : isDark ? 'text-gray-400 hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-gray-100'
                      }`}
                  >
                    <FolderTree className="w-4 h-4 inline mr-2" />{cat.name} ({cat._count?.items || 0})
                  </button>
                  {/* Edit/Delete buttons on hover */}
                  <div className={`absolute right-1 top-1/2 -translate-y-1/2 hidden group-hover:flex gap-1 ${isDark ? '' : ''}`}>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleEditCategory(cat); }}
                      className={`p-1 rounded ${isDark ? 'hover:bg-[#3d4148] text-gray-400' : 'hover:bg-gray-200 text-gray-500'}`}
                      title="Edit category"
                    >
                      <Edit className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteCategory(cat.id, cat._count?.items || 0); }}
                      className={`p-1 rounded ${isDark ? 'hover:bg-red-500/20 text-red-400' : 'hover:bg-red-100 text-red-500'}`}
                      title="Delete category"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {/* Low Stock Alert */}
            {lowStockCount > 0 && (
              <div className={`p-3 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${isDark ? 'bg-red-500/10' : 'bg-red-50'}`}>
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  <span className={`text-xs ${isDark ? 'text-red-400' : 'text-red-600'}`}>{lowStockCount} low stock</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
            <div className="flex items-center gap-4">
              <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Products & Services</h1>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => { fetchItems(); fetchCategoriesData(); }} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
              </Button>
              <ThemeToggle /><CompanySwitcher />
              <Button variant="outline" size="sm" onClick={() => router.push('/import?type=products')} className={`h-8 border-dashed ${isDark ? 'border-gray-700 text-gray-300 hover:bg-[#2d3136]' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
                <Import className="w-4 h-4 mr-1.5" /> Bulk Import
              </Button>
              <CanDisable resource="product" action="create">{(disabled) => (
                <Button onClick={handleCreate} disabled={disabled} size="sm" className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="h-4 w-4 mr-1.5" /> Add Product
                </Button>
              )}</CanDisable>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-6">
            {!activeCompany ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                  <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4 max-w-5xl">
                {/* Stats Row */}
                <div className="grid grid-cols-4 gap-4">
                  <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-1">
                      <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Products</p>
                      <Package className="w-4 h-4 text-blue-500" />
                    </div>
                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{filteredItems.length}</p>
                  </div>
                  <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-1">
                      <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Stock Value</p>
                      <Briefcase className="w-4 h-4 text-emerald-500" />
                    </div>
                    <p className={`text-2xl font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>₹{totalValue.toLocaleString('en-IN')}</p>
                  </div>
                  <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-1">
                      <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Categories</p>
                      <FolderTree className="w-4 h-4 text-purple-500" />
                    </div>
                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{categories.length}</p>
                  </div>
                  <div className={`p-4 rounded-xl border ${lowStockCount > 0 ? (isDark ? 'bg-red-500/10 border-red-500/30' : 'bg-red-50 border-red-200') : (isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}`}>
                    <div className="flex items-center justify-between mb-1">
                      <p className={`text-xs uppercase ${lowStockCount > 0 ? 'text-red-500' : isDark ? 'text-gray-500' : 'text-gray-400'}`}>Low Stock</p>
                      <AlertTriangle className={`w-4 h-4 ${lowStockCount > 0 ? 'text-red-500' : isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                    </div>
                    <p className={`text-2xl font-bold ${lowStockCount > 0 ? 'text-red-500' : isDark ? 'text-white' : 'text-gray-900'}`}>{lowStockCount}</p>
                    {lowStockCount > 0 && <p className="text-xs text-red-500 mt-1">Items need restock</p>}
                  </div>
                </div>

                {/* Tab Bar */}
                <div className={`p-1 rounded-xl flex gap-1 ${isDark ? 'bg-[#2d3136] border border-[#3d4148]' : 'bg-gray-100 border border-gray-200'}`}>
                  {[
                    { id: 'products', label: 'Products', icon: Package },
                    { id: 'warehouses', label: 'Warehouses', icon: Warehouse },
                    { id: 'valuation', label: 'Valuation Report', icon: BarChart3 },
                  ].map((tab) => (
                    <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
                      className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-semibold transition-all ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-lg' : isDark ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:text-gray-900'}`}>
                      <tab.icon className="h-4 w-4" />{tab.label}
                    </button>
                  ))}
                </div>

                {/* Tab: Products */}
                {activeTab === 'products' && (<>
                  {/* Search */}
                  <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="relative">
                      <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                      <Input placeholder="Search by name or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-10 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                    </div>
                  </div>

                  {/* Table */}
                  <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    {filteredItems.length > 0 ? (
                      <Table>
                        <TableHeader>
                          <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Product</TableHead>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Category</TableHead>
                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Rate</TableHead>
                            <TableHead className={`text-center ${isDark ? 'text-gray-400' : ''}`}>Stock</TableHead>
                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Value</TableHead>
                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredItems.map((item: any) => (
                            <TableRow key={item.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                              <TableCell>
                                <div>
                                  <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{item.title}</p>
                                  <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{item.sku || item.description || '-'}</p>
                                </div>
                              </TableCell>
                              <TableCell>
                                {item.category ? (
                                  <span className={`px-2 py-0.5 rounded-full text-xs ${isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-700'}`}>
                                    {item.category.name}
                                  </span>
                                ) : <span className={isDark ? 'text-gray-600' : 'text-gray-400'}>-</span>}
                              </TableCell>
                              <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(item.rate ?? 0).toLocaleString('en-IN')}/{item.unit || 'pcs'}</TableCell>
                              <TableCell className="text-center">
                                <div className="flex items-center justify-center gap-1">
                                  <span className={isDark ? 'text-gray-300' : ''}>{item.quantity} {item.unit || 'pcs'}</span>
                                  {item.quantity <= 10 && (
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700'}`}>Low</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                {(() => {
                                  const base = (item.rate ?? 0) * (item.quantity ?? 0);
                                  const gst = base * ((item.gstRate ?? 0) / 100);
                                  return `₹${(base + gst).toLocaleString('en-IN')}`;
                                })()}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex justify-end gap-1">
                                  <CanDisable resource="product" action="edit">{(d) => (
                                    <Button variant="ghost" size="sm" onClick={() => handleOpenStockAdjust(item)} disabled={d} className={isDark ? 'hover:bg-[#2d3136]' : ''} title="Adjust Stock">
                                      <Settings2 className="w-4 h-4" />
                                    </Button>
                                  )}</CanDisable>
                                  <CanDisable resource="product" action="edit">{(d) => (
                                    <Button variant="ghost" size="sm" onClick={() => { setShowReorderModal(item); setReorderForm({ reorderPoint: item.reorderPoint || 0, reorderQuantity: item.reorderQuantity || 0, preferredVendorId: item.preferredVendorId || '' }); }} disabled={d} className={isDark ? 'hover:bg-[#2d3136]' : ''} title="Reorder Settings">
                                      <Bell className="w-4 h-4" />
                                    </Button>
                                  )}</CanDisable>
                                  <CanDisable resource="product" action="edit">{(d) => (
                                    <Button variant="ghost" size="sm" onClick={() => handleEdit(item)} disabled={d} className={isDark ? 'hover:bg-[#2d3136]' : ''}>
                                      <Edit className="w-4 h-4" />
                                    </Button>
                                  )}</CanDisable>
                                  <CanDisable resource="product" action="delete">{(d) => (
                                    <Button variant="ghost" size="sm" onClick={() => handleDelete(item.id)} disabled={d} className={`${isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}`}>
                                      <Trash2 className="w-4 h-4 text-red-500" />
                                    </Button>
                                  )}</CanDisable>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <div className="p-12 text-center">
                        <Package className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No products found</p>
                        {can('product', 'create') && <Button onClick={handleCreate} size="sm" className="mt-3"><Plus className="w-4 h-4 mr-1.5" /> Add Product</Button>}
                      </div>
                    )}
                  </div>
                </>)}

                {/* Tab: Warehouses */}
                {activeTab === 'warehouses' && (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Warehouse Locations</h3>
                      <Button onClick={() => setShowWarehouseModal(true)} size="sm" className="bg-blue-600 hover:bg-blue-700">
                        <Plus className="w-4 h-4 mr-1.5" /> Add Warehouse
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {warehouses.map((wh: any) => (
                        <div key={wh.id} className={cn("relative rounded-xl border p-5", wh.isPrimary ? (isDark ? "bg-[#232629] border-blue-700 ring-1 ring-blue-800" : "bg-white border-blue-300 ring-1 ring-blue-200") : (isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"))}>
                          {wh.isPrimary && <span className="absolute -top-2 right-4 bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full font-semibold">Primary</span>}
                          <div className="flex items-start gap-4">
                            <div className={cn("p-3 rounded-xl", isDark ? "bg-indigo-900/30" : "bg-indigo-100")}>
                              <Warehouse className={cn("w-6 h-6", isDark ? "text-indigo-400" : "text-indigo-600")} />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-start justify-between">
                                <h4 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{wh.name}</h4>
                                <div className="flex gap-1">
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleEditWarehouse(wh); }}
                                    className={`p-1 rounded ${isDark ? 'hover:bg-[#3d4148] text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}
                                    title="Edit warehouse"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleDeleteWarehouse(wh.id, wh.name); }}
                                    className={`p-1 rounded ${isDark ? 'hover:bg-red-500/20 text-red-400' : 'hover:bg-red-100 text-red-500'}`}
                                    title="Delete warehouse"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              {wh.code && <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Code: {wh.code}</p>}
                              {wh.address && <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{wh.address}{wh.city && `, ${wh.city}`}{wh.state && `, ${wh.state}`}{wh.pincode && ` - ${wh.pincode}`}</p>}
                              <div className={`flex gap-4 mt-3 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                <span><span className="font-medium">{wh._count?.items || 0}</span> Items</span>
                                <span><span className="font-medium">{wh._count?.stockMovements || 0}</span> Movements</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {warehouses.length === 0 && (
                      <div className={cn("text-center py-16 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                        <Warehouse className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>No warehouses configured</p>
                        <button onClick={() => setShowWarehouseModal(true)} className="mt-4 text-blue-500 hover:text-blue-600 font-semibold text-sm">Add your first warehouse</button>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab: Valuation Report */}
                {activeTab === 'valuation' && valuationReport && (
                  <div className="space-y-6">
                    <div className={cn("rounded-xl p-6", isDark ? "bg-gradient-to-r from-blue-900/40 to-indigo-900/40 border border-blue-800/50" : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white")}>
                      <h3 className="text-lg font-semibold mb-4">Inventory Valuation Summary</h3>
                      <div className="grid grid-cols-3 gap-6">
                        <div>
                          <p className={isDark ? "text-blue-300 text-sm" : "text-blue-200 text-sm"}>Total Items</p>
                          <p className="text-3xl font-bold">{valuationReport.summary?.totalItems || 0}</p>
                        </div>
                        <div>
                          <p className={isDark ? "text-blue-300 text-sm" : "text-blue-200 text-sm"}>Total Quantity</p>
                          <p className="text-3xl font-bold">{valuationReport.summary?.totalQuantity?.toLocaleString() || 0}</p>
                        </div>
                        <div>
                          <p className={isDark ? "text-blue-300 text-sm" : "text-blue-200 text-sm"}>Total Value</p>
                          <p className="text-3xl font-bold">{formatCurrency(valuationReport.summary?.grandTotal || 0)}</p>
                        </div>
                      </div>
                    </div>
                    {Object.entries(valuationReport.byCategory || {}).map(([category, data]: [string, any]) => (
                      <div key={category} className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                        <div className={cn("px-6 py-4 border-b flex items-center justify-between", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "bg-gray-50 border-gray-200")}>
                          <h4 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{category}</h4>
                          <span className="text-sm font-medium text-blue-500">{formatCurrency(data.totalValue)}</span>
                        </div>
                        <div className="p-4">
                          <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{data.items?.length || 0} items • {data.totalQty?.toLocaleString() || 0} units</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              </div>
            )}
          </main>
        </div>
      </div >
      <ChatWidget />
      {/* Add/Edit Dialog — Premium Redesign */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className={`max-w-2xl max-h-[90vh] overflow-y-auto p-0 gap-0 ${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-[#f8f9fb]'}`}>
          {/* Gradient Header */}
          <div className={cn("px-6 py-5 border-b", isDark ? "bg-gradient-to-r from-blue-900/30 to-indigo-900/30 border-[#2d3136]" : "bg-gradient-to-r from-blue-50 to-indigo-50 border-gray-200")}>
            <div className="flex items-center gap-3">
              <div className={cn("p-2.5 rounded-xl", isDark ? "bg-blue-500/20" : "bg-blue-100")}>
                <Package className={cn("w-5 h-5", isDark ? "text-blue-400" : "text-blue-600")} />
              </div>
              <div>
                <h2 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{editingItem ? 'Edit Product' : 'Create New Product'}</h2>
                <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{editingItem ? 'Update product details below' : 'Fill in the details to add a new product to your catalog'}</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {/* Section 1: Product Identity */}
            <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
              <div className={cn("px-5 py-3 border-b flex items-center gap-2", isDark ? "bg-[#1e2124] border-[#2d3136]" : "bg-gray-50 border-gray-100")}>
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Product Identity</span>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Product Name <span className="text-red-500">*</span></Label>
                  <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required
                    placeholder="e.g., Basmati Rice Premium, MacBook Pro 14..."
                    className={`h-11 text-base ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white placeholder:text-gray-600' : 'border-gray-200 placeholder:text-gray-400'}`} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Category</Label>
                    {showNewCategory ? (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <Input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)}
                            placeholder="New category name..." autoFocus
                            className={`h-10 flex-1 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleCreateCategory(); } }} />
                          <Button type="button" onClick={handleCreateCategory} disabled={!newCategoryName.trim()} size="sm" className="h-10 bg-emerald-600 hover:bg-emerald-700 text-white px-3">Create</Button>
                        </div>
                        <button type="button" onClick={() => setShowNewCategory(false)} className={`text-[11px] ${isDark ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-gray-600'}`}>← Back</button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Select value={formData.categoryId} onValueChange={(val) => setFormData({ ...formData, categoryId: val })}>
                          <SelectTrigger className={`h-10 flex-1 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`}>
                            <SelectValue placeholder="Select category" />
                          </SelectTrigger>
                          <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                            <SelectItem value="none">No Category</SelectItem>
                            {categories.map((cat) => (
                              <SelectItem key={cat.id} value={cat.id}>
                                <span className="flex items-center gap-2"><FolderTree className="w-3 h-3 text-purple-500" />{cat.name}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button type="button" variant="outline" onClick={() => setShowNewCategory(true)} className={`h-10 px-2.5 shrink-0 ${isDark ? 'border-[#3d4148] hover:bg-[#2d3136] text-gray-400' : 'border-gray-200 text-gray-500'}`} title="New category">
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                  <div>
                    <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Product Type</Label>
                    <Select value={formData.type} onValueChange={(val) => setFormData({ ...formData, type: val })}>
                      <SelectTrigger className={`h-10 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`}>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                        <SelectItem value="goods"><span className="flex items-center gap-2"><Box className="w-3 h-3 text-blue-500" />Goods</span></SelectItem>
                        <SelectItem value="services"><span className="flex items-center gap-2"><Briefcase className="w-3 h-3 text-emerald-500" />Services</span></SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Inventory & Logistics */}
            <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
              <div className={cn("px-5 py-3 border-b flex items-center gap-2", isDark ? "bg-[#1e2124] border-[#2d3136]" : "bg-gray-50 border-gray-100")}>
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Inventory & Logistics</span>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>SKU</Label>
                    <Input value={formData.sku} onChange={(e) => setFormData({ ...formData, sku: e.target.value })} placeholder="e.g., BR-001"
                      className={`h-10 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`} />
                    <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Unique identifier for tracking</p>
                  </div>
                  <div>
                    <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>HSN / SAC Code</Label>
                    <Input value={formData.hsnCode} onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })} placeholder="e.g., 1006"
                      className={`h-10 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`} />
                    <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>For GST classification</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Primary Unit</Label>
                    <UnitSelect value={formData.unitId} onValueChange={(val, name) => setFormData({ ...formData, unitId: val, unit: name })} isDark={isDark} />
                    <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>e.g., pcs, kg, litre, box</p>
                  </div>
                  <div>
                    <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Warehouse</Label>
                    <Select value={formData.warehouseId} onValueChange={(val) => setFormData({ ...formData, warehouseId: val })}>
                      <SelectTrigger className={`h-10 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`}>
                        <SelectValue placeholder="Select warehouse" />
                      </SelectTrigger>
                      <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                        <SelectItem value="none">No Warehouse</SelectItem>
                        {warehouses.map((wh: any) => (
                          <SelectItem key={wh.id} value={wh.id}>
                            <span className="flex items-center gap-2"><Warehouse className="w-3 h-3" />{wh.name}{wh.isPrimary && <span className="text-[9px] text-blue-500 font-bold">PRIMARY</span>}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {warehouses.length === 0 && (
                      <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                        <button type="button" onClick={() => { setDialogOpen(false); setActiveTab('warehouses'); }} className="text-blue-500 hover:underline">+ Create a warehouse</button>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Pricing & Stock */}
            <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
              <div className={cn("px-5 py-3 border-b flex items-center gap-2", isDark ? "bg-[#1e2124] border-[#2d3136]" : "bg-gray-50 border-gray-100")}>
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Pricing & Stock</span>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Rate ({activeCompany?.baseCurrency || 'INR'})</Label>
                    <div className="relative">
                      <span className={`absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>₹</span>
                      <Input type="number" min={0} step="any" value={formData.rate} onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                        className={`h-10 pl-7 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`} />
                    </div>
                  </div>
                  <div>
                    <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Opening Stock</Label>
                    <Input type="number" min={0} step="any" value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} placeholder="0"
                      className={`h-10 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`} />
                  </div>
                  {activeCompany?.enableGst !== false && (
                    <div>
                      <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>GST Rate</Label>
                      <div className="relative">
                        <Input type="number" min={0} max={100} step="any" value={formData.gstRate} onChange={(e) => setFormData({ ...formData, gstRate: e.target.value })}
                          className={`h-10 pr-7 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'border-gray-200'}`} />
                        <span className={`absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>%</span>
                      </div>
                    </div>
                  )}
                </div>
                {formData.rate && formData.quantity && (
                  <div className={cn("rounded-lg px-4 py-3 flex items-center justify-between", isDark ? "bg-blue-900/20 border border-blue-800/30" : "bg-blue-50 border border-blue-100")}>
                    <span className={`text-xs font-medium ${isDark ? 'text-blue-300' : 'text-blue-600'}`}>Estimated Stock Value</span>
                    <span className={`text-sm font-bold ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>
                      {formatCurrency(Number(formData.rate) * Number(formData.quantity) * (1 + Number(formData.gstRate || 0) / 100))}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Description */}
            <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
              <div className="p-5">
                <Label className={`text-xs font-medium mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Description <span className={`${isDark ? 'text-gray-600' : 'text-gray-400'}`}>(optional)</span></Label>
                <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Technical specs, notes, or details about this product..."
                  className={`min-h-[80px] resize-none text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white placeholder:text-gray-600' : 'border-gray-200 placeholder:text-gray-400'}`} />
              </div>
            </div>

            {/* Footer */}
            <div className={cn("flex items-center justify-end gap-3 pt-2")}>
              <Button type="button" variant="outline" onClick={() => { setDialogOpen(false); setEditingItem(null); }}
                className={`px-6 h-10 ${isDark ? 'border-[#3d4148] text-gray-300 hover:bg-[#2d3136]' : 'border-gray-200'}`}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="px-8 h-10 bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-600/20">
                {submitting ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>) : (<><Plus className="w-4 h-4 mr-1.5" />{editingItem ? 'Update Product' : 'Create Product'}</>)}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Category Dialog */}
      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent className={`max-w-sm ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? 'text-white' : ''}>Edit Category</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className={isDark ? 'text-gray-300' : ''}>Category Name</Label>
              <Input
                value={editCategoryName}
                onChange={(e) => setEditCategoryName(e.target.value)}
                placeholder="Category name"
                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCategoryDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
              <Button onClick={handleSaveCategory}>Save</Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stock Adjustment Dialog */}
      <Dialog open={stockAdjustOpen} onOpenChange={setStockAdjustOpen}>
        <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? 'text-white' : ''}>Adjust Stock</DialogTitle>
          </DialogHeader>
          {adjustingItem && (
            <div className="space-y-4">
              <div className={`p-3 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{adjustingItem.title}</p>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  Current Stock: <span className="font-semibold">{adjustingItem.quantity || 0} {adjustingItem.unit || 'pcs'}</span>
                </p>
              </div>

              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Adjustment Type</Label>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setStockAdjustForm({ ...stockAdjustForm, adjustmentType: 'add' })}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border transition-colors ${stockAdjustForm.adjustmentType === 'add'
                      ? 'bg-green-500 text-white border-green-500'
                      : isDark ? 'bg-[#2d3136] border-[#3d4148] text-gray-300 hover:bg-[#3d4148]' : 'bg-white border-gray-200 hover:bg-gray-50'
                      }`}
                  >
                    <PlusCircle className="w-4 h-4" /> Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockAdjustForm({ ...stockAdjustForm, adjustmentType: 'remove' })}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border transition-colors ${stockAdjustForm.adjustmentType === 'remove'
                      ? 'bg-red-500 text-white border-red-500'
                      : isDark ? 'bg-[#2d3136] border-[#3d4148] text-gray-300 hover:bg-[#3d4148]' : 'bg-white border-gray-200 hover:bg-gray-50'
                      }`}
                  >
                    <MinusCircle className="w-4 h-4" /> Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockAdjustForm({ ...stockAdjustForm, adjustmentType: 'set' })}
                    className={`flex items-center justify-center gap-2 p-3 rounded-lg border transition-colors ${stockAdjustForm.adjustmentType === 'set'
                      ? 'bg-blue-500 text-white border-blue-500'
                      : isDark ? 'bg-[#2d3136] border-[#3d4148] text-gray-300 hover:bg-[#3d4148]' : 'bg-white border-gray-200 hover:bg-gray-50'
                      }`}
                  >
                    <Settings2 className="w-4 h-4" /> Set
                  </button>
                </div>
              </div>

              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Quantity *</Label>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={stockAdjustForm.quantity}
                  onChange={(e) => setStockAdjustForm({ ...stockAdjustForm, quantity: e.target.value })}
                  placeholder={stockAdjustForm.adjustmentType === 'set' ? 'New quantity' : 'Amount to adjust'}
                  className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                />
                {stockAdjustForm.quantity && (
                  <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                    New stock will be: <span className="font-semibold">
                      {stockAdjustForm.adjustmentType === 'add'
                        ? (adjustingItem.quantity || 0) + parseFloat(stockAdjustForm.quantity || '0')
                        : stockAdjustForm.adjustmentType === 'remove'
                          ? Math.max(0, (adjustingItem.quantity || 0) - parseFloat(stockAdjustForm.quantity || '0'))
                          : parseFloat(stockAdjustForm.quantity || '0')
                      } {adjustingItem.unit || 'pcs'}
                    </span>
                  </p>
                )}
              </div>

              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Reason</Label>
                <Select value={stockAdjustForm.reason} onValueChange={(val) => setStockAdjustForm({ ...stockAdjustForm, reason: val })}>
                  <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                    <SelectValue placeholder="Select reason" />
                  </SelectTrigger>
                  <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                    <SelectItem value="purchase">New Purchase/Received</SelectItem>
                    <SelectItem value="sale">Sale/Sold</SelectItem>
                    <SelectItem value="damaged">Damaged/Expired</SelectItem>
                    <SelectItem value="returned">Customer Return</SelectItem>
                    <SelectItem value="transfer">Transfer</SelectItem>
                    <SelectItem value="count">Physical Count</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Notes</Label>
                <Textarea
                  value={stockAdjustForm.notes}
                  onChange={(e) => setStockAdjustForm({ ...stockAdjustForm, notes: e.target.value })}
                  placeholder="Optional notes about this adjustment"
                  className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                  rows={2}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStockAdjustOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>
                  Cancel
                </Button>
                <Button
                  onClick={handleStockAdjust}
                  className={stockAdjustForm.adjustmentType === 'add' ? 'bg-green-600 hover:bg-green-700' : stockAdjustForm.adjustmentType === 'remove' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}
                >
                  {stockAdjustForm.adjustmentType === 'add' ? 'Add Stock' : stockAdjustForm.adjustmentType === 'remove' ? 'Remove Stock' : 'Set Stock'}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Warehouse Dialog */}
      <Dialog open={showWarehouseModal} onOpenChange={(open) => { setShowWarehouseModal(open); if (!open) setEditingWarehouse(null); }}>
        <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? 'text-white' : ''}>{editingWarehouse ? 'Edit Warehouse' : 'Add Warehouse'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Warehouse Name *</Label>
                <Input value={warehouseForm.name} onChange={(e) => setWarehouseForm({ ...warehouseForm, name: e.target.value })}
                  placeholder="e.g., Main Warehouse" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
              </div>
              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Code</Label>
                <Input value={warehouseForm.code} onChange={(e) => setWarehouseForm({ ...warehouseForm, code: e.target.value })}
                  placeholder="e.g., WH-01" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
              </div>
            </div>
            <div>
              <Label className={isDark ? 'text-gray-300' : ''}>Address</Label>
              <Input value={warehouseForm.address} onChange={(e) => setWarehouseForm({ ...warehouseForm, address: e.target.value })}
                placeholder="Street address" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>City</Label>
                <Input value={warehouseForm.city} onChange={(e) => setWarehouseForm({ ...warehouseForm, city: e.target.value })}
                  placeholder="City" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
              </div>
              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>State</Label>
                <Input value={warehouseForm.state} onChange={(e) => setWarehouseForm({ ...warehouseForm, state: e.target.value })}
                  placeholder="State" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
              </div>
            </div>
            <div>
              <Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label>
              <Input value={warehouseForm.pincode} onChange={(e) => setWarehouseForm({ ...warehouseForm, pincode: e.target.value })}
                placeholder="Pincode" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={warehouseForm.isPrimary} onChange={(e) => setWarehouseForm({ ...warehouseForm, isPrimary: e.target.checked })} className="w-4 h-4 text-blue-600 rounded" />
              <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Set as primary warehouse</span>
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setShowWarehouseModal(false); setEditingWarehouse(null); }} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
              <Button onClick={handleCreateWarehouse} disabled={!warehouseForm.name} className="bg-blue-600 hover:bg-blue-700">
                {editingWarehouse ? 'Update Warehouse' : 'Create Warehouse'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reorder Settings Dialog */}
      <Dialog open={!!showReorderModal} onOpenChange={(open) => { if (!open) setShowReorderModal(null); }}>
        <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
          <DialogHeader>
            <DialogTitle className={isDark ? 'text-white' : ''}>Reorder Settings</DialogTitle>
          </DialogHeader>
          {showReorderModal && (
            <div className="space-y-4">
              <div className={`p-3 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{showReorderModal.title}</p>
                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Current Stock: {showReorderModal.quantity} {showReorderModal.unit || 'pcs'}</p>
              </div>
              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Reorder Point (Threshold)</Label>
                <Input type="number" step="any" value={reorderForm.reorderPoint}
                  onChange={(e) => setReorderForm({ ...reorderForm, reorderPoint: parseFloat(e.target.value) || 0 })}
                  placeholder="Alert when stock falls below..." className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Triggers alert when reached.</p>
              </div>
              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Reorder Quantity</Label>
                <Input type="number" step="any" value={reorderForm.reorderQuantity}
                  onChange={(e) => setReorderForm({ ...reorderForm, reorderQuantity: parseFloat(e.target.value) || 0 })}
                  placeholder="Standard reorder amount" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
              </div>
              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Preferred Vendor</Label>
                <Select value={reorderForm.preferredVendorId} onValueChange={(val) => setReorderForm({ ...reorderForm, preferredVendorId: val })}>
                  <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                    <SelectValue placeholder="Select Vendor" />
                  </SelectTrigger>
                  <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                    {vendors.map(v => (<SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowReorderModal(null)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                <Button onClick={handleUpdateReorder} className="bg-blue-600 hover:bg-blue-700">Save Settings</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div >
  );
}


