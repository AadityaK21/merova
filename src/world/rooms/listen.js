import * as THREE from 'three';
import { Builder, extrude, at, cyl, lathe, torus, mesh, poly, plaster, Spring, clamp } from '../kit.js';
import { mats, slab, shell, stop, room, BACK } from './common.js';
import { DRUMS, FLOOR } from '../path.js';
import { Word } from '../word.js';

// one ring of the wall, cut level where it meets the ceiling and the floor
function ripple(cy, r0, r1, depth) {
  const top = 5.75 - cy, low = FLOOR - .35 - cy, line = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / n; return [Math.cos(a) * r, clamp(Math.sin(a) * r, low, top)]; });
  const PI = Math.PI, solid = (o, holes) => extrude(poly(o, holes), depth, { bevel: .05, crease: .4 });
  if (r0 < Math.min(top, -low)) return [solid(line(r1, 0, PI * 2, 160).slice(1), r0 > .05 ? [line(r0, PI * 2, 0, 120).slice(1)] : [])];
  // where the ring's inner edge runs into the ceiling, and (for the big ones) the floor
  const up = Math.asin(Math.min(1, top / r0)), dn = Math.asin(Math.min(1, -low / r0)), runs = r0 < -low ? [[PI - up, PI * 2 + up]] : [[PI - up, PI + dn], [PI * 2 - dn, PI * 2 + up]];
  return runs.map(([a, z]) => solid([...line(r1, a, z, 120), ...line(r0, z, a, 120)]));
}
// How a struck skin bends: the first mode of a round membrane. The black centre is cut from the same curve, so it can never come away from the rest.
const J0 = x => { const q = x * x / 4; return 1 - q + q * q / 4 - q * q * q / 36 + q * q * q * q / 576; };
const skinGeo = (r, part = 1) => lathe(Array.from({ length: 19 }, (_, k) => { const u = (1 - k / 18) * part; return [u * r, J0(u * 2.405)]; }), 56, 3);
const EYE = .44;

export function listen(text = 'LISTEN') {
  const i = 1, g = room(i), m = mats(i), b = new Builder(g);
  slab(b, i, m); shell(b, m); stop(b, m.light, i, 1.3);
  // the whole wall is a sound wave: each ring is its own piece, pushed out and lit as a wave goes through it
  const CY = 2.05, W0 = .92, rings = Array.from({ length: 10 }, (_, k) => { const o = new THREE.Group(), mat = plaster(k % 2 ? m.f.floor : m.f.dark, { bounce: m.f.bounce }), base = BACK - .3 + (k % 2 ? .12 : 0); o.position.set(0, CY, base); ripple(CY, k * W0, (k + 1) * W0, .62).forEach(q => o.add(mesh(q, mat, { cast: false }))); g.add(o); return { o, mat, r: (k + .5) * W0, base }; }), GLOW = new THREE.Color(m.f.light);
  const waves = [];
  const word = new Word(g, text, { color: m.f.word, bounce: [.86, .92, 1.2], depth: .26, z: -4.55, side: .5 });
  const horn = s => lathe([[.1, -2.4], [.13, -1.6], [.22, -.9], [.42, -.35], [.8, 0], [1.25, .16], [1.3, .19], [1.3, .13], [.84, -.08], [.36, -.5], [.16, -1.1], [.06, -2.4]].map(p => [p[0] * s, p[1] * s]), 56, 1.2);
  const horns = [[5.35, -1.75, -3.7, .92, -.1], [8.3, -1.35, -3.9, 1.1, .16], [-8.9, -1.5, -3.7, 1.0, -.3]].map(([x, y, z, s, ry], k) => {
    const h = mesh(horn(s), k === 1 ? m.light : m.wall, { receive: false }); h.rotation.set(Math.PI / 2 - .12, 0, -ry); h.position.set(x, y, z); g.add(h);
    b.add(m.dark, at(cyl(.07, .1, y - FLOOR + .1, 16), x, (y + FLOOR) / 2, z - 1.2 * s), at(cyl(.5, .6, .14, 32), x, FLOOR + .07, z - 1.2 * s));
    return { h, sp: new Spring(0, 260, 11), x, z };
  });
  // Drums, each tuned; the skin really dips where it is hit. Both its faces are drawn: a dip is the bulge turned inside out, and a one-sided skin simply vanishes.
  const [hide, black] = [m.f.light, m.f.deep].map(c => { const q = plaster(c, { bounce: m.f.bounce }); q.side = THREE.DoubleSide; return q; });
  const drums = DRUMS.map((d, k) => {
    const h = d.top - FLOOR, grp = new THREE.Group(); grp.position.set(d.x, FLOOR, 0); g.add(grp);
    const bulge = lathe([[d.r * .78, 0], [d.r * .86, .04], [d.r, h * .3], [d.r * 1.04, h * .5], [d.r * .99, h * .78], [d.r * .93, h - .05], [d.r * .93, h - .02], [d.r * .5, h - .4], [0, h - .4], [0, 0]], 64, .5);
    const skin = new THREE.Group(), sk = mesh(skinGeo(d.r * .93), hide, { cast: false }), eye = mesh(skinGeo(d.r * .93, EYE), black, { cast: false }); eye.position.y = .012; skin.add(sk, eye); skin.position.y = h; grp.add(skin);
    grp.add(mesh(bulge, k % 2 ? m.wall : m.floor), mesh(at(torus(d.r * .95, .085, 72), 0, h - .06, 0, Math.PI / 2), m.light));
    const lace = new Builder(grp), p = (a, rr, y) => new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    for (let q = 0; q < 32; q++) { const a = Math.floor(q / 2) / 16 * Math.PI * 2, a2 = a + (q % 2 ? 1 : -1) * Math.PI / 16; lace.add(m.dark, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p(a, d.r * .97, h - .12), p((a + a2) / 2, d.r * 1.26, h * .5), p(a2, d.r * .9, .12)), 14, .022, 6)); }
    lace.done();
    // the sound leaving it
    const ring = new THREE.Mesh(torus(d.r, .035, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: m.f.word, transparent: true, depthWrite: false })); ring.visible = false; g.add(ring);
    return { grp, sk, eye, ring, rt: 0, rp: 0, y: d.top, x: d.x, sp: new Spring(0, 900, 8), sq: new Spring(0, 240, 10), tap: new Spring(0, 240, 10) };
  });
  b.done();
  const wave = (x, p, still) => { waves.push({ x, p, t: 0, still }); if (waves.length > 6) waves.shift(); };
  // the ball's hits shake the horns and the word; yours move only the drum you hit, and send light through the wall
  const hit = (k, p, mine) => { const d = drums[k]; if (mine && p < .5) { d.sp.kick(-1.1); d.tap.kick(-.6); return; } d.sp.kick(-1.7 * p); mine ? d.tap.kick(-1.4 * p) : d.sq.kick(-.8 * p); d.rt = 0; d.rp = p; wave(0, p, mine); if (!mine) horns.forEach((h, j) => h.sp.kick((1.1 + j * .25) * p)); };
  // how far something at distance d is pushed by every wave passing through, and how bright the front of the wave is there
  const push = (d, all) => { let s = 0; for (const w of waves) { if (w.still && !all) continue; const x = w.t * 11 - d; if (x > 0) s += w.p * Math.sin(x * 2.1) * Math.exp(-x * .55); } return s; };
  const lit = d => { let s = 0; for (const w of waves) { const x = w.t * 11 - d; s += w.p * Math.exp(-((x - .5) ** 2) / .7) * Math.exp(-w.t * 1.1); } return s; };
  return {
    group: g, hit, word,
    pokes: [...drums.map((d, k) => ({ obj: d.grp, kick: (p = 1) => hit(k, .9 * p, true), note: ['skin', k] })), ...horns.map((h, k) => ({ obj: h.h, kick: (p = 1) => { h.sp.kick(2.4 * p); if (p > .5) wave(h.x, .5 * p, true); }, note: ['brass', k] })), ...word.pokes({ over: (l, on) => { l.z.to = on ? .16 : 0; l.buzz = on ? 1 : 0; }, kick: (l, p) => { l.z.kick(3 * p); l.buzz = Math.max(l.buzz || 0, p); wave(l.g.position.x + word.g.position.x, .8 * p, true); }, note: 'hum' })],
    update(dt, W) {
      for (const w of waves) w.t += dt; while (waves.length && waves[0].t > 3) waves.shift();
      rings.forEach(r => { r.o.position.z = r.base + clamp(push(r.r, true) * .3, -.24, .28); r.o.position.x = word.tight ? word.g.position.x : 0; r.mat.emissive.copy(GLOW).multiplyScalar(clamp(lit(r.r) * 1.15, 0, 1)); });
      word.place(W, { y: .78, cap: 2.75, rows: text.length < 6 ? [text.length] : [3, 3], tall: 4.2, ny: text.length < 6 ? 1.9 : -.1 }); word.step(dt);
      word.L.forEach((l, k) => { l.m.position.z += clamp(push(Math.abs(l.g.position.x)) * .09, -.02, .12); l.buzz = (l.buzz || 0) * (l.over ? 1 : Math.exp(-3 * dt)); if (l.buzz > .01) { const a = Math.sin(W.time * (58 + k * 9)) * l.buzz; l.m.scale.x *= 1 + a * .022; l.m.scale.y *= 1 - a * .022; } });
      drums.forEach((d, k) => {
        // while the ball is on it the skin is exactly as deep as the ball is; the ringing comes after
        const on = W.press?.i === k ? W.press : null, held = on ? on.k : 0, ring = clamp(d.sp.step(dt), -.07, .07) * (1 - held), q = clamp(d.sq.step(dt), -.035, .035) * (1 - held) + clamp(d.tap.step(dt), -.06, .06), v = ring - (on ? on.d : 0), s = Math.abs(v) < .002 ? .002 : v;
        d.sk.scale.y = d.eye.scale.y = s; d.grp.scale.set(1 - q * .5, 1 + q, 1 - q * .5);
        d.rt += dt; const u = d.rt / .75; d.ring.visible = u < 1; if (u < 1) { const e = 1 - (1 - u) ** 3; d.ring.position.set(d.x, d.y + .06 + e * .5, 0); d.ring.scale.set(1 + e * .85, Math.max(.01, 1 - u), 1 + e * .85); d.ring.material.opacity = (1 - u) ** 1.5 * .75 * Math.min(1, d.rp * 1.4); }
      });
      for (const h of horns) { const v = clamp(h.sp.step(dt), -.09, .09); h.h.scale.set(1 + v, 1 - v * .5, 1 + v); h.h.position.z = h.z + v * 1.6; }
    },
  };
}
