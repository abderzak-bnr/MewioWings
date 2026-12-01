// api/auth/logout.js
// Clears the Admin HttpOnly JWT session cookie.

import { buildCookieHeader } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  res.setHeader('Set-Cookie', buildCookieHeader('', req, 0));
  return res.status(200).json({ ok: true, authenticated: false });
}
