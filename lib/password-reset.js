import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { HttpError } from './auth';

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
export const RESET_REQUEST_WINDOW_MS = 15 * 60 * 1000;
export const RESET_REQUEST_LIMIT = 3;

export function createResetToken() {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    tokenHash: createHash('sha256').update(token).digest('hex'),
  };
}

export function hashResetToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function getEmailConfig() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESET_EMAIL_FROM;
  const appUrl = process.env.APP_URL;
  if (!apiKey || !from || !appUrl) {
    throw new HttpError(503, 'Password reset is not configured. Contact your administrator.');
  }

  let baseUrl;
  try {
    baseUrl = new URL(appUrl);
  } catch {
    throw new HttpError(503, 'Password reset is not configured. Contact your administrator.');
  }
  if (baseUrl.username || baseUrl.password ||
      (process.env.NODE_ENV === 'production' && baseUrl.protocol !== 'https:')) {
    throw new HttpError(503, 'Password reset is not configured. Contact your administrator.');
  }

  return { apiKey, from, baseUrl };
}

export function assertPasswordResetConfigured() {
  getEmailConfig();
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

export async function sendPasswordResetEmail({ email, name, token }) {
  const { apiKey, from, baseUrl } = getEmailConfig();
  const resetUrl = new URL('/reset-password', baseUrl);
  resetUrl.searchParams.set('token', token);
  const safeName = escapeHtml(name || 'there');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: 'Reset your PrimeCasa CRM password',
        text: `Hi ${name || 'there'},\n\nUse this one-time link to reset your PrimeCasa CRM password. It expires in 60 minutes:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        html: `<p>Hi ${safeName},</p><p>Use this one-time link to reset your PrimeCasa CRM password. It expires in 60 minutes.</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      console.error(`[password-reset] Resend API returned HTTP ${response.status}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[password-reset] Resend request failed', error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}
