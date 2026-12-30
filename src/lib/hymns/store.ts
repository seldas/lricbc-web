import 'server-only';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { Converter } from 'opencc-js/t2cn';
import { pinyin } from 'pinyin-pro';
import { getStoragePath } from '@/lib/storage-paths';
import { enKey, readSungDates, zhKey } from './sung';
import { HYMN_TAGS, SECTION_TYPES, type Hymn, type HymnDraft, type HymnListItem, type HymnSection } from './types';

// One JSON file per song in hymns/, in the private bucket. The folder is
// outside content/ on purpose: the content sync overwrites the bucket with
// local copies and would undo changes made at /admin/hymns.

const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const toSimplified = Converter({ from: 'tw', to: 'cn' });

function hymnDir(): string {
  return getStoragePath('hymns');
}

function hymnFile(id: string): string | null {
  return ID.test(id) ? path.join(hymnDir(), `${id}.json`) : null;
}

// The same two titles always give the same id, so a song cannot be added twice.
function makeId(titleZh: string, titleEn: string): string {
  const slug = titleEn.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
  const hash = crypto.createHash('sha256').update(`${titleZh}|${titleEn.toLowerCase()}`).digest('hex').slice(0, 8);
  return `${slug || 'song'}-${hash}`;
}

function text(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

// Keeps the full-width space, which marks a pause inside a Chinese line.
const oneLine = (value: unknown, max: number) => text(value, max).replace(/[^\S\u3000]+/g, ' ');

/** Checks untrusted input and keeps only the known fields. Null when it is not a usable song. */
export function cleanDraft(input: unknown): HymnDraft | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const titleZh = oneLine(raw.titleZh, 100);
  const titleEn = oneLine(raw.titleEn, 150);
  if (!titleZh && !titleEn) return null;
  if (!Array.isArray(raw.sections) || raw.sections.length > 40) return null;

  const sections: HymnSection[] = [];
  for (const item of raw.sections as Record<string, unknown>[]) {
    const type = SECTION_TYPES.find((t) => t === item?.type);
    if (!type || typeof item.id !== 'string' || !/^[a-z]\d{1,2}$/.test(item.id) || !Array.isArray(item.lines)) return null;
    if (sections.some((s) => s.id === item.id)) return null;
    const lines = (item.lines as Record<string, unknown>[])
      .slice(0, 60)
      .map((l) => ({ zh: oneLine(l?.zh, 200), en: oneLine(l?.en, 300) }))
      .filter((l) => l.zh || l.en);
    if (lines.length === 0) return null;
    sections.push({ id: item.id, type, lines });
  }
  const order = (Array.isArray(raw.order) ? raw.order : []).filter((id) => sections.some((s) => s.id === id)).slice(0, 80);
  if (sections.length === 0 || order.length === 0) return null;
  const tags = HYMN_TAGS.filter((t) => Array.isArray(raw.tags) && raw.tags.includes(t));
  const dates = (Array.isArray(raw.sung) ? raw.sung : []).filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d));
  const sung = [...new Set<string>(dates)].sort().slice(-200);
  return { titleZh, titleEn, credits: oneLine(raw.credits, 300), copyright: text(raw.copyright, 500), sections, order, tags, sung };
}

function toListItem(hymn: Hymn, programs: Map<string, string[]>): HymnListItem {
  // zhKey first: a dictionary reads 祢 as mi, but in a hymn it is ni.
  const syllables = pinyin(zhKey(hymn.titleZh), { toneType: 'none', type: 'array', nonZh: 'removed' });
  const search = [
    hymn.titleZh,
    toSimplified(hymn.titleZh),
    // Without punctuation, so 聖哉聖哉 finds 聖哉，聖哉，聖哉.
    hymn.titleZh.replace(/[^\p{Script=Han}]/gu, ''),
    zhKey(hymn.titleZh),
    hymn.titleEn,
    syllables.join(''),
    syllables.map((s) => s[0]).join(''),
  ].join('\n').toLowerCase();
  const first = (syllables[0] ?? hymn.titleEn).charAt(0).toUpperCase();
  const sung = [...hymn.sung, ...(programs.get(zhKey(hymn.titleZh)) ?? []), ...(programs.get(enKey(hymn.titleEn)) ?? [])];
  return { ...hymn, search, initial: /[A-Z]/.test(first) ? first : '#', lastSung: sung.sort().at(-1) ?? '' };
}

async function readHymn(file: string): Promise<Hymn | null> {
  try {
    const raw = JSON.parse(await fs.readFile(file, 'utf8'));
    const draft = cleanDraft(raw);
    return draft && { ...draft, id: path.basename(file, '.json'), updatedAt: String(raw.updatedAt ?? '') };
  } catch (error) {
    console.error(`Could not read song file ${path.basename(file)}`, error);
    return null;
  }
}

// Reading hundreds of small files from the bucket is slow, so each server
// instance keeps the list for a minute. Changes made here clear it at once.
const CACHE_MS = 60_000;
let cache: { at: number; list: Promise<HymnListItem[]> } | null = null;

export function listHymns({ fresh = false } = {}): Promise<HymnListItem[]> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_MS) return cache.list;
  const list = readAll();
  cache = { at: Date.now(), list };
  list.catch(() => { cache = null; });
  return list;
}

async function readAll(): Promise<HymnListItem[]> {
  let names: string[];
  try {
    names = await fs.readdir(hymnDir());
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const files = names.filter((n) => n.endsWith('.json') && ID.test(n.slice(0, -5)));
  const [programs, hymns] = await Promise.all([
    readSungDates(),
    Promise.all(files.map((n) => readHymn(path.join(hymnDir(), n)))),
  ]);
  return hymns.filter((h) => h !== null).map((h) => toListItem(h, programs));
}

const serialize = (draft: HymnDraft, updatedAt: string) => `${JSON.stringify({ ...draft, updatedAt }, null, 2)}\n`;

/** Stores a song. One with the same titles is left alone unless `replace` is set. */
export async function createHymn(draft: HymnDraft, replace: boolean): Promise<'added' | 'replaced' | 'skipped'> {
  const id = makeId(draft.titleZh, draft.titleEn);
  const file = path.join(hymnDir(), `${id}.json`);
  const content = serialize(draft, new Date().toISOString());
  await fs.mkdir(hymnDir(), { recursive: true });
  try {
    await fs.writeFile(file, content, { flag: 'wx' });
    cache = null;
    return 'added';
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  if (!replace) return 'skipped';
  await fs.writeFile(file, content);
  cache = null;
  return 'replaced';
}

/** False when there is no such song. The id stays the same even if the title changes. */
export async function updateHymn(id: string, draft: HymnDraft): Promise<boolean> {
  const file = hymnFile(id);
  if (!file) return false;
  try {
    await fs.access(file);
    await fs.writeFile(file, serialize(draft, new Date().toISOString()));
    cache = null;
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

export async function deleteHymn(id: string): Promise<boolean> {
  const file = hymnFile(id);
  if (!file) return false;
  try {
    await fs.unlink(file);
    cache = null;
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}
