import { HYMN_CCLI_LICENSE } from '@/lib/site';
import type { HymnDraft, LyricLine } from './types';

// One description of every slide, drawn twice: by SlidePreview in the browser
// and by pptx.ts in the download. Positions are inches on a 13.333 x 7.5 page,
// sizes are points.

type SlideSong = Pick<HymnDraft, 'titleZh' | 'titleEn' | 'credits' | 'copyright' | 'sections'>;

export const SLIDE_W = 13.333;
export const SLIDE_H = 7.5;
export const SLIDE_FONT = 'Microsoft JhengHei';

const LINES_PER_SLIDE = 4;
const LINE_HEIGHT = 1.2;
const TEXT_W = 12.3;

export interface TextPart {
  text: string;
  size: number;
  color: string;
  bold?: boolean;
  /** Space above, in points. */
  before?: number;
}

export type SlideElement =
  | { kind: 'text'; x: number; y: number; w: number; h: number; parts: TextPart[]; align: 'center' | 'left' | 'right' }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; color: string }
  | { kind: 'image'; x: number; y: number; w: number; h: number; src: string };

export interface Slide {
  background: { color: string; image?: string };
  elements: SlideElement[];
}

export const TEMPLATE_IDS = ['dark', 'blue', 'light'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const TEMPLATES: Record<TemplateId, { background: Slide['background']; zh: string; en: string; footer: string }> = {
  dark: { background: { color: '0B1F26', image: '/hymn-templates/dark.jpg' }, zh: 'FFFF00', en: 'FFFFFF', footer: 'A9BCC2' },
  blue: { background: { color: '1B2F7A', image: '/hymn-templates/blue.jpg' }, zh: 'FFFFFF', en: 'D6E6FF', footer: 'AFC3EA' },
  light: { background: { color: 'FFFFFF' }, zh: '14284B', en: '44546A', footer: '7F8794' },
};

/** Splits a long section evenly: 6 lines become 3 + 3, not 4 + 2. */
export function splitLines(lines: LyricLine[]): LyricLine[][] {
  const pages = Math.max(1, Math.ceil(lines.length / LINES_PER_SLIDE));
  const out: LyricLine[][] = [];
  let start = 0;
  for (let page = 0; page < pages; page++) {
    const size = Math.ceil((lines.length - start) / (pages - page));
    out.push(lines.slice(start, start + size));
    start += size;
  }
  return out;
}

// Widths in em. Chinese characters are square; Latin letters average about half.
function emWidth(text: string): number {
  let width = 0;
  for (const ch of text) width += /[\u2e80-\u9fff\uf900-\uffef]/.test(ch) ? 1 : 0.54;
  return width;
}

function fitWidth(texts: string[], max: number, min: number): number {
  const longest = Math.max(0, ...texts.map(emWidth));
  return longest ? Math.max(min, Math.min(max, Math.floor((TEXT_W * 72) / longest))) : max;
}

function rows(text: string, size: number): number {
  return text ? Math.ceil((emWidth(text) * size) / (TEXT_W * 72)) : 0;
}

function lyricParts(lines: LyricLine[], zhColor: string, enColor: string): TextPart[] {
  let zhSize = fitWidth(lines.map((l) => l.zh), 48, 32);
  let enSize = fitWidth(lines.map((l) => l.en), 28, 20);
  const gap = 10;
  const height = () =>
    lines.reduce((sum, l) => sum + (rows(l.zh, zhSize) * zhSize + rows(l.en, enSize) * enSize) * LINE_HEIGHT + gap, 0);
  while (height() > 6.3 * 72 && zhSize > 20) {
    zhSize -= 2;
    enSize = Math.max(14, enSize - 1);
  }
  return lines.flatMap((l, i) => {
    const before = i > 0 ? gap : 0;
    const parts: TextPart[] = [];
    if (l.zh) parts.push({ text: l.zh, size: zhSize, color: zhColor, bold: true, before });
    if (l.en) parts.push({ text: l.en, size: enSize, color: enColor, before: l.zh ? 0 : before });
    return parts;
  });
}

function titleSlide(hymn: SlideSong): Slide {
  const navy = '1F3864';
  const titles: TextPart[] = [];
  if (hymn.titleZh) titles.push({ text: hymn.titleZh, size: fitWidth([hymn.titleZh], 54, 32), color: navy, bold: true });
  if (hymn.titleEn) titles.push({ text: hymn.titleEn, size: emWidth(hymn.titleEn) > 20 ? 32 : 40, color: navy, bold: true });

  const name = hymn.titleEn || hymn.titleZh;
  const notice = [
    hymn.credits ? `"${name}", ${hymn.credits}` : `"${name}"`,
    ...`${hymn.copyright}\nCCLI License #${HYMN_CCLI_LICENSE}`.split('\n').map((l) => l.trim()).filter(Boolean),
  ];
  return {
    background: { color: 'FFFFFF' },
    elements: [
      { kind: 'image', x: 0.45, y: 0.35, w: 4.2, h: 1.1025, src: '/logo/LRICBC_Logo_v3.2_NameBottom.png' },
      { kind: 'rect', x: 1.4, y: 2.15, w: 10.533, h: 2.9, color: 'C8BA9C' },
      { kind: 'text', x: 1.6, y: 2.15, w: 10.133, h: 2.9, align: 'center', parts: titles },
      {
        kind: 'text', x: 0.5, y: 5.5, w: 12.333, h: 1.6, align: 'center',
        parts: notice.map((text) => ({ text, size: 16, color: navy, bold: true })),
      },
    ],
  };
}

export function buildHymnSlides(hymn: SlideSong, order: string[], templateId: TemplateId): Slide[] {
  const template = TEMPLATES[templateId];
  const pages = order.flatMap((id) => {
    const section = hymn.sections.find((s) => s.id === id);
    return section ? splitLines(section.lines) : [];
  });
  const name = [hymn.titleZh, hymn.titleEn].filter(Boolean).join(' ');
  return [
    titleSlide(hymn),
    ...pages.map((lines, i): Slide => ({
      background: template.background,
      elements: [
        { kind: 'text', x: 0.5, y: 0.3, w: 12.333, h: 6.5, align: 'center', parts: lyricParts(lines, template.zh, template.en) },
        {
          kind: 'text', x: 0.5, y: 6.95, w: 12.333, h: 0.4, align: 'right',
          parts: [{ text: `${name}  ${i + 1}/${pages.length}`, size: 12, color: template.footer }],
        },
      ],
    })),
  ];
}
