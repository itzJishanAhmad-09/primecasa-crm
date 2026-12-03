export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, HttpError, checkPassword, readJson, startSession } from '@/lib/auth';

export const POST = handle(async (req) => {
  const body = await readJson(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || email.length > 254 || !password || new TextEncoder().encode(password).length > 72) {
    throw new HttpError(400, 'Enter a valid email and password');
  }
  const u = await prisma.user.findUnique({ where: { email } });
  if (!u || !u.active || !(await checkPassword(password, u.passwordHash))) throw new HttpError(401, 'Wrong email or password');
  await startSession(u);
  return Response.json({ name: u.name, role: u.role });
});

