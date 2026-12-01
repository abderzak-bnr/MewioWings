// api/promos/index.js
// Protected Admin Promo Codes CRUD endpoint (requires valid HttpOnly JWT cookie).

import { requireAdminAuth, parseJsonBody } from '../_lib/auth.js';
import { getSupabaseServerClient } from '../_lib/supabaseAdmin.js';
import {
  normalizePromoCode,
  loadAllPromos,
  persistPromoUpsert,
  persistPromoDelete,
} from '../_lib/promoService.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const session = await requireAdminAuth(req, res);
  if (!session) return;

  const supabase = getSupabaseServerClient();
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const { promos } = await loadAllPromos(supabase);
    return res.status(200).json({ promos });
  }

  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
    const body = parseJsonBody(req);
    if (!body) {
      return res.status(400).json({ error: 'صيغة البيانات غير صحيحة' });
    }

    const code = normalizePromoCode(body.code);
    if (!code || !/^[A-Z0-9_-]{2,24}$/.test(code)) {
      return res.status(400).json({
        error: 'كود الخصم غير صالح (أحرف إنجليزية وأرقام فقط)',
      });
    }

    const discountType = body.discountType === 'FIXED' ? 'FIXED' : 'PERCENT';
    const rawVal = Math.round(Number(body.discountValue) || 0);
    if (rawVal <= 0 || (discountType === 'PERCENT' && rawVal > 100)) {
      return res.status(400).json({ error: 'قيمة الخصم غير صالحة' });
    }

    const minOrderAmount = Math.max(0, Math.round(Number(body.minOrderAmount) || 0));
    const maxUses =
      body.maxUses !== null && body.maxUses !== undefined && body.maxUses !== '' && Number(body.maxUses) > 0
        ? Math.floor(Number(body.maxUses))
        : null;
    const expiresAt =
      body.expiresAt && String(body.expiresAt).trim() ? String(body.expiresAt).trim() : null;
    const onePerPhone = Boolean(body.onePerPhone);
    const isActive = body.isActive !== false;

    const { promos: existingPromos } = await loadAllPromos(supabase);
    const prev = existingPromos.find((p) => p.id === (body.previousId || body.id) || p.code === code);

    const promo = {
      id: `promo_${code}`,
      code,
      discountType,
      discountValue: discountType === 'PERCENT' ? Math.min(100, rawVal) : rawVal,
      minOrderAmount,
      maxUses,
      usedCount: typeof body.usedCount === 'number' ? Math.max(0, Math.floor(body.usedCount)) : (prev?.usedCount || 0),
      expiresAt,
      onePerPhone,
      isActive,
      phoneUses: prev?.phoneUses || [],
    };

    const result = await persistPromoUpsert(supabase, promo, body.previousId || null);
    if (!result.ok && !result.fallbackSaved) {
      return res.status(500).json({ error: result.error || 'تعذر حفظ كود الخصم' });
    }
    return res.status(200).json({ ok: true, promo, warning: result.ok ? undefined : result.error });
  }

  if (req.method === 'DELETE') {
    const body = parseJsonBody(req) || {};
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const id = String(body.id || urlObj.searchParams.get('id') || '').trim();
    if (!id) {
      return res.status(400).json({ error: 'معرّف الكود مطلوب للحذف' });
    }
    const result = await persistPromoDelete(supabase, id);
    if (!result.ok) {
      return res.status(500).json({ error: result.error || 'تعذر حذف كود الخصم' });
    }
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
