import { NextResponse } from 'next/server';
import { allowLookup, readJson } from '@/lib/checkin/guard';
import { normalizePhone } from '@/lib/checkin/phone';
import { surnameKeys } from '@/lib/checkin/names';
import { notifyNewVisitor } from '@/lib/checkin/notify';
import { parseCategories, parseNewMembers } from '@/lib/checkin/validate';
import {
  addMembers,
  CheckinNotConfiguredError,
  createHousehold,
  findHouseholdByPhone,
  recordCheckins,
  type Member,
  type NewMemberInput,
} from '@/lib/checkin/sheets';

// Registers a new family (full phone number + names) and checks them in.
// If the phone number already exists, the people are matched to that family
// instead of creating a duplicate; no existing names are sent back.

function sameName(a: NewMemberInput, b: Member): boolean {
  const lastA = surnameKeys(a.lastName);
  const lastMatch = [...surnameKeys(b.lastName)].some((k) => lastA.has(k));
  const firstA = surnameKeys(a.firstName);
  const firstMatch = [...surnameKeys(b.firstName)].some((k) => firstA.has(k));
  return lastMatch && firstMatch;
}

export async function POST(request: Request) {
  if (!allowLookup(request)) {
    return NextResponse.json({ status: 'rate_limited' }, { status: 429, headers: { 'Retry-After': '600' } });
  }

  const body = await readJson<{ phone?: unknown; members?: unknown; categories?: unknown; website?: unknown }>(request);

  // Honeypot field hidden from people; bots that fill it get a fake success.
  if (typeof body?.website === 'string' && body.website.trim()) {
    return NextResponse.json({ status: 'ok', recorded: [], alreadyCheckedIn: [] });
  }

  const phone = normalizePhone(body?.phone);
  const members = parseNewMembers(body?.members);
  const categories = parseCategories(body?.categories);
  if (!phone) return NextResponse.json({ status: 'invalid_phone' }, { status: 400 });
  if (!members || members.length === 0 || !categories) {
    return NextResponse.json({ status: 'invalid' }, { status: 400 });
  }

  try {
    const existing = await findHouseholdByPhone(phone);
    if (!existing) {
      const household = await createHousehold(phone, members);
      const result = await recordCheckins(household.members, categories, true);
      try {
        await notifyNewVisitor({ names: household.members.map((m) => m.name), phone, categories });
      } catch (error) {
        console.error('New visitor email failed', error);
      }
      return NextResponse.json({ status: 'ok', ...result });
    }

    // Known phone number: reuse people already in the family, add the rest.
    const reused: Member[] = [];
    const toAdd: NewMemberInput[] = [];
    for (const person of members) {
      const match = existing.members.find((m) => sameName(person, m));
      if (match) reused.push(match);
      else toAdd.push(person);
    }
    const added = await addMembers(existing.id, toAdd);
    const result = await recordCheckins([...reused, ...added], categories, false);
    return NextResponse.json({ status: 'ok', ...result });
  } catch (error) {
    if (error instanceof CheckinNotConfiguredError) {
      return NextResponse.json({ status: 'unavailable' }, { status: 503 });
    }
    console.error('Check-in registration failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
