// api/auth/login.js
// Issues a signed HttpOnly, SameSite=Lax JWT cookie upon valid ADMIN_PASSWORD verification.

import {
  getExpectedAdminPassword,
  verifyPasswordTimingSafe,
  signAdminJwt,
  buildCookieHeader,
  parseJsonBody,
} from '../_lib/auth.js';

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

  const password = String(body.password || '');
  const expected = getExpectedAdminPassword();

  if (!verifyPasswordTimingSafe(password, expected)) {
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
