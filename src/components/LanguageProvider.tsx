'use client';

import { ReactNode } from 'react';
import '@/lib/i18n';
import { useTranslation } from 'react-i18next';

// i18n is initialised with a fixed default language (zh-CN) on both server and
// client, so the server-rendered HTML matches the first client render. Children
// are rendered on the server so that crawlers (search engines and AI assistants,
// most of which do not run JavaScript) receive the real page content.
export default function LanguageProvider({ children }: { children: ReactNode }) {
  useTranslation();
  return <>{children}</>;
}
