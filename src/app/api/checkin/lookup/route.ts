import { NextResponse } from 'next/server';
import { allowLookup, readJson } from '@/lib/checkin/guard';
import { isLastFour, normalizePhone } from '@/lib/checkin/phone';
import { cleanName } from '@/lib/checkin/names';
import { CheckinNotConfiguredError, findHouseholds } from '@/lib/checkin/sheets';

// Finds a family by the last 4 digits of their phone plus any member's
// surname. Names are only returned when both match; a miss never says which
// part was wrong.

export async function POST(request: Request) {
  if (!allowLookup(request)) {
    return NextResponse.json({ status: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '600' } });
  }

  const body = await readJson<{ last4?: unknown; surname?: unknown; phone?: unknown }>(request);
  const surname = cleanName(body?.surname);
  if (!body || !isLastFour(body.last4) || !surname) {
    return NextResponse.json({ status: 'invalid' }, { status: 400 });
  }
  const phone = body.phone ? normalizePhone(body.phone) : null;
  if (body.phone && !phone) {
    return NextResponse.json({ status: 'invalid_phone' }, { status: 400 });
  }

  try {
    const matches = await findHouseholds(body.last4.trim(), surname, phone);
    if (matches.length === 0) return NextResponse.json({ status: 'not_found' });
    if (matches.length > 1) return NextResponse.json({ status: 'need_phone' });
    return NextResponse.json({
      status: 'found',
      members: matches[0].members.map((m) => ({ id: m.id, name: m.name })),
    });
  } catch (error) {
    if (error instanceof CheckinNotConfiguredError) {
      return NextResponse.json({ status: 'unavailable' }, { status: 503 });
    }
    console.error('Check-in lookup failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
