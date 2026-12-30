import 'server-only';
import fs from 'fs/promises';
import path from 'path';
import { Converter } from 'opencc-js/t2cn';
import { getStoragePath } from '@/lib/storage-paths';

// Works out when songs were sung from the weekly worship programs, so the
// "recently sung" list keeps itself up to date after each bulletin import.

const PROGRAM = /^(\d{4}-\d{2}-\d{2})-worship-program.*\.md$/;
const PROGRAMS_READ = 80;
const HYMN_HEADING = /^#+ .*(worship hymns|responsive hymn)/i;

const toSimplified = Converter({ from: 'tw', to: 'cn' });

/** One spelling for titles that programs write in several ways (讚/贊, 祢/你, punctuation). */
export function zhKey(title: string): string {
  return toSimplified(title.replace(/[讚贊]/g, '赞'))
    .replace(/[祢妳]/g, '你')
    .replace(/[祂衪]/g, '他')
    .replace(/著/g, '着')
    .replace(/[^\p{Script=Han}]/gu, '');
}

export function enKey(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Song titles, as zhKey and enKey, to the Sundays whose program lists them. */
export async function readSungDates(): Promise<Map<string, string[]>> {
  const dir = getStoragePath('content/updates');
  const sung = new Map<string, string[]>();
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return sung;
  }
  const programs = names.filter((n) => PROGRAM.test(n)).sort().slice(-PROGRAMS_READ);
  await Promise.all(programs.map(async (name) => {
    const date = name.slice(0, 10);
    const content = await fs.readFile(path.join(dir, name), 'utf8').catch(() => '');
    let inHymns = false;
    for (const line of content.split(/\r?\n/)) {
      if (line.startsWith('#')) {
        inHymns = HYMN_HEADING.test(line);
        continue;
      }
      if (!inHymns || !line.trim()) continue;
      // "1. 圣哉，圣哉，圣哉 — Holy, Holy, Holy"
      const text = line.replace(/^\s*[\d]+[.、]\s*/, '').replace(/\*/g, '');
      const split = text.search(/[A-Za-z]/);
      const keys = split < 0 ? [zhKey(text)] : [zhKey(text.slice(0, split)), enKey(text.slice(split))];
      for (const key of keys) {
        if (key.length < 2) continue;
        const dates = sung.get(key) ?? [];
        if (!dates.includes(date)) sung.set(key, [...dates, date]);
      }
    }
  }));
  return sung;
}
