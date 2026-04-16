
import { FileText, Users, Package, DollarSign, BarChart, Shield } from 'lucide-react';

export interface Permission {
  resource: string;
  action: string;
}

export interface TaskAction {
  action: string;
  label: string;
  description: string;
  variant?: 'default' | 'secondary' | 'outline';
}
export interface TaskGroup {
  resource: string;
  icon: any;
  description: string;
  actions: TaskAction[];
  route: string;
}

export const RESOURCE_CONFIG: Record<string, { route: string; icon: any; description: string }> = {
  invoice: { route: '/invoices', icon: FileText, description: 'Manage invoices and billing' },
  customer: { route: '/customers', icon: Users, description: 'Manage customer information' },
  product: { route: '/products', icon: Package, description: 'Manage product catalog' },
  transaction: { route: '/transactions', icon: DollarSign, description: 'View and manage transactions' },
  report: { route: '/reports', icon: BarChart, description: 'Access reports and analytics' },
  team: { route: '/teams', icon: Shield, description: 'Manage teams and permissions' },
};

export const ACTION_LABELS: Record<string, { label: string; description: string; variant?: 'default' | 'secondary' | 'outline' }> = {
  view: { label: 'View', description: 'View and browse', variant: 'outline' },
  create: { label: 'Create', description: 'Create new entries', variant: 'default' },
  edit: { label: 'Edit', description: 'Modify existing entries', variant: 'secondary' },
  delete: { label: 'Delete', description: 'Remove entries', variant: 'outline' },
  send: { label: 'Send', description: 'Send via email', variant: 'default' },
  download: { label: 'Download', description: 'Download files', variant: 'secondary' },
  update: { label: 'Update', description: 'Update information', variant: 'secondary' },
};

export function canPerform(permissions: Record<string, string[]>, resource: string, action: string): boolean {
  return permissions[resource]?.includes(action) || false;
}

export function getActionsFor(permissions: Record<string, string[]>, resource: string): string[] {
  return permissions[resource] || [];
}

export function getTaskList(permissions: Record<string, string[]>): TaskGroup[] {
  const taskGroups: TaskGroup[] = [];
  Object.entries(permissions).forEach(([resource, actions]) => {
    const config = RESOURCE_CONFIG[resource];
    if (!config || actions.length === 0) return;
    const taskActions = actions.map(action => ({
      action,
      label: ACTION_LABELS[action]?.label || action,
      description: ACTION_LABELS[action]?.description || `Perform ${action}`,
      variant: ACTION_LABELS[action]?.variant || 'default',
    }));
    taskGroups.push({
      resource,
      icon: config.icon,
      description: config.description,
      actions: taskActions,
      route: config.route,
    });
  });
  return taskGroups;
}

export function hasAccessTo(permissions: Record<string, string[]>, resource: string): boolean {
  return (permissions[resource]?.length || 0) > 0;
}

export function getPermissionCount(permissions: Record<string, string[]>, resource: string): number {
  return permissions[resource]?.length || 0;
}
