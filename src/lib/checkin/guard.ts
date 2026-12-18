import 'server-only';

// Limits how often one visitor can look up households, so nobody can try
// every 4-digit number to collect names. In-memory per server instance.

const WINDOW_MS = 10 * 60_000;
const MAX_LOOKUPS = 10;
const attempts = new Map<string, number[]>();

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

// Records one attempt and returns false when the visitor is over the limit.
export function allowLookup(request: Request): boolean {
  const key = clientIp(request);
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  attempts.set(key, recent);
  if (attempts.size > 5000) {
    for (const [k, times] of attempts) {
      if (times.every((t) => now - t >= WINDOW_MS)) attempts.delete(k);
    }
  }
  return recent.length <= MAX_LOOKUPS;
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}
