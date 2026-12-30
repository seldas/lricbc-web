# Other content

All of this lives in the bucket and is published by the content sync (`weekly-update.md`, "Publish"). Pull before editing. Use a recent file of the same type as the template.

`content/` is gitignored. To also keep a file in Git: `git add -f <file>`.

## Special events: `content/special-events/YYYY-MM-DD-slug.md`

Shown at `/special-event`. `is_active: true` makes it the featured event. `stay-tuned.md` is the fallback when nothing is active; do not delete it.

An optional `homepage:` block replaces the homepage's first screen between two dates, inclusive, in church time. It switches back by itself, and the event stops being active after `end`. Both dates are required.

```yaml
homepage:
  start: "2026-12-24"
  end: "2026-12-31"
  poster: "/announcements/2026-12-31-new-years-eve-dumpling-night.jpg"
  title_en: "..."
  title_zh: "..."
  when_en: "Thursday, December 31, 5:00 PM"
  when_zh: "12月31日（周四）下午5:00"
  background: "#8E1C1C"
  text: "#FFF5E1"
  accent: "#F6D288"
```

Full example: `content/special-events/2026-12-31-new-years-eve-dumpling-night.md`.

For a first screen built around a video, use `slides` instead of `poster`. The pictures fade into each other, each with its own line of text, and the main button opens `watch_url`. The bottom of each picture fades out, which hides burned-in subtitles.

```yaml
  watch_url: "https://www.youtube.com/watch?v=..."
  watch_length: "6:43"
  slides:
    - image: "https://i.ytimg.com/vi/.../maxres1.jpg"
      text_en: "..."
      clip: "/announcements/....mp4"   # optional
      text_zh: "..."
```

`clip` is a short silent MP4 (about 5 seconds, under 1 MB) that plays over its image, to its end, before the next slide. Visitors who ask for reduced motion or data saving only see the image. Use a new filename when a clip changes.

Full example: `content/special-events/2027-01-01-new-year-blessing.md`. To preview another day locally, open `http://localhost:3000/?date=2027-01-02`; the live site ignores `date`.

## Announcements and images

Images go in `public/announcements/` and are used as `/announcements/<file>`. Browsers may cache them for a year, so give a changed image a new filename.

`/admin` lists the staff tools; the small gear in the footer opens it. It has no login, so it must only hold links: each tool asks for its own passcode. Add new tools to `GROUPS` in `src/app/admin/page.tsx`.

`/admin/post` creates and deletes announcements and `/admin/gallery` adds albums, using the admin key. They write **directly to the bucket**, so those changes are not on anyone's machine until pulled.

## Outreach and testimonies

`content/outreach/` and `content/testimonies/`. The testimony process is in `src/app/NOTES.md`. Testimony attachments in `public/cloud-storage/testimonies/` are not part of the content sync; they need a code deploy.

## Gallery

`public/gallery/metadata.json` lists the albums. The site loads preview photos from each shared Google Photos album and asks for the gallery password before revealing the album link.

- The file contains real links and is gitignored. `metadata.sample.json` is the public fallback and must never contain real links.
- An album showing only the church logo usually means its link is not shared publicly.
- To find and add new albums, use the `update-gallery` skill.

## Check-in

`/checkin` stores households, members and check-ins in one Google Sheet, which the Cloud Run service account edits. Admins may edit rows but must not rename or reorder the columns. Category ids in `src/lib/checkin/categories.ts` are stored in the sheet; change labels, not ids.

The sheet contains names and phone numbers. Do not copy its data or its ID into the repo, logs or chat.

## Hymn slides

`/hymns` is for the worship team: choose the week's songs, check the slides, download a PowerPoint. It is linked from `/admin`, not from the menu, and is hidden from search engines.

- **Access:** the team signs in with `WORSHIP_TEAM_KEY` and can only read songs. Songs are added, changed and deleted at `/admin/hymns` with `ADMIN_POST_KEY`. With no `WORSHIP_TEAM_KEY` set, the page is closed.
- **Storage:** one JSON file per song in `hymns/` in the bucket, written directly by the site. The content sync does not touch this folder. Lyrics are copyrighted: keep them out of Git, issues and logs.
- **New songs:** at `/admin/hymns`, paste lyrics, or upload `.pptx`, `.docx` or `.txt`. The file is read in the browser and is not sent to the server. Slides whose lyrics are pictures must be typed in.
- **Many songs at once:** "Import a song file" at `/admin/hymns` takes `{"hymns": [ ... ]}`, where each song has the fields of `HymnDraft` in `src/lib/hymns/types.ts`. Songs with the same two titles are skipped, or replaced when that box is ticked. One bad song rejects the whole file.
- **Topics:** `tags` on a song; the allowed values are `HYMN_TAGS` in `src/lib/hymns/types.ts`.
- **Recently sung:** the latest of the song's own `sung` dates and the worship programs in `content/updates/` that list its title (`src/lib/hymns/sung.ts`).
- **Licence number:** `HYMN_CCLI_LICENSE` in `src/lib/site.ts`, printed on every title slide.
- **Templates:** `src/lib/hymns/slides.ts`. The preview and the PowerPoint are drawn from the same description, so change it there only.
