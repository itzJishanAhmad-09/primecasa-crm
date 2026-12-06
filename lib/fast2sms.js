import 'server-only';
import { HttpError } from './auth';

const DELIVERY_ERROR = 'Unable to send a verification code right now. Try again shortly.';

function getConfig() {
  const apiKey = process.env.FAST2SMS_API_KEY;
  if (!apiKey) {
    throw new HttpError(503, 'Phone sign-in is not configured. Contact your administrator.');
  }
  return { apiKey };
}

export function assertFast2SMSConfigured() {
  getConfig();
}

export async function sendOTP(phoneNumber, otp) {
  const { apiKey } = getConfig();
  if (!/^[6-9]\d{9}$/.test(phoneNumber) || !/^\d{6}$/.test(otp)) {
    throw new HttpError(400, 'Invalid phone number or verification code');
  }

  let response;
  try {
    response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'q',
        message: `Your PrimeCasa CRM verification code is ${otp}. It expires in 5 minutes. Do not share it.`,
        numbers: phoneNumber,
      }),
      signal: AbortSignal.timeout(10000),
    });
  } catch (error) {
    console.error('[phone-otp] Fast2SMS request failed', error instanceof Error ? error.name : 'Unknown error');
    throw new HttpError(503, DELIVERY_ERROR);
  }

  let result;
  try {
    result = await response.json();
  } catch {
    console.error(`[phone-otp] Fast2SMS returned an invalid response (HTTP ${response.status})`);
    throw new HttpError(503, DELIVERY_ERROR);
  }

  if (!response.ok || result?.return !== true) {
    console.error(`[phone-otp] Fast2SMS rejected the OTP request (HTTP ${response.status})`);
    throw new HttpError(503, DELIVERY_ERROR);
  }

  return result;
}
