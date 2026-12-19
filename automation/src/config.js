/** Everything tunable in one place. */

export const MODELS = {
  TOPICS: 'gemini-3.5-flash-lite',
  RESEARCH: 'gemini-3.5-flash',
  WRITER: 'gemini-3.5-flash',
  CRITIC: 'gemini-3.5-flash',
  EMBEDDING: 'gemini-embedding-001',
};

/** What the site writes about. */
export const LANES = [
  'Android (Kotlin, Jetpack Compose, performance, Play Store)',
  'Flutter and Dart',
  'React Native',
  'Backend and APIs (Node.js, databases, deployment)',
  'Building with LLMs (Gemini API, structured output, RAG, evaluation)',
];

/**
 * Sources an article may rest on: official documentation and the projects' own
 * sites. A claim is only accepted when its quote is found on one of these.
 */
export const ALLOWED_HOSTS = [
  'developer.android.com', 'source.android.com', 'kotlinlang.org', 'developer.apple.com',
  'flutter.dev', 'docs.flutter.dev', 'dart.dev', 'api.flutter.dev', 'pub.dev',
  'reactnative.dev', 'react.dev', 'expo.dev', 'docs.expo.dev',
  'nodejs.org', 'developer.mozilla.org', 'postgresql.org', 'mongodb.com', 'redis.io',
  'firebase.google.com', 'cloud.google.com', 'ai.google.dev', 'developers.google.com',
  'fastify.dev', 'docs.railway.com', 'vercel.com', 'nextjs.org', 'docs.github.com',
  'android-developers.googleblog.com', 'blog.jetbrains.com',
];

export const LIMITS = {
  articlesPerRun: 2,
  dailyCap: 2,
  maxDraftRounds: 4,
  topicCandidates: 8,
  topicTriesPerSlot: 2,
  minSources: 2,
  maxSources: 4,
  sourceChars: 14000,
  minWords: 550,
  maxWords: 1500,
  minClaims: 4,
  similarityMax: 0.88,
  // Originality is held lower: an article built only from official docs is a restatement by design.
  criticMinScores: { accuracy: 4, clarity: 4, usefulness: 4, originality: 3 },
};

export const BOT = { name: 'Pulkit Club Article Bot', email: 'article-bot@users.noreply.github.com' };
export const COMMIT_PREFIX = 'Auto article:';
export const REPO = 'NightMare8587/PulkitClubPortfolio';
export const SITE_URL = 'https://pulkit.club';
