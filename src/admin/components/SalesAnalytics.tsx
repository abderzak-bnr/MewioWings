'use client';

// src/admin/components/SalesAnalytics.tsx
// Module 3: Executive Analytics & Recharts Visualizations (Warm Commercial Palette, Arabic RTL)

import React, { useMemo, useState, useRef } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ShoppingBag,
  Clock,
  Check,
  BarChart3,
  Award,
  Database,
  PieChart as PieChartIcon,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { gsap, useGSAP } from '../../lib/gsap';
import { resolveAdminItemName } from '../receiptPrinterHelper';
import {
  AnalyticsTimeframe,
  RevenueSeriesPoint,
  PeakHourPoint,
  CategorySlice,
  TopSellerItem,
  getDemoRevenueSeries,
  getDemoPeakHours,
  getDemoCategoryBreakdown,
  getDemoTopSellingItems,
} from '../../lib/demo-data';

export interface SalesAnalyticsProps {
  orders: any[];
  menuItems?: any[];
  isDemoMode?: boolean;
  onToggleDemoMode?: () => void;
}

function toLocalDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function classifyItemCategory(rawName: string, itemObj: any): string {
  const text = `${rawName} ${itemObj?.category || ''} ${itemObj?.boxCode || ''}`.toLowerCase();
  if (
    text.includes('مشروب') ||
    text.includes('كوكا') ||
    text.includes('عصير') ||
    text.includes('ماء') ||
    text.includes('drink') ||
    text.includes('pepsi') ||
    text.includes('cola') ||
    text.includes('soda')
  ) {
    return 'مشروبات';
  }
  if (
    text.includes('بوكس') ||
    text.includes('box') ||
    text.includes('سولو') ||
    text.includes('دابل') ||
    text.includes('فريندز') ||
    text.includes('بارتي') ||
    text.includes('وجبة جاهزة')
  ) {
    return 'وجبات جاهزة';
  }
  if (
    text.includes('صوص') ||
    text.includes('ديب') ||
    text.includes('بطاطا') ||
    text.includes('سلطة') ||
    text.includes('كرنب') ||
    text.includes('dip') ||
    text.includes('side') ||
    text.includes('fries') ||
    text.includes('coleslaw')
  ) {
    return 'صلصات وإضافات';
  }
  return 'أجنحة دجاج';
}

const RevenueCustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload as RevenueSeriesPoint | undefined;
  if (!row) return null;

  const delta =
    row.previousRevenue > 0
      ? Number((((row.revenue - row.previousRevenue) / row.previousRevenue) * 100).toFixed(1))
      : null;

  return (
    <div
      dir="rtl"
      className="bg-[#1F2937] text-[#FFFFFF] rounded-lg shadow-lg border border-[#374151] p-3 text-xs space-y-1.5 min-w-[175px]"
    >
      <div className="font-bold text-[#F9FAFB] border-b border-[#374151] pb-1">
        {label}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[#D1D5DB]">الإيرادات:</span>
        <span className="tabular-nums font-extrabold text-[#FFFFFF]">
          {row.revenue.toLocaleString('fr-DZ')} دج
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[#D1D5DB]">الطلبات:</span>
        <span className="tabular-nums font-bold text-[#FFFFFF]">{row.ordersCount} طلب</span>
      </div>
      <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#374151]">
        <span className="text-[#9CA3AF]">الفترة السابقة:</span>
        <span className="tabular-nums font-semibold text-[#D1D5DB]">
          {row.previousRevenue.toLocaleString('fr-DZ')} دج
        </span>
      </div>
      {delta !== null && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#9CA3AF]">التغير:</span>
          <span
            dir="ltr"
            className={`tabular-nums font-extrabold ${
              delta >= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'
            }`}
          >
            {delta > 0 ? `+${delta}%` : `${delta}%`}
          </span>
        </div>
      )}
    </div>
  );
};

const PeakHoursTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload as PeakHourPoint | undefined;
  if (!row) return null;

  return (
    <div
      dir="rtl"
      className="bg-[#1F2937] text-[#FFFFFF] rounded-lg shadow-lg border border-[#374151] p-3 text-xs space-y-1.5 min-w-[160px]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#374151] pb-1">
        <span className="font-bold text-[#F9FAFB] tabular-nums">الساعة {row.hour}</span>
        {row.isPeak && (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#C2410C] text-[#FFFFFF]">
            ذروة
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[#D1D5DB]">عدد الطلبات:</span>
        <span className="tabular-nums font-extrabold text-[#FFFFFF]">{row.ordersCount} طلب</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[#D1D5DB]">الإيراد المقدر:</span>
        <span className="tabular-nums font-bold text-[#D1D5DB]">
          {row.revenue.toLocaleString('fr-DZ')} دج
        </span>
      </div>
    </div>
  );
};

const CategoryTooltip = ({ active, payload }: any) => {
  if (!active || !payload || !payload.length) return null;
  const slice = payload[0]?.payload as CategorySlice | undefined;
  if (!slice) return null;

  return (
    <div
      dir="rtl"
      className="bg-[#1F2937] text-[#FFFFFF] rounded-lg shadow-lg border border-[#374151] p-3 text-xs space-y-1 min-w-[155px]"
    >
      <div className="flex items-center gap-2 font-bold text-[#FFFFFF]">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: slice.color }}
        />
        <span>{slice.name}</span>
      </div>
      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-[#D1D5DB]">المبيعات:</span>
        <span className="tabular-nums font-extrabold">
          {slice.revenue.toLocaleString('fr-DZ')} دج
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[#D1D5DB]">الحصة:</span>
        <span className="tabular-nums font-bold text-[#FDBA74]">{slice.pct}%</span>
      </div>
    </div>
  );
};

export const SalesAnalytics: React.FC<SalesAnalyticsProps> = ({
  orders,
  menuItems = [],
  isDemoMode = false,
  onToggleDemoMode,
}) => {
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('7d');
  const containerRef = useRef<HTMLDivElement>(null);

  const [displayKpis, setDisplayKpis] = useState({
    todayRevenue: 0,
    activeOrders: 0,
    completedOrders: 0,
    avgOrderValue: 0,
  });

  // Executive KPI calculations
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
      const dateKey =
        createdDate && !isNaN(createdDate.getTime()) ? toLocalDateKey(createdDate) : '';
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

  // 1. Revenue Trend Time-Series (Demo rich series when in demo mode, live DB series otherwise)
  const revenueTrend = useMemo(() => {
    if (isDemoMode || orders.length === 0) {
      return getDemoRevenueSeries(timeframe);
    }

    const validOrders = orders.filter((o) => o.status !== 'cancelled' && o.created_at);
    const now = new Date();

    if (timeframe === 'today') {
      const todayKey = toLocalDateKey(now);
      const yest = new Date(now);
      yest.setDate(yest.getDate() - 1);
      const yestKey = toLocalDateKey(yest);

      const slots = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0];
      const map: Record<number, RevenueSeriesPoint> = {};
      slots.forEach((h) => {
        map[h] = {
          label: `${String(h).padStart(2, '0')}:00`,
          revenue: 0,
          previousRevenue: 0,
          ordersCount: 0,
        };
      });

      validOrders.forEach((o) => {
        const d = new Date(o.created_at);
        if (isNaN(d.getTime())) return;
        const key = toLocalDateKey(d);
        const hr = d.getHours();
        const bucketHour = hr >= 12 || hr === 0 ? hr : 12;
        if (!map[bucketHour]) return;

        if (key === todayKey) {
          map[bucketHour].revenue += Number(o.total) || 0;
          map[bucketHour].ordersCount += 1;
        } else if (key === yestKey) {
          map[bucketHour].previousRevenue += Number(o.total) || 0;
        }
      });

      const points = slots.map((h) => map[h]);
      const totalRevenue = points.reduce((s, p) => s + p.revenue, 0);
      const previousTotal = points.reduce((s, p) => s + p.previousRevenue, 0);
      const growthPct =
        previousTotal > 0
          ? Number((((totalRevenue - previousTotal) / previousTotal) * 100).toFixed(1))
          : 0;
      return { points, totalRevenue, previousTotal, growthPct };
    }

    if (timeframe === '7d') {
      const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const points: RevenueSeriesPoint[] = [];

      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = toLocalDateKey(d);

        const prevD = new Date(d);
        prevD.setDate(prevD.getDate() - 7);
        const prevKey = toLocalDateKey(prevD);

        let rev = 0;
        let prevRev = 0;
        let count = 0;

        validOrders.forEach((o) => {
          const od = new Date(o.created_at);
          if (isNaN(od.getTime())) return;
          const oKey = toLocalDateKey(od);
          if (oKey === key) {
            rev += Number(o.total) || 0;
            count += 1;
          } else if (oKey === prevKey) {
            prevRev += Number(o.total) || 0;
          }
        });

        points.push({
          label: i === 0 ? 'اليوم' : dayNames[d.getDay()],
          revenue: rev,
          previousRevenue: prevRev,
          ordersCount: count,
        });
      }

      const totalRevenue = points.reduce((s, p) => s + p.revenue, 0);
      const previousTotal = points.reduce((s, p) => s + p.previousRevenue, 0);
      const growthPct =
        previousTotal > 0
          ? Number((((totalRevenue - previousTotal) / previousTotal) * 100).toFixed(1))
          : 0;
      return { points, totalRevenue, previousTotal, growthPct };
    }

    // 30d timeframe (10 x 3-day buckets)
    const points: RevenueSeriesPoint[] = [];
    for (let b = 9; b >= 0; b--) {
      const endOffset = b * 3;
      const startOffset = endOffset + 2;
      const currentKeys = new Set<string>();
      const prevKeys = new Set<string>();

      for (let offset = endOffset; offset <= startOffset; offset++) {
        const d = new Date(now);
        d.setDate(d.getDate() - offset);
        currentKeys.add(toLocalDateKey(d));

        const pd = new Date(now);
        pd.setDate(pd.getDate() - (offset + 30));
        prevKeys.add(toLocalDateKey(pd));
      }

      let rev = 0;
      let prevRev = 0;
      let count = 0;
      validOrders.forEach((o) => {
        const od = new Date(o.created_at);
        if (isNaN(od.getTime())) return;
        const oKey = toLocalDateKey(od);
        if (currentKeys.has(oKey)) {
          rev += Number(o.total) || 0;
          count += 1;
        } else if (prevKeys.has(oKey)) {
          prevRev += Number(o.total) || 0;
        }
      });

      const startDay = 30 - startOffset;
      const endDay = 30 - endOffset;
      points.push({
        label: `${startDay}-${endDay}`,
        revenue: rev,
        previousRevenue: prevRev,
        ordersCount: count,
      });
    }

    const totalRevenue = points.reduce((s, p) => s + p.revenue, 0);
    const previousTotal = points.reduce((s, p) => s + p.previousRevenue, 0);
    const growthPct =
      previousTotal > 0
        ? Number((((totalRevenue - previousTotal) / previousTotal) * 100).toFixed(1))
        : 0;
    return { points, totalRevenue, previousTotal, growthPct };
  }, [orders, timeframe, isDemoMode]);

  // 2. Peak Order Hours (12:00 to 00:00)
  const peakHoursData: PeakHourPoint[] = useMemo(() => {
    if (isDemoMode || orders.length === 0) {
      return getDemoPeakHours();
    }

    const slots = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 0];
    const map: Record<number, { hour: string; ordersCount: number; revenue: number }> = {};
    slots.forEach((h) => {
      map[h] = { hour: `${String(h).padStart(2, '0')}:00`, ordersCount: 0, revenue: 0 };
    });

    orders.forEach((o) => {
      if (o.status === 'cancelled' || !o.created_at) return;
      const d = new Date(o.created_at);
      if (isNaN(d.getTime())) return;
      const h = d.getHours();
      const bucket = h >= 12 || h === 0 ? h : 12;
      if (map[bucket]) {
        map[bucket].ordersCount += 1;
        map[bucket].revenue += Number(o.total) || 0;
      }
    });

    const maxOrders = Math.max(1, ...slots.map((h) => map[h].ordersCount));
    return slots.map((h) => ({
      ...map[h],
      isPeak: map[h].ordersCount > 0 && map[h].ordersCount >= maxOrders * 0.72,
    }));
  }, [orders, isDemoMode]);

  // 3a. Category Breakdown Donut Data
  const categoryData = useMemo(() => {
    if (isDemoMode || orders.length === 0) {
      return getDemoCategoryBreakdown();
    }

    const catOrder: { name: string; color: string }[] = [
      { name: 'أجنحة دجاج', color: '#C2410C' },
      { name: 'وجبات جاهزة', color: '#3F6F5A' },
      { name: 'صلصات وإضافات', color: '#1F2937' },
      { name: 'مشروبات', color: '#D97706' },
    ];

    const totals: Record<string, number> = {
      'أجنحة دجاج': 0,
      'وجبات جاهزة': 0,
      'صلصات وإضافات': 0,
      'مشروبات': 0,
    };

    orders.forEach((o) => {
      if (o.status === 'cancelled') return;
      const itemsList = Array.isArray(o.items) ? o.items : [];
      itemsList.forEach((it: any) => {
        const rawName = String(it.title || it.boxCode || it.name || 'وجبة أجنحة');
        const resolvedName = resolveAdminItemName(rawName, menuItems);
        const qty = Number(it.qty) || 1;
        const lineTotal = (Number(it.unitPrice || it.price) || 0) * qty;
        const cat = classifyItemCategory(resolvedName, it);
        totals[cat] = (totals[cat] || 0) + lineTotal;
      });
    });

    const totalRevenue = Object.values(totals).reduce((s, v) => s + v, 0);
    const safeTotal = totalRevenue || 1;
    const slices: CategorySlice[] = catOrder.map((c) => ({
      name: c.name,
      revenue: totals[c.name] || 0,
      pct: Math.round(((totals[c.name] || 0) / safeTotal) * 100),
      color: c.color,
    }));

    return { totalRevenue, slices };
  }, [orders, menuItems, isDemoMode]);

  // 3b. Top 5 Best-Selling Items
  const topSellingItems: TopSellerItem[] = useMemo(() => {
    if (isDemoMode || orders.length === 0) {
      return getDemoTopSellingItems();
    }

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
          itemMap[resolvedName] = { name: resolvedName, qty: 0, revenue: 0 };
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
  }, [orders, menuItems, isDemoMode]);

  const timeframeTabs: { id: AnalyticsTimeframe; label: string }[] = [
    { id: 'today', label: 'اليوم' },
    { id: '7d', label: '7 أيام' },
    { id: '30d', label: '30 يوم' },
  ];

  const nonZeroSlices = categoryData.slices.filter((s) => s.revenue > 0);
  const pieDisplayData =
    nonZeroSlices.length > 0
      ? nonZeroSlices
      : [{ name: 'لا توجد بيانات', revenue: 1, pct: 0, color: '#E5E7EB' }];

  return (
    <div ref={containerRef} className="w-full space-y-5" dir="rtl">
      {isDemoMode && (
        <div className="bg-[#FFF7ED] border-[1.5px] border-[#FDBA74] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#9A3412] font-bold">
            <Database strokeWidth={1.75} className="w-4 h-4 text-[#C2410C] shrink-0" />
            <span>
              يتم عرض سلاسل زمنية ومؤشرات تجريبية احترافية للمعاينة — عند وصول طلبات حية سيتم حساب الإحصائيات منها تلقائياً.
            </span>
          </div>
          {onToggleDemoMode && (
            <button
              type="button"
              onClick={onToggleDemoMode}
              className="min-h-[36px] px-3 rounded-lg bg-[#FFFFFF] border border-[#D6D3CD] text-[#121721] font-bold hover:bg-[#F8F7F4] self-start sm:self-auto shrink-0 transition-colors"
            >
              العودة للبيانات الحية
            </button>
          )}
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-[#4B5563]">مبيعات اليوم</span>
            <div className="w-8 h-8 rounded-lg bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] flex items-center justify-center shrink-0">
              <DollarSign strokeWidth={1.75} className="w-4 h-4" />
            </div>
          </div>

          <div className="tabular-nums text-2xl font-extrabold text-[#121721] tracking-tight">
            {displayKpis.todayRevenue.toLocaleString('fr-DZ')}{' '}
            <span className="text-xs font-bold text-[#4B5563]">دج</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
            {kpis.revenueDiffPct !== null ? (
              <span
                className={`tabular-nums inline-flex items-center gap-1 font-bold ${
                  kpis.revenueDiffPct >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {kpis.revenueDiffPct >= 0 ? (
                  <TrendingUp strokeWidth={1.75} className="w-3.5 h-3.5 text-[#16A34A]" />
                ) : (
                  <TrendingDown strokeWidth={1.75} className="w-3.5 h-3.5 text-[#DC2626]" />
                )}
                <span dir="ltr">
                  {kpis.revenueDiffPct > 0 ? `+${kpis.revenueDiffPct}%` : `${kpis.revenueDiffPct}%`}
                </span>
                <span>مقارنة بالأمس</span>
              </span>
            ) : (
              <span className="tabular-nums text-[#4B5563] font-medium">
                الأمس: {kpis.yesterdayRevenue.toLocaleString('fr-DZ')} دج
              </span>
            )}
            <span className="tabular-nums text-[#4B5563] font-semibold">
              {kpis.todayOrdersCount} طلب
            </span>
          </div>
        </div>

        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-[#4B5563]">الطلبات النشطة</span>
            <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] flex items-center justify-center shrink-0">
              <Clock strokeWidth={1.75} className="w-4 h-4" />
            </div>
          </div>

          <div className="tabular-nums text-2xl font-extrabold text-[#121721] tracking-tight">
            {displayKpis.activeOrders}{' '}
            <span className="text-xs font-bold text-[#4B5563]">طلب</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] text-xs text-[#4B5563] font-medium">
            طلبات جديدة أو قيد التحضير حالياً
          </div>
        </div>

        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-[#4B5563]">الطلبات المكتملة</span>
            <div className="w-8 h-8 rounded-lg bg-[#DCFCE7] border border-[#86EFAC] text-[#16A34A] flex items-center justify-center shrink-0">
              <Check strokeWidth={2} className="w-4 h-4" />
            </div>
          </div>

          <div className="tabular-nums text-2xl font-extrabold text-[#121721] tracking-tight">
            {displayKpis.completedOrders}{' '}
            <span className="text-xs font-bold text-[#4B5563]">طلب</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] text-xs text-[#4B5563] font-medium">
            إجمالي الطلبات المنجزة والمسلمة
          </div>
        </div>

        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-[#4B5563]">متوسط قيمة الطلب</span>
            <div className="w-8 h-8 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-[#1F2937] flex items-center justify-center shrink-0">
              <ShoppingBag strokeWidth={1.75} className="w-4 h-4" />
            </div>
          </div>

          <div className="tabular-nums text-2xl font-extrabold text-[#121721] tracking-tight">
            {displayKpis.avgOrderValue.toLocaleString('fr-DZ')}{' '}
            <span className="text-xs font-bold text-[#4B5563]">دج</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#E5E7EB] text-xs text-[#4B5563] font-medium">
            متوسط السلة عبر كافة الطلبات الصالحة
          </div>
        </div>
      </div>

      {/* Chart 1 & Chart 2 Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* CHART 1: Interactive Revenue Trend (Smooth Spline Area Chart) */}
        <section className="xl:col-span-7 bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl shadow-[0_2px_8px_rgba(18,23,33,0.07)] p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-4 border-b border-[#E5E7EB]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Activity strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
                <h3 className="text-sm font-bold text-[#121721]">منحنى المبيعات والإيرادات</h3>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="tabular-nums text-2xl font-extrabold text-[#121721] tracking-tight">
                  {revenueTrend.totalRevenue.toLocaleString('fr-DZ')}{' '}
                  <span className="text-xs font-bold text-[#4B5563]">دج</span>
                </span>

                {revenueTrend.previousTotal > 0 && (
                  <span
                    dir="ltr"
                    className={`tabular-nums inline-flex items-center gap-1 text-xs font-extrabold px-2 py-0.5 rounded-md border ${
                      revenueTrend.growthPct >= 0
                        ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#16A34A]'
                        : 'bg-[#FEE2E2] border-[#FCA5A5] text-[#DC2626]'
                    }`}
                  >
                    {revenueTrend.growthPct >= 0 ? (
                      <TrendingUp strokeWidth={2} className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown strokeWidth={2} className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {revenueTrend.growthPct > 0
                        ? `+${revenueTrend.growthPct}%`
                        : `${revenueTrend.growthPct}%`}
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4 text-[11px] font-semibold text-[#6B7280]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#C2410C] inline-block rounded-full" />
                  <span>الفترة الحالية</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 border-t-2 border-dashed border-[#9CA3AF] inline-block" />
                  <span>الفترة السابقة</span>
                </span>
              </div>
            </div>

            {/* Segmented Timeframe Tabs */}
            <div className="inline-flex items-center bg-[#F8F7F4] border border-[#D6D3CD] p-1 rounded-lg self-start shrink-0">
              {timeframeTabs.map((tab) => {
                const isActive = timeframe === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTimeframe(tab.id)}
                    className={`min-h-[36px] px-3 rounded-md text-xs font-bold transition-colors ${
                      isActive
                        ? 'bg-[#1F2937] text-[#FFFFFF]'
                        : 'text-[#4B5563] hover:text-[#121721]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-[280px] w-full min-w-0" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={revenueTrend.points}
                margin={{ top: 10, right: 10, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="wingoRevenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(194, 65, 12, 0.18)" />
                    <stop offset="100%" stopColor="rgba(194, 65, 12, 0)" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#6B7280"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#E5E7EB' }}
                />
                <YAxis
                  stroke="#6B7280"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) =>
                    val >= 1000 ? `${Math.round(val / 1000)}k` : String(val)
                  }
                />
                <Tooltip content={<RevenueCustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="previousRevenue"
                  stroke="#9CA3AF"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  fill="none"
                  dot={false}
                  activeDot={{ r: 4, fill: '#9CA3AF', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#C2410C"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#wingoRevenueGradient)"
                  dot={false}
                  activeDot={{ r: 5, fill: '#C2410C', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* CHART 2: Peak Order Hours (Rounded Column Bar Chart) */}
        <section className="xl:col-span-5 bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl shadow-[0_2px_8px_rgba(18,23,33,0.07)] p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-[#E5E7EB]">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 strokeWidth={1.75} className="w-4 h-4 text-[#3F6F5A]" />
                <h3 className="text-sm font-bold text-[#121721]">ساعات الذروة وضغط الطلبات</h3>
              </div>
              <p className="text-xs text-[#4B5563] mt-0.5">
                توزيع الطلبات بالساعة (12:00 إلى 00:00)
              </p>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-bold text-[#4B5563] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#C2410C] inline-block" />
                <span>ذروة</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#3F6F5A] inline-block" />
                <span>عادي</span>
              </span>
            </div>
          </div>

          <div className="h-[280px] w-full min-w-0" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={peakHoursData}
                margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="hour"
                  stroke="#6B7280"
                  fontSize={10}
                  tickLine={false}
                  axisLine={{ stroke: '#E5E7EB' }}
                  interval={1}
                />
                <YAxis
                  stroke="#6B7280"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip cursor={{ fill: '#F8F7F4' }} content={<PeakHoursTooltip />} />
                <Bar dataKey="ordersCount" radius={[6, 6, 0, 0]} maxBarSize={32}>
                  {peakHoursData.map((entry, idx) => (
                    <Cell
                      key={`peak-bar-${idx}`}
                      fill={entry.isPeak ? '#C2410C' : '#3F6F5A'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* CHART 3: Category Breakdown Donut Chart + Top 5 Best-Selling Items */}
      <section className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl shadow-[0_2px_8px_rgba(18,23,33,0.07)] p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left/Top Side: Thin-Ring Donut Chart */}
          <div className="lg:col-span-5 flex flex-col justify-between pb-5 lg:pb-0 border-b lg:border-b-0 lg:border-l border-[#E5E7EB] lg:pl-6">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <PieChartIcon strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
                <h3 className="text-sm font-bold text-[#121721]">توزيع الإيرادات حسب الفئة</h3>
              </div>
              <span className="text-xs font-semibold text-[#4B5563]">4 فئات رئيسية</span>
            </div>

            <div className="h-[280px] w-full min-w-0 relative" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<CategoryTooltip />} />
                  <Pie
                    data={pieDisplayData}
                    dataKey="revenue"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="66%"
                    outerRadius="86%"
                    paddingAngle={3}
                    stroke="none"
                  >
                    {pieDisplayData.map((entry, idx) => (
                      <Cell key={`slice-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              {/* Total Revenue Centered Inside Donut Ring */}
              <div
                dir="rtl"
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6"
              >
                <span className="text-[11px] font-bold text-[#4B5563]">الإجمالي</span>
                <span className="tabular-nums text-base sm:text-lg font-extrabold text-[#121721] mt-0.5">
                  {categoryData.totalRevenue.toLocaleString('fr-DZ')}
                </span>
                <span className="text-[11px] font-bold text-[#6B7280]">دج</span>
              </div>
            </div>

            {/* Category Legend */}
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              {categoryData.slices.map((slice) => (
                <div
                  key={slice.name}
                  className="bg-[#F8F7F4] border border-[#E5E7EB] rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="font-bold text-[#121721] truncate">{slice.name}</span>
                  </div>
                  <span className="tabular-nums font-extrabold text-[#4B5563] shrink-0">
                    {slice.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right/Bottom Side: Ranked List of Top 5 Best-Selling Items */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[#E5E7EB]">
                <div className="flex items-center gap-2">
                  <Award strokeWidth={1.75} className="w-4 h-4 text-[#D97706]" />
                  <h3 className="text-sm font-bold text-[#121721]">الأكثر مبيعاً في القائمة</h3>
                </div>
                <span className="text-xs font-semibold text-[#4B5563]">أعلى 5 وجبات</span>
              </div>

              {topSellingItems.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#4B5563]">
                  لا توجد بيانات مبيعات مسجلة حتى الآن
                </div>
              ) : (
                <div className="space-y-4">
                  {topSellingItems.map((item) => {
                    const isTop = item.rank === 1;
                    return (
                      <div key={item.name} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`tabular-nums w-6 h-6 rounded-md flex items-center justify-center text-xs font-extrabold shrink-0 ${
                                isTop
                                  ? 'bg-[#C2410C] text-[#FFFFFF]'
                                  : 'bg-[#F8F7F4] text-[#1F2937] border border-[#D6D3CD]'
                              }`}
                            >
                              {item.rank}
                            </span>
                            <span className="font-bold text-[#121721] truncate">{item.name}</span>
                          </div>

                          <div className="tabular-nums text-left shrink-0 flex items-center gap-2">
                            <span className="font-extrabold text-[#121721]">{item.qty} طلب</span>
                            <span className="text-xs text-[#4B5563]">
                              ({item.revenue.toLocaleString('fr-DZ')} دج)
                            </span>
                          </div>
                        </div>

                        <div className="w-full h-2 bg-[#F3F4F6] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${item.percentage}%`,
                              backgroundColor: isTop ? '#C2410C' : '#3F6F5A',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#4B5563]">
              <span>يتم احتساب الإيرادات الصافية واستبعاد الطلبات الملغاة تلقائياً</span>
              <span className="tabular-nums font-bold text-[#121721]">WINGO! POS</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default SalesAnalytics;
