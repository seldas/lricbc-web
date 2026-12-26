---
name: update-dashboard
description: Refresh the church website numbers dashboard (Claude artifact "教會網站數據") with current visits and content counts. Runs npm run site-stats, uploads the result and points the dashboard at it. Trigger on "update the dashboard", "refresh site stats", "更新網站 dashboard", "更新網站数据", "更新網站數據".
---

# Update the website dashboard

The dashboard is a Claude artifact. Its page never changes here; only its one data file does. Reading is safe: nothing on the live site changes.

Needs: `gcloud` signed in with access to the project (`docs/setup.md`, section 2), and edit access to the artifact.

1. Find it: `list_artifacts` with query `教會網站數據`. If none is listed, the user has not been given access: say so and stop. Do not create a second one.
2. Read `datasets/stats` with `db_get`. Note its version, and the id after `/_blob/` in `source.url`.
3. Keep the history. Google deletes request logs after 30 days, so older days exist only in the current file. Read that asset with `read_asset` and save it as `.site-stats/site-stats.json` (gitignored), replacing any local copy. Skip the download only if the local file has the same `generatedAt` as the dataset's `updated.at`. If the asset cannot be read, tell the user that older daily numbers would be lost, and ask before going on.
4. Run `npm run site-stats`. On `Error`, stop and leave the dashboard as it is.
5. Upload `.site-stats/site-stats.json` with `upload_asset`. Do not delete the old asset.
6. `db_write` one `update` on `datasets/stats` with `ifVersion`: `{"source": {"url": "<new url>"}, "updated": {"at": "<generatedAt>", "by": "Claude"}}`.
7. Tell the user the new visits figure, the previous one, and the period.

Some uploads need `shared_live`, the artifact's `read` value from `get_artifact`, once it is shared.

## What the numbers mean

- A visit is one browser on one day that opened a page and also ran the site's code (`?_rsc=` preloads). Known crawlers and address-rotating crawlers are left out. About 9 in 10 requests are automated, so never report raw request counts as visitors.
- Only totals leave the script. Never add IP addresses, user agents, contact messages, check-in data or album links to the file: everyone who can open the dashboard can read all of it.
