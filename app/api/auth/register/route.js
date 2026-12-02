export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, HttpError, hashPassword, readJson, startSession } from '@/lib/auth';

export const POST = handle(async (req) => {
  const body = await readJson(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const passwordBytes = new TextEncoder().encode(password).length;

  if (!name || name.length > 120 || !emailPattern.test(email) || email.length > 254 ||
      password.length < 8 || passwordBytes > 72) {
    throw new HttpError(400, 'Enter a valid name and email, and a password of at least 8 characters (72 bytes max)');
  }

  const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const teamSize = typeof body.teamSize === 'string' ? body.teamSize.trim() : '';
  const passwordHash = await hashPassword(password);

  let u;
  try {
    u = await prisma.$transaction(async (tx) => {
      if (await tx.user.count() !== 0) {
        throw new HttpError(409, 'Registration is closed. Ask an administrator to create your account.');
      }
      return tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: 'ADMIN',
          companyName: companyName.slice(0, 160) || null,
          phone: phone.slice(0, 40) || null,
          teamSize: teamSize.slice(0, 40) || null,
        },
      });
    }, { isolationLevel: 'Serializable' });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error && error.code === 'P2034') {
      throw new HttpError(409, 'Registration is closed. Ask an administrator to create your account.');
    }
    if (error && error.code === 'P2002') throw new HttpError(409, 'Email already in use');
    throw error;
  }

  await startSession(u);
  return Response.json({ name: u.name, role: u.role }, { status: 201 });
});
