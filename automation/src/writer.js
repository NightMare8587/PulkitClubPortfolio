import { MODELS } from './config.js';
import * as gemini from './gemini.js';

const BLOCK = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['p', 'code', 'list', 'table', 'note'] },
    text: { type: 'string', description: 'Paragraph text for type p or note. Omit for other types.' },
    code: { type: 'string', description: 'The complete source code, only for type code. Omit for other types.' },
    language: { type: 'string', description: 'Language label, only for type code.' },
    items: { type: 'array', items: { type: 'string' }, description: 'Bullet points, only for type list. Omit for other types.' },
    header: { type: 'array', items: { type: 'string' }, description: 'Column titles, only for type table. Omit for other types.' },
    rows: { type: 'array', items: { type: 'array', items: { type: 'string' } }, description: 'Table rows, only for type table. Omit for other types.' },
  },
  required: ['type'],
};

const DRAFT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    description: { type: 'string' },
    tags: { type: 'array', minItems: 2, maxItems: 3, items: { type: 'string' } },
    thumb_boxes: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'object', properties: { label: { type: 'string' }, text: { type: 'string' } }, required: ['label', 'text'] } },
    intro: { type: 'string' },
    sections: { type: 'array', items: { type: 'object', properties: { heading: { type: 'string' }, blocks: { type: 'array', items: BLOCK } }, required: ['heading', 'blocks'] } },
    claims: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, source_index: { type: 'integer' }, quote: { type: 'string' } }, required: ['text', 'source_index', 'quote'] } },
  },
  required: ['title', 'description', 'tags', 'thumb_boxes', 'intro', 'sections', 'claims'],
};

const WRITER_SYSTEM = `You write short, practical technical articles for a developer's personal site (Android, Flutter, React Native, backend and LLM engineering).

Style: plain and direct, second person ("you"), short paragraphs, no hype. Explain what happens and why, then what to check or change. Prefer a small code example or a table when it makes the point faster. Headings are specific, never "Introduction" or "Conclusion".

Hard rules:
- Use ONLY facts found in the SOURCES provided. Every number, threshold, default, version, API name and behaviour you state must be backed by one entry in "claims": a short factual statement, the index of the source, and a quote of at most 25 words copied word for word from that source. If you cannot quote it, do not state it.
- Never write in the first person and never invent experience, benchmarks or measurements (no "I tested", "in my experience", "we saw").
- No links in the text. No placeholder text. No marketing language.
- Code must be short, correct for the API in the sources, and have a language label. Prefer fewer lines.
- Length: about 700 to 1100 words in total. 4 to 6 sections.
- "thumb_boxes" are two short labels for the article's thumbnail: each has a label (up to 24 characters) and a text (up to 44).
- Titles use sentence case ("Why your app's cold start is slow"), not Title Case.
- Code examples must follow examples shown in the sources. Do not explain what a snippet renders, prints or returns unless a source states that outcome for the same code; if unsure, show the snippet and explain only what the sources say about each part.
- Rewrite documentation artifacts (step numbers like "2A", UI labels, "see the figure") into plain wording. No claims that something is "completely predictable", "always" or "never" unless a source says so.
- Put code in a block of type "code", in its "code" field. Set only the fields a block type needs and leave the rest out.
- Write plain text; wrap code identifiers in single backticks.`;

const sourceBlock = (sources) => sources.map((s, i) => `[SOURCE ${i}] ${s.title}\nURL: ${s.url}\n${s.text}`).join('\n\n---\n\n');

/** First draft from a topic and the pages gathered for it. */
export function writeDraft({ topic, sources, notes }) {
  return gemini.json({
    model: MODELS.WRITER,
    system: WRITER_SYSTEM,
    schema: DRAFT_SCHEMA,
    temperature: 0.5,
    prompt: `TOPIC: ${topic.title}\nANGLE: ${topic.angle}\nREADER: a working developer who has hit this problem.\n\nRESEARCH NOTES (leads only; trust the sources, not the notes):\n${notes}\n\nSOURCES:\n${sourceBlock(sources)}`,
  });
}

/** Revision: the same rules, plus the problems the checks found. */
export function reviseDraft({ topic, sources, draft, issues }) {
  return gemini.json({
    model: MODELS.WRITER,
    system: WRITER_SYSTEM,
    schema: DRAFT_SCHEMA,
    temperature: 0.3,
    prompt: `TOPIC: ${topic.title}\n\nSOURCES:\n${sourceBlock(sources)}\n\nCURRENT DRAFT:\n${JSON.stringify(draft)}\n\nPROBLEMS TO FIX (all of them):\n${issues.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nReturn the full corrected article. Remove any statement you cannot back with a quote from the sources.`,
  });
}

const CRITIC_SCHEMA = {
  type: 'object',
  properties: {
    unsupported_statements: { type: 'array', items: { type: 'string' } },
    code_problems: { type: 'array', items: { type: 'string' } },
    wrong_or_misleading: { type: 'array', items: { type: 'string' } },
    title_not_delivered: { type: 'array', items: { type: 'string' }, description: 'Things the title or opening promise that the article never actually explains.' },
    outdated_as_current: { type: 'array', items: { type: 'string' }, description: 'Advice or APIs that are deprecated, legacy or removed in current releases but are presented as the way to do it now.' },
    scores: { type: 'object', properties: { accuracy: { type: 'integer' }, clarity: { type: 'integer' }, usefulness: { type: 'integer' }, originality: { type: 'integer' } }, required: ['accuracy', 'clarity', 'usefulness', 'originality'] },
  },
  required: ['unsupported_statements', 'code_problems', 'wrong_or_misleading', 'title_not_delivered', 'outdated_as_current', 'scores'],
};

const CRITIC_SYSTEM = `You are a strict technical fact-checker and editor. You receive an article draft and the SOURCES it must rest on.

Report:
- unsupported_statements: specific factual statements in the article (numbers, thresholds, defaults, versions, API behaviour, "always/never" claims) that the SOURCES do not support. Quote each statement. General advice and reasoning are fine; concrete facts must be in the sources.
- code_problems: code that would not compile or run as shown, uses APIs the sources do not show or that you know do not exist, or contradicts the text.
- wrong_or_misleading: anything that would mislead a developer who followed it. Before judging, trace every code example yourself line by line and work out what it really does, then compare that with how the article describes it. Treat any described outcome of a code example that the SOURCES do not state for the same code as unsupported.
- title_not_delivered: read the title, then the article. If the title names a specific mechanism, symptom or fix that the article never explains (it drifts into a general overview), list what is missing.
- outdated_as_current: anything described as current practice that you know is deprecated, legacy or replaced (for example old architectures, removed tools, superseded APIs), even if a source page mentions it.
- scores 1-5 for accuracy, clarity, usefulness (does it help someone solve a real problem), originality (not a restatement of the docs). Be hard to impress: 4 means good, 5 is rare.

If everything is sound, return empty lists. Do not invent problems.`;

export function critique({ draft, sources }) {
  return gemini.json({
    model: MODELS.CRITIC,
    system: CRITIC_SYSTEM,
    schema: CRITIC_SCHEMA,
    temperature: 0,
    prompt: `SOURCES:\n${sourceBlock(sources)}\n\nARTICLE (JSON):\n${JSON.stringify({ title: draft.title, intro: draft.intro, sections: draft.sections })}`,
  });
}
