'use client';

import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { lyricsToText, parseLyrics } from '@/lib/hymns/parse';
import { readLyricsFile, slidesToLyrics } from '@/lib/hymns/read-file';
import { buildHymnSlides } from '@/lib/hymns/slides';
import { HYMN_TAGS, type Hymn, type HymnDraft, type HymnTag } from '@/lib/hymns/types';
import SlidePreview from '@/app/hymns/SlidePreview';
import { sendJson } from '@/app/hymns/api';

interface Props {
  /** The stored song to change, or null for a new one. */
  hymn: Hymn | null;
  adminKey: string;
  /** After saving or deleting. */
  onDone: () => void;
  onCancel: () => void;
}

export default function SongEditor({ hymn, adminKey, onDone, onCancel }: Props) {
  const { t } = useTranslation('common');
  const [titleZh, setTitleZh] = useState(hymn?.titleZh ?? '');
  const [titleEn, setTitleEn] = useState(hymn?.titleEn ?? '');
  const [credits, setCredits] = useState(hymn?.credits ?? '');
  const [copyright, setCopyright] = useState(hymn?.copyright ?? '');
  const [tags, setTags] = useState<HymnTag[]>(hymn?.tags ?? []);
  const [lyrics, setLyrics] = useState(hymn ? lyricsToText(hymn.sections, hymn.order) : '');
  const [deck, setDeck] = useState<{ number: number; text: string }[] | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [busy, setBusy] = useState<'reading' | 'saving' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseLyrics(lyrics), [lyrics]);
  const draft: HymnDraft = {
    titleZh: titleZh.trim(), titleEn: titleEn.trim(), credits: credits.trim(), copyright: copyright.trim(),
    sections: parsed.sections, order: parsed.order, tags, sung: hymn?.sung ?? [],
  };
  const slides = parsed.sections.length > 0 ? buildHymnSlides(draft, parsed.order, 'dark') : [];

  async function handleFile(file: File) {
    setBusy('reading');
    setError(null);
    setNotice(null);
    setDeck(null);
    try {
      const result = await readLyricsFile(file);
      if (result.kind === 'text') setLyrics(result.text);
      else {
        setDeck(result.slides);
        setPicked([]);
      }
    } catch {
      setError(t('hymns.badFile'));
    } finally {
      setBusy(null);
    }
  }

  function applySlides() {
    if (!deck) return;
    const { sections, order } = parseLyrics(slidesToLyrics(deck.filter((s) => picked.includes(s.number)).map((s) => s.text)));
    setLyrics(lyricsToText(sections, order));
    setDeck(null);
  }

  async function convert() {
    const { Converter } = await import('opencc-js/cn2t');
    const toTraditional = Converter({ from: 'cn', to: 'tw' });
    setTitleZh(toTraditional(titleZh));
    setLyrics(toTraditional(lyrics));
    setNotice(t('hymns.checkConversion'));
  }

  function explain(status: string): string {
    if (status === 'wrong_key') return t('hymns.wrongAdminKey');
    if (status === 'rate_limited') return t('hymns.rateLimited');
    return t('hymns.failed');
  }

  async function save() {
    setError(null);
    if (!draft.titleZh && !draft.titleEn) return setError(t('hymns.needTitle'));
    if (draft.sections.length === 0) return setError(t('hymns.needLyrics'));
    setBusy('saving');
    const result = hymn
      ? await sendJson('PUT', `/api/admin/hymns/${hymn.id}`, { adminKey, hymn: draft })
      : await sendJson<{ added: number }>('POST', '/api/admin/hymns', { adminKey, hymns: [draft] });
    setBusy(null);
    if (result.status !== 'ok') return setError(explain(result.status));
    if ('added' in result && result.added === 0) return setError(t('hymns.duplicate'));
    onDone();
  }

  async function remove() {
    if (!hymn || !window.confirm(t('hymns.confirmDelete'))) return;
    setError(null);
    setBusy('saving');
    const result = await sendJson('DELETE', `/api/admin/hymns/${hymn.id}`, { adminKey });
    setBusy(null);
    if (result.status !== 'ok') return setError(explain(result.status));
    onDone();
  }

  const field = 'rounded-xl bg-white';
  const warnings = [
    parsed.warnings.includes('unpaired') && t('hymns.warnUnpaired'),
    parsed.warnings.includes('missingEn') && t('hymns.warnMissingEn'),
    parsed.warnings.includes('missingZh') && t('hymns.warnMissingZh'),
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-sky-950">{hymn ? t('hymns.editSong') : t('hymns.newSong')}</h2>
      <div className="grid gap-8 lg:grid-cols-2">
        <form className="min-w-0 space-y-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="hymn-title-zh">{t('hymns.titleZh')}</Label>
              <Input id="hymn-title-zh" className={field} value={titleZh} maxLength={100} onChange={(e) => setTitleZh(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hymn-title-en">{t('hymns.titleEn')}</Label>
              <Input id="hymn-title-en" className={field} value={titleEn} maxLength={150} onChange={(e) => setTitleEn(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="hymn-credits">{t('hymns.credits')}</Label>
            <Input id="hymn-credits" className={field} value={credits} maxLength={300} placeholder={t('hymns.creditsHint')} onChange={(e) => setCredits(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hymn-copyright">{t('hymns.copyright')}</Label>
            <Textarea id="hymn-copyright" className={field} rows={2} value={copyright} maxLength={500} aria-describedby="hymn-copyright-hint" onChange={(e) => setCopyright(e.target.value)} />
            <p id="hymn-copyright-hint" className="text-sm text-slate-600">{t('hymns.copyrightHint')}</p>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">{t('hymns.topics')}</legend>
            <div className="flex flex-wrap gap-2">
              {HYMN_TAGS.map((tag) => (
                <Button
                  key={tag}
                  type="button"
                  size="sm"
                  variant={tags.includes(tag) ? 'default' : 'outline'}
                  aria-pressed={tags.includes(tag)}
                  className="min-h-10"
                  onClick={() => setTags((list) => (list.includes(tag) ? list.filter((x) => x !== tag) : [...list, tag]))}
                >
                  {t(`hymns.tags.${tag}`)}
                </Button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <input
              ref={fileInput}
              type="file"
              accept=".pptx,.docx,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void handleFile(file);
              }}
            />
            <Button type="button" variant="outline" disabled={busy !== null} className="h-auto min-h-11 whitespace-normal py-2" onClick={() => fileInput.current?.click()}>
              <Upload aria-hidden /> {busy === 'reading' ? t('hymns.reading') : t('hymns.upload')}
            </Button>
            <p className="text-sm text-slate-600">{t('hymns.uploadHint')}</p>
          </div>

          {deck && (
            <fieldset className="space-y-3 rounded-xl border border-sky-200 bg-white p-4">
              <legend className="px-1 font-semibold text-sky-950">{t('hymns.pickSlides')}</legend>
              <p className="text-sm text-slate-600">{t('hymns.pickSlidesHint')}</p>
              <div className="max-h-80 space-y-1 overflow-y-auto">
                {deck.map((s) => (
                  <label key={s.number} className={`flex gap-3 rounded-lg p-2 text-sm ${s.text ? 'cursor-pointer hover:bg-sky-50' : 'text-slate-500'}`}>
                    <input
                      type="checkbox"
                      className="mt-1 size-4 shrink-0"
                      disabled={!s.text}
                      checked={picked.includes(s.number)}
                      onChange={(e) => setPicked((p) => (e.target.checked ? [...p, s.number] : p.filter((n) => n !== s.number)))}
                    />
                    <span className="w-6 shrink-0 tabular-nums">{s.number}</span>
                    <span className="line-clamp-2 min-w-0 break-words">{s.text.replace(/\n/g, ' / ') || t('hymns.pictureSlide')}</span>
                  </label>
                ))}
              </div>
              <Button type="button" className="min-h-11" disabled={picked.length === 0} onClick={applySlides}>{t('hymns.useSlides', { count: picked.length })}</Button>
            </fieldset>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="hymn-lyrics">{t('hymns.lyrics')}</Label>
              <Button type="button" size="sm" variant="outline" disabled={!lyrics.trim() && !titleZh.trim()} onClick={() => void convert()}>{t('hymns.toTraditional')}</Button>
            </div>
            <p id="hymn-lyrics-hint" className="text-sm text-slate-600">{t('hymns.lyricsHint')}</p>
            <Textarea id="hymn-lyrics" className={`${field} min-h-96 leading-relaxed`} value={lyrics} aria-describedby="hymn-lyrics-hint" onChange={(e) => { setLyrics(e.target.value); setNotice(null); }} />
            <div role="status" className="space-y-1 text-sm text-amber-800">
              {notice && <p>{notice}</p>}
              {warnings.map((w) => <p key={String(w)}>{w}</p>)}
            </div>
          </div>

          {error && <p role="alert" className="text-red-700">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" className="min-h-11" disabled={busy !== null}>
              {busy === 'saving' ? t('hymns.saving') : hymn ? t('hymns.saveChanges') : t('hymns.save')}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" onClick={onCancel}>{t('hymns.cancel')}</Button>
            {hymn && (
              <Button type="button" variant="ghost" className="min-h-11 text-red-700" disabled={busy !== null} onClick={() => void remove()}>{t('hymns.delete')}</Button>
            )}
          </div>
        </form>

        <section className="min-w-0 space-y-3" aria-label={t('hymns.preview')}>
          <h3 className="font-semibold text-sky-950">{t('hymns.preview')}</h3>
          {slides.length === 0 && <p className="text-slate-600">{t('hymns.previewEmpty')}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {slides.map((s, i) => <SlidePreview key={i} slide={s} label={`${i + 1} / ${slides.length}`} />)}
          </div>
        </section>
      </div>
    </div>
  );
}
