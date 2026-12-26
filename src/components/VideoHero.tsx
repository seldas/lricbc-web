'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import Image from 'next/image';
import { CalendarDays, Play } from 'lucide-react';
import { CHECKIN_CATEGORIES, type CheckinCategoryId } from '@/lib/checkin/categories';
import type { HomepageEvent } from '@/types/special-event';

const TITLE_FONT = '"Noto Serif SC", "Source Han Serif SC", "Songti SC", STSong, SimSun, Georgia, serif';
const SLIDE_MS = 5000; // for slides without a playing clip

interface VideoHeroProps {
  event: HomepageEvent;
  activeGathering?: CheckinCategoryId | null;
  checkinHref?: string;
}

// The homepage's first screen for an event built around a video: moments from
// it fade into each other, each with one line of text, and the main button
// opens the full video. Used when the event's `homepage:` block has `slides`.
export default function VideoHero({ event, activeGathering = null, checkinHref = '/checkin' }: VideoHeroProps) {
  const { t, i18n } = useTranslation('common');
  const isEn = i18n.language === 'en';
  const slides = event.slides ?? [];
  const slideCount = slides.length;
  const [index, setIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const clipRefs = useRef<(HTMLVideoElement | null)[]>([]);

  // A clip plays to its end before the next slide. The timer covers slides
  // without a clip, and clips that can't load or get stuck. Clips load one at a
  // time, when their slide comes up; until then the slide's image shows.
  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const advance = autoPlay && slideCount > 1 && !reducedMotion;
    const next = () => setIndex((i) => (i + 1) % slideCount);

    let timer: ReturnType<typeof setTimeout> | undefined;
    const stopTimer = () => clearTimeout(timer);
    const startTimer = () => {
      stopTimer();
      if (advance) timer = setTimeout(next, SLIDE_MS);
    };
    startTimer();

    clipRefs.current.forEach((video, i) => {
      if (i !== index) video?.pause();
    });
    const video = clipRefs.current[index];
    if (!video || reducedMotion || connection?.saveData) return stopTimer;

    // A slide the visitor picked stays, so its clip repeats.
    video.loop = !advance;
    video.addEventListener('playing', stopTimer);
    video.addEventListener('waiting', startTimer);
    video.addEventListener('ended', next);
    if (!video.src) video.src = video.dataset.src ?? '';
    if (video.paused) video.currentTime = 0;
    video.play().catch(() => {});

    return () => {
      stopTimer();
      video.removeEventListener('playing', stopTimer);
      video.removeEventListener('waiting', startTimer);
      video.removeEventListener('ended', next);
    };
  }, [index, autoPlay, slideCount]);

  const gathering = CHECKIN_CATEGORIES.find((c) => c.id === activeGathering);
  const checkinLabel = gathering
    ? t('hero.checkinNow', { name: isEn ? gathering.en : gathering.zh })
    : t('hero.checkin');

  const title = isEn ? event.title_en : event.title_zh;
  const otherTitle = isEn ? event.title_zh : event.title_en;
  const subtitle = isEn ? event.subtitle_en : event.subtitle_zh;
  const when = isEn ? event.when_en : event.when_zh;
  const bg = event.background;

  const buttonClass =
    'inline-flex items-center justify-center gap-2 rounded-full border-2 px-6 py-2.5 md:px-9 md:py-4 text-base md:text-xl font-bold transition-transform hover:scale-105';

  return (
    <section className="relative h-full overflow-hidden" style={{ backgroundColor: bg, color: event.text }}>
      {/* Phones: picture on top, text below. Wider screens: picture on the right. */}
      <div className="absolute inset-x-0 top-16 h-[56%] md:bottom-0 md:left-[26%] md:h-auto">
        {slides.map((slide, i) => (
          <div
            key={slide.image}
            className={`absolute inset-0 transition-opacity duration-1000 ${i === index ? 'opacity-100' : 'opacity-0'}`}
          >
            <Image
              src={slide.image}
              alt=""
              fill
              unoptimized
              priority={i === 0}
              className={`origin-top object-cover object-top ${slide.clip ? '' : 'motion-safe:animate-subtle-zoom'}`}
            />
            {slide.clip && (
              <video
                ref={(el) => {
                  clipRefs.current[i] = el;
                }}
                data-src={slide.clip}
                muted
                playsInline
                preload="none"
                aria-hidden
                tabIndex={-1}
                onPlaying={(e) => {
                  e.currentTarget.style.opacity = '1';
                }}
                className="absolute inset-0 h-full w-full object-cover object-top opacity-0 transition-opacity duration-500"
              />
            )}
          </div>
        ))}
        {/* The lower fade also hides subtitles burned into the video. */}
        <div
          className="absolute inset-0"
          style={{ background: `linear-gradient(to top, ${bg} 14%, color-mix(in srgb, ${bg} 80%, transparent) 22%, transparent 45%)` }}
        />
        <div
          className="absolute inset-0 hidden md:block"
          style={{ background: `linear-gradient(to right, ${bg}, transparent 45%)` }}
        />
        <div
          className="absolute inset-x-0 top-0 h-12"
          style={{ background: `linear-gradient(to bottom, ${bg}, transparent)` }}
        />
      </div>

      <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-6 pb-28 text-center md:justify-center md:px-24 md:pb-16 md:text-left">
        <div className="md:max-w-[55%]">
          {subtitle && (
            <p className="text-lg font-bold tracking-widest md:text-3xl" style={{ color: event.accent }}>
              {subtitle}
            </p>
          )}
          <h1
            className="mt-1 text-5xl font-black leading-tight md:mt-3 md:text-7xl lg:text-8xl"
            style={{ fontFamily: TITLE_FONT }}
          >
            {title}
            <span className="ml-4 text-2xl font-bold opacity-80 md:text-4xl">{otherTitle}</span>
          </h1>

          {/* All lines share one grid cell, so the layout never jumps. */}
          <div className="mt-3 grid md:mt-8">
            {slides.map((slide, i) => (
              <p
                key={slide.image}
                aria-hidden={i !== index}
                className={`col-start-1 row-start-1 whitespace-pre-line text-balance text-lg leading-relaxed transition-opacity duration-1000 md:text-3xl ${
                  i === index ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {isEn ? slide.text_en : slide.text_zh}
              </p>
            ))}
          </div>

          {slides.length > 1 && (
            <div className="mt-2 flex justify-center md:mt-5 md:justify-start">
              {slides.map((slide, i) => (
                <button
                  key={slide.image}
                  type="button"
                  aria-label={`${i + 1} / ${slides.length}`}
                  aria-current={i === index}
                  onClick={() => {
                    setAutoPlay(false);
                    setIndex(i);
                  }}
                  className="cursor-pointer px-1 py-3"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all ${i === index ? 'w-8' : 'w-4 opacity-40'}`}
                    style={{ backgroundColor: event.accent }}
                  />
                </button>
              ))}
            </div>
          )}

          <div className="mt-2 flex flex-wrap justify-center gap-3 md:mt-6 md:justify-start md:gap-4">
            {event.watch_url && (
              <a
                href={event.watch_url}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass}
                style={{ backgroundColor: event.accent, borderColor: event.accent, color: bg }}
              >
                <Play className="h-5 w-5 fill-current" aria-hidden />
                {t('hero.watchVideo')}
                {event.watch_length && <span className="font-normal">{event.watch_length}</span>}
              </a>
            )}
            <Link
              href={checkinHref}
              className={buttonClass}
              style={
                gathering
                  ? { backgroundColor: event.text, borderColor: event.text, color: bg }
                  : { borderColor: event.accent, color: event.accent }
              }
            >
              {checkinLabel}
            </Link>
          </div>

          {when && (
            <p className="mt-3 flex items-center justify-center gap-2 text-sm md:mt-8 md:justify-start md:text-lg">
              <CalendarDays className="h-4 w-4 shrink-0 md:h-5 md:w-5" style={{ color: event.accent }} aria-hidden />
              {when}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
