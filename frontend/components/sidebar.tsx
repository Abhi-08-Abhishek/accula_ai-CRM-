"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  FileText,
  Package,
  Users,
  BarChart3,
  LogOut,
  Building2,
  ChevronLeft,
  ChevronRight,
  Bell,
  Truck,
  Sparkles,
  TrendingUp,
  Receipt,
  CreditCard,
  ShoppingCart,
  ClipboardList,
  WalletCards,
  PieChart,
  FileCheck,
  FileMinus,
  Calculator,
  Settings,
  UserCircle,
  BookOpen,
  Clock,
  Repeat,
  ShoppingBag,
  Wallet,
  Timer,
  Activity,
  UserCheck,
  MessageSquare,
  FolderOpen,
  FileSignature,
  Brain,
  Landmark,
  Undo2,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import { Construction } from "lucide-react";
import { CompanyLogo } from "@/components/ui/CompanyLogo";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, logoutEmployee, user, employee, hasPermission, activeCompany } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [collapsed, setCollapsed] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const { toast } = useToast();

  // Zoho Books style navigation groups
  const navGroups = [
    {
      label: "Home",
      items: [
        { href: employee ? "/employee/dashboard" : "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: null as null | string | { resource: string; action: string } },
      ]
    },
    {
      label: "Sales",
      items: [
        { href: "/customers", label: "Customers", icon: Users, permission: { resource: 'customer', action: 'view' } as { resource: string; action: string } },
        { href: "/invoices", label: "Invoices", icon: FileText, permission: { resource: 'invoice', action: 'view' } as { resource: string; action: string } },
        { href: "/recurring-invoices", label: "Recurring Invoices", icon: Repeat, permission: { resource: 'recurringInvoice', action: 'view' } as { resource: string; action: string } },
        { href: "/estimates", label: "Estimates", icon: FileCheck, permission: { resource: 'estimate', action: 'view' } as { resource: string; action: string } },
        { href: "/credit-notes", label: "Credit Notes", icon: FileMinus, permission: { resource: 'creditNote', action: 'view' } as { resource: string; action: string } },
        { href: "/sales-orders", label: "Sales Orders", icon: ShoppingBag, permission: { resource: 'salesOrder', action: 'view' } as { resource: string; action: string } },
      ]
    },
    {
      label: "Purchases",
      items: [
        { href: "/vendors", label: "Vendors", icon: Truck, permission: { resource: 'vendor', action: 'view' } as { resource: string; action: string } },
        { href: "/bills", label: "Bills", icon: WalletCards, permission: { resource: 'bill', action: 'view' } as { resource: string; action: string } },
        { href: "/expenses", label: "Expenses", icon: Receipt, permission: { resource: 'expense', action: 'view' } as { resource: string; action: string } },
        { href: "/purchase-orders", label: "Purchase Orders", icon: ClipboardList, permission: { resource: 'purchaseOrder', action: 'view' } as { resource: string; action: string } },
        { href: "/purchase-quotations", label: "Purchase Quotations", icon: FileSignature, permission: { resource: 'purchaseQuotation', action: 'view' } as { resource: string; action: string } },
        { href: "/brokers", label: "Brokers", icon: Users, permission: { resource: 'broker', action: 'view' } as { resource: string; action: string } },
      ]
    },

    {
      label: "Inventory",
      items: [
        { href: "/products", label: "Products", icon: Package, permission: { resource: 'product', action: 'view' } as { resource: string; action: string } },
        { href: "/logistics", label: "Logistics", icon: Activity, permission: { resource: 'logistics', action: 'view' } as { resource: string; action: string }, disabled: false },
      ]
    },
    {
      label: "Banking",
      items: [
        { href: "/banking", label: "Banking", icon: Landmark, permission: { resource: 'banking', action: 'view' } as { resource: string; action: string } },
      ]
    },
    {
      label: "Reports",
      items: [
        { href: "/reports", label: "Reports", icon: PieChart, permission: { resource: 'report', action: 'view' } as { resource: string; action: string } },
      ]
    },
    {
      label: "Support",
      items: [
        { href: "/tickets", label: "Tickets", icon: MessageSquare, permission: { resource: 'ticket', action: 'view' } as { resource: string; action: string } },
        { href: "/contracts", label: "Contracts", icon: FileSignature, permission: { resource: 'contract', action: 'view' } as { resource: string; action: string } },
        { href: "/documents", label: "Documents", icon: FolderOpen, permission: { resource: 'document', action: 'view' } as { resource: string; action: string } },
        { href: "/payments", label: "Payments", icon: CreditCard, permission: { resource: 'payment', action: 'view' } as { resource: string; action: string } },
      ]
    },
    {
      label: "Finance",
      items: [
        { href: "/finance/journal-vouchers", label: "Journal Vouchers", icon: BookOpen, permission: null },
        { href: "/finance/accounts", label: "Chart of Accounts", icon: Landmark, permission: null },
        { href: "/finance/debit-notes", label: "Debit Notes", icon: Undo2, permission: null },
        { href: "/finance/proforma-invoices", label: "Pro-forma Invoices", icon: FileCheck, permission: null },
        { href: "/finance/tds-report", label: "TDS Report", icon: Calculator, permission: null },
        { href: "/finance/tcs-report", label: "TCS Report", icon: Calculator, permission: null },
        { href: "/finance/gst-report", label: "GST Filing", icon: Sparkles, badge: "AI", permission: null },
        { href: "/budgets", label: "Budgets", icon: Wallet, permission: { resource: 'budget', action: 'view' } as { resource: string; action: string } },
        { href: "/time-tracking", label: "Time Tracking", icon: Timer, permission: { resource: 'timeTracking', action: 'view' } as { resource: string; action: string } },
      ]
    },

    {
      label: "Settings",
      items: [
        { href: "/teams", label: "Teams", icon: UserCircle, permission: 'admin' as string },
        { href: "/reminders", label: "Reminders", icon: Clock, permission: 'admin' as string },
        { href: "/activity-log", label: "Activity Log", icon: TrendingUp, permission: 'admin' as string },
        { href: "/companies/company", label: "Company", icon: Building2, permission: 'admin' as string },
        { href: "/import", label: "Import Data", icon: Sparkles, permission: 'admin' as string },
      ]
    },
  ];

  // Filter items based on permissions
  const filteredGroups = navGroups.map(group => ({
    ...group,
    items: group.items.filter(item => {
      if (!employee) return true;  // Admin sees all
      if (item.permission === 'admin') return false;  // Employees can't see admin items
      if (!item.permission) return true;  // No permission required
      if (typeof item.permission === 'string') return false;
      return hasPermission(item.permission.resource, item.permission.action);
    })
  })).filter(group => group.items.length > 0);

  const handleLogout = async () => {
    if (employee) {
      await logoutEmployee();
      router.push("/employee/login");
    } else {
      await logout();
      router.push("/");
    }
  };

  return (
    <motion.div
      animate={{ width: collapsed ? 64 : 220 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={cn(
        "h-screen flex flex-col border-r",
        isDark
          ? "bg-[#1a1d21] border-[#2d3136]"
          : "bg-white border-gray-200"
      )}
    >
      {/* Logo Section */}
      <div className={cn(
        "h-14 px-3 flex items-center justify-between border-b",
        isDark ? "border-[#2d3136]" : "border-gray-100"
      )}>
        <div className="flex items-center gap-2">
          <CompanyLogo
            logoUrl={activeCompany?.logoUrl}
            companyName={activeCompany?.name || 'Accula'}
            size="md"
            rounded="lg"
          />
          <AnimatePresence>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className={cn(
                  "font-bold text-lg whitespace-nowrap overflow-hidden tracking-tight",
                  isDark ? "text-white" : "text-gray-900"
                )}
              >
                {activeCompany?.name || 'Accula'}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-1">

          <Button
            size="icon"
            variant="ghost"
            className={cn(
              "h-6 w-6 rounded flex-shrink-0",
              isDark ? "text-gray-500 hover:text-white hover:bg-[#2d3136]" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"
            )}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-2 px-2">
        {filteredGroups.map((group, groupIndex) => (
          <div key={group.label} className={cn(groupIndex > 0 && "mt-3")}>
            {/* Section Label */}
            <AnimatePresence>
              {!collapsed && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className={cn(
                    "px-2 mb-1 text-[10px] font-semibold uppercase tracking-widest",
                    isDark ? "text-gray-600" : "text-gray-400"
                  )}
                >
                  {group.label}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Nav Items */}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                const isDisabled = (item as any).disabled;

                const handleClick = (e: React.MouseEvent) => {
                  if (isDisabled) {
                    e.preventDefault();
                    toast({
                      title: "🚧 Under Construction",
                      description: `${item.label} is coming soon! This feature is being developed.`,
                      duration: 3000,
                    });
                  }
                };

                return (
                  <Link
                    key={item.href}
                    href={isDisabled ? "#" : item.href}
                    onClick={handleClick}
                    className={cn(
                      "group flex items-center gap-2 px-2 py-1.5 rounded-md transition-all duration-150 relative",
                      collapsed && "justify-center px-0",
                      isDisabled
                        ? isDark
                          ? "text-gray-600 cursor-not-allowed opacity-60"
                          : "text-gray-400 cursor-not-allowed opacity-60"
                        : isActive
                          ? isDark
                            ? "bg-blue-600/15 text-blue-400"
                            : "bg-blue-50 text-blue-600"
                          : isDark
                            ? "text-gray-400 hover:text-gray-200 hover:bg-[#252830]"
                            : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    {/* Active indicator */}
                    {isActive && !isDisabled && (
                      <motion.div
                        layoutId="activeNav"
                        className={cn(
                          "absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-4 rounded-r",
                          "bg-blue-600"
                        )}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                      />
                    )}

                    {/* Icon */}
                    <Icon className={cn(
                      "w-4 h-4 flex-shrink-0",
                      isDisabled
                        ? ""
                        : isActive && (isDark ? "text-blue-400" : "text-blue-600")
                    )} />

                    {/* Label */}
                    <AnimatePresence>
                      {!collapsed && (
                        <motion.span
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "auto" }}
                          exit={{ opacity: 0, width: 0 }}
                          className="text-[13px] font-medium whitespace-nowrap overflow-hidden flex-1"
                        >
                          {item.label}
                        </motion.span>
                      )}
                    </AnimatePresence>

                    {/* AI Badge */}
                    {!collapsed && (item as any).badge === "AI" && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="px-1 py-0.5 rounded text-[9px] font-bold bg-gradient-to-r from-violet-500 to-purple-500 text-white"
                      >
                        AI
                      </motion.span>
                    )}

                    {/* Coming Soon Badge for disabled items */}
                    {!collapsed && isDisabled && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className={cn(
                          "px-1 py-0.5 rounded text-[9px] font-bold",
                          isDark ? "bg-yellow-500/20 text-yellow-400" : "bg-yellow-100 text-yellow-700"
                        )}
                      >
                        Soon
                      </motion.span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Section */}
      <div className={cn(
        "border-t p-2",
        isDark ? "border-[#2d3136]" : "border-gray-100"
      )}>
        {/* User Info */}
        <div className={cn(
          "flex items-center gap-2 px-2 py-1.5 mb-1 rounded-md",
          isDark ? "bg-[#252830]" : "bg-gray-50",
          collapsed && "justify-center"
        )}>
          {(user?.profileImageUrl || employee?.profileImageUrl) && !avatarError ? (
            <img
              src={user?.profileImageUrl || employee?.profileImageUrl}
              alt={user?.name || employee?.name || 'User'}
              className="w-7 h-7 rounded-full object-cover border-2 border-blue-500/20"
              onError={() => setAvatarError(true)}
            />
          ) : (
            <div className={cn(
              "w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0",
              isDark ? "bg-blue-600 text-white" : "bg-blue-100 text-blue-600"
            )}>
              {(user?.name || employee?.name || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className="flex-1 min-w-0 overflow-hidden"
              >
                <p className={cn(
                  "text-[13px] font-medium truncate",
                  isDark ? "text-white" : "text-gray-900"
                )}>
                  {user?.name || employee?.name || 'User'}
                </p>
                <p className={cn(
                  "text-[10px] truncate",
                  isDark ? "text-gray-500" : "text-gray-400"
                )}>
                  {employee ? 'Employee' : 'Admin'}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Logout Button */}
        <Button
          variant="ghost"
          onClick={handleLogout}
          className={cn(
            "w-full flex items-center gap-2 justify-start py-1.5 px-2 rounded-md text-red-500 h-auto",
            collapsed && "justify-center px-0",
            isDark
              ? "hover:bg-red-500/10 hover:text-red-400"
              : "hover:bg-red-50 hover:text-red-600"
          )}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          <AnimatePresence>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className="text-[13px] font-medium whitespace-nowrap overflow-hidden"
              >
                Logout
              </motion.span>
            )}
          </AnimatePresence>
        </Button>
      </div>
    </motion.div>
  );
}
