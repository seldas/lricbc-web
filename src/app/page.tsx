import { getRandomGalleryEvents, toPublicGalleryEvent, type PublicGalleryEvent } from '@/lib/local-gallery';
import HomeReelsExperience from '@/components/HomeReelsExperience';

export const dynamic = 'force-dynamic';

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

  return <HomeReelsExperience events={reelEvents} />;
}
