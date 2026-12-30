import { NextResponse } from 'next/server';
import { readJson } from '@/lib/checkin/guard';
import { isTeamKeyConfigured, isValidTeamKey, recordFailure, startSession, tooManyFailures } from '@/lib/hymns/auth';

export async function POST(request: Request) {
  if (!isTeamKeyConfigured()) return NextResponse.json({ status: 'unavailable' }, { status: 503 });
  if (tooManyFailures(request)) return NextResponse.json({ status: 'rate_limited' }, { status: 429 });

  const body = await readJson<{ key?: unknown }>(request);
  if (!isValidTeamKey(body?.key)) {
    recordFailure(request);
    return NextResponse.json({ status: 'wrong_key' }, { status: 401 });
  }
  await startSession();
  return NextResponse.json({ status: 'ok' });
}
