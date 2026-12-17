'use client';

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Heart, CreditCard, Mail, Banknote, ExternalLink, Sparkles } from "lucide-react";

export default function GivingPage() {
  const { t } = useTranslation('common');

  return (
    <main className="min-h-screen flex flex-col">
      <Navbar />

      <section className="bg-gradient-to-b from-sky-100/60 to-white py-8 md:py-10 border-b border-sky-50">
        <div className="container mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1 bg-white/40 backdrop-blur-md rounded-full border border-sky-200 mb-4 animate-pulse">
            <div className="h-2 w-2 bg-sky-500 rounded-full" />
            <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-sky-900">
              {t('giving.title')}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-light tracking-tight text-sky-900 leading-tight">
            {t('giving.title')}
          </h1>
          <p className="mt-4 text-lg sm:text-xl font-light text-sky-600/70 italic max-w-2xl mx-auto leading-relaxed px-4">
            {t('giving.subtitle')}
          </p>

          <div className="max-w-2xl mx-auto pt-8 mt-8 border-t border-sky-100 animate-in fade-in slide-in-from-top-4 duration-1000">
            <p className="text-base sm:text-xl font-light text-slate-500 italic leading-relaxed px-4">
              {t('giving.quote')}
            </p>
            <p className="mt-4 text-[10px] sm:text-xs font-black uppercase tracking-[0.3em] text-sky-500/60">
              — {t('giving.quoteVerse')}
            </p>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 py-12 sm:py-16 flex-grow">
        <div className="max-w-4xl mx-auto space-y-12 sm:space-y-20">
          
          {/* Purpose Section */}
          <div className="text-center space-y-6 sm:space-y-8 bg-white/40 backdrop-blur-md p-8 sm:p-12 rounded-[2.5rem] sm:rounded-[3rem] border border-sky-50 shadow-sm">
            <Heart className="h-10 w-10 sm:h-12 sm:w-12 text-sky-400 mx-auto" />
            <h2 className="text-2xl sm:text-4xl font-light tracking-wide text-sky-900 uppercase">{t('giving.purpose.title')}</h2>
            <p className="text-lg sm:text-xl text-sky-800/70 leading-relaxed font-light italic">
              {t('giving.purpose.content')}
            </p>
          </div>

          {/* Methods Section */}
          <div className="space-y-8 sm:space-y-12">
            <h2 className="text-2xl sm:text-3xl font-light text-center tracking-[0.2em] uppercase text-sky-500">{t('giving.methods.title')}</h2>

            {/* Prominent Update Notice */}
            <div className="bg-gradient-to-r from-amber-500/15 via-amber-400/10 to-sky-500/10 border-2 border-amber-300 rounded-[2rem] p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
              <div className="p-3.5 bg-amber-400 text-amber-950 rounded-2xl shrink-0 shadow-sm flex items-center justify-center">
                <Sparkles className="h-6 w-6" />
              </div>
              <div className="flex-grow space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-400 text-amber-950 shadow-sm">
                    {t('giving.notice.tag')}
                  </span>
                  <h3 className="text-base sm:text-lg font-semibold text-slate-800">
                    {t('giving.notice.title')}
                  </h3>
                </div>
                <p className="text-slate-600 text-sm sm:text-base font-light">
                  {t('giving.notice.description')}
                </p>
              </div>
            </div>
            
            <div className="grid gap-8 sm:gap-10 md:grid-cols-2">
              
              {/* Online (WatersEdge) */}
              <Card className="relative flex flex-col border-none bg-sky-500 text-white rounded-[2rem] sm:rounded-[2.5rem] shadow-xl heavenly-glow overflow-hidden">
                {/* Prominent Tag Badge */}
                <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-300 text-amber-950 shadow-md ring-2 ring-white/70 animate-pulse">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t('giving.methods.online.badge')}
                  </span>
                </div>

                <CardHeader className="pb-6 sm:pb-8 pt-8 sm:pt-10 px-8 sm:px-10 text-center">
                  <CreditCard className="h-8 w-8 sm:h-10 sm:w-10 mx-auto mb-4 text-sky-100" />
                  <CardTitle className="text-xl sm:text-2xl font-light tracking-wider uppercase mb-2">
                    {t('giving.methods.online.title')}
                  </CardTitle>
                  <CardDescription className="text-sky-100 font-light text-sm sm:text-base">
                    {t('giving.methods.online.description')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-8 sm:px-10 pb-8 sm:pb-10 flex-grow flex flex-col justify-center space-y-4">
                  <Button asChild className="w-full py-6 sm:py-8 text-base sm:text-lg rounded-full bg-white text-sky-600 hover:bg-sky-50 transition-all font-bold uppercase tracking-widest shadow-md">
                    <a 
                      href="https://accounting.watersedge.com/immanuel-chinese-baptist/giving/donations" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2"
                    >
                      {t('giving.methods.online.button')}
                      <ExternalLink className="h-4 w-4 sm:h-5 sm:w-5" />
                    </a>
                  </Button>
                  <div className="text-center pt-1">
                    <p className="text-[11px] uppercase tracking-widest text-sky-100/75 font-semibold mb-1">
                      {t('giving.methods.online.urlLabel')}
                    </p>
                    <a
                      href="https://accounting.watersedge.com/immanuel-chinese-baptist/giving/donations"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs sm:text-sm text-sky-100 hover:text-white underline underline-offset-4 break-all transition-colors font-mono"
                    >
                      accounting.watersedge.com/immanuel-chinese-baptist/giving/donations
                    </a>
                  </div>
                </CardContent>
              </Card>

              {/* Check / Mail / In-Person */}
              <Card className="flex flex-col border-none bg-white/60 backdrop-blur-md rounded-[2rem] sm:rounded-[2.5rem] shadow-sm">
                <CardHeader className="pb-6 sm:pb-8 pt-8 sm:pt-10 px-8 sm:px-10">
                  <div className="flex gap-4 mb-4">
                    <Mail className="h-8 w-8 sm:h-10 sm:w-10 text-sky-400" />
                    <Banknote className="h-8 w-8 sm:h-10 sm:w-10 text-sky-400" />
                  </div>
                  <CardTitle className="text-xl sm:text-2xl font-light tracking-wider uppercase mb-2 text-sky-900">
                    {t('giving.methods.check.title')}
                  </CardTitle>
                  <CardDescription className="text-sky-600 font-light italic text-sm sm:text-base">
                    {t('giving.methods.check.description')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-8 sm:px-10 pb-8 sm:pb-10 space-y-4 sm:space-y-6">
                  <p className="font-bold text-sky-500 uppercase tracking-widest text-[10px] sm:text-xs">{t('giving.methods.check.payable')}</p>
                  <div className="p-5 sm:p-6 bg-sky-50/50 rounded-2xl sm:rounded-3xl text-sky-900 font-light border border-sky-100 leading-relaxed shadow-inner text-sm sm:text-base">
                    Little Rock Immanuel Chinese Baptist Church<br />
                    {t('giving.methods.check.address')}
                  </div>
                </CardContent>
              </Card>

            </div>
          </div>

        </div>
      </section>

      <Footer />
    </main>
  );
}
