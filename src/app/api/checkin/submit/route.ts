import { NextResponse } from 'next/server';
import { allowLookup, readJson } from '@/lib/checkin/guard';
import { isLastFour, normalizePhone } from '@/lib/checkin/phone';
import { cleanName } from '@/lib/checkin/names';
import { MAX_FAMILY_SIZE, parseCategories, parseNewMembers } from '@/lib/checkin/validate';
import { addMembers, CheckinNotConfiguredError, findHouseholds, recordCheckins } from '@/lib/checkin/sheets';

// Checks in members of a family that already exists. The family is verified
// again here (last 4 digits + surname), so a request cannot check in or add
// people to a family it could not look up.

interface SubmitBody {
  last4?: unknown;
  surname?: unknown;
  phone?: unknown;
  memberIds?: unknown;
  newMembers?: unknown;
  categories?: unknown;
}

export async function POST(request: Request) {
  if (!allowLookup(request)) {
    return NextResponse.json({ status: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '600' } });
  }

  const body = await readJson<SubmitBody>(request);
  const surname = cleanName(body?.surname);
  const categories = parseCategories(body?.categories);
  const newMembers = parseNewMembers(body?.newMembers);
  const memberIds = Array.isArray(body?.memberIds) ? body.memberIds.filter((id): id is string => typeof id === 'string') : [];
  const phone = body?.phone ? normalizePhone(body.phone) : null;

  if (!body || !isLastFour(body.last4) || !surname || !categories || !newMembers || (body.phone && !phone)) {
    return NextResponse.json({ status: 'invalid' }, { status: 400 });
  }

  try {
    const matches = await findHouseholds(body.last4.trim(), surname, phone);
    if (matches.length !== 1) return NextResponse.json({ status: 'not_found' }, { status: 404 });
    const household = matches[0];

    if (household.members.length + newMembers.length > MAX_FAMILY_SIZE * 2) {
      return NextResponse.json({ status: 'invalid' }, { status: 400 });
    }

    const selected = household.members.filter((m) => memberIds.includes(m.id));
    const added = await addMembers(household.id, newMembers);
    const people = [...selected, ...added];
    if (people.length === 0) {
      return NextResponse.json({ status: 'no_one_selected' }, { status: 400 });
    }

    const result = await recordCheckins(people, categories, false);
    return NextResponse.json({ status: 'ok', ...result });
  } catch (error) {
    if (error instanceof CheckinNotConfiguredError) {
      return NextResponse.json({ status: 'unavailable' }, { status: 503 });
    }
    console.error('Check-in submit failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
