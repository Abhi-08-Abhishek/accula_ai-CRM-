"use client";

import React, { useEffect, useState } from 'react';
import { Sidebar } from "@/components/sidebar";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { unitApi } from "@/lib/api-client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Settings2, Plus, Trash2, Edit, Search, RefreshCw, Box, Layers, ArrowRightLeft } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


export default function UnitsPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();
    const [units, setUnits] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showEdit, setShowEdit] = useState(false);
    const [editingUnit, setEditingUnit] = useState<any>(null);
    const [editForm, setEditForm] = useState({
        name: '',
        abbreviation: '',
        baseUnitId: 'none',
        conversionFactor: '1',
        description: ''
    });

    useEffect(() => {
        fetchUnits();
    }, []);

    const fetchUnits = async () => {
        try {
            setLoading(true);
            const res = await unitApi.getAll();
            setUnits(res.data.units || []);
        } catch (err) {
            toast({ title: "Failed to fetch units", variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (unit: any) => {
        setEditingUnit(unit);
        setEditForm({
            name: unit.name,
            abbreviation: unit.abbreviation || '',
            baseUnitId: unit.baseUnitId || 'none',
            conversionFactor: unit.conversionFactor?.toString() || '1',
            description: unit.description || ''
        });
        setShowEdit(true);
    };

    const handleUpdate = async () => {
        try {
            await unitApi.update(editingUnit.id, {
                ...editForm,
                baseUnitId: editForm.baseUnitId === 'none' ? null : editForm.baseUnitId,
                conversionFactor: parseFloat(editForm.conversionFactor)
            });
            toast({ title: "Unit updated successfully" });
            setShowEdit(false);
            fetchUnits();
        } catch (err: any) {
            toast({
                title: "Update failed",
                description: err.response?.data?.message || "Check for circular references",
                variant: "destructive"
            });
        }
    };

    const filteredUnits = units.filter(u =>
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.abbreviation?.toLowerCase().includes(search.toLowerCase())
    );

    const baseUnits = units.filter(u => u.id !== editingUnit?.id);

    return (
        <div className="flex h-screen bg-background">
            <Sidebar />
            <div className={`flex-1 overflow-auto ${isDark ? 'bg-[#1a1c1e]' : 'bg-gray-50'}`}>
                <div className="max-w-7xl mx-auto p-8">
                    <div className="flex justify-between items-center mb-8">
                        <div>
                            <h1 className={`text-3xl font-bold ${isDark ? 'text-white' : ''}`}>Unit Management</h1>
                            <p className="text-muted-foreground mt-1">Industrial standard unit hierarchy and conversion settings.</p>
                        </div>
                        <div className="flex gap-4">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search units..."
                                    className={`pl-10 w-64 ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                            <Button onClick={fetchUnits} variant="outline" size="icon">
                                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                            </Button>
                        </div>
                    </div>

                    <div className={`rounded-xl border shadow-sm ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                        <Table>
                            <TableHeader>
                                <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                    <TableHead>Unit Name</TableHead>
                                    <TableHead>Abbreviation</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Conversion</TableHead>
                                    <TableHead>Usage</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredUnits.map((unit) => (
                                    <TableRow key={unit.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : ''}>
                                        <TableCell className="font-medium">
                                            <div className="flex flex-col">
                                                <span className={isDark ? 'text-white' : ''}>{unit.name}</span>
                                                <span className="text-xs text-muted-foreground">{unit.description || 'No description'}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className={isDark ? 'border-[#3d4148] text-gray-300' : ''}>
                                                {unit.abbreviation || '-'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            {unit.isSystem ? (
                                                <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">System</Badge>
                                            ) : (
                                                <Badge variant="secondary">Custom</Badge>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {unit.baseUnit ? (
                                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                    <span className="font-bold text-primary">1 {unit.abbreviation}</span>
                                                    <ArrowRightLeft className="w-3 h-3" />
                                                    <span>{unit.conversionFactor} {unit.baseUnit.abbreviation}</span>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-muted-foreground italic">Base Unit</span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <Box className="w-3 h-3 text-muted-foreground" />
                                                <span className="text-sm font-semibold">{unit._count?.items || 0}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            {!unit.isSystem && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => handleEdit(unit)}
                                                    className={isDark ? 'hover:bg-[#3d4148] text-gray-400' : ''}
                                                >
                                                    <Settings2 className="w-4 h-4" />
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            </div>

            <Dialog open={showEdit} onOpenChange={setShowEdit}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136] text-white' : ''}>
                    <DialogHeader>
                        <DialogTitle>Edit Unit: {editingUnit?.name}</DialogTitle>
                        <DialogDescription>Configure conversion factors and metadata.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Name</label>
                                <Input
                                    value={editForm.name}
                                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium">Abbreviation</label>
                                <Input
                                    value={editForm.abbreviation}
                                    onChange={(e) => setEditForm({ ...editForm, abbreviation: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                        </div>

                        <div className="space-y-2 p-4 border rounded-lg bg-muted/20">
                            <div className="flex items-center gap-2 mb-2">
                                <ArrowRightLeft className="w-4 h-4 text-primary" />
                                <span className="text-sm font-bold">Conversion Rule</span>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs text-muted-foreground">Base Unit</label>
                                    <Select
                                        value={editForm.baseUnitId}
                                        onValueChange={(val) => setEditForm({ ...editForm, baseUnitId: val })}
                                    >
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">None (Self)</SelectItem>
                                            {baseUnits.map(u => (
                                                <SelectItem key={u.id} value={u.id}>{u.name} ({u.abbreviation})</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs text-muted-foreground">Multiplier</label>
                                    <Input
                                        type="number"
                                        step="any"
                                        value={editForm.conversionFactor}
                                        onChange={(e) => setEditForm({ ...editForm, conversionFactor: e.target.value })}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                            </div>
                            {editForm.baseUnitId !== 'none' && (
                                <p className="text-[10px] mt-2 text-primary/80 italic">
                                    Logical Result: 1 {editForm.abbreviation || editForm.name} = {editForm.conversionFactor} {units.find(u => u.id === editForm.baseUnitId)?.abbreviation}
                                </p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium">Description</label>
                            <Input
                                value={editForm.description}
                                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                placeholder="Industrial usage context..."
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowEdit(false)}>Cancel</Button>
                        <Button onClick={handleUpdate}>Save Changes</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
