import { NextResponse } from 'next/server';
import { isValidAdminKey } from '@/lib/admin-key';
import { readJson } from '@/lib/checkin/guard';
import { hasSession, recordFailure, tooManyFailures } from '@/lib/hymns/auth';
import { cleanDraft, deleteHymn, updateHymn } from '@/lib/hymns/store';

type Context = { params: Promise<{ id: string }> };

async function refuse(request: Request, adminKey: unknown): Promise<NextResponse | null> {
  if (!(await hasSession())) return NextResponse.json({ status: 'signed_out' }, { status: 401 });
  if (tooManyFailures(request)) return NextResponse.json({ status: 'rate_limited' }, { status: 429 });
  if (!isValidAdminKey(adminKey)) {
    recordFailure(request);
    return NextResponse.json({ status: 'wrong_key' }, { status: 403 });
  }
  return null;
}

export async function PUT(request: Request, { params }: Context) {
  const body = await readJson<{ adminKey?: unknown; hymn?: unknown }>(request);
  const refused = await refuse(request, body?.adminKey);
  if (refused) return refused;

  const draft = cleanDraft(body?.hymn);
  if (!draft) return NextResponse.json({ status: 'invalid' }, { status: 400 });
  try {
    const hymn = await updateHymn((await params).id, draft);
    return hymn
      ? NextResponse.json({ status: 'ok', hymn })
      : NextResponse.json({ status: 'not_found' }, { status: 404 });
  } catch (error) {
    console.error('Updating a song failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const body = await readJson<{ adminKey?: unknown }>(request);
  const refused = await refuse(request, body?.adminKey);
  if (refused) return refused;
  try {
    return (await deleteHymn((await params).id))
      ? NextResponse.json({ status: 'ok' })
      : NextResponse.json({ status: 'not_found' }, { status: 404 });
  } catch (error) {
    console.error('Deleting a song failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
