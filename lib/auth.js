import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { prisma } from './db';

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const hashPassword = (p) => bcrypt.hash(p, 10);
export const checkPassword = (p, h) => bcrypt.compare(p, h);
const key = () => {
  const secret = process.env.JWT_SECRET;
  const encoded = secret ? new TextEncoder().encode(secret) : null;
  if (!encoded || encoded.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes');
  }
  return encoded;
};

export async function readJson(req) {
  try {
    return await req.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw new HttpError(400, 'Invalid JSON body');
    throw error;
  }
}

export async function startSession(user) {
  const token = await new SignJWT({ uid: user.id, role: user.role, ver: user.sessionVersion ?? 0 }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('7d').sign(key());
  (await cookies()).set('crm_session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 7 });
}
export async function endSession() { (await cookies()).delete('crm_session'); }

export async function currentUser() {
  const c = (await cookies()).get('crm_session');
  if (!c) return null;
  const verificationKey = key();
  let payload;
  try {
    ({ payload } = await jwtVerify(c.value, verificationKey));
  } catch { return null; }
  if (!Number.isSafeInteger(payload.uid)) return null;
  const u = await prisma.user.findUnique({ where: { id: payload.uid } });
  if (!u || !u.active) return null;
  const sessionVersion = u.sessionVersion ?? 0;
  const tokenVersion = payload.ver ?? 0;
  if (tokenVersion !== sessionVersion) return null;
  return u;
}
export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new HttpError(401, 'Please sign in');
  return u;
}
export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== 'ADMIN') throw new HttpError(403, 'Admins only');
  return u;
}
export async function requireManager() {
  const u = await requireUser();
  if (u.role !== 'ADMIN' && u.role !== 'MANAGER') throw new HttpError(403, 'Managers only');
  return u;
}
/* Wrap every route handler so errors become clean JSON responses. */
export const handle = (fn) => async (req, ctx) => {
  try { return await fn(req, ctx); }
  catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: 'Server error' }, { status: 500 });
  }
};
