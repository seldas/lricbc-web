import { getRandomGalleryEvents, toPublicGalleryEvent, type PublicGalleryEvent } from '@/lib/local-gallery';
import HomeReelsExperience from '@/components/HomeReelsExperience';
import { pageMetadata } from "@/lib/seo";
import { defaultCategories } from '@/lib/checkin/categories';
import { getHomepageEvent } from '@/lib/special-event-content';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  path: '/',
  title: { absolute: '小石城以馬內利華語浸信會 | Little Rock Immanuel Chinese Baptist Church (LRICBC)' },
  description: '阿肯色州小石城的華人浸信會教會：主日崇拜週日上午 9:00（中文講道配英文翻譯，實體及線上）。Chinese Baptist church in Little Rock, Arkansas — Sunday worship 9:00 AM, in person and online.',
});

const RANDOM_ALBUMS_COUNT = 3;
const PHOTOS_PER_REEL = 5;

function pickRandomPhotos(images: string[], count: number): string[] {
  const pool = [...images];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function toHighResGooglePhotoUrl(url: string): string {
  if (url.startsWith('https://lh3.googleusercontent.com/pw/') && !url.includes('=')) {
    return `${url}=w1440`;
  }
  return url;
}

// Local preview only: /?date=2027-01-02 shows the first screen for that day.
function previewDate(date: string | string[] | undefined): Date | undefined {
  if (process.env.NODE_ENV === 'production') return undefined;
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T18:00:00Z`) : undefined;
}

export default async function Home({ searchParams }: { searchParams: Promise<{ date?: string | string[] }> }) {
  const randomEvents = (await getRandomGalleryEvents(RANDOM_ALBUMS_COUNT)).map(toPublicGalleryEvent);

  const reelEvents: PublicGalleryEvent[] = randomEvents.map((event) => {
    const picked = pickRandomPhotos(event.images, PHOTOS_PER_REEL).map(toHighResGooglePhotoUrl);
    return {
      ...event,
      thumbnail: picked[0] || toHighResGooglePhotoUrl(event.thumbnail),
      images: picked,
    };
  });

  // The gathering happening now (church time), so the hero can push check-in.
  const activeGathering = defaultCategories()[0] ?? null;

  // During a special event the first screen becomes that event's own layout.
  const homepageEvent = await getHomepageEvent(previewDate((await searchParams).date));

  return (
    <HomeReelsExperience
      events={reelEvents}
      activeGathering={activeGathering}
      homepageEvent={homepageEvent}
    />
  );
}
