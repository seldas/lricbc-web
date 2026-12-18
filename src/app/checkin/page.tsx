import { pageMetadata } from '@/lib/seo';
import { defaultCategories } from '@/lib/checkin/categories';
import CheckinApp from './CheckinApp';

export const metadata = pageMetadata({
  path: '/checkin',
  title: '聚會簽到 Check-in',
  description: '小石城以馬內利華語浸信會聚會簽到。Check-in for Little Rock Immanuel Chinese Baptist Church gatherings.',
  noindex: true,
});

// Rendered per request so the pre-selected gathering matches the current time.
// ?kiosk=1 is for the iPad at the entrance: it returns to the start screen
// 5 seconds after each check-in. ?lang=en opens in English.
export default async function CheckinPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return (
    <CheckinApp
      initialLang={params.lang === 'en' ? 'en' : 'zh'}
      kiosk={params.kiosk === '1'}
      initialCategories={defaultCategories()}
    />
  );
}
