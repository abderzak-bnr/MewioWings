// src/admin/components/SalesAnalytics.tsx
// Module 3: Executive Daily Sales & Top Items Breakdown (Warm Commercial Palette, Arabic RTL)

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
  isDemoMode?: boolean;
  onToggleDemoMode?: () => void;
}

function toLocalDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const SalesAnalytics: React.FC<SalesAnalyticsProps> = ({
  orders,
  menuItems = [],
  isDemoMode = false,
  onToggleDemoMode,
}) => {
  const [chartMode, setChartMode] = useState<'daily' | 'hourly'>('daily');
  const containerRef = useRef<HTMLDivElement>(null);

  const [displayKpis, setDisplayKpis] = useState({
    todayRevenue: 0,
    activeOrders: 0,
    completedOrders: 0,
    avgOrderValue: 0,
  });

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

  // Today's hourly revenue dataset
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

  // Top 5 Best-Selling Meals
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
    const rankColors = ['#C2410C', '#3F6F5A', '#1F2937', '#D97706', '#4B5563'];

    return sorted.slice(0, 5).map((item, idx) => ({
      ...item,
      rank: idx + 1,
      percentage: Math.round((item.qty / maxQty) * 100),
      barColor: rankColors[idx] || '#1F2937',
    }));
  }, [orders, menuItems]);

  const activeChartData = chartMode === 'daily' ? dailyData : hourlyData;

  return (
    <div ref={containerRef} className="w-full space-y-5" dir="rtl">
      {isDemoMode && (
        <div className="bg-[#FFF7ED] border-[1.5px] border-[#FDBA74] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#9A3412] font-bold">
            <Database strokeWidth={1.75} className="w-4 h-4 text-[#C2410C] shrink-0" />
            <span>
              يتم احتساب الإحصائيات والرسوم البيانية من البيانات التجريبية للمعاينة.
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
        {/* KPI 1: Today's Revenue + Yesterday Comparison */}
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

        {/* KPI 2: Active Orders */}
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

        {/* KPI 3: Completed Orders */}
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

        {/* KPI 4: Average Order Value */}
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

      {/* Sales Chart & Top-5 Meals Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Revenue Bar Chart (#C2410C, #3F6F5A, #1F2937, #D97706) */}
        <div className="lg:col-span-2 bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2">
              <BarChart3 strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
              <div>
                <h3 className="text-sm font-bold text-[#121721]">أداء المبيعات</h3>
                <p className="text-xs text-[#4B5563]">
                  {chartMode === 'daily'
                    ? 'الإيرادات اليومية خلال آخر 7 أيام (دج)'
                    : 'الإيرادات بالساعة لطلبات اليوم (دج)'}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center bg-[#F8F7F4] border border-[#D6D3CD] p-1 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartMode('daily')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-bold transition-colors ${
                  chartMode === 'daily'
                    ? 'bg-[#1F2937] text-[#FFFFFF]'
                    : 'text-[#4B5563] hover:text-[#121721]'
                }`}
              >
                آخر 7 أيام
              </button>
              <button
                type="button"
                onClick={() => setChartMode('hourly')}
                className={`min-h-[36px] px-3 rounded-md text-xs font-bold transition-colors ${
                  chartMode === 'hourly'
                    ? 'bg-[#1F2937] text-[#FFFFFF]'
                    : 'text-[#4B5563] hover:text-[#121721]'
                }`}
              >
                حسب الساعة (اليوم)
              </button>
            </div>
          </div>

          <div className="w-full h-64 sm:h-72" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke="#4B5563"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: '#D6D3CD' }}
                />
                <YAxis
                  stroke="#4B5563"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => (val >= 1000 ? `${Math.round(val / 1000)}k` : String(val))}
                />
                <Tooltip
                  cursor={{ fill: '#F8F7F4' }}
                  contentStyle={{
                    backgroundColor: '#1F2937',
                    border: '1px solid #374151',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontFamily: 'Cairo, sans-serif',
                    direction: 'rtl',
                    textAlign: 'right',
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
                      fill={entry.isCurrent ? '#C2410C' : idx % 2 === 0 ? '#3F6F5A' : '#1F2937'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 5 Best-Selling Meals */}
        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <Award strokeWidth={1.75} className="w-4 h-4 text-[#D97706]" />
                <h3 className="text-sm font-bold text-[#121721]">الأكثر طلباً</h3>
              </div>
              <span className="text-xs font-semibold text-[#4B5563]">أعلى 5 أصناف</span>
            </div>

            {topSellingItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#4B5563]">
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
                              ? 'bg-[#C2410C] text-[#FFFFFF]'
                              : item.rank === 2
                              ? 'bg-[#3F6F5A] text-[#FFFFFF]'
                              : 'bg-[#F8F7F4] text-[#121721] border border-[#D6D3CD]'
                          }`}
                        >
                          {item.rank}
                        </span>
                        <span className="font-bold text-[#121721] truncate">{item.name}</span>
                      </div>
                      <div className="tabular-nums text-left shrink-0">
                        <span className="font-extrabold text-[#121721]">{item.qty} طلب</span>
                        <span className="text-[#4B5563] ms-1.5">
                          • {item.revenue.toLocaleString('fr-DZ')} دج
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2 bg-[#F8F7F4] border border-[#E5E7EB] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${item.percentage}%`, backgroundColor: item.barColor }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-[#E5E7EB] text-[11px] text-[#4B5563]">
            يتم احتساب الإيرادات واستبعاد الطلبات الملغاة تلقائياً
          </div>
        </div>
      </div>
    </div>
  );
};

export default SalesAnalytics;
