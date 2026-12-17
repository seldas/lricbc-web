import type { MetadataRoute } from 'next';
import { NOINDEX_PATHS, PRIVATE_PATHS, SITE_URL } from '@/lib/site';
import { BLOCKED_BOTS } from '@/lib/bots';

// Search engines and AI assistants that answer user questions (e.g. "Chinese
// church in Little Rock") are welcome on public pages. Admin pages, APIs and
// the photo gallery (photos of church members) are off limits to every
// crawler. Known abusive scrapers are refused everywhere (and also blocked in
// src/proxy.ts, because robots.txt is only a request).
const WELCOME_BOTS = [
  // Search engines
  'Googlebot', 'Bingbot', 'DuckDuckBot', 'Applebot', 'Baiduspider', 'YandexBot',
  // AI assistants and AI search
  'OAI-SearchBot', 'ChatGPT-User', 'GPTBot',
  'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
  'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Applebot-Extended',
  'meta-externalagent', 'MistralAI-User', 'DuckAssistBot', 'cohere-ai',
];

export default function robots(): MetadataRoute.Robots {
  const disallow = [...PRIVATE_PATHS, ...NOINDEX_PATHS];
  return {
    rules: [
      { userAgent: WELCOME_BOTS, allow: '/', disallow },
      { userAgent: BLOCKED_BOTS, disallow: '/' },
      { userAgent: '*', allow: '/', disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
