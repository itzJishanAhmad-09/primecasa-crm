export const dynamic = 'force-dynamic';

import { handle, HttpError, readJson } from '@/lib/auth';
import { normalizePhone } from '@/lib/phone';
import { assertFast2SMSConfigured, sendOTP } from '@/lib/fast2sms';
import {
  assertPhoneOtpConfigured,
  findUsersByPhone,
  hashPhoneOtp,
  invalidatePhoneOtp,
  reservePhoneOtp,
} from '@/lib/phone-otp';
import { randomInt } from 'node:crypto';

const GENERIC_RESPONSE = {
  message: 'If an active account uses this number and delivery is available, a verification code will arrive shortly.',
};

export const POST = handle(async (req) => {
  const body = await readJson(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  const phone = normalizePhone(body.phone);
  if (!phone) throw new HttpError(400, 'Enter a valid Indian mobile number');

  assertFast2SMSConfigured();
  assertPhoneOtpConfigured();
  const users = await findUsersByPhone(phone);
  if (users.length === 1) {
    const otp = String(randomInt(100000, 1000000));
    const codeHash = hashPhoneOtp(phone, otp);
    let reserved = false;
    try {
      await reservePhoneOtp(phone, codeHash);
      reserved = true;
      await sendOTP(phone.slice(-10), otp);
    } catch (error) {
      if (reserved) await invalidatePhoneOtp(phone, codeHash);
      // Keep delivery failures indistinguishable from numbers without an account.
      if (!(error instanceof HttpError)) throw error;
    }
  }

  return Response.json(GENERIC_RESPONSE, { status: 202 });
});
