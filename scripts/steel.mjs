// Photographs the real steel from /work/foundry being heated and left to cool, for the bottom floor of the home page.
// Needs npm run dev. node scripts/steel.mjs   writes public/assets/work/foundry/*.webp, public/assets/og/foundry.jpg and src/data/steel.json
import fs from 'node:fs'; import { chromium } from 'playwright-core';
const N = 56, W = 1440, H = 960, out = 'public/assets/work/foundry/'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] }), p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', e => { console.log('PAGEERROR', e.message); process.exitCode = 1; });
// a door into the page's own engine, for this script only
await p.route('**/src/work/foundry/foundry.js*', async r => { const a = await r.fetch(), s = await a.text(), key = '  window.Foundry = {'; if (!s.includes(key)) throw new Error('foundry.js changed; update scripts/steel.mjs');
  r.fulfill({ response: a, body: s.replace(key, `  window.__steel = { S, furnace, smooth, mix, DAY, NIGHT, climb: v => { furnaceTop = v; }, photo: (size, yaw, pitch, scale, dy = 0) => { const c = { ...cam, yaw, pitch, S: scale, cx: size / 2, cy: size / 2 + dy }; aim(c, S.shape); return glx.picture(S.shape, c, size, S.room, S.day); }, up: () => !!glx && !flat };\n${key}`) }); });
await p.goto((process.env.URL || 'http://localhost:5180/') + 'work/foundry'); await p.waitForFunction(() => window.__steel?.up()); await p.waitForTimeout(600);
const days = await p.evaluate(N => { // heat it from below, turn the fire off, let it cool. Keep a record of every moment
  const { S, furnace, smooth, mix, climb } = window.__steel, h = S.shape.heat, dt = 1 / 120, log = []; S.touched = true; h.clean(); h.record = true; furnace.rate = 9; let dark = 0;
  for (let t = 0; t < 14; t += dt) { const on = t < 3; climb(mix(21, 1150, smooth(0, 2.3, t))); h.step(dt, null, on ? furnace : null); dark = Math.min(1, Math.max(0, dark + (h.max > 470 ? dt / .8 : -dt / 1.2))); log.push({ t: h.t.slice(), peak: h.peak.slice(), dark, max: h.max, time: t }); if (!on && !dark && h.max < 110) break; }
  const hot = log.findIndex(l => l.time >= 2.95), n0 = Math.round(N * .46), pick = i => i < n0 ? log[Math.round(hot * i / (n0 - 1))] : log[Math.round(hot + (log.length - 1 - hot) * Math.pow((i - n0 + 1) / (N - n0), 1.25))];
  window.__f = Array.from({ length: N }, (_, i) => pick(i)); window.__shot = async (i, w, h2, scale, dy, type, q) => { const { S, photo, DAY, NIGHT } = window.__steel, f = window.__f[i], he = S.shape.heat, e = smooth(0, 1, f.dark), size = Math.max(w, h2), u = i / (N - 1); he.t.set(f.t); he.peak.set(f.peak); he.max = f.max; S.day = 1 - e; S.room = DAY.map((v, k) => Math.round(mix(v, NIGHT[k], e))); S.fill = 10; S.sweep = 0;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h2; cv.getContext('2d').putImageData(photo(size, mix(.62, -.42, smooth(0, 1, u)), .1, scale, dy), -(size - w) / 2, -(size - h2) / 2); const bl = await new Promise(r => cv.toBlob(r, type, q)); return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(bl); }); };
  return window.__f.map(f => ({ dark: +f.dark.toFixed(3), max: Math.round(f.max), time: +f.time.toFixed(2) }));
}, N);
let kb = 0; const save = async (file, ...a) => { const d = Buffer.from(await p.evaluate(a => window.__shot(...a), a), 'base64'); fs.writeFileSync(file, d); return d.length / 1024; };
for (let i = 0; i < N; i++) kb += await save(`${out}${String(i).padStart(2, '0')}.webp`, i, W, H, 403, 0, 'image/webp', .9);
const still = await save(out + 'still.webp', N - 1, W * 1.5, H * 1.5, 403 * 1.5, 0, 'image/webp', .92), og = await save('public/assets/og/foundry.jpg', N - 1, 1200, 630, 370, 0, 'image/jpeg', .9);
// how dark the room is in each picture, 0 to 1, so the page around it can match
fs.writeFileSync('src/data/steel.json', JSON.stringify({ n: N, hot: days.reduce((m, d, i) => d.max > days[m].max ? i : m, 0), dark: days.map(d => d.dark) }) + '\n');
console.log(`${N} pictures, ${Math.round(kb)} kB in all, still ${Math.round(still)} kB, share image ${Math.round(og)} kB`); console.log(days.map((d, i) => `${i}:${d.max}/${d.dark}`).join(' ')); await b.close();
