// Check-in categories. The `id` is what is written to the Checkins sheet, so
// keep ids stable; labels can change freely.

export const CHECKIN_CATEGORIES = [
  { id: 'friday-bible-study', zh: '週五查經', en: 'Friday Bible Study' },
  { id: 'sunday-worship', zh: '主日崇拜', en: 'Sunday Worship' },
  { id: 'sunday-school', zh: '主日學', en: 'Sunday School' },
  { id: 'fasting-prayer', zh: '禁食禱告', en: 'Fasting Prayer' },
] as const;

export type CheckinCategoryId = (typeof CHECKIN_CATEGORIES)[number]['id'];

const CATEGORY_IDS = new Set<string>(CHECKIN_CATEGORIES.map((c) => c.id));

export function isCategoryId(value: unknown): value is CheckinCategoryId {
  return typeof value === 'string' && CATEGORY_IDS.has(value);
}

export const CHURCH_TIME_ZONE = 'America/Chicago';

// Day of week (0 = Sunday) and minutes since midnight in church time.
export function churchClock(now: Date = new Date()): { day: number; minutes: number; date: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CHURCH_TIME_ZONE,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const minutes = Number(get('hour')) * 60 + Number(get('minute'));
  return { day, minutes, date: `${get('year')}-${get('month')}-${get('day')}` };
}

// Pre-select the category people are most likely here for. Fasting prayer has
// no fixed date, so it is never pre-selected.
export function defaultCategories(now: Date = new Date()): CheckinCategoryId[] {
  const { day, minutes } = churchClock(now);
  if (day === 5 && minutes >= 17 * 60 && minutes < 21 * 60) return ['friday-bible-study'];
  if (day === 0 && minutes < 10 * 60 + 25) return ['sunday-worship'];
  if (day === 0 && minutes < 12 * 60) return ['sunday-school'];
  return [];
}
