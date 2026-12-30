// Single source of truth for public church facts used by metadata, structured
// data (JSON-LD), robots.txt, sitemap.xml and llms.txt. Keep in sync with
// src/locales/*/common.json when service times or contact details change.

export const SITE_URL = 'https://lricbc.org';

export const CHURCH = {
  nameEn: 'Little Rock Immanuel Chinese Baptist Church',
  nameZhHant: '小石城以馬內利華語浸信會',
  nameZhHans: '小石城以马内利华语浸信会',
  shortName: 'LRICBC',
  slogan: {
    en: 'Witness Christ & Impact the World!',
    zh: '見證基督，影響世界！',
  },
  description: {
    en:
      'Little Rock Immanuel Chinese Baptist Church (LRICBC) is a Chinese-speaking Baptist church in Little Rock, Arkansas. ' +
      'Sunday worship is in Mandarin Chinese with English interpretation, held in person and online. ' +
      'We welcome Chinese families, students and anyone seeking a church home in central Arkansas.',
    zh:
      '小石城以馬內利華語浸信會（LRICBC）是位於美國阿肯色州小石城（Little Rock, Arkansas）的華人浸信會教會。' +
      '主日崇拜以中文（普通話）進行並配有英文翻譯，實體與線上同步。歡迎華人家庭、留學生及所有尋找教會的朋友。',
  },
  address: {
    street: '9701 W Markham St',
    city: 'Little Rock',
    region: 'AR',
    postalCode: '72205',
    country: 'US',
  },
  mailingAddress: 'P.O. Box 242642, Little Rock, AR 72223',
  geo: { latitude: 34.746357, longitude: -92.404665 },
  phone: '+1-405-637-5635',
  phoneDisplay: '(405) 637-5635',
  email: 'church@lricbc.org',
  foundingYear: 1990,
  denomination: 'Baptist (Baptist Faith and Message 2000)',
  languages: ['zh', 'en'],
  pastor: { en: 'Rev. Chunhai Li', zh: '李春海牧師' },
  youtube: 'https://www.youtube.com/channel/UCefUbMKSUD_2YGB3tWLwsAw',
  mapUrl: 'https://maps.google.com/?q=9701+W+Markham+St,+Little+Rock,+AR+72205',
} as const;

export interface ScheduleItem {
  en: string;
  zh: string;
  day: 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Weekdays';
  time: string;
  note_en?: string;
  note_zh?: string;
}

export const SCHEDULE: ScheduleItem[] = [
  { en: 'Sunday Worship Service', zh: '主日崇拜', day: 'Sunday', time: '9:00–10:20 AM', note_en: 'In person and online (YouTube Live / Zoom); Mandarin with English interpretation', note_zh: '實體與線上同步（YouTube 直播 / Zoom），中文講道配英文翻譯' },
  { en: 'Sunday School (adults, youth, children)', zh: '主日學（成人、青少年、兒童）', day: 'Sunday', time: '10:30–11:30 AM' },
  { en: 'Wednesday Prayer Meeting', zh: '週三禱告會', day: 'Wednesday', time: '7:00 PM', note_en: 'In person and online', note_zh: '實體與線上' },
  { en: 'Friday Fellowships (dinner and Bible study)', zh: '週五團契（晚餐及查經）', day: 'Friday', time: '6:00 PM dinner, 7:00 PM Bible study', note_en: 'New Life fellowship (in person and online); student, children and youth groups (in person)', note_zh: '新生命團契（實體與線上）；學生、兒童、青少年團契（實體）' },
  { en: 'Morning Prayer', zh: '晨禱', day: 'Weekdays', time: 'Mon–Fri 5:00–6:00 AM, Sat 6:00–7:00 AM' },
];

// Pages that crawlers should never visit.
export const PRIVATE_PATHS = ['/admin', '/api/'];

// Pages with photos of church members, and team tools. Kept out of search and AI indexes.
export const NOINDEX_PATHS = ['/gallery', '/checkin', '/hymns'];

// Church Copyright License number, printed on every song's title slide.
export const HYMN_CCLI_LICENSE = '22347814';

export function isWorshipProgram(id: string): boolean {
  return id.includes('worship-program');
}
