// src/admin/components/LiveOrdersCenter.tsx
// Module 1: Live Orders Command Center for WINGO! POS

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Clock,
  Phone,
  MapPin,
  MessageCircle,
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
  ArrowRight,
  User,
  Filter,
} from 'lucide-react';
import { resolveAdminItemName } from '../receiptPrinterHelper';

export interface LiveOrdersCenterProps {
  orders: any[];
  menuItems: any[];
  loading?: boolean;
  onUpdateOrderStatus: (orderId: number | string, newStatus: string) => Promise<void> | void;
  onPrintOrder: (order: any) => void;
  isSoundMuted?: boolean;
  onToggleSound?: () => void;
  onRefresh?: () => void;
}

function getRelativeTimeArabic(dateStr: string): string {
  try {
    const diff = Math.max(0, Date.now() - new Date(dateStr).getTime());
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'الآن';
    if (mins === 1) return 'منذ دقيقة واحدة';
    if (mins === 2) return 'منذ دقيقتين';
    if (mins <= 10) return `منذ ${mins} دقائق`;
    if (mins < 60) return `منذ ${mins} دقيقة`;
    const hours = Math.floor(mins / 60);
    if (hours === 1) return 'منذ ساعة واحدة';
    if (hours === 2) return 'منذ ساعتين';
    if (hours <= 10) return `منذ ${hours} ساعات`;
    if (hours < 24) return `منذ ${hours} ساعة`;
    const days = Math.floor(hours / 24);
    return `منذ ${days} يوم`;
  } catch {
    return '';
  }
}

export const LiveOrdersCenter: React.FC<LiveOrdersCenterProps> = ({
  orders,
  menuItems,
  loading = false,
  onUpdateOrderStatus,
  onPrintOrder,
  isSoundMuted = false,
  onToggleSound,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activePipelineTab, setActivePipelineTab] = useState<'all' | 'new' | 'preparing' | 'completed' | 'cancelled'>('all');
  const [cancelModalOrder, setCancelModalOrder] = useState<any | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<Record<string | number, boolean>>({});

  // Real-time Counts by Status
  const counts = useMemo(() => {
    const res = {
      all: orders.length,
      new: 0,
      preparing: 0,
      completed: 0,
      cancelled: 0,
    };

    orders.forEach((o) => {
      if (o.status === 'new') res.new++;
      else if (o.status === 'preparing') res.preparing++;
      else if (o.status === 'delivering' || o.status === 'completed') res.completed++;
      else if (o.status === 'cancelled') res.cancelled++;
    });

    return res;
  }, [orders]);

  // Filtered & Searched Orders
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      // Pipeline filter
      if (activePipelineTab === 'new' && order.status !== 'new') return false;
      if (activePipelineTab === 'preparing' && order.status !== 'preparing') return false;
      if (
        activePipelineTab === 'completed' &&
        order.status !== 'delivering' &&
        order.status !== 'completed'
      )
        return false;
      if (activePipelineTab === 'cancelled' && order.status !== 'cancelled') return false;

      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const numMatch = String(order.order_number || order.id || '').toLowerCase().includes(query);
        const nameMatch = String(order.customer_name || '').toLowerCase().includes(query);
        const phoneMatch = String(order.customer_phone || '').replace(/\s+/g, '').includes(query.replace(/\s+/g, ''));
        const addressMatch = String(order.customer_address || '').toLowerCase().includes(query);
        if (!numMatch && !nameMatch && !phoneMatch && !addressMatch) return false;
      }

      return true;
    });
  }, [orders, activePipelineTab, searchQuery]);

  const handleStatusProgression = async (order: any) => {
    const orderId = order.id;
    let nextStatus = '';

    if (order.status === 'new') {
      nextStatus = 'preparing';
    } else if (order.status === 'preparing') {
      nextStatus = 'delivering';
    } else if (order.status === 'delivering') {
      nextStatus = 'completed';
    } else {
      return;
    }

    setIsUpdatingStatus((prev) => ({ ...prev, [orderId]: true }));
    try {
      await onUpdateOrderStatus(orderId, nextStatus);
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

  return (
    <div className="w-full space-y-4" dir="rtl">
      {/* Top Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-900/90 border border-zinc-800/80 p-3 sm:p-4 rounded-2xl shadow-lg backdrop-blur-md">
        {/* Search Bar */}
        <div className="relative flex-1">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث برقم الطلب، اسم الزبون، أو رقم الهاتف..."
            className="w-full h-11 pr-10 pl-9 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all font-cairo"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white text-xs bg-zinc-800 rounded-full w-5 h-5 flex items-center justify-center transition-colors"
            >
              ✕
            </button>
          )}
        </div>

        {/* Quick Utility Actions */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              title={isSoundMuted ? 'تشغيل صوت الطلبات' : 'كتم صوت الطلبات'}
              className={`h-11 px-3.5 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all ${
                isSoundMuted
                  ? 'bg-zinc-800/80 border-zinc-700 text-zinc-400 hover:text-zinc-200'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
              }`}
            >
              {isSoundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 animate-pulse" />}
              <span className="hidden sm:inline">{isSoundMuted ? 'الصوت معطل' : 'تنبيه الجرس نشط'}</span>
            </button>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              title="تحديث الطلبات"
              className="h-11 px-3 rounded-xl bg-zinc-800/80 border border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-700/80 transition-colors flex items-center justify-center"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-orange-500' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Status Pipeline Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'all', label: 'الكل', count: counts.all, dot: 'bg-zinc-400' },
          { id: 'new', label: 'جديد 🔴', count: counts.new, dot: 'bg-rose-500' },
          { id: 'preparing', label: 'قيد التحضير 🟠', count: counts.preparing, dot: 'bg-amber-500' },
          { id: 'completed', label: 'جاهز / تم التوصيل 🟢', count: counts.completed, dot: 'bg-emerald-500' },
          { id: 'cancelled', label: 'ملغى ⚪', count: counts.cancelled, dot: 'bg-zinc-500' },
        ].map((tab) => {
          const isActive = activePipelineTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActivePipelineTab(tab.id as any)}
              className={`relative min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all select-none ${
                isActive
                  ? 'bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-md shadow-orange-600/25 border border-orange-400/40'
                  : 'bg-zinc-900/80 hover:bg-zinc-800/90 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${tab.dot} ${tab.count > 0 && tab.id === 'new' ? 'animate-ping' : ''}`} />
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                  isActive ? 'bg-black/30 text-white' : 'bg-zinc-800 text-zinc-300'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders Stream / Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-zinc-900/70 border border-zinc-800/80 rounded-2xl p-5 space-y-4 animate-pulse"
            >
              <div className="flex justify-between items-center">
                <div className="h-5 bg-zinc-800 rounded w-28" />
                <div className="h-6 bg-zinc-800 rounded-full w-20" />
              </div>
              <div className="space-y-2">
                <div className="h-4 bg-zinc-800/60 rounded w-3/4" />
                <div className="h-4 bg-zinc-800/60 rounded w-1/2" />
              </div>
              <div className="h-16 bg-zinc-950/60 rounded-xl" />
              <div className="flex justify-between items-center pt-2 border-t border-zinc-800">
                <div className="h-5 bg-zinc-800 rounded w-20" />
                <div className="h-10 bg-zinc-800 rounded-xl w-28" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-zinc-800/60 flex items-center justify-center text-zinc-500 mb-3">
            <ShoppingBag className="w-8 h-8 opacity-60" />
          </div>
          <h3 className="text-base font-black text-white mb-1">لا توجد طلبات في هذا القسم</h3>
          <p className="text-xs text-zinc-400 max-w-sm">
            {searchQuery
              ? 'لم يتم العثور على أي طلب يطابق معايير البحث الحالية.'
              : 'الطلبات الجديدة الواردة ستظهر فورياً في هذه القائمة مع التنبيه الصوتي.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <AnimatePresence mode="popLayout">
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
              const waUrl = `https://wa.me/213${cleanPhone.replace(/^0/, '')}?text=${encodeURIComponent(
                `مرحباً ${order.customer_name || ''}! طلبكم رقم #${order.order_number || order.id} من مطعم WINGO! جاري العمل عليه.`
              )}`;

              // Status visual badges
              let badgeText = 'جديد 🔴';
              let badgeClasses = 'bg-rose-500/15 text-rose-400 border-rose-500/30';
              if (order.status === 'preparing') {
                badgeText = 'قيد التحضير 🟠';
                badgeClasses = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
              } else if (order.status === 'delivering') {
                badgeText = 'في التوصيل 🛵';
                badgeClasses = 'bg-purple-500/15 text-purple-300 border-purple-500/30';
              } else if (order.status === 'completed') {
                badgeText = 'مكتمل ✅';
                badgeClasses = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
              } else if (order.status === 'cancelled') {
                badgeText = 'ملغى ❌';
                badgeClasses = 'bg-zinc-700/30 text-zinc-400 border-zinc-700/50';
              }

              const isActionLoading = !!isUpdatingStatus[orderId];

              return (
                <motion.div
                  key={orderId}
                  layout
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between shadow-xl hover:border-zinc-700 transition-all group"
                >
                  {/* Card Header */}
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-3 mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-black text-white font-cairo">
                            طلب #{order.order_number || order.id}
                          </span>
                          <span className="text-[11px] font-bold text-orange-400 bg-orange-500/10 border border-orange-500/20 px-2 py-0.5 rounded-full">
                            {relativeTime}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                          <Clock className="w-3 h-3 text-zinc-500" />
                          <span>{timeFormatted}</span>
                        </div>
                      </div>

                      <span
                        className={`text-xs font-black px-3 py-1 rounded-full border ${badgeClasses} whitespace-nowrap`}
                      >
                        {badgeText}
                      </span>
                    </div>

                    {/* Customer Information */}
                    <div className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-3 mb-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between text-zinc-200">
                        <div className="flex items-center gap-1.5 font-bold">
                          <User className="w-3.5 h-3.5 text-zinc-400" />
                          <span className="truncate max-w-[150px]">{order.customer_name || 'زبون WINGO!'}</span>
                        </div>
                        {order.customer_phone && (
                          <a
                            href={`tel:${cleanPhone}`}
                            className="flex items-center gap-1 font-mono font-bold text-orange-400 hover:text-orange-300 transition-colors"
                            dir="ltr"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{order.customer_phone}</span>
                          </a>
                        )}
                      </div>

                      <div className="flex items-start gap-1.5 text-zinc-400 pt-1 border-t border-zinc-800/60">
                        <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                        <span className="text-zinc-300 leading-tight">
                          {order.customer_address || 'توصيل محلي — المدية'}
                        </span>
                      </div>

                      {order.notes && (
                        <div className="flex items-start gap-1.5 text-amber-300 bg-amber-500/10 border border-amber-500/20 p-2 rounded-lg mt-1 font-medium">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                          <span>{order.notes}</span>
                        </div>
                      )}
                    </div>

                    {/* Itemized Order Breakdown */}
                    <div className="bg-zinc-950/40 rounded-xl p-3 border border-zinc-800/60 mb-4 max-h-56 overflow-y-auto space-y-2.5">
                      <div className="text-[11px] font-bold text-zinc-400 flex items-center justify-between">
                        <span>تفاصيل الوجبة</span>
                        <span className="text-zinc-500 font-mono">({itemsList.length} أصناف)</span>
                      </div>

                      {itemsList.map((it: any, idx: number) => {
                        const sauce = resolveAdminItemName(it.sauceName || it.sauceId, menuItems);
                        const unitPrice = Number(it.unitPrice || it.price || 0);
                        const qty = Number(it.qty) || 1;
                        const lineTotal = unitPrice * qty;

                        // Dips string
                        let dipsStr = '';
                        if (it.dipsBreakdown && Array.isArray(it.dipsBreakdown.items) && it.dipsBreakdown.items.length > 0) {
                          dipsStr = it.dipsBreakdown.items
                            .map((d: any) => `${resolveAdminItemName(d.name || d.id, menuItems)} (×${d.qty})`)
                            .join(' + ');
                        } else if (it.selectedDips) {
                          const arr = Object.keys(it.selectedDips).filter((k) => it.selectedDips[k] > 0);
                          if (arr.length > 0) {
                            dipsStr = arr
                              .map((k) => `${resolveAdminItemName(k, menuItems)} (×${it.selectedDips[k]})`)
                              .join(' + ');
                          }
                        }

                        // Sides string
                        let sidesStr = '';
                        if (it.resolvedSides && Array.isArray(it.resolvedSides) && it.resolvedSides.length > 0) {
                          sidesStr = it.resolvedSides
                            .map((s: any) => `${resolveAdminItemName(s.name || s.id, menuItems)} (×${s.qty})`)
                            .join(' + ');
                        } else if (it.selectedSides) {
                          const arr = Object.keys(it.selectedSides).filter((k) => it.selectedSides[k] > 0);
                          if (arr.length > 0) {
                            sidesStr = arr
                              .map((k) => `${resolveAdminItemName(k, menuItems)} (×${it.selectedSides[k]})`)
                              .join(' + ');
                          }
                        }

                        return (
                          <div
                            key={idx}
                            className="text-xs pb-2 border-b border-zinc-800/40 last:border-0 last:pb-0"
                          >
                            <div className="flex justify-between items-baseline font-bold">
                              <span className="text-zinc-100">
                                {it.title || it.boxCode || it.name || 'وجبة أجنحة'} <span className="text-orange-400">×{qty}</span>
                              </span>
                              <span className="text-zinc-300 font-mono font-bold">
                                {lineTotal.toLocaleString('fr-DZ')} دج
                              </span>
                            </div>

                            {/* Sub details */}
                            <div className="text-[11px] text-zinc-400 space-y-0.5 mt-0.5">
                              {sauce && (
                                <div>
                                  صوص: <span className="text-zinc-300">{sauce}</span>
                                  {it.spiceTitle && <span className="text-rose-400 mr-1.5 font-bold">({it.spiceTitle})</span>}
                                </div>
                              )}
                              {it.includesSummary && <div>يتضمن: <span className="text-zinc-300">{it.includesSummary}</span></div>}
                              {dipsStr && <div>ديب: <span className="text-amber-300/90">{dipsStr}</span></div>}
                              {sidesStr && <div>إضافات: <span className="text-emerald-300/90">{sidesStr}</span></div>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card Footer: Totals & Action Buttons */}
                  <div className="pt-3 border-t border-zinc-800/80 space-y-3">
                    {/* Financial Total Strip */}
                    <div className="flex items-center justify-between text-xs font-bold px-1">
                      <span className="text-zinc-400">الإجمالي الصافي:</span>
                      <span className="text-lg font-black text-orange-500 font-cairo">
                        {(order.total || 0).toLocaleString('fr-DZ')}{' '}
                        <span className="text-xs font-bold text-orange-400">دج</span>
                      </span>
                    </div>

                    {/* Action Row - Minimum 44-48px touch targets */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Primary Status Progression Button */}
                      {order.status === 'new' && (
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={() => handleStatusProgression(order)}
                          className="flex-1 min-h-[46px] px-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-black font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-amber-500/20"
                        >
                          <ChefHat className="w-4 h-4 shrink-0" />
                          <span>قبول وبدء التحضير</span>
                        </button>
                      )}

                      {order.status === 'preparing' && (
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={() => handleStatusProgression(order)}
                          className="flex-1 min-h-[46px] px-3.5 bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 active:scale-95 text-white font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-purple-600/20"
                        >
                          <Truck className="w-4 h-4 shrink-0" />
                          <span>تسليم للموصّل</span>
                        </button>
                      )}

                      {order.status === 'delivering' && (
                        <button
                          type="button"
                          disabled={isActionLoading}
                          onClick={() => handleStatusProgression(order)}
                          className="flex-1 min-h-[46px] px-3.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 active:scale-95 text-white font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-600/20"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>تم التوصيل بنجاح</span>
                        </button>
                      )}

                      {/* Print Receipt Button (اطبع الآن) */}
                      <button
                        type="button"
                        onClick={() => onPrintOrder(order)}
                        title="طباعة وصل كيتشن / حراري 80mm للطلب"
                        className="min-h-[46px] px-3.5 bg-orange-600 hover:bg-orange-500 active:scale-95 text-white font-black text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-orange-600/20"
                      >
                        <Printer className="w-4 h-4 shrink-0" />
                        <span>اطبع الآن</span>
                      </button>

                      {/* WhatsApp Shortcut */}
                      {cleanPhone && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="محادثة واتساب سريعة"
                          className="min-h-[46px] w-11 flex items-center justify-center bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 rounded-xl transition-all"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      )}

                      {/* Cancel Order Button */}
                      {order.status !== 'completed' && order.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => setCancelModalOrder(order)}
                          title="إلغاء الطلب"
                          className="min-h-[46px] px-3 text-xs font-bold text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 rounded-xl transition-all"
                        >
                          إلغاء
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Quick Cancel Order Confirmation Modal */}
      {cancelModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-right"
            dir="rtl"
          >
            <div className="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center mx-auto">
              <XCircle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="text-base font-black text-white">
                تأكيد إلغاء الطلب #{cancelModalOrder.order_number || cancelModalOrder.id}
              </h4>
              <p className="text-xs text-zinc-400">
                هل أنت متأكد من إلغاء هذا الطلب؟ لا يمكن التراجع عن هذه الخطوة بعد التأكيد.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={confirmCancelOrder}
                className="flex-1 min-h-[44px] bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl transition-all"
              >
                نعم، قم بالإلغاء
              </button>
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                className="flex-1 min-h-[44px] bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs rounded-xl transition-all"
              >
                تراجع
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default LiveOrdersCenter;
