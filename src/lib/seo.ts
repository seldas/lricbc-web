import type { Metadata } from 'next';
import { CHURCH } from '@/lib/site';

interface PageMetaInput {
  path: string;
  title: string | { absolute: string };
  description: string;
  noindex?: boolean;
}

// Per-page metadata with its own canonical URL, so each page is indexed on
// its own rather than being folded into the homepage.
export function pageMetadata({ path, title, description, noindex }: PageMetaInput): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      url: path,
      title: typeof title === 'string' ? `${title} | ${CHURCH.nameZhHant}` : title.absolute,
      description,
      siteName: `${CHURCH.shortName} - ${CHURCH.nameZhHant}`,
      locale: 'zh_TW',
      alternateLocale: ['en_US'],
    },
    ...(noindex ? { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } } : {}),
  };
}
