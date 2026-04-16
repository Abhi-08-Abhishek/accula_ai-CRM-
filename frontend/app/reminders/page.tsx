"use client";

import { useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { CompanySwitcher } from "@/components/company-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppDispatch } from "@/store/hooks";
import {
  fetchPendingReminders,
  fetchAvailablePatterns,
} from "@/store/slices/reminderSlice";
import { fetchInvoices } from "@/store/slices/invoiceSlice";
import {
  ReminderAnalyticsDashboard,
  EscalationWorkflowManager,
  MultiEntityReminderDashboard,
  AutomationSettings,
  DeepScanAction,
  ReminderManager
} from "@/components/reminder";

export default function RemindersPage() {
  const { user, employee, activeCompany, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!authLoading && !user && !employee) {
      router.push("/login");
    }
  }, [user, employee, authLoading, router]);

  useEffect(() => {
    if ((user || employee) && activeCompany) {
      dispatch(fetchInvoices({}));
      dispatch(fetchAvailablePatterns());
      dispatch(fetchPendingReminders({}));
    }
  }, [user, employee, activeCompany, dispatch]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-[#1a1d21]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Restoring Workspace...</p>
        </div>
      </div>
    );
  }

  if (!user && !employee) return null;

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center gap-4">
            <h1 className={`text-lg font-black tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>Reminders</h1>
            <span className={`text-[10px] h-5 px-2 flex items-center rounded-full font-bold uppercase ${isDark ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>Enterprise Control</span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <CompanySwitcher />
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {!activeCompany ? (
            <Card className="border-dashed">
              <CardContent className="p-12 text-center">
                <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CompanySwitcher />
                </div>
                <h3 className="text-lg font-bold mb-2">Company Context Required</h3>
                <p className="text-sm text-gray-500 max-w-xs mx-auto mb-6">
                  Please select a company to manage and trigger automated payment reminders.
                </p>
                <Button onClick={() => router.push("/companies/new")} className="bg-blue-600">
                  Create New Entity
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Professional Deep Scan Action */}
              <DeepScanAction />

              <Tabs defaultValue="manage" className="space-y-8">
                <TabsList className="bg-white/40 dark:bg-black/20 backdrop-blur-md p-1 rounded-xl inline-flex border border-white/20">
                  <TabsTrigger value="manage" className="px-6 py-2 rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">Command</TabsTrigger>
                  <TabsTrigger value="analytics" className="px-6 py-2 rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">Analytics</TabsTrigger>
                  <TabsTrigger value="escalation" className="px-6 py-2 rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">Escalation</TabsTrigger>
                  <TabsTrigger value="settings" className="px-6 py-2 rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">Rules</TabsTrigger>
                  <TabsTrigger value="all" className="px-6 py-2 rounded-lg data-[state=active]:bg-blue-600 data-[state=active]:text-white transition-all">Consolidated</TabsTrigger>
                </TabsList>

                <TabsContent value="manage" className="space-y-6 focus-visible:outline-none">
                  <ReminderManager />
                </TabsContent>

                <TabsContent value="analytics" className="space-y-6 focus-visible:outline-none">
                  <ReminderAnalyticsDashboard />
                </TabsContent>

                <TabsContent value="escalation" className="space-y-6 focus-visible:outline-none">
                  <EscalationWorkflowManager />
                </TabsContent>

                <TabsContent value="settings" className="space-y-6 focus-visible:outline-none">
                  <AutomationSettings />
                </TabsContent>

                <TabsContent value="all" className="space-y-6 focus-visible:outline-none">
                  <MultiEntityReminderDashboard />
                </TabsContent>
              </Tabs>
            </>
          )}
        </main>
      </div>
      <ChatWidget />
    </div>
  );
}
