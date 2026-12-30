// What a frame costs, part by part: node scripts/cost.mjs [w] [h] [query] ; LOW=1 for the weaker graphics chip
import { chromium } from 'playwright-core';
const [w = 1920, h = 1080, query = '', floors = '0,1,2,3,4,5,6,7'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', process.env.LOW ? '--force_low_power_gpu' : '--force_high_performance_gpu'] });
const p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.stack?.slice(0, 500)));
await p.goto((process.env.URL || 'http://localhost:5180/') + '?hold' + query); await p.waitForFunction(() => window.ready && window.__live, null, { timeout: 25000 });
const r = await p.evaluate(async floors => {
  const { D, W } = window.__d(), gl = W.renderer.getContext(), px = new Uint8Array(4), out = { gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL).slice(0, 60), q: W.q, dpr: W.dpr };
  document.querySelector('#world').addEventListener('webglcontextlost', () => out.lost = true); const time = fn => { fn(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const n = 12, t = performance.now(); for (let i = 0; i < n; i++) { fn(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t) / n).toFixed(1); };
  for (const f of floors) { window.__go(D.floorScroll(f, f === 7 ? 0 : .5), 60); const R = W.renderer, draw = () => { R.setRenderTarget(null); W.composer.render(1 / 60); }; R.info.autoReset = false; R.info.reset(); draw(); const calls = R.info.render.calls, tris = R.info.render.triangles; R.info.autoReset = true;
    const full = time(draw); R.shadowMap.autoUpdate = false; const noShadowPass = time(draw); W.sun.castShadow = false; R.shadowMap.autoUpdate = true; time(draw); const noShadows = time(draw); W.sun.castShadow = true; const scene = time(() => { R.setRenderTarget(null); R.render(W.scene, W.cam); });
    const hid = W.rooms.filter((r, i) => i !== f); const vis = hid.map(r => r.group.visible); hid.forEach(r => r.group.visible = false); const alone = time(draw); hid.forEach((r, i) => r.group.visible = vis[i]); let cpu = performance.now(); for (let i = 0; i < 20; i++) window.__go(D.floorScroll(f, f === 7 ? 0 : .5), 1); cpu = +((performance.now() - cpu) / 20).toFixed(1); out['floor' + f] = { full, noShadowPass, noShadows, sceneOnly: scene, alone, stepCpu: cpu, calls, ktris: Math.round(tris / 1000) }; }
  return out;
}, floors.split(',').map(Number)); console.log(JSON.stringify(r).replace(/"floor/g, '\n"floor')); await b.close();
