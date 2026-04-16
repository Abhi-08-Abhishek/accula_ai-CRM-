"use client";

import React, { useEffect, useState } from 'react';
import { Check, ChevronsUpDown, Plus, Loader2, Settings2, Trash2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { unitApi } from "@/lib/api-client";
import { useToast } from "@/components/ui/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";

interface UnitSelectProps {
    value?: string;
    onValueChange: (value: string, name: string) => void;
    isDark?: boolean;
}

const UnitSelect: React.FC<UnitSelectProps> = ({ value, onValueChange, isDark }) => {
    const [units, setUnits] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [open, setOpen] = useState(false);
    const [showNewUnit, setShowNewUnit] = useState(false);
    const [showManage, setShowManage] = useState(false);
    const [newUnitName, setNewUnitName] = useState('');
    const [newUnitAbbr, setNewUnitAbbr] = useState('');
    const [creating, setCreating] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const { toast } = useToast();

    useEffect(() => {
        fetchUnits();
    }, []);

    const fetchUnits = async () => {
        try {
            setLoading(true);
            const res = await unitApi.getAll();
            setUnits(res.data.units || []);
        } catch (err) {
            console.error("Failed to fetch units", err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateUnit = async () => {
        if (!newUnitName.trim()) return;
        try {
            setCreating(true);
            const res = await unitApi.create({
                name: newUnitName.trim(),
                abbreviation: newUnitAbbr.trim()
            });
            const newUnit = res.data.unit;
            if (newUnit) {
                setUnits([...units, newUnit]);
                onValueChange(newUnit.id, newUnit.name);
                setShowNewUnit(false);
                setNewUnitName('');
                setNewUnitAbbr('');
                setOpen(false);
                toast({ title: 'Unit created successfully' });
            }
        } catch (e: any) {
            toast({
                title: 'Error',
                description: e.response?.data?.message || 'Failed to create unit',
                variant: 'destructive'
            });
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteUnit = async (id: string) => {
        try {
            setDeletingId(id);
            await unitApi.delete(id);
            setUnits(units.filter(u => u.id !== id));
            if (value === id) {
                onValueChange('', '');
            }
            toast({ title: 'Unit deleted successfully' });
        } catch (e: any) {
            toast({
                title: 'Error',
                description: e.response?.data?.message || 'Failed to delete unit',
                variant: 'destructive'
            });
        } finally {
            setDeletingId(null);
        }
    };

    const selectedUnit = units.find(u => u.id === value);
    const systemUnits = units.filter(u => u.isSystem);
    const customUnits = units.filter(u => !u.isSystem);

    return (
        <div className="flex gap-2 items-center w-full">
            <div className="flex-1 overflow-hidden">
                <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            role="combobox"
                            aria-expanded={open}
                            className={cn(
                                "w-full justify-between font-normal h-10",
                                isDark
                                    ? 'bg-[#2d3136] border-[#3d4148] text-white hover:bg-[#34393e]'
                                    : 'bg-white border-gray-300 text-gray-900 hover:bg-gray-50',
                                !value && (isDark ? "text-gray-400" : "text-gray-500")
                            )}
                        >
                            <span className="truncate">
                                {selectedUnit ? `${selectedUnit.name} ${selectedUnit.abbreviation ? `(${selectedUnit.abbreviation})` : ''}` : "Select unit..."}
                            </span>
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        className={cn(
                            "p-0 w-[var(--radix-popover-trigger-width)]",
                            isDark
                                ? 'bg-[#232629] border-[#3d4148]'
                                : 'bg-white border-gray-200 shadow-lg'
                        )}
                    >
                        <Command className={isDark ? 'bg-[#232629]' : 'bg-white'}>
                            <CommandInput
                                placeholder="Search unit..."
                                className={cn(
                                    "h-9",
                                    isDark ? 'text-white' : 'text-gray-900'
                                )}
                            />
                            <CommandList className="max-h-[300px] overflow-y-auto">
                                <CommandEmpty className={isDark ? 'text-gray-400' : 'text-gray-600'}>
                                    No unit found.
                                </CommandEmpty>
                                <CommandGroup
                                    heading="Standard Units"
                                    className={isDark ? '[&_[cmdk-group-heading]]:text-gray-400' : '[&_[cmdk-group-heading]]:text-gray-600'}
                                >
                                    {systemUnits.map((u) => (
                                        <CommandItem
                                            key={u.id}
                                            value={`${u.name} ${u.abbreviation || ''}`}
                                            onSelect={() => {
                                                onValueChange(u.id, u.name);
                                                setOpen(false);
                                            }}
                                            className={cn(
                                                "cursor-pointer px-3 py-2",
                                                isDark
                                                    ? 'text-gray-100 hover:!bg-[#3d4148] aria-selected:!bg-[#3d4148]'
                                                    : 'text-gray-900 hover:!bg-blue-50 aria-selected:!bg-blue-50'
                                            )}
                                        >
                                            <Check
                                                className={cn(
                                                    "mr-2 h-4 w-4",
                                                    isDark ? 'text-blue-400' : 'text-blue-600',
                                                    value === u.id ? "opacity-100" : "opacity-0"
                                                )}
                                            />
                                            <span className={isDark ? 'text-gray-100' : 'text-gray-900'}>
                                                {u.name} {u.abbreviation ? `(${u.abbreviation})` : ''}
                                            </span>
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                                {customUnits.length > 0 && (
                                    <CommandGroup
                                        heading="Custom Units"
                                        className={isDark ? '[&_[cmdk-group-heading]]:text-gray-400' : '[&_[cmdk-group-heading]]:text-gray-600'}
                                    >
                                        {customUnits.map((u) => (
                                            <CommandItem
                                                key={u.id}
                                                value={`${u.name} ${u.abbreviation || ''}`}
                                                onSelect={() => {
                                                    onValueChange(u.id, u.name);
                                                    setOpen(false);
                                                }}
                                                className={cn(
                                                    "cursor-pointer px-3 py-2",
                                                    isDark
                                                        ? 'text-gray-100 hover:!bg-[#3d4148] aria-selected:!bg-[#3d4148]'
                                                        : 'text-gray-900 hover:!bg-blue-50 aria-selected:!bg-blue-50'
                                                )}
                                            >
                                                <Check
                                                    className={cn(
                                                        "mr-2 h-4 w-4",
                                                        isDark ? 'text-blue-400' : 'text-blue-600',
                                                        value === u.id ? "opacity-100" : "opacity-0"
                                                    )}
                                                />
                                                <span className={isDark ? 'text-gray-100' : 'text-gray-900'}>
                                                    {u.name} {u.abbreviation ? `(${u.abbreviation})` : ''}
                                                </span>
                                            </CommandItem>
                                        ))}
                                    </CommandGroup>
                                )}
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>
            </div>

            <div className="flex gap-1 shrink-0">
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className={cn("h-10 w-10", isDark ? 'border-[#3d4148] hover:bg-[#34393e]' : '')}
                    onClick={() => setShowNewUnit(true)}
                    title="Add New Unit"
                >
                    <Plus className="h-4 w-4" />
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className={cn("h-10 w-10", isDark ? 'border-[#3d4148] hover:bg-[#34393e]' : '')}
                    onClick={() => setShowManage(true)}
                    title="Manage Units"
                >
                    <Settings2 className="h-4 w-4" />
                </Button>
            </div>

            {/* New Unit Dialog */}
            <Dialog open={showNewUnit} onOpenChange={setShowNewUnit}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#3d4148] text-white' : ''}>
                    <DialogHeader>
                        <DialogTitle>Add New Unit</DialogTitle>
                        <DialogDescription>Create a custom unit for your products.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Unit Name</label>
                            <Input
                                placeholder="e.g. Kilogram"
                                value={newUnitName}
                                onChange={(e) => setNewUnitName(e.target.value)}
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Abbreviation</label>
                            <Input
                                placeholder="e.g. kg"
                                value={newUnitAbbr}
                                onChange={(e) => setNewUnitAbbr(e.target.value)}
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowNewUnit(false)}>Cancel</Button>
                        <Button onClick={handleCreateUnit} disabled={creating || !newUnitName}>
                            {creating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Create Unit
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Manage Units Dialog */}
            <Dialog open={showManage} onOpenChange={setShowManage}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#3d4148] text-white' : ''}>
                    <DialogHeader>
                        <DialogTitle>Manage Custom Units</DialogTitle>
                        <DialogDescription>
                            View and delete your custom defined units.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                        {customUnits.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                                <p className="text-sm">No custom units found.</p>
                            </div>
                        ) : (
                            customUnits.map(u => (
                                <div key={u.id} className="flex items-center justify-between p-3 border rounded-lg group hover:bg-muted/30 transition-colors">
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium text-sm truncate">{u.name}</p>
                                        <p className="text-xs text-muted-foreground truncate">{u.abbreviation || 'No abbreviation'}</p>
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="text-destructive group-hover:opacity-100 transition-opacity h-8 w-8"
                                        onClick={() => handleDeleteUnit(u.id)}
                                        disabled={deletingId === u.id}
                                    >
                                        {deletingId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                    </Button>
                                </div>
                            ))
                        )}
                    </div>

                    <DialogFooter>
                        <Button variant="outline" className="w-full sm:w-auto" onClick={() => setShowManage(false)}>Close</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default UnitSelect;
