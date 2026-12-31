// Finds one-frame jumps and flashes: node scripts/still.mjs [w] [h] [query]
// Scrolls the whole page at an even pace (UP=1 for upwards) and reports any single frame that changed far more than the frames around it.
import { chromium } from 'playwright-core';
const [w = 1280, h = 720, q = ''] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', process.env.LOW ? '--force_low_power_gpu' : '--force_high_performance_gpu'] });
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: +w < 800, isMobile: +w < 800 })).newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.message));
await p.goto((process.env.URL || 'http://localhost:5180/') + '?hold' + q); await p.waitForFunction(() => window.ready && window.__live);
// everything is measured in the page from the canvas itself, small, so a floor takes a second or two
if (process.env.UP) await p.evaluate(() => { window.__dir = -1; });
const out = await p.evaluate(async () => {
  const { D, W, S } = window.__d(), cv = document.querySelector('#world'), c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * cv.height / cv.width); const g = c.getContext('2d', { willReadFrequently: true });
  const grab = () => { g.drawImage(cv, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height).data; };
  const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n / (a.length / 4) * 100; };
  const vh = innerHeight, rows = []; let prev = null, k = 0; const ds = [];
  const end = document.querySelector('#work').offsetTop - 1, v = window.__dir || 1, from = v > 0 ? 0 : end, to = v > 0 ? end : 0;   // the building isn't drawn once the last floor covers it
  window.__go(from, 90);
  for (let s = from; v > 0 ? s < to : s > to; s += v * vh * .01) { window.__go(s, 1); const d = grab(); if (prev) ds.push([s / vh, S.st.floor, diff(prev, d)]); prev = d; if (++k % 40 === 0) await new Promise(r => setTimeout(r, 0)); }
  // a jump is a frame that changed far more than the frames on both sides of it
  for (let i = 3; i < ds.length - 3; i++) { const around = [ds[i - 3], ds[i - 2], ds[i - 1], ds[i + 1], ds[i + 2], ds[i + 3]].map(e => e[2]).sort((a, b) => a - b)[3]; if (ds[i][2] > 2.2 && ds[i][2] > around * 1.9 + 1) rows.push(`${ds[i][0].toFixed(2)}vh floor ${ds[i][1].toFixed(2)}: ${ds[i][2].toFixed(1)}% changed (around: ${around.toFixed(1)}%)`); }
  return { frames: ds.length, jumps: rows };
});
console.log(w + 'x' + h, q, JSON.stringify(out, null, 1)); await b.close();
