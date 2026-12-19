import { esc, shortDate } from './site.js';

const inline = (text) => esc(text).replace(/`([^`\n]+)`/g, '<code>$1</code>');

function block(b) {
  switch (b.type) {
    case 'p': return `  <p>${inline(b.text)}</p>`;
    case 'note': return `  <p class="note">${inline(b.text)}</p>`;
    case 'code': return `  <pre><code>${esc(b.text.replace(/\n+$/, ''))}</code></pre>`;
    case 'list': return `  <ul>\n${b.items.map((i) => `    <li>${inline(i)}</li>`).join('\n')}\n  </ul>`;
    case 'table':
      return `  <table class="tbl">\n    <tr>${b.header.map((h) => `<th>${inline(h)}</th>`).join('')}</tr>\n${b.rows.map((r) => `    <tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('\n')}\n  </table>`;
    default: throw new Error(`cannot render block ${b.type}`);
  }
}

/** The article page, in the same shell as the hand-written ones. Nothing from the model is inserted unescaped. */
export function renderArticle({ slug, draft, sources, date, category }) {
  const url = `https://pulkit.club/${slug}/`;
  const img = `https://pulkit.club/img/${slug}.png`;
  const title = esc(draft.title);
  const desc = esc(draft.description);
  const used = [...new Set(draft.claims.map((c) => c.source_index))].sort((a, b) => a - b);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — Pulkit Loya</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#f4936a">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Pulkit Loya">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${img}">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/article.css?v=11">
</head>
<body>
<main class="wrap">
  <a class="back" href="/articles/">← all articles</a>
  <p class="meta">${esc(category)} · ${shortDate(date)}</p>
  <h1>${title}</h1>
  <div class="rule"></div>

  <p>${inline(draft.intro)}</p>
${draft.sections.map((s) => `
  <h2>${inline(s.heading)}</h2>
${s.blocks.map(block).join('\n')}`).join('\n')}

  <h2>Sources</h2>
  <ul>
${used.map((i) => `    <li><a href="${esc(sources[i].url)}" target="_blank" rel="noopener">${esc(sources[i].title)}</a></li>`).join('\n')}
  </ul>
  <p class="note">Drafted with AI and checked automatically against the sources above, not reviewed by a person before publishing. If something looks wrong, check the source and tell me.</p>
</main>
</body>
</html>
`;
}
