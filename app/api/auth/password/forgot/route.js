export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/db';
import { handle, HttpError, readJson } from '@/lib/auth';
import {
  assertPasswordResetConfigured,
  createResetToken,
  RESET_REQUEST_LIMIT,
  RESET_REQUEST_WINDOW_MS,
  RESET_TOKEN_TTL_MS,
  sendPasswordResetEmail,
} from '@/lib/password-reset';

const GENERIC_RESPONSE = {
  message: 'If an active account uses that email, a password reset link will be sent.',
};

export const POST = handle(async (req) => {
  assertPasswordResetConfigured();
  const body = await readJson(req);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new HttpError(400, 'Enter a valid email address');
  }

  const now = new Date();
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: now } } });
  const user = await prisma.user.findFirst({
    where: { email, active: true },
    select: { id: true, email: true, name: true },
  });
  if (!user) return Response.json(GENERIC_RESPONSE, { status: 202 });

  const recentRequests = await prisma.passwordResetToken.count({
    where: { userId: user.id, createdAt: { gte: new Date(now.getTime() - RESET_REQUEST_WINDOW_MS) } },
  });
  if (recentRequests >= RESET_REQUEST_LIMIT) return Response.json(GENERIC_RESPONSE, { status: 202 });

  const { token, tokenHash } = createResetToken();
  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({
      where: { userId: user.id, consumedAt: null },
      data: { consumedAt: now },
    });
    await tx.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
      },
    });
  });

  const delivered = await sendPasswordResetEmail({ email: user.email, name: user.name, token });
  if (!delivered) {
    await prisma.passwordResetToken.updateMany({
      where: { tokenHash, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  }
  return Response.json(GENERIC_RESPONSE, { status: 202 });
});
