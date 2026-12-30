import { NextResponse, type NextRequest } from 'next/server';
import { isBlockedBot, isScriptClient } from '@/lib/bots';

// Runs before every page and API request.
// - Refuses known data-harvesting scrapers outright (robots.txt is only a request).
// - On API form submissions (POST/PUT/DELETE), refuses bare scripts (curl,
//   python-requests, ...) and rate-limits per IP. GET requests such as gallery
//   images are left alone, since one album page loads dozens of photos and
//   Sunday visitors often share the church Wi-Fi IP.
// - Tells every crawler not to index the photo gallery, admin pages or APIs.

const NOINDEX_PREFIXES = ['/gallery', '/checkin', '/hymns', '/admin', '/api/'];

// Simple in-memory sliding window. Cloud Run keeps at least one warm instance,
// so this catches bursts from a single client; it is not a global limit.
const WINDOW_MS = 60_000;
const WRITE_LIMIT_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

function overLimit(key: string, limit: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    // Drop stale entries so the map cannot grow without bound.
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
    }
  }
  return recent.length > limit;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const userAgent = request.headers.get('user-agent');

  if (isBlockedBot(userAgent)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  if (pathname.startsWith('/api/') && isWrite) {
    if (isScriptClient(userAgent)) {
      return new NextResponse('Forbidden', { status: 403 });
    }
    if (overLimit(`write:${clientIp(request)}`, WRITE_LIMIT_PER_WINDOW)) {
      return new NextResponse('Too Many Requests', { status: 429, headers: { 'Retry-After': '60' } });
    }
  }

  const response = NextResponse.next();
  if (NOINDEX_PREFIXES.some((p) => pathname.startsWith(p))) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noimageindex');
  }
  return response;
}

export const config = {
  // Skip Next.js build assets and static files; robots.txt, sitemap.xml and
  // llms.txt stay reachable for every crawler that is not blocked.
  matcher: ['/((?!_next/static|_next/image|favicon\\.svg|logo/|.*\\.(?:png|jpg|jpeg|JPG|gif|webp|svg|ico|woff2?)$).*)'],
};
