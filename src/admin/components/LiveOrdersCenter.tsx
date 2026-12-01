// src/admin/components/LiveOrdersCenter.tsx
// Module 1: Live Orders Command Center (Warm Commercial POS / KDS Style, Arabic RTL)

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useLenis } from 'lenis/react';
import {
  Search,
  Clock,
  Phone,
  MapPin,
  Check,
  XCircle,
  AlertTriangle,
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
  Bell,
  Database,
} from 'lucide-react';
import { gsap, useGSAP, Flip } from '../../lib/gsap';
import { resolveAdminItemName } from '../receiptPrinterHelper';
import { extractOrderPromoInfo, formatPriceDZD } from '../../lib/pricing';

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
  isDemoMode?: boolean;
  onToggleDemoMode?: () => void;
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
  isDemoMode = false,
  onToggleDemoMode,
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
    <div ref={boardRef} className="w-full space-y-5" dir="rtl">
      {/* Demo Preview Notice Banner (when previewing sample dataset) */}
      {isDemoMode && (
        <div className="bg-[#FFF7ED] border-[1.5px] border-[#FDBA74] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#9A3412] font-bold">
            <Database strokeWidth={1.75} className="w-4 h-4 text-[#C2410C] shrink-0" />
            <span>
              وضع البيانات التجريبية مفعّل للمعاينة — يتم عرض طلبات جزائرية نموذجية دون المساس بقاعدة البيانات الحية.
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

      {/* Top Toolbar: Search + Auto-print + Audio + Demo + Refresh */}
      <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-3 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            strokeWidth={1.75}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5563] pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الطلب # أو رقم الهاتف أو الاسم..."
            className="w-full min-h-[44px] pr-10 pl-9 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] placeholder:text-[#4B5563]/70 text-sm focus:outline-none focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-[#4B5563] hover:text-[#121721] hover:bg-[#E5E7EB] flex items-center justify-center transition-colors"
            >
              <X strokeWidth={1.75} className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Utility Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {onToggleDemoMode && (
            <button
              type="button"
              onClick={onToggleDemoMode}
              className={`min-h-[44px] px-3.5 rounded-lg border-[1.5px] text-xs font-bold flex items-center gap-2 transition-colors ${
                isDemoMode
                  ? 'bg-[#FFF7ED] border-[#C2410C] text-[#C2410C]'
                  : 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563] hover:text-[#121721] hover:bg-[#F8F7F4]'
              }`}
            >
              <Database strokeWidth={1.75} className="w-4 h-4 shrink-0" />
              <span>بيانات تجريبية</span>
            </button>
          )}

          {onToggleAutoPrint && (
            <button
              type="button"
              role="switch"
              aria-checked={autoPrintOnAccept}
              onClick={onToggleAutoPrint}
              className={`min-h-[44px] px-3.5 rounded-lg border-[1.5px] text-xs font-bold flex items-center gap-2 transition-colors ${
                autoPrintOnAccept
                  ? 'bg-[#FFF7ED] border-[#C2410C] text-[#C2410C]'
                  : 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563] hover:text-[#121721] hover:bg-[#F8F7F4]'
              }`}
            >
              <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0" />
              <span>طباعة تلقائية عند القبول</span>
              <span
                className={`w-8 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  autoPrintOnAccept ? 'bg-[#C2410C] justify-start' : 'bg-[#D6D3CD] justify-end'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-[#FFFFFF] block" />
              </span>
            </button>
          )}

          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              title={isSoundMuted ? 'تشغيل صوت تنبيه الطلبات' : 'كتم صوت تنبيه الطلبات'}
              className={`min-h-[44px] px-3.5 rounded-lg border-[1.5px] flex items-center gap-2 text-xs font-bold transition-colors ${
                isSoundMuted
                  ? 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563] hover:bg-[#F8F7F4]'
                  : 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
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
              className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] text-[#4B5563] hover:text-[#121721] hover:bg-[#F8F7F4] transition-colors flex items-center justify-center"
            >
              <RefreshCw
                strokeWidth={1.75}
                className={`w-4 h-4 ${loading ? 'animate-spin text-[#C2410C]' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      {/* 3-Stage Operational Filter Bar + Quick All Toggle */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <div className="inline-flex items-center bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] p-1 rounded-xl gap-1">
            {pipelineStages.map((stage) => {
              const isActive = activePipelineTab === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => handleSelectFilter(stage.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#C2410C] text-[#FFFFFF]'
                      : 'text-[#4B5563] hover:text-[#121721] hover:bg-[#F8F7F4]'
                  }`}
                >
                  {stage.hasPulse && (
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span
                        className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                          isActive ? 'bg-[#FFFFFF]' : 'bg-[#C2410C]'
                        }`}
                      />
                      <span
                        className={`relative inline-flex rounded-full h-2 w-2 ${
                          isActive ? 'bg-[#FFFFFF]' : 'bg-[#C2410C]'
                        }`}
                      />
                    </span>
                  )}
                  <span>{stage.label}</span>
                  <span
                    className={`tabular-nums px-2 py-0.5 rounded-md text-xs font-extrabold ${
                      isActive
                        ? 'bg-[#9A3412] text-[#FFFFFF]'
                        : 'bg-[#F8F7F4] text-[#121721] border border-[#D6D3CD]'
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
            className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold border-[1.5px] flex items-center gap-2 whitespace-nowrap transition-colors ${
              activePipelineTab === 'all'
                ? 'bg-[#1F2937] border-[#1F2937] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563] hover:text-[#121721] hover:bg-[#F8F7F4]'
            }`}
          >
            <span>الكل</span>
            <span
              className={`tabular-nums px-2 py-0.5 rounded-md text-xs font-extrabold ${
                activePipelineTab === 'all'
                  ? 'bg-[#374151] text-[#FFFFFF]'
                  : 'bg-[#F8F7F4] text-[#121721] border border-[#D6D3CD]'
              }`}
            >
              {counts.all}
            </span>
          </button>
        </div>
      </div>

      {/* Orders Grid (gap-5 = 20px, Unmistakably Separated Ticket Cards) */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl p-4 space-y-4 animate-pulse shadow-[0_2px_8px_rgba(18,23,33,0.07)]"
            >
              <div className="flex justify-between items-center pb-3 border-b border-[#E5E7EB]">
                <div className="h-5 bg-[#E5E7EB] rounded w-28" />
                <div className="h-6 bg-[#F3F4F6] rounded-md w-20" />
              </div>
              <div className="h-4 bg-[#F3F4F6] rounded w-3/4" />
              <div className="h-24 bg-[#F8F7F4] rounded-lg border border-[#E5E7EB]" />
              <div className="flex gap-2 pt-3 border-t border-[#E5E7EB]">
                <div className="h-11 bg-[#E5E7EB] rounded-lg flex-1" />
                <div className="h-11 bg-[#F3F4F6] rounded-lg w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] rounded-xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-xl bg-[#F8F7F4] border border-[#D6D3CD] flex items-center justify-center text-[#4B5563] mb-3">
            <ShoppingBag strokeWidth={1.75} className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#121721] mb-1">لا توجد طلبات مطابقة</h3>
          <p className="text-xs text-[#4B5563] max-w-sm">
            {searchQuery
              ? 'لا توجد نتائج تطابق رقم الطلب أو رقم الهاتف المدخل.'
              : 'ستظهر الطلبات الجديدة هنا فور وصولها، أو يمكنك تفعيل وضع البيانات التجريبية للمعاينة.'}
          </p>
          <div className="mt-4 flex items-center gap-2 flex-wrap justify-center">
            {(searchQuery || activePipelineTab !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  handleSelectFilter('all');
                }}
                className="min-h-[44px] px-4 rounded-lg bg-[#1F2937] hover:bg-[#111827] text-[#FFFFFF] text-xs font-bold transition-colors"
              >
                عرض كل الطلبات
              </button>
            )}
            {onToggleDemoMode && !isDemoMode && (
              <button
                type="button"
                onClick={onToggleDemoMode}
                className="min-h-[44px] px-4 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-[#FFFFFF] text-xs font-bold transition-colors"
              >
                عرض البيانات التجريبية
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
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
            const { promoCode, discountAmount, total: resolvedOrderTotal } = extractOrderPromoInfo(order);

            const isNewOrder = order.status === 'new';
            const isPreparing = order.status === 'preparing';
            const isCompleted = order.status === 'completed' || order.status === 'delivering';
            const isCancelled = order.status === 'cancelled';

            let statusLabel = 'طلب جديد';
            let statusBadgeClasses = 'bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74]';
            let StatusIcon = Bell;
            let statusIconColor = 'text-[#C2410C]';

            if (isPreparing) {
              statusLabel = 'قيد التحضير';
              statusBadgeClasses = 'bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/40';
              StatusIcon = Clock;
              statusIconColor = 'text-[#92400E]';
            } else if (isCompleted) {
              statusLabel = order.status === 'delivering' ? 'في التوصيل' : 'مكتمل';
              statusBadgeClasses = 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]';
              StatusIcon = Check;
              statusIconColor = 'text-[#16A34A]';
            } else if (isCancelled) {
              statusLabel = 'ملغى';
              statusBadgeClasses = 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]';
              StatusIcon = XCircle;
              statusIconColor = 'text-[#DC2626]';
            }

            const isActionLoading = !!isUpdatingStatus[orderId];

            return (
              <article
                key={orderId}
                data-order-id={orderId}
                className={`order-ticket-card rounded-xl border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.07)] hover:shadow-[0_6px_16px_rgba(18,23,33,0.11)] flex flex-col justify-between transition-shadow ${
                  isNewOrder
                    ? 'bg-[#FFF7ED] border-r-[4px] border-r-[#C2410C]'
                    : 'bg-[#FFFFFF]'
                }`}
              >
                <div>
                  {/* 1. Header Row: #OrderNumber + time + order type + status badge */}
                  <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        dir="ltr"
                        className="tabular-nums text-base font-extrabold text-[#121721] tracking-tight"
                      >
                        #{order.order_number || order.id}
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-[#4B5563] flex items-center gap-1">
                        <Clock strokeWidth={1.75} className="w-3.5 h-3.5 text-[#4B5563]" />
                        <span>{relativeTime}</span>
                        <span className="text-[#D6D3CD]">•</span>
                        <span>{timeFormatted}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#F8F7F4] text-[#121721] border border-[#D6D3CD]">
                        {orderType.isDelivery ? (
                          <Truck strokeWidth={1.75} className="w-3 h-3 text-[#4B5563]" />
                        ) : (
                          <Store strokeWidth={1.75} className="w-3 h-3 text-[#4B5563]" />
                        )}
                        <span>{orderType.label}</span>
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-md ${statusBadgeClasses} whitespace-nowrap`}
                      >
                        <StatusIcon strokeWidth={2} className={`w-3.5 h-3.5 ${statusIconColor}`} />
                        <span>{statusLabel}</span>
                      </span>
                    </div>
                  </div>

                  {/* 2. Customer Name / Phone / Address */}
                  <div
                    className={`px-4 py-3 border-b border-[#E5E7EB] text-xs space-y-1.5 ${
                      isNewOrder ? 'bg-[#FFF7ED]' : 'bg-[#F8F7F4]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 font-bold text-[#121721] min-w-0">
                        <User strokeWidth={1.75} className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                        <span className="truncate">{order.customer_name || 'زبون WINGO!'}</span>
                      </div>

                      {order.customer_phone && (
                        <a
                          href={`tel:${cleanPhone}`}
                          dir="ltr"
                          className="tabular-nums inline-flex items-center gap-1 font-bold text-[#C2410C] hover:text-[#9A3412] transition-colors"
                        >
                          <Phone strokeWidth={1.75} className="w-3.5 h-3.5" />
                          <span>{order.customer_phone}</span>
                        </a>
                      )}
                    </div>

                    {orderType.isDelivery && (
                      <div className="flex items-start gap-1.5 text-[#4B5563]">
                        <MapPin
                          strokeWidth={1.75}
                          className="w-3.5 h-3.5 text-[#4B5563] shrink-0 mt-0.5"
                        />
                        <span className="leading-snug">
                          {order.customer_address || 'توصيل محلي — المدية'}
                        </span>
                      </div>
                    )}

                    {order.notes && (
                      <div className="flex items-start gap-1.5 text-[#92400E] bg-[#FEF3C7] border border-[#F59E0B]/40 px-2.5 py-1.5 rounded-md mt-1 font-semibold">
                        <AlertTriangle
                          strokeWidth={1.75}
                          className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D97706]"
                        />
                        <span>{order.notes}</span>
                      </div>
                    )}
                  </div>

                  {/* 3. Itemized Meals & Sauces List */}
                  <div
                    data-lenis-prevent
                    className={`px-4 py-3 max-h-60 overflow-y-auto overscroll-contain space-y-2.5 ${
                      isNewOrder ? 'bg-[#FFFFFF]/70' : 'bg-[#FFFFFF]'
                    }`}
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
                          className="pb-2.5 border-b border-[#E5E7EB] last:border-0 last:pb-0"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="text-sm font-bold text-[#121721] leading-snug">
                              <span className="tabular-nums text-[#C2410C] font-extrabold me-1.5">
                                {qty} ×
                              </span>
                              <span>{it.title || it.boxCode || it.name || 'وجبة أجنحة'}</span>
                            </div>
                            <span dir="ltr" className="tabular-nums text-xs font-bold text-[#4B5563] shrink-0">
                              {formatPriceDZD(lineTotal)}
                            </span>
                          </div>

                          {(it.wingsCount || sauce || it.spiceTitle || it.includesSummary || dipsStr || sidesStr) && (
                            <div className="mt-1.5 ps-3 border-s-2 border-[#D6D3CD] text-xs text-[#4B5563] space-y-0.5">
                              {it.wingsCount && (
                                <div className="tabular-nums">الحجم: {it.wingsCount} قطع أجنحة</div>
                              )}
                              {sauce && (
                                <div>
                                  الصوص: <span className="font-semibold text-[#121721]">{sauce}</span>
                                  {it.spiceTitle && (
                                    <span className="text-[#C2410C] font-medium"> ({it.spiceTitle})</span>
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

                {/* 4. Card Footer: Total + 1-Tap Action Row */}
                <div className="px-4 py-3 bg-[#F8F7F4] border-t border-[#E5E7EB] rounded-b-xl space-y-2.5">
                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between text-xs font-bold text-[#15803D] bg-[#DCFCE7] border border-[#86EFAC] rounded-lg px-2.5 py-1">
                      <span>خصم{promoCode ? ` (${promoCode})` : ''}</span>
                      <span dir="ltr" className="tabular-nums">
                        -{formatPriceDZD(discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#4B5563]">الإجمالي المطلوب</span>
                    <span dir="ltr" className="tabular-nums text-base font-extrabold text-[#121721]">
                      {formatPriceDZD(resolvedOrderTotal)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isNewOrder && (
                      <>
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={(e) => handleStatusProgression(order, 'preparing', e.currentTarget)}
                          className="flex-1 min-h-[44px] px-3 bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 text-[#FFFFFF] font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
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
                          className="min-h-[44px] px-3.5 bg-[#FFFFFF] hover:bg-[#F3F4F6] border-[1.5px] border-[#D6D3CD] text-[#121721] font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0 text-[#4B5563]" />
                          <span>طباعة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCancelModalOrder(order)}
                          aria-label="إلغاء الطلب"
                          title="إلغاء الطلب"
                          className="min-h-[44px] min-w-[44px] bg-[#FFFFFF] hover:bg-[#FEE2E2] border-[1.5px] border-[#D6D3CD] hover:border-[#FCA5A5] text-[#4B5563] hover:text-[#DC2626] rounded-lg flex items-center justify-center transition-colors"
                        >
                          <XCircle strokeWidth={1.75} className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    {isPreparing && (
                      <>
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={(e) => handleStatusProgression(order, 'completed', e.currentTarget)}
                          className="flex-1 min-h-[44px] px-3 bg-[#3F6F5A] hover:bg-[#325948] disabled:opacity-60 text-[#FFFFFF] font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Check strokeWidth={2} className="w-4 h-4 shrink-0" />
                          <span>تم التجهيز / إكمال</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            animateButtonPress(e.currentTarget);
                            onPrintOrder(order);
                          }}
                          className="min-h-[44px] px-3.5 bg-[#FFFFFF] hover:bg-[#F3F4F6] border-[1.5px] border-[#D6D3CD] text-[#121721] font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0 text-[#4B5563]" />
                          <span>إعادة طباعة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCancelModalOrder(order)}
                          aria-label="إلغاء الطلب"
                          title="إلغاء الطلب"
                          className="min-h-[44px] min-w-[44px] bg-[#FFFFFF] hover:bg-[#FEE2E2] border-[1.5px] border-[#D6D3CD] hover:border-[#FCA5A5] text-[#4B5563] hover:text-[#DC2626] rounded-lg flex items-center justify-center transition-colors"
                        >
                          <XCircle strokeWidth={1.75} className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    {(isCompleted || isCancelled) && (
                      <>
                        {order.status === 'delivering' && (
                          <button
                            type="button"
                            disabled={isActionLoading}
                            onClick={(e) => handleStatusProgression(order, 'completed', e.currentTarget)}
                            className="flex-1 min-h-[44px] px-3 bg-[#3F6F5A] hover:bg-[#325948] disabled:opacity-60 text-[#FFFFFF] font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Check strokeWidth={2} className="w-4 h-4 shrink-0" />
                            <span>تأكيد الإكمال</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            animateButtonPress(e.currentTarget);
                            onPrintOrder(order);
                          }}
                          className={`${
                            order.status === 'delivering' ? 'px-3.5' : 'w-full'
                          } min-h-[44px] bg-[#FFFFFF] hover:bg-[#F3F4F6] border-[1.5px] border-[#D6D3CD] text-[#121721] font-bold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors`}
                        >
                          <Printer strokeWidth={1.75} className="w-4 h-4 shrink-0 text-[#4B5563]" />
                          <span>إعادة طباعة الوصل</span>
                        </button>
                      </>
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
          className="fixed inset-0 z-50 bg-[#121721]/50 flex items-center justify-center p-4 overscroll-contain"
        >
          <div
            className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl max-w-sm w-full p-6 space-y-4 text-right shadow-lg"
            dir="rtl"
          >
            <div className="w-11 h-11 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] flex items-center justify-center mx-auto">
              <XCircle strokeWidth={1.75} className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="text-base font-bold text-[#121721] tabular-nums">
                تأكيد إلغاء الطلب #{cancelModalOrder.order_number || cancelModalOrder.id}
              </h4>
              <p className="text-xs text-[#4B5563]">
                سيتم نقل الطلب إلى حالة ملغى ولن يتم احتسابه ضمن مبيعات اليوم.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={confirmCancelOrder}
                className="flex-1 min-h-[44px] bg-[#DC2626] hover:bg-[#B91C1C] text-[#FFFFFF] font-bold text-xs sm:text-sm rounded-lg transition-colors"
              >
                تأكيد الإلغاء
              </button>
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                className="flex-1 min-h-[44px] bg-[#FFFFFF] hover:bg-[#F8F7F4] border-[1.5px] border-[#D6D3CD] text-[#121721] font-bold text-xs sm:text-sm rounded-lg transition-colors"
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
