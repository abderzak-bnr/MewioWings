// api/settings.js
// Store settings API: public status/fee read only; full read & mutations require Admin JWT.

import { getAdminSession, requireAdminAuth, parseJsonBody } from './_lib/auth.js';
import { getSupabaseServerClient } from './_lib/supabaseAdmin.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const supabase = getSupabaseServerClient();

  if (req.method === 'GET') {
    const adminSession = await getAdminSession(req);
    const selectCols = adminSession ? '*' : 'id, is_open, delivery_fee';
    const { data, error } = await supabase
      .from('store_settings')
      .select(selectCols)
      .eq('id', 1)
      .maybeSingle();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ settings: data || null });
  }

  const session = await requireAdminAuth(req, res);
  if (!session) return;

  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
    const body = parseJsonBody(req);
    if (!body) return res.status(400).json({ error: 'بيانات غير صالحة' });

    if (typeof body.is_open === 'boolean' && Object.keys(body).length === 1) {
      const { data, error } = await supabase
        .from('store_settings')
        .update({ is_open: body.is_open })
        .eq('id', 1)
        .select()
        .maybeSingle();
      if (error) return res.status(500).json({ error: error.message });
      return res.status(200).json({ ok: true, settings: data });
    }

    const basePayload = {
      id: 1,
      is_open: body.is_open !== false,
      delivery_fee: Number(body.delivery_fee) || 100,
      telegram_bot_token: String(body.telegram_bot_token || '').trim(),
      telegram_chat_id: String(body.telegram_chat_id || '').trim(),
    };

    let { data, error } = await supabase
      .from('store_settings')
      .upsert({
        ...basePayload,
        min_order_amount: Number(body.min_order_amount) || 0,
      })
      .select()
      .maybeSingle();

    if (error && /min_order_amount|column|schema cache/i.test(error.message || '')) {
      const retry = await supabase
        .from('store_settings')
        .upsert(basePayload)
        .select()
        .maybeSingle();
      data = retry.data;
      error = retry.error;
    }

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true, settings: data });
  }

  if (req.method === 'DELETE') {
    return res.status(405).json({ error: 'لا يمكن حذف إعدادات المتجر' });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
