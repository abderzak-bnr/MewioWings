// src/lib/pricing.ts
// Single Source of Truth for WINGO! meal pricing, promo discounts, order totals, and RTL DZD formatting.

export type PromoDiscountType = 'PERCENT' | 'FIXED';

export interface PromoCode {
  id: string;
  code: string;
  discountType: PromoDiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxUses?: number | null;
  usedCount: number;
  usageCount?: number;
  expiresAt?: string | null;
  onePerPhone?: boolean;
  isActive: boolean;
}

export interface MealPriceInput {
  baseMealPrice: number;
  extraSaucesPrice?: number;
  addonsPrice?: number;
}

export interface OrderItemLike {
  qty?: number;
  unitPrice?: number;
  price?: number;
  baseMealPrice?: number;
  extraSaucesPrice?: number;
  addonsPrice?: number;
}

export interface OrderTotalsResult {
  subtotal: number;
  discountAmount: number;
  appliedPromo: PromoCode | null;
  deliveryFee: number;
  finalTotal: number;
}

export const DEFAULT_PROMO_CODES: PromoCode[] = [
  {
    id: 'promo_WINGO10',
    code: 'WINGO10',
    discountType: 'PERCENT',
    discountValue: 10,
    minOrderAmount: 0,
    maxUses: null,
    usedCount: 0,
    usageCount: 0,
    expiresAt: null,
    onePerPhone: false,
    isActive: true,
  },
];

/**
 * Normalizes a promo code string to uppercase alphanumeric characters.
 */
export function normalizePromoCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

/**
 * Formats an integer DZD amount consistently with Unicode LTR isolate around digits: "1 050 دج".
 */
export function formatPriceDZD(amount: number | string | null | undefined): string {
  const num = Math.round(Number(amount) || 0);
  const formatted = num.toLocaleString('fr-FR').replace(/[\u00A0\u202F]/g, ' ');
  return `\u2066${formatted}\u2069 دج`;
}

/**
 * Pure single-source calculation for a configured or ready meal unit price.
 */
export function calculateMealPrice(input: MealPriceInput): number {
  const base = Math.max(0, Number(input?.baseMealPrice) || 0);
  const extraSauces = Math.max(0, Number(input?.extraSaucesPrice) || 0);
  const addons = Math.max(0, Number(input?.addonsPrice) || 0);
  return Math.round(base + extraSauces + addons);
}

/**
 * Resolves the unit price of a cart/order item without double-adding extras.
 */
export function resolveOrderItemUnitPrice(item: OrderItemLike): number {
  if (typeof item?.unitPrice === 'number' && !Number.isNaN(item.unitPrice)) {
    return Math.max(0, Math.round(item.unitPrice));
  }
  if (typeof item?.price === 'number' && !Number.isNaN(item.price)) {
    return Math.max(0, Math.round(item.price));
  }
  if (typeof item?.baseMealPrice === 'number') {
    return calculateMealPrice({
      baseMealPrice: item.baseMealPrice,
      extraSaucesPrice: item.extraSaucesPrice,
      addonsPrice: item.addonsPrice,
    });
  }
  return 0;
}

/**
 * Validates and computes the discount amount for an active promo against a subtotal.
 */
export function calculatePromoDiscountAmount(
  subtotal: number,
  activePromo?: PromoCode | null
): number {
  if (!activePromo || !activePromo.isActive || subtotal <= 0) return 0;
  const minOrder = Math.max(0, Number(activePromo.minOrderAmount) || 0);
  if (subtotal < minOrder) return 0;

  const val = Math.max(0, Number(activePromo.discountValue) || 0);
  if (val <= 0) return 0;

  if (activePromo.discountType === 'PERCENT') {
    const clampedPct = Math.min(100, val);
    return Math.round((subtotal * clampedPct) / 100);
  }
  return Math.min(Math.round(val), subtotal);
}

/**
 * Unified pure pipeline for order subtotal, promo discount, delivery fee, and final total.
 */
export function calculateOrderTotals(params: {
  items: OrderItemLike[];
  deliveryFee: number;
  activePromo?: PromoCode | null;
}): OrderTotalsResult {
  const items = Array.isArray(params?.items) ? params.items : [];
  const subtotal = items.reduce((sum, it) => {
    const qty = Math.max(1, Math.floor(Number(it?.qty) || 1));
    const unitPrice = resolveOrderItemUnitPrice(it);
    return sum + unitPrice * qty;
  }, 0);

  const deliveryFee = subtotal > 0 ? Math.max(0, Math.round(Number(params?.deliveryFee) || 0)) : 0;
  const candidatePromo = params?.activePromo || null;
  const discountAmount = calculatePromoDiscountAmount(subtotal, candidatePromo);
  const appliedPromo = discountAmount > 0 ? candidatePromo : null;
  const finalTotal = subtotal > 0 ? Math.max(0, subtotal - discountAmount) + deliveryFee : 0;

  return {
    subtotal,
    discountAmount,
    appliedPromo,
    deliveryFee,
    finalTotal,
  };
}

/**
 * Parses a PromoCode stored in Supabase `menu_items` (`category = 'promo_code'`).
 */
export function parsePromoFromMenuItem(row: any): PromoCode | null {
  if (!row || row.category !== 'promo_code') return null;
  const code = normalizePromoCode(row.name_ar || row.name || String(row.id || '').replace(/^promo_/, ''));
  if (!code) return null;

  let discountType: PromoDiscountType = 'PERCENT';
  let usedCount = 0;
  let maxUses: number | null = null;
  let expiresAt: string | null = null;
  let onePerPhone = false;

  const meta = String(row.image_url || '');
  if (meta.startsWith('promo://')) {
    const payload = meta.slice('promo://'.length);
    if (payload.startsWith('%7B') || payload.startsWith('{')) {
      try {
        const parsed = JSON.parse(decodeURIComponent(payload));
        if (parsed.t === 'FIXED' || parsed.t === 'PERCENT') discountType = parsed.t;
        if (typeof parsed.u === 'number' && parsed.u >= 0) usedCount = Math.floor(parsed.u);
        if (typeof parsed.m === 'number' && parsed.m > 0) maxUses = Math.floor(parsed.m);
        if (typeof parsed.e === 'string' && parsed.e.trim()) expiresAt = parsed.e.trim();
        if (typeof parsed.p === 'boolean') onePerPhone = parsed.p;
      } catch {}
    } else {
      const parts = payload.split('/');
      if (parts[0] === 'FIXED' || parts[0] === 'PERCENT') {
        discountType = parts[0];
      }
      const parsedUses = parseInt(parts[1] || '0', 10);
      if (!Number.isNaN(parsedUses) && parsedUses >= 0) {
        usedCount = parsedUses;
      }
    }
  }

  return {
    id: String(row.id || `promo_${code}`),
    code,
    discountType,
    discountValue: Math.max(1, Number(row.price) || 10),
    minOrderAmount: Math.max(0, Number(row.sort_order) || 0),
    maxUses,
    usedCount,
    usageCount: usedCount,
    expiresAt,
    onePerPhone,
    isActive: row.is_available !== false,
  };
}

/**
 * Serializes a PromoCode into a `menu_items` row (`category = 'promo_code'`).
 */
export function serializePromoToMenuItem(promo: PromoCode) {
  const code = normalizePromoCode(promo.code);
  const discountType: PromoDiscountType = promo.discountType === 'FIXED' ? 'FIXED' : 'PERCENT';
  const rawVal = Math.max(1, Math.round(Number(promo.discountValue) || 1));
  const discountValue = discountType === 'PERCENT' ? Math.min(100, rawVal) : rawVal;
  const minOrder = Math.max(0, Math.round(Number(promo.minOrderAmount) || 0));
  const uses = Math.max(0, Math.round(Number(promo.usedCount ?? promo.usageCount) || 0));
  const maxUses =
    promo.maxUses !== null && promo.maxUses !== undefined && Number(promo.maxUses) > 0
      ? Math.floor(Number(promo.maxUses))
      : null;
  const expiresAt = promo.expiresAt && String(promo.expiresAt).trim() ? String(promo.expiresAt).trim() : null;
  const onePerPhone = Boolean(promo.onePerPhone);

  return {
    id: promo.id || `promo_${code}`,
    category: 'promo_code',
    name_ar: code,
    price: discountValue,
    sort_order: minOrder,
    is_available: promo.isActive !== false,
    image_url: `promo://${encodeURIComponent(JSON.stringify({ t: discountType, u: uses, m: maxUses, e: expiresAt, p: onePerPhone }))}`,
  };
}

/**
 * Extracts promo code & discount amount cleanly from a persisted order record.
 */
export function extractOrderPromoInfo(order: any): {
  promoCode: string;
  discountAmount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
} {
  const items = Array.isArray(order?.items) ? order.items : [];
  const computedSubtotal = items.reduce(
    (acc: number, it: any) => acc + resolveOrderItemUnitPrice(it) * (Number(it?.qty) || 1),
    0
  );
  const subtotal =
    typeof order?.subtotal === 'number' && !Number.isNaN(order.subtotal)
      ? Math.max(0, Math.round(order.subtotal))
      : computedSubtotal;
  const deliveryFee =
    typeof order?.delivery_fee === 'number' && !Number.isNaN(order.delivery_fee)
      ? Math.max(0, Math.round(order.delivery_fee))
      : 0;
  const rawTotal =
    typeof order?.total === 'number' && !Number.isNaN(order.total)
      ? Math.max(0, Math.round(order.total))
      : subtotal + deliveryFee;

  let discountAmount = 0;
  if (typeof order?.discount === 'number' && order.discount > 0) {
    discountAmount = Math.round(order.discount);
  } else if (subtotal + deliveryFee > rawTotal) {
    discountAmount = subtotal + deliveryFee - rawTotal;
  }

  let promoCode = normalizePromoCode(order?.promo_code || order?.coupon_code || '');
  if (!promoCode && order?.notes) {
    const match = String(order.notes).match(/كود الخصم:\s*([A-Za-z0-9_-]+)/);
    if (match && match[1]) {
      promoCode = normalizePromoCode(match[1]);
    }
  }

  return {
    promoCode,
    discountAmount,
    subtotal,
    deliveryFee,
    total: rawTotal,
  };
}
