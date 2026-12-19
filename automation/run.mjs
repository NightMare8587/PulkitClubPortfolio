/**
 * Daily article job. Writes up to ARTICLES_PER_RUN articles with Gemini,
 * checks each one against the pages it was written from, and publishes the
 * ones that pass by committing to the site repo.
 *
 *   ARTICLES_ENABLED=true   required to publish; without it the job does nothing
 *   PUBLISH_MODE=pr         open a pull request per article instead of pushing to main
 *   DRY_RUN=true            build into a scratch copy of the local site, publish nothing
 *   node run.mjs --unpublish <slug>     revert one auto article
 *
 * Needs GEMINI_API_KEY, and for publishing GITHUB_TOKEN (a fine-grained token
 * limited to the site repo, Contents: read and write).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIMITS, COMMIT_PREFIX, SITE_URL } from './src/config.js';
import { Git } from './src/publish.js';
import { readExisting } from './src/site.js';
import { proposeTopics, freshTopics } from './src/topics.js';
import { makeArticle, buildFiles } from './src/pipeline.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dryRun = process.env.DRY_RUN === 'true';
const enabled = process.env.ARTICLES_ENABLED === 'true';
const prMode = process.env.PUBLISH_MODE === 'pr';
const perRun = Math.min(LIMITS.articlesPerRun, Math.max(1, Number(process.env.ARTICLES_PER_RUN ?? LIMITS.articlesPerRun)));
const log = (m) => console.log(m);

async function main() {
  const unpublish = process.argv.includes('--unpublish') ? process.argv[process.argv.indexOf('--unpublish') + 1] : null;

  if (!dryRun && !enabled && !unpublish) { log('ARTICLES_ENABLED is not "true": nothing to do.'); return; }
  if (!process.env.GEMINI_API_KEY && !unpublish) throw new Error('GEMINI_API_KEY is not set.');
  if (!dryRun && !process.env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN is not set.');

  let siteDir;
  let git = null;
  if (dryRun) {
    siteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'club-dry-'));
    fs.cpSync(path.resolve(here, '..'), siteDir, { recursive: true, filter: (p) => !/(^|\/)(\.git|node_modules)(\/|$)/.test(p) });
    log(`dry run: building into ${siteDir}`);
  } else {
    siteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'club-'));
    git = await Git.clone(process.env.GITHUB_TOKEN, siteDir);
  }

  if (unpublish) { log(`reverted ${await git.unpublish(unpublish)}`); return; }
  if (git && !prMode) {
    const recent = await git.recentAutoCommits();
    if (recent >= LIMITS.dailyCap) { log(`already published ${recent} article(s) in the last 20 hours: stopping.`); return; }
  }

  const existing = readExisting(siteDir);
  const titles = existing.map((e) => e.title);
  const tried = [];
  const published = [];

  let pool = await freshTopics(await proposeTopics({ existingTitles: titles }), titles);
  log(`${pool.length} fresh topic candidate(s)`);
  const lanesUsed = new Set();

  for (let slot = 1; slot <= perRun; slot += 1) {
    let done = false;
    for (let attempt = 1; attempt <= LIMITS.topicTriesPerSlot && !done; attempt += 1) {
      // prefer a lane not used yet in this run
      const i = Math.max(0, pool.findIndex((t) => !lanesUsed.has(t.lane)));
      const topic = pool.splice(i, 1)[0];
      if (!topic) break;
      tried.push(topic.title);
      try {
        const made = await makeArticle({ topic, existingTitles: titles, log });
        if (!made.ok) { log(`  rejected: ${made.reason}${made.issues ? `\n    - ${made.issues.slice(0, 5).join('\n    - ')}` : ''}`); continue; }
        const date = new Date();
        const { slug, files } = await buildFiles({ siteDir, draft: made.draft, sources: made.sources, topic, date, scores: made.scores, rounds: made.rounds });
        if (git) {
          const send = prMode ? (a) => git.publishAsPr({ ...a, slug }) : (a) => git.publish(a);
          const sha = await send({ files, message: `${COMMIT_PREFIX} ${made.draft.title} [${slug}]\n\nWritten by the daily article job from ${made.sources.length} official sources after ${made.rounds} validation round(s). Scores: ${JSON.stringify(made.scores)}.\nUndo: node automation/run.mjs --unpublish ${slug}` });
          log(prMode ? `  opened for review: ${sha}` : `  published ${SITE_URL}/${slug}/ (${sha})`);
        } else {
          for (const [rel, content] of Object.entries(files)) {
            const target = path.join(siteDir, rel);
            fs.mkdirSync(path.dirname(target), { recursive: true });
            fs.writeFileSync(target, content);
          }
          log(`  dry run: wrote ${slug} (${made.words} words, ${made.rounds} round(s)) in ${siteDir}/${slug}/`);
        }
        titles.push(made.draft.title);
        lanesUsed.add(topic.lane);
        published.push(slug);
        done = true;
      } catch (error) {
        log(`  failed: ${error.message}`);
      }
    }
    if (!done) log(`slot ${slot}: nothing met the bar, so nothing was published for it.`);
  }
  log(`\ndone: ${published.length} article(s) ${dryRun ? 'built' : 'published'}${published.length ? ` (${published.join(', ')})` : ''}`);
}

main().catch((error) => { console.error(error.message); process.exit(1); });
