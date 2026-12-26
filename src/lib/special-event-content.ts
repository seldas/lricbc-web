import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { remark } from 'remark';
import html from 'remark-html';
import { getStoragePath } from './storage-paths';
import { HomepageEvent, HomepageSlide, SpecialEvent } from '@/types/special-event';
import { churchClock } from '@/lib/checkin/categories';
import { CHURCH } from '@/lib/site';

function getDirectory() {
  return getStoragePath('content/special-events');
}

// YAML turns an unquoted 2026-12-31 into a Date, so accept both forms.
function toDateString(value: unknown): string {
  const text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
}

function parseSlides(value: unknown): HomepageSlide[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const slides = value
    .filter((s) => s && typeof s === 'object' && s.image)
    .map((s) => ({
      image: String(s.image),
      clip: s.clip ? String(s.clip) : undefined,
      text_en: String(s.text_en ?? ''),
      text_zh: String(s.text_zh ?? ''),
    }));
  return slides.length > 0 ? slides : undefined;
}

function parseHomepage(data: Record<string, unknown>, slug: string): HomepageEvent | undefined {
  const raw = data.homepage;
  if (!raw || typeof raw !== 'object') return undefined;
  const h = raw as Record<string, unknown>;
  const start = toDateString(h.start);
  const end = toDateString(h.end);
  // Without a valid end date the layout would never switch back.
  if (!start || !end) return undefined;

  const text = (value: unknown, fallback: unknown = '') => String(value ?? fallback ?? '');
  const a = CHURCH.address;
  return {
    slug,
    start,
    end,
    poster: h.poster ? String(h.poster) : undefined,
    title_en: text(h.title_en, data.title_en),
    title_zh: text(h.title_zh, data.title_zh),
    subtitle_en: text(h.subtitle_en),
    subtitle_zh: text(h.subtitle_zh),
    when_en: text(h.when_en, data.dateRange),
    when_zh: text(h.when_zh, data.dateRange),
    place: text(h.place, `${a.street}, ${a.city}, ${a.region} ${a.postalCode}`),
    background: text(h.background, '#0c4a6e'),
    text: text(h.text, '#ffffff'),
    accent: text(h.accent, '#fbbf24'),
    slides: parseSlides(h.slides),
    watch_url: h.watch_url ? String(h.watch_url) : undefined,
    watch_length: h.watch_length ? String(h.watch_length) : undefined,
  };
}

async function loadSpecialEvent(fileName: string): Promise<SpecialEvent> {
  const dir = getDirectory();
  const fullPath = path.join(dir, fileName);
  const id = fileName.replace(/\.md$/, '');
  const fileContents = fs.readFileSync(fullPath, 'utf8');
  const { data, content } = matter(fileContents);
  const contentHtml = await toHtml(content);

  const slug = data.slug ?? id;
  const homepage = parseHomepage(data, slug);
  const hasEnded = homepage ? churchClock().date > homepage.end : false;

  return {
    id,
    slug,
    title_en: data.title_en ?? '',
    title_zh: data.title_zh ?? '',
    subtitle_en: data.subtitle_en,
    subtitle_zh: data.subtitle_zh,
    theme_en: data.theme_en,
    theme_zh: data.theme_zh,
    dateRange: data.dateRange ?? '',
    highlight: data.highlight ?? '',
    detail: data.detail ?? '',
    published_at: data.published_at ?? '',
    is_active: (data.is_active ?? false) && !hasEnded,
    renewalTitle: data.renewalTitle,
    renewalTheme: data.renewalTheme,
    renewalIntro: data.renewalIntro,
    usPrayer: data.usPrayer,
    usTiming: data.usTiming,
    cnPrayer: data.cnPrayer,
    cnTiming: data.cnTiming,
    schedule: data.schedule,
    zoomNote: data.zoomNote,
    zoomDetail: data.zoomDetail,
    renewalFooter: data.renewalFooter,
    attachments: data.attachments,
    contentHtml,
    homepage,
  } as SpecialEvent;
}


async function toHtml(markdown: string) {
  const processed = await remark().use(html).process(markdown);
  return processed.toString();
}

export async function getSpecialEventsData(): Promise<SpecialEvent[]> {
  const dir = getDirectory();
  if (!fs.existsSync(dir)) {
    return [];
  }

  const fileNames = fs.readdirSync(dir).filter((name) => name.endsWith('.md'));
  const events = await Promise.all(fileNames.map(loadSpecialEvent));

  // Sort by published_at descending
  return events.sort((a, b) => {
    const dateA = new Date(a.published_at || 0).getTime();
    const dateB = new Date(b.published_at || 0).getTime();
    return dateB - dateA;
  });
}

// The event whose homepage dates include today (church time), if any. When two
// overlap, the one that ends first wins. A bad content file must never take the
// homepage down, so errors fall back to the regular hero.
export async function getHomepageEvent(now: Date = new Date()): Promise<HomepageEvent | null> {
  try {
    const today = churchClock(now).date;
    const current = (await getSpecialEventsData())
      .flatMap((event) => (event.homepage ? [event.homepage] : []))
      .filter((h) => h.start <= today && today <= h.end)
      .sort((a, b) => a.end.localeCompare(b.end));
    return current[0] ?? null;
  } catch (error) {
    console.error('Could not load the homepage event:', error);
    return null;
  }
}

export async function getSpecialEventBySlug(slug: string): Promise<SpecialEvent | null> {
  const dir = getDirectory();
  if (!fs.existsSync(dir)) {
    return null;
  }

  const fileNames = fs.readdirSync(dir).filter((name) => name.endsWith('.md'));
  for (const fileName of fileNames) {
    const event = await loadSpecialEvent(fileName);
    if (event.slug === slug) {
      return event;
    }
  }

  return null;
}
