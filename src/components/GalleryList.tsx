'use client';

import { useState, useMemo, useCallback, useTransition, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search, Calendar, Play, Images, X, Sparkles, ArrowRight } from "lucide-react";
import type { PublicGalleryEvent } from "@/lib/local-gallery";
import EventReelSlide from "@/components/EventReelSlide";
import { requestGooglePhotosAccess } from "@/lib/gallery-actions";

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

export default function GalleryList({ initialEvents }: { initialEvents: PublicGalleryEvent[] }) {
  const { t, i18n } = useTranslation('common');
  const [filter, setFilter] = useState<'all' | string>('all');
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Full-screen Memory Reel modal state
  const [reelEvent, setReelEvent] = useState<PublicGalleryEvent | null>(null);

  // Shared Google Photos password modal state (used from inside Reel modal)
  const [modalEventId, setModalEventId] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const langSuffix = i18n.language === 'en' ? 'en' : 'zh';
  const locale = i18n.language === 'en' ? 'en-US' : 'zh-TW';

  const getTitle = (event: PublicGalleryEvent) =>
    (event[`title_${langSuffix}` as keyof PublicGalleryEvent] as string) || event.title_en;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  // Close Reel modal on Escape
  useEffect(() => {
    if (!reelEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modalEventId) setModalEventId(null);
        else setReelEvent(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reelEvent, modalEventId]);

  const openReel = useCallback((event: PublicGalleryEvent) => {
    const sampled = samplePhotos(event.images, 8).map((u) => withGooglePhotoWidth(u, 1440));
    setReelEvent({
      ...event,
      thumbnail: sampled[0] || withGooglePhotoWidth(event.thumbnail, 1440),
      images: sampled.length > 0 ? sampled : [withGooglePhotoWidth(event.thumbnail, 1440)],
    });
  }, []);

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
        setPassword("");
        window.open(result.url, '_blank', 'noopener,noreferrer');
      } else {
        setPasswordError(t(ERROR_KEYS[result.error ?? 'invalid_password']));
      }
    });
  };

  // Extract all available years from events
  const years = useMemo(() => {
    const y = new Set<string>();
    initialEvents.forEach((e) => {
      if (e.date) {
        y.add(new Date(`${e.date}T00:00:00`).getFullYear().toString());
      }
    });
    return Array.from(y).sort((a, b) => b.localeCompare(a));
  }, [initialEvents]);

  const filteredEvents = useMemo(() => {
    return initialEvents.filter((event) => {
      const matchesCategory = filter === 'all' || event.category === filter;
      const eventYear = event.date
        ? new Date(`${event.date}T00:00:00`).getFullYear().toString()
        : '';
      const matchesYear = selectedYear === 'all' || eventYear === selectedYear;

      const query = searchQuery.toLowerCase();
      const titleZh = (event.title_zh || '').toLowerCase();
      const titleEn = (event.title_en || '').toLowerCase();
      const matchesSearch = !searchQuery || titleZh.includes(query) || titleEn.includes(query);

      return matchesCategory && matchesYear && matchesSearch;
    });
  }, [initialEvents, filter, searchQuery, selectedYear]);

  const isDefaultView = filter === 'all' && selectedYear === 'all' && !searchQuery;
  const featuredEvent = isDefaultView && filteredEvents.length > 0 ? filteredEvents[0] : null;
  const gridEvents = featuredEvent ? filteredEvents.slice(1) : filteredEvents;

  // Group remaining events by year (descending)
  const groupedByYear = useMemo(() => {
    const map = new Map<string, PublicGalleryEvent[]>();
    gridEvents.forEach((event) => {
      const yr = event.date
        ? new Date(`${event.date}T00:00:00`).getFullYear().toString()
        : 'Other';
      const list = map.get(yr) ?? [];
      list.push(event);
      map.set(yr, list);
    });
    return Array.from(map.entries()).sort(([a], [b]) => b.localeCompare(a));
  }, [gridEvents]);

  const categories = ['all', 'fellowship', 'holiday', 'worship', 'others'];

  const categoryBadgeStyles: Record<string, string> = {
    fellowship: "text-amber-700 bg-amber-50 border-amber-200/70",
    holiday: "text-emerald-700 bg-emerald-50 border-emerald-200/70",
    worship: "text-sky-700 bg-sky-50 border-sky-200/70",
    others: "text-slate-600 bg-slate-100 border-slate-200/70",
  };

  return (
    <>
      {/* Compact Header */}
      <section className="bg-gradient-to-b from-sky-100/70 via-sky-50/40 to-transparent pt-8 pb-6 border-b border-sky-100/80">
        <div className="container mx-auto px-6 max-w-7xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/70 backdrop-blur-md rounded-full border border-sky-200/70">
                <span className="h-1.5 w-1.5 bg-sky-500 rounded-full" />
                <span className="text-[11px] font-bold uppercase tracking-widest text-sky-800">
                  {t('gallery.albumsCount', { count: initialEvents.length })}
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-light tracking-tight text-sky-950">
                {t('gallery.title')}
              </h1>
              <p className="text-sm sm:text-base font-light text-sky-700/80 italic max-w-2xl">
                {t('gallery.quote')} — <span className="not-italic font-semibold text-sky-600/80">{t('gallery.quoteVerse')}</span>
              </p>
            </div>
          </div>

          {/* Compact Single-Row Filter Toolbar */}
          <div className="mt-6 flex flex-col lg:flex-row items-stretch lg:items-center gap-3 bg-white/80 backdrop-blur-xl p-3 rounded-2xl border border-sky-100 shadow-sm">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-sky-400" />
              <Input
                placeholder={t('gallery.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-9 h-10 text-sm rounded-xl border-sky-100 bg-sky-50/40 focus-visible:bg-white focus-visible:ring-sky-200"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 hover:bg-sky-100 rounded-full transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 text-sky-500" />
                </button>
              )}
            </div>

            {/* Year Selector */}
            <div className="flex items-center bg-sky-50/80 px-3 h-10 rounded-xl border border-sky-100 shrink-0">
              <Calendar className="mr-2 h-4 w-4 text-sky-500" />
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="bg-transparent text-sky-900 font-semibold text-xs sm:text-sm outline-none cursor-pointer pr-1"
              >
                <option value="all">{t('gallery.allYears')}</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {categories.map((cat) => (
                <Button
                  key={cat}
                  variant={filter === cat ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setFilter(cat)}
                  className={`rounded-xl px-3.5 h-9 text-xs font-semibold tracking-wide transition-all shrink-0 cursor-pointer ${
                    filter === cat
                      ? "bg-sky-600 text-white shadow-sm hover:bg-sky-700"
                      : "text-sky-900/70 hover:bg-sky-50 hover:text-sky-700"
                  }`}
                >
                  {t(`gallery.categories.${cat}`)}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="container mx-auto px-6 py-8 sm:py-10 max-w-7xl flex-grow space-y-12">
        {/* Featured Latest Highlight Card */}
        {featuredEvent && (
          <div className="group relative overflow-hidden rounded-[2rem] bg-white border border-sky-100/80 shadow-lg hover:shadow-2xl hover:shadow-sky-200/60 transition-all duration-500">
            <div className="grid lg:grid-cols-12">
              {/* Left: 1 Main + 2 Side Collage (or single cover if < 3 images) */}
              <div className="lg:col-span-7 relative bg-slate-900 overflow-hidden min-h-[260px] sm:min-h-[340px]">
                {featuredEvent.images.length >= 3 ? (
                  <div className="grid grid-cols-3 grid-rows-2 gap-1 h-full min-h-[280px] sm:min-h-[360px]">
                    <div className="col-span-2 row-span-2 relative overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={withGooglePhotoWidth(featuredEvent.images[0], 1000)}
                        alt={getTitle(featuredEvent)}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="relative overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={withGooglePhotoWidth(
                          featuredEvent.images[Math.floor(featuredEvent.images.length / 3)],
                          600
                        )}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                    <div className="relative overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={withGooglePhotoWidth(
                          featuredEvent.images[Math.floor((featuredEvent.images.length * 2) / 3)],
                          600
                        )}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    </div>
                  </div>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={withGooglePhotoWidth(featuredEvent.thumbnail, 1000)}
                    alt={getTitle(featuredEvent)}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                )}

                <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-600/90 backdrop-blur-md text-white text-xs font-bold tracking-wider shadow-lg">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  {t('gallery.featured')}
                </div>
              </div>

              {/* Right: Details & Actions */}
              <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between bg-gradient-to-br from-white via-white to-sky-50/50 space-y-6">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${
                        categoryBadgeStyles[featuredEvent.category] || categoryBadgeStyles.others
                      }`}
                    >
                      {t(`gallery.categories.${featuredEvent.category}`)}
                    </span>
                    {featuredEvent.date && (
                      <span className="text-xs font-semibold text-slate-500">
                        {formatDate(featuredEvent.date)}
                      </span>
                    )}
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-semibold text-sky-950 leading-snug">
                    {getTitle(featuredEvent)}
                  </h2>

                  <p className="inline-flex items-center gap-1.5 text-sm text-sky-700/80 font-medium">
                    <Images className="h-4 w-4 text-sky-500" />
                    {t('gallery.photosCount', { count: featuredEvent.images.length })}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href={`/gallery/${featuredEvent.id}`}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm shadow-md transition-all hover:scale-105"
                  >
                    {t('gallery.viewAlbum')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  {featuredEvent.images.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openReel(featuredEvent)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-semibold text-sm transition-all hover:scale-105 cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-sky-600 text-sky-600" />
                      {t('gallery.playReel')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Year-grouped Timeline Sections */}
        {groupedByYear.length > 0 ? (
          <div className="space-y-12">
            {groupedByYear.map(([year, yearEvents]) => (
              <div key={year} className="space-y-5">
                {/* Year Divider Heading */}
                <div className="flex items-center gap-4">
                  <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-sky-950">
                    {year}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-sky-100/80 text-sky-700 text-xs font-semibold">
                    {t('gallery.albumsCount', { count: yearEvents.length })}
                  </span>
                  <div className="h-px flex-1 bg-gradient-to-r from-sky-200/80 to-transparent" />
                </div>

                {/* Album Cards Grid */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {yearEvents.map((event) => {
                    const isHovered = hoveredId === event.id;
                    const primaryCover = withGooglePhotoWidth(event.thumbnail, 800);
                    const secondaryPhoto =
                      event.images.length >= 2
                        ? withGooglePhotoWidth(
                            event.images.find((u) => u !== event.thumbnail) || event.images[1],
                            800
                          )
                        : null;

                    return (
                      <Link
                        key={event.id}
                        href={`/gallery/${event.id}`}
                        onMouseEnter={() => setHoveredId(event.id)}
                        onMouseLeave={() => setHoveredId((cur) => (cur === event.id ? null : cur))}
                        className="block h-full"
                      >
                        <Card className="h-full overflow-hidden group cursor-pointer border border-sky-100/80 shadow-sm hover:shadow-xl hover:shadow-sky-200/60 transition-all duration-300 rounded-3xl bg-white flex flex-col">
                          <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={primaryCover}
                              alt={getTitle(event)}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                            />

                            {/* Hover secondary photo crossfade (lazy-mounted only when hovered) */}
                            {isHovered && secondaryPhoto && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={secondaryPhoto}
                                alt=""
                                referrerPolicy="no-referrer"
                                decoding="async"
                                className="absolute inset-0 h-full w-full object-cover animate-in fade-in duration-500 scale-105"
                              />
                            )}

                            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />

                            {/* Photo count pill */}
                            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md text-white text-[11px] font-medium">
                              <Images className="h-3 w-3 text-sky-300" />
                              {event.images.length}
                            </span>

                            {/* Quick Play Reel button */}
                            {event.images.length > 0 && (
                              <button
                                type="button"
                                aria-label={t('gallery.playReel')}
                                title={t('gallery.playReel')}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  openReel(event);
                                }}
                                className="absolute bottom-3 right-3 h-9 w-9 rounded-full bg-white/90 hover:bg-sky-600 text-sky-700 hover:text-white shadow-lg flex items-center justify-center transition-all hover:scale-110 cursor-pointer"
                              >
                                <Play className="h-4 w-4 fill-current translate-x-0.5" />
                              </button>
                            )}
                          </div>

                          <CardContent className="p-5 flex-1 flex flex-col justify-between space-y-3">
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                                    categoryBadgeStyles[event.category] || categoryBadgeStyles.others
                                  }`}
                                >
                                  {t(`gallery.categories.${event.category}`)}
                                </span>
                                {event.date && (
                                  <span className="text-xs font-medium text-slate-400">
                                    {formatDate(event.date)}
                                  </span>
                                )}
                              </div>
                              <h3 className="text-lg font-medium text-sky-950 leading-snug group-hover:text-sky-600 transition-colors line-clamp-2">
                                {getTitle(event)}
                              </h3>
                            </div>

                            <div className="pt-2.5 flex items-center justify-between border-t border-slate-100 text-xs">
                              <span className="text-slate-400 font-medium">
                                {t('gallery.photosCount', { count: event.images.length })}
                              </span>
                              <span className="text-sky-600 font-semibold group-hover:translate-x-0.5 transition-transform">
                                {t('gallery.viewAlbum')} →
                              </span>
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : !featuredEvent ? (
          <div className="text-center py-24 space-y-5">
            <div className="bg-sky-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto">
              <Search className="h-10 w-10 text-sky-300" />
            </div>
            <p className="text-2xl font-light text-sky-900/50 italic">
              {t('gallery.noMemories')}
            </p>
            <Button
              variant="link"
              onClick={() => {
                setSearchQuery("");
                setFilter('all');
                setSelectedYear('all');
              }}
              className="text-sky-600 text-base cursor-pointer"
            >
              {t('gallery.clearFilters')}
            </Button>
          </div>
        ) : null}
      </section>

      {/* Full-Screen Memory Reel Modal */}
      {reelEvent && (
        <div className="fixed inset-0 z-[100] bg-slate-950 animate-in fade-in duration-200">
          <button
            type="button"
            onClick={() => setReelEvent(null)}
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

      {/* Shared Google Photos Password Gate Modal (for Reel mode) */}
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
    </>
  );
}
