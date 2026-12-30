import { NextResponse } from 'next/server';
import { readJson } from '@/lib/checkin/guard';
import { hasSession } from '@/lib/hymns/auth';
import { cleanDraft, createHymn, listHymns } from '@/lib/hymns/store';
import type { HymnListItem } from '@/lib/hymns/types';

const MAX_IMPORT = 300;

export async function GET() {
  if (!(await hasSession())) return NextResponse.json({ status: 'signed_out' }, { status: 401 });
  try {
    return NextResponse.json({ status: 'ok', hymns: await listHymns() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Listing songs failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}

// Adds one or many songs. Songs already stored are skipped, never replaced.
export async function POST(request: Request) {
  if (!(await hasSession())) return NextResponse.json({ status: 'signed_out' }, { status: 401 });

  const body = await readJson<{ hymns?: unknown }>(request);
  if (!Array.isArray(body?.hymns) || body.hymns.length === 0 || body.hymns.length > MAX_IMPORT) {
    return NextResponse.json({ status: 'invalid' }, { status: 400 });
  }
  const drafts = body.hymns.map(cleanDraft);
  if (drafts.some((d) => d === null)) return NextResponse.json({ status: 'invalid' }, { status: 400 });

  try {
    const added: HymnListItem[] = [];
    let skipped = 0;
    for (const draft of drafts) {
      const hymn = await createHymn(draft!);
      if (hymn) added.push(hymn);
      else skipped += 1;
    }
    return NextResponse.json({ status: 'ok', added, skipped });
  } catch (error) {
    console.error('Saving songs failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
