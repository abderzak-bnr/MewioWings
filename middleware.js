// middleware.js
// Edge-compatible route protection for /admin using `jose` JWT verification.

import { jwtVerify } from 'jose';

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};

const ADMIN_COOKIE_NAME = 'wingo_admin_token';
const DEV_FALLBACK_JWT_SECRET = 'wingo-local-dev-jwt-secret-change-in-production';

function getSecretBytes() {
  const secret =
    (typeof process !== 'undefined' && process.env?.JWT_SECRET) || DEV_FALLBACK_JWT_SECRET;
  return new TextEncoder().encode(secret);
}

function getCookieValue(cookieHeader, name) {
  if (!cookieHeader) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return '';
}

export default async function middleware(request) {
  const url = new URL(request.url);
  if (url.pathname === '/admin/login') {
    return;
  }

  const token = getCookieValue(request.headers.get('cookie') || '', ADMIN_COOKIE_NAME);
  if (!token) {
    return Response.redirect(new URL('/admin/login', url), 307);
  }

  try {
    const { payload } = await jwtVerify(token, getSecretBytes(), {
      algorithms: ['HS256'],
    });
    if (payload?.role !== 'admin') {
      return Response.redirect(new URL('/admin/login', url), 307);
    }
    return;
  } catch {
    return Response.redirect(new URL('/admin/login', url), 307);
  }
}
