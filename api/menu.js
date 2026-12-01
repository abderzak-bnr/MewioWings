// api/menu.js
// Menu items API: public read of food items (never promos), JWT-protected Admin mutations.

import { requireAdminAuth, parseJsonBody } from './_lib/auth.js';
import { getSupabaseServerClient } from './_lib/supabaseAdmin.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const supabase = getSupabaseServerClient();

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('menu_items')
      .select('*')
      .neq('category', 'promo_code')
      .order('sort_order', { ascending: true });
    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.status(200).json({ items: data || [] });
  }

  const session = await requireAdminAuth(req, res);
  if (!session) return;

  if (req.method === 'POST') {
    const body = parseJsonBody(req);
    if (!body) return res.status(400).json({ error: 'بيانات غير صالحة' });

    if (Array.isArray(body.seedItems)) {
      const safeRows = body.seedItems.filter((it) => it && it.category !== 'promo_code');
      const { error } = await supabase.from('menu_items').upsert(safeRows, { onConflict: 'id' });
      if (error) return res.status(500).json({ error: error.message });
      return res.status(200).json({ ok: true });
    }

    const item = body.item || body;
    if (!item || item.category === 'promo_code') {
      return res.status(400).json({ error: 'بيانات الصنف غير صالحة' });
    }
    const { error } = await supabase.from('menu_items').insert([item]);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    const body = parseJsonBody(req);
    if (!body || !body.id) {
      return res.status(400).json({ error: 'معرّف الصنف مطلوب' });
    }
    const { id, ...updates } = body;
    if (updates.category === 'promo_code') {
      return res.status(400).json({ error: 'تصنيف غير مسموح' });
    }
    const { error } = await supabase.from('menu_items').update(updates).eq('id', id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'DELETE') {
    const body = parseJsonBody(req) || {};
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const id = body.id || urlObj.searchParams.get('id');
    if (!id) return res.status(400).json({ error: 'معرّف الصنف مطلوب' });
    const { error } = await supabase.from('menu_items').delete().eq('id', id).neq('category', 'promo_code');
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
