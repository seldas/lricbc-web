import { getRandomGalleryEvents, toPublicGalleryEvent, type PublicGalleryEvent } from '@/lib/local-gallery';
import HomeReelsExperience from '@/components/HomeReelsExperience';
import { pageMetadata } from "@/lib/seo";
import { defaultCategories } from '@/lib/checkin/categories';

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

export default async function Home() {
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

  return <HomeReelsExperience events={reelEvents} activeGathering={activeGathering} />;
}
