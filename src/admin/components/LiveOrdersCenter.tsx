// src/admin/components/LiveOrdersCenter.tsx
// Module 1: Live Orders Command Center (POS / KDS Style, Arabic RTL)

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useLenis } from 'lenis/react';
import {
  Search,
  Clock,
  Phone,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Printer,
  Volume2,
  VolumeX,
  RefreshCw,
  ShoppingBag,
  ChefHat,
  Truck,
  Store,
  User,
  X,
} from 'lucide-react';
import { gsap, useGSAP, Flip } from '../../lib/gsap';
import { resolveAdminItemName } from '../receiptPrinterHelper';

export interface LiveOrdersCenterProps {
  orders: any[];
  menuItems: any[];
  loading?: boolean;
  onUpdateOrderStatus: (orderId: number | string, newStatus: string) => Promise<void> | void;
  onPrintOrder: (order: any) => void;
  isSoundMuted?: boolean;
  onToggleSound?: () => void;
  autoPrintOnAccept?: boolean;
  onToggleAutoPrint?: () => void;
  onRefresh?: () => void;
}

type PipelineFilter = 'new' | 'preparing' | 'completed' | 'all';

function getRelativeTimeArabic(dateStr: string): string {
  try {
    const diff = Math.max(0, Date.now() - new Date(dateStr).getTime());
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'الآن';
    if (mins === 1) return 'منذ 1 د';
    if (mins < 60) return `منذ ${mins} د`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `منذ ${hours} س`;
    const days = Math.floor(hours / 24);
    return `منذ ${days} ي`;
  } catch {
    return '';
  }
}

function getOrderTypeInfo(order: any): { isDelivery: boolean; label: string } {
  const addr = String(order.customer_address || '').trim();
  const explicitType = String(order.order_type || order.delivery_type || '').toLowerCase();
  const fee = Number(order.delivery_fee || 0);

  if (
    explicitType === 'pickup' ||
    explicitType === 'takeaway' ||
    (fee === 0 && (addr === '' || addr.includes('استلام') || addr.includes('المطعم')))
  ) {
    return { isDelivery: false, label: 'استلام' };
  }
  return { isDelivery: true, label: 'توصيل' };
}

export const LiveOrdersCenter: React.FC<LiveOrdersCenterProps> = ({
  orders,
  menuItems,
  loading = false,
  onUpdateOrderStatus,
  onPrintOrder,
  isSoundMuted = false,
  onToggleSound,
  autoPrintOnAccept = false,
  onToggleAutoPrint,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activePipelineTab, setActivePipelineTab] = useState<PipelineFilter>('all');
  const [cancelModalOrder, setCancelModalOrder] = useState<any | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<Record<string | number, boolean>>({});

  const boardRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const prevTopOrderIdRef = useRef<string | number | null>(orders[0]?.id ?? null);
  const lenis = useLenis();

  // Pause Lenis background scroll while modal is open
  useEffect(() => {
    if (cancelModalOrder) {
      lenis?.stop();
    } else {
      lenis?.start();
    }
    return () => {
      lenis?.start();
    };
  }, [cancelModalOrder, lenis]);

  // Real-time Counts by Operational Stage
  const counts = useMemo(() => {
    const res = {
      all: orders.length,
      new: 0,
      preparing: 0,
      completed: 0,
    };

    orders.forEach((o) => {
      if (o.status === 'new') res.new++;
      else if (o.status === 'preparing') res.preparing++;
      else if (o.status === 'completed' || o.status === 'delivering') res.completed++;
    });

    return res;
  }, [orders]);

  // Filtered & Searched Orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (activePipelineTab === 'new' && order.status !== 'new') return false;
      if (activePipelineTab === 'preparing' && order.status !== 'preparing') return false;
      if (
        activePipelineTab === 'completed' &&
        order.status !== 'completed' &&
        order.status !== 'delivering'
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const numMatch = String(order.order_number || order.id || '').toLowerCase().includes(query);
        const nameMatch = String(order.customer_name || '').toLowerCase().includes(query);
        const phoneMatch = String(order.customer_phone || '')
          .replace(/\s+/g, '')
          .includes(query.replace(/\s+/g, ''));
        if (!numMatch && !nameMatch && !phoneMatch) return false;
      }

      return true;
    });
  }, [orders, activePipelineTab, searchQuery]);

  const { contextSafe } = useGSAP({ scope: boardRef });

  // Capture Flip state before switching pipeline filter
  const handleSelectFilter = (nextTab: PipelineFilter) => {
    if (nextTab === activePipelineTab) return;
    if (boardRef.current) {
      const cards = boardRef.current.querySelectorAll('.order-ticket-card');
      if (cards.length > 0) {
        flipStateRef.current = Flip.getState(cards);
      }
    }
    setActivePipelineTab(nextTab);
  };

  // Animate Flip transitions when filtering or new orders enter
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { reduceMotion } = context.conditions || {};
          const cards = boardRef.current?.querySelectorAll('.order-ticket-card');

          if (reduceMotion) {
            flipStateRef.current = null;
            if (cards && cards.length > 0) {
              gsap.set(cards, { autoAlpha: 1, clearProps: 'transform' });
            }
            return;
          }

          if (flipStateRef.current && cards && cards.length > 0) {
            Flip.from(flipStateRef.current, {
              targets: cards,
              duration: 0.25,
              ease: 'power3.out',
              stagger: 0.02,
              simple: true,
              onEnter: (elements) =>
                gsap.fromTo(
                  elements,
                  { autoAlpha: 0, y: 12 },
                  {
                    autoAlpha: 1,
                    y: 0,
                    duration: 0.25,
                    ease: 'power3.out',
                    stagger: 0.02,
                    clearProps: 'transform,opacity,visibility',
                  }
                ),
            });
            flipStateRef.current = null;
          } else if (orders[0]?.id && orders[0].id !== prevTopOrderIdRef.current) {
            const newCard = boardRef.current?.querySelector(
              `.order-ticket-card[data-order-id="${orders[0].id}"]`
            );
            if (newCard) {
              gsap.fromTo(
                newCard,
                { autoAlpha: 0, y: -14, scale: 0.98 },
                {
                  autoAlpha: 1,
                  y: 0,
                  scale: 1,
                  duration: 0.25,
                  ease: 'power3.out',
                  clearProps: 'transform,opacity,visibility',
                }
              );
            }
          }

          prevTopOrderIdRef.current = orders[0]?.id ?? null;
        }
      );

      return () => mm.revert();
    },
    { scope: boardRef, dependencies: [activePipelineTab, filteredOrders.length, orders[0]?.id] }
  );

  // Tactile micro-feedback on action buttons
  const animateButtonPress = contextSafe((target: HTMLElement | null) => {
    if (!target) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      target,
      { scale: 0.96 },
      { scale: 1, duration: 0.2, ease: 'power3.out', clearProps: 'transform' }
    );
  });

  const handleStatusProgression = async (
    order: any,
    nextStatus: 'preparing' | 'completed',
    btnEl?: HTMLElement | null
  ) => {
    animateButtonPress(btnEl || null);
    const orderId = order.id;

    if (boardRef.current) {
      const cards = boardRef.current.querySelectorAll('.order-ticket-card');
      if (cards.length > 0) {
        flipStateRef.current = Flip.getState(cards);
      }
    }

    setIsUpdatingStatus((prev) => ({ ...prev, [orderId]: true }));
    try {
      await onUpdateOrderStatus(orderId, nextStatus);
      // Fast cashier workflow: auto-print thermal receipt on accepting a new order
      if (order.status === 'new' && nextStatus === 'preparing' && autoPrintOnAccept) {
        onPrintOrder(order);
      }
    } finally {
      setIsUpdatingStatus((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  const confirmCancelOrder = async () => {
    if (!cancelModalOrder) return;
    const orderId = cancelModalOrder.id;
    setIsUpdatingStatus((prev) => ({ ...prev, [orderId]: true }));
    try {
      await onUpdateOrderStatus(orderId, 'cancelled');
      setCancelModalOrder(null);
    } finally {
      setIsUpdatingStatus((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  const pipelineStages: {
    id: PipelineFilter;
    label: string;
    count: number;
    hasPulse?: boolean;
  }[] = [
    { id: 'new', label: 'طلبات جديدة', count: counts.new, hasPulse: counts.new > 0 },
    { id: 'preparing', label: 'قيد التحضير', count: counts.preparing },
    { id: 'completed', label: 'مكتملة / الأرشيف', count: counts.completed },
  ];

  return (
    <div ref={boardRef} className="w-full space-y-4" dir="rtl">
      {/* Top Toolbar: Search + Auto-print + Audio + Refresh */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Instant Search */}
        <div className="relative flex-1 min-w-0">
          <Search
            strokeWidth={1.75}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الطلب # أو رقم الهاتف أو الاسم..."
            className="w-full min-h-[44px] pr-10 pl-9 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:bg-white focus:border-red-600 focus:ring-1 focus:ring-red-600 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 flex items-center justify-center transition-colors"
            >
              <X strokeWidth={1.75} className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Fast Cashier Utility Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {onToggleAutoPrint && (
            <button
              type="button"
              role="switch"
              aria-checked={autoPrintOnAccept}
              onClick={onToggleAutoPrint}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-bold flex items-center gap-2 transition-colors ${
                autoPrintOnAccept
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0" />
              <span>طباعة تلقائية عند القبول</span>
              <span
                className={`w-8 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  autoPrintOnAccept ? 'bg-red-600 justify-start' : 'bg-slate-300 justify-end'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white block" />
              </span>
            </button>
          )}

          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              title={isSoundMuted ? 'تشغيل صوت تنبيه الطلبات' : 'كتم صوت تنبيه الطلبات'}
              className={`min-h-[44px] px-3.5 rounded-lg border flex items-center gap-2 text-xs font-bold transition-colors ${
                isSoundMuted
                  ? 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100/70'
              }`}
            >
              {isSoundMuted ? (
                <VolumeX strokeWidth={1.75} className="w-4 h-4" />
              ) : (
                <Volume2 strokeWidth={1.75} className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {isSoundMuted ? 'التنبيه مكتوم' : 'صوت التنبيه نشط'}
              </span>
            </button>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              aria-label="تحديث الطلبات"
              title="تحديث الطلبات"
              className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors flex items-center justify-center"
            >
              <RefreshCw
                strokeWidth={1.75}
                className={`w-4 h-4 ${loading ? 'animate-spin text-red-600' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      {/* 3-Stage Operational Filter Bar + Quick All Toggle */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <div className="inline-flex items-center bg-slate-100 border border-slate-200 p-1 rounded-xl gap-1">
            {pipelineStages.map((stage) => {
              const isActive = activePipelineTab === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => handleSelectFilter(stage.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-red-600 text-white'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-white'
                  }`}
                >
                  {stage.hasPulse && (
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span
                        className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                          isActive ? 'bg-white' : 'bg-red-600'
                        }`}
                      />
                      <span
                        className={`relative inline-flex rounded-full h-2 w-2 ${
                          isActive ? 'bg-white' : 'bg-red-600'
                        }`}
                      />
                    </span>
                  )}
                  <span>{stage.label}</span>
                  <span
                    className={`tabular-nums px-2 py-0.5 rounded-md text-xs font-extrabold ${
                      isActive ? 'bg-red-700 text-white' : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    {stage.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleSelectFilter('all')}
            className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold border flex items-center gap-2 whitespace-nowrap transition-colors ${
              activePipelineTab === 'all'
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>الكل</span>
            <span
              className={`tabular-nums px-2 py-0.5 rounded-md text-xs font-extrabold ${
                activePipelineTab === 'all'
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {counts.all}
            </span>
          </button>
        </div>
      </div>

      {/* Orders Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 animate-pulse"
            >
              <div className="flex justify-between items-center">
                <div className="h-5 bg-slate-200 rounded w-28" />
                <div className="h-6 bg-slate-200 rounded-md w-20" />
              </div>
              <div className="h-4 bg-slate-100 rounded w-3/4" />
              <div className="h-24 bg-slate-50 rounded-lg border border-slate-100" />
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <div className="h-11 bg-slate-200 rounded-lg flex-1" />
                <div className="h-11 bg-slate-100 rounded-lg w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mb-3">
            <ShoppingBag strokeWidth={1.75} className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 mb-1">لا توجد طلبات مطابقة</h3>
          <p className="text-xs text-slate-500 max-w-sm">
            {searchQuery
              ? 'لا توجد نتائج تطابق رقم الطلب أو رقم الهاتف المدخل.'
              : 'ستظهر الطلبات الجديدة هنا فور وصولها مع التنبيه الصوتي.'}
          </p>
          {(searchQuery || activePipelineTab !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                handleSelectFilter('all');
              }}
              className="mt-4 min-h-[44px] px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
            >
              عرض كل الطلبات
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {filteredOrders.map((order) => {
            const orderId = order.id;
            const itemsList = Array.isArray(order.items) ? order.items : [];
            const orderDate = new Date(order.created_at || Date.now());
            const timeFormatted = orderDate.toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
            });
            const relativeTime = getRelativeTimeArabic(order.created_at);
            const cleanPhone = (order.customer_phone || '').replace(/[\s\-\.\(\)]/g, '');
            const orderType = getOrderTypeInfo(order);

            // Semantic Status Badge Styling (Subtle Tints Only)
            let badgeText = 'جديد';
            let badgeClasses = 'bg-[#FEF2F2] text-[#DC2626] border-red-200';
            if (order.status === 'preparing') {
              badgeText = 'قيد التحضير';
              badgeClasses = 'bg-[#EFF6FF] text-[#1D4ED8] border-blue-200';
            } else if (order.status === 'completed' || order.status === 'delivering') {
              badgeText = order.status === 'delivering' ? 'في التوصيل' : 'مكتمل';
              badgeClasses = 'bg-[#ECFDF5] text-[#047857] border-emerald-200';
            } else if (order.status === 'cancelled') {
              badgeText = 'ملغى';
              badgeClasses = 'bg-slate-100 text-slate-600 border-slate-200';
            }

            const isActionLoading = !!isUpdatingStatus[orderId];
            const isNewOrder = order.status === 'new';

            return (
              <article
                key={orderId}
                data-order-id={orderId}
                className={`order-ticket-card bg-white rounded-xl border flex flex-col justify-between transition-colors ${
                  isNewOrder ? 'border-red-300 ring-1 ring-red-100' : 'border-slate-200'
                }`}
              >
                <div>
                  {/* Header Row: #OrderNum, Elapsed Time, Order Type Badge, Status Pill */}
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isNewOrder && (
                        <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" />
                      )}
                      <span
                        dir="ltr"
                        className="tabular-nums text-base font-extrabold text-slate-900 tracking-tight"
                      >
                        #{order.order_number || order.id}
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-slate-500 flex items-center gap-1">
                        <Clock strokeWidth={1.75} className="w-3.5 h-3.5 text-slate-400" />
                        <span>{relativeTime}</span>
                        <span className="text-slate-300">•</span>
                        <span>{timeFormatted}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                        {orderType.isDelivery ? (
                          <Truck strokeWidth={1.75} className="w-3 h-3 text-slate-500" />
                        ) : (
                          <Store strokeWidth={1.75} className="w-3 h-3 text-slate-500" />
                        )}
                        <span>{orderType.label}</span>
                      </span>

                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${badgeClasses} whitespace-nowrap`}
                      >
                        {badgeText}
                      </span>
                    </div>
                  </div>

                  {/* Concise Customer Strip */}
                  <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900 min-w-0">
                        <User strokeWidth={1.75} className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{order.customer_name || 'زبون WINGO!'}</span>
                      </div>

                      {order.customer_phone && (
                        <a
                          href={`tel:${cleanPhone}`}
                          dir="ltr"
                          className="tabular-nums inline-flex items-center gap-1 font-bold text-slate-700 hover:text-red-600 transition-colors"
                        >
                          <Phone strokeWidth={1.75} className="w-3.5 h-3.5 text-slate-400" />
                          <span>{order.customer_phone}</span>
                        </a>
                      )}
                    </div>

                    {orderType.isDelivery && (
                      <div className="flex items-start gap-1.5 text-slate-600">
                        <MapPin
                          strokeWidth={1.75}
                          className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">
                          {order.customer_address || 'توصيل محلي — المدية'}
                        </span>
                      </div>
                    )}

                    {order.notes && (
                      <div className="flex items-start gap-1.5 text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-md mt-1.5 font-medium">
                        <AlertCircle
                          strokeWidth={1.75}
                          className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600"
                        />
                        <span>{order.notes}</span>
                      </div>
                    )}
                  </div>

                  {/* Structured Item Breakdown */}
                  <div
                    data-lenis-prevent
                    className="px-4 py-3 max-h-60 overflow-y-auto overscroll-contain space-y-2.5"
                  >
                    {itemsList.map((it: any, idx: number) => {
                      const sauce = resolveAdminItemName(it.sauceName || it.sauceId, menuItems);
                      const unitPrice = Number(it.unitPrice || it.price || 0);
                      const qty = Number(it.qty) || 1;
                      const lineTotal = unitPrice * qty;

                      let dipsStr = '';
                      if (
                        it.dipsBreakdown &&
                        Array.isArray(it.dipsBreakdown.items) &&
                        it.dipsBreakdown.items.length > 0
                      ) {
                        dipsStr = it.dipsBreakdown.items
                          .map((d: any) => `${resolveAdminItemName(d.name || d.id, menuItems)} ×${d.qty}`)
                          .join('، ');
                      } else if (it.selectedDips) {
                        const arr = Object.keys(it.selectedDips).filter((k) => it.selectedDips[k] > 0);
                        if (arr.length > 0) {
                          dipsStr = arr
                            .map((k) => `${resolveAdminItemName(k, menuItems)} ×${it.selectedDips[k]}`)
                            .join('، ');
                        }
                      }

                      let sidesStr = '';
                      if (
                        it.resolvedSides &&
                        Array.isArray(it.resolvedSides) &&
                        it.resolvedSides.length > 0
                      ) {
                        sidesStr = it.resolvedSides
                          .map((s: any) => `${resolveAdminItemName(s.name || s.id, menuItems)} ×${s.qty}`)
                          .join('، ');
                      } else if (it.selectedSides) {
                        const arr = Object.keys(it.selectedSides).filter(
                          (k) => it.selectedSides[k] > 0
                        );
                        if (arr.length > 0) {
                          sidesStr = arr
                            .map((k) => `${resolveAdminItemName(k, menuItems)} ×${it.selectedSides[k]}`)
                            .join('، ');
                        }
                      }

                      return (
                        <div
                          key={idx}
                          className="pb-2.5 border-b border-slate-100 last:border-0 last:pb-0"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="text-sm font-bold text-slate-900 leading-snug">
                              <span className="tabular-nums text-red-600 font-extrabold me-1.5">
                                {qty} ×
                              </span>
                              <span>{it.title || it.boxCode || it.name || 'وجبة أجنحة'}</span>
                            </div>
                            <span className="tabular-nums text-xs font-bold text-slate-600 shrink-0">
                              {lineTotal.toLocaleString('fr-DZ')} دج
                            </span>
                          </div>

                          {(it.wingsCount || sauce || it.spiceTitle || it.includesSummary || dipsStr || sidesStr) && (
                            <div className="mt-1.5 ps-3 border-s-2 border-slate-200 text-xs text-slate-600 space-y-0.5">
                              {it.wingsCount && (
                                <div className="tabular-nums">الحجم: {it.wingsCount} قطع أجنحة</div>
                              )}
                              {sauce && (
                                <div>
                                  الصوص: <span className="font-semibold text-slate-800">{sauce}</span>
                                  {it.spiceTitle && (
                                    <span className="text-slate-500"> ({it.spiceTitle})</span>
                                  )}
                                </div>
                              )}
                              {it.includesSummary && <div>المحتويات: {it.includesSummary}</div>}
                              {dipsStr && <div>صوصات جانبية: {dipsStr}</div>}
                              {sidesStr && <div>إضافات: {sidesStr}</div>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sticky Card Footer: Total + 1-Tap Actions */}
                <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-200 rounded-b-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">الإجمالي المطلوب</span>
                    <span className="tabular-nums text-base font-extrabold text-slate-900">
                      {Number(order.total || 0).toLocaleString('fr-DZ')} دج
                    </span>
                  </div>

                  {/* 1-Tap Actions */}
                  <div className="flex items-center gap-2">
                    {order.status === 'new' && (
                      <>
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={(e) => handleStatusProgression(order, 'preparing', e.currentTarget)}
                          className="flex-1 min-h-[44px] px-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <ChefHat strokeWidth={1.75} className="w-4 h-4 shrink-0" />
                          <span>قبول وبدء التحضير</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            animateButtonPress(e.currentTarget);
                            onPrintOrder(order);
                          }}
                          className="min-h-[44px] px-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0 text-slate-600" />
                          <span>طباعة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCancelModalOrder(order)}
                          aria-label="إلغاء الطلب"
                          title="إلغاء الطلب"
                          className="min-h-[44px] min-w-[44px] bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-500 hover:text-red-600 rounded-lg flex items-center justify-center transition-colors"
                        >
                          <XCircle strokeWidth={1.75} className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    {order.status === 'preparing' && (
                      <>
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={(e) => handleStatusProgression(order, 'completed', e.currentTarget)}
                          className="flex-1 min-h-[44px] px-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <CheckCircle2 strokeWidth={1.75} className="w-4 h-4 shrink-0" />
                          <span>تم التجهيز / إكمال</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            animateButtonPress(e.currentTarget);
                            onPrintOrder(order);
                          }}
                          className="min-h-[44px] px-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0 text-slate-600" />
                          <span>إعادة طباعة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCancelModalOrder(order)}
                          aria-label="إلغاء الطلب"
                          title="إلغاء الطلب"
                          className="min-h-[44px] min-w-[44px] bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-500 hover:text-red-600 rounded-lg flex items-center justify-center transition-colors"
                        >
                          <XCircle strokeWidth={1.75} className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    {order.status === 'delivering' && (
                      <>
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={(e) => handleStatusProgression(order, 'completed', e.currentTarget)}
                          className="flex-1 min-h-[44px] px-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <CheckCircle2 strokeWidth={1.75} className="w-4 h-4 shrink-0" />
                          <span>تأكيد الإكمال</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            animateButtonPress(e.currentTarget);
                            onPrintOrder(order);
                          }}
                          className="min-h-[44px] px-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0 text-slate-600" />
                          <span>إعادة طباعة</span>
                        </button>
                      </>
                    )}

                    {(order.status === 'completed' || order.status === 'cancelled') && (
                      <button
                        type="button"
                        onClick={(e) => {
                          animateButtonPress(e.currentTarget);
                          onPrintOrder(order);
                        }}
                        className="w-full min-h-[44px] px-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0 text-slate-600" />
                        <span>إعادة طباعة الوصل</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Cancel Order Confirmation Modal */}
      {cancelModalOrder && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overscroll-contain"
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 space-y-4 text-right shadow-lg"
            dir="rtl"
          >
            <div className="w-11 h-11 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
              <XCircle strokeWidth={1.75} className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="text-base font-bold text-slate-900 tabular-nums">
                تأكيد إلغاء الطلب #{cancelModalOrder.order_number || cancelModalOrder.id}
              </h4>
              <p className="text-xs text-slate-500">
                سيتم نقل الطلب إلى حالة ملغى ولن يتم احتسابه ضمن مبيعات اليوم.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={confirmCancelOrder}
                className="flex-1 min-h-[44px] bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm rounded-lg transition-colors"
              >
                تأكيد الإلغاء
              </button>
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                className="flex-1 min-h-[44px] bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs sm:text-sm rounded-lg transition-colors"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveOrdersCenter;
