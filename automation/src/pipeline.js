import fs from 'node:fs';
import path from 'node:path';
import { LIMITS } from './config.js';
import * as gemini from './gemini.js';
import { gatherSources } from './sources.js';
import { checkDraft, wordCount } from './checks.js';
import { writeDraft, reviseDraft, critique } from './writer.js';
import { renderArticle } from './render.js';
import { renderThumbnail } from './thumb.js';
import { cardHtml, insertCard, insertSitemap, slugify, isoDate } from './site.js';

const noop = () => {};

/** Research a topic, write it from real pages, and loop until every check passes or the rounds run out. */
export async function makeArticle({ topic, existingTitles, log = noop }) {
  log(`research: ${topic.title}`);
  const found = await gemini.research({
    prompt: `Find the official documentation that explains this developer problem and its fix, and summarise the key facts with specifics (names, defaults, thresholds):\n\n${topic.title}\n${topic.angle}\n\nSearch for: ${topic.search_query}`,
  });
  const sources = await gatherSources(found.uris);
  log(`  ${sources.length} readable official source(s): ${sources.map((s) => new URL(s.url).host).join(', ')}`);
  if (sources.length < LIMITS.minSources) return { ok: false, reason: `only ${sources.length} readable official source(s)` };

  const tidy = (d) => {
    for (const b of (d.sections ?? []).flatMap((x) => x.blocks ?? [])) {
      // Code arrives in "code" (or, when the model slips, in "items"); the page reads "text".
      if (b.type === 'code') {
        if (!String(b.text ?? '').trim()) b.text = String(b.code ?? '').trim() ? b.code : Array.isArray(b.items) ? b.items.join('\n') : '';
        delete b.code;
      }
      // Unused fields come back as empty arrays; drop them.
      for (const k of ['items', 'header', 'rows']) {
        if (Array.isArray(b[k]) && (b[k].length === 0 || b[k].every((x) => Array.isArray(x) && x.length === 0))) delete b[k];
      }
      if (b.type !== 'code') delete b.language;
    }
    // A code block with no code (the sources had no example to follow) is dropped, not retried forever.
    for (const sec of d.sections ?? []) sec.blocks = (sec.blocks ?? []).filter((b) => b.type !== 'code' || String(b.text ?? '').trim());
    return d;
  };
  let draft = tidy(await writeDraft({ topic, sources, notes: found.text }));
  let last = [];
  for (let round = 1; round <= LIMITS.maxDraftRounds; round += 1) {
    const issues = checkDraft(draft, sources, existingTitles);
    let verdict = null;
    if (issues.length === 0) {
      verdict = await critique({ draft, sources });
      for (const s of verdict.unsupported_statements ?? []) issues.push(`unsupported by the sources: ${s}`);
      for (const s of verdict.code_problems ?? []) issues.push(`code problem: ${s}`);
      for (const s of verdict.wrong_or_misleading ?? []) issues.push(`wrong or misleading: ${s}`);
      for (const s of verdict.title_not_delivered ?? []) issues.push(`the title promises something the article does not deliver: ${s}. Rewrite the article around the title, or change the title to match what it covers`);
      for (const s of verdict.outdated_as_current ?? []) issues.push(`outdated advice presented as current: ${s}. Remove it, or say plainly that it is legacy`);
      const weak = Object.entries(LIMITS.criticMinScores).filter(([k, min]) => !((verdict.scores ?? {})[k] >= min));
      if (weak.length) issues.push(`editor scored too low on ${weak.map(([k, min]) => `${k} (${verdict.scores?.[k]}, need ${min})`).join(', ')}: make it more accurate, clearer, more useful or less like a restatement of the docs`);
    }
    log(`  round ${round}: ${issues.length === 0 ? 'passed' : `${issues.length} issue(s)`}${verdict ? ` scores ${JSON.stringify(verdict.scores)}` : ''}`);
    for (const x of issues.slice(0, 6)) log(`      - ${x.slice(0, 200)}`);
    if (issues.length === 0) return { ok: true, draft, sources, rounds: round, scores: verdict.scores, words: wordCount(draft) };
    last = issues;
    if (round === LIMITS.maxDraftRounds) break;
    draft = tidy(await reviseDraft({ topic, sources, draft, issues }));
  }
  return { ok: false, reason: `not satisfied after ${LIMITS.maxDraftRounds} rounds`, issues: last };
}

/** Everything the site needs for one article, as { relativePath: content }, built on top of the current site files. */
export async function buildFiles({ siteDir, draft, sources, topic, date, scores, rounds }) {
  const taken = new Set(fs.readdirSync(siteDir));
  const slug = slugify(draft.title, taken);
  const category = (topic.lane || draft.tags[0] || 'Article').split(/[ (,]/)[0];
  const read = (p) => fs.readFileSync(path.join(siteDir, p), 'utf8');

  const files = {
    [`${slug}/index.html`]: renderArticle({ slug, draft, sources, date, category }),
    [`img/${slug}.png`]: await renderThumbnail({ title: draft.title, tags: draft.tags, boxes: draft.thumb_boxes }),
    'articles/index.html': insertCard(read('articles/index.html'), cardHtml({ slug, title: draft.title, tags: draft.tags, date })),
    'sitemap.xml': insertSitemap(read('sitemap.xml'), slug, date),
    [`automation/ledger/${slug}.json`]: `${JSON.stringify({
      slug, title: draft.title, date: isoDate(date), topic: topic.title, lane: topic.lane, rounds, scores,
      sources: sources.map((s) => ({ url: s.url, title: s.title })),
      claims: draft.claims,
    }, null, 2)}\n`,
  };
  return { slug, files };
}
