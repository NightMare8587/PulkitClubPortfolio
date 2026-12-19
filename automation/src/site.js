import fs from 'node:fs';
import path from 'node:path';

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** Articles already on the site, read from the articles page. */
export function readExisting(siteDir) {
  const html = fs.readFileSync(path.join(siteDir, 'articles/index.html'), 'utf8');
  return [...html.matchAll(/<a class="post[^"]*" href="\/([^/"]+)\/">[\s\S]*?<h3>([\s\S]*?)<\/h3>/g)]
    .map((m) => ({ slug: m[1], title: unesc(m[2]).trim() }));
}

const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'is', 'are', 'your', 'you', 'why', 'how', 'what', 'with', 'that', 'this', 'it']);

/** A short, unique URL slug from a title. */
export function slugify(title, taken = new Set()) {
  const words = String(title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);
  const keep = words.filter((w) => !STOP.has(w)).slice(0, 6);
  let base = (keep.length ? keep : words.slice(0, 6)).join('-').slice(0, 56).replace(/-+$/, '') || 'article';
  let slug = base;
  for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
  return slug;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (d) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
export const shortDate = (d) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
export const isoDate = (d) => d.toISOString().slice(0, 10);

export function cardHtml({ slug, title, tags, date }) {
  return `      <a class="post" href="/${slug}/">
        <img class="thumb" src="/img/${slug}.png" alt="" width="1200" height="630" loading="lazy">
        <div class="tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
        <h3>${esc(title)}</h3>
        <p class="pdate">${longDate(date)}</p>
      </a>
`;
}

/** Puts the newest card first on the articles page. */
export function insertCard(html, card) {
  const marker = /^( *)<a class="post[^"]*" href="\//m;
  if (!marker.test(html)) throw new Error('articles page has no card to insert before');
  return html.replace(marker, (m) => card + m);
}

export function insertSitemap(xml, slug, date) {
  const entry = `  <url><loc>https://pulkit.club/${slug}/</loc><lastmod>${isoDate(date)}</lastmod></url>\n`;
  const first = /^ *<url><loc>https:\/\/pulkit\.club\/[^<]+\/<\/loc>.*$/m;
  // after the home and articles entries, before the first article
  const articleEntry = /^ *<url><loc>https:\/\/pulkit\.club\/(?!articles\/)[^/<]+\/<\/loc>/m;
  if (articleEntry.test(xml)) return xml.replace(articleEntry, (m) => entry + m);
  if (!first.test(xml)) throw new Error('sitemap has no entries');
  return xml.replace('</urlset>', `${entry}</urlset>`);
}
