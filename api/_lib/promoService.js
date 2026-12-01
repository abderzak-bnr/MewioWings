// api/_lib/promoService.js
// Authoritative server-side promo code parsing, storage, anti-abuse validation & usage tracking.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FALLBACK_FILE = path.join(os.tmpdir(), 'wingo-promo-codes-fallback.json');

export const DEFAULT_PROMOS = [
  {
    id: 'promo_WINGO10',
    code: 'WINGO10',
    discountType: 'PERCENT',
    discountValue: 10,
    minOrderAmount: 0,
    maxUses: null,
    usedCount: 0,
    expiresAt: null,
    onePerPhone: false,
    isActive: true,
    phoneUses: [],
  },
];

export function normalizePromoCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function normalizeAlgerianPhone(raw) {
  let clean = String(raw || '').trim().replace(/\D/g, '');
  if (clean.startsWith('213') && clean.length === 12) {
    clean = '0' + clean.slice(3);
  }
  return clean;
}

export function parsePromoFromMenuItem(row) {
  if (!row || row.category !== 'promo_code') return null;
  const code = normalizePromoCode(
    row.name_ar || row.name || String(row.id || '').replace(/^promo_/, '')
  );
  if (!code) return null;

  let discountType = 'PERCENT';
  let usedCount = 0;
  let maxUses = null;
  let expiresAt = null;
  let onePerPhone = false;
  let phoneUses = [];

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
        if (Array.isArray(parsed.ph)) phoneUses = parsed.ph.map(String);
      } catch {}
    } else {
      const parts = payload.split('/');
      if (parts[0] === 'FIXED' || parts[0] === 'PERCENT') discountType = parts[0];
      const parsedUses = parseInt(parts[1] || '0', 10);
      if (!Number.isNaN(parsedUses) && parsedUses >= 0) usedCount = parsedUses;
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
    expiresAt,
    onePerPhone,
    isActive: row.is_available !== false,
    phoneUses,
  };
}

export function serializePromoToMenuItem(promo) {
  const code = normalizePromoCode(promo.code);
  const discountType = promo.discountType === 'FIXED' ? 'FIXED' : 'PERCENT';
  const rawVal = Math.max(1, Math.round(Number(promo.discountValue) || 1));
  const discountValue = discountType === 'PERCENT' ? Math.min(100, rawVal) : rawVal;
  const minOrderAmount = Math.max(0, Math.round(Number(promo.minOrderAmount) || 0));
  const usedCount = Math.max(0, Math.round(Number(promo.usedCount) || 0));
  const maxUses =
    promo.maxUses !== null && promo.maxUses !== undefined && promo.maxUses !== '' && Number(promo.maxUses) > 0
      ? Math.floor(Number(promo.maxUses))
      : null;
  const expiresAt =
    promo.expiresAt && String(promo.expiresAt).trim() ? String(promo.expiresAt).trim() : null;
  const onePerPhone = Boolean(promo.onePerPhone);
  const phoneUses = Array.isArray(promo.phoneUses) ? promo.phoneUses.slice(-50) : [];

  const metaObj = {
    t: discountType,
    u: usedCount,
    m: maxUses,
    e: expiresAt,
    p: onePerPhone,
    ...(phoneUses.length > 0 ? { ph: phoneUses } : {}),
  };

  return {
    id: promo.id || `promo_${code}`,
    category: 'promo_code',
    name_ar: code,
    price: discountValue,
    sort_order: minOrderAmount,
    is_available: promo.isActive !== false,
    image_url: `promo://${encodeURIComponent(JSON.stringify(metaObj))}`,
  };
}

function readFallbackPromos() {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const raw = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
      if (Array.isArray(raw)) return raw;
    }
  } catch {}
  return [...DEFAULT_PROMOS];
}

function writeFallbackPromos(promos) {
  try {
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(promos, null, 2), 'utf8');
  } catch {}
}

export async function loadAllPromos(supabase, cachedMenuItems = null) {
  let dbRows = cachedMenuItems;
  if (!Array.isArray(dbRows)) {
    const { data, error } = await supabase
      .from('menu_items')
      .select('*')
      .eq('category', 'promo_code')
      .order('sort_order', { ascending: true });
    if (!error && Array.isArray(data)) {
      dbRows = data;
    }
  } else {
    dbRows = dbRows.filter((r) => r.category === 'promo_code');
  }

  const parsedDb = Array.isArray(dbRows)
    ? dbRows.map(parsePromoFromMenuItem).filter(Boolean)
    : [];

  if (parsedDb.length > 0) {
    return { promos: parsedDb, source: 'supabase' };
  }

  // Fallback for local/anon testing if no promo rows exist in DB yet
  return { promos: readFallbackPromos(), source: 'fallback' };
}

export async function persistPromoUpsert(supabase, promo, previousId = null) {
  const row = serializePromoToMenuItem(promo);
  if (previousId && previousId !== row.id) {
    await supabase.from('menu_items').delete().eq('id', previousId);
  }

  const { error } = await supabase.from('menu_items').upsert(row, { onConflict: 'id' });
  const currentFallback = readFallbackPromos();
  const nextList = [
    promo,
    ...currentFallback.filter((p) => p.id !== previousId && p.id !== promo.id && p.code !== promo.code),
  ];
  writeFallbackPromos(nextList);

  if (error) {
    return { ok: false, error: error.message, fallbackSaved: true };
  }
  return { ok: true, fallbackSaved: false };
}

export async function persistPromoDelete(supabase, id) {
  const { error } = await supabase.from('menu_items').delete().eq('id', id);
  const currentFallback = readFallbackPromos();
  writeFallbackPromos(currentFallback.filter((p) => p.id !== id));
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

function isPromoExpired(expiresAt) {
  if (!expiresAt) return false;
  const trimmed = String(expiresAt).trim();
  if (!trimmed) return false;
  // Date-only format YYYY-MM-DD stays valid through the end of that day
  const target = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T23:59:59.999Z`)
    : new Date(trimmed);
  if (Number.isNaN(target.getTime())) return false;
  return Date.now() > target.getTime();
}

function formatPriceDZDServer(amount) {
  const num = Math.round(Number(amount) || 0);
  const formatted = num.toLocaleString('fr-FR').replace(/[\u00A0\u202F]/g, ' ');
  return `${formatted} دج`;
}

export async function hasPhoneUsedPromo(supabase, promo, cleanPhone) {
  if (!cleanPhone) return false;
  if (Array.isArray(promo.phoneUses) && promo.phoneUses.includes(cleanPhone)) {
    return true;
  }
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('id, status, notes')
      .eq('customer_phone', cleanPhone);
    if (!error && Array.isArray(data)) {
      const codeUpper = promo.code;
      return data.some((ord) => {
        if (ord.status === 'cancelled') return false;
        const notes = String(ord.notes || '');
        const match = notes.match(/كود الخصم:\s*([A-Za-z0-9_-]+)/);
        return match && match[1].toUpperCase() === codeUpper;
      });
    }
  } catch {}
  return false;
}

/**
 * Authoritative Zero-Leak Promo Validator.
 * Never returns internal promo fields or lists to unauthenticated callers.
 */
export async function validatePromoServerSide({ supabase, code, subtotal, phone, dbItemsList = null }) {
  const cleanCode = normalizePromoCode(code);
  const numericSubtotal = Math.max(0, Math.round(Number(subtotal) || 0));
  const cleanPhone = normalizeAlgerianPhone(phone);

  if (!cleanCode) {
    return {
      valid: false,
      error: 'كود الخصم غير صالح أو منتهي الصلاحية',
    };
  }

  const { promos } = await loadAllPromos(supabase, dbItemsList);
  const promo = promos.find((p) => p.code === cleanCode);

  if (!promo || promo.isActive !== true) {
    return {
      valid: false,
      error: 'كود الخصم غير صالح أو منتهي الصلاحية',
    };
  }

  if (isPromoExpired(promo.expiresAt)) {
    return {
      valid: false,
      error: 'كود الخصم غير صالح أو منتهي الصلاحية',
    };
  }

  if (typeof promo.maxUses === 'number' && promo.maxUses > 0 && promo.usedCount >= promo.maxUses) {
    return {
      valid: false,
      error: 'كود الخصم غير صالح أو منتهي الصلاحية',
    };
  }

  if (promo.minOrderAmount > 0 && numericSubtotal < promo.minOrderAmount) {
    return {
      valid: false,
      error: `الحد الأدنى لتفعيل هذا الكود هو ${formatPriceDZDServer(promo.minOrderAmount)}`,
    };
  }

  if (promo.onePerPhone && cleanPhone) {
    const alreadyUsed = await hasPhoneUsedPromo(supabase, promo, cleanPhone);
    if (alreadyUsed) {
      return {
        valid: false,
        error: 'تم استخدام هذا الكود مسبقاً بهذا الرقم',
      };
    }
  }

  const discountAmount =
    promo.discountType === 'PERCENT'
      ? Math.round((numericSubtotal * Math.min(100, promo.discountValue)) / 100)
      : Math.min(Math.round(promo.discountValue), numericSubtotal);

  if (discountAmount <= 0) {
    return {
      valid: false,
      error: 'كود الخصم غير صالح أو منتهي الصلاحية',
    };
  }

  const label =
    promo.discountType === 'PERCENT'
      ? `${promo.code} (-${promo.discountValue}%)`
      : `${promo.code} (-${formatPriceDZDServer(promo.discountValue)})`;

  return {
    valid: true,
    discountAmount,
    label,
    _internalPromo: promo,
  };
}

export async function recordPromoUsage(supabase, promo, cleanPhone) {
  if (!promo) return;
  const nextPhones = Array.isArray(promo.phoneUses) ? [...promo.phoneUses] : [];
  if (cleanPhone && !nextPhones.includes(cleanPhone)) {
    nextPhones.push(cleanPhone);
  }
  const updated = {
    ...promo,
    usedCount: (promo.usedCount || 0) + 1,
    phoneUses: nextPhones.slice(-50),
  };
  try {
    await persistPromoUpsert(supabase, updated);
  } catch (err) {
    console.warn('Could not persist promo usage increment:', err);
  }
}
