// Clicks every object, every letter and bare wall, and checks that only the thing under the arrow answers. Then sweeps MEASURE and picks up every letter of BREAK and MEROVA by many different spots.
// node scripts/touch.mjs [w] [h] [jobs: 0,1,2,3,5,7,jaws,hold,street]
import { chromium } from 'playwright-core';
const [w = 1440, h = 810] = process.argv.slice(2, 4).map(Number), want = (process.argv[4] || '').split(',').filter(Boolean), b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'pass' : 'FAIL', n, x); };
const open = async () => {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', e => ok('no page errors', false, e.message)); await p.goto((process.env.URL || 'http://localhost:5180/') + '?hold&q=0'); await p.waitForFunction(() => window.ready && window.__live, null, { timeout: 60000 });
  await p.evaluate(() => { window.T = {
    list: i => { const { W } = window.__d(), R = W.rooms[i]; return [...R.pokes, ...(i === 4 || i === 6 ? R.word.L.map(l => ({ obj: l.g, letter: l, hit: l.hit })) : [])]; },
    pose: k => { const v = []; k.obj.traverse(o => v.push(o.position.x, o.position.y, o.position.z, o.rotation.x, o.rotation.y, o.rotation.z, o.scale.x, o.scale.y)); return v; },
    watch(i, n) { const L = this.list(i), a = L.map(this.pose), far = L.map(() => 0); for (let s = 0; s < n; s++) { window.__go(scrollY, 1); L.forEach((k, j) => this.pose(k).forEach((v, c) => { far[j] = Math.max(far[j], Math.abs(v - a[j][c])); })); } return far; },
    name: k => k.letter ? 'letter ' + k.letter.ch : k.note[0] + ' ' + k.note[1],
    // these never stand still: the kite in the wind, the spring that breathes
    alive: q => q.note?.[0] === 'paper' || q.service === 1,
    // the things that are really joined: gears in mesh, a scale's beam and pans, the service that was picked before
    linked: (a, b) => ['steel', 'bowl'].includes(a.note?.[0]) && ['steel', 'bowl'].includes(b.note?.[0]) || a.service !== undefined && b.service !== undefined,
    // spots on screen where this thing is what's under the arrow
    spots(i, k, n = 9) { const { W, at } = window.__d(), o = k.hit || k.obj, V = k.obj.position.constructor; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; o.updateWorldMatrix(true, true); o.traverse(m => { if (!m.isMesh) return; m.geometry.computeBoundingBox(); const q = m.geometry.boundingBox; for (const x of [q.min.x, q.max.x]) for (const y of [q.min.y, q.max.y]) for (const z of [q.min.z, q.max.z]) { const v = new V(x, y, z).applyMatrix4(m.matrixWorld).project(W.cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } });
      const out = []; for (let a = 1; a < n; a++) for (let c = 1; c < n; c++) { const x = ((x0 + (x1 - x0) * a / n) + 1) / 2 * innerWidth, y = (1 - (y0 + (y1 - y0) * c / n)) / 2 * innerHeight; if (x < 5 || y < 5 || x > innerWidth - 5 || y > innerHeight - 5 || document.elementFromPoint(x, y)?.closest('a,button,.sign__board')) continue; const q = at(x, y); if (q && (q.letter ? q.letter === k.letter : q.obj === (k.hit || k.obj))) out.push([x, y, Math.hypot(a / n - .5, c / n - .5)]); } return out.sort((a, b) => a[2] - b[2]); },
  }; }); return p;
};
const go = (p, i, u, n = 200) => p.evaluate(([i, u, n]) => { const { D } = window.__d(); window.__go(D.floorScroll(i, u), n); }, [i, u, n]);
const clicks = async i => {
  const p = await open(); await go(p, i, i === 0 || i === 7 ? 0 : i === 6 ? .12 : .3); const n = await p.evaluate(i => T.list(i).length, i), miss = [], seen = new Set();
  for (let k = 0; k < n; k += i === 7 && k < 25 ? 3 : 1) {
    const at = (await p.evaluate(([i, k]) => T.spots(i, T.list(i)[k]), [i, k]))[0]; if (!at) continue;
    // point first and let everything settle: the view leans with the mouse, so ask again what's under the arrow
    await p.mouse.move(at[0], at[1]); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.evaluate(() => window.__go(scrollY, 110)); const now = await p.evaluate(([i, x, y]) => { const q = window.__d().at(x, y); return q ? T.list(i).findIndex(k => (k.hit || k.obj) === q.obj) : -1; }, [i, at[0], at[1]]); if (now < 0 || seen.has(now)) continue; seen.add(now);
    const calm = await p.evaluate(i => T.watch(i, 36), i); await p.mouse.down(); await p.mouse.up(); const far = await p.evaluate(i => T.watch(i, 36), i);
    miss.push(...await p.evaluate(([i, k, far, calm]) => { const L = T.list(i), out = [], moved = far.map((f, j) => f > calm[j] * 1.7 + .05); L.forEach((q, j) => { if (moved[j] && j !== k && !T.alive(q) && !T.linked(L[k], q)) out.push(T.name(L[k]) + ' also moved ' + T.name(q)); }); if (far[k] < .03) out.push(T.name(L[k]) + ' did not answer ' + far[k].toFixed(3)); return out; }, [i, now, far, calm]));
  }
  ok(`floor ${i}: ${seen.size} things, each answers alone`, !miss.length, miss.join(' | '));
  // bare wall
  const wall = await p.evaluate(() => { const { at } = window.__d(), out = []; for (let k = 0; k < 400 && out.length < 9; k++) { const x = 40 + (k * 197) % (innerWidth - 160), y = 80 + (k * 113) % (innerHeight - 160); if (!document.elementFromPoint(x, y)?.closest('a,button,.sign__board') && !at(x, y)) out.push([x, y]); } return out; }), stir = []; let n2 = 0;
  for (const [x, y] of wall) { await p.mouse.move(x, y); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.evaluate(() => window.__go(scrollY, 110)); if (await p.evaluate(([x, y]) => !!window.__d().at(x, y), [x, y])) continue; const calm = await p.evaluate(i => T.watch(i, 36), i); if (await p.evaluate(([x, y]) => [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]].some(([a, b]) => window.__d().at(x + a, y + b)), [x, y])) continue; n2++; await p.mouse.click(x, y); const far = await p.evaluate(i => T.watch(i, 36), i); stir.push(...await p.evaluate(([i, far, calm]) => T.list(i).filter((q, j) => !T.alive(q) && far[j] > calm[j] * 1.7 + .05).map(T.name), [i, far, calm])); } ok(`floor ${i}: ${n2} clicks on bare wall move nothing`, !stir.length, stir.join(', ')); await p.close();
};
const jobs = {
  ...Object.fromEntries([0, 1, 2, 3, 5, 7].map(i => [i, () => clicks(i)])),
  // wherever the arrow is on a letter, the jaws are on that letter
  async jaws() {
    const p = await open(); await go(p, 2, .3); await p.mouse.move(400, 300); await p.evaluate(() => new Promise(r => requestAnimationFrame(r))); const r = await p.evaluate(() => { const { W, at } = window.__d(), R = W.rooms[2], word = R.word, out = []; let n = 0; const jaws = word.g.parent.children.length; for (const L of word.L) for (const [x, y] of T.spots(2, { obj: L.g, hit: L.hit, letter: L }, 7)) { at(x, y); window.__go(scrollY, 80); const l = at(x, y)?.letter; if (!l) continue; n++; const [a, b] = R.jaws(), c = l.g.position.x, half = l.w * l.cap * .56; if (Math.abs(a - (c - half)) > .06 || Math.abs(b - (c + half)) > .06) out.push(`${l.ch}@${x | 0},${y | 0} ${a.toFixed(2)}/${b.toFixed(2)} not ${(c - half).toFixed(2)}/${(c + half).toFixed(2)}`); } return { n, out }; }); ok(`jaws stay on the letter at ${r.n} spots, holes and gaps too`, r.n > 100 && !r.out.length, r.out.slice(0, 5).join(' | ')); await p.close();
  },
  async hold(i = 4, u = .5) {
    const p = await open(), bad = [], slip = []; let n = 0; await go(p, i, u, 260); const count = await p.evaluate(i => window.__d().W.rooms[i].word.L.length, i);
    for (let k = 0; k < count; k++) { const all = await p.evaluate(([i, k]) => { const l = window.__d().W.rooms[i].word.L[k]; return T.spots(i, { obj: l.g, hit: l.hit, letter: l }, 5); }, [i, k]); if (!all.length) { bad.push('letter ' + k + ' cannot be reached'); continue; }
      for (let q = 0; q < all.length; q += 4) { const [x, y] = i === 4 ? all[q] : (await p.evaluate(([i, k]) => { const l = window.__d().W.rooms[i].word.L[k]; return T.spots(i, { obj: l.g, hit: l.hit, letter: l }, 5); }, [i, k]))[q] || []; if (x === undefined) continue;
        n++; await p.mouse.move(x, y); await p.mouse.down(); const got = await p.evaluate(([i, k]) => { const { live, W } = window.__d(), S = i === 4 ? live.A : live.B; return S.grab?.it.mesh === W.rooms[i].word.L[k].g; }, [i, k]); if (!got) { bad.push(`${k}@${x | 0},${y | 0}`); await p.mouse.up(); continue; }
        // the spot that was pressed has to stay under the arrow: at rest, on the move, and after a stop
        const off = () => p.evaluate(([i]) => { const { live, W } = window.__d(), S = i === 4 ? live.A : live.B, g = S.grab, V = W.rooms[0].group.position.constructor, o = g.it.mesh, v = new V(g.at.x, g.at.y, g.at.z).applyQuaternion(o.getWorldQuaternion(o.quaternion.clone())).add(o.getWorldPosition(new V())).project(W.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [i]);
        await p.evaluate(() => window.__go(scrollY, 30)); const a = await off(), e0 = Math.hypot(a[0] - x, a[1] - y); for (let s = 1; s <= 8; s++) { await p.mouse.move(x + (w * .5 - x) * s / 8, y + (h * .3 - y) * s / 8); await p.evaluate(() => window.__go(scrollY, 3)); } await p.evaluate(() => window.__go(scrollY, 45)); const c = await off(), e1 = Math.hypot(c[0] - w * .5, c[1] - h * .3), up = await p.evaluate(([i]) => { const { live } = window.__d(), g = (i === 4 ? live.A : live.B).grab, q = g.it.b.rotation(), z = g.it.hq; return Math.abs(q.x * z.x + q.y * z.y + q.z * z.z + q.w * z.w); }, [i]); if ((i === 4 && e0 > 14) || e1 > 14 || up < .995) slip.push(`${k}@${x | 0},${y | 0} ${e0.toFixed(0)}px ${e1.toFixed(0)}px upright ${up.toFixed(3)}`);
        await p.mouse.up(); if (i === 4) await p.evaluate(() => { document.querySelector('[data-fix]').click(); window.__go(scrollY, 200); }); else await p.evaluate(([i, u]) => { const { D } = window.__d(); window.__go(D.floorScroll(5, .3), 30); window.__go(D.floorScroll(i, u), 200); }, [i, u]);
      } }
    ok(`floor ${i}: every letter can be picked up, ${n} different spots`, !bad.length, bad.join(' | ')); ok(`floor ${i}: and stays under the arrow, facing you`, !slip.length, slip.slice(0, 8).join(' | '));
    if (i === 4) { // let go of one, scroll on through the floor: nothing may pull it out of your hands or tidy it while you watch
      const q = await p.evaluate(() => { const l = window.__d().W.rooms[4].word.L[2]; return T.spots(4, { obj: l.g, hit: l.hit, letter: l }, 5)[0]; }); await p.mouse.move(q[0], q[1]); await p.mouse.down(); await p.mouse.move(w * .5, h * .3, { steps: 4 }); await p.evaluate(() => window.__go(scrollY, 30)); await p.mouse.up(); const r = await p.evaluate(() => { const { D, live } = window.__d(), it = live.A.items.filter(i => i.word)[2], y = () => it.b.translation().y; window.__go(scrollY, 120); let up = 9; for (let k = 0; k <= 40; k++) { window.__go(D.floorScroll(4, .5 + .5 * k / 40), 3); up = Math.min(up, Math.hypot(it.b.translation().x - it.hp.x, y() - it.hp.y)); } window.__go(D.floorScroll(6, .1), 60); window.__go(D.floorScroll(4, .2), 90); return { up, home: Math.max(...live.A.items.filter(i => i.word).map(i => { const a = i.b.translation(); return Math.hypot(a.x - i.hp.x, a.y - i.hp.y, a.z - i.hp.z); })) }; }); ok('a letter you dropped is never pulled back up while you watch', r.up > 1, r.up.toFixed(2)); ok('and is back on the shelf when you return', r.home < .05, r.home.toFixed(3)); }
    await p.close();
  },
  street: () => jobs.hold(6, .1),
};
const list = Object.keys(jobs).filter(k => !want.length || want.includes(k)); while (list.length) await Promise.all(list.splice(0, 3).map(async k => { try { await jobs[k](); } catch (e) { ok(k + ' finished', false, e.message.slice(0, 300)); } }));
console.log(bad ? bad + ' failed' : 'all good'); await b.close();
