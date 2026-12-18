'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Loader2, Plus, UserPlus, X } from 'lucide-react';
import { CHECKIN_CATEGORIES, defaultCategories, type CheckinCategoryId } from '@/lib/checkin/categories';

type Lang = 'zh' | 'en';
type Step = 'find' | 'family' | 'register' | 'done';

interface Person {
  id: string;
  name: string;
}
interface NameRow {
  lastName: string;
  firstName: string;
}
interface Entry {
  memberId: string;
  name: string;
  category: string;
}
interface DoneResult {
  recorded: Entry[];
  alreadyCheckedIn: Entry[];
}

const KIOSK_RESET_MS = 5000;

const TEXT = {
  zh: {
    title: '聚會簽到',
    subtitle: '小石城以馬內利華語浸信會',
    chooseCategory: '今天參加的聚會（可多選）',
    last4: '電話號碼後四位',
    surname: '姓氏',
    surnameHint: '家中任何一位成員的姓都可以，中文或拼音',
    fullPhone: '完整電話號碼',
    needPhone: '有多個家庭符合，請輸入完整電話號碼。',
    next: '下一步',
    newHere: '第一次來？登記',
    notFound: '找不到您的資料，請登記，下次就可以快速簽到。',
    family: '請勾選今天來的家人',
    addMember: '添加家庭成員',
    lastName: '姓',
    firstName: '名',
    remove: '移除',
    checkIn: '簽到',
    back: '返回',
    registerTitle: '新朋友登記',
    phone: '電話號碼',
    phoneHint: '美國號碼可直接輸入 10 位數字；國際號碼請以 + 和國碼開頭',
    members: '家庭成員',
    privacy: '您的資料僅供教會聯絡及關懷使用，只有教會同工可以查看。',
    doneTitle: '簽到成功，歡迎您！',
    already: '今天已簽到',
    again: '完成',
    kioskReset: '5 秒後回到首頁',
    pickCategory: '請至少選擇一項聚會。',
    pickPerson: '請至少選擇一位家人。',
    fillNames: '請填寫每位成員的姓和名。',
    invalidPhone: '電話號碼格式不正確。',
    invalid: '請檢查輸入的內容。',
    rateLimited: '嘗試次數太多，請 10 分鐘後再試，或請同工協助。',
    unavailable: '簽到系統暫時無法使用，請聯繫同工。',
    error: '出了點問題，請再試一次。',
    home: '回到網站首頁',
  },
  en: {
    title: 'Check-in',
    subtitle: 'Little Rock Immanuel Chinese Baptist Church',
    chooseCategory: "Today's gatherings (choose one or more)",
    last4: 'Last 4 digits of your phone',
    surname: 'Last name',
    surnameHint: 'Any family member’s last name, in Chinese or English',
    fullPhone: 'Full phone number',
    needPhone: 'More than one family matches. Please enter your full phone number.',
    next: 'Next',
    newHere: 'First time here? Register',
    notFound: "We couldn't find you. Please register so next time is quick.",
    family: 'Who is here today?',
    addMember: 'Add a family member',
    lastName: 'Last name',
    firstName: 'First name',
    remove: 'Remove',
    checkIn: 'Check in',
    back: 'Back',
    registerTitle: 'New visitor',
    phone: 'Phone number',
    phoneHint: 'US numbers: 10 digits. International: start with + and country code.',
    members: 'Family members',
    privacy: 'Your information is used only for church contact and care, and only church staff can see it.',
    doneTitle: 'You’re checked in. Welcome!',
    already: 'already checked in today',
    again: 'Done',
    kioskReset: 'Returning to start in 5 seconds',
    pickCategory: 'Please choose at least one gathering.',
    pickPerson: 'Please choose at least one person.',
    fillNames: 'Please fill in first and last name for each person.',
    invalidPhone: 'Please check the phone number.',
    invalid: 'Please check what you entered.',
    rateLimited: 'Too many attempts. Please try again in 10 minutes or ask a greeter for help.',
    unavailable: 'Check-in is unavailable right now. Please ask a greeter.',
    error: 'Something went wrong. Please try again.',
    home: 'Back to lricbc.org',
  },
} as const;

type Texts = (typeof TEXT)[Lang];

function messageFor(status: string, t: Texts): string {
  switch (status) {
    case 'rate_limited': return t.rateLimited;
    case 'unavailable': return t.unavailable;
    case 'invalid_phone': return t.invalidPhone;
    case 'invalid': return t.invalid;
    case 'no_one_selected': return t.pickPerson;
    case 'not_found': return t.notFound;
    default: return t.error;
  }
}

async function post(url: string, body: unknown): Promise<{ status: string } & Record<string, unknown>> {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { status: typeof data.status === 'string' ? data.status : 'error', ...data };
  } catch {
    return { status: 'error' };
  }
}

const EMPTY_ROW: NameRow = { lastName: '', firstName: '' };

export default function CheckinApp({
  initialLang,
  kiosk,
  initialCategories,
}: {
  initialLang: Lang;
  kiosk: boolean;
  initialCategories: CheckinCategoryId[];
}) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [step, setStep] = useState<Step>('find');
  const [categories, setCategories] = useState<CheckinCategoryId[]>(initialCategories);
  const [last4, setLast4] = useState('');
  const [surname, setSurname] = useState('');
  const [needPhone, setNeedPhone] = useState(false);
  const [phone, setPhone] = useState('');
  const [members, setMembers] = useState<Person[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [newRows, setNewRows] = useState<NameRow[]>([]);
  const [regPhone, setRegPhone] = useState('');
  const [regRows, setRegRows] = useState<NameRow[]>([EMPTY_ROW]);
  const [honeypot, setHoneypot] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DoneResult | null>(null);

  const t = TEXT[lang];

  const reset = useCallback(() => {
    setStep('find');
    setCategories(defaultCategories());
    setLast4('');
    setSurname('');
    setNeedPhone(false);
    setPhone('');
    setMembers([]);
    setSelected([]);
    setNewRows([]);
    setRegPhone('');
    setRegRows([EMPTY_ROW]);
    setHoneypot('');
    setNotice('');
    setError('');
    setResult(null);
  }, []);

  useEffect(() => {
    if (step !== 'done' || !kiosk) return;
    const timer = setTimeout(reset, KIOSK_RESET_MS);
    return () => clearTimeout(timer);
  }, [step, kiosk, reset]);

  function toggleCategory(id: CheckinCategoryId) {
    setCategories((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  }

  function categoriesOk(): boolean {
    if (categories.length === 0) {
      setError(t.pickCategory);
      return false;
    }
    return true;
  }

  async function handleFind(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!categoriesOk()) return;
    setBusy(true);
    const data = await post('/api/checkin/lookup', { last4, surname, phone: needPhone ? phone : undefined });
    setBusy(false);

    if (data.status === 'found') {
      const people = (data.members as Person[]) ?? [];
      setMembers(people);
      setSelected(people.map((p) => p.id)); // everyone pre-selected
      setNewRows([]);
      setStep('family');
    } else if (data.status === 'need_phone') {
      setNeedPhone(true);
      setNotice(t.needPhone);
    } else if (data.status === 'not_found') {
      openRegister(t.notFound);
    } else {
      setError(messageFor(data.status, t));
    }
  }

  function openRegister(message = '') {
    setError('');
    setNotice(message);
    setRegPhone(needPhone ? phone : '');
    setRegRows([{ lastName: surname.trim(), firstName: '' }]);
    setStep('register');
  }

  async function handleFamily(e: FormEvent) {
    e.preventDefault();
    setError('');
    const rows = newRows.filter((r) => r.lastName.trim() || r.firstName.trim());
    if (rows.some((r) => !r.lastName.trim() || !r.firstName.trim())) return setError(t.fillNames);
    if (selected.length === 0 && rows.length === 0) return setError(t.pickPerson);
    if (!categoriesOk()) return;

    setBusy(true);
    const data = await post('/api/checkin/submit', {
      last4,
      surname,
      phone: needPhone ? phone : undefined,
      memberIds: selected,
      newMembers: rows,
      categories,
    });
    setBusy(false);
    if (data.status === 'ok') {
      setResult({ recorded: data.recorded as Entry[], alreadyCheckedIn: data.alreadyCheckedIn as Entry[] });
      setStep('done');
    } else {
      setError(messageFor(data.status, t));
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError('');
    const rows = regRows.filter((r) => r.lastName.trim() || r.firstName.trim());
    if (rows.length === 0 || rows.some((r) => !r.lastName.trim() || !r.firstName.trim())) return setError(t.fillNames);
    if (!categoriesOk()) return;

    setBusy(true);
    const data = await post('/api/checkin/register', { phone: regPhone, members: rows, categories, website: honeypot });
    setBusy(false);
    if (data.status === 'ok') {
      setResult({ recorded: data.recorded as Entry[], alreadyCheckedIn: data.alreadyCheckedIn as Entry[] });
      setStep('done');
    } else {
      setError(messageFor(data.status, t));
    }
  }

  const categoryLabel = (id: string) => {
    const c = CHECKIN_CATEGORIES.find((cat) => cat.id === id);
    return c ? c[lang] : id;
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-white text-slate-800">
      <div className="mx-auto max-w-md px-5 pb-16 pt-6">
        <header className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Image src="/logo/cropped-LRICBC_Logo.png" alt="LRICBC" width={44} height={44} className="rounded-full" priority />
            <div>
              <h1 className="text-xl font-semibold text-sky-900">{t.title}</h1>
              <p className="text-xs text-sky-700/70">{t.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            className="rounded-full border border-sky-200 bg-white px-3 py-1.5 text-sm text-sky-800 shadow-sm"
          >
            {lang === 'zh' ? 'English' : '中文'}
          </button>
        </header>

        {step !== 'done' && (
          <section className="mb-5">
            <p className="mb-2 text-sm font-medium text-slate-600">{t.chooseCategory}</p>
            <div className="grid grid-cols-2 gap-2">
              {CHECKIN_CATEGORIES.map((c) => {
                const on = categories.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleCategory(c.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-3 text-base transition ${
                      on ? 'border-sky-600 bg-sky-600 text-white shadow' : 'border-sky-100 bg-white text-slate-700'
                    }`}
                  >
                    {on && <Check className="size-4" />}
                    {c[lang]}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {notice && <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{notice}</p>}
        {error && (
          <p role="alert" className="mb-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </p>
        )}

        {step === 'find' && (
          <form onSubmit={handleFind} className="space-y-4">
            <Field label={t.last4}>
              <input
                inputMode="numeric"
                autoComplete="off"
                pattern="\d{4}"
                maxLength={4}
                required
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className={`${inputClass} text-center text-2xl tracking-[0.5em]`}
              />
            </Field>
            <Field label={t.surname} hint={t.surnameHint}>
              <input required autoComplete="off" value={surname} onChange={(e) => setSurname(e.target.value)} className={inputClass} />
            </Field>
            {needPhone && (
              <Field label={t.fullPhone}>
                <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
              </Field>
            )}
            <PrimaryButton busy={busy}>{t.next}</PrimaryButton>
            <button type="button" onClick={() => openRegister()} className="w-full py-2 text-sm text-sky-700 underline underline-offset-4">
              {t.newHere}
            </button>
          </form>
        )}

        {step === 'family' && (
          <form onSubmit={handleFamily} className="space-y-4">
            <p className="text-sm font-medium text-slate-600">{t.family}</p>
            <div className="space-y-2">
              {members.map((m) => {
                const on = selected.includes(m.id);
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-lg ${
                      on ? 'border-sky-500 bg-sky-50' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => setSelected((prev) => (on ? prev.filter((id) => id !== m.id) : [...prev, m.id]))}
                      className="size-5 accent-sky-600"
                    />
                    {m.name}
                  </label>
                );
              })}
            </div>
            <NameRows rows={newRows} setRows={setNewRows} t={t} allowEmpty />
            <button
              type="button"
              onClick={() => setNewRows([...newRows, EMPTY_ROW])}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-sky-300 py-3 text-sky-700"
            >
              <UserPlus className="size-4" /> {t.addMember}
            </button>
            <PrimaryButton busy={busy}>{t.checkIn}</PrimaryButton>
            <BackButton onClick={reset} label={t.back} />
          </form>
        )}

        {step === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <h2 className="text-lg font-semibold text-sky-900">{t.registerTitle}</h2>
            <Field label={t.phone} hint={t.phoneHint}>
              <input type="tel" autoComplete="tel" required value={regPhone} onChange={(e) => setRegPhone(e.target.value)} className={inputClass} />
            </Field>
            <p className="text-sm font-medium text-slate-600">{t.members}</p>
            <NameRows rows={regRows} setRows={setRegRows} t={t} />
            <button
              type="button"
              onClick={() => setRegRows([...regRows, EMPTY_ROW])}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-sky-300 py-3 text-sky-700"
            >
              <Plus className="size-4" /> {t.addMember}
            </button>
            {/* Honeypot: hidden from people and screen readers. */}
            <div aria-hidden="true" className="absolute -left-[10000px] h-0 w-0 overflow-hidden">
              <label htmlFor="website">Website</label>
              <input id="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
            </div>
            <p className="rounded-2xl bg-sky-50 px-4 py-3 text-xs leading-relaxed text-sky-900/80">{t.privacy}</p>
            <PrimaryButton busy={busy}>{t.checkIn}</PrimaryButton>
            <BackButton onClick={reset} label={t.back} />
          </form>
        )}

        {step === 'done' && result && (
          <section className="space-y-5 text-center">
            <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="size-10" />
            </div>
            <h2 className="text-2xl font-semibold text-sky-900">{t.doneTitle}</h2>
            <ul className="space-y-1 text-lg">
              {result.recorded.map((r) => (
                <li key={`${r.memberId}-${r.category}`}>
                  {r.name} · {categoryLabel(r.category)}
                </li>
              ))}
              {result.alreadyCheckedIn.map((r) => (
                <li key={`a-${r.memberId}-${r.category}`} className="text-slate-500">
                  {r.name} · {categoryLabel(r.category)} ({t.already})
                </li>
              ))}
            </ul>
            {kiosk ? (
              <p className="text-sm text-slate-500">{t.kioskReset}</p>
            ) : (
              <PrimaryButton type="button" onClick={reset}>
                {t.again}
              </PrimaryButton>
            )}
          </section>
        )}

        {!kiosk && (
          <p className="mt-10 text-center text-xs">
            <Link href="/" className="text-sky-700/70 underline underline-offset-4">
              {t.home}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

const fieldClass =
  'rounded-2xl border border-sky-100 bg-white px-4 py-3 text-lg outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100';
const inputClass = `w-full ${fieldClass}`;

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

function PrimaryButton({
  children,
  busy = false,
  type = 'submit',
  onClick,
}: {
  children: ReactNode;
  busy?: boolean;
  type?: 'submit' | 'button';
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={busy}
      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 py-4 text-lg font-medium text-white shadow transition hover:bg-sky-700 disabled:opacity-60"
    >
      {busy && <Loader2 className="size-5 animate-spin" />}
      {children}
    </button>
  );
}

function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="w-full py-2 text-sm text-slate-500">
      {label}
    </button>
  );
}

function NameRows({
  rows,
  setRows,
  t,
  allowEmpty = false,
}: {
  rows: NameRow[];
  setRows: (rows: NameRow[]) => void;
  t: Texts;
  allowEmpty?: boolean;
}) {
  const update = (i: number, field: keyof NameRow, value: string) =>
    setRows(rows.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)));
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            aria-label={t.lastName}
            placeholder={t.lastName}
            value={row.lastName}
            onChange={(e) => update(i, 'lastName', e.target.value)}
            className={`${fieldClass} min-w-0 basis-2/5`}
          />
          <input
            aria-label={t.firstName}
            placeholder={t.firstName}
            value={row.firstName}
            onChange={(e) => update(i, 'firstName', e.target.value)}
            className={`${fieldClass} min-w-0 flex-1`}
          />
          {(allowEmpty || rows.length > 1) && (
            <button
              type="button"
              aria-label={t.remove}
              onClick={() => setRows(rows.filter((_, idx) => idx !== i))}
              className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
            >
              <X className="size-5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
