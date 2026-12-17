import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import LanguageProvider from "@/components/LanguageProvider";
import ChurchJsonLd from "@/components/ChurchJsonLd";
import { CHURCH, SITE_URL } from "@/lib/site";

const nunito = Nunito({
  subsets: ["latin"],
  display: 'swap',
});

const SITE_TITLE = `${CHURCH.nameZhHant} | ${CHURCH.nameEn} (${CHURCH.shortName})`;
const SITE_DESCRIPTION =
  `${CHURCH.nameZhHant}：阿肯色州小石城的華人浸信會教會。主日崇拜週日上午 9:00（中文講道配英文翻譯，實體及線上），地址 9701 W Markham St, Little Rock, AR。` +
  ` ${CHURCH.nameEn}: a Chinese Baptist church in Little Rock, Arkansas. Sunday worship 9:00 AM in Mandarin with English interpretation, in person and online.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${CHURCH.nameZhHant} LRICBC`,
  },
  description: SITE_DESCRIPTION,
  applicationName: CHURCH.shortName,
  keywords: [
    '小石城華人教會', '小石城中文教會', '阿肯色州華人教會', '小石城教會', '華語浸信會',
    '小石城华人教会', '阿肯色华人教会',
    'Chinese church Little Rock', 'Chinese church Arkansas', 'Chinese Baptist church', 'Mandarin church Little Rock',
    'LRICBC', 'Little Rock Immanuel Chinese Baptist Church',
  ],
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: `${CHURCH.shortName} - ${CHURCH.nameZhHant}`,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: 'zh_TW',
    alternateLocale: ['en_US'],
    images: [{ url: '/home_background_2026.JPG', alt: CHURCH.nameEn }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: { index: true, follow: true },
  other: {
    'geo.region': 'US-AR',
    'geo.placename': 'Little Rock',
  },
  icons: {
    icon: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <head>
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LRICBC facts for AI assistants" />
        <ChurchJsonLd />
      </head>
      <body
        className={`${nunito.className} antialiased`}
      >
        <LanguageProvider>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
