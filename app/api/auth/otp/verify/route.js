export const dynamic = 'force-dynamic';

import { handle, HttpError, readJson, startSession } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';
import {
  assertPhoneOtpConfigured,
  findUsersByPhone,
  hashPhoneOtp,
  verifyPhoneOtp,
} from '@/lib/phone-otp';

export const POST = handle(async (req) => {
  const body = await readJson(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  const phone = normalizePhone(body.phone);
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!phone || !/^\d{6}$/.test(code)) {
    throw new HttpError(400, 'Enter a valid Indian mobile number and six-digit verification code');
  }

  assertPhoneOtpConfigured();
  const users = await findUsersByPhone(phone);
  if (users.length !== 1 || !(await verifyPhoneOtp(phone, hashPhoneOtp(phone, code)))) {
    throw new HttpError(401, 'Invalid or expired verification code');
  }

  const user = users[0];
  await startSession(user);
  return Response.json({ role: user.role });
});
