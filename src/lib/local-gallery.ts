import fs from 'fs';
import path from 'path';
import { getGooglePhotosUrls } from './google-photos';
import {
  ensureGalleryMetadataStorage,
  getGalleryMetadataReadPath,
  getGalleryStorageDir
} from './gallery-storage';

export interface GalleryEvent {
  id: string; // folder name or unique id
  title_en: string;
  title_zh: string;
  date: string;
  category: string;
  thumbnail: string; // path to one random image
  images: string[];  // paths to all images in folder
  googlePhotosUrl?: string; // Link to external album
  googlePhotosAlbumId?: string; // Stable Google Photos album id, for reconciliation only
}

// The real googlePhotosUrl must never reach a client component or API response -
// it's server-rendered HTML/props, so anything embedded there is scrapeable without
// ever going through the password gate in gallery-actions.ts. Pages hand this
// stripped-down shape to client components instead, and the gate looks up the real
// URL server-side by id only after a password check succeeds.
export type PublicGalleryEvent = Omit<GalleryEvent, 'googlePhotosUrl' | 'googlePhotosAlbumId'> & {
  hasGooglePhotosAlbum: boolean;
};

export function toPublicGalleryEvent(event: GalleryEvent): PublicGalleryEvent {
  const { googlePhotosUrl, googlePhotosAlbumId, ...rest } = event;
  void googlePhotosAlbumId;
  return { ...rest, hasGooglePhotosAlbum: Boolean(googlePhotosUrl) };
}

export type GalleryListEvent = PublicGalleryEvent & { photoCount: number };

const LIST_PHOTOS = 8;

// The album list shows a cover and an 8-photo reel per album, so it gets 8
// evenly spaced photos and the total, not the address of every photo.
export function toGalleryListEvent(event: GalleryEvent): GalleryListEvent {
  const { images } = event;
  const step = (images.length - 1) / (LIST_PHOTOS - 1);
  return {
    ...toPublicGalleryEvent(event),
    photoCount: images.length,
    images: images.length <= LIST_PHOTOS
      ? images
      : Array.from({ length: LIST_PHOTOS }, (_, i) => images[Math.round(i * step)]),
  };
}

interface MetadataItem {
  id: string;
  title_en: string;
  title_zh: string;
  date: string;
  category: string;
  googlePhotosUrl?: string;
  googlePhotosAlbumId?: string;
}

// Looks up the real album link straight from metadata, skipping the image-scrape
// getGalleryEvent() does - the access gate only needs the URL, not the photo list.
export async function getGalleryAlbumUrl(id: string): Promise<string | null> {
  await ensureGalleryMetadataStorage();
  const metadataPath = getGalleryMetadataReadPath();
  if (!fs.existsSync(metadataPath)) return null;

  try {
    const fileContent = fs.readFileSync(metadataPath, 'utf8');
    const metadata: MetadataItem[] = JSON.parse(fileContent);
    return metadata.find(m => m.id === id)?.googlePhotosUrl || null;
  } catch {
    return null;
  }
}

export type GallerySummary = Pick<MetadataItem, 'id' | 'title_en' | 'title_zh' | 'date' | 'category'>;

// Titles and dates only, for the admin list. Reads no photos, so it does not
// wait for every Google Photos album to answer.
export async function getGallerySummaries(): Promise<GallerySummary[]> {
  await ensureGalleryMetadataStorage();
  try {
    const metadata: MetadataItem[] = JSON.parse(fs.readFileSync(getGalleryMetadataReadPath(), 'utf8'));
    return metadata
      .map(({ id, title_en, title_zh, date, category }) => ({ id, title_en, title_zh, date, category }))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  } catch (e) {
    console.error('Error reading gallery metadata', e);
    return [];
  }
}

function getLocalImages(folderName: string): string[] {
  const galleryDir = getGalleryStorageDir();
  const folderPath = path.join(galleryDir, folderName);
  if (!fs.existsSync(folderPath)) return [];

  const files = fs.readdirSync(folderPath);
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  return files
    .filter(file => imageExtensions.includes(path.extname(file).toLowerCase()))
    .map(img => `/api/gallery-content/${folderName}/${img}`);
}

export async function getGalleryEvents(): Promise<GalleryEvent[]> {
  await ensureGalleryMetadataStorage();
  const metadataPath = getGalleryMetadataReadPath();
  if (!fs.existsSync(metadataPath)) {
    return [];
  }

  let metadata: MetadataItem[] = [];
  try {
    const fileContent = fs.readFileSync(metadataPath, 'utf8');
    metadata = JSON.parse(fileContent);
  } catch (e) {
    console.error("Error parsing gallery metadata", e);
    return [];
  }

  const eventPromises = metadata.map(async item => {
    // Combine local and Google Photos images
    const localImages = getLocalImages(item.id);
    let googleImages: string[] = [];
    
    if (item.googlePhotosUrl) {
      googleImages = await getGooglePhotosUrls(item.googlePhotosUrl);
    }

    const allImages = [...localImages, ...googleImages];

    // Pick a thumbnail - Prioritize Google Photos for a dynamic feel
    let thumbnail = "/logo/cropped-LRICBC_Logo.png";
    if (googleImages.length > 0) {
      const randomIndex = Math.floor(Math.random() * googleImages.length);
      thumbnail = googleImages[randomIndex];
    } else if (localImages.length > 0) {
      const randomIndex = Math.floor(Math.random() * localImages.length);
      thumbnail = localImages[randomIndex];
    }

    return {
      ...item,
      thumbnail,
      images: allImages
    };
  });

  const events = await Promise.all(eventPromises);

  // Sort by date descending
  return events.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export async function getGalleryEvent(id: string): Promise<GalleryEvent | null> {
  await ensureGalleryMetadataStorage();
  const metadataPath = getGalleryMetadataReadPath();
  if (!fs.existsSync(metadataPath)) return null;

  let metadata: MetadataItem[] = [];
  try {
    const fileContent = fs.readFileSync(metadataPath, 'utf8');
    metadata = JSON.parse(fileContent);
  } catch {
    return null;
  }

  const item = metadata.find(m => m.id === id);
  if (!item) return null;

  const localImages = getLocalImages(item.id);
  let googleImages: string[] = [];
  if (item.googlePhotosUrl) {
    googleImages = await getGooglePhotosUrls(item.googlePhotosUrl);
  }

  const allImages = [...localImages, ...googleImages];

  // Pick a thumbnail
  let thumbnail = "/logo/cropped-LRICBC_Logo.png";
  if (googleImages.length > 0) {
    const randomIndex = Math.floor(Math.random() * googleImages.length);
    thumbnail = googleImages[randomIndex];
  } else if (localImages.length > 0) {
    const randomIndex = Math.floor(Math.random() * localImages.length);
    thumbnail = localImages[randomIndex];
  }

  return {
    ...item,
    thumbnail,
    images: allImages
  };
}

export async function getRandomGalleryImages(count: number): Promise<string[]> {
  const galleryDir = getGalleryStorageDir();
  if (!fs.existsSync(galleryDir)) return [];

  const events = await getGalleryEvents();
  let allImages: string[] = [];
  
  events.forEach(event => {
    allImages = allImages.concat(event.images);
  });

  // Shuffle and pick count
  return allImages
    .sort(() => Math.random() - 0.5)
    .slice(0, count);
}

/**
 * Picks `count` random albums from metadata and fetches images only for the
 * selected albums (much faster than fetching all albums and avoids rate limits).
 */
export async function getRandomGalleryEvents(count: number): Promise<GalleryEvent[]> {
  await ensureGalleryMetadataStorage();
  const metadataPath = getGalleryMetadataReadPath();
  if (!fs.existsSync(metadataPath)) {
    return [];
  }

  let metadata: MetadataItem[] = [];
  try {
    const fileContent = fs.readFileSync(metadataPath, 'utf8');
    metadata = JSON.parse(fileContent);
  } catch (e) {
    console.error("Error parsing gallery metadata", e);
    return [];
  }

  // Fisher-Yates shuffle
  const shuffled = [...metadata];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const selected: GalleryEvent[] = [];
  for (const item of shuffled) {
    if (selected.length >= count) break;

    const localImages = getLocalImages(item.id);
    let googleImages: string[] = [];
    if (item.googlePhotosUrl) {
      googleImages = await getGooglePhotosUrls(item.googlePhotosUrl);
    }

    const allImages = [...localImages, ...googleImages];
    if (allImages.length === 0) continue;

    const thumbnail =
      googleImages.length > 0
        ? googleImages[Math.floor(Math.random() * googleImages.length)]
        : localImages[Math.floor(Math.random() * localImages.length)];

    selected.push({
      ...item,
      thumbnail,
      images: allImages,
    });
  }

  return selected;
}
