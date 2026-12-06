import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from './db';
import { HttpError } from './auth';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
const SEND_WINDOW_MS = 15 * 60 * 1000;
const SEND_WINDOW_MAX = 3;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const DAILY_WINDOW_MAX = 10;
const RESEND_COOLDOWN_MS = 30 * 1000;

function getOtpSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || new TextEncoder().encode(secret).length < 32) {
    throw new HttpError(503, 'Phone sign-in is not configured. Contact your administrator.');
  }
  return secret;
}

export function assertPhoneOtpConfigured() {
  getOtpSecret();
}

export function hashPhoneOtp(phone, otp) {
  return createHmac('sha256', getOtpSecret()).update(`${phone}:${otp}`).digest('hex');
}

export async function findUsersByPhone(phone, client = prisma) {
  const users = await client.user.findMany({
    where: { active: true, phone: { not: null } },
    select: { id: true, phone: true, role: true, sessionVersion: true },
  });
  return users.filter((user) => normalizeStoredPhone(user.phone) === phone);
}

function normalizeStoredPhone(phone) {
  if (typeof phone !== 'string') return null;
  let cleaned = phone.trim().replace(/[\s().-]/g, '');
  if (cleaned.startsWith('00')) cleaned = `+${cleaned.slice(2)}`;
  if (/^\d{10}$/.test(cleaned)) cleaned = `+91${cleaned}`;
  if (/^91[6-9]\d{9}$/.test(cleaned)) cleaned = `+${cleaned}`;
  return /^\+91[6-9]\d{9}$/.test(cleaned) ? cleaned : null;
}

export async function reservePhoneOtp(phone, codeHash) {
  const now = new Date();
  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.phoneOtpChallenge.findUnique({ where: { phone } });
      const inSendWindow = current &&
        now.getTime() - current.requestWindowStartedAt.getTime() < SEND_WINDOW_MS;
      const inDailyWindow = current &&
        now.getTime() - current.dailyWindowStartedAt.getTime() < DAILY_WINDOW_MS;

      if (current && now.getTime() - current.requestedAt.getTime() < RESEND_COOLDOWN_MS) {
        throw new HttpError(429, 'Please wait before requesting another verification code.');
      }

      const requestCount = inSendWindow ? current.requestCount + 1 : 1;
      const dailyRequestCount = inDailyWindow ? current.dailyRequestCount + 1 : 1;
      if (requestCount > SEND_WINDOW_MAX || dailyRequestCount > DAILY_WINDOW_MAX) {
        throw new HttpError(429, 'Too many verification requests. Please try again later.');
      }

      const requestWindowStartedAt = inSendWindow ? current.requestWindowStartedAt : now;
      const dailyWindowStartedAt = inDailyWindow ? current.dailyWindowStartedAt : now;
      const data = {
        codeHash,
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
        attempts: 0,
        consumedAt: null,
        requestCount,
        requestWindowStartedAt,
        dailyRequestCount,
        dailyWindowStartedAt,
        requestedAt: now,
      };

      await tx.phoneOtpChallenge.upsert({
        where: { phone },
        create: { phone, ...data },
        update: data,
      });
    }, { isolationLevel: 'Serializable' });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error && (error.code === 'P2034' || error.code === 'P2002')) {
      throw new HttpError(429, 'Please wait before requesting another verification code.');
    }
    throw error;
  }
}

export async function invalidatePhoneOtp(phone, codeHash) {
  await prisma.phoneOtpChallenge.updateMany({
    where: { phone, codeHash, consumedAt: null },
    data: { consumedAt: new Date(), expiresAt: new Date() },
  });
}

export async function verifyPhoneOtp(phone, codeHash) {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const challenge = await tx.phoneOtpChallenge.findUnique({ where: { phone } });
    if (!challenge || challenge.consumedAt || challenge.expiresAt <= now ||
        challenge.attempts >= OTP_MAX_ATTEMPTS) {
      return false;
    }

    const storedHash = Buffer.from(challenge.codeHash, 'hex');
    const submittedHash = Buffer.from(codeHash, 'hex');
    const matches = storedHash.length === submittedHash.length &&
      timingSafeEqual(storedHash, submittedHash);

    if (!matches) {
      const attempts = challenge.attempts + 1;
      const data = { attempts };
      if (attempts >= OTP_MAX_ATTEMPTS) data.consumedAt = now;
      await tx.phoneOtpChallenge.updateMany({
        where: {
          id: challenge.id,
          attempts: challenge.attempts,
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data,
      });
      return false;
    }

    const consumed = await tx.phoneOtpChallenge.updateMany({
      where: {
        id: challenge.id,
        attempts: challenge.attempts,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: { consumedAt: now },
    });
    return consumed.count === 1;
  }, { isolationLevel: 'Serializable' });
}
