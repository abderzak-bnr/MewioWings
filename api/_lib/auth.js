// api/_lib/auth.js
// Server-side JWT & HttpOnly Cookie helpers powered by `jose` (works in Node API & Edge).

import { SignJWT, jwtVerify } from 'jose';
import crypto from 'node:crypto';

export const ADMIN_COOKIE_NAME = 'wingo_admin_token';

const DEV_FALLBACK_PASSWORD = 'wingo-admin-2026';
const DEV_FALLBACK_JWT_SECRET = 'wingo-local-dev-jwt-secret-change-in-production';

export function getJwtSecretBytes() {
  const rawSecret =
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV !== 'production' ? DEV_FALLBACK_JWT_SECRET : DEV_FALLBACK_JWT_SECRET);
  if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
    console.warn('[security] JWT_SECRET env var is not set; using fallback secret.');
  }
  return new TextEncoder().encode(rawSecret);
}

export function getExpectedAdminPassword() {
  if (!process.env.ADMIN_PASSWORD && process.env.NODE_ENV === 'production') {
    console.warn('[security] ADMIN_PASSWORD env var is not set; using fallback password.');
  }
  return process.env.ADMIN_PASSWORD || DEV_FALLBACK_PASSWORD;
}

export function verifyPasswordTimingSafe(inputPassword, expectedPassword) {
  const a = Buffer.from(String(inputPassword || ''), 'utf8');
  const b = Buffer.from(String(expectedPassword || ''), 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function signAdminJwt() {
  const secret = getJwtSecretBytes();
  return new SignJWT({ role: 'admin', sub: 'wingo-admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(secret);
}

export async function verifyAdminJwt(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ['HS256'],
    });
    if (payload && payload.role === 'admin') {
      return payload;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx <= 0) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  });
  return out;
}

export function extractAdminCookie(req) {
  const cookieHeader = req?.headers?.cookie || req?.headers?.get?.('cookie') || '';
  const cookies = parseCookies(cookieHeader);
  return cookies[ADMIN_COOKIE_NAME] || '';
}

export function buildCookieHeader(token, req, maxAgeSeconds = 86400) {
  const proto = String(req?.headers?.['x-forwarded-proto'] || '').toLowerCase();
  const isHttps = proto === 'https' || (process.env.VERCEL === '1' && proto !== 'http');
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export async function getAdminSession(req) {
  const token = extractAdminCookie(req);
  if (!token) return null;
  return verifyAdminJwt(token);
}

export async function requireAdminAuth(req, res) {
  const session = await getAdminSession(req);
  if (!session) {
    res.status(401).json({
      error: 'غير مصرح. يرجى تسجيل الدخول كمدير أولاً.',
    });
    return null;
  }
  return session;
}

export function parseJsonBody(req) {
  let body = req?.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body && typeof body === 'object' ? body : {};
}
