'use client';

import { useState, useRef, useEffect, useCallback, useTransition } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';
import {
  ChevronDown,
  ChevronUp,
  Quote,
  ArrowUp,
  X,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import EventHero from '@/components/EventHero';
import VideoHero from '@/components/VideoHero';
import Footer from '@/components/Footer';
import EventReelSlide from '@/components/EventReelSlide';
import { requestGooglePhotosAccess } from '@/lib/gallery-actions';
import type { PublicGalleryEvent } from '@/lib/local-gallery';
import type { CheckinCategoryId } from '@/lib/checkin/categories';
import type { HomepageEvent } from '@/types/special-event';

const ERROR_KEYS: Record<string, string> = {
  invalid_password: 'gallery.passwordIncorrect',
  rate_limited: 'gallery.passwordRateLimited',
  not_configured: 'gallery.passwordNotConfigured',
  not_found: 'gallery.passwordNotConfigured',
};

interface HomeReelsExperienceProps {
  events: PublicGalleryEvent[];
  activeGathering: CheckinCategoryId | null;
  homepageEvent: HomepageEvent | null;
}

export default function HomeReelsExperience({ events, activeGathering, homepageEvent }: HomeReelsExperienceProps) {
  const { t, i18n } = useTranslation('common');
  const checkinHref = i18n.language === 'en' ? '/checkin?lang=en' : '/checkin';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  // Shared Google Photos password modal state
  const [modalEventId, setModalEventId] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalSections = events.length + 2; // Hero (0) + Events (1..N) + Welcome/Footer (N+1)

  const scrollToSection = useCallback(
    (targetIndex: number) => {
      const clamped = Math.max(0, Math.min(totalSections - 1, targetIndex));
      const el = sectionRefs.current[clamped];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [totalSections]
  );

  // Observe which snap section is currently in view
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.sectionIndex);
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
            }
          }
        }
      },
      { root, threshold: 0.55 }
    );

    sectionRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [events.length]);

  // Keyboard vertical navigation (ArrowUp / ArrowDown / PageUp / PageDown)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (modalEventId) {
        if (e.key === 'Escape') setModalEventId(null);
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToSection(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToSection(activeIndex - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, modalEventId, scrollToSection]);

  const handleRequestGooglePhotos = useCallback((eventId: string) => {
    setPasswordError(null);
    startTransition(async () => {
      const result = await requestGooglePhotosAccess(eventId);
      if (result.url) {
        window.open(result.url, '_blank', 'noopener,noreferrer');
      } else {
        setModalEventId(eventId);
      }
    });
  }, []);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalEventId) return;
    setPasswordError(null);
    const targetId = modalEventId;

    startTransition(async () => {
      const result = await requestGooglePhotosAccess(targetId, password);
      if (result.url) {
        setModalEventId(null);
        setPassword('');
        window.open(result.url, '_blank', 'noopener,noreferrer');
      } else {
        setPasswordError(t(ERROR_KEYS[result.error ?? 'invalid_password']));
      }
    });
  };

  const isOnReelSlide = activeIndex >= 1 && activeIndex <= events.length;
  // The hero and every reel sit on a full-bleed photo, so the navbar needs its
  // dark glass style there; only the final light screen uses the light navbar.
  const isOnPhotoScreen = activeIndex <= events.length;

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden">
      {/* Floating Navbar stays accessible across every snap screen */}
      <div className="fixed top-0 inset-x-0 z-50">
        <Navbar variant={isOnPhotoScreen ? 'dark' : 'light'} />
      </div>

      {/* Desktop Right-side Up / Down Snap Controls (positioned cleanly above action rail) */}
      <div className="hidden md:flex fixed right-8 lg:right-12 top-36 z-40 flex-col items-center gap-2.5">
        <button
          type="button"
          onClick={() => scrollToSection(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label={t('reels.prevEvent')}
          className={`h-10 w-10 rounded-full flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed ${
            isOnReelSlide
              ? 'bg-black/40 border-white/25 text-white hover:bg-white/25'
              : 'bg-white/80 border-sky-200 text-sky-800 hover:bg-white shadow-md'
          }`}
        >
          <ChevronUp className="h-5 w-5" />
        </button>

        <span
          className={`text-[11px] font-bold tracking-wider px-2.5 py-0.5 rounded-full backdrop-blur-md ${
            isOnReelSlide ? 'bg-black/40 text-white/90 border border-white/15' : 'bg-white/80 text-sky-900 shadow-sm'
          }`}
        >
          {activeIndex + 1}/{totalSections}
        </span>

        <button
          type="button"
          onClick={() => scrollToSection(activeIndex + 1)}
          disabled={activeIndex === totalSections - 1}
          aria-label={t('reels.nextEvent')}
          className={`h-10 w-10 rounded-full flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed ${
            isOnReelSlide
              ? 'bg-black/40 border-white/25 text-white hover:bg-white/25'
              : 'bg-white/80 border-sky-200 text-sky-800 hover:bg-white shadow-md'
          }`}
        >
          <ChevronDown className="h-5 w-5" />
        </button>
      </div>

      {/* Main Full-Screen Vertical Snap Container */}
      <main
        ref={containerRef}
        className="h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory scroll-smooth no-scrollbar"
      >
        {/* Screen 1: Existing Hero + Scroll-down prompt */}
        <div
          ref={(el) => {
            sectionRefs.current[0] = el;
          }}
          data-section-index={0}
          className="relative h-[100dvh] w-full snap-start snap-always overflow-hidden [&>section]:min-h-[100dvh] [&>section]:pt-16"
        >
          {homepageEvent?.slides ? (
            <VideoHero event={homepageEvent} activeGathering={activeGathering} checkinHref={checkinHref} />
          ) : homepageEvent ? (
            <EventHero event={homepageEvent} activeGathering={activeGathering} checkinHref={checkinHref} />
          ) : (
            <Hero activeGathering={activeGathering} checkinHref={checkinHref} />
          )}

          {events.length > 0 && (
            <button
              type="button"
              onClick={() => scrollToSection(1)}
              className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/30 text-white shadow-xl transition-all hover:scale-105 cursor-pointer group"
            >
              <span className="text-xs sm:text-sm font-medium tracking-wider drop-shadow">
                {t('reels.scrollPrompt')}
              </span>
              <ChevronDown className="h-4 w-4 animate-bounce text-sky-200" />
            </button>
          )}
        </div>

        {/* Screens 2..N: One dynamic photo-reel slide per Google Photos event */}
        {events.map((event, idx) => {
          const sectionIdx = idx + 1;
          return (
            <div
              key={event.id}
              ref={(el) => {
                sectionRefs.current[sectionIdx] = el;
              }}
              data-section-index={sectionIdx}
              className="h-[100dvh] w-full snap-start snap-always"
            >
              <EventReelSlide
                event={event}
                isActive={activeIndex === sectionIdx}
                shouldLoad={Math.abs(activeIndex - sectionIdx) <= 1}
                index={idx}
                totalEvents={events.length}
                onRequestGooglePhotos={handleRequestGooglePhotos}
              />
            </div>
          );
        })}

        {/* Final Screen: Pastor's Welcome + Quick Links + Footer */}
        <div
          ref={(el) => {
            sectionRefs.current[events.length + 1] = el;
          }}
          data-section-index={events.length + 1}
          className="min-h-[100dvh] w-full snap-start flex flex-col justify-between bg-gradient-to-b from-sky-50 via-white to-sky-50/70 pt-24"
        >
          {/* Pastor's Welcome Message */}
          <section className="py-12 sm:py-20 bg-white/40 backdrop-blur-sm">
            <div className="container mx-auto px-6 max-w-4xl text-center space-y-8 sm:space-y-10">
              <Quote className="h-8 w-8 sm:h-12 sm:w-12 text-sky-300 mx-auto opacity-50" />

              <div className="space-y-4 sm:space-y-6">
                <p className="text-lg sm:text-2xl md:text-3xl font-light leading-relaxed text-sky-900 italic">
                  {t('welcome.quote')}
                </p>
                <p className="text-base sm:text-xl md:text-2xl font-light leading-relaxed text-sky-800/80">
                  {t('welcome.invitation')}
                </p>
              </div>

              <div className="pt-4 sm:pt-6 flex flex-col items-center">
                <div className="h-px w-16 sm:w-20 bg-sky-200 mb-4 sm:mb-6" />
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="relative h-12 w-12 sm:h-16 sm:w-16 overflow-hidden rounded-full border-2 border-sky-100 shadow-sm">
                    <Image
                      src="/chunhai.png"
                      alt={t('welcome.signature')}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <p className="text-lg sm:text-2xl font-medium text-sky-600 tracking-widest uppercase">
                    {t('welcome.signature')}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Featured Sections Preview */}
          <section className="container mx-auto px-6 py-12 sm:py-20">
            <div className="grid gap-8 sm:gap-12 md:grid-cols-2 lg:grid-cols-4">
              <Link
                href="/updates"
                className="space-y-5 text-center group cursor-pointer p-6 sm:p-8 rounded-[2rem] hover:bg-white/70 transition-all border border-transparent hover:border-sky-100 hover:shadow-lg"
              >
                <div className="h-1.5 w-10 bg-sky-200 mx-auto transition-all group-hover:w-20 group-hover:bg-sky-400 rounded-full" />
                <h3 className="text-2xl sm:text-3xl font-light tracking-widest uppercase text-sky-900 transition-colors group-hover:text-primary">
                  {t('nav.updates')}
                </h3>
                <p className="text-sky-700/70 font-light leading-relaxed text-base">
                  {t('reels.updatesDesc')}
                </p>
                <div className="text-primary font-bold uppercase tracking-widest text-xs sm:text-sm">
                  {t('reels.viewUpdates')}
                </div>
              </Link>

              <Link
                href="/gallery"
                className="space-y-5 text-center group cursor-pointer p-6 sm:p-8 rounded-[2rem] hover:bg-white/70 transition-all border border-transparent hover:border-sky-100 hover:shadow-lg"
              >
                <div className="h-1.5 w-10 bg-sky-200 mx-auto transition-all group-hover:w-20 group-hover:bg-sky-400 rounded-full" />
                <h3 className="text-2xl sm:text-3xl font-light tracking-widest uppercase text-sky-900 transition-colors group-hover:text-primary">
                  {t('nav.gallery')}
                </h3>
                <p className="text-sky-700/70 font-light leading-relaxed text-base">
                  {t('reels.galleryDesc')}
                </p>
                <div className="text-primary font-bold uppercase tracking-widest text-xs sm:text-sm">
                  {t('reels.viewGallery')}
                </div>
              </Link>

              <Link
                href="/giving"
                className="space-y-5 text-center group cursor-pointer p-6 sm:p-8 rounded-[2rem] hover:bg-white/70 transition-all border border-transparent hover:border-sky-100 hover:shadow-lg"
              >
                <div className="h-1.5 w-10 bg-sky-200 mx-auto transition-all group-hover:w-20 group-hover:bg-sky-400 rounded-full" />
                <h3 className="text-2xl sm:text-3xl font-light tracking-widest uppercase text-sky-900 transition-colors group-hover:text-primary">
                  {t('nav.giving')}
                </h3>
                <p className="text-sky-700/70 font-light leading-relaxed text-base">
                  {t('reels.givingDesc')}
                </p>
                <div className="text-primary font-bold uppercase tracking-widest text-xs sm:text-sm">
                  {t('reels.supportNow')}
                </div>
              </Link>

              <Link
                href={checkinHref}
                className="space-y-5 text-center group cursor-pointer p-6 sm:p-8 rounded-[2rem] hover:bg-white/70 transition-all border border-transparent hover:border-sky-100 hover:shadow-lg"
              >
                <div className="h-1.5 w-10 bg-sky-200 mx-auto transition-all group-hover:w-20 group-hover:bg-sky-400 rounded-full" />
                <h3 className="text-2xl sm:text-3xl font-light tracking-widest uppercase text-sky-900 transition-colors group-hover:text-primary">
                  {t('hero.checkin')}
                </h3>
                <p className="text-sky-700/70 font-light leading-relaxed text-base">
                  {t('reels.checkinDesc')}
                </p>
                <div className="text-primary font-bold uppercase tracking-widest text-xs sm:text-sm">
                  {t('reels.checkinNow')}
                </div>
              </Link>
            </div>

            <div className="mt-12 flex justify-center">
              <button
                type="button"
                onClick={() => scrollToSection(0)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-sky-100 hover:bg-sky-200 text-sky-800 font-medium text-sm transition-all cursor-pointer"
              >
                <ArrowUp className="h-4 w-4" />
                {t('reels.backToTop')}
              </button>
            </div>
          </section>

          <Footer />
        </div>
      </main>

      {/* Shared Google Photos Password Gate Modal */}
      {modalEventId && (
        <div
          className="fixed inset-0 z-[120] bg-sky-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setModalEventId(null)}
        >
          <form
            onSubmit={handlePasswordSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[2rem] shadow-2xl p-8 md:p-10 max-w-sm w-full space-y-6 relative animate-in zoom-in-95 duration-200"
          >
            <button
              type="button"
              onClick={() => setModalEventId(null)}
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
  );
}
