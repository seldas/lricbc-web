import 'server-only';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { isValidAdminKey } from '@/lib/admin-key';
import { clientIp } from '@/lib/checkin/guard';

// The worship team shares one key, WORSHIP_TEAM_KEY. It only allows reading
// the songs. Adding, changing or deleting them needs ADMIN_POST_KEY.

const COOKIE = 'hymns_session';
const SESSION_SECONDS = 30 * 24 * 60 * 60;

const digest = (value: string) => crypto.createHash('sha256').update(value).digest();

function teamKey(): string | null {
  const key = process.env.WORSHIP_TEAM_KEY?.trim();
  if (!key) console.error('WORSHIP_TEAM_KEY is not set - the hymn slides page is closed.');
  return key || null;
}

function sign(expires: string, key: string): string {
  return crypto.createHmac('sha256', key).update(`hymns:${expires}`).digest('hex');
}

export function isTeamKeyConfigured(): boolean {
  return teamKey() !== null;
}

export function isValidTeamKey(candidate: unknown): boolean {
  const key = teamKey();
  if (!key || typeof candidate !== 'string') return false;
  return crypto.timingSafeEqual(digest(candidate.trim()), digest(key));
}

/** Changing WORSHIP_TEAM_KEY signs everyone out. */
export async function startSession(): Promise<void> {
  const key = teamKey();
  if (!key) return;
  const expires = String(Date.now() + SESSION_SECONDS * 1000);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires, key)}`, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_SECONDS,
  });
}

export async function hasSession(): Promise<boolean> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const key = teamKey();
  const [expires, signature] = value.split('.');
  if (!key || !signature || !(Number(expires) > Date.now())) return false;
  return crypto.timingSafeEqual(digest(signature), digest(sign(expires, key)));
}

// Wrong keys only, so a team sharing the church Wi-Fi is not locked out by
// normal use. In memory, per server instance.
const WINDOW_MS = 10 * 60_000;
const MAX_FAILURES = 10;
const failures = new Map<string, number[]>();

function recentFailures(ip: string): number[] {
  const now = Date.now();
  return (failures.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
}

export function tooManyFailures(request: Request): boolean {
  return recentFailures(clientIp(request)).length >= MAX_FAILURES;
}

export function recordFailure(request: Request): void {
  if (failures.size > 5000) failures.clear();
  const ip = clientIp(request);
  failures.set(ip, [...recentFailures(ip), Date.now()]);
}

/** The response that refuses a request without the right admin key, or null to go on. */
export function refuseNonAdmin(request: Request, adminKey: unknown): NextResponse | null {
  if (tooManyFailures(request)) return NextResponse.json({ status: 'rate_limited' }, { status: 429 });
  if (isValidAdminKey(adminKey)) return null;
  recordFailure(request);
  return NextResponse.json({ status: 'wrong_key' }, { status: 403 });
}
