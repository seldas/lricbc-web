import { NextResponse } from 'next/server';
import { readJson } from '@/lib/checkin/guard';
import { refuseNonAdmin } from '@/lib/hymns/auth';
import { listHymns } from '@/lib/hymns/store';

// POST, so that the admin key travels in the body and not in the address.
export async function POST(request: Request) {
  const body = await readJson<{ adminKey?: unknown }>(request);
  const refused = refuseNonAdmin(request, body?.adminKey);
  if (refused) return refused;
  try {
    return NextResponse.json({ status: 'ok', hymns: await listHymns({ fresh: true }) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Listing songs failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
