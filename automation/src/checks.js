import { LIMITS } from './config.js';
import { quoteIsOnPage } from './sources.js';

const FIRST_PERSON = /(?<![\w/])(I|I'm|I've|I'd|I'll|my|we|we're|we've|our)(?![\w/])/;
const INVENTED_EXPERIENCE = /\b(in my experience|i (measured|tested|benchmarked|found|noticed|saw)|we (measured|tested|saw|found)|my team|at my company|on my (phone|device|machine)|in production, we)\b/i;
const HYPE = /\b(game[- ]changer|revolutioni[sz]e|delve|in today's fast-paced|unlock the power|seamless(ly)?|dive (deep )?into|let's dive|cutting-edge|supercharge|ultimate guide|harness the power)\b/i;

const prose = (draft) => draft.sections.flatMap((s) => s.blocks)
  .flatMap((b) => (b.type === 'code' ? [] : [b.text, ...(b.items ?? []), ...(b.header ?? []), ...(b.rows ?? []).flat()]))
  .filter(Boolean).join('\n');

export const wordCount = (draft) => {
  const text = [draft.intro, prose(draft)].join(' ');
  return (text.match(/[\p{L}\p{N}'-]+/gu) ?? []).length;
};

/** Every rule that needs no model. Returns a list of problems, empty when clean. */
export function checkDraft(draft, sources, existingTitles = []) {
  const issues = [];
  const add = (m) => issues.push(m);

  if (!draft?.title || draft.title.length < 20 || draft.title.length > 95) add('title must be 20-95 characters');
  if (!draft?.description || draft.description.length < 80 || draft.description.length > 170) add('description must be 80-170 characters');
  if (!Array.isArray(draft?.tags) || draft.tags.length < 2 || draft.tags.length > 3) add('tags must be 2 or 3 items');
  if (!Array.isArray(draft?.thumb_boxes) || draft.thumb_boxes.length !== 2
    || draft.thumb_boxes.some((b) => !b.label || b.label.length > 24 || !b.text || b.text.length > 44)) {
    add('thumb_boxes must be 2 items: label up to 24 characters, text up to 44');
  }
  if (!Array.isArray(draft?.sections) || draft.sections.length < 3 || draft.sections.length > 7) { add('need 3 to 7 sections'); return issues; }
  if (draft.sections.some((s) => !s.heading || !Array.isArray(s.blocks) || s.blocks.length === 0)) add('every section needs a heading and blocks');
  if (existingTitles.some((t) => t.toLowerCase() === String(draft.title).toLowerCase())) add('title duplicates an existing article');

  const words = wordCount(draft);
  if (words < LIMITS.minWords) add(`too short: ${words} words, need at least ${LIMITS.minWords}`);
  if (words > LIMITS.maxWords) add(`too long: ${words} words, at most ${LIMITS.maxWords}`);

  const text = [draft.title, draft.intro, prose(draft)].join('\n');
  if (FIRST_PERSON.test(text)) add('uses first person (I, my, we, our). Write in second person or neutrally; no personal anecdotes');
  if (INVENTED_EXPERIENCE.test(text)) add('claims personal testing or experience, which did not happen');
  if (HYPE.test(text)) add('uses hype wording; use plain language');
  if (/https?:\/\//i.test(text)) add('prose must not contain links; sources are listed separately');
  if (/\bTODO|lorem ipsum|\[citation|\[source/i.test(text)) add('contains placeholder text');

  for (const [i, b] of draft.sections.flatMap((s) => s.blocks).entries()) {
    if (!['p', 'code', 'list', 'table', 'note'].includes(b.type)) add(`block ${i}: unknown type ${b.type}`);
    if (b.type === 'code') {
      const lines = String(b.text ?? '').trim() ? String(b.text).trim().split('\n').length : 0;
      if (lines === 0) add(`block ${i}: the code block is empty. Put the code in its "text" field`);
      else if (lines > 35) add(`block ${i}: the code block has ${lines} lines; shorten it to 35 or fewer`);
    }
    if (b.type === 'p' && (!b.text || b.text.length > 900)) add(`block ${i}: paragraph empty or over 900 characters`);
    if (b.type === 'list' && !(b.items?.length >= 2)) add(`block ${i}: list needs 2+ items`);
    if (b.type === 'table' && !(b.header?.length >= 2 && b.rows?.length >= 1 && b.rows.every((r) => r.length === b.header.length))) add(`block ${i}: table rows must match the header`);
  }
  if (!draft.sections.flatMap((s) => s.blocks).some((b) => ['code', 'table', 'list'].includes(b.type))) add('needs at least one code block, table or list');

  const claims = draft.claims ?? [];
  if (claims.length < LIMITS.minClaims) add(`list at least ${LIMITS.minClaims} factual claims with quotes`);
  for (const [i, c] of claims.entries()) {
    const source = sources[c.source_index];
    if (!source) { add(`claim ${i}: source_index ${c.source_index} does not exist`); continue; }
    if (!quoteIsOnPage(c.quote, source.text)) add(`claim ${i} ("${String(c.text).slice(0, 60)}"): the quote is not on source ${c.source_index}. Copy it word for word or drop the claim`);
    if (String(c.quote).split(/\s+/).length > 30) add(`claim ${i}: quote longer than 30 words`);
  }
  const used = new Set(claims.map((c) => c.source_index));
  if (used.size < Math.min(LIMITS.minSources, sources.length)) add(`claims must draw on at least ${Math.min(LIMITS.minSources, sources.length)} different sources`);
  return issues;
}
