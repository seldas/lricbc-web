'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import {
  Play,
  Pause,
  Images,
  ExternalLink,
  Share2,
  Check,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Newspaper,
  Heart,
} from 'lucide-react';
import type { PublicGalleryEvent } from '@/lib/local-gallery';

const SLIDE_DURATION_MS = 4200;
const TICK_MS = 50;

const CATEGORY_BADGE_COLORS: Record<string, string> = {
  holiday: 'bg-emerald-500/80 text-white border-emerald-300/40',
  worship: 'bg-sky-500/80 text-white border-sky-300/40',
  fellowship: 'bg-amber-500/80 text-white border-amber-300/40',
  others: 'bg-slate-600/80 text-white border-slate-300/40',
};

interface EventReelSlideProps {
  event: PublicGalleryEvent;
  isActive: boolean;
  shouldLoad: boolean;
  index: number;
  totalEvents: number;
  onRequestGooglePhotos: (eventId: string) => void;
}

export default function EventReelSlide({
  event,
  isActive,
  shouldLoad,
  index,
  totalEvents,
  onRequestGooglePhotos,
}: EventReelSlideProps) {
  const { t, i18n } = useTranslation('common');
  const rawPhotos = event.images.length > 0 ? event.images : [event.thumbnail];

  // Fallback map: if a =w1440 URL fails once, fall back to its base URL before skipping
  const [fallbackUrls, setFallbackUrls] = useState<Record<string, string>>({});
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  // Automatically detected orientation per photo URL (populated onLoad, including during preload)
  const [orientations, setOrientations] = useState<Record<string, 'portrait' | 'landscape'>>({});

  const resolvedPhotos = rawPhotos
    .map((url) => fallbackUrls[url] ?? url)
    .filter((url) => !failedUrls.has(url));
  const safePhotos = resolvedPhotos.length > 0 ? resolvedPhotos : [event.thumbnail];

  const [slideState, setSlideState] = useState<{
    index: number;
    prevIndex: number | null;
    transitionKey: number;
  }>({ index: 0, prevIndex: null, transitionKey: 0 });
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPauseBadge, setShowPauseBadge] = useState(false);
  const [prevIsActive, setPrevIsActive] = useState(isActive);
  const badgeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsedMsRef = useRef(0);

  const safeIndex = slideState.index % safePhotos.length;

  // Reset progress and pause state when slide becomes inactive
  if (prevIsActive !== isActive) {
    setPrevIsActive(isActive);
    if (!isActive) {
      setProgress(0);
      setIsPaused(false);
    }
  }

  const langSuffix = i18n.language === 'en' ? 'en' : 'zh';
  const title = (event[`title_${langSuffix}` as keyof PublicGalleryEvent] as string) || event.title_en;

  const formattedDate = event.date
    ? new Date(`${event.date}T00:00:00`).toLocaleDateString(
        i18n.language === 'en' ? 'en-US' : 'zh-TW',
        { year: 'numeric', month: 'short', day: 'numeric' }
      )
    : '';

  const advanceBy = useCallback(
    (delta: number) => {
      elapsedMsRef.current = 0;
      setProgress(0);
      setSlideState((prev) => {
        const curSafe = prev.index % safePhotos.length;
        const target = ((curSafe + delta) % safePhotos.length + safePhotos.length) % safePhotos.length;
        if (target === curSafe) return prev;
        return {
          index: target,
          prevIndex: curSafe,
          transitionKey: prev.transitionKey + 1,
        };
      });
    },
    [safePhotos.length]
  );

  const goToNextPhoto = useCallback(() => {
    advanceBy(1);
  }, [advanceBy]);

  const goToPrevPhoto = useCallback(() => {
    advanceBy(-1);
  }, [advanceBy]);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
    setShowPauseBadge(true);
    if (badgeTimeoutRef.current) clearTimeout(badgeTimeoutRef.current);
    badgeTimeoutRef.current = setTimeout(() => setShowPauseBadge(false), 700);
  }, []);

  const handleImageLoad = (url: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const detected: 'portrait' | 'landscape' =
      naturalHeight / naturalWidth > 1.05 ? 'portrait' : 'landscape';
    setOrientations((prev) => (prev[url] === detected ? prev : { ...prev, [url]: detected }));
  };

  const handleImageError = (originalUrl: string, currentUrl: string) => {
    // First failure on a resized URL -> retry once with base URL
    if (currentUrl.includes('=w') && !fallbackUrls[originalUrl]) {
      const baseUrl = currentUrl.split('=')[0];
      setFallbackUrls((prev) => ({ ...prev, [originalUrl]: baseUrl }));
      return;
    }
    setFailedUrls((prev) => {
      if (prev.has(currentUrl)) return prev;
      const next = new Set(prev);
      next.add(currentUrl);
      return next;
    });
  };

  // Smooth progress & auto-advance timer while active and not paused
  useEffect(() => {
    if (!isActive) {
      elapsedMsRef.current = 0;
      return;
    }
    if (isPaused || safePhotos.length <= 1) return;

    const timer = setInterval(() => {
      elapsedMsRef.current += TICK_MS;
      if (elapsedMsRef.current >= SLIDE_DURATION_MS) {
        elapsedMsRef.current = 0;
        setProgress(0);
        setSlideState((prev) => {
          const curSafe = prev.index % safePhotos.length;
          const next = (curSafe + 1) % safePhotos.length;
          return {
            index: next,
            prevIndex: curSafe,
            transitionKey: prev.transitionKey + 1,
          };
        });
      } else {
        setProgress((elapsedMsRef.current / SLIDE_DURATION_MS) * 100);
      }
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [isActive, isPaused, safePhotos.length]);

  // Keyboard shortcuts for active slide (Left/Right photo, Space pause)
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToNextPhoto();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPrevPhoto();
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, goToNextPhoto, goToPrevPhoto, togglePause]);

  useEffect(() => {
    return () => {
      if (badgeTimeoutRef.current) clearTimeout(badgeTimeoutRef.current);
    };
  }, []);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/gallery/${event.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url: shareUrl });
        return;
      }
    } catch {
      // Fallback to clipboard if user cancels or share fails
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors in insecure contexts
    }
  };

  const nextIndex = (safeIndex + 1) % safePhotos.length;
  const safePrevIndex =
    slideState.prevIndex !== null &&
    slideState.prevIndex < safePhotos.length &&
    slideState.prevIndex !== safeIndex
      ? slideState.prevIndex
      : null;

  return (
    <section
      className="relative h-[100dvh] w-full snap-start snap-always overflow-hidden bg-slate-950 select-none"
      aria-label={title}
    >
      {/* Full-bleed immersive photos with true crossfade (prev stays underneath while current fades in) */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        {shouldLoad &&
          safePhotos.map((src, idx) => {
            const isCurrent = idx === safeIndex;
            const isPrev = idx === safePrevIndex;
            const isNext = isActive && safePhotos.length > 1 && idx === nextIndex;

            if (!isCurrent && !isPrev && !isNext) return null;

            const originalUrl = rawPhotos.find((u) => (fallbackUrls[u] ?? u) === src) ?? src;

            // Layering:
            // - Prev photo sits solid at z-[1] so there is NEVER a dark flash during transition
            // - Current photo fades in smoothly on top at z-[2]
            // - Next photo preloads invisibly at z-0
            let layerClass = 'z-0 opacity-0 pointer-events-none';
            if (isPrev) {
              layerClass = 'z-[1] opacity-100';
            }
            if (isCurrent) {
              layerClass =
                safePrevIndex !== null
                  ? 'z-[2] animate-reel-fade-in'
                  : 'z-[2] opacity-100';
            }

            const isPortrait = orientations[src] === 'portrait';
            const kenBurnsClass = `${
              isCurrent && isActive ? `animate-kenburns-${idx % 4}` : 'scale-105'
            } ${isPaused ? 'animation-paused' : ''}`;

            return (
              <div
                key={`${event.id}-${idx}-${isCurrent ? slideState.transitionKey : 'bg'}`}
                className={`absolute inset-0 overflow-hidden ${layerClass}`}
              >
                {isPortrait ? (
                  <>
                    {/* Portrait photo on desktop: Douyin/TikTok-style ambient blurred backdrop + crisp full portrait foreground.
                        On mobile (< md), portrait photos naturally fill the screen edge-to-edge. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      decoding="async"
                      className="hidden md:block absolute inset-0 h-full w-full object-cover scale-125 blur-2xl brightness-[0.42]"
                    />
                    <div className="relative h-full w-full md:flex md:items-center md:justify-center md:px-16 md:pt-24 md:pb-10">
                      <div className="relative h-full w-full md:w-fit md:max-w-[78vw] overflow-hidden md:rounded-3xl md:shadow-[0_25px_80px_rgba(0,0,0,0.75)] md:ring-1 md:ring-white/20">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`${title} - ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          loading="eager"
                          decoding="async"
                          onLoad={(e) => handleImageLoad(src, e)}
                          onError={() => handleImageError(originalUrl, src)}
                          className={`h-full w-full md:w-auto md:max-h-full object-cover md:object-contain ${kenBurnsClass}`}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  /* Landscape photo: full-bleed immersive widescreen */
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={src}
                    alt={`${title} - ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="async"
                    onLoad={(e) => handleImageLoad(src, e)}
                    onError={() => handleImageError(originalUrl, src)}
                    className={`h-full w-full object-cover ${kenBurnsClass}`}
                  />
                )}
              </div>
            );
          })}
      </div>

      {/* Top & Bottom cinematic readability gradients */}
      <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-black/70 via-black/30 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-black/85 via-black/45 to-transparent z-10 pointer-events-none" />

      {/* Story-style segmented progress bars below floating Navbar */}
      <div className="absolute top-[5.25rem] inset-x-4 md:inset-x-10 lg:inset-x-16 z-20 flex gap-2 pointer-events-none">
        {safePhotos.map((_, idx) => {
          let width = '0%';
          if (idx < safeIndex) width = '100%';
          else if (idx === safeIndex) width = safePhotos.length === 1 ? '100%' : `${progress}%`;

          return (
            <div
              key={idx}
              className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden backdrop-blur-sm"
            >
              <div
                className="h-full bg-white rounded-full transition-[width] duration-75 ease-linear"
                style={{ width }}
              />
            </div>
          );
        })}
      </div>

      {/* Event counter pill at top-right */}
      <div className="absolute top-[6.25rem] right-4 md:right-10 lg:right-16 z-20 flex items-center gap-2 pointer-events-none">
        <span className="px-3 py-1 rounded-full bg-black/40 backdrop-blur-md text-xs font-semibold text-white/90 tracking-wider border border-white/15">
          {index + 1} / {totalEvents}
        </span>
      </div>

      {/* Interactive Tap Zones (Left: Prev Photo, Center: Pause/Play, Right: Next Photo) */}
      <div className="absolute inset-0 z-10 flex">
        <button
          type="button"
          aria-label="Previous photo"
          onClick={goToPrevPhoto}
          className="w-[26%] h-full cursor-pointer focus:outline-none group flex items-center justify-start pl-4 md:pl-8"
        >
          <span className="hidden md:flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white/90 opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-md border border-white/20">
            <ChevronLeft className="h-6 w-6" />
          </span>
        </button>
        <button
          type="button"
          aria-label={isPaused ? t('reels.play') : t('reels.pause')}
          onClick={togglePause}
          className="w-[48%] h-full cursor-pointer focus:outline-none flex items-center justify-center"
        >
          {(showPauseBadge || isPaused) && (
            <div className="h-16 w-16 md:h-20 md:w-20 rounded-full bg-black/45 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-2xl animate-in zoom-in-75 fade-in duration-150">
              {isPaused ? (
                <Play className="h-7 w-7 md:h-9 md:w-9 fill-white translate-x-0.5" />
              ) : (
                <Pause className="h-7 w-7 md:h-9 md:w-9 fill-white" />
              )}
            </div>
          )}
        </button>
        <button
          type="button"
          aria-label="Next photo"
          onClick={goToNextPhoto}
          className="w-[26%] h-full cursor-pointer focus:outline-none group flex items-center justify-end pr-4 md:pr-24"
        >
          <span className="hidden md:flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white/90 opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-md border border-white/20">
            <ChevronRight className="h-6 w-6" />
          </span>
        </button>
      </div>

      {/* Bottom-left Event Metadata & Primary CTA */}
      <div className="absolute bottom-8 md:bottom-12 left-4 md:left-10 lg:left-16 right-20 md:right-36 max-w-2xl z-20 space-y-3 md:space-y-4 text-white">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-widest border backdrop-blur-md ${
              CATEGORY_BADGE_COLORS[event.category] || CATEGORY_BADGE_COLORS.others
            }`}
          >
            {t(`gallery.categories.${event.category}`)}
          </span>
          {formattedDate && (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-xs md:text-sm font-medium text-white/90">
              <Calendar className="h-3.5 w-3.5 text-sky-300" />
              {formattedDate}
            </span>
          )}
        </div>

        <h2 className="text-2xl sm:text-4xl md:text-5xl font-semibold leading-tight tracking-tight drop-shadow-lg">
          {title}
        </h2>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href={`/gallery/${event.id}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 md:px-6 md:py-3 rounded-full bg-white text-sky-950 font-semibold text-xs sm:text-sm md:text-base shadow-xl hover:bg-sky-50 transition-all hover:scale-105 active:scale-95"
          >
            <Images className="h-4 w-4 md:h-5 md:w-5 text-sky-600" />
            {t('reels.viewAlbum')}
          </Link>

          {event.hasGooglePhotosAlbum && (
            <button
              type="button"
              onClick={() => onRequestGooglePhotos(event.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 md:px-6 md:py-3 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/30 text-white font-medium text-xs sm:text-sm md:text-base transition-all hover:scale-105 active:scale-95 cursor-pointer"
            >
              <ExternalLink className="h-4 w-4 md:h-5 md:w-5 text-emerald-300" />
              {t('reels.googlePhotos')}
            </button>
          )}
        </div>

        <p className="text-xs text-white/65 tracking-wide">
          {t('reels.tapHint')} · {safeIndex + 1}/{safePhotos.length}
        </p>
      </div>

      {/* Right-side Floating Action Rail (Reels Style) */}
      <div className="absolute bottom-8 md:bottom-12 right-3 md:right-8 lg:right-12 z-20 flex flex-col items-center gap-4 text-white">
        <button
          type="button"
          onClick={togglePause}
          className="flex flex-col items-center gap-1 group cursor-pointer"
          aria-label={isPaused ? t('reels.play') : t('reels.pause')}
        >
          <div className="h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:bg-white/25 transition-all group-hover:scale-110">
            {isPaused ? <Play className="h-5 w-5 fill-white translate-x-0.5" /> : <Pause className="h-5 w-5" />}
          </div>
          <span className="text-[10px] md:text-xs font-medium text-white/85 drop-shadow">
            {isPaused ? t('reels.play') : t('reels.pause')}
          </span>
        </button>

        <Link
          href={`/gallery/${event.id}`}
          className="flex flex-col items-center gap-1 group"
        >
          <div className="h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:bg-sky-500/80 transition-all group-hover:scale-110">
            <Images className="h-5 w-5" />
          </div>
          <span className="text-[10px] md:text-xs font-medium text-white/85 drop-shadow">
            {t('nav.gallery')}
          </span>
        </Link>

        <button
          type="button"
          onClick={handleShare}
          className="flex flex-col items-center gap-1 group cursor-pointer"
        >
          <div className="h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:bg-white/25 transition-all group-hover:scale-110">
            {copied ? <Check className="h-5 w-5 text-emerald-300" /> : <Share2 className="h-5 w-5" />}
          </div>
          <span className="text-[10px] md:text-xs font-medium text-white/85 drop-shadow">
            {copied ? t('reels.copied') : t('reels.share')}
          </span>
        </button>

        <Link
          href="/updates"
          className="flex flex-col items-center gap-1 group"
        >
          <div className="h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:bg-sky-500/80 transition-all group-hover:scale-110">
            <Newspaper className="h-5 w-5" />
          </div>
          <span className="text-[10px] md:text-xs font-medium text-white/85 drop-shadow">
            {t('nav.updates')}
          </span>
        </Link>

        <Link
          href="/giving"
          className="flex flex-col items-center gap-1 group"
        >
          <div className="h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:bg-rose-500/80 transition-all group-hover:scale-110">
            <Heart className="h-5 w-5" />
          </div>
          <span className="text-[10px] md:text-xs font-medium text-white/85 drop-shadow">
            {t('nav.giving')}
          </span>
        </Link>
      </div>
    </section>
  );
}
