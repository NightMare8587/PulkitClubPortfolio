import fs from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const font = (weight) => fs.readFileSync(require.resolve(`@fontsource/space-grotesk/files/space-grotesk-latin-${weight}-normal.woff`));

const h = (type, style, children) => ({ type, props: { style: { display: 'flex', ...style }, children } });

/** 1200x630 PNG in the site's thumbnail style: gradient, headline, two key boxes. */
export async function renderThumbnail({ title, tags, boxes }) {
  const big = title.length > 70 ? 56 : 66;
  const tree = h('div', {
    width: 1200, height: 630, padding: '56px 66px', flexDirection: 'column', justifyContent: 'space-between',
    backgroundImage: 'linear-gradient(180deg, #f9e4bb 0%, #f6bf93 45%, #f79a6c 100%)', color: '#1a1210', fontFamily: 'Space Grotesk',
  }, [
    h('div', { flexDirection: 'column' }, [
      h('div', { fontSize: big, fontWeight: 700, lineHeight: 1.06, letterSpacing: -2 }, title),
      h('div', { marginTop: 22, fontSize: 30, fontWeight: 500, color: '#6e3f33' }, tags.join('  ·  ')),
    ]),
    h('div', { gap: 56 }, boxes.map((b) => h('div', {
      flex: 1, flexDirection: 'column', background: '#fff', border: '4px solid #1a1210', padding: '20px 28px',
      boxShadow: '12px 12px 0 #ff5a1f',
    }, [
      h('div', { fontSize: 32, fontWeight: 700 }, b.label),
      h('div', { fontSize: 25, fontWeight: 500, color: '#777', marginTop: 4 }, b.text),
    ]))),
  ]);
  const svg = await satori(tree, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Space Grotesk', data: font(500), weight: 500, style: 'normal' },
      { name: 'Space Grotesk', data: font(700), weight: 700, style: 'normal' },
    ],
  });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
