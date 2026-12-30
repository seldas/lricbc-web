import { NextResponse } from 'next/server';
import { readJson } from '@/lib/checkin/guard';
import { refuseNonAdmin } from '@/lib/hymns/auth';
import { cleanDraft, createHymn } from '@/lib/hymns/store';

const MAX_IMPORT = 1000;

// Adds one or many songs. Songs already stored are skipped unless `replace` is true.
export async function POST(request: Request) {
  const body = await readJson<{ adminKey?: unknown; hymns?: unknown; replace?: unknown }>(request);
  const refused = refuseNonAdmin(request, body?.adminKey);
  if (refused) return refused;

  if (!Array.isArray(body?.hymns) || body.hymns.length === 0 || body.hymns.length > MAX_IMPORT) {
    return NextResponse.json({ status: 'invalid' }, { status: 400 });
  }
  const drafts = body.hymns.map(cleanDraft);
  const bad = drafts.findIndex((d) => d === null);
  // Nothing is stored unless every song is usable; `song` counts from 1.
  if (bad >= 0) return NextResponse.json({ status: 'invalid', song: bad + 1 }, { status: 400 });

  try {
    const counts = { added: 0, replaced: 0, skipped: 0 };
    // In small groups: one by one is slow for hundreds of files in the bucket.
    for (let i = 0; i < drafts.length; i += 20) {
      const results = await Promise.all(drafts.slice(i, i + 20).map((d) => createHymn(d!, body.replace === true)));
      for (const result of results) counts[result] += 1;
    }
    return NextResponse.json({ status: 'ok', ...counts });
  } catch (error) {
    console.error('Saving songs failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
