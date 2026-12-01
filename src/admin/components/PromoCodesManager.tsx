// src/admin/components/PromoCodesManager.tsx
// Module: Promo Codes Manager (أكواد الخصم) with Anti-Abuse Controls — Warm Commercial Palette

import React, { useState, useMemo } from 'react';
import {
  Tag,
  Percent,
  Banknote,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  AlertTriangle,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Calendar,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  PromoCode,
  PromoDiscountType,
  formatPriceDZD,
  normalizePromoCode,
  extractOrderPromoInfo,
} from '../../lib/pricing';

export interface PromoCodesManagerProps {
  promoCodes: PromoCode[];
  orders: any[];
  loading?: boolean;
  onSavePromo: (promo: PromoCode, previousId?: string) => Promise<void> | void;
  onTogglePromoActive: (promo: PromoCode) => Promise<void> | void;
  onDeletePromo: (promo: PromoCode) => Promise<void> | void;
}

function isExpiredDate(expiresAt?: string | null): boolean {
  if (!expiresAt) return false;
  const trimmed = String(expiresAt).trim();
  if (!trimmed) return false;
  const target = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T23:59:59.999Z`)
    : new Date(trimmed);
  if (Number.isNaN(target.getTime())) return false;
  return Date.now() > target.getTime();
}

export const PromoCodesManager: React.FC<PromoCodesManagerProps> = ({
  promoCodes,
  orders = [],
  loading = false,
  onSavePromo,
  onTogglePromoActive,
  onDeletePromo,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState<string>('');
  const [discountType, setDiscountType] = useState<PromoDiscountType>('PERCENT');
  const [discountValue, setDiscountValue] = useState<string>('10');
  const [minOrderAmount, setMinOrderAmount] = useState<string>('0');
  const [maxUses, setMaxUses] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [onePerPhone, setOnePerPhone] = useState<boolean>(false);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [formError, setFormError] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [deleteTarget, setDeleteTarget] = useState<PromoCode | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Count how many non-cancelled orders used each promo code
  const orderUsageByCode = useMemo(() => {
    const map: Record<string, number> = {};
    (orders || []).forEach((order) => {
      if (order?.status === 'cancelled') return;
      const info = extractOrderPromoInfo(order);
      if (info.promoCode && info.discountAmount > 0) {
        map[info.promoCode] = (map[info.promoCode] || 0) + 1;
      }
    });
    return map;
  }, [orders]);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setDiscountType('PERCENT');
    setDiscountValue('10');
    setMinOrderAmount('0');
    setMaxUses('');
    setExpiresAt('');
    setOnePerPhone(false);
    setIsActive(true);
    setFormError('');
  };

  const handleEditClick = (promo: PromoCode) => {
    setEditingId(promo.id);
    setCode(promo.code);
    setDiscountType(promo.discountType);
    setDiscountValue(String(promo.discountValue));
    setMinOrderAmount(String(promo.minOrderAmount || 0));
    setMaxUses(promo.maxUses ? String(promo.maxUses) : '');
    setExpiresAt(promo.expiresAt ? String(promo.expiresAt).slice(0, 10) : '');
    setOnePerPhone(Boolean(promo.onePerPhone));
    setIsActive(promo.isActive !== false);
    setFormError('');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCodeChange = (raw: string) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
    setCode(clean);
    if (formError) setFormError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const normalizedCode = normalizePromoCode(code);
    if (!normalizedCode || !/^[A-Z0-9_-]{2,24}$/.test(normalizedCode)) {
      setFormError('يرجى إدخال كود خصم صحيح بالأحرف الإنجليزية والأرقام (مثال: WINGO10 أو VIP500)');
      return;
    }

    const numericVal = Math.round(Number(discountValue));
    if (!numericVal || Number.isNaN(numericVal) || numericVal <= 0) {
      setFormError('يرجى إدخال قيمة خصم صالحة أكبر من 0');
      return;
    }

    if (discountType === 'PERCENT' && (numericVal < 1 || numericVal > 100)) {
      setFormError('قيمة النسبة المئوية يجب أن تكون بين 1% و 100%');
      return;
    }

    const parsedMinOrder = Math.max(0, Math.round(Number(minOrderAmount) || 0));
    const parsedMaxUses =
      maxUses.trim() !== '' && Number(maxUses) > 0 ? Math.floor(Number(maxUses)) : null;
    const parsedExpiry = expiresAt.trim() !== '' ? expiresAt.trim() : null;

    const duplicate = promoCodes.find(
      (p) => p.code === normalizedCode && p.id !== editingId
    );
    if (duplicate) {
      setFormError(`الكود ${normalizedCode} موجود بالفعل — يمكنك تعديله من القائمة أدناه.`);
      return;
    }

    const existing = editingId ? promoCodes.find((p) => p.id === editingId) : null;
    const currentUses = existing ? Math.max(existing.usedCount || 0, existing.usageCount || 0) : 0;

    const promoPayload: PromoCode = {
      id: `promo_${normalizedCode}`,
      code: normalizedCode,
      discountType,
      discountValue: numericVal,
      minOrderAmount: parsedMinOrder,
      maxUses: parsedMaxUses,
      usedCount: currentUses,
      usageCount: currentUses,
      expiresAt: parsedExpiry,
      onePerPhone,
      isActive,
    };

    setSaving(true);
    try {
      await onSavePromo(promoPayload, editingId || undefined);
      resetForm();
    } catch (err: any) {
      setFormError(err?.message || 'تعذر حفظ كود الخصم');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (promo: PromoCode) => {
    setTogglingId(promo.id);
    try {
      await onTogglePromoActive(promo);
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await onDeletePromo(deleteTarget);
    if (editingId === deleteTarget.id) {
      resetForm();
    }
    setDeleteTarget(null);
  };

  const activeCount = promoCodes.filter(
    (p) => p.isActive !== false && !isExpiredDate(p.expiresAt)
  ).length;

  return (
    <div className="w-full space-y-5" dir="rtl">
      {/* Page Header */}
      <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#121721] flex items-center gap-2">
            <Tag strokeWidth={1.75} className="w-5 h-5 text-[#C2410C]" />
            <span>أكواد الخصم والحماية الترويجية</span>
          </h2>
          <p className="text-xs text-[#4B5563] mt-0.5">
            إدارة أكواد الخصم مع حد الاستخدام، الصلاحية الزمنية، والتقييد لمرة واحدة لكل رقم هاتف (التحقق محمي بالكامل عبر الخادم).
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="tabular-nums px-3 py-1.5 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-xs font-bold text-[#121721]">
            الإجمالي: {promoCodes.length}
          </span>
          <span className="tabular-nums px-3 py-1.5 rounded-lg bg-[#DCFCE7] border border-[#86EFAC] text-xs font-bold text-[#15803D]">
            المفعّل: {activeCount}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Create / Edit Form */}
        <section className="lg:col-span-5 bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[#E5E7EB]">
            <h3 className="text-sm font-extrabold text-[#121721] flex items-center gap-2">
              {editingId ? (
                <>
                  <Pencil strokeWidth={1.75} className="w-4 h-4 text-[#C2410C]" />
                  <span>تعديل كود الخصم</span>
                </>
              ) : (
                <>
                  <Plus strokeWidth={2} className="w-4 h-4 text-[#C2410C]" />
                  <span>إضافة كود خصم جديد</span>
                </>
              )}
            </h3>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-[#4B5563] hover:text-[#121721] flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[#F8F7F4]"
              >
                <X strokeWidth={2} className="w-3.5 h-3.5" />
                <span>إلغاء التعديل</span>
              </button>
            )}
          </div>

          {formError && (
            <div className="mb-4 p-3 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] text-[#B91C1C] text-xs font-bold flex items-start gap-2">
              <AlertTriangle strokeWidth={1.75} className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Code Input */}
            <div>
              <label className="block text-xs font-bold text-[#121721] mb-1.5">
                كود الخصم
              </label>
              <input
                type="text"
                dir="ltr"
                value={code}
                onChange={(e) => handleCodeChange(e.target.value)}
                placeholder="WINGO10 / VIP500"
                className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] text-sm font-extrabold tracking-wider uppercase focus:outline-none focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C]"
              />
              <p className="text-[11px] text-[#4B5563] mt-1">
                أحرف إنجليزية كبيرة وأرقام بدون مسافات.
              </p>
            </div>

            {/* Discount Type Segmented Toggle */}
            <div>
              <label className="block text-xs font-bold text-[#121721] mb-1.5">
                نوع الخصم
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD]">
                <button
                  type="button"
                  onClick={() => {
                    setDiscountType('PERCENT');
                    if (Number(discountValue) > 100) setDiscountValue('15');
                  }}
                  className={`min-h-[40px] rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    discountType === 'PERCENT'
                      ? 'bg-[#1F2937] text-[#FFFFFF] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#121721]'
                  }`}
                >
                  <Percent strokeWidth={1.75} className="w-3.5 h-3.5" />
                  <span>نسبة مئوية (%)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('FIXED')}
                  className={`min-h-[40px] rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    discountType === 'FIXED'
                      ? 'bg-[#1F2937] text-[#FFFFFF] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#121721]'
                  }`}
                >
                  <Banknote strokeWidth={1.75} className="w-3.5 h-3.5" />
                  <span>مبلغ ثابت (دج)</span>
                </button>
              </div>
            </div>

            {/* Discount Value & Min Order */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#121721] mb-1.5">
                  قيمة الخصم ({discountType === 'PERCENT' ? '%' : 'دج'})
                </label>
                <input
                  type="number"
                  dir="ltr"
                  min={1}
                  max={discountType === 'PERCENT' ? 100 : 100000}
                  step={1}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="tabular-nums w-full min-h-[44px] px-3.5 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] text-sm font-extrabold focus:outline-none focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#121721] mb-1.5">
                  الحد الأدنى للطلب (دج)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  step={50}
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                  placeholder="0"
                  className="tabular-nums w-full min-h-[44px] px-3.5 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] text-sm font-bold focus:outline-none focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C]"
                />
              </div>
            </div>

            {/* Anti-Abuse Controls: Max Uses & Expiry Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#121721] mb-1.5">
                  الحد الأقصى لعدد الاستخدامات
                </label>
                <input
                  type="number"
                  dir="ltr"
                  min={1}
                  step={1}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  placeholder="اختياري (مثال: 50)"
                  className="tabular-nums w-full min-h-[44px] px-3.5 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] text-sm font-bold focus:outline-none focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#121721] mb-1.5">
                  تاريخ الانتهاء (اختياري)
                </label>
                <input
                  type="date"
                  dir="ltr"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="tabular-nums w-full min-h-[44px] px-3.5 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD] text-[#121721] text-sm font-bold focus:outline-none focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C]"
                />
              </div>
            </div>

            {/* One Per Phone Switch */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD]">
              <div>
                <div className="text-xs font-bold text-[#121721] flex items-center gap-1.5">
                  <ShieldCheck strokeWidth={1.75} className="w-4 h-4 text-[#3F6F5A]" />
                  <span>استخدام واحد لكل رقم هاتف</span>
                </div>
                <div className="text-[11px] text-[#4B5563]">
                  مرة واحدة لكل زبون — يمنع تكرار الاستخدام بنفس الرقم
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={onePerPhone}
                onClick={() => setOnePerPhone(!onePerPhone)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
                  onePerPhone
                    ? 'bg-[#1F2937] border-[#1F2937] text-[#FFFFFF]'
                    : 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563]'
                }`}
              >
                {onePerPhone ? 'مقيّد' : 'مفتوح'}
              </button>
            </div>

            {/* Active Status Switch */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F8F7F4] border border-[#D6D3CD]">
              <div>
                <div className="text-xs font-bold text-[#121721]">حالة الكود</div>
                <div className="text-[11px] text-[#4B5563]">
                  {isActive
                    ? 'مفعّل — يمكن للزبائن استخدامه الآن'
                    : 'متوقف — لن يُقبل في السلة'}
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                onClick={() => setIsActive(!isActive)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
                  isActive
                    ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                    : 'bg-[#FFFFFF] border-[#D6D3CD] text-[#4B5563]'
                }`}
              >
                {isActive ? 'مفعّل' : 'متوقف'}
              </button>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[46px] rounded-lg bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 text-[#FFFFFF] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {saving ? (
                <>
                  <RefreshCw strokeWidth={1.75} className="w-4 h-4 animate-spin" />
                  <span>جارٍ الحفظ...</span>
                </>
              ) : (
                <>
                  <Check strokeWidth={2} className="w-4 h-4" />
                  <span>{editingId ? 'حفظ التعديلات' : 'إنشاء كود الخصم'}</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Active Promo Codes List */}
        <section className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl p-8 flex items-center justify-center gap-2 text-xs font-bold text-[#4B5563]">
              <RefreshCw strokeWidth={1.75} className="w-4 h-4 animate-spin text-[#C2410C]" />
              <span>جارٍ تحميل أكواد الخصم...</span>
            </div>
          ) : promoCodes.length === 0 ? (
            <div className="bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] shadow-[0_2px_8px_rgba(18,23,33,0.06)] rounded-xl p-10 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#F8F7F4] border border-[#D6D3CD] flex items-center justify-center mx-auto mb-3 text-[#C2410C]">
                <Tag strokeWidth={1.75} className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-[#121721]">لا توجد أكواد خصم بعد</h3>
              <p className="text-xs text-[#4B5563] mt-1">
                أنشئ أول كود خصم من النموذج الجانبي لبدء الحملات الترويجية.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {promoCodes.map((promo) => {
                const expired = isExpiredDate(promo.expiresAt);
                const liveUses = Math.max(
                  promo.usedCount || 0,
                  promo.usageCount || 0,
                  orderUsageByCode[promo.code] || 0
                );
                const maxedOut =
                  typeof promo.maxUses === 'number' &&
                  promo.maxUses > 0 &&
                  liveUses >= promo.maxUses;
                const active = promo.isActive !== false && !expired && !maxedOut;

                const discountText =
                  promo.discountType === 'PERCENT'
                    ? `خصم ${promo.discountValue}%`
                    : `خصم ${formatPriceDZD(promo.discountValue)}`;

                const usageCounterText =
                  typeof promo.maxUses === 'number' && promo.maxUses > 0
                    ? `استُخدم ${liveUses} / ${promo.maxUses} مرة`
                    : `استُخدم ${liveUses} مرة`;

                return (
                  <article
                    key={promo.id}
                    className={`bg-[#FFFFFF] border-[1.5px] rounded-xl p-4 shadow-[0_2px_8px_rgba(18,23,33,0.06)] transition-colors ${
                      active ? 'border-[#D6D3CD]' : 'border-[#E5E7EB] opacity-80'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            dir="ltr"
                            className="tabular-nums font-mono text-sm font-extrabold px-2.5 py-1 rounded-md bg-[#1F2937] text-[#FFFFFF] tracking-wider"
                          >
                            {promo.code}
                          </span>

                          <span
                            dir="ltr"
                            className="tabular-nums inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1 rounded-md bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74]"
                          >
                            {discountText}
                          </span>

                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                              expired || maxedOut
                                ? 'bg-[#FEE2E2] border-[#FCA5A5] text-[#B91C1C]'
                                : promo.isActive !== false
                                ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]'
                                : 'bg-[#F3F4F6] border-[#D1D5DB] text-[#4B5563]'
                            }`}
                          >
                            {expired
                              ? 'منتهي الصلاحية'
                              : maxedOut
                              ? 'بلغ الحد الأقصى'
                              : promo.isActive !== false
                              ? 'مفعّل'
                              : 'متوقف'}
                          </span>

                          {promo.onePerPhone && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#F8F7F4] border border-[#D6D3CD] text-[#3F6F5A]">
                              <Users strokeWidth={1.75} className="w-3 h-3" />
                              <span>مرة واحدة لكل زبون</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-4 text-xs text-[#4B5563] flex-wrap">
                          <span className="flex items-center gap-1">
                            <ShoppingBag strokeWidth={1.75} className="w-3.5 h-3.5 text-[#3F6F5A]" />
                            <span>
                              الحد الأدنى:{' '}
                              <strong className="text-[#121721] tabular-nums" dir="ltr">
                                {promo.minOrderAmount > 0
                                  ? formatPriceDZD(promo.minOrderAmount)
                                  : 'بدون حد أدنى'}
                              </strong>
                            </span>
                          </span>

                          <span className="flex items-center gap-1">
                            <Sparkles strokeWidth={1.75} className="w-3.5 h-3.5 text-[#C2410C]" />
                            <strong className="text-[#121721] tabular-nums">{usageCounterText}</strong>
                          </span>

                          {promo.expiresAt && (
                            <span className="flex items-center gap-1">
                              <Calendar strokeWidth={1.75} className="w-3.5 h-3.5 text-[#4B5563]" />
                              <span>
                                ينتهي:{' '}
                                <strong className="text-[#121721] tabular-nums" dir="ltr">
                                  {String(promo.expiresAt).slice(0, 10)}
                                </strong>
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={promo.isActive !== false}
                          disabled={togglingId === promo.id}
                          onClick={() => handleToggle(promo)}
                          className={`min-h-[40px] px-3 rounded-lg border text-xs font-bold transition-colors ${
                            promo.isActive !== false
                              ? 'bg-[#3F6F5A] border-[#3F6F5A] text-[#FFFFFF] hover:bg-[#325948]'
                              : 'bg-[#F8F7F4] border-[#D6D3CD] text-[#4B5563] hover:text-[#121721]'
                          }`}
                        >
                          {promo.isActive !== false ? 'إيقاف' : 'تفعيل'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEditClick(promo)}
                          aria-label={`تعديل ${promo.code}`}
                          title="تعديل"
                          className="min-h-[40px] min-w-[40px] rounded-lg bg-[#FFFFFF] hover:bg-[#F8F7F4] border-[1.5px] border-[#D6D3CD] text-[#121721] flex items-center justify-center transition-colors"
                        >
                          <Pencil strokeWidth={1.75} className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(promo)}
                          aria-label={`حذف ${promo.code}`}
                          title="حذف"
                          className="min-h-[40px] min-w-[40px] rounded-lg bg-[#FFFFFF] hover:bg-[#FEE2E2] border-[1.5px] border-[#D6D3CD] hover:border-[#FCA5A5] text-[#4B5563] hover:text-[#DC2626] flex items-center justify-center transition-colors"
                        >
                          <Trash2 strokeWidth={1.75} className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#121721]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-[#FFFFFF] border-[1.5px] border-[#D6D3CD] rounded-xl p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#FEE2E2] border border-[#FCA5A5] flex items-center justify-center text-[#DC2626] shrink-0">
                <AlertTriangle strokeWidth={1.75} className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-[#121721]">تأكيد حذف كود الخصم</h4>
                <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
                  هل أنت متأكد من حذف الكود{' '}
                  <span dir="ltr" className="font-mono font-bold text-[#121721]">
                    {deleteTarget.code}
                  </span>
                  ؟ لن يتمكن الزبائن من تطبيقه بعد الحذف.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 rounded-lg bg-[#F8F7F4] hover:bg-[#E5E7EB] border border-[#D6D3CD] text-xs font-bold text-[#121721]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[42px] px-4 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-[#FFFFFF]"
              >
                حذف الكود
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
