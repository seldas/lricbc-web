'use client';

import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUp, Plus } from 'lucide-react';
import { sendJson } from '@/app/hymns/api';
import { byLetter, matchHymns } from '@/app/hymns/SongPicker';
import AdminBackLink from '@/components/AdminBackLink';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { HymnListItem } from '@/lib/hymns/types';
import SongEditor from './SongEditor';

const MAX_SHOWN = 50;

export default function AdminHymnsPage() {
  const { t } = useTranslation('common');
  const [adminKey, setAdminKey] = useState('');
  const [hymns, setHymns] = useState<HymnListItem[] | null>(null);
  const [editing, setEditing] = useState<{ hymn: HymnListItem | null } | null>(null);
  const [query, setQuery] = useState('');
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const importInput = useRef<HTMLInputElement>(null);

  const fail = (text: string) => setMessage({ text, bad: true });

  function explain(status: string): string {
    if (status === 'wrong_key') return t('hymns.wrongAdminKey');
    if (status === 'rate_limited') return t('hymns.rateLimited');
    return t('hymns.failed');
  }

  async function load() {
    setBusy(true);
    const result = await sendJson<{ hymns: HymnListItem[] }>('POST', '/api/admin/hymns/list', { adminKey });
    setBusy(false);
    if (result.status !== 'ok') return fail(explain(result.status));
    setHymns(result.hymns.sort(byLetter));
  }

  async function importFile(file: File) {
    setMessage(null);
    let content: { hymns?: unknown } | null;
    try {
      content = JSON.parse(await file.text());
    } catch {
      return fail(t('hymns.importBad'));
    }
    setBusy(true);
    const result = await sendJson<{ added: number; replaced: number; skipped: number }>(
      'POST', '/api/admin/hymns', { adminKey, hymns: content?.hymns, replace },
    );
    setBusy(false);
    if (result.status === 'invalid') {
      return fail(result.song ? t('hymns.importBadSong', { n: result.song }) : t('hymns.importBad'));
    }
    if (result.status !== 'ok') return fail(explain(result.status));
    await load();
    setMessage({ text: t('hymns.importDone', { added: result.added, replaced: result.replaced, skipped: result.skipped }), bad: false });
  }

  const found = hymns ? matchHymns(hymns, query) : [];

  return (
    <main className="flex min-h-screen flex-col">
      <Navbar />
      <div className="container mx-auto max-w-6xl flex-grow space-y-8 px-4 py-10">
        <header className="space-y-2">
          <AdminBackLink />
          <h1 className="text-3xl font-semibold text-sky-950 md:text-4xl">{t('hymns.adminTitle')}</h1>
          <p className="text-lg text-slate-600">{t('hymns.adminIntro')}</p>
        </header>

        {!hymns && (
          <form className="max-w-sm space-y-3" onSubmit={(e) => { e.preventDefault(); setMessage(null); void load(); }}>
            <Label htmlFor="hymns-admin-key">{t('hymns.adminKey')}</Label>
            <Input id="hymns-admin-key" type="password" required autoComplete="off" className="h-12 rounded-xl bg-white" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} />
            <Button type="submit" size="lg" className="min-h-11" disabled={busy}>{t('hymns.signIn')}</Button>
          </form>
        )}

        {hymns && editing && (
          <SongEditor
            hymn={editing.hymn}
            adminKey={adminKey}
            onDone={() => { setEditing(null); void load(); }}
            onCancel={() => setEditing(null)}
          />
        )}

        {hymns && !editing && (
          <div className="space-y-6">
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
              <Button className="min-h-11" disabled={busy} onClick={() => importInput.current?.click()}><FileUp aria-hidden /> {t('hymns.import')}</Button>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
                {t('hymns.replace')}
              </label>
              <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => { setMessage(null); setEditing({ hymn: null }); }}><Plus aria-hidden /> {t('hymns.addNew')}</Button>
            </div>
          </div>
        )}

        {message && !editing && <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'text-red-700' : 'text-emerald-800'}>{message.text}</p>}

        {hymns && !editing && (
          <div className="space-y-3">
            <Input type="search" aria-label={t('hymns.search')} placeholder={t('hymns.search')} className="h-12 rounded-xl bg-white" value={query} onChange={(e) => setQuery(e.target.value)} />
            <p className="text-sm text-slate-600">{t('hymns.songCount', { count: found.length })}</p>
            {found.length > 0 && (
              <ul className="divide-y divide-sky-100 rounded-xl border border-sky-200 bg-white">
                {found.slice(0, MAX_SHOWN).map((h) => (
                  <li key={h.id} className="flex items-center gap-3 px-4 py-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sky-950">{[h.titleZh, h.titleEn].filter(Boolean).join(' ')}</p>
                      <p className="text-sm text-slate-600">{h.tags.map((x) => t(`hymns.tags.${x}`)).join(' · ')}</p>
                    </div>
                    <Button variant="outline" size="sm" className="min-h-11" aria-label={`${t('hymns.edit')} ${h.titleZh || h.titleEn}`} onClick={() => { setMessage(null); setEditing({ hymn: h }); }}>{t('hymns.edit')}</Button>
                  </li>
                ))}
              </ul>
            )}
            {found.length > MAX_SHOWN && <p className="text-sm text-slate-600">{t('hymns.more', { count: found.length - MAX_SHOWN })}</p>}
          </div>
        )}
      </div>
      <Footer />
    </main>
  );
}
