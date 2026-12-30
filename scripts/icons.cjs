// Renders the app icons from public/icon.svg. Needs Playwright with Chromium.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(), svg = fs.readFileSync('public/icon.svg', 'utf8').replace('rx="112"', 'rx="0"');
  for (const [f, s, k] of [['icon-180', 180, 0.86], ['icon-192', 192, 0.86], ['icon-512', 512, 0.86], ['icon-maskable', 512, 0.68]]) {
    const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg.replace('scale(.86)', `scale(${k})`)}`); await p.screenshot({ path: `public/${f}.png` }); await p.close();
  } await b.close();
})();
