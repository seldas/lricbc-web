import { NextResponse } from 'next/server';
import { hasSession } from '@/lib/hymns/auth';
import { listHymns } from '@/lib/hymns/store';

export async function GET() {
  if (!(await hasSession())) return NextResponse.json({ status: 'signed_out' }, { status: 401 });
  try {
    return NextResponse.json({ status: 'ok', hymns: await listHymns() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Listing songs failed', error);
    return NextResponse.json({ status: 'error' }, { status: 500 });
  }
}
