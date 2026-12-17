'use client';

import { useState, useEffect, useCallback, useTransition } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Maximize2,
  Play,
  ExternalLink,
  Calendar,
  Images,
} from "lucide-react";
import type { PublicGalleryEvent } from "@/lib/local-gallery";
import EventReelSlide from "@/components/EventReelSlide";
import { requestGooglePhotosAccess } from "@/lib/gallery-actions";

const INITIAL_VISIBLE = 16;
const LOAD_MORE_STEP = 16;

const ERROR_KEYS: Record<string, string> = {
  invalid_password: 'gallery.passwordIncorrect',
  rate_limited: 'gallery.passwordRateLimited',
  not_configured: 'gallery.passwordNotConfigured',
  not_found: 'gallery.passwordNotConfigured',
};

function withGooglePhotoWidth(url: string, width: number): string {
  if (url.startsWith('https://lh3.googleusercontent.com/pw/') && !url.includes('=')) {
    return `${url}=w${width}`;
  }
  return url;
}

function samplePhotos(images: string[], maxCount: number): string[] {
  if (images.length <= maxCount) return images;
  const sampled: string[] = [];
  const step = (images.length - 1) / (maxCount - 1);
  for (let i = 0; i < maxCount; i++) {
    sampled.push(images[Math.round(i * step)]);
  }
  return sampled;
}

export default function GalleryDetailView({ event }: { event: PublicGalleryEvent }) {
  const { t, i18n } = useTranslation('common');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [showReel, setShowReel] = useState(false);

  // Password gate modal state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const langSuffix = i18n.language === 'en' ? 'en' : 'zh';
  const locale = i18n.language === 'en' ? 'en-US' : 'zh-TW';
  const title = (event[`title_${langSuffix}` as keyof PublicGalleryEvent] as string) || event.title_en;

  const formattedDate = event.date
    ? new Date(`${event.date}T00:00:00`).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  const images = event.images;
  const currentImages = images.slice(0, visibleCount);
  const hasMore = visibleCount < images.length;

  const handleNext = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (selectedIndex === null) return;
      setSelectedIndex((selectedIndex + 1) % images.length);
    },
    [selectedIndex, images.length]
  );

  const handlePrev = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (selectedIndex === null) return;
      setSelectedIndex((selectedIndex - 1 + images.length) % images.length);
    },
    [selectedIndex, images.length]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showPasswordModal) {
        if (e.key === 'Escape') setShowPasswordModal(false);
        return;
      }
      if (showReel) {
        if (e.key === 'Escape') setShowReel(false);
        return;
      }
      if (selectedIndex === null) return;
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'Escape') setSelectedIndex(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, showReel, showPasswordModal, handleNext, handlePrev]);

  const handleRequestGooglePhotos = useCallback(() => {
    setPasswordError(null);
    startTransition(async () => {
      const result = await requestGooglePhotosAccess(event.id);
      if (result.url) {
        window.open(result.url, '_blank', 'noopener,noreferrer');
      } else {
        setShowPasswordModal(true);
      }
    });
  }, [event.id]);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    startTransition(async () => {
      const result = await requestGooglePhotosAccess(event.id, password);
      if (result.url) {
        setShowPasswordModal(false);
        setPassword("");
        window.open(result.url, '_blank', 'noopener,noreferrer');
      } else {
        setPasswordError(t(ERROR_KEYS[result.error ?? 'invalid_password']));
      }
    });
  };

  const reelEvent: PublicGalleryEvent = {
    ...event,
    images: samplePhotos(images, 10).map((u) => withGooglePhotoWidth(u, 1440)),
    thumbnail: withGooglePhotoWidth(event.thumbnail, 1440),
  };

  return (
    <section className="flex-grow py-10 sm:py-14 px-4 sm:px-6">
      <div className="container mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-10">
          <Button
            asChild
            variant="link"
            className="mb-6 pl-0 text-sky-600 text-base sm:text-lg font-semibold hover:no-underline group/back"
          >
            <Link href="/gallery" className="flex items-center">
              <ChevronLeft className="mr-1.5 h-5 w-5 transition-transform group-hover/back:-translate-x-1" />
              {t('gallery.backToList')}
            </Link>
          </Button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-sky-100 pb-8">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-3 py-1 rounded-full bg-sky-100/80 text-sky-700 font-bold uppercase tracking-widest text-xs">
                  {t(`gallery.categories.${event.category}`)}
                </span>
                {formattedDate && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-slate-500 font-medium">
                    <Calendar className="h-4 w-4 text-sky-400" />
                    {formattedDate}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 text-sm text-slate-500 font-medium">
                  <Images className="h-4 w-4 text-sky-400" />
                  {t('gallery.photosCount', { count: images.length })}
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl font-light text-sky-950 leading-tight">
                {title}
              </h1>
            </div>

            {/* Action Buttons: Play Reel + Google Photos */}
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {images.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowReel(true)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-lg shadow-sky-200 transition-all hover:scale-105 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-white" />
                  {t('gallery.playReel')}
                </button>
              )}

              {event.hasGooglePhotosAlbum && (
                <button
                  type="button"
                  onClick={handleRequestGooglePhotos}
                  disabled={isPending}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-lg shadow-emerald-100 transition-all hover:scale-105 disabled:opacity-70 cursor-pointer"
                >
                  <ExternalLink className="h-4 w-4" />
                  {t('gallery.viewFullAlbum')} (Google Photos)
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Masonry Photo Grid (preserves natural landscape & portrait ratios) */}
        <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-5">
          {currentImages.map((src, index) => (
            <div
              key={`${src}-${index}`}
              className="relative break-inside-avoid mb-5 group cursor-zoom-in overflow-hidden rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 bg-sky-50"
              onClick={() => setSelectedIndex(index)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={withGooglePhotoWidth(src, 800)}
                alt={`${title} - ${index + 1}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-sky-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div className="h-11 w-11 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white shadow-lg">
                  <Maximize2 className="h-5 w-5" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Load More */}
        {hasMore && (
          <div className="mt-12 text-center">
            <Button
              onClick={() => setVisibleCount((prev) => prev + LOAD_MORE_STEP)}
              className="rounded-full px-10 py-6 text-base sm:text-lg font-semibold bg-sky-600 hover:bg-sky-700 shadow-lg hover:scale-105 transition-all cursor-pointer"
            >
              {t('gallery.loadMore')} ({t('gallery.remaining', { count: images.length - visibleCount })})
            </Button>
          </div>
        )}

        {/* Fixed Full-Screen High-Res Lightbox */}
        {selectedIndex !== null && (
          <div
            className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-4 md:p-10 animate-in fade-in duration-200"
            onClick={() => setSelectedIndex(null)}
          >
            <Button
              type="button"
              className="fixed top-6 right-6 rounded-full bg-white/10 hover:bg-white/25 text-white border border-white/15 h-11 w-11 z-[110] cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIndex(null);
              }}
            >
              <X className="h-5 w-5" />
            </Button>

            {images.length > 1 && (
              <>
                <Button
                  type="button"
                  className="fixed left-3 md:left-8 top-1/2 -translate-y-1/2 rounded-full bg-white/10 hover:bg-white/25 text-white border border-white/15 h-12 w-12 md:h-14 md:w-14 z-[110] cursor-pointer"
                  onClick={handlePrev}
                >
                  <ChevronLeft className="h-7 w-7" />
                </Button>
                <Button
                  type="button"
                  className="fixed right-3 md:right-8 top-1/2 -translate-y-1/2 rounded-full bg-white/10 hover:bg-white/25 text-white border border-white/15 h-12 w-12 md:h-14 md:w-14 z-[110] cursor-pointer"
                  onClick={handleNext}
                >
                  <ChevronRight className="h-7 w-7" />
                </Button>
              </>
            )}

            <div
              className="flex flex-col items-center justify-center max-w-[92vw] max-h-[92vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={withGooglePhotoWidth(images[selectedIndex], 1600)}
                alt={`${title} - ${selectedIndex + 1}`}
                referrerPolicy="no-referrer"
                className="max-h-[80vh] max-w-[90vw] w-auto h-auto object-contain rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200"
              />
              <div className="mt-5 text-center space-y-1">
                <p className="text-white text-base sm:text-lg font-medium tracking-wide">
                  {title}
                </p>
                <p className="text-white/50 text-xs font-bold tracking-[0.25em]">
                  {selectedIndex + 1} / {images.length}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Full-Screen Memory Reel Modal */}
        {showReel && (
          <div className="fixed inset-0 z-[100] bg-slate-950 animate-in fade-in duration-200">
            <button
              type="button"
              onClick={() => setShowReel(false)}
              className="fixed top-5 left-5 z-[110] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/25 text-white text-sm font-semibold shadow-xl transition-all cursor-pointer"
            >
              <X className="h-4 w-4" />
              {t('gallery.closeReel')}
            </button>

            <EventReelSlide
              event={reelEvent}
              isActive={true}
              shouldLoad={true}
              index={0}
              totalEvents={1}
              onRequestGooglePhotos={handleRequestGooglePhotos}
            />
          </div>
        )}

        {/* Password Gate Modal */}
        {showPasswordModal && (
          <div
            className="fixed inset-0 z-[120] bg-sky-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={() => setShowPasswordModal(false)}
          >
            <form
              onSubmit={handlePasswordSubmit}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[2rem] shadow-2xl p-8 md:p-10 max-w-sm w-full space-y-6 relative animate-in zoom-in-95 duration-200"
            >
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="absolute top-6 right-6 text-sky-300 hover:text-sky-600 transition-colors cursor-pointer"
              >
                <X className="h-6 w-6" />
              </button>

              <p className="text-xl font-bold text-sky-950 text-center pr-6">
                {t('gallery.passwordPrompt')}
              </p>

              <input
                type="text"
                autoFocus
                maxLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('gallery.passwordPlaceholder') || 'Password'}
                className="w-full text-center text-2xl tracking-[0.3em] font-bold py-4 rounded-2xl border-2 border-sky-100 focus:border-sky-400 outline-none transition-colors text-sky-950"
              />

              {passwordError && (
                <p className="text-red-500 text-sm text-center">{passwordError}</p>
              )}

              <button
                type="submit"
                disabled={isPending || password.length === 0}
                className="w-full py-4 text-lg font-bold rounded-full bg-sky-600 hover:bg-sky-700 text-white transition-all disabled:opacity-50 cursor-pointer"
              >
                {t('gallery.passwordSubmit') || 'Submit'}
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
