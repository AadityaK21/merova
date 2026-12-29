import * as THREE from 'three';
import { Builder, extrude, at, cyl, lathe, torus, mesh, poly, Spring, clamp } from '../kit.js';
import { mats, slab, shell, stop, room, BACK } from './common.js';
import { DRUMS, FLOOR } from '../path.js';
import { Word } from '../word.js';

// one ring of the wall, cut off where the ceiling and floor are
function ripple(cx, cy, r0, r1, depth) {
  const N = 180, ok = a => { const s = Math.sin(a); return [r0, r1].every(r => { const y = cy + s * r; return y < 5.75 && y > FLOOR - .35; }); }, runs = []; let run = null;
  for (let k = 0; k <= N; k++) { const a = -Math.PI / 2 + k / N * Math.PI * 2; if (ok(a)) (run ||= []).push(a); else if (run) { runs.push(run); run = null; } } if (run) runs.push(run);
  if (runs.length === 1 && runs[0].length === N + 1) { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI * 2, false); if (r0 > .05) { const h = new THREE.Path(); h.absarc(0, 0, r0, 0, Math.PI * 2, true); s.holes = [h]; } return [extrude(s, depth, { bevel: .05, curve: 90 })]; }
  return runs.filter(q => q.length > 2).map(q => extrude(poly([...q.map(a => [Math.cos(a) * r1, Math.sin(a) * r1]), ...q.reverse().map(a => [Math.cos(a) * r0, Math.sin(a) * r0])]), depth, { bevel: .05, crease: .4 }));
}
// how a struck skin bends: the first mode of a round membrane
const J0 = x => { const q = x * x / 4; return 1 - q + q * q / 4 - q * q * q / 36 + q * q * q * q / 576; };
const skinGeo = r => { const g = lathe(Array.from({ length: 19 }, (_, k) => { const u = 1 - k / 18; return [u * r, J0(u * 2.405)]; }), 48, 3); return g; };

export function listen(text = 'LISTEN') {
  const i = 1, g = room(i), m = mats(i), b = new Builder(g);
  slab(b, i, m); shell(b, m); stop(b, m.light, i, 1.3);
  // the whole wall is a sound wave, and it moves
  const CY = 2.05, rings = []; for (let k = 0; k < 10; k++) { const r0 = k * .92, r1 = r0 + .92, o = new THREE.Group(); o.position.set(0, CY, BACK - .3); ripple(0, CY, r0, r1, .62).forEach(q => { const e = mesh(q, k % 2 ? m.floor : m.dark, { cast: false }); o.add(e); }); g.add(o); rings.push({ o, r: r0 + .46, base: BACK - .3 + (k % 2 ? .12 : 0) }); }
  const waves = [];
  const word = new Word(g, text, { color: m.f.word, bounce: [.86, .92, 1.2], depth: .26, z: -4.55, side: .5 });
  const horn = s => lathe([[.1, -2.4], [.13, -1.6], [.22, -.9], [.42, -.35], [.8, 0], [1.25, .16], [1.3, .19], [1.3, .13], [.84, -.08], [.36, -.5], [.16, -1.1], [.06, -2.4]].map(p => [p[0] * s, p[1] * s]), 56, 1.2);
  const horns = [[5.35, -1.75, -3.7, .92, -.1], [8.3, -1.35, -3.9, 1.1, .16], [-8.9, -1.5, -3.7, 1.0, -.3]].map(([x, y, z, s, ry], k) => {
    const h = mesh(horn(s), k === 1 ? m.light : m.wall); h.rotation.set(Math.PI / 2 - .12, 0, -ry); h.position.set(x, y, z); g.add(h);
    b.add(m.dark, at(cyl(.07, .1, y - FLOOR + .1, 16), x, (y + FLOOR) / 2, z - 1.2 * s), at(cyl(.5, .6, .14, 32), x, FLOOR + .07, z - 1.2 * s));
    return { h, sp: new Spring(0, 260, 9), x };
  });
  // drums, each tuned; the skin really dips where it is hit
  const drums = DRUMS.map((d, k) => {
    const h = d.top - FLOOR, grp = new THREE.Group(); grp.position.set(d.x, FLOOR, 0); g.add(grp);
    const bulge = lathe([[d.r * .78, 0], [d.r * .86, .04], [d.r, h * .3], [d.r * 1.04, h * .5], [d.r * .99, h * .78], [d.r * .93, h - .05], [d.r * .93, h - .02], [d.r * .5, h - .4], [0, h - .4], [0, 0]], 64, .5);
    const skin = new THREE.Group(), sk = mesh(skinGeo(d.r * .93), m.light, { cast: false }), eye = mesh(skinGeo(d.r * .93), m.deep, { cast: false }); eye.scale.set(.44, 1, .44); skin.add(sk, eye); skin.position.y = h; grp.add(skin);
    grp.add(mesh(bulge, k % 2 ? m.wall : m.floor), mesh(at(torus(d.r * .95, .085, 72), 0, h - .06, 0, Math.PI / 2), m.light));
    const lace = new Builder(grp), p = (a, rr, y) => new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    for (let q = 0; q < 32; q++) { const a = Math.floor(q / 2) / 16 * Math.PI * 2, a2 = a + (q % 2 ? 1 : -1) * Math.PI / 16; lace.add(m.dark, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p(a, d.r * .97, h - .12), p((a + a2) / 2, d.r * 1.26, h * .5), p(a2, d.r * .9, .12)), 14, .022, 6)); }
    lace.done();
    return { grp, sk, eye, sp: new Spring(0, 900, 9), sq: new Spring(0, 240, 10) };
  });
  b.done();
  const wave = (x, p) => { waves.push({ x, p, t: 0 }); if (waves.length > 6) waves.shift(); };
  const hit = (k, p) => { drums[k].sp.kick(-9 * p); drums[k].sq.kick(-3.2 * p); wave(0, p); horns.forEach((h, j) => h.sp.kick((3 + j) * p * (.6 + .4 * ((k + j) % 3)))); };
  // how far something at distance d is pushed by every wave passing through
  const push = d => { let s = 0; for (const w of waves) { const x = w.t * 11 - d; if (x > 0) s += w.p * Math.sin(x * 2.1) * Math.exp(-x * .55); } return s; };
  return {
    group: g, hit, word,
    pokes: [...drums.map((d, k) => ({ obj: d.grp, kick: (p = 1) => hit(k, .9 * p), note: ['skin', k] })), ...horns.map((h, k) => ({ obj: h.h, kick: (p = 1) => { h.sp.kick(7 * p); wave(h.x, .5 * p); }, note: ['brass', k] })), ...word.pokes({ over: (l, on) => { l.z.to = on ? .16 : 0; l.buzz = on ? 1 : 0; }, kick: (l, p) => { l.z.kick(3 * p); l.buzz = Math.max(l.buzz || 0, p); wave(l.g.position.x + word.g.position.x, .8 * p); }, note: 'hum' })],
    update(dt, W) {
      for (const w of waves) w.t += dt; while (waves.length && waves[0].t > 3) waves.shift();
      rings.forEach(r => { r.o.position.z = r.base + clamp(push(r.r) * .32, -.3, .4); r.o.position.x = word.tight ? word.g.position.x : 0; });
      word.place(W, { y: .78, cap: 2.75, rows: text.length < 6 ? [text.length] : [3, 3], tall: 4.2, ny: text.length < 6 ? 1.9 : -.1 }); word.step(dt);
      word.L.forEach((l, k) => { l.m.position.z += clamp(push(Math.abs(l.g.position.x)) * .1, -.08, .14); l.buzz = (l.buzz || 0) * (l.over ? 1 : Math.exp(-3 * dt)); if (l.buzz > .01) { const a = Math.sin(W.time * (58 + k * 9)) * l.buzz; l.m.scale.x *= 1 + a * .022; l.m.scale.y *= 1 - a * .022; } });
      for (const d of drums) { const v = clamp(d.sp.step(dt), -.3, .3), q = clamp(d.sq.step(dt), -.12, .12), s = Math.abs(v) < .002 ? .002 : v; d.sk.scale.y = s; d.eye.scale.y = s; d.eye.position.y = .012; d.sk.position.y = 0; d.grp.scale.set(1 - q * .5, 1 + q, 1 - q * .5); }
      for (const h of horns) { const v = clamp(h.sp.step(dt), -.3, .3); h.h.scale.set(1 + v, 1 - v * .4, 1 + v); }
    },
  };
}
