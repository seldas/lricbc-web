'use client';

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export default function LanguageSwitcher({ variant = 'light' }: { variant?: 'light' | 'dark' }) {
  const { i18n } = useTranslation();

  const toggleLanguage = () => {
    const newLang = i18n.language === 'en' ? 'zh-CN' : 'en';
    i18n.changeLanguage(newLang);
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleLanguage}
      className={
        variant === 'dark'
          ? 'font-bold text-white hover:bg-white/15 hover:text-white'
          : 'font-bold'
      }
    >
      {i18n.language?.startsWith('en') ? '中文' : 'English'}
    </Button>
  );
}
