'use client';

import { useState, useTransition } from "react";
import { useTranslation } from "react-i18next";
import { ExternalLink, X } from "lucide-react";
import { requestGooglePhotosAccess } from "@/lib/gallery-actions";

const ERROR_KEYS: Record<string, string> = {
  invalid_password: 'gallery.passwordIncorrect',
  rate_limited: 'gallery.passwordRateLimited',
  not_configured: 'gallery.passwordNotConfigured',
  not_found: 'gallery.passwordNotConfigured',
};

export default function GooglePhotosAccessButton({ eventId }: { eventId: string }) {
  const { t } = useTranslation('common');
  const [showModal, setShowModal] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const openAlbum = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpenClick = () => {
    setError(null);
    startTransition(async () => {
      // Try the existing session cookie first - only shows the prompt if that fails.
      const result = await requestGooglePhotosAccess(eventId);
      if (result.url) {
        openAlbum(result.url);
      } else {
        setShowModal(true);
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await requestGooglePhotosAccess(eventId, password);
      if (result.url) {
        setShowModal(false);
        setPassword("");
        openAlbum(result.url);
      } else {
        setError(t(ERROR_KEYS[result.error ?? 'invalid_password']));
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpenClick}
        disabled={isPending}
        className="relative aspect-square w-full group overflow-hidden rounded-[2rem] shadow-lg hover:shadow-2xl transition-all duration-500 bg-gradient-to-br from-emerald-500 to-teal-700 flex flex-col items-center justify-center text-center p-8 space-y-4 disabled:opacity-70"
      >
        <div className="bg-white/20 p-6 rounded-full backdrop-blur-md group-hover:scale-110 transition-transform">
          <ExternalLink className="text-white h-12 w-12" />
        </div>
        <div className="space-y-2">
          <p className="text-white text-2xl font-bold leading-tight">
            {t('gallery.viewFullAlbum') || 'View Full Album'}
          </p>
          <p className="text-emerald-100 text-sm font-medium uppercase tracking-widest opacity-60">
            Google Photos
          </p>
        </div>
      </button>

      {showModal && (
        <div
          className="fixed inset-0 z-[120] bg-sky-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[2rem] shadow-2xl p-8 md:p-10 max-w-sm w-full space-y-6 relative animate-in zoom-in-95 duration-200"
          >
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute top-6 right-6 text-sky-300 hover:text-sky-600 transition-colors"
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
              className="w-full text-center text-2xl tracking-[0.3em] font-bold py-4 rounded-2xl border-2 border-sky-100 focus:border-sky-400 outline-none transition-colors"
            />

            {error && (
              <p className="text-red-500 text-sm text-center">{error}</p>
            )}

            <button
              type="submit"
              disabled={isPending || password.length === 0}
              className="w-full py-4 text-lg font-bold rounded-full bg-sky-600 hover:bg-sky-700 text-white transition-all disabled:opacity-50"
            >
              {t('gallery.passwordSubmit') || 'Submit'}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
