import { pinyin } from 'pinyin-pro';

// Surname matching for check-in. A person may type their surname in Chinese
// (simplified or traditional) or in pinyin/English, in any case. "王", "Wang"
// and "wang" all match a member saved as "王"; "陳" matches "陈" and "Chen".
// Characters with several readings (e.g. 曾 zeng/ceng, 單 shan/dan) match on
// any of them.

const MAX_COMBINATIONS = 32;
const HAN = /\p{Script=Han}/u;

function latinKey(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/ü/gi, 'v')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

function readingsOf(char: string): string[] {
  if (!HAN.test(char)) {
    const key = latinKey(char);
    return key ? [key] : [''];
  }
  const readings = pinyin(char, { toneType: 'none', multiple: true, type: 'array', v: true }) as string[];
  const keys = new Set<string>();
  for (const r of readings) {
    const key = latinKey(r);
    if (key) {
      keys.add(key);
      keys.add(key.replace(/v/g, 'u')); // lü is often written "lu"
    }
  }
  return keys.size ? [...keys] : [char];
}

// Every spelling a surname could be typed as, normalized for comparison.
export function surnameKeys(raw: string): Set<string> {
  const text = raw.trim();
  const keys = new Set<string>();
  if (!text) return keys;

  if (!HAN.test(text)) {
    const key = latinKey(text);
    if (key) {
      keys.add(key);
      keys.add(key.replace(/v/g, 'u'));
    }
    return keys;
  }

  let combos: string[] = [''];
  for (const char of [...text].filter((c) => c.trim())) {
    const next: string[] = [];
    for (const prefix of combos) {
      for (const reading of readingsOf(char)) {
        next.push(prefix + reading);
        if (next.length >= MAX_COMBINATIONS) break;
      }
      if (next.length >= MAX_COMBINATIONS) break;
    }
    combos = next;
  }
  combos.forEach((c) => c && keys.add(c));
  return keys;
}

export function surnamesMatch(typed: string, stored: string): boolean {
  const a = surnameKeys(typed);
  if (a.size === 0) return false;
  for (const key of surnameKeys(stored)) {
    if (a.has(key)) return true;
  }
  return false;
}

export function cleanName(raw: unknown, max = 40): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function displayName(lastName: string, firstName: string): string {
  const latin = !HAN.test(lastName) && !HAN.test(firstName);
  return latin ? `${firstName} ${lastName}`.trim() : `${lastName}${firstName}`;
}
