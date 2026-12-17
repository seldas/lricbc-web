'use server';

import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getGalleryEvents, getGalleryAlbumUrl, toPublicGalleryEvent } from './local-gallery';
import {
  ensureGalleryMetadataStorage,
  getGalleryMetadataStoragePath,
  getGalleryStorageDir
} from './gallery-storage';

const ADMIN_KEY = process.env.ADMIN_POST_KEY || "lricbc2026";

export async function getGalleriesAction() {
  // Public/unauthenticated caller (the admin page itself has no login gate on
  // load) - never hand back real googlePhotosUrl values here.
  return (await getGalleryEvents()).map(toPublicGalleryEvent);
}

const GALLERY_PASSWORD = process.env.GALLERY_ACCESS_PASSWORD;
const GALLERY_COOKIE = 'gallery_ok';
const SESSION_MS = 12 * 60 * 60 * 1000; // 12h - long enough that a repeat visitor within the same day isn't re-prompted
const MAX_ATTEMPTS_PER_WINDOW = 8;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

// Per-process only (resets on redeploy/restart) - fine at this traffic scale,
// same tradeoff the existing getGooglePhotosUrls() cache already makes.
const attemptLog = new Map<string, { count: number; resetAt: number }>();

// The cookie just needs to be unforgeable by a client that doesn't know the
// password - HMAC'ing the expiry with the password as key is enough for that,
// no separate signing secret needed.
function signExpiry(expiry: number): string {
  return crypto.createHmac('sha256', GALLERY_PASSWORD || '').update(String(expiry)).digest('hex');
}

function isValidSessionToken(token: string | undefined): boolean {
  if (!token || !GALLERY_PASSWORD) return false;
  const [expiryStr, signature] = token.split('.');
  const expiry = Number(expiryStr);
  if (!expiry || Number.isNaN(expiry) || Date.now() > expiry || !signature) return false;

  const expected = signExpiry(expiry);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function passwordMatches(candidate: string): boolean {
  if (!GALLERY_PASSWORD) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(GALLERY_PASSWORD);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function isRateLimited(): Promise<boolean> {
  const hdrs = await headers();
  const ip = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const entry = attemptLog.get(ip);

  if (!entry || now > entry.resetAt) {
    attemptLog.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  if (entry.count >= MAX_ATTEMPTS_PER_WINDOW) return true;
  entry.count++;
  return false;
}

type GalleryAccessResult =
  | { url: string; error?: undefined }
  | { url?: undefined; error: 'password_required' | 'invalid_password' | 'rate_limited' | 'not_configured' | 'not_found' };

// Gate between the on-site preview (always visible) and the real Google Photos
// link (never sent to the client until this passes). Call with no password
// first to check for an existing session cookie; only prompts count against
// the rate limit.
export async function requestGooglePhotosAccess(id: string, password?: string): Promise<GalleryAccessResult> {
  if (!GALLERY_PASSWORD) {
    console.error('GALLERY_ACCESS_PASSWORD is not set - denying all gallery access requests.');
    return { error: 'not_configured' };
  }

  const cookieStore = await cookies();
  let verified = isValidSessionToken(cookieStore.get(GALLERY_COOKIE)?.value);

  if (!verified) {
    if (!password) {
      return { error: 'password_required' };
    }
    if (await isRateLimited()) {
      return { error: 'rate_limited' };
    }
    if (!passwordMatches(password)) {
      return { error: 'invalid_password' };
    }

    verified = true;
    const expiry = Date.now() + SESSION_MS;
    cookieStore.set(GALLERY_COOKIE, `${expiry}.${signExpiry(expiry)}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: SESSION_MS / 1000,
      path: '/',
    });
  }

  const url = await getGalleryAlbumUrl(id);
  if (!url) return { error: 'not_found' };
  return { url };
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

export async function addGalleryEvent(formData: FormData) {
  const key = formData.get('adminKey') as string;
  
  if (key !== ADMIN_KEY) {
    return { error: "Invalid Admin Key" };
  }

  const id = formData.get('id') as string;
  const title_en = formData.get('title_en') as string;
  const title_zh = formData.get('title_zh') as string;
  const date = formData.get('date') as string;
  const category = formData.get('category') as string;
  const googlePhotosUrl = formData.get('googlePhotosUrl') as string;

  if (!id || !title_en || !title_zh || !date || !category) {
    return { error: "All fields except Google Photos URL are required" };
  }

  try {
    await ensureGalleryMetadataStorage();

    // Ensure gallery directory exists
    const galleryDir = getGalleryStorageDir();
    const metadataPath = getGalleryMetadataStoragePath();
    await fs.mkdir(galleryDir, { recursive: true });

    let metadata: MetadataItem[] = [];
    
    // Read existing metadata if it exists
    try {
      const fileContent = await fs.readFile(metadataPath, 'utf8');
      metadata = JSON.parse(fileContent);
    } catch {
      // If file doesn't exist or is invalid, start with empty array
      metadata = [];
    }

    // Check if ID already exists
    if (metadata.some(item => item.id === id)) {
      return { error: `Gallery with ID "${id}" already exists.` };
    }

    // Add new item
    const newItem: MetadataItem = {
      id,
      title_en,
      title_zh,
      date,
      category,
      googlePhotosUrl: googlePhotosUrl || undefined
    };

    metadata.unshift(newItem); // Add to the beginning (assuming newest first)

    // Save back to file
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

    // Create the folder for local images (even if empty for now)
    const eventFolder = path.join(galleryDir, id);
    await fs.mkdir(eventFolder, { recursive: true });

    // Revalidate the gallery pages
    revalidatePath('/gallery');
    revalidatePath(`/gallery/${id}`);

    return { success: true };
  } catch (error: unknown) {
    console.error("Error adding gallery event:", error);
    return { error: error instanceof Error ? error.message : "Failed to add gallery event" };
  }
}
