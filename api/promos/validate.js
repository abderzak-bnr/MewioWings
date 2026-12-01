// api/promos/validate.js
// Zero-leak public promo code validator. Never exposes internal codes or counts.

import { parseJsonBody } from '../_lib/auth.js';
import { getSupabaseServerClient } from '../_lib/supabaseAdmin.js';
import { validatePromoServerSide } from '../_lib/promoService.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');
  const body = parseJsonBody(req);
  if (!body) {
    return res.status(400).json({ valid: false, error: 'صيغة البيانات غير صحيحة' });
  }

  const { code, subtotal, phone } = body;
  const supabase = getSupabaseServerClient();

  const result = await validatePromoServerSide({
    supabase,
    code,
    subtotal,
    phone,
  });

  if (!result.valid) {
    return res.status(200).json({
      valid: false,
      error: result.error || 'كود الخصم غير صالح أو منتهي الصلاحية',
    });
  }

  return res.status(200).json({
    valid: true,
    discountAmount: result.discountAmount,
    label: result.label,
  });
}
