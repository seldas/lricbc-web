import { churchClock } from '@/lib/checkin/categories';
import { hasSession } from '@/lib/hymns/auth';
import { pageMetadata } from '@/lib/seo';
import HymnsApp from './HymnsApp';

export const metadata = pageMetadata({
  path: '/hymns',
  title: '詩歌投影片 Hymn Slides',
  description: '敬拜同工製作每週詩歌投影片的工具。A tool for the worship team to prepare weekly hymn slides.',
  noindex: true,
});

function comingSunday(): string {
  const { date, day } = churchClock();
  const sunday = new Date(`${date}T00:00:00Z`);
  sunday.setUTCDate(sunday.getUTCDate() + ((7 - day) % 7));
  return sunday.toISOString().slice(0, 10);
}

export default async function HymnsPage() {
  return <HymnsApp signedIn={await hasSession()} sunday={comingSunday()} />;
}
