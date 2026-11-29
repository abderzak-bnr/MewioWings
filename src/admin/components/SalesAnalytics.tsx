// src/admin/components/SalesAnalytics.tsx
// Module 3: Daily Sales & Performance Overview for WINGO! POS

import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Clock,
  Award,
  Flame,
  CheckCircle2,
  Calendar,
  Layers,
  ChevronDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { resolveAdminItemName } from '../receiptPrinterHelper';

export interface SalesAnalyticsProps {
  orders: any[];
  menuItems?: any[];
}

export const SalesAnalytics: React.FC<SalesAnalyticsProps> = ({ orders, menuItems = [] }) => {
  const [chartViewMode, setChartViewMode] = useState<'revenue' | 'orders'>('revenue');

  // KPI calculations
  const kpis = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);

    const todayOrders = orders.filter((o) => {
      const d = (o.created_at || '').slice(0, 10);
      return d === today;
    });

    // Valid non-cancelled today orders for revenue
    const validTodayOrders = todayOrders.filter((o) => o.status !== 'cancelled');
    const todayRevenue = validTodayOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

    const pendingOrdersCount = orders.filter(
      (o) => o.status === 'new' || o.status === 'preparing'
    ).length;

    const totalValidOrders = orders.filter((o) => o.status !== 'cancelled');
    const avgOrderValue =
      totalValidOrders.length > 0
        ? Math.round(
            totalValidOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0) /
              totalValidOrders.length
          )
        : 0;

    const completedCount = orders.filter((o) => o.status === 'completed').length;
    const completionRate =
      orders.length > 0 ? Math.round((completedCount / orders.length) * 100) : 100;

    return {
      todayRevenue,
      todayOrdersCount: todayOrders.length,
      pendingOrdersCount,
      avgOrderValue,
      completionRate,
      completedCount,
    };
  }, [orders]);

  // Last 7 Days Performance for Chart
  const last7DaysData = useMemo(() => {
    const days: Record<string, { date: string; dayName: string; revenue: number; ordersCount: number }> = {};
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const dayName = dayNames[d.getDay()];
      days[dateStr] = {
        date: dateStr,
        dayName,
        revenue: 0,
        ordersCount: 0,
      };
    }

    orders.forEach((o) => {
      const dStr = (o.created_at || '').slice(0, 10);
      if (days[dStr]) {
        if (o.status !== 'cancelled') {
          days[dStr].revenue += Number(o.total) || 0;
        }
        days[dStr].ordersCount += 1;
      }
    });

    return Object.values(days);
  }, [orders]);

  // Top Selling Items Ranking Aggregated from actual items
  const topSellingItems = useMemo(() => {
    const itemMap: Record<
      string,
      { name: string; qty: number; revenue: number }
    > = {};

    orders.forEach((o) => {
      if (o.status === 'cancelled') return;
      const itemsList = Array.isArray(o.items) ? o.items : [];
      itemsList.forEach((it: any) => {
        const rawName = it.title || it.boxCode || it.name || 'وجبة أجنحة';
        const resolvedName = resolveAdminItemName(rawName, menuItems);
        const qty = Number(it.qty) || 1;
        const lineTotal = (Number(it.unitPrice || it.price) || 0) * qty;

        if (!itemMap[resolvedName]) {
          itemMap[resolvedName] = {
            name: resolvedName,
            qty: 0,
            revenue: 0,
          };
        }
        itemMap[resolvedName].qty += qty;
        itemMap[resolvedName].revenue += lineTotal;
      });
    });

    const sorted = Object.values(itemMap).sort((a, b) => b.qty - a.qty);
    const maxQty = sorted[0]?.qty || 1;

    return sorted.slice(0, 5).map((item, idx) => ({
      ...item,
      rank: idx + 1,
      percentage: Math.round((item.qty / maxQty) * 100),
    }));
  }, [orders, menuItems]);

  // Status Breakdown
  const statusStats = useMemo(() => {
    const total = orders.length || 1;
    const counts = {
      completed: orders.filter((o) => o.status === 'completed' || o.status === 'delivering').length,
      preparing: orders.filter((o) => o.status === 'preparing').length,
      new: orders.filter((o) => o.status === 'new').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length,
    };

    return [
      {
        key: 'completed',
        label: 'مكتمل / تم التوصيل',
        count: counts.completed,
        pct: Math.round((counts.completed / total) * 100),
        color: '#10B981',
      },
      {
        key: 'preparing',
        label: 'قيد التحضير بالمطبخ',
        count: counts.preparing,
        pct: Math.round((counts.preparing / total) * 100),
        color: '#F59E0B',
      },
      {
        key: 'new',
        label: 'طلبات جديدة واردة',
        count: counts.new,
        pct: Math.round((counts.new / total) * 100),
        color: '#F43F5E',
      },
      {
        key: 'cancelled',
        label: 'طلبات ملغاة',
        count: counts.cancelled,
        pct: Math.round((counts.cancelled / total) * 100),
        color: '#71717A',
      },
    ];
  }, [orders]);

  return (
    <div className="w-full space-y-5" dir="rtl">
      {/* Top Header */}
      <div className="bg-zinc-900/90 border border-zinc-800/80 p-4 rounded-2xl shadow-lg backdrop-blur-md flex items-center justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-black text-white font-cairo flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-orange-500" />
            <span>نظرة عامة على المبيعات والأداء اليومي</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            تحليل دقيق للإيرادات، أحجام الطلبات، والمنتجات الأكثر طلباً في مطعم WINGO!
          </p>
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Today's Revenue */}
        <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/90 rounded-2xl p-4 sm:p-5 relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 font-cairo">مبيعات اليوم</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-white font-cairo">
            {kpis.todayRevenue.toLocaleString('fr-DZ')}{' '}
            <span className="text-xs font-bold text-emerald-400">دج</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-medium">إجمالي الإيراد الصافي لليوم</div>
        </div>

        {/* KPI 2: Today's Orders */}
        <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/90 rounded-2xl p-4 sm:p-5 relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 font-cairo">عدد طلبات اليوم</span>
            <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-white font-cairo">
            {kpis.todayOrdersCount}{' '}
            <span className="text-xs font-bold text-orange-400">طلب</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-medium">سجل الطلبات الواردة اليوم</div>
        </div>

        {/* KPI 3: Pending Orders */}
        <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/90 rounded-2xl p-4 sm:p-5 relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 font-cairo">الطلبات قيد الانتظار</span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-white font-cairo">
            {kpis.pendingOrdersCount}{' '}
            <span className="text-xs font-bold text-amber-400">في المطبخ</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-medium">جديد أو قيد التحضير الآن</div>
        </div>

        {/* KPI 4: Average Order Value */}
        <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/90 rounded-2xl p-4 sm:p-5 relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 font-cairo">متوسط قيمة الطلب</span>
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-black text-white font-cairo">
            {kpis.avgOrderValue.toLocaleString('fr-DZ')}{' '}
            <span className="text-xs font-bold text-purple-400">دج</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1 font-medium">
            معدل إكمال {kpis.completionRate}%
          </div>
        </div>
      </div>

      {/* Main Visual Section: Chart & Ranking in 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recharts Chart: Last 7 Days (2 Cols on lg) */}
        <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-black text-white font-cairo flex items-center gap-2">
                <Calendar className="w-4 h-4 text-orange-500" />
                <span>حركة المبيعات خلال آخر 7 أيام</span>
              </h3>
              <p className="text-[11px] text-zinc-400">مقارنة الإيرادات اليومية وحجم الطلبات</p>
            </div>

            {/* View Mode Toggle: Revenue vs Orders */}
            <div className="flex items-center bg-zinc-950 border border-zinc-800 p-1 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartViewMode('revenue')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  chartViewMode === 'revenue'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                الإيرادات (دج)
              </button>
              <button
                type="button"
                onClick={() => setChartViewMode('orders')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  chartViewMode === 'orders'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                عدد الطلبات
              </button>
            </div>
          </div>

          {/* Chart Rendering */}
          <div className="w-full h-64 sm:h-72" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              {chartViewMode === 'revenue' ? (
                <AreaChart data={last7DaysData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EA580C" stopOpacity={0.6} />
                      <stop offset="95%" stopColor="#EA580C" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                  <XAxis
                    dataKey="dayName"
                    stroke="#71717A"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#27272A' }}
                  />
                  <YAxis
                    stroke="#71717A"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#27272A' }}
                    tickFormatter={(val) => `${val >= 1000 ? `${Math.round(val / 1000)}k` : val}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181B',
                      border: '1px solid #3F3F46',
                      borderRadius: '12px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                      direction: 'rtl',
                      textAlign: 'right',
                    }}
                    formatter={(value: any) => [`${Number(value).toLocaleString('fr-DZ')} دج`, 'المبيعات']}
                    labelFormatter={(label) => `يوم ${label}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#FF7A00"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorRevenue)"
                  />
                </AreaChart>
              ) : (
                <BarChart data={last7DaysData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                  <XAxis
                    dataKey="dayName"
                    stroke="#71717A"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#27272A' }}
                  />
                  <YAxis
                    stroke="#71717A"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#27272A' }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#18181B',
                      border: '1px solid #3F3F46',
                      borderRadius: '12px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                      direction: 'rtl',
                      textAlign: 'right',
                    }}
                    formatter={(value: any) => [`${value} طلب`, 'الطلبات']}
                    labelFormatter={(label) => `يوم ${label}`}
                  />
                  <Bar dataKey="ordersCount" fill="#EA580C" radius={[6, 6, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Selling Items (1 Col on lg) */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-black text-white font-cairo flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500" />
                <span>الأكثر مبيعاً (Top Sellers)</span>
              </h3>
              <span className="text-[11px] font-bold text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-full border border-orange-500/20">
                أعلى 5
              </span>
            </div>

            {topSellingItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                لا توجد بيانات مبيعات مسجلة حتى الآن
              </div>
            ) : (
              <div className="space-y-3.5">
                {topSellingItems.map((item) => (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 font-bold text-zinc-200">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                            item.rank === 1
                              ? 'bg-amber-400 text-black shadow-sm'
                              : item.rank === 2
                              ? 'bg-zinc-300 text-black'
                              : item.rank === 3
                              ? 'bg-amber-700 text-white'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {item.rank}
                        </span>
                        <span className="truncate max-w-[150px] sm:max-w-[180px]">{item.name}</span>
                      </div>
                      <div className="text-left font-mono font-bold text-xs text-orange-400">
                        <span>×{item.qty}</span>
                        <span className="text-[11px] text-zinc-500 mr-2">
                          ({item.revenue.toLocaleString('fr-DZ')} دج)
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-1.5 bg-zinc-950 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-600 to-amber-500 rounded-full transition-all duration-500"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Stat Pill */}
          <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
            <span>مبني على تحليل طلبات الزبائن الفعلية</span>
            <span className="text-zinc-500 font-mono">WINGO! POS Analytics</span>
          </div>
        </div>
      </div>

      {/* Orders Status Distribution */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xl">
        <h3 className="text-sm font-black text-white font-cairo mb-3 flex items-center gap-2">
          <Layers className="w-4 h-4 text-orange-500" />
          <span>توزيع حالات الطلبات المسجلة</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {statusStats.map((st) => (
            <div
              key={st.key}
              className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300 font-bold">{st.label}</span>
                <span className="font-mono font-bold" style={{ color: st.color }}>
                  {st.pct}%
                </span>
              </div>
              <div className="text-lg font-black text-white font-cairo">{st.count}</div>
              <div className="w-full h-1.5 bg-zinc-800/60 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${st.pct}%`, backgroundColor: st.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SalesAnalytics;
