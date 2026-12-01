// api/orders.js
// Protected Admin Orders API (requires valid HttpOnly JWT cookie).

import { requireAdminAuth, parseJsonBody } from './_lib/auth.js';
import { getSupabaseServerClient } from './_lib/supabaseAdmin.js';
import { createVerifiedOrder } from './_lib/orderService.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const session = await requireAdminAuth(req, res);
  if (!session) return;

  const supabase = getSupabaseServerClient();
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.status(200).json({ orders: data || [] });
  }

  if (req.method === 'POST') {
    return createVerifiedOrder(req, res);
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    const body = parseJsonBody(req);
    if (!body || !body.id || !body.status) {
      return res.status(400).json({ error: 'معرّف الطلب والحالة الجديدة مطلوبان' });
    }
    const allowedStatuses = ['new', 'preparing', 'delivering', 'completed', 'cancelled'];
    if (!allowedStatuses.includes(String(body.status))) {
      return res.status(400).json({ error: 'حالة الطلب غير صالحة' });
    }
    const { data, error } = await supabase
      .from('orders')
      .update({ status: String(body.status) })
      .eq('id', body.id)
      .select()
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.status(200).json({ ok: true, order: data });
  }

  if (req.method === 'DELETE') {
    const body = parseJsonBody(req) || {};
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const id = body.id || urlObj.searchParams.get('id');
    if (!id) {
      return res.status(400).json({ error: 'معرّف الطلب مطلوب' });
    }
    const { error } = await supabase.from('orders').delete().eq('id', id);
    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
