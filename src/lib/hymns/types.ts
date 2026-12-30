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

// Topics to browse by. Labels are in locales/*/common.json under hymns.tags.
export const HYMN_TAGS = [
  'praise', 'thanks', 'cross', 'grace', 'trust', 'consecration', 'prayer',
  'spirit', 'fellowship', 'mission', 'communion', 'christmas', 'easter',
] as const;
export type HymnTag = (typeof HYMN_TAGS)[number];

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
  tags: HymnTag[];
  /** Sundays it was sung, YYYY-MM-DD, from old decks. Newer dates come from the worship programs. */
  sung: string[];
}

export interface Hymn extends HymnDraft {
  id: string;
  updatedAt: string;
}

export type HymnListItem = Hymn & {
  /** Simplified, traditional, English and pinyin forms of the title. */
  search: string;
  /** A to Z by pinyin, or # for anything else. */
  initial: string;
  /** Latest Sunday it was sung, or '' when not known. */
  lastSung: string;
};

export const SECTION_TYPES: SectionType[] = ['verse', 'chorus', 'bridge', 'other'];

/** Position of a section among those of the same type: 2 for the second verse; null when it is the only one of a non-verse type. */
export function sectionNumber(sections: HymnSection[], id: string): number | null {
  const section = sections.find((s) => s.id === id);
  if (!section) return null;
  const same = sections.filter((s) => s.type === section.type);
  if (same.length === 1 && section.type !== 'verse') return null;
  return same.indexOf(section) + 1;
}
