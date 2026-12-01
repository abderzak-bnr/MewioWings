// api/auth/login.js
// Issues a signed HttpOnly, SameSite=Lax JWT cookie upon valid admin password verification.
// Precedence: process.env.ADMIN_PASSWORD -> saved DB store_settings.admin_password -> fallback ('wingo2026').

import {
  DEV_FALLBACK_PASSWORD,
  verifyPasswordTimingSafe,
  signAdminJwt,
  buildCookieHeader,
  parseJsonBody,
} from '../_lib/auth.js';
import { getSupabaseServerClient } from '../_lib/supabaseAdmin.js';

async function getDbAdminPasswordIfPresent() {
  try {
    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (!error && data && typeof data.admin_password === 'string' && data.admin_password.trim()) {
      return data.admin_password.trim();
    }
  } catch {}
  return '';
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const body = parseJsonBody(req);
  if (!body) {
    return res.status(400).json({ error: 'صيغة البيانات غير صحيحة' });
  }

  const rawPassword = String(body.password || '');
  const trimmedInput = rawPassword.trim();
  if (!trimmedInput) {
    return res.status(401).json({
      error: 'يرجى إدخال كلمة المرور للمتابعة.',
    });
  }

  const envPassword = String(process.env.ADMIN_PASSWORD || '').trim();
  const dbPassword = await getDbAdminPasswordIfPresent();

  const validPasswords = [];
  if (envPassword) validPasswords.push(envPassword);
  if (dbPassword) validPasswords.push(dbPassword);
  if (validPasswords.length === 0) {
    validPasswords.push(DEV_FALLBACK_PASSWORD);
  }

  const matched = validPasswords.some(
    (expected) =>
      verifyPasswordTimingSafe(rawPassword, expected) ||
      verifyPasswordTimingSafe(trimmedInput, expected)
  );

  if (!matched) {
    return res.status(401).json({
      error: 'كلمة المرور غير صحيحة. يرجى المحاولة مجدداً.',
    });
  }

  const token = await signAdminJwt();
  res.setHeader('Set-Cookie', buildCookieHeader(token, req, 86400));
  return res.status(200).json({
    authenticated: true,
    role: 'admin',
  });
}
