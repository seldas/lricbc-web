// User agents of scrapers that harvest data or ignore site rules. They get
// nothing useful from a church website and are refused in robots.txt and
// blocked with 403 in src/proxy.ts. Matching is case-insensitive substring.
export const BLOCKED_BOTS = [
  'Bytespider',
  'PetalBot',
  'MJ12bot',
  'DotBot',
  'BLEXBot',
  'SemrushBot',
  'AhrefsBot',
  'DataForSeoBot',
  'MegaIndex',
  'serpstatbot',
  'Barkrowler',
  'Scrapy',
  'magpie-crawler',
  'img2dataset',
  'omgili',
  'Diffbot',
  'ImagesiftBot',
  'Timpibot',
  'ZoominfoBot',
  'EmailCollector',
  'EmailSiphon',
  'EmailWolf',
  'ExtractorPro',
  'WebCopier',
  'HTTrack',
  'SiteSnagger',
];

// Generic HTTP clients. Allowed on normal pages (people use them for link
// previews and testing) but refused on API routes, where real visitors always
// come from a browser.
export const SCRIPT_CLIENTS = ['python-requests', 'python-urllib', 'aiohttp', 'Go-http-client', 'libwww-perl', 'node-fetch', 'axios/', 'curl/', 'Wget/', 'okhttp', 'Java/'];

const blockedLower = BLOCKED_BOTS.map((b) => b.toLowerCase());
const scriptLower = SCRIPT_CLIENTS.map((b) => b.toLowerCase());

export function isBlockedBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return blockedLower.some((b) => ua.includes(b));
}

export function isScriptClient(userAgent: string | null): boolean {
  if (!userAgent) return true;
  const ua = userAgent.toLowerCase();
  return scriptLower.some((b) => ua.includes(b));
}
