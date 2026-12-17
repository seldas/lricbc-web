import type { MetadataRoute } from 'next';
import { getSortedPostsData } from '@/lib/local-content';
import { SITE_URL, isWorshipProgram } from '@/lib/site';

export const dynamic = 'force-dynamic';

const STATIC_PAGES: { path: string; priority: number; changeFrequency: 'weekly' | 'monthly' }[] = [
  { path: '/', priority: 1.0, changeFrequency: 'weekly' },
  { path: '/about', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/contact', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/online-worship', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/updates', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/devotion', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/giving', priority: 0.5, changeFrequency: 'monthly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = STATIC_PAGES.map((p) => ({
    url: `${SITE_URL}${p.path}`,
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));

  // Pastor's messages are public teaching. Worship programs are left out
  // because they list volunteers' names and member announcements.
  const posts = getSortedPostsData()
    .filter((post) => !isWorshipProgram(post.id))
    .map((post) => ({
      url: `${SITE_URL}/updates/${post.id}`,
      lastModified: new Date(String(post.publishedAt)),
      changeFrequency: 'yearly' as const,
      priority: 0.4,
    }))
    .filter((entry) => !Number.isNaN(entry.lastModified.getTime()));

  return [...pages, ...posts];
}
