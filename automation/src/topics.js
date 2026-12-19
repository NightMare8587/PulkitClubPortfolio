import { LANES, LIMITS, MODELS } from './config.js';
import * as gemini from './gemini.js';

const SCHEMA = {
  type: 'object',
  properties: {
    topics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          lane: { type: 'string' },
          angle: { type: 'string' },
          search_query: { type: 'string' },
        },
        required: ['title', 'lane', 'angle', 'search_query'],
      },
    },
  },
  required: ['topics'],
};

const SYSTEM = `You suggest article topics for a developer's personal site. Each topic is a specific, practical problem a working developer actually hits, with a clear fix, that official documentation can fully support.

Good titles are concrete and in the site's voice, e.g. "Why your Flutter app janks only on the first run", "Why LazyColumn recomposes everything (and how keys fix it)". Avoid opinion pieces, news, tool comparisons, "best practices" lists and anything that depends on recent releases you are unsure about. Avoid topics about legacy or replaced architectures (for example the old React Native bridge, deprecated Android APIs). Prefer evergreen mechanics: lifecycle, threading, caching, startup, memory, networking, data handling, deployment.

"search_query" is what to search to find the official documentation for it.`;

/** Fresh candidates in the site's lanes that don't repeat what is already there. */
export async function proposeTopics({ existingTitles, recentlyTried = [] }) {
  const out = await gemini.json({
    model: MODELS.TOPICS,
    system: SYSTEM,
    schema: SCHEMA,
    temperature: 0.9,
    prompt: `LANES:\n${LANES.map((l) => `- ${l}`).join('\n')}\n\nALREADY PUBLISHED (do not repeat or closely overlap):\n${existingTitles.map((t) => `- ${t}`).join('\n')}\n\nALREADY TRIED AND REJECTED:\n${recentlyTried.map((t) => `- ${t}`).join('\n') || '(none)'}\n\nSuggest ${LIMITS.topicCandidates} topics spread across different lanes.`,
  });
  return (out.topics ?? []).filter((t) => t.title && t.angle && t.search_query);
}

/** Drops candidates too close to an existing article (or each other), keeping lane variety. */
export async function freshTopics(candidates, existingTitles) {
  if (candidates.length === 0) return [];
  // Titles only: any two "Why your X ..." titles share a shape and look alike otherwise.
  const vectors = await gemini.embed([...existingTitles, ...candidates.map((c) => c.title)]);
  const existing = vectors.slice(0, existingTitles.length);
  const kept = [];
  const keptVectors = [];
  candidates.forEach((c, i) => {
    const v = vectors[existingTitles.length + i];
    const nearest = Math.max(0, ...existing.map((e) => gemini.cosine(e, v)), ...keptVectors.map((e) => gemini.cosine(e, v)));
    if (nearest < LIMITS.similarityMax) { kept.push(c); keptVectors.push(v); }
  });
  return kept;
}
