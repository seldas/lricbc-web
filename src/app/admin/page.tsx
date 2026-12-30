'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Images, Library, Megaphone, Music, Presentation } from 'lucide-react';
import Footer from '@/components/Footer';
import Navbar from '@/components/Navbar';

// This page has no login of its own, so it only holds links. Each tool asks
// for its own passcode.
const GROUPS = [
  {
    id: 'team',
    tools: [
      { id: 'hymns', href: '/hymns', icon: Presentation },
      { id: 'gallery', href: '/gallery', icon: Images },
    ],
  },
  {
    id: 'admin',
    tools: [
      { id: 'post', href: '/admin/post', icon: Megaphone },
      { id: 'galleryAdmin', href: '/admin/gallery', icon: Library },
      { id: 'hymnsAdmin', href: '/admin/hymns', icon: Music },
    ],
  },
];

export default function AdminPage() {
  const { t } = useTranslation('common');

  return (
    <main className="flex min-h-screen flex-col">
      <Navbar />
      <div className="container mx-auto max-w-5xl flex-grow space-y-10 px-4 py-10">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold text-sky-950 md:text-4xl">{t('admin.title')}</h1>
          <p className="text-lg text-slate-600">{t('admin.intro')}</p>
        </header>

        {GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`admin-${group.id}`} className="space-y-4">
            <div>
              <h2 id={`admin-${group.id}`} className="text-xl font-semibold text-sky-950">{t(`admin.groups.${group.id}.title`)}</h2>
              <p className="text-slate-600">{t(`admin.groups.${group.id}.access`)}</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.tools.map(({ id, href, icon: Icon }) => (
                <li key={id}>
                  <Link href={href} className="flex h-full items-start gap-4 rounded-xl border border-sky-200 bg-white p-5 transition-colors hover:border-sky-400 hover:bg-sky-50">
                    <Icon aria-hidden className="mt-0.5 size-6 shrink-0 text-sky-600" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-sky-950">{t(`admin.tools.${id}.title`)}</span>
                      <span className="mt-1 block text-sm text-slate-600">{t(`admin.tools.${id}.text`)}</span>
                    </span>
                    <ChevronRight aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <Footer />
    </main>
  );
}
