import 'server-only';
import { isCategoryId, type CheckinCategoryId } from './categories';
import { cleanName } from './names';
import type { NewMemberInput } from './sheets';

export const MAX_FAMILY_SIZE = 12;

export function parseCategories(raw: unknown): CheckinCategoryId[] | null {
  if (!Array.isArray(raw)) return null;
  const ids = [...new Set(raw.filter(isCategoryId))];
  return ids.length ? ids : null;
}

// Returns null if any entry is incomplete, [] if none were given.
export function parseNewMembers(raw: unknown): NewMemberInput[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_FAMILY_SIZE) return null;
  const members: NewMemberInput[] = [];
  for (const item of raw) {
    const lastName = cleanName((item as NewMemberInput)?.lastName);
    const firstName = cleanName((item as NewMemberInput)?.firstName);
    if (!lastName && !firstName) continue; // ignore blank rows
    if (!lastName || !firstName) return null;
    members.push({ lastName, firstName });
  }
  return members;
}
