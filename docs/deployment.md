# Deployment and production

Get the user's approval before running anything here that changes production. Access setup is in `setup.md`.

## How production works

- Cloud Run service `lricbc-web` (project `lricbc-web`, region `us-central1`), port 3000, at least one instance always on. Built from `Dockerfile` by Cloud Build.
- The bucket `lricbc-web-storage` is mounted at `/app/storage`, and `DATA_STORAGE_PATH` points there. Content is read from the bucket at request time.
- `lricbc.org` and `www.lricbc.org` are Cloud Run domain mappings.
- Nothing deploys automatically. Merging to `master` does not change the live site.

## Choose the smallest action

| Change | Action |
|---|---|
| Markdown, announcement images, gallery metadata | Content sync only: `weekly-update.md`, "Publish" |
| Code, styles, translations, other files in `public/` | Code-only deploy |
| Password, key or email setting | Change one setting |
| Code and secrets together, maintainer with production `.env` | `deploy.ps1` or `deploy.sh` |

## Code-only deploy (default)

Deploy only merged code from a clean tree:

```
git switch master
git pull
git status --short
npm ci
npm run lint
npm run build
```

`git status --short` must print nothing; otherwise those files would be deployed too. Then:

```
gcloud run deploy lricbc-web --source . --project lricbc-web --region us-central1
```

Existing env vars, the bucket mount and scaling settings are kept. With no `.gcloudignore`, gcloud skips the files listed in `.gitignore`, so `.env` and `content/` are not uploaded.

## Full deploy scripts (maintainer only)

`./deploy.ps1` (Windows) or `./deploy.sh` (macOS, Linux):

1. deploys the working tree;
2. overwrites `ADMIN_POST_KEY`, `GALLERY_ACCESS_PASSWORD` and `CHECKIN_SHEET_ID` in production with the values in the local `.env`. An empty `CHECKIN_SHEET_ID` turns check-in off. `WORSHIP_TEAM_KEY` is also overwritten, but only when the local value is not empty;
3. runs the content sync, which overwrites bucket files with local ones.

Use only when `.env` holds the production values and content was pulled first.

## Change one setting

Production env vars: `ADMIN_POST_KEY`, `GALLERY_ACCESS_PASSWORD`, `CHECKIN_SHEET_ID`, `WORSHIP_TEAM_KEY`, `DATA_STORAGE_PATH`, `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`, `EMAIL_SMTP_SECURE`, `EMAIL_SMTP_USER`, `EMAIL_SMTP_PASS`, `CONTACT_EMAIL_RECIPIENTS`, `CONTACT_EMAIL_CC`.

The deploy scripts do not set the `EMAIL_*` or `CONTACT_*` values. Change those here.

For a secret, the user edits it in the Cloud Console: Cloud Run > `lricbc-web` > Edit and deploy new revision > Variables. That keeps it out of the chat and shell history. For a non-secret value:

```
gcloud run services update lricbc-web --project lricbc-web --region us-central1 --update-env-vars "NAME=value"
```

Always use `--update-env-vars`. `--set-env-vars` deletes every variable not listed.

List names without values:

```
gcloud run services describe lricbc-web --project lricbc-web --region us-central1 --format="value(spec.template.spec.containers[0].env[].name)"
```

After changing `ADMIN_POST_KEY` or `GALLERY_ACCESS_PASSWORD`, update the maintainer's `.env` too, or the next full deploy restores the old value.

## Verify

Check `https://www.lricbc.org/`, `/updates`, `/special-event`, `/gallery` and `/contact`. The first load after a deploy can take around 20 seconds. Do not submit forms as a test without the user's approval.

Recent errors:

```
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="lricbc-web" AND severity>=ERROR' --project lricbc-web --freshness=1h --limit 20
```

Logs can contain visitor details. Summarize them; do not paste them into issues or commits.

## Roll back code

```
gcloud run revisions list --service lricbc-web --project lricbc-web --region us-central1 --limit 5
gcloud run services update-traffic lricbc-web --project lricbc-web --region us-central1 --to-revisions REVISION=100
```

This restores that revision's code and env vars, including any old secret, but not bucket content. Traffic then stays pinned to it. After the fix is deployed, release the pin:

```
gcloud run services update-traffic lricbc-web --project lricbc-web --region us-central1 --to-latest
```

## Bucket layout

| Path | Contents |
|---|---|
| `content/` | All site Markdown |
| `public/announcements/`, `public/gallery/`, `public/logo/` | Images and `gallery/metadata.json` |
| `hymns/` | Hymn lyrics for `/hymns`, one JSON file per song, private. Not part of the content sync |
| `fetch_raw/` | Raw bulletin emails, private |
| `contact-messages/` | Old contact form messages, private. New code does not write here |
| `archive/` | Old files |

The bucket is private; keep it so. Deleted files can be restored for 7 days:

```
gcloud storage ls --soft-deleted gs://lricbc-web-storage/PATH
gcloud storage restore gs://lricbc-web-storage/PATH#GENERATION
```
