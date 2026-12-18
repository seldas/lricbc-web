import 'server-only';
import { randomBytes } from 'crypto';
import { google, type sheets_v4 } from 'googleapis';
import { churchClock } from './categories';
import { lastFour } from './phone';
import { displayName, surnamesMatch } from './names';

// Google Sheets storage for check-in.
//
// On Cloud Run the site reads and writes the sheet as its own runtime service
// account (no key file): share the sheet with that account as an Editor and
// set CHECKIN_SHEET_ID. For local development, run
//   gcloud auth application-default login --scopes=https://www.googleapis.com/auth/spreadsheets,https://www.googleapis.com/auth/cloud-platform
// with an account that can edit the sheet, or set GOOGLE_APPLICATION_CREDENTIALS.
//
// The three tabs and their header rows are created automatically. Admins may
// edit cells, add rows, filter and build pivot tables, but must not rename or
// reorder the columns below.

export const TABS = {
  households: 'Households',
  members: 'Members',
  checkins: 'Checkins',
} as const;

const HEADERS: Record<keyof typeof TABS, string[]> = {
  households: ['household_id', 'phone', 'phone_last4', 'created_at', 'notes'],
  members: ['member_id', 'household_id', 'last_name', 'first_name', 'added_at', 'added_by', 'active'],
  checkins: ['timestamp', 'date', 'category', 'member_id', 'name', 'household_id', 'first_visit'],
};

const CACHE_MS = 60_000;

export interface Member {
  id: string;
  householdId: string;
  lastName: string;
  firstName: string;
  name: string;
  active: boolean;
}

export interface Household {
  id: string;
  phone: string;
  last4: string;
  members: Member[]; // active members only
}

export class CheckinNotConfiguredError extends Error {}

let client: sheets_v4.Sheets | null = null;
let tabsReady: Promise<void> | null = null;
let directoryCache: { at: number; households: Household[] } | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function sheetId(): string {
  const id = process.env.CHECKIN_SHEET_ID?.trim();
  if (!id) throw new CheckinNotConfiguredError('CHECKIN_SHEET_ID is not set.');
  return id;
}

function sheets(): sheets_v4.Sheets {
  if (!client) {
    const auth = new google.auth.GoogleAuth({ scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
    client = google.sheets({ version: 'v4', auth });
  }
  return client;
}

async function ensureTabs(): Promise<void> {
  if (!tabsReady) {
    tabsReady = (async () => {
      const spreadsheetId = sheetId();
      const meta = await sheets().spreadsheets.get({ spreadsheetId, fields: 'sheets.properties.title' });
      const existing = new Set((meta.data.sheets ?? []).map((s) => s.properties?.title ?? ''));
      const missing = (Object.keys(TABS) as (keyof typeof TABS)[]).filter((k) => !existing.has(TABS[k]));

      if (missing.length) {
        await sheets().spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: missing.map((k) => ({
              addSheet: { properties: { title: TABS[k], gridProperties: { frozenRowCount: 1 } } },
            })),
          },
        });
      }

      // Write the header row into any tab whose first row is empty.
      const keys = Object.keys(TABS) as (keyof typeof TABS)[];
      const firstRows = await sheets().spreadsheets.values.batchGet({
        spreadsheetId,
        ranges: keys.map((k) => `${TABS[k]}!A1:Z1`),
      });
      const updates = keys
        .filter((_, i) => !(firstRows.data.valueRanges?.[i]?.values?.[0]?.length))
        .map((k) => ({ range: `${TABS[k]}!A1`, values: [HEADERS[k]] }));
      if (updates.length) {
        await sheets().spreadsheets.values.batchUpdate({
          spreadsheetId,
          requestBody: { valueInputOption: 'RAW', data: updates },
        });
      }
    })().catch((error) => {
      tabsReady = null; // retry on the next request
      throw error;
    });
  }
  return tabsReady;
}

function cell(row: unknown[] | undefined, index: number): string {
  const value = row?.[index];
  return value === undefined || value === null ? '' : String(value).trim();
}

function isActive(value: string): boolean {
  return !['false', 'no', '0', 'n'].includes(value.toLowerCase());
}

export async function loadDirectory(force = false): Promise<Household[]> {
  if (!force && directoryCache && Date.now() - directoryCache.at < CACHE_MS) {
    return directoryCache.households;
  }
  await ensureTabs();
  const result = await sheets().spreadsheets.values.batchGet({
    spreadsheetId: sheetId(),
    ranges: [`${TABS.households}!A2:E`, `${TABS.members}!A2:G`],
  });
  const householdRows = result.data.valueRanges?.[0]?.values ?? [];
  const memberRows = result.data.valueRanges?.[1]?.values ?? [];

  const households = new Map<string, Household>();
  for (const row of householdRows) {
    const id = cell(row, 0);
    const phone = cell(row, 1);
    if (!id || !phone) continue;
    households.set(id, { id, phone, last4: cell(row, 2) || lastFour(phone), members: [] });
  }
  for (const row of memberRows) {
    const member: Member = {
      id: cell(row, 0),
      householdId: cell(row, 1),
      lastName: cell(row, 2),
      firstName: cell(row, 3),
      name: displayName(cell(row, 2), cell(row, 3)),
      active: isActive(cell(row, 6)),
    };
    if (!member.id || !member.active) continue;
    households.get(member.householdId)?.members.push(member);
  }

  directoryCache = { at: Date.now(), households: [...households.values()] };
  return directoryCache.households;
}

// Households whose phone ends in `last4` and where at least one active member
// has the given surname. If `fullPhone` is given, only that exact number.
export async function findHouseholds(last4: string, surname: string, fullPhone?: string | null): Promise<Household[]> {
  const households = await loadDirectory();
  return households.filter(
    (h) =>
      h.last4 === last4 &&
      (!fullPhone || h.phone === fullPhone) &&
      h.members.some((m) => surnamesMatch(surname, m.lastName)),
  );
}

export async function findHouseholdByPhone(phone: string): Promise<Household | null> {
  const households = await loadDirectory(true);
  return households.find((h) => h.phone === phone) ?? null;
}

function newId(prefix: string): string {
  const { date } = churchClock();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const suffix = [...randomBytes(5)].map((b) => alphabet[b % alphabet.length]).join('');
  return `${prefix}-${date.replace(/-/g, '')}-${suffix}`;
}

function churchTimestamp(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date());
}

async function append(tab: string, rows: string[][]): Promise<void> {
  if (!rows.length) return;
  await sheets().spreadsheets.values.append({
    spreadsheetId: sheetId(),
    range: `${tab}!A1`,
    valueInputOption: 'RAW', // store text as typed; never evaluate formulas
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: rows },
  });
}

// Writes from one server instance run one at a time, so two quick submits
// from the same family cannot both pass the duplicate check.
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => undefined);
  return run;
}

export interface NewMemberInput {
  lastName: string;
  firstName: string;
}

export function createHousehold(phone: string, members: NewMemberInput[]): Promise<Household> {
  return serialized(async () => {
    await ensureTabs();
    const now = churchTimestamp();
    const household: Household = { id: newId('H'), phone, last4: lastFour(phone), members: [] };
    await append(TABS.households, [[household.id, phone, household.last4, now, '']]);
    household.members = await addMembersUnlocked(household.id, members, now);
    directoryCache = null;
    return household;
  });
}

async function addMembersUnlocked(householdId: string, members: NewMemberInput[], now: string): Promise<Member[]> {
  const created: Member[] = members.map((m) => ({
    id: newId('M'),
    householdId,
    lastName: m.lastName,
    firstName: m.firstName,
    name: displayName(m.lastName, m.firstName),
    active: true,
  }));
  await append(
    TABS.members,
    created.map((m) => [m.id, householdId, m.lastName, m.firstName, now, 'self', 'TRUE']),
  );
  return created;
}

export function addMembers(householdId: string, members: NewMemberInput[]): Promise<Member[]> {
  if (!members.length) return Promise.resolve([]);
  return serialized(async () => {
    const created = await addMembersUnlocked(householdId, members, churchTimestamp());
    directoryCache = null;
    return created;
  });
}

export interface CheckinResult {
  recorded: { memberId: string; name: string; category: string }[];
  alreadyCheckedIn: { memberId: string; name: string; category: string }[];
}

export function recordCheckins(
  members: Member[],
  categories: string[],
  firstVisit: boolean,
): Promise<CheckinResult> {
  return serialized(async () => {
    await ensureTabs();
    const { date } = churchClock();
    const existing = await sheets().spreadsheets.values.get({
      spreadsheetId: sheetId(),
      range: `${TABS.checkins}!B2:D`,
    });
    const done = new Set(
      (existing.data.values ?? [])
        .filter((row) => cell(row, 0) === date)
        .map((row) => `${cell(row, 1)}|${cell(row, 2)}`),
    );

    const now = churchTimestamp();
    const result: CheckinResult = { recorded: [], alreadyCheckedIn: [] };
    const rows: string[][] = [];
    for (const category of categories) {
      for (const member of members) {
        const entry = { memberId: member.id, name: member.name, category };
        if (done.has(`${category}|${member.id}`)) {
          result.alreadyCheckedIn.push(entry);
          continue;
        }
        rows.push([now, date, category, member.id, member.name, member.householdId, firstVisit ? 'TRUE' : 'FALSE']);
        result.recorded.push(entry);
      }
    }
    await append(TABS.checkins, rows);
    return result;
  });
}
