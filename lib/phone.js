export function normalizePhone(value) {
  if (typeof value !== 'string' || value.length > 40) return null;
  let phone = value.trim().replace(/[\s().-]/g, '');
  if (phone.startsWith('00')) phone = `+${phone.slice(2)}`;
  if (/^\d{10}$/.test(phone)) phone = `+91${phone}`;
  if (/^91[6-9]\d{9}$/.test(phone)) phone = `+${phone}`;
  return /^\+91[6-9]\d{9}$/.test(phone) ? phone : null;
}
