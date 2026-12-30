// Shared by the browser and the server. Lyrics themselves are never in Git:
// they are JSON files in the private bucket (see store.ts).

export type SectionType = 'verse' | 'chorus' | 'bridge' | 'other';

export interface LyricLine {
  zh: string;
  en: string;
}

export interface HymnSection {
  id: string;
  type: SectionType;
  lines: LyricLine[];
}

export interface HymnDraft {
  titleZh: string;
  titleEn: string;
  /** For example "Words and music by Fanny Jane Crosby". */
  credits: string;
  /** For example "© 2008 Stream of Praise Music Ministries". The CCLI licence number is added on the slide. */
  copyright: string;
  sections: HymnSection[];
  /** Section ids in singing order. A chorus is stored once and repeated here. */
  order: string[];
}

export interface Hymn extends HymnDraft {
  id: string;
  updatedAt: string;
}

/** What the page receives: `search` holds simplified, traditional, English and pinyin forms of the title. */
export type HymnListItem = Hymn & { search: string };

export const SECTION_TYPES: SectionType[] = ['verse', 'chorus', 'bridge', 'other'];

/** Position of a section among those of the same type: 2 for the second verse; null when it is the only one of a non-verse type. */
export function sectionNumber(sections: HymnSection[], id: string): number | null {
  const section = sections.find((s) => s.id === id);
  if (!section) return null;
  const same = sections.filter((s) => s.type === section.type);
  if (same.length === 1 && section.type !== 'verse') return null;
  return same.indexOf(section) + 1;
}
