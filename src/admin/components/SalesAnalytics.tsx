// src/admin/components/SalesAnalytics.tsx
// Module 3: Executive Daily Sales & Top Items Breakdown (Arabic RTL)

import React, { useMemo, useState, useRef } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingBag,
  Clock,
  CheckCircle2,
  BarChart3,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { gsap, useGSAP } from '../../lib/gsap';
import { resolveAdminItemName } from '../receiptPrinterHelper';

export interface SalesAnalyticsProps {
  orders: any[];
  menuItems?: any[];
}

function toLocalDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const SalesAnalytics: React.FC<SalesAnalyticsProps> = ({ orders, menuItems = [] }) => {
  const [chartMode, setChartMode] = useState<'daily' | 'hourly'>('daily');
  const containerRef = useRef<HTMLDivElement>(null);

  const [displayKpis, setDisplayKpis] = useState({
    todayRevenue: 0,
    activeOrders: 0,
    completedOrders: 0,
    avgOrderValue: 0,
  });

  // Executive KPI calculations with Yesterday comparison
  const kpis = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = toLocalDateKey(yesterday);

    let todayRevenue = 0;
    let yesterdayRevenue = 0;
    let todayOrdersCount = 0;
    let activeOrders = 0;
    let completedOrders = 0;
    let validOrdersCount = 0;
    let validOrdersSum = 0;

    orders.forEach((o) => {
      const createdDate = o.created_at ? new Date(o.created_at) : null;
      const dateKey = createdDate && !isNaN(createdDate.getTime()) ? toLocalDateKey(createdDate) : '';
      const totalVal = Number(o.total) || 0;
      const isCancelled = o.status === 'cancelled';

      if (dateKey === todayKey) {
        todayOrdersCount += 1;
        if (!isCancelled) todayRevenue += totalVal;
      } else if (dateKey === yesterdayKey && !isCancelled) {
        yesterdayRevenue += totalVal;
      }

      if (o.status === 'new' || o.status === 'preparing') {
        activeOrders += 1;
      } else if (o.status === 'completed' || o.status === 'delivering') {
        completedOrders += 1;
      }

      if (!isCancelled) {
        validOrdersCount += 1;
        validOrdersSum += totalVal;
      }
    });

    const avgOrderValue =
      validOrdersCount > 0 ? Math.round(validOrdersSum / validOrdersCount) : 0;

    let revenueDiffPct: number | null = null;
    if (yesterdayRevenue > 0) {
      revenueDiffPct = Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100);
    }

    return {
      todayRevenue,
      yesterdayRevenue,
      revenueDiffPct,
      todayOrdersCount,
      activeOrders,
      completedOrders,
      avgOrderValue,
    };
  }, [orders]);

  // Smooth GSAP numeric counters for KPI strip (respects prefers-reduced-motion)
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { reduceMotion } = context.conditions || {};
          if (reduceMotion) {
            setDisplayKpis({
              todayRevenue: kpis.todayRevenue,
              activeOrders: kpis.activeOrders,
              completedOrders: kpis.completedOrders,
              avgOrderValue: kpis.avgOrderValue,
            });
            return;
          }

          const proxy = {
            todayRevenue: displayKpis.todayRevenue,
            activeOrders: displayKpis.activeOrders,
            completedOrders: displayKpis.completedOrders,
            avgOrderValue: displayKpis.avgOrderValue,
          };

          gsap.to(proxy, {
            todayRevenue: kpis.todayRevenue,
            activeOrders: kpis.activeOrders,
            completedOrders: kpis.completedOrders,
            avgOrderValue: kpis.avgOrderValue,
            duration: 0.45,
            ease: 'power3.out',
            onUpdate: () => {
              setDisplayKpis({
                todayRevenue: Math.round(proxy.todayRevenue),
                activeOrders: Math.round(proxy.activeOrders),
                completedOrders: Math.round(proxy.completedOrders),
                avgOrderValue: Math.round(proxy.avgOrderValue),
              });
            },
          });
        }
      );

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [kpis] }
  );

  // Last 7 days daily revenue dataset
  const dailyData = useMemo(() => {
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const map: Record<
      string,
      { label: string; revenue: number; ordersCount: number; isCurrent: boolean }
    > = {};
    const todayKey = toLocalDateKey(new Date());

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toLocalDateKey(d);
      map[key] = {
        label: i === 0 ? 'اليوم' : dayNames[d.getDay()],
        revenue: 0,
        ordersCount: 0,
        isCurrent: key === todayKey,
      };
    }

    orders.forEach((o) => {
      if (!o.created_at || o.status === 'cancelled') return;
      const d = new Date(o.created_at);
      if (isNaN(d.getTime())) return;
      const key = toLocalDateKey(d);
      if (map[key]) {
        map[key].revenue += Number(o.total) || 0;
        map[key].ordersCount += 1;
      }
    });

    return Object.values(map);
  }, [orders]);

  // Today's hourly revenue dataset (10:00 -> 23:00 or active window)
  const hourlyData = useMemo(() => {
    const todayKey = toLocalDateKey(new Date());
    const currentHour = new Date().getHours();
    const hoursMap: Record<
      number,
      { label: string; revenue: number; ordersCount: number; isCurrent: boolean }
    > = {};

    for (let h = 10; h <= 23; h++) {
      hoursMap[h] = {
        label: `${String(h).padStart(2, '0')}:00`,
        revenue: 0,
        ordersCount: 0,
        isCurrent: h === currentHour,
      };
    }

    orders.forEach((o) => {
      if (!o.created_at || o.status === 'cancelled') return;
      const d = new Date(o.created_at);
      if (isNaN(d.getTime())) return;
      if (toLocalDateKey(d) !== todayKey) return;
      const h = d.getHours();
      if (!hoursMap[h]) {
        hoursMap[h] = {
          label: `${String(h).padStart(2, '0')}:00`,
          revenue: 0,
          ordersCount: 0,
          isCurrent: h === currentHour,
        };
      }
      hoursMap[h].revenue += Number(o.total) || 0;
      hoursMap[h].ordersCount += 1;
    });

    return Object.keys(hoursMap)
      .map(Number)
      .sort((a, b) => a - b)
      .map((h) => hoursMap[h]);
  }, [orders]);

  // Top 5 Selling Items calculated from actual Supabase orders
  const topSellingItems = useMemo(() => {
    const itemMap: Record<string, { name: string; qty: number; revenue: number }> = {};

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

  const activeChartData = chartMode === 'daily' ? dailyData : hourlyData;

  return (
    <div ref={containerRef} className="w-full space-y-5" dir="rtl">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* KPI 1: Today's Revenue + Yesterday Comparison */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-slate-500">مبيعات اليوم</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-100 text-red-600 flex items-center justify-center shrink-0">
              <DollarSign strokeWidth={1.75} className="w-4 h-4" />
            </div>
          </div>

          <div className="tabular-nums text-2xl font-extrabold text-slate-900 tracking-tight">
            {displayKpis.todayRevenue.toLocaleString('fr-DZ')}{' '}
            <span className="text-xs font-bold text-slate-500">دج</span>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            {kpis.revenueDiffPct !== null ? (
              <span
                className={`tabular-nums inline-flex items-center gap-1 font-bold ${
                  kpis.revenueDiffPct >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {kpis.revenueDiffPct >= 0 ? (
                  <TrendingUp strokeWidth={1.75} className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown strokeWidth={1.75} className="w-3.5 h-3.5" />
                )}
                <span dir="ltr">
                  {kpis.revenueDiffPct > 0 ? `+${kpis.revenueDiffPct}%` : `${kpis.revenueDiffPct}%`}
                </span>
                <span>مقارنة بالأمس</span>
              </span>
            ) : (
              <span className="tabular-nums text-slate-500 font-medium">
                الأمس: {kpis.yesterdayRevenue.toLocaleString('fr-DZ')} دج
              </span>
            )}
            <span className="tabular-nums text-slate-400 font-semibold">
              {kpis.todayOrdersCount} طلب
            </span>
          </div>
        </div>

        {/* KPI 2: Active Orders */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-slate-500">الطلبات النشطة</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Clock strokeWidth={1.75} className="w-4 h-4" />
            </div>
          </div>

          <div className="tabular-nums text-2xl font-extrabold text-slate-900 tracking-tight">
            {displayKpis.activeOrders}{' '}
            <span className="text-xs font-bold text-slate-500">طلب</span>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
            طلبات جديدة أو قيد التحضير حالياً
          </div>
        </div>

        {/* KPI 3: Completed Orders */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-slate-500">الطلبات المكتملة</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 strokeWidth={1.75} className="w-4 h-4" />
            </div>
          </div>

          <div className="tabular-nums text-2xl font-extrabold text-slate-900 tracking-tight">
            {displayKpis.completedOrders}{' '}
            <span className="text-xs font-bold text-slate-500">طلب</span>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
            إجمالي الطلبات المنجزة والمسلمة
          </div>
        </div>

        {/* KPI 4: Average Order Value */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-slate-500">متوسط قيمة الطلب</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <ShoppingBag strokeWidth={1.75} className="w-4 h-4" />
            </div>
          </div>

          <div className="tabular-nums text-2xl font-extrabold text-slate-900 tracking-tight">
            {displayKpis.avgOrderValue.toLocaleString('fr-DZ')}{' '}
            <span className="text-xs font-bold text-slate-500">دج</span>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
            متوسط السلة عبر كافة الطلبات الصالحة
          </div>
        </div>
      </div>

      {/* Minimal Sales & Top Items Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Revenue Bar Chart (Monochrome Slate + Single #DC2626 Accent) */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 strokeWidth={1.75} className="w-4 h-4 text-slate-500" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">أداء المبيعات</h3>
                <p className="text-xs text-slate-500">
                  {chartMode === 'daily'
                    ? 'الإيرادات اليومية خلال آخر 7 أيام (دج)'
                    : 'الإيرادات بالساعة لطلبات اليوم (دج)'}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center bg-slate-100 border border-slate-200 p-1 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartMode('daily')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-bold transition-colors ${
                  chartMode === 'daily'
                    ? 'bg-white text-slate-900 border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                آخر 7 أيام
              </button>
              <button
                type="button"
                onClick={() => setChartMode('hourly')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-bold transition-colors ${
                  chartMode === 'hourly'
                    ? 'bg-white text-slate-900 border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                حسب الساعة (اليوم)
              </button>
            </div>
          </div>

          <div className="w-full h-64 sm:h-72" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#64748B"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#E2E8F0' }}
                />
                <YAxis
                  stroke="#64748B"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => (val >= 1000 ? `${Math.round(val / 1000)}k` : String(val))}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    color: '#0F172A',
                    fontSize: '12px',
                    fontFamily: 'Cairo, sans-serif',
                    direction: 'rtl',
                    textAlign: 'right',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  }}
                  formatter={(value: any, _name: any, item: any) => [
                    `${Number(value).toLocaleString('fr-DZ')} دج (${item?.payload?.ordersCount || 0} طلب)`,
                    'المبيعات',
                  ]}
                  labelFormatter={(label) =>
                    chartMode === 'daily' ? `${label}` : `الساعة ${label}`
                  }
                />
                <Bar dataKey="revenue" radius={[4, 4, 0, 0]} maxBarSize={40}>
                  {activeChartData.map((entry, idx) => (
                    <Cell
                      key={`bar-${idx}`}
                      fill={entry.isCurrent ? '#DC2626' : '#94A3B8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 5 Requested Meals / Sizes */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Award strokeWidth={1.75} className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-bold text-slate-900">الأكثر طلباً</h3>
              </div>
              <span className="text-xs font-semibold text-slate-500">أعلى 5 أصناف</span>
            </div>

            {topSellingItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                لا توجد بيانات مبيعات مسجلة حتى الآن
              </div>
            ) : (
              <div className="space-y-4">
                {topSellingItems.map((item) => (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`tabular-nums w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                            item.rank === 1
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {item.rank}
                        </span>
                        <span className="font-bold text-slate-900 truncate">{item.name}</span>
                      </div>
                      <div className="tabular-nums text-left shrink-0">
                        <span className="font-extrabold text-slate-900">{item.qty} طلب</span>
                        <span className="text-slate-500 ms-1.5">
                          • {item.revenue.toLocaleString('fr-DZ')} دج
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          item.rank === 1 ? 'bg-red-600' : 'bg-slate-700'
                        }`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
            يتم احتساب الإيرادات واستبعاد الطلبات الملغاة تلقائياً
          </div>
        </div>
      </div>
    </div>
  );
};

export default SalesAnalytics;
