/**
 * Collects website numbers for the team dashboard into .site-stats/site-stats.json.
 *
 * Read-only: Cloud Run request logs (kept 30 days) and the content bucket.
 * Output holds totals only: no IP addresses, user agents, contact messages or
 * album links. Daily visits are merged with the previous output, so history
 * grows past the 30 days that Google keeps.
 *
 * Auth: your own gcloud sign-in. Run: npm run site-stats
 * Exits 1 on any failure and leaves the previous output in place.
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

const PROJECT = 'lricbc-web';
const SERVICE = 'lricbc-web';
const BUCKET = 'lricbc-web-storage';
const TZ = 'America/Chicago';
const DAYS = 28; // whole days, four full weeks
const OUT = path.join(process.cwd(), '.site-stats', 'site-stats.json');
const DAY_MS = 86_400_000;

function accessToken(): string {
  const candidates = ['gcloud'];
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    candidates.push(`"${path.join(process.env.LOCALAPPDATA, 'Google/Cloud SDK/google-cloud-sdk/bin/gcloud.cmd')}"`);
  }
  for (const gcloud of candidates) {
    try {
      const token = execSync(`${gcloud} auth print-access-token`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
      if (token) return token;
    } catch {
      // try the next location
    }
  }
  throw new Error('Could not get a Google sign-in. Install gcloud and run: gcloud auth login');
}

const token = accessToken();

async function request(url: string, body?: unknown): Promise<Response> {
  let last = '';
  for (let attempt = 0; attempt < 7; attempt++) {
    try {
      const res = await fetch(url, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok) return res;
      last = `HTTP ${res.status}`;
      if (res.status !== 429 && res.status < 500) break;
      await new Promise((r) => setTimeout(r, res.status === 429 ? 10_000 : 1000));
    } catch (error) {
      last = String(error);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw new Error(`Google request failed (${last}): ${url.split('?')[0]}`);
}

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    }),
  );
  return results;
}

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const churchDay = (time: Date | string) => dayFormat.format(new Date(time));
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

// ---------- visits ----------

interface Hit { day: string; hour: string; who: string; agent: string; host: string; path: string; rsc: boolean; method: string; status: number; referer: string }

const NOT_A_PERSON =
  /bot|crawl|spider|slurp|https?:|python|curl|wget|okhttp|java\/|scrap|headless|preview|facebookexternal|compatible;|monitor|axios|node|Mozlila|lighthouse|Electron|Claude/i;

function looksAutomated(agent: string): boolean {
  const chrome = Number(agent.match(/Chrome\/(\d+)/)?.[1] ?? 999);
  return agent.length < 30 || chrome < 100 || NOT_A_PERSON.test(agent);
}

const isPage = (p: string) => !/\.\w{2,5}$|^\/api\/|^\/admin/.test(p);

async function readHits(first: string): Promise<Hit[]> {
  const start = Date.parse(`${first}T00:00:00Z`);
  const slices: number[] = [];
  for (let t = start; t < Date.now(); t += DAY_MS) slices.push(t);
  const parts = await pool(slices, 6, async (from) => {
    const hits: Hit[] = [];
    let pageToken: string | undefined;
    do {
      const res = await request('https://logging.googleapis.com/v2/entries:list', {
        resourceNames: [`projects/${PROJECT}`],
        filter: [
          'resource.type="cloud_run_revision"',
          `resource.labels.service_name="${SERVICE}"`,
          `logName="projects/${PROJECT}/logs/run.googleapis.com%2Frequests"`,
          `timestamp>="${new Date(from).toISOString()}"`,
          `timestamp<"${new Date(from + DAY_MS).toISOString()}"`,
          'NOT httpRequest.requestUrl:"/_next/"',
        ].join(' AND '),
        pageSize: 1000,
        pageToken,
      });
      const data = await res.json();
      for (const entry of data.entries ?? []) {
        const r = entry.httpRequest ?? {};
        let url: URL;
        try { url = new URL(r.requestUrl); } catch { continue; }
        hits.push({
          day: churchDay(entry.timestamp),
          hour: entry.timestamp.slice(0, 13),
          who: `${r.remoteIp}|${r.userAgent}`, // stays in memory, never written out
          agent: r.userAgent ?? '',
          host: url.hostname,
          path: url.pathname,
          rsc: url.searchParams.has('_rsc'),
          method: r.requestMethod,
          status: r.status,
          referer: r.referer ?? '',
        });
      }
      pageToken = data.nextPageToken;
    } while (pageToken);
    return hits;
  });
  return parts.flat();
}

const SOURCES: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$|googlequicksearchbox/, 'Google 搜尋'],
  [/(^|\.)bing\.com$/, 'Bing 搜尋'],
  [/duckduckgo/, 'DuckDuckGo 搜尋'],
  [/(^|\.)baidu\.com$/, '百度搜尋'],
  [/facebook|(^|\.)fb\./, 'Facebook'],
  [/android\.gm|mail\./, '電子郵件'],
  [/weixin|wechat/, '微信'],
  [/youtube/, 'YouTube'],
];

function sourceOf(referers: string[]): string {
  for (const referer of referers) {
    let host = '';
    try { host = new URL(referer).hostname; } catch { continue; }
    if (!host || /lricbc|run\.app$/.test(host)) continue;
    return SOURCES.find(([re]) => re.test(host))?.[1] ?? '其他網站';
  }
  return '直接打開或未知';
}

function deviceOf(agent: string): string {
  if (/iPhone|Android.*Mobile/.test(agent)) return '手機';
  if (/iPad|Android/.test(agent)) return '平板';
  return '電腦';
}

const SECTIONS: Record<string, string> = {
  '/': '首頁', '/about': '關於我們', '/contact': '聯絡我們', '/giving': '奉獻', '/updates': '每週更新（列表）',
  '/gallery': '相簿（列表）', '/online-worship': '線上崇拜', '/devotion': '靈修', '/checkin': '主日簽到',
  '/special-event': '特別活動', '/announcements': '公告', '/faith': '信仰告白',
};

function pageName(p: string, albums: Map<string, string>): string {
  const clean = p.length > 1 ? p.replace(/\/$/, '') : p;
  if (SECTIONS[clean]) return SECTIONS[clean];
  const [, section, slug = ''] = clean.split('/');
  const date = slug.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? '';
  if (section === 'updates') return `${/pastor-message/.test(slug) ? '牧者的話' : /worship-program/.test(slug) ? '崇拜程序' : '每週更新'} ${date}`.trim();
  if (section === 'gallery') return `相簿：${albums.get(decodeURIComponent(slug)) ?? '其他'}`;
  if (section === 'announcements' || section === 'special-event') return `活動 ${date}`.trim();
  return '其他頁面';
}

const count = <T,>(items: T[], key: (item: T) => string) => {
  const totals = new Map<string, number>();
  for (const item of items) totals.set(key(item), (totals.get(key(item)) ?? 0) + 1);
  return [...totals].sort((a, b) => b[1] - a[1]);
};

// ---------- content ----------

interface BucketFile { name: string; size: string }

async function listBucket(prefix: string): Promise<BucketFile[]> {
  const files: BucketFile[] = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({ prefix, maxResults: '1000', fields: 'nextPageToken,items(name,size)', pageToken });
    const data = await (await request(`https://storage.googleapis.com/storage/v1/b/${BUCKET}/o?${query}`)).json();
    files.push(...(data.items ?? []));
    pageToken = data.nextPageToken ?? '';
  } while (pageToken);
  return files;
}

const readObject = async (name: string) =>
  (await request(`https://storage.googleapis.com/storage/v1/b/${BUCKET}/o/${encodeURIComponent(name)}?alt=media`)).text();

async function main() {
  const today = churchDay(new Date());
  const last = addDays(today, -1);
  const first = addDays(today, -DAYS);

  const [allHits, content, galleryText] = await Promise.all([
    readHits(first),
    listBucket('content/'),
    readObject('public/gallery/metadata.json'),
  ]);

  // Visits: a browser on one day that opened a page AND ran the site's own code
  // (its links preload with ?_rsc=). Crawlers posing as Chrome do only one of the two.
  const hits = allHits.filter((h) => h.day >= first && h.day <= last);
  if (!hits.some((h) => h.day === first)) console.warn(`Warning: no log entries for ${first}; the first days may be incomplete.`);
  const groups = new Map<string, Hit[]>();
  for (const h of hits) {
    const key = `${h.day}|${h.who}`;
    const group = groups.get(key);
    if (group) group.push(h); else groups.set(key, [h]);
  }
  const candidates = [...groups.values()].flatMap((group) => {
    if (looksAutomated(group[0].agent) || !group.some((h) => h.rsc)) return [];
    const pages = group.filter((h) => h.host.endsWith('lricbc.org') && h.method === 'GET' && !h.rsc && [200, 304].includes(h.status) && isPage(h.path));
    return pages.length ? [{ day: group[0].day, who: group[0].who, agent: group[0].agent, hour: pages[0].hour, pages, size: group.length }] : [];
  });

  // Crawlers that rotate addresses: the same browser signature opening a single
  // page from many addresses within one hour. Drop all its single-page visits.
  // iPhones are exempt because every up-to-date iPhone has the same signature.
  const bursts = new Map<string, Set<string>>();
  for (const v of candidates) {
    if (v.pages.length > 1 || /iPhone/.test(v.agent)) continue;
    const key = `${v.hour}|${v.agent}`;
    bursts.set(key, (bursts.get(key) ?? new Set()).add(v.who));
  }
  const rotating = new Set([...bursts].filter(([, who]) => who.size >= 6).map(([key]) => key.slice(14)));
  const visits = candidates.filter((v) => v.pages.length > 1 || !rotating.has(v.agent));

  const albumList: { id: string; title_zh?: string; date?: string }[] = JSON.parse(galleryText);
  const albums = new Map(albumList.map((a) => [a.id, a.title_zh || a.id]));

  const fresh = Array.from({ length: DAYS }, (_, i) => addDays(first, i)).map((day) => {
    const those = visits.filter((v) => v.day === day);
    return { day, visits: those.length, views: those.reduce((n, v) => n + v.pages.length, 0) };
  });
  let earlier: typeof fresh = [];
  if (fs.existsSync(OUT)) {
    earlier = (JSON.parse(fs.readFileSync(OUT, 'utf8')).daily ?? []).filter((d: { day: string }) => d.day < first);
  }

  const pages = count(visits.flatMap((v) => [...new Set(v.pages.map((p) => pageName(p.path, albums)))]), (name) => name);
  const sources = count(visits, (v) => sourceOf(v.pages.map((p) => p.referer)));
  const devices = count(visits, (v) => deviceOf(v.agent));

  const markdown = content.filter((f) => f.name.endsWith('.md')).map((f) => f.name);
  const inFolder = (folder: string) => markdown.filter((n) => n.startsWith(`content/${folder}/`));
  // A bulletin can be stored twice, for example when its email was sent again.
  // Count one article per date and kind.
  const updateFiles = inFolder('updates').map((name) => {
    const file = path.posix.basename(name);
    return { name, date: file.slice(0, 10), kind: file.includes('pastor-message') ? 'pastor' : file.includes('worship-program') ? 'worship' : 'other' };
  });
  const updates = [...new Map(updateFiles.map((u) => [u.kind === 'other' ? u.name : `${u.date}|${u.kind}`, u])).values()];
  const years = [...new Set(updates.map((u) => u.date.slice(0, 4)))].sort();
  const posts = years.map((year) => {
    const n = (kind: string) => updates.filter((u) => u.date.startsWith(year) && u.kind === kind).length;
    return { year, pastor: n('pastor'), worship: n('worship'), other: n('other'), total: updates.filter((u) => u.date.startsWith(year)).length };
  });
  const newest = [...updates].sort((a, b) => b.date.localeCompare(a.date) || a.kind.localeCompare(b.kind)).slice(0, 8);
  const latest = await pool(newest, 4, async (u) => {
    const { data } = matter(await readObject(u.name));
    return { date: u.date, kind: u.kind === 'pastor' ? '牧者的話' : u.kind === 'worship' ? '崇拜程序' : '其他', title: String(data.title_zh || data.title_en || '') };
  });

  const people = visits.reduce((n, v) => n + v.size, 0);
  const result = {
    generatedAt: new Date().toISOString(),
    daily: [...earlier, ...fresh],
    summary: [{
      first, last,
      browsers: new Set(visits.map((v) => v.who)).size,
      requests: hits.length,
      automated: hits.length - people,
      updates: updates.length,
      duplicateUpdates: updateFiles.length - updates.length,
      events: inFolder('special-events').filter((n) => /\/\d{4}-/.test(n)).length + inFolder('outreach').length,
      testimonies: inFolder('testimonies').length,
      albums: albumList.length,
    }],
    pages: pages.slice(0, 10).map(([page, n]) => ({ page, visits: n })),
    sources: sources.map(([source, n]) => ({ source, visits: n })),
    devices: devices.map(([device, n]) => ({ device, visits: n })),
    posts,
    latest,
    meta: [
      { label: '訪問數據', value: `Cloud Run 請求記錄，${first} 至 ${last}（${TZ}）` },
      { label: '內容數據', value: `Cloud Storage 上的正式內容，共 ${content.length} 個檔案` },
      { label: 'site-stats.ts', value: fs.readFileSync(path.join(process.cwd(), 'scripts', 'site-stats.ts'), 'utf8'), type: 'code', lang: 'typescript' },
    ],
  };

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
  console.log(`Wrote ${path.relative(process.cwd(), OUT)}: ${visits.length} visits ${first} to ${last}, ${updates.length} updates, ${result.daily.length} days of history.`);
}

main().catch((error) => {
  console.error('Error:', error instanceof Error ? error.message : error);
  process.exit(1);
});
