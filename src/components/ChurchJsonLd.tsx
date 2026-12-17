import { CHURCH, SCHEDULE, SITE_URL } from '@/lib/site';

const DAY_MAP: Record<string, string[]> = {
  Sunday: ['Sunday'],
  Wednesday: ['Wednesday'],
  Friday: ['Friday'],
};

// schema.org structured data so search engines and AI assistants can read the
// church's name, address, contact details and service times without guessing.
export default function ChurchJsonLd() {
  const a = CHURCH.address;

  const events = SCHEDULE.filter((s) => DAY_MAP[s.day]).map((s) => ({
    '@type': 'Schedule',
    name: `${s.en} / ${s.zh}`,
    byDay: DAY_MAP[s.day].map((d) => `https://schema.org/${d}`),
    repeatFrequency: 'P1W',
    description: `${s.time}${s.note_en ? ` — ${s.note_en}` : ''}`,
    scheduleTimezone: 'America/Chicago',
  }));

  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Church', 'LocalBusiness'],
        '@id': `${SITE_URL}/#church`,
        name: CHURCH.nameEn,
        alternateName: [CHURCH.nameZhHant, CHURCH.nameZhHans, CHURCH.shortName, '小石城華人教會'],
        description: `${CHURCH.description.en} ${CHURCH.description.zh}`,
        slogan: `${CHURCH.slogan.en} ${CHURCH.slogan.zh}`,
        url: SITE_URL,
        logo: `${SITE_URL}/logo/cropped-LRICBC_Logo.png`,
        image: `${SITE_URL}/home_background_2026.JPG`,
        telephone: CHURCH.phone,
        email: CHURCH.email,
        foundingDate: String(CHURCH.foundingYear),
        knowsLanguage: ['zh-Hans', 'zh-Hant', 'en'],
        address: {
          '@type': 'PostalAddress',
          streetAddress: a.street,
          addressLocality: a.city,
          addressRegion: a.region,
          postalCode: a.postalCode,
          addressCountry: a.country,
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: CHURCH.geo.latitude,
          longitude: CHURCH.geo.longitude,
        },
        hasMap: CHURCH.mapUrl,
        areaServed: ['Little Rock, Arkansas', 'Central Arkansas'],
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: 'https://schema.org/Sunday',
            opens: '09:00',
            closes: '11:30',
          },
        ],
        event: events.map((schedule) => ({
          '@type': 'Event',
          name: schedule.name,
          eventSchedule: schedule,
          eventAttendanceMode: 'https://schema.org/MixedEventAttendanceMode',
          location: { '@id': `${SITE_URL}/#church` },
        })),
        employee: {
          '@type': 'Person',
          name: CHURCH.pastor.en,
          alternateName: CHURCH.pastor.zh,
          jobTitle: 'Pastor',
        },
        sameAs: [CHURCH.youtube],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: `${CHURCH.shortName} - ${CHURCH.nameZhHant}`,
        inLanguage: ['zh-Hant', 'en'],
        publisher: { '@id': `${SITE_URL}/#church` },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // JSON.stringify output is safe here: all values are static constants.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
