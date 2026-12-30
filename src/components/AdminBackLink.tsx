'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';

export default function AdminBackLink() {
  const { t } = useTranslation('common');
  return (
    <Link href="/admin" className="inline-flex min-h-11 items-center gap-2 text-sky-700 hover:text-sky-900">
      <ArrowLeft aria-hidden className="size-4" /> {t('admin.back')}
    </Link>
  );
}
