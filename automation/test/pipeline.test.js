import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDraft } from '../src/checks.js';
import { hostAllowed, quoteIsOnPage, pageText } from '../src/sources.js';
import { renderArticle } from '../src/render.js';
import { slugify, insertCard, insertSitemap, cardHtml, readExisting } from '../src/site.js';
import { renderThumbnail } from '../src/thumb.js';
import { cosine } from '../src/gemini.js';

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const sources = [
  { url: 'https://developer.android.com/a', title: 'A', text: 'Android vitals treats a cold start of 5 seconds or longer as excessive. '.repeat(3) },
  { url: 'https://kotlinlang.org/b', title: 'B', text: 'A coroutine scope tracks every coroutine it creates and cancels them together. '.repeat(3) },
];
const para = 'This paragraph explains the mechanism in plain words so that a developer can follow the reasoning and apply the fix to a real project. '.repeat(3).trim();
const good = () => ({
  title: 'Why a coroutine scope cancels its children together',
  description: 'A short, practical explanation of how a scope tracks and cancels the coroutines it starts, and what to check in your own code.',
  tags: ['Android', 'Kotlin'],
  thumb_boxes: [{ label: 'Scope', text: 'tracks its children' }, { label: 'Cancel', text: 'stops them together' }],
  intro: para,
  sections: [
    { heading: 'What a scope tracks', blocks: [{ type: 'p', text: para }, { type: 'p', text: para }] },
    { heading: 'What to check', blocks: [{ type: 'p', text: para }, { type: 'code', language: 'kotlin', text: 'scope.cancel()' }, { type: 'p', text: para }] },
    { heading: 'Common mistakes', blocks: [{ type: 'p', text: para }, { type: 'p', text: para }, { type: 'p', text: para }, { type: 'p', text: para }] },
  ],
  claims: [
    { text: 'x', source_index: 0, quote: 'cold start of 5 seconds or longer as excessive' },
    { text: 'y', source_index: 1, quote: 'tracks every coroutine it creates and cancels them' },
    { text: 'z', source_index: 0, quote: 'Android vitals treats a cold start' },
    { text: 'w', source_index: 1, quote: 'A coroutine scope tracks every coroutine' },
  ],
});

test('a clean, sourced draft passes every check', () => {
  assert.deepEqual(checkDraft(good(), sources, []), []);
});

test('invented quotes, personal experience, hype and links are all rejected', () => {
  const d = good();
  d.claims[0].quote = 'a threshold that appears nowhere in the source';
  d.intro = `In my experience this is a game-changer, see https://example.com. ${para}`;
  const issues = checkDraft(d, sources, []).join('\n');
  assert.match(issues, /quote is not on source/);
  assert.match(issues, /first person/);
  assert.match(issues, /hype/);
  assert.match(issues, /links/);
});

test('too-short drafts, missing code/table and duplicate titles are rejected', () => {
  const d = good();
  d.sections = d.sections.map((s) => ({ ...s, blocks: s.blocks.filter((b) => b.type === 'p').slice(0, 1) }));
  const issues = checkDraft(d, sources, [good().title]).join('\n');
  assert.match(issues, /too short/);
  assert.match(issues, /code block, table or list/);
  assert.match(issues, /duplicates/);
});

test('claims must come from the sources that exist', () => {
  const d = good();
  d.claims[1].source_index = 7;
  assert.match(checkDraft(d, sources, []).join('\n'), /source_index 7 does not exist/);
});

test('only https links on documentation hosts are accepted as sources', () => {
  assert.equal(hostAllowed('https://developer.android.com/topic/x'), true);
  assert.equal(hostAllowed('https://sub.kotlinlang.org/x'), true);
  assert.equal(hostAllowed('http://developer.android.com/x'), false);
  assert.equal(hostAllowed('https://evil-developer.android.com.example.com/x'), false);
  assert.equal(hostAllowed('https://medium.com/some-post'), false);
});

test('quotes match ignoring case and spacing, and short quotes prove nothing', () => {
  assert.equal(quoteIsOnPage('Cold  start of 5 SECONDS', 'a cold start of 5 seconds or more'), true);
  assert.equal(quoteIsOnPage('cold start', 'a cold start'), false);
  assert.equal(pageText('<nav>x</nav><p>Hello &amp; welcome</p><script>1</script>'), 'Hello & welcome');
});

test('rendered pages escape everything the model wrote', () => {
  const d = good();
  d.title = 'Why <script>alert(1)</script> breaks things in Android apps';
  d.sections[0].blocks[0].text = 'Use `a<b` & "quotes" <img src=x onerror=1>';
  d.sections[1].blocks[1].text = 'if (a < b && c > d) { }';
  const html = renderArticle({ slug: 'x', draft: d, sources, date: new Date('2026-12-19T00:00:00Z'), category: 'Android' });
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<img src=x'));
  assert.match(html, /<code>a&lt;b<\/code>/);
  assert.match(html, /if \(a &lt; b &amp;&amp; c &gt; d\)/);
  assert.match(html, /<h2>Sources<\/h2>/);
  assert.match(html, /not reviewed by a person/);
  assert.match(html, /19 Dec 2026/);
});

test('slugs are short, safe and unique', () => {
  assert.equal(slugify("Why your app's cold start takes 4 seconds"), 'app-s-cold-start-takes-4');
  assert.equal(slugify('Same title', new Set(['same-title'])), 'same-title-2');
  assert.match(slugify('../../etc/passwd'), /^[a-z0-9-]+$/);
});

test('cards and sitemap entries go in the right place on the real site files', () => {
  const articles = fs.readFileSync(path.join(siteDir, 'articles/index.html'), 'utf8');
  const date = new Date('2026-12-20T00:00:00Z');
  const next = insertCard(articles, cardHtml({ slug: 'new-one', title: 'A "new" <one>', tags: ['Android'], date }));
  assert.ok(next.indexOf('/new-one/') < next.indexOf('/android-cold-start/'), 'newest first');
  assert.ok(next.includes('A &quot;new&quot; &lt;one&gt;'));
  const sitemap = insertSitemap(fs.readFileSync(path.join(siteDir, 'sitemap.xml'), 'utf8'), 'new-one', date);
  assert.ok(sitemap.indexOf('/new-one/') < sitemap.indexOf('/android-cold-start/'));
  assert.ok(sitemap.indexOf('/articles/') < sitemap.indexOf('/new-one/'));
  const titles = readExisting(siteDir).map((e) => e.title);
  assert.ok(titles.includes("Why your app's cold start takes 4 seconds, and the 3 things I'd check first"));
});

test('the thumbnail renders as a 1200x630 PNG', async () => {
  const png = await renderThumbnail({ title: 'Why a coroutine scope cancels its children together', tags: ['Android', 'Kotlin'], boxes: [{ label: 'Scope', text: 'tracks its children' }, { label: 'Cancel', text: 'stops together' }] });
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

test('cosine similarity', () => {
  assert.ok(Math.abs(cosine([1, 0], [1, 0]) - 1) < 1e-9);
  assert.ok(Math.abs(cosine([1, 0], [0, 1])) < 1e-9);
});

test('"I/O" and ordinary words are not mistaken for first person', () => {
  const d = good();
  d.intro = `Disk I/O on the main thread blocks the first frame. ${para}`;
  assert.ok(!checkDraft(d, sources, []).join('\n').includes('first person'));
});

test('only English pages are used as sources, and language parameters are stripped', async () => {
  const { looksEnglish, canonicalUrl } = await import('../src/sources.js');
  assert.equal(looksEnglish('Modifier order and constraints in Jetpack Compose '.repeat(20)), true);
  assert.equal(looksEnglish('ترتیب اصلاح‌گر و محدودیت در جت‌پک کامپوز '.repeat(20)), false);
  assert.equal(looksEnglish('Compose 布局基础知识 通过只测量一次子项来实现高性能 '.repeat(20)), false);
  assert.equal(canonicalUrl('https://developer.android.com/x?hl=fa&authuser=2#a'), 'https://developer.android.com/x');
  assert.equal(canonicalUrl('https://developer.android.com/x?id=1&hl=tr'), 'https://developer.android.com/x?id=1');
});

test('empty and over-long code blocks get distinct, actionable messages', () => {
  const d = good();
  d.sections[1].blocks[1] = { type: 'code', language: 'kotlin', text: '' };
  assert.match(checkDraft(d, sources, []).join('\n'), /code block is empty/);
  d.sections[1].blocks[1] = { type: 'code', language: 'kotlin', text: 'x\n'.repeat(40) };
  assert.match(checkDraft(d, sources, []).join('\n'), /has 40 lines/);
});


test('archived, legacy and version-pinned documentation is not used as a source', async () => {
  const { isCurrentDoc, hostAllowed } = await import('../src/sources.js');
  assert.equal(isCurrentDoc('https://reactnative.dev/docs/performance'), true);
  assert.equal(isCurrentDoc('https://developer.android.com/develop/ui/compose/performance/stability'), true);
  assert.equal(isCurrentDoc('https://archive.reactnative.dev/docs/next/performance'), false);
  assert.equal(isCurrentDoc('https://reactnative.dev/docs/legacy/native-modules-android'), false);
  assert.equal(isCurrentDoc('https://reactnative.dev/docs/0.88/legacy/native-modules-ios'), false);
  assert.equal(isCurrentDoc('https://docs.example.com/v2.1/guide/'), false);
  assert.equal(hostAllowed('https://gist.github.com/someone/abc'), false);
});
