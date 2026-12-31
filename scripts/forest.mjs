// Photographs the real forest from /work/after-you as summer turns to winter round the swing, for the end of the home page.
// The camera and the wind stand still, so the page can dissolve from one picture to the next. The snow in the air is drawn live, so it's left out here.
// Needs npm run dev. node scripts/forest.mjs (ONLY=wide, tall or share for one part)   writes public/assets/work/after-you/*.webp, public/assets/og/after-you.jpg and src/data/forest.json
import fs from 'node:fs'; import { chromium } from 'playwright-core';
const out = 'public/assets/work/after-you/'; fs.mkdirSync(out, { recursive: true });
// how far the winter has spread from the swing in each picture, in metres
const FRONT = [-9, 1.5, 4, 6.5, 9, 11.5, 14, 17, 20, 24, 29, 36, 46, 999], P = .59;
// to: the sets of pictures made from each view. full is for screens 1840 points wide and more
const VIEWS = { wide: { w: 1600, h: 900, k: 1.6, cam: [.45, 1.8, 1.2, 8, 9, 8.6, 45], to: { full: [2240, 1260], wide: [1760, 990] } }, tall: { w: 540, h: 1080, k: 2, cam: [.35, 2, 1.4, 4.6, 10, 10.4, 45], to: { tall: [840, 1680] } } };
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const url = (process.env.URL || 'http://localhost:5180/') + 'work/after-you?debug&quick&q=1&size=2k', nap = n => new Promise(r => setTimeout(r, n));
const open = async (w, h, k, o = {}) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: k, ...o })).newPage(); p.on('pageerror', e => { console.log('PAGEERROR', e.message); process.exitCode = 1; });
  // a door into the page's own story, for this script only
  await p.route('**/after-you/main.js*', async r => { const a = await r.fetch(); let s = await a.text(); for (const [x, y] of [['S.front = p <= w0', 'S.front = window.__front !== undefined ? window.__front : p <= w0'], ['= route(p); {', '= window.__cam || route(p); {'], ['\nbegin();', '\nwindow.__follow = follow; begin();']]) { if (s.split(x).length !== 2) throw new Error('main.js changed; update scripts/forest.mjs'); s = s.replace(x, y); } r.fulfill({ response: a, body: s }); });
  await p.goto(url); await p.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 40000 }); await nap(900); return p;
};
const table = await b.newPage(); // a page of its own for making the files, away from the heavy forest
const press = (png, w, h, type, q) => table.evaluate(async ([src, w, h, type, q]) => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); return c.toDataURL(type, q).split(',')[1]; }, [png.toString('base64'), w, h, type, q]).then(s => Buffer.from(s, 'base64'));
const only = process.env.ONLY?.split(','), take = async (name, v) => {
  const p = await open(v.w, v.h, v.k, { reducedMotion: 'reduce' }); await p.addStyleTag({ content: 'body > *:not(#forest), main > *:not(#forest) { visibility: hidden !important } #forest { visibility: visible !important }' }); const kb = {};
  for (let i = 0; i < FRONT.length; i++) {
    const draw = first => p.evaluate(([P, front, cam, first]) => { window.__front = front; window.__cam = cam; const { S, C, burnK, hands } = window.after; C['snow.amount'] = 0; S.time = 40; burnK.fill(0); S.p = S.to = S.shown = P; if (first) for (let k = 0; k < 240; k++) hands.step(1 / 60); for (let k = 0; k < 26; k++) { S.nth = k; window.__follow(P, 0); } /* many looks at a still forest make one very sharp picture */ }, [P, FRONT[i], v.cam, first]);
    await draw(!i); await draw(); await nap(90); await draw(); await nap(70); const shot = await p.screenshot({ type: 'png' }); for (const [set, size] of Object.entries(v.to)) { const f = await press(shot, ...size, 'image/webp', +process.env.Q || (set === 'full' ? .8 : .74)); fs.writeFileSync(`${out}${set}-${String(i).padStart(2, '0')}.webp`, f); kb[set] = (kb[set] || 0) + f.length / 1024; }
  }
  console.log(`${name}: ${FRONT.length} pictures; ${Object.entries(kb).map(([k, n]) => `${k} ${Math.round(n)} kB`).join(', ')} in all`); await p.context().close();
};
const share = async () => { // the share image: the title, standing among the trees
  const p = await open(1200, 630, 1.5); await p.addStyleTag({ content: 'body > *:not(#forest), main > *:not(#forest) { visibility: hidden !important } #forest { visibility: visible !important }' }); await p.evaluate(() => window.after.jump(.004)); await nap(2500); const f = await press(await p.screenshot({ type: 'png' }), 1200, 630, 'image/jpeg', .88); fs.writeFileSync('public/assets/og/after-you.jpg', f); console.log(`share image ${Math.round(f.length / 1024)} kB`); };
// one after another: each of them fills a lot of memory
for (const [name, v] of Object.entries(VIEWS)) if (!only || only.includes(name)) await take(name, v);
if (!only || only.includes('share')) await share();
fs.writeFileSync('src/data/forest.json', JSON.stringify({ n: FRONT.length }) + '\n'); await b.close();
