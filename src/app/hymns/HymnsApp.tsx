'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Download, FileUp, Plus, X } from 'lucide-react';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { downloadPptx } from '@/lib/hymns/pptx';
import { buildHymnSlides, TEMPLATE_IDS, type TemplateId } from '@/lib/hymns/slides';
import { sectionNumber, type HymnListItem, type HymnSection } from '@/lib/hymns/types';
import { sendJson } from './api';
import SlidePreview from './SlidePreview';
import SongEditor from './SongEditor';

interface Pick {
  id: string;
  order: string[];
}

type Editing = { hymn: HymnListItem | null; title: string } | null;

const title = (h: HymnListItem) => [h.titleZh, h.titleEn].filter(Boolean).join(' ');

export default function HymnsApp({ signedIn, sunday }: { signedIn: boolean; sunday: string }) {
  const { t } = useTranslation('common');
  const [open, setOpen] = useState(signedIn);

  return (
    <main className="flex min-h-screen flex-col">
      <Navbar />
      <div className="container mx-auto max-w-6xl flex-grow space-y-8 px-4 py-10">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold text-sky-950 md:text-4xl">{t('hymns.pageTitle')}</h1>
          <p className="text-lg text-slate-600">{t('hymns.pageIntro')}</p>
        </header>
        {open ? <Workspace initialSunday={sunday} /> : <SignIn onOpen={() => setOpen(true)} />}
      </div>
      <Footer />
    </main>
  );
}

function SignIn({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation('common');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const { status } = await sendJson('POST', '/api/hymns/login', { key });
    setBusy(false);
    if (status === 'ok') return onOpen();
    if (status === 'wrong_key') return setError(t('hymns.wrongKey'));
    if (status === 'rate_limited') return setError(t('hymns.rateLimited'));
    if (status === 'unavailable') return setError(t('hymns.unavailable'));
    setError(t('hymns.failed'));
  }

  return (
    <form className="max-w-sm space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <Label htmlFor="hymns-key">{t('hymns.keyLabel')}</Label>
      <Input id="hymns-key" type="password" required autoComplete="current-password" className="h-12 rounded-xl bg-white" value={key} onChange={(e) => setKey(e.target.value)} />
      <p className="text-sm text-slate-600">{t('hymns.keyHelp')}</p>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <Button type="submit" size="lg" className="min-h-11" disabled={busy}>{t('hymns.signIn')}</Button>
    </form>
  );
}

function Workspace({ initialSunday }: { initialSunday: string }) {
  const { t } = useTranslation('common');
  const [hymns, setHymns] = useState<HymnListItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [picks, setPicks] = useState<Pick[]>([]);
  const [template, setTemplate] = useState<TemplateId>('dark');
  const [sunday, setSunday] = useState(initialSunday);
  const [editing, setEditing] = useState<Editing>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void sendJson<{ hymns: HymnListItem[] }>('GET', '/api/hymns').then((result) => {
      if (!active) return;
      if (result.status === 'ok') setHymns(result.hymns);
      else setLoadError(result.status === 'signed_out' ? 'hymns.signedOut' : 'hymns.failed');
    });
    return () => { active = false; };
  }, []);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return (hymns ?? [])
      .filter((h) => words.every((w) => h.search.includes(w)))
      .sort((a, b) => title(a).localeCompare(title(b), 'zh-Hant'));
  }, [hymns, query]);

  const chosen = picks.flatMap((pick) => {
    const hymn = hymns?.find((h) => h.id === pick.id);
    return hymn ? [{ hymn, order: pick.order }] : [];
  });
  const slides = chosen.flatMap(({ hymn, order }) => buildHymnSlides(hymn, order, template));

  const setOrder = (id: string, order: string[]) => setPicks((p) => p.map((x) => (x.id === id ? { ...x, order } : x)));

  function move(index: number, by: number) {
    setPicks((p) => {
      const next = [...p];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  function partName(sections: HymnSection[], id: string): string {
    const section = sections.find((s) => s.id === id);
    return section ? t(`hymns.${section.type}`, { n: sectionNumber(sections, id) ?? '' }).trim() : '';
  }

  function handleSaved(saved: HymnListItem) {
    setHymns((list) => [...(list ?? []).filter((h) => h.id !== saved.id), saved]);
    // An edit can renumber the parts, so the song returns to its stored order.
    setPicks((p) => (p.some((x) => x.id === saved.id)
      ? p.map((x) => (x.id === saved.id ? { id: saved.id, order: saved.order } : x))
      : [...p, { id: saved.id, order: saved.order }]));
    setEditing(null);
    setQuery('');
  }

  async function importFile(file: File) {
    setMessage(null);
    let content: { hymns?: unknown };
    try {
      content = JSON.parse(await file.text());
    } catch {
      return setMessage(t('hymns.importBad'));
    }
    const result = await sendJson<{ added: HymnListItem[]; skipped: number }>('POST', '/api/hymns', { hymns: content?.hymns });
    if (result.status === 'invalid') return setMessage(t('hymns.importBad'));
    if (result.status !== 'ok') return setMessage(t(result.status === 'signed_out' ? 'hymns.signedOut' : 'hymns.failed'));
    setHymns((list) => [...(list ?? []), ...result.added]);
    setMessage(t('hymns.importDone', { added: result.added.length, skipped: result.skipped }));
  }

  async function download() {
    setDownloading(true);
    setMessage(null);
    try {
      await downloadPptx(slides, template, `LRICBC-hymns-${sunday || 'slides'}.pptx`);
    } catch (error) {
      console.error('Could not build the PowerPoint file', error);
      setMessage(t('hymns.failed'));
    } finally {
      setDownloading(false);
    }
  }

  if (loadError) return <p role="alert" className="text-red-700">{t(loadError)}</p>;
  if (!hymns) return <p role="status">{t('hymns.loading')}</p>;
  if (editing) {
    return (
      <SongEditor
        hymn={editing.hymn}
        initialTitle={editing.title}
        template={template}
        onSaved={handleSaved}
        onDeleted={(id) => {
          setHymns((list) => (list ?? []).filter((h) => h.id !== id));
          setPicks((p) => p.filter((x) => x.id !== id));
          setEditing(null);
        }}
        onCancel={() => setEditing(null)}
      />
    );
  }

  const heading = 'text-xl font-semibold text-sky-950';
  const name = query.trim();

  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={heading}>{t('hymns.stepChoose')}</h2>
          <p className="text-slate-600">{t('hymns.chosen', { count: picks.length })}</p>
        </div>
        <p className="text-slate-600">{t('hymns.chooseHint')}</p>
        <div className="flex flex-wrap gap-3">
          <Input
            type="search"
            aria-label={t('hymns.search')}
            placeholder={t('hymns.search')}
            className="h-11 min-w-0 flex-1 basis-60 rounded-xl bg-white"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button variant="outline" className="h-11" onClick={() => setEditing({ hymn: null, title: '' })}><Plus aria-hidden /> {t('hymns.addNew')}</Button>
        </div>
        {hymns.length === 0 && <p className="text-slate-600">{t('hymns.emptyLibrary')}</p>}
        {hymns.length > 0 && shown.length === 0 && (
          <div className="space-y-3">
            <p className="text-slate-600">{t('hymns.noMatch', { query: name })}</p>
            <Button className="h-auto min-h-11 whitespace-normal" onClick={() => setEditing({ hymn: null, title: name })}>{t('hymns.addNamed', { query: name })}</Button>
          </div>
        )}
        {shown.length > 0 && (
          <ul className="max-h-96 divide-y divide-sky-100 overflow-y-auto rounded-xl border border-sky-200 bg-white">
            {shown.map((h) => {
              const isPicked = picks.some((p) => p.id === h.id);
              return (
                <li key={h.id} className="flex items-center gap-3 px-4 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sky-950">{h.titleZh || h.titleEn}</p>
                    {h.titleZh && <p className="text-sm text-slate-600">{h.titleEn}</p>}
                  </div>
                  <Button
                    variant={isPicked ? 'secondary' : 'default'}
                    className="min-h-11"
                    disabled={isPicked}
                    aria-label={`${isPicked ? t('hymns.added') : t('hymns.add')} ${title(h)}`}
                    onClick={() => setPicks((p) => [...p, { id: h.id, order: h.order }])}
                  >
                    {isPicked ? t('hymns.added') : t('hymns.add')}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={importInput}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void importFile(file);
            }}
          />
          <Button variant="ghost" className="min-h-11" onClick={() => importInput.current?.click()}><FileUp aria-hidden /> {t('hymns.import')}</Button>
          <p role="status" className="text-slate-700">{message}</p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={heading}>{t('hymns.stepArrange')}</h2>
        {chosen.length === 0 && <p className="text-slate-600">{t('hymns.nothingChosen')}</p>}
        <ol className="space-y-4">
          {chosen.map(({ hymn, order }, index) => (
            <li key={hymn.id} className="space-y-3 rounded-xl border border-sky-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 flex-1 basis-48 font-medium text-sky-950">{index + 1}. {title(hymn)}</p>
                <Button variant="outline" size="sm" className="min-h-11" onClick={() => setEditing({ hymn, title: '' })}>{t('hymns.edit')}</Button>
                <Button variant="ghost" size="icon" className="size-11" disabled={index === 0} aria-label={t('hymns.moveUp', { title: title(hymn) })} onClick={() => move(index, -1)}><ArrowUp /></Button>
                <Button variant="ghost" size="icon" className="size-11" disabled={index === chosen.length - 1} aria-label={t('hymns.moveDown', { title: title(hymn) })} onClick={() => move(index, 1)}><ArrowDown /></Button>
                <Button variant="ghost" size="icon" className="size-11" aria-label={t('hymns.remove', { title: title(hymn) })} onClick={() => setPicks((p) => p.filter((x) => x.id !== hymn.id))}><X /></Button>
              </div>
              <p className="text-sm text-slate-600">{t('hymns.parts')}</p>
              <div className="flex flex-wrap gap-2">
                {order.map((id, i) => (
                  <Button key={`${id}-${i}`} variant="secondary" size="sm" className="min-h-10" aria-label={t('hymns.removePart', { part: partName(hymn.sections, id) })} onClick={() => setOrder(hymn.id, order.filter((_, j) => j !== i))}>
                    {partName(hymn.sections, id)} <X aria-hidden />
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-slate-600">{t('hymns.addPart')}</span>
                {hymn.sections.map((s) => (
                  <Button key={s.id} variant="outline" size="sm" className="min-h-10" onClick={() => setOrder(hymn.id, [...order, s.id])}>
                    <Plus aria-hidden /> {partName(hymn.sections, s.id)}
                  </Button>
                ))}
                <Button variant="ghost" size="sm" className="min-h-10" onClick={() => setOrder(hymn.id, hymn.order)}>{t('hymns.resetParts')}</Button>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4">
        <h2 className={heading}>{t('hymns.stepPreview')}</h2>
        <div className="flex flex-wrap items-end gap-6">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{t('hymns.template')}</legend>
            <div className="flex flex-wrap gap-2">
              {TEMPLATE_IDS.map((id) => (
                <Button key={id} variant={template === id ? 'default' : 'outline'} aria-pressed={template === id} className="min-h-11" onClick={() => setTemplate(id)}>{t(`hymns.${id}`)}</Button>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="hymns-sunday">{t('hymns.sunday')}</Label>
            <Input id="hymns-sunday" type="date" className="h-11 rounded-xl bg-white" value={sunday} onChange={(e) => setSunday(e.target.value)} />
          </div>
          <Button size="lg" className="min-h-11" disabled={slides.length === 0 || downloading} onClick={() => void download()}>
            <Download aria-hidden /> {downloading ? t('hymns.downloading') : t('hymns.download')}
          </Button>
        </div>
        {slides.length > 0 && (
          <>
            <p className="text-sm text-slate-600">{t('hymns.slideCount', { count: slides.length })} · {t('hymns.fontNote')}</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {slides.map((s, i) => <SlidePreview key={i} slide={s} label={`${i + 1} / ${slides.length}`} />)}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
