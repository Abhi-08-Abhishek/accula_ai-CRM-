// components/ai-chat/ChatChart.tsx
'use client';

import React from 'react';
import {
    BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
    AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
    Treemap
} from 'recharts';

export interface ChartData {
    label: string;
    value: number;
    color?: string;
    isForecast?: boolean;
    children?: ChartData[];
    row?: string;
    col?: string;
}

interface ChatChartProps {
    type: 'bar' | 'line' | 'pie' | 'area' | 'treemap' | 'radar' | 'heatmap';
    data: any[];
    keys?: string[];
    title?: string;
    insight?: string;
    onItemClick?: (query: string) => void;
}

const COLORS = ['#4F46E5', '#7C3AED', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#06B6D4'];

export default function ChatChart({ type, data, keys = ['value'], title, insight, onItemClick }: ChatChartProps) {
    if (!data || data.length === 0) return <></>;

    const renderChart = () => {
        const handleClick = (data: any) => {
            if (onItemClick && data.drillDown) {
                onItemClick(data.drillDown);
            }
        };

        switch (type) {
            case 'bar':
                return (
                    <BarChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280' }} />
                        <Tooltip
                            cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                        />
                        {keys.map((key, kIdx) => (
                            <Bar
                                key={key}
                                dataKey={key}
                                radius={[4, 4, 0, 0]}
                                onClick={(entry) => handleClick(entry)}
                                className="cursor-pointer"
                            >
                                {data.map((entry, index) => (
                                    <Cell
                                        key={`cell-${index}`}
                                        fill={entry.isForecast ? '#9CA3AF' : COLORS[kIdx % COLORS.length]}
                                        fillOpacity={0.8}
                                    />
                                ))}
                            </Bar>
                        ))}
                    </BarChart>
                );

            case 'line':
                return (
                    <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280' }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                        {keys.map((key, kIdx) => (
                            <Line
                                key={key}
                                type="monotone"
                                dataKey={key}
                                stroke={COLORS[kIdx % COLORS.length]}
                                strokeWidth={3}
                                dot={(props: any) => {
                                    const { cx, cy, payload } = props;
                                    return (
                                        <circle
                                            cx={cx} cy={cy} r={4}
                                            fill={payload.isForecast ? '#9CA3AF' : COLORS[kIdx % COLORS.length]}
                                            strokeWidth={2} stroke="#fff"
                                            className="cursor-pointer"
                                            onClick={() => handleClick(payload)}
                                        />
                                    );
                                }}
                            />
                        ))}
                    </LineChart>
                );

            case 'pie':
                return (
                    <PieChart>
                        <Pie
                            data={data} cx="50%" cy="50%" innerRadius={40} outerRadius={65}
                            paddingAngle={5} dataKey={keys[0]} nameKey="label"
                            onClick={(entry) => handleClick(entry.payload)}
                            className="cursor-pointer outline-none"
                        >
                            {data.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: '10px' }} />
                    </PieChart>
                );

            case 'area':
                return (
                    <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280' }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                        {keys.map((key, kIdx) => (
                            <Area
                                key={key} type="monotone" dataKey={key}
                                stroke={COLORS[kIdx % COLORS.length]}
                                fill={COLORS[kIdx % COLORS.length]}
                                fillOpacity={0.2}
                            />
                        ))}
                    </AreaChart>
                );

            default:
                return (
                    <div className="flex items-center justify-center h-full text-xs text-gray-400">
                        {type} chart coming soon
                    </div>
                );
        }
    };

    return (
        <div className="w-full mt-4 bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm rounded-xl p-3 border border-gray-100 dark:border-gray-700 shadow-sm transition-all hover:shadow-md">
            <div className="flex items-center justify-between mb-2">
                {title && <h5 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{title}</h5>}
                {onItemClick && <div className="text-[9px] text-blue-500 font-medium px-1.5 py-0.5 bg-blue-50 dark:bg-blue-900/20 rounded animate-pulse">Interactive</div>}
            </div>

            <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    {renderChart()}
                </ResponsiveContainer>
            </div>

            {insight && (
                <div className="mt-3 p-2 bg-gradient-to-r from-blue-500/5 to-purple-500/5 rounded-lg border-l-2 border-blue-500">
                    <p className="text-[11px] text-gray-600 dark:text-gray-300 italic">
                        <span className="font-bold text-blue-500 not-italic mr-1">AI Insight:</span>
                        {insight}
                    </p>
                </div>
            )}
        </div>
    );
}
