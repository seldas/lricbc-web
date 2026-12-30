'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { HYMN_TAGS, type HymnListItem, type HymnTag } from '@/lib/hymns/types';

const RECENT = 8;
const MAX_RESULTS = 30;

interface Props {
  hymns: HymnListItem[];
  pickedIds: string[];
  onPick: (hymn: HymnListItem) => void;
}

export function matchHymns(hymns: HymnListItem[], query: string): HymnListItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return hymns.filter((h) => words.every((w) => h.search.includes(w)));
}

/** By pinyin letter, with # last. */
export function byLetter(a: HymnListItem, b: HymnListItem): number {
  if (a.initial !== b.initial) return a.initial === '#' ? 1 : b.initial === '#' ? -1 : a.initial < b.initial ? -1 : 1;
  return (a.titleZh || a.titleEn).localeCompare(b.titleZh || b.titleEn, 'zh-Hans-u-co-pinyin');
}

// With hundreds of songs, only a few are shown until the team searches, picks
// a topic or asks for the full list.
export default function SongPicker({ hymns, pickedIds, onPick }: Props) {
  const { t } = useTranslation('common');
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<HymnTag | null>(null);
  const [browsing, setBrowsing] = useState(false);

  const sorted = useMemo(() => [...hymns].sort(byLetter), [hymns]);
  const tagsInUse = useMemo(() => HYMN_TAGS.filter((x) => hymns.some((h) => h.tags.includes(x))), [hymns]);
  const recent = useMemo(
    () => hymns.filter((h) => h.lastSung).sort((a, b) => (a.lastSung < b.lastSung ? 1 : a.lastSung > b.lastSung ? -1 : byLetter(a, b))).slice(0, RECENT),
    [hymns],
  );

  const name = query.trim();
  const filtering = name !== '' || tag !== null;
  const found = filtering ? matchHymns(sorted, name).filter((h) => !tag || h.tags.includes(tag)) : [];
  // A topic can be read through in full; a vague search is better narrowed.
  const visible = name ? found.slice(0, MAX_RESULTS) : found;
  const letters = browsing ? [...new Set(sorted.map((h) => h.initial))] : [];

  function row(h: HymnListItem) {
    const picked = pickedIds.includes(h.id);
    const title = h.titleZh || h.titleEn;
    return (
      <li key={h.id} className="flex items-center gap-3 px-4 py-1.5">
        <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
          <p className="font-medium text-sky-950">{title}</p>
          {h.titleZh && <p className="text-sm text-slate-600">{h.titleEn}</p>}
        </div>
        {h.lastSung && <p className="hidden shrink-0 text-sm tabular-nums text-slate-600 sm:block">{t('hymns.lastSung', { date: h.lastSung })}</p>}
        <Button
          variant={picked ? 'secondary' : 'outline'}
          size="sm"
          className="min-h-11"
          disabled={picked}
          aria-label={`${picked ? t('hymns.added') : t('hymns.add')} ${title}`}
          onClick={() => onPick(h)}
        >
          {picked ? t('hymns.added') : t('hymns.add')}
        </Button>
      </li>
    );
  }

  const box = 'max-h-[28rem] overflow-y-auto rounded-xl border border-sky-200 bg-white';
  const rows = 'divide-y divide-sky-100';
  const caption = 'text-sm font-medium text-slate-600';

  if (hymns.length === 0) return <p className="text-slate-600">{t('hymns.emptyLibrary')} {t('hymns.askIt')}</p>;

  return (
    <div className="space-y-4">
      <Input
        type="search"
        aria-label={t('hymns.search')}
        placeholder={t('hymns.search')}
        className="h-12 rounded-xl bg-white text-base"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setBrowsing(false); }}
      />

      {tagsInUse.length > 0 && (
        <div role="group" aria-label={t('hymns.topics')} className="flex flex-wrap gap-2">
          {tagsInUse.map((x) => (
            <Button key={x} size="sm" variant={tag === x ? 'default' : 'outline'} aria-pressed={tag === x} className="min-h-10" onClick={() => { setTag(tag === x ? null : x); setBrowsing(false); }}>
              {t(`hymns.tags.${x}`)}
            </Button>
          ))}
        </div>
      )}

      {filtering && (
        <div className="space-y-2">
          <p role="status" className={caption}>
            {found.length > 0 ? t('hymns.found', { count: found.length }) : name ? `${t('hymns.noMatch', { query: name })} ${t('hymns.askIt')}` : ''}
          </p>
          {found.length > 0 && <ul className={`${box} ${rows}`}>{visible.map(row)}</ul>}
          {found.length > visible.length && <p className="text-sm text-slate-600">{t('hymns.more', { count: found.length - visible.length })}</p>}
        </div>
      )}

      {!filtering && !browsing && recent.length > 0 && (
        <div className="space-y-2">
          <h3 className={caption}>{t('hymns.recent')}</h3>
          <ul className={`${box} ${rows}`}>{recent.map(row)}</ul>
        </div>
      )}

      {!filtering && browsing && (
        <div className="space-y-2">
          <h3 className={caption}>{t('hymns.allSongs')}</h3>
          <div className={box}>
            {letters.map((letter) => (
              <section key={letter} aria-label={letter}>
                <h4 className="sticky top-0 bg-sky-50 px-4 py-1 text-sm font-semibold text-sky-900">{letter}</h4>
                <ul className={rows}>{sorted.filter((h) => h.initial === letter).map(row)}</ul>
              </section>
            ))}
          </div>
        </div>
      )}

      {!filtering && (
        <Button variant="ghost" className="min-h-11" aria-expanded={browsing} onClick={() => setBrowsing(!browsing)}>
          {browsing ? t('hymns.closeAll') : t('hymns.browseAll', { count: hymns.length })}
        </Button>
      )}
    </div>
  );
}
