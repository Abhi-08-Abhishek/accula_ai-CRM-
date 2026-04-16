



// src/components/TeamPermissions.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';

export interface Permission {
  resource: string;
  action: string;
}

interface TeamPermissionsProps {
  teamId: string;
  initialPermissions?: Permission[];
  onSave?: (permissions: Permission[]) => void;
}

export default function TeamPermissions({ teamId, initialPermissions = [], onSave }: TeamPermissionsProps) {
  const [permissions, setPermissions] = useState<Permission[]>(initialPermissions);
  const [resourceInput, setResourceInput] = useState('');
  const [actionInput, setActionInput] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setPermissions(initialPermissions || []);
  }, [initialPermissions]);

  const addPermission = () => {
    const resource = resourceInput.trim().toLowerCase();
    const action = actionInput.trim().toLowerCase();

    if (!resource || !action) {
      toast({ title: 'Error', description: 'Resource and action are required', variant: 'destructive' });
      return;
    }

    const exists = permissions.some(p => p.resource === resource && p.action === action);
    if (exists) {
      toast({ title: 'Error', description: 'Permission already exists', variant: 'destructive' });
      return;
    }

    setPermissions(prev => [...prev, { resource, action }]);
    setResourceInput('');
    setActionInput('');
  };

  const removePermission = (index: number) => {
    setPermissions(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!teamId) return;
    setLoading(true);
    try {
      onSave && onSave(permissions);
      toast({ title: 'Success', description: 'Permissions saved' });
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to save permissions', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Team Permissions</CardTitle>
        <CardDescription>Manage access permissions for this team</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>Resource</Label>
            <Input value={resourceInput} onChange={e => setResourceInput(e.target.value)} placeholder="invoice, customer" />
          </div>

          <div className="space-y-2">
            <Label>Action</Label>
            <Input value={actionInput} onChange={e => setActionInput(e.target.value)} placeholder="view, create" />
          </div>

          <div className="flex items-end">
            <Button variant="secondary" onClick={addPermission}>Add</Button>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">Current Permissions</h3>

          {permissions.length === 0 ? (
            <p className="text-gray-500">No permissions</p>
          ) : (
            <div className="space-y-2">
              {permissions.map((p, i) => (
                <div key={i} className="flex items-center justify-between p-2 border rounded">
                  <div>
                    <span className="font-medium capitalize">{p.resource}</span>
                    <span className="mx-2">:</span>
                    <span className="capitalize">{p.action}</span>
                  </div>

                  <Button variant="destructive" size="sm" onClick={() => removePermission(i)}>Remove</Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={loading}>{loading ? 'Saving...' : 'Save'}</Button>
        </div>
      </CardContent>
    </Card>
  );
}
