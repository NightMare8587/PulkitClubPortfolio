import { ALLOWED_HOSTS, LIMITS } from './config.js';

const USER_AGENT = 'Mozilla/5.0 (compatible; PulkitClubBot/1.0)';

export function hostAllowed(url) {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'https:') return false;
    const host = hostname.toLowerCase();
    return ALLOWED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch { return false; }
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&rsquo;': "'", '&lsquo;': "'", '&ndash;': '-', '&mdash;': '-' };

/** Visible text of an HTML page. */
export function pageText(html, max = LIMITS.sourceChars) {
  return String(html ?? '')
    .replace(/<(script|style|noscript|svg|nav|footer|header)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[#\w]+;/g, (e) => ENTITIES[e] ?? ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

const squash = (s) => String(s ?? '').toLowerCase().replace(/[\s\u00a0]+/g, ' ').replace(/[‘’“”"'`]/g, '').trim();

/** Is the quote on the page, ignoring case, spacing and quote marks? */
export function quoteIsOnPage(quote, text) {
  const q = squash(quote);
  return q.length >= 12 && squash(text).includes(q);
}

/**
 * Current documentation only. Archived, legacy and version-pinned pages describe
 * how things used to work, and an article built on them would teach it as current.
 */
export function isCurrentDoc(url) {
  try {
    const { hostname, pathname } = new URL(url);
    if (/^(archive|legacy|old)\./i.test(hostname)) return false;
    if (/\/(legacy|archive|archived|deprecated|versions?)(\/|$)/i.test(pathname)) return false;
    if (/\/docs\/(next|\d+\.\d+(\.\d+)?)(\/|$)/i.test(pathname)) return false;
    if (/\/(v\d+(\.\d+)*|\d+\.x)\//i.test(pathname)) return false;
    return true;
  } catch { return false; }
}

/** English pages only: the quotes are checked against this text, and a reviewer has to be able to read it. */
export function looksEnglish(text) {
  const sample = String(text).slice(0, 4000);
  const letters = (sample.match(/\p{L}/gu) ?? []).length || 1;
  const nonLatin = (sample.match(/[^\u0000-\u024f\s\d\p{P}\p{S}]/gu) ?? []).length;
  return nonLatin / letters < 0.03;
}

/** The same page without the language and account parameters that pick a translation. */
export function canonicalUrl(url) {
  try {
    const u = new URL(url);
    for (const k of ['hl', 'authuser', 'gl']) u.searchParams.delete(k);
    u.hash = '';
    return u.toString();
  } catch { return url; }
}

const tidyTitle = (raw) => String(raw ?? '').replace(/&[#\w]+;/g, (e) => ENTITIES[e] ?? ' ').replace(/\s+/g, ' ').split(/\s+\|\s+/)[0].trim();

/**
 * Follows a (possibly redirecting) link to the real page and reads it.
 * Returns null unless the final page is on an allowed host and has real text.
 */
export async function fetchSource(uri) {
  try {
    const response = await fetch(uri, {
      redirect: 'follow',
      signal: AbortSignal.timeout(20_000),
      headers: { 'user-agent': USER_AGENT, accept: 'text/html,*/*;q=0.5', 'accept-language': 'en-US,en;q=0.9' },
    });
    const finalUrl = canonicalUrl(response.url);
    if (!response.ok || !hostAllowed(finalUrl) || !isCurrentDoc(finalUrl)) { await response.body?.cancel().catch(() => {}); return null; }
    if (!/html/i.test(response.headers.get('content-type') ?? '')) { await response.body?.cancel().catch(() => {}); return null; }
    const html = (await response.text()).slice(0, 2_000_000);
    const text = pageText(html);
    if (text.length < 800 || !looksEnglish(text)) return null;
    const title = tidyTitle(/<title[^>]*>([^<]*)/i.exec(html)?.[1]) || finalUrl;
    return { url: finalUrl, title: title.slice(0, 140), text };
  } catch { return null; }
}

/** Up to `max` distinct readable sources from a list of links. */
export async function gatherSources(uris, max = LIMITS.maxSources) {
  const found = [];
  const seen = new Set();
  for (const uri of [...new Set(uris)]) {
    if (found.length >= max) break;
    const source = await fetchSource(uri);
    if (!source || seen.has(source.url)) continue;
    seen.add(source.url);
    found.push(source);
  }
  return found;
}
