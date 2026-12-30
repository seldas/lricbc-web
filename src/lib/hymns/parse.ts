import { sectionNumber, type HymnSection, type LyricLine, type SectionType } from './types';

// Turns pasted lyrics into sections, and back into editable text.
//
//   [第1節]            a heading starts a section; without headings a blank line does
//   中文一行
//   English line
//   [副歌]
//   ...
//   [副歌]             a heading with nothing under it repeats that section

export type ParseWarning = 'empty' | 'unpaired' | 'missingEn' | 'missingZh';

export interface ParsedLyrics {
  sections: HymnSection[];
  order: string[];
  warnings: ParseWarning[];
}

const HAN = /\p{Script=Han}/u;
const ZH_DIGITS = '零一二三四五六七八九十';

interface Block {
  type: SectionType | null;
  key: string | null;
  lines: string[];
}

function toNumber(raw: string | undefined): string {
  if (!raw) return '';
  const zh = ZH_DIGITS.indexOf(raw);
  return zh >= 0 ? String(zh) : raw;
}

function matchHeading(line: string): { type: SectionType; key: string } | null {
  const bare = line.replace(/^[[【(（]\s*/, '').replace(/\s*[\]】)）]?\s*[:：]?$/, '').trim();
  const num = '([0-9]+|[一二三四五六七八九十])';
  const patterns: [SectionType, RegExp][] = [
    ['verse', new RegExp(`^第?\\s*${num}\\s*[節节]$`)],
    ['verse', /^([0-9]+)(?:\.[0-9]*)?$/],
    ['verse', new RegExp(`^(?:verse|v|主歌)\\s*${num}?$`, 'i')],
    ['chorus', new RegExp(`^(?:副歌|chorus|refrain)\\s*${num}?$`, 'i')],
    ['chorus', /^(?:副|和|c)(?:\.?([0-9]+))?$/i],
    ['bridge', new RegExp(`^(?:橋段|桥段|橋|桥|bridge)\\s*${num}?$`, 'i')],
    ['other', new RegExp(`^(?:段落|section)\\s*${num}?$`, 'i')],
  ];
  for (const [type, re] of patterns) {
    const m = bare.match(re);
    if (m) return { type, key: `${type}${toNumber(m[1]) || '1'}` };
  }
  return null;
}

// "1. 歌詞" and "副歌：歌詞" put the heading and the first line together.
function splitInlineHeading(line: string): [string, string] | null {
  const m = line.match(/^([0-9]{1,2})\s*[.、．]\s*(\D.*)$/) ?? line.match(/^(副歌|chorus|refrain)\s*[:：]\s*(.+)$/i);
  return m ? [m[1], m[2]] : null;
}

function toBlocks(text: string): Block[] {
  const lines = text
    .replace(/\r\n?|\v|\u2028/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[\t\u00a0]+/g, ' ').trim())
    .flatMap((l) => splitInlineHeading(l) ?? [l]);
  const hasHeadings = lines.some((l) => l && matchHeading(l));

  const blocks: Block[] = [];
  let current: Block | null = null;
  for (const line of lines) {
    if (!line) {
      if (!hasHeadings) current = null;
      continue;
    }
    const heading = matchHeading(line);
    if (heading) {
      current = { ...heading, lines: [] };
      blocks.push(current);
      continue;
    }
    if (!current) {
      current = { type: null, key: null, lines: [] };
      blocks.push(current);
    }
    current.lines.push(line);
  }
  return blocks;
}

/** Pairs each Chinese line with its English, whether they alternate or come as two blocks. */
export function pairLines(lines: string[]): { lines: LyricLine[]; exact: boolean } {
  const isZh = lines.map((l) => HAN.test(l));
  const zh = lines.filter((_, i) => isZh[i]);
  const en = lines.filter((_, i) => !isZh[i]);
  if (zh.length === 0) return { lines: en.map((l) => ({ zh: '', en: l })), exact: true };
  if (en.length === 0) return { lines: zh.map((l) => ({ zh: l, en: '' })), exact: true };

  const changes = isZh.filter((v, i) => i > 0 && v !== isZh[i - 1]).length;
  if (changes === 1 && zh.length > 1) {
    // Two blocks. With different line counts, spread the English evenly and ask for a check.
    const out = zh.map((l) => ({ zh: l, en: '' }));
    en.forEach((l, i) => {
      const at = en.length <= zh.length ? i : Math.floor((i * zh.length) / en.length);
      out[at].en = out[at].en ? `${out[at].en} ${l}` : l;
    });
    return { lines: out, exact: en.length === zh.length };
  }

  const leadIsZh = isZh[0];
  const out: LyricLine[] = [];
  lines.forEach((l, i) => {
    if (isZh[i] === leadIsZh) {
      out.push(leadIsZh ? { zh: l, en: '' } : { zh: '', en: l });
      return;
    }
    const last = out[out.length - 1];
    const field = leadIsZh ? 'en' : 'zh';
    last[field] = last[field] ? `${last[field]} ${l}` : l;
  });
  return { lines: out, exact: out.every((l) => l.zh && l.en) };
}

export function parseLyrics(text: string): ParsedLyrics {
  let blocks = toBlocks(text);

  // All the Chinese followed by all the English, section by section.
  const filled = blocks.filter((b) => b.lines.length > 0);
  const half = filled.length / 2;
  if (
    filled.length >= 2 && Number.isInteger(half) && filled.length === blocks.length &&
    filled.slice(0, half).every((b) => b.lines.every((l) => HAN.test(l))) &&
    filled.slice(half).every((b) => b.lines.every((l) => !HAN.test(l)))
  ) {
    blocks = filled.slice(0, half).map((b, i) => ({ ...b, lines: [...b.lines, ...filled[half + i].lines] }));
  }

  const warnings = new Set<ParseWarning>();
  const found: { type: SectionType | null; key: string | null; content: string; lines: LyricLine[] }[] = [];
  const sequence: number[] = [];

  for (const block of blocks) {
    if (block.lines.length === 0) {
      const index = found.findIndex((f) => f.key === block.key);
      if (index >= 0) sequence.push(index);
      continue;
    }
    const paired = pairLines(block.lines);
    const content = JSON.stringify(paired.lines);
    let index = found.findIndex((f) => f.content === content);
    if (index < 0) {
      if (!paired.exact) warnings.add('unpaired');
      index = found.push({ type: block.type, key: block.key, content, lines: paired.lines }) - 1;
    }
    sequence.push(index);
  }

  if (found.length === 0) return { sections: [], order: [], warnings: ['empty'] };

  const all = found.flatMap((f) => f.lines);
  if (all.every((l) => !l.en)) warnings.add('missingEn');
  if (all.every((l) => !l.zh)) warnings.add('missingZh');

  const counts: Record<SectionType, number> = { verse: 0, chorus: 0, bridge: 0, other: 0 };
  const sections = found.map((f, i): HymnSection => {
    // Without a heading, a part that comes back is the chorus.
    const type = f.type ?? (sequence.filter((s) => s === i).length > 1 ? 'chorus' : 'verse');
    counts[type] += 1;
    return { id: `${type[0]}${counts[type]}`, type, lines: f.lines };
  });

  let order = sequence.map((i) => sections[i].id);
  // Hymnals print the chorus once, after verse 1, and expect it after every verse.
  const noRepeats = new Set(order).size === order.length;
  if (noRepeats && counts.chorus === 1 && sections[0].type === 'verse' && sections[1]?.type === 'chorus') {
    const chorus = sections[1].id;
    order = sections
      .filter((s) => s.id !== chorus)
      .flatMap((s) => (s.type === 'verse' ? [s.id, chorus] : [s.id]));
  }
  return { sections, order, warnings: [...warnings] };
}

const HEADINGS: Record<SectionType, (n: number | null) => string> = {
  verse: (n) => `[第${n ?? 1}節]`,
  chorus: (n) => `[副歌${n ?? ''}]`,
  bridge: (n) => `[橋段${n ?? ''}]`,
  other: (n) => `[段落${n ?? ''}]`,
};

/** The editable text form; parseLyrics() reads it back to the same sections and order. */
export function lyricsToText(sections: HymnSection[], order: string[]): string {
  const written = new Set<string>();
  return order
    .map((id) => {
      const section = sections.find((s) => s.id === id);
      if (!section) return '';
      const heading = HEADINGS[section.type](sectionNumber(sections, id));
      if (written.has(id)) return heading;
      written.add(id);
      return [heading, ...section.lines.flatMap((l) => [l.zh, l.en].filter(Boolean))].join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}
