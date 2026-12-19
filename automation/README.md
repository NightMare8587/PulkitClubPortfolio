# Article bot

Writes up to two articles a day with Gemini, checks each against the official pages it was written from, and publishes the ones that pass by committing to this repo. Runs as the Railway service `article-bot` on a daily cron.

## How an article is made
1. **Topics.** Gemini proposes candidates in the site's lanes; ones whose title is too close to an existing article are dropped.
2. **Research.** A Google-Search-grounded call finds official pages. The job fetches them itself and keeps only English pages on the allow-listed documentation hosts (`src/config.js`).
3. **Draft.** Gemini writes structured JSON from those pages only. Every number, default and behaviour must appear in `claims` with a verbatim quote.
4. **Checks, in a loop (4 rounds).** Rules with no model (`src/checks.js`): every quote must really be on the source page; no first person or invented experience; no hype; no links; length, tags, code and table limits. Then an editor pass (`src/writer.js`) lists unsupported statements and code problems and scores accuracy, clarity, usefulness and originality. Anything found goes back to the writer. If it still fails after the last round, nothing is published.
5. **Build.** The page, thumbnail, card on `/articles/`, sitemap entry, and `automation/ledger/<slug>.json` (sources, claims, scores). The page lists its sources and says it was drafted with AI.
6. **Publish.** One commit per article (`Auto article: <title> [<slug>]`), pushed to `main` — or opened as a pull request when `PUBLISH_MODE=pr`.

Auto articles appear on `/articles/` and in the sitemap, not on the home page.

## Switches (Railway variables on `article-bot`)
| Variable | Meaning |
|---|---|
| `ARTICLES_ENABLED` | Must be `true` to publish anything. Unset or anything else: the job does nothing. **This is the kill switch.** |
| `PUBLISH_MODE` | `pr` opens a pull request per article for you to merge. Unset pushes straight to `main`. |
| `ARTICLES_PER_RUN` | 1 or 2 (never more than 2). |
| `GITHUB_TOKEN` | Fine-grained token, only this repo, Contents: read/write (and Pull requests: read/write for `pr` mode). |
| `GEMINI_API_KEY` | Referenced from the `Setu-Backend` service. |

The job also refuses to publish if it already published two articles in the last 20 hours.

## Undo an article
`node automation/run.mjs --unpublish <slug>` reverts that article's commit and pushes (needs `GITHUB_TOKEN`). Or revert the commit on GitHub.

## Try it without publishing
`DRY_RUN=true GEMINI_API_KEY=... node run.mjs` builds into a scratch copy of this site and prints what it did. Tests: `npm test`.
