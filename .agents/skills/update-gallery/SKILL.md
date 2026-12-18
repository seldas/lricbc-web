---
name: update-gallery
description: Reconcile the church website's photo gallery (public/gallery/metadata.json) with the live Google Photos library for church@lricbc.org. Uses the connected Codex-in-Chrome browser session to scan https://photos.google.com/albums for albums missing from the site, infers bilingual titles/dates/categories from the existing naming convention, presents one consolidated table for human review, writes approved entries, and publishes via npm run sync-content. Trigger on requests like "update the gallery", "sync google photos albums", "check for missing albums", "更新相冊", "相簿同步", "同步 Google Photos 相簿".
---

# Update Gallery

Reconciles `public/gallery/metadata.json` (the source of truth for the `/gallery` page) with whatever albums currently exist in the church's Google Photos library, so the website never falls behind what's actually in Google Photos.

## Why this exists

The site only shows albums that have an entry in `metadata.json`. Nothing keeps that file in sync with Google Photos automatically — someone has to notice a new album exists and add it. This skill does that reconciliation: find albums in Google Photos that aren't yet represented on the site, work out reasonable bilingual metadata for each, get the human to confirm, then write and publish.

**Hard constraint this whole skill works around:** the website fetches album thumbnails by doing an *unauthenticated* HTTP fetch of each album's public share link and regexing out `lh3.googleusercontent.com` image URLs (see `src/lib/google-photos.ts`). There is no Google Photos API call anywhere in this codebase, and there isn't a viable one to add — Google restricted the Photos Library API in March 2025 so new apps can no longer list a user's pre-existing library/albums. So every album this skill adds **must** have "anyone with the link can view" sharing turned on, or the gallery page will silently show the fallback church logo instead of real photos for that album.

## Prerequisites (check before starting)

1. Confirm a Codex-in-Chrome session is connected.
2. Navigate to `https://photos.google.com` and read the signed-in account indicator — confirm it's `church@lricbc.org`. If it's a different account or logged out, stop and tell the user to sign in as `church@lricbc.org` in that browser, or fall back to the manual path below.
3. Read `public/gallery/metadata.json` fully — this is the dedup baseline. Never read from or write to `public/gallery/metadata.sample.json`; that file is a separate seed/fallback template, not the live data.
4. Check `.env` has `GCS_REFRESH_TOKEN` set (plus `GCS_CLIENT_ID`/`GCS_CLIENT_SECRET` or the Gmail equivalents) — `npm run sync-content` needs it at the very end, and it's cheap to fail fast here rather than after a long browser session.

**Manual fallback** (no Chrome session, or logged into the wrong account): ask the user to paste a list of `Album Title - Share Link` lines (one per album, sharing already turned on), then skip straight to "Step 4 — Generate field values" using that pasted list instead of scanning the browser.

## Step 1 — Scan the Google Photos albums grid

1. Navigate to `https://photos.google.com/albums`.
2. Extract every visible album tile: title text, any caption (item count / date hint), and its click target / URL.
3. The grid lazy-loads as you scroll. Scroll to the bottom, re-extract, and repeat until **two consecutive passes** return the exact same set of titles — that's your signal the full list has loaded. Don't stop after just one stable pass.
4. For each tile, you now have `{ tileTitle, tileCaption, privateAlbumUrl }`. The `privateAlbumUrl` (looks like `https://photos.google.com/album/AF1Qip...`) is only a click target for Step 3 — it is never what goes into `googlePhotosUrl` in metadata.json.

## Step 2 — Match against existing entries

For each discovered tile, check `metadata.json` in this order:

1. **Exact match** — if an entry has a `googlePhotosAlbumId` field, compare it to the ID segment parsed from the tile's `privateAlbumUrl` (the `AF1Qip...` part after `/album/`). Equal → already on the site, skip entirely. (Entries created before this skill existed won't have this field yet — they always fall through to heuristic matching below, which is expected and only costs you once per old entry.)
2. **Heuristic match** — normalize both the tile title and each entry's `title_en`/`title_zh` (lowercase, strip punctuation, strip the boilerplate "Event"/"活動" suffix and any leading year), then compare core keywords plus year (from the tile caption if shown). Both keyword overlap and year match → confident skip. Only one of the two → mark **Possible match**, still proceed to Step 3 for it, and flag it clearly in the final table — don't silently decide either way.
3. Anything left over is **Likely new** — proceed to Step 3.
4. Separately: any existing `metadata.json` entry that matched *no* tile at all goes into the final table as "not found in Google Photos — renamed or deleted? review manually." **Never delete it automatically.**

Only visit albums in Google Photos for tiles classified "Likely new" or "Possible match" — don't waste clicks revisiting confident matches.

## Step 3 — Get each candidate's public share link

For every "Likely new" / "Possible match" album:

1. Open it (via the private URL from Step 1).
2. Note the current tab URL's `AF1Qip...` segment — this is the album's stable ID, save it as `googlePhotosAlbumId`.
3. Find the Share affordance:
   - If a link already exists, the share panel shows it directly as text — read it from the rendered page, don't rely on the OS clipboard.
   - If not, create one ("Create link" / "Get link" — wording varies, look for the intent, not an exact label), then read the resulting link the same way.
4. Glance at the permission shown next to the link — it should default to view-only, "anyone with the link." If it shows anything broader, flag that in the final table rather than blocking.
5. Navigate back to the albums grid before opening the next candidate.

Pace yourself between album visits (a short pause is fine) — hammering through many albums back-to-back risks tripping Google's anti-automation checks. If you hit a CAPTCHA or "unusual activity" interstitial, stop and surface it to the user rather than retrying against it.

## Step 4 — Generate field values

Use the existing entries in `metadata.json` as the style/format reference (always read the live file for the current full list — the pattern below is constant):

```json
{
  "id": "CampSiloam_2025",
  "title_en": "2025 Camp Siloam Event",
  "title_zh": "2025 西羅亞營活動",
  "date": "2025-09-01",
  "category": "fellowship",
  "googlePhotosUrl": "https://photos.app.goo.gl/tZmt8vBknFM1tXxE6"
}
```

Rules:
- **`id`**: PascalCase event name (strip spaces/apostrophes — "Mother's Day" → `MothersDay`) + `_` + 4-digit year, e.g. `MothersDay_2025`. Add `_` + 2-digit month only if needed to disambiguate two events of the same name in the same year (see `HoldJesus_2026_02`). Must not collide with any existing `id` — check the full current list, not just what you remember from Step 2.
- **`title_en`**: `"{year} {Event Name} Event"`.
- **`title_zh`**: `"{year} {中文活動名}活動"` — no space before the Chinese text, exactly like the existing entries.
- **`date`**: use an exact date if Google Photos shows one; otherwise default to the 1st of the inferred month, matching the existing pattern (`VBS_2025` → `2025-07-01`). This fallback will be common — Google Photos captions rarely give a clean "event date."
- **`category`** — one of exactly `fellowship` / `holiday` / `worship` / `others`:

  | Keywords | category |
  |---|---|
  | Christmas, Easter, Lunar New Year, New Year, Thanksgiving | `holiday` |
  | VBS, Camp, Fellowship, Mother's/Father's Day, Elder/Senior, Youth, outreach events | `fellowship` |
  | Sunday worship, baptism, communion, dedication, ordination | `worship` |
  | Unclear / doesn't fit above | `others` — **and flag it in the table**, don't let it pass silently |

- **`googlePhotosUrl`**: the share link from Step 3.
- **`googlePhotosAlbumId`**: the private album ID from Step 3.2.

Make your best guess on every field — don't stop mid-run to ask about one album. Save uncertainty for the table in Step 5.

## Step 5 — One consolidated review table

Present a single markdown table, all candidates at once:

| id | title_en | title_zh | date | category | googlePhotosUrl | status |
|---|---|---|---|---|---|---|

`status` is one of: `New`, `Possible duplicate of <existing id>`, `Flagged: <short reason>`, or `Not in Google Photos anymore — review`. Put flagged/uncertain rows first so they aren't buried under straightforward ones.

State plainly in your message that approving this table also triggers an immediate publish to the live site (Step 7) — there's no second confirmation after this one.

Wait for the user's corrections before writing anything.

## Step 6 — Write metadata.json

1. Re-read `public/gallery/metadata.json` fresh (don't reuse what you read earlier — the user may have taken a while reviewing).
2. Re-check the approved new `id`s against this fresh read for collisions.
3. Build the complete new array in memory: approved new entries first (most-recently-discovered nearest the top, matching the existing newest-first convention), then all prior entries unchanged.
4. **Write the whole file** (full replace), not a partial edit — at this and future entry counts, a partial edit risks a JSON syntax error (bad bracket/comma) that silently breaks the entire gallery page for every visitor, with no git history to catch it since this file is gitignored. Use 2-space-indent formatting, matching the existing file exactly.
5. Read the file back and confirm it parses as valid JSON with the expected entry count before moving on. If it doesn't, stop and fix it — do not proceed to sync broken data.

## Step 7 — Publish

1. Run `npm run sync-content`.
2. Show its full output to the user (it prints a per-directory upload count and a final "Sync complete" line). If it errors, show the exact error — don't paraphrase it — since the user will need it to fix `.env` or credentials.

## First-time extra caution

The very first time this skill runs (or after any long gap), do one extra check before trusting Step 7's auto-publish: run `npm run dev`, load `/gallery` locally, and confirm the newly added albums show real photos, not the fallback church logo. That fallback appearing means the share link isn't actually public yet — go back and fix that album's link in Step 3 rather than publishing a broken entry. Once this has been confirmed working a few times, this extra step isn't necessary on routine future runs — the Step 6.5 JSON validation plus a quick spot-check fetch of 1-2 new share links is enough.

## Rules

- Never delete or modify an existing entry without the user explicitly approving it in the Step 5 table — only ever add.
- Never touch `metadata.sample.json`.
- Never skip the consolidated review table, even when every album looks unambiguous.
