'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Menu } from 'lucide-react';
import { useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

export default function Navbar({ variant = 'light' }: { variant?: 'light' | 'dark' }) {
  const { t } = useTranslation('common');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname();
  const isDark = variant === 'dark';

  type NavLink = { href: string; label: string; external?: boolean }
  const navLinks: NavLink[] = [
    { href: '/', label: t('nav.home') },
    // Temporarily hidden while improving the Special Events page
    // { href: '/special-event', label: t('nav.specialEvent') },
    { href: '/about', label: t('nav.about') },
    { href: '/online-worship', label: t('nav.onlineWorship') || 'Online Worship' },
    { href: '/updates', label: t('nav.updates') },
    { href: '/devotion', label: t('nav.devotion') },
    { href: '/gallery', label: t('nav.gallery') },
    { href: '/giving', label: t('nav.giving') },
    { href: '/contact', label: t('nav.contact') },
  ];

  const isActive = (path: string) => {
    if (path === '/' && pathname !== '/') return false;
    return pathname.startsWith(path);
  };

  return (
    <nav
      className={`sticky top-0 z-50 w-full transition-colors duration-300 ${
        isDark
          ? 'bg-slate-950/60 backdrop-blur-xl border-b border-white/15 shadow-lg'
          : 'bg-white/30 backdrop-blur-md border-b border-white/50'
      }`}
    >
      <div className="container mx-auto flex h-20 items-center justify-between px-8">
        <div className="flex items-center gap-2">
          <Link href="/" className="flex items-center space-x-2 group">
            <div className="relative h-12 w-12">
              <Image 
                src="/logo/cropped-LRICBC_Logo.png" 
                alt="LRICBC Logo" 
                fill 
                className="object-contain"
                priority
              />
            </div>
            <span
              className={`text-2xl font-light tracking-[0.3em] transition-colors uppercase ${
                isDark
                  ? 'text-white group-hover:text-sky-300'
                  : 'text-slate-800 group-hover:text-primary'
              }`}
            >
              LRICBC
            </span>
          </Link>
        </div>

        {/* Desktop Navigation */}
        <div className="hidden lg:flex lg:items-center lg:space-x-4">
          {navLinks.map((link) => {
            if (link.external) {
              return (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`relative text-xs xl:text-sm font-bold tracking-wider uppercase transition-colors whitespace-nowrap group/nav ${
                    isDark
                      ? 'text-white/85 hover:text-white'
                      : 'text-slate-500 hover:text-primary'
                  }`}
                >
                  {link.label}
                </a>
              );
            }
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative text-xs xl:text-sm font-bold tracking-wider uppercase transition-colors whitespace-nowrap group/nav ${
                  isDark
                    ? active
                      ? 'text-sky-300'
                      : 'text-white/85 hover:text-white'
                    : active
                      ? 'text-primary'
                      : 'text-slate-500 hover:text-primary'
                }`}
              >
                {link.label}
                {active && (
                  <span
                    className={`absolute -bottom-1 left-0 w-full h-0.5 animate-in fade-in slide-in-from-left-2 duration-300 ${
                      isDark ? 'bg-sky-300' : 'bg-primary'
                    }`}
                  />
                )}
              </Link>
            );
          })}
          <div className={`pl-2 border-l transition-colors ${isDark ? 'border-white/20' : 'border-slate-200'}`}>
            <LanguageSwitcher variant={variant} />
          </div>
        </div>

        {/* Mobile Navigation Toggle */}
        <div className="flex items-center space-x-2 lg:hidden">
          <LanguageSwitcher variant={variant} />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className={isDark ? 'text-white hover:bg-white/15 hover:text-white' : undefined}
          >
            <div className="relative">
              <Menu className="h-6 w-6" />
            </div>
          </Button>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div
          className={`container mx-auto px-4 py-6 lg:hidden backdrop-blur-xl border-t shadow-xl animate-in slide-in-from-top-5 duration-300 ${
            isDark
              ? 'bg-slate-950/90 border-white/15 text-white'
              : 'bg-white/90 border-slate-100'
          }`}
        >
          <div className="flex flex-col space-y-6">
            {navLinks.map((link) => {
              if (link.external) {
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative text-xl font-medium tracking-wide transition-colors hover:text-primary whitespace-nowrap flex items-center justify-between"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    {link.label}
                  </a>
                );
              }
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative text-xl font-medium tracking-wide transition-colors hover:text-primary whitespace-nowrap flex items-center justify-between ${
                    active ? 'text-primary font-bold' : ''
                  }`}
                  onClick={() => setIsMenuOpen(false)}
                >
                  <span>{link.label}</span>
                  {active && <span className="h-2 w-2 bg-primary rounded-full" />}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </nav>
  );
}
