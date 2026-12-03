export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, hashPassword, HttpError, readJson } from '@/lib/auth';
import { hashResetToken } from '@/lib/password-reset';

export const POST = handle(async (req) => {
  const body = await readJson(req);
  const token = typeof body?.token === 'string' ? body.token : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new HttpError(400, 'This password reset link is invalid or expired');
  }
  const passwordBytes = new TextEncoder().encode(password).length;
  if (password.length < 8 || passwordBytes > 72) {
    throw new HttpError(400, 'Password must be at least 8 characters and no more than 72 bytes');
  }

  const tokenHash = hashResetToken(token);
  const now = new Date();
  const reset = await prisma.passwordResetToken.findFirst({
    where: { tokenHash, consumedAt: null, expiresAt: { gt: now }, user: { active: true } },
    select: { id: true, userId: true },
  });
  if (!reset) throw new HttpError(400, 'This password reset link is invalid or expired');

  const passwordHash = await hashPassword(password);
  const updated = await prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: reset.id, tokenHash, consumedAt: null, expiresAt: { gt: now } },
      data: { consumedAt: now },
    });
    if (consumed.count !== 1) return false;

    await tx.user.update({
      where: { id: reset.userId, active: true },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    await tx.passwordResetToken.updateMany({
      where: { userId: reset.userId, consumedAt: null },
      data: { consumedAt: now },
    });
    return true;
  });
  if (!updated) throw new HttpError(400, 'This password reset link is invalid or expired');

  return Response.json({ message: 'Password updated. You can now sign in.' });
});
