// "use client";

// import React, { useEffect, useState } from "react";
// import {
//     Card,
//     CardContent,
//     CardHeader,
//     CardTitle,
//     CardDescription
// } from "@/components/ui/card";
// import { Input } from "@/components/ui/input";
// import { Label } from "@/components/ui/label";
// import { Button } from "@/components/ui/button";
// import { Badge } from "@/components/ui/badge";
// import { reportApi } from "@/lib/api-client";
// import { useToast } from "@/components/ui/use-toast";
// import {
//     Save,
//     RefreshCw,
//     Users,
//     Truck,
//     Clock,
//     ShieldCheck,
//     Zap
// } from "lucide-react";
// import { cn } from "@/lib/utils";

// interface ReportingSettingsProps {
//     isDark: boolean;
// }

// export function ReportingSettings({ isDark }: ReportingSettingsProps) {
//     const [prefs, setPrefs] = useState<any>(null);
//     const [loading, setLoading] = useState(true);
//     const [saving, setSaving] = useState(false);
//     const { toast } = useToast();

//     const fetchPrefs = async () => {
//         try {
//             setLoading(true);
//             const res = await reportApi.getPreferences();
//             if (res.data.success) {
//                 setPrefs(res.data.data);
//             }
//         } catch (err) {
//             toast({
//                 title: "Error",
//                 description: "Failed to fetch reporting preferences",
//                 variant: "destructive",
//             });
//         } finally {
//             setLoading(false);
//         }
//     };

//     useEffect(() => {
//         fetchPrefs();
//     }, []);

//     const handleSave = async () => {
//         try {
//             setSaving(true);
//             const res = await reportApi.updatePreferences(prefs);
//             if (res.data.success) {
//                 toast({
//                     title: "Success",
//                     description: "Reporting preferences updated successfully",
//                 });
//                 setPrefs(res.data.data);
//             }
//         } catch (err) {
//             toast({
//                 title: "Error",
//                 description: "Failed to update reporting preferences",
//                 variant: "destructive",
//             });
//         } finally {
//             setSaving(false);
//         }
//     };

//     const handleChange = (field: string, value: any) => {
//         setPrefs((prev: any) => ({ ...prev, [field]: value }));
//     };

//     if (loading || !prefs) {
//         return (
//             <div className="flex items-center justify-center h-64">
//                 <div className="flex flex-col items-center gap-4">
//                     <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
//                     <p className="text-sm text-gray-400">Loading configurations...</p>
//                 </div>
//             </div>
//         );
//     }

//     return (
//         <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
//             <div className="flex items-center justify-between">
//                 <div>
//                     <h2 className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
//                         Reporting Configuration
//                     </h2>
//                     <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
//                         Industrialize your business intelligence by fine-tuning segmentation and scoring logic.
//                     </p>
//                 </div>
//                 <Button
//                     onClick={handleSave}
//                     disabled={saving}
//                     className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20"
//                 >
//                     {saving ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
//                     Save Changes
//                 </Button>
//             </div>

//             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//                 {/* Customer Segmentation */}
//                 <Card className={cn("border shadow-sm overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white")}>
//                     <div className="h-1 bg-blue-500" />
//                     <CardHeader>
//                         <div className="flex items-center gap-3">
//                             <div className="p-2 rounded-lg bg-blue-500/10">
//                                 <Users className="w-5 h-5 text-blue-500" />
//                             </div>
//                             <div>
//                                 <CardTitle className={isDark ? "text-white" : ""}>Customer Segmentation</CardTitle>
//                                 <CardDescription>Define Lifetime Value (LTV) thresholds for auto-grouping.</CardDescription>
//                             </div>
//                         </div>
//                     </CardHeader>
//                     <CardContent className="space-y-4">
//                         <div className="space-y-2">
//                             <Label>VIP Threshold (LTV)</Label>
//                             <Input
//                                 type="number"
//                                 value={prefs.ltvVipThreshold}
//                                 onChange={(e) => handleChange('ltvVipThreshold', e.target.value)}
//                                 className={isDark ? "bg-[#1a1c1e] border-[#2d3136] text-white" : ""}
//                             />
//                         </div>
//                         <div className="space-y-2">
//                             <Label>Premium Threshold (LTV)</Label>
//                             <Input
//                                 type="number"
//                                 value={prefs.ltvPremiumThreshold}
//                                 onChange={(e) => handleChange('ltvPremiumThreshold', e.target.value)}
//                                 className={isDark ? "bg-[#1a1c1e] border-[#2d3136] text-white" : ""}
//                             />
//                         </div>
//                         <div className="space-y-2">
//                             <Label>Regular Threshold (LTV)</Label>
//                             <Input
//                                 type="number"
//                                 value={prefs.ltvRegularThreshold}
//                                 onChange={(e) => handleChange('ltvRegularThreshold', e.target.value)}
//                                 className={isDark ? "bg-[#1a1c1e] border-[#2d3136] text-white" : ""}
//                             />
//                         </div>
//                     </CardContent>
//                 </Card>

//                 {/* Vendor Scoring */}
//                 <Card className={cn("border shadow-sm overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white")}>
//                     <div className="h-1 bg-amber-500" />
//                     <CardHeader>
//                         <div className="flex items-center gap-3">
//                             <div className="p-2 rounded-lg bg-amber-500/10">
//                                 <Truck className="w-5 h-5 text-amber-500" />
//                             </div>
//                             <div>
//                                 <CardTitle className={isDark ? "text-white" : ""}>Vendor Intelligence</CardTitle>
//                                 <CardDescription>Configure reliability scoring and supply risk baselines.</CardDescription>
//                             </div>
//                         </div>
//                     </CardHeader>
//                     <CardContent className="space-y-4">
//                         <div className="space-y-2">
//                             <Label>Late Delivery Deduction (Points)</Label>
//                             <Input
//                                 type="number"
//                                 value={prefs.reliabilityScoreDeduction}
//                                 onChange={(e) => handleChange('reliabilityScoreDeduction', e.target.value)}
//                                 className={isDark ? "bg-[#1a1c1e] border-[#2d3136] text-white" : ""}
//                             />
//                         </div>
//                         <div className="space-y-2">
//                             <Label>Supply Risk Baseline (0.0 - 1.0)</Label>
//                             <Input
//                                 type="number"
//                                 step="0.1"
//                                 min="0"
//                                 max="1"
//                                 value={prefs.supplyRiskBaseline}
//                                 onChange={(e) => handleChange('supplyRiskBaseline', e.target.value)}
//                                 className={isDark ? "bg-[#1a1c1e] border-[#2d3136] text-white" : ""}
//                             />
//                         </div>
//                     </CardContent>
//                 </Card>

//                 {/* Performance & Pre-aggregation */}
//                 <Card className={cn("border shadow-sm overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white")}>
//                     <div className="h-1 bg-purple-500" />
//                     <CardHeader>
//                         <div className="flex items-center gap-3">
//                             <div className="p-2 rounded-lg bg-purple-500/10">
//                                 <Zap className="w-5 h-5 text-purple-500" />
//                             </div>
//                             <div>
//                                 <CardTitle className={isDark ? "text-white" : ""}>Performance Optimization</CardTitle>
//                                 <CardDescription>Reporting snapshots and pre-aggregation status.</CardDescription>
//                             </div>
//                         </div>
//                     </CardHeader>
//                     <CardContent className="space-y-4">
//                         <div className="flex items-center justify-between p-3 rounded-lg bg-blue-500/5 border border-blue-500/10">
//                             <div className="flex items-center gap-3">
//                                 <ShieldCheck className="w-5 h-5 text-blue-500" />
//                                 <span className={cn("text-sm font-medium", isDark ? "text-gray-200" : "text-gray-700")}>
//                                     Pre-aggregation Engine
//                                 </span>
//                             </div>
//                             <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">Active</Badge>
//                         </div>
//                         <p className="text-xs text-gray-400 italic">
//                             * The engine automatically snapshots your financial KPIs daily for instant loading.
//                         </p>
//                     </CardContent>
//                 </Card>

//                 {/* Aging Definition */}
//                 <Card className={cn("border shadow-sm overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white")}>
//                     <div className="h-1 bg-rose-500" />
//                     <CardHeader>
//                         <div className="flex items-center gap-3">
//                             <div className="p-2 rounded-lg bg-rose-500/10">
//                                 <Clock className="w-5 h-5 text-rose-500" />
//                             </div>
//                             <div>
//                                 <CardTitle className={isDark ? "text-white" : ""}>Aging Definitions</CardTitle>
//                                 <CardDescription>Customize aging buckets (Comma separated days).</CardDescription>
//                             </div>
//                         </div>
//                     </CardHeader>
//                     <CardContent className="space-y-4">
//                         <div className="space-y-2">
//                             <Label>Buckets (e.g., 30, 60, 90)</Label>
//                             <Input
//                                 type="text"
//                                 value={Array.isArray(prefs.agingBuckets) ? prefs.agingBuckets.join(", ") : prefs.agingBuckets}
//                                 onChange={(e) => handleChange('agingBuckets', e.target.value.split(",").map((s: string) => parseInt(s.trim())))}
//                                 className={isDark ? "bg-[#1a1c1e] border-[#2d3136] text-white" : ""}
//                             />
//                         </div>
//                     </CardContent>
//                 </Card>
//             </div>
//         </div>
//     );
// }
