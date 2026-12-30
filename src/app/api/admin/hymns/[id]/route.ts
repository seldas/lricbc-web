import { NextResponse } from 'next/server';
import { readJson } from '@/lib/checkin/guard';
import { refuseNonAdmin } from '@/lib/hymns/auth';
import { cleanDraft, deleteHymn, updateHymn } from '@/lib/hymns/store';

type Context = { params: Promise<{ id: string }> };

const answer = (found: boolean) =>
  found ? NextResponse.json({ status: 'ok' }) : NextResponse.json({ status: 'not_found' }, { status: 404 });

export async function PUT(request: Request, { params }: Context) {
  const body = await readJson<{ adminKey?: unknown; hymn?: unknown }>(request);
  const refused = refuseNonAdmin(request, body?.adminKey);
  if (refused) return refused;

  const draft = cleanDraft(body?.hymn);
  if (!draft) return NextResponse.json({ status: 'invalid' }, { status: 400 });
  try {
    return answer(await updateHymn((await params).id, draft));
  } catch (error) {
    console.error('Updating a song failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const body = await readJson<{ adminKey?: unknown }>(request);
  const refused = refuseNonAdmin(request, body?.adminKey);
  if (refused) return refused;
  try {
    return answer(await deleteHymn((await params).id));
  } catch (error) {
    console.error('Deleting a song failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
