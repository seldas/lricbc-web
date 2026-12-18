// Phone numbers are stored in full in E.164 form (+15015551234) so the church
// can call or text people back. US numbers may be typed without +1;
// international numbers must start with + and a country code.

export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');

  if (trimmed.startsWith('+')) {
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

export function lastFour(phone: string): string {
  return phone.replace(/\D/g, '').slice(-4);
}

export function isLastFour(raw: unknown): raw is string {
  return typeof raw === 'string' && /^\d{4}$/.test(raw.trim());
}
