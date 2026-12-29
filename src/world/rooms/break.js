import * as THREE from 'three';
import { Builder, block, box, at, cyl, ball, torus, mesh, extrude, poly, plaster, archPath as arch, lerp } from '../kit.js';
import { mats, slab, shell, pipe, stop, room, circle, BACK, FRONT } from './common.js';
import { FLOOR, LOOP, R, NOTCH } from '../path.js';
import { FLOORS } from '../palette.js';
import { Word } from '../word.js';

// loose pieces, painted in every other floor's pigment
const C = [FLOORS[0].wall, FLOORS[1].wall, FLOORS[2].wall, FLOORS[3].wall, FLOORS[5].wall, FLOORS[6].wall];
export function looseSet() {
  const M = (pts, d) => extrude(poly(pts), d, { bevel: .04 });
  const fold = s => at(M([[-.68, -.56], [.16, -.56], [.16, -.28], [-.68, .56]].map(p => [p[0] * s, p[1] * s]), .42 * s), 0, 0, -.21 * s);
  const archB = s => { const q = new THREE.Shape(); q.moveTo(-.7 * s, -.4 * s); q.lineTo(-.7 * s, 0); q.absarc(0, 0, .7 * s, Math.PI, 0, true); q.lineTo(.7 * s, -.4 * s); q.lineTo(.34 * s, -.4 * s); q.lineTo(.34 * s, 0); q.absarc(0, 0, .34 * s, 0, Math.PI, false); q.lineTo(-.34 * s, -.4 * s); q.lineTo(-.7 * s, -.4 * s); return at(extrude(q, .5 * s, { bevel: .04 }), 0, 0, -.25 * s); };
  const kinds = [
    s => ({ geo: box(.9 * s, .9 * s, .9 * s, .07), col: ['cuboid', .45 * s, .45 * s, .45 * s] }), s => ({ geo: ball(.5 * s, 40), col: ['ball', .5 * s] }),
    s => ({ geo: cyl(.42 * s, .42 * s, 1.0 * s, 48), col: ['cylinder', .5 * s, .42 * s] }), s => ({ geo: archB(s), col: ['hull'] }), s => ({ geo: fold(s * 1.1), col: ['hull'] }),
    s => ({ geo: cyl(.001, .55 * s, 1.0 * s, 48), col: ['cone', .5 * s, .55 * s] }), s => ({ geo: box(1.7 * s, .3 * s, .5 * s, .06), col: ['cuboid', .85 * s, .15 * s, .25 * s] }), s => ({ geo: torus(.44 * s, .17 * s, 48).rotateX(Math.PI / 2), col: ['hull'] }),
  ];
  const out = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 30; k++) { const s = .78 + rnd() * .5, d = kinds[k % kinds.length](s); out.push({ ...d, color: k % 7 === 6 ? '#f4f5f8' : C[(k * 5 + (k >> 2)) % C.length], x: lerp(-7.4, 7.6, (k * .618) % 1), y: FLOOR + .8 + (k % 3) * 1.15, z: -3.9 + ((k * .37) % 1) * 1.9, rx: rnd() * 6, ry: rnd() * 6, rz: rnd() * 6 }); }
  return out;
}
export const LEDGE = .5;
export function breakRoom() {
  const i = 4, g = room(i), m = mats(i), b = new Builder(g), red = plaster(FLOORS[3].wall, { bounce: [1.1, .95, .95] });
  slab(b, i, m); pipe(b, m.light, i, 1); stop(b, m.light, i, 1.2);
  const wins = []; for (let k = 0; k < 5; k++) wins.push(arch(-9.6 + k * 4.8, FLOOR + 1.6, 2.5, 4.6)); shell(b, m, { holes: wins, thick: .9 });
  b.add(m.light, block(-14, FLOOR, BACK - 3.2, 14, 6, BACK - 3)); for (let k = 0; k < 5; k++) b.add(m.floor, block(-11.05 + k * 4.8, FLOOR + 1.42, BACK - .9, -8.15 + k * 4.8, FLOOR + 1.6, BACK + .28));
  // a ledge for the word. It's only standing there: nothing holds it up
  b.add(m.light, block(-8.6, LEDGE - .3, -5.2, 8.6, LEDGE, -3.4)); for (let k = 0; k < 6; k++) b.add(m.dark, at(box(.16, .95, .9, .04), -7.5 + k * 3, LEDGE - .72, -4.75));
  const word = new Word(g, 'BREAK', { color: m.f.word, bounce: [1.1, .9, .9], depth: .32, z: -4.55, side: .62 });
  // the loop, a painted steel ribbon
  const N = 150, r = LOOP.r + R, th = .13, hw = .5, pos = [], idx = []; for (let k = 0; k <= N; k++) { const u = k / N, a = -Math.PI / 2 - u * Math.PI * 2, z = LOOP.dz * Math.cos(u * Math.PI), c = Math.cos(a), s = Math.sin(a), cy = FLOOR + R + LOOP.r; for (const [rr, zz] of [[r, -hw], [r, hw], [r + th, hw], [r + th, -hw]]) pos.push(LOOP.x + c * rr, cy + s * rr, z + zz); if (k) { const p = (k - 1) * 4, q = k * 4; for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; idx.push(p + e, q + e, p + f, p + f, q + e, q + f); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); let flat = geo.toNonIndexed(); flat.computeVertexNormals(); red.side = THREE.DoubleSide; b.add(red, flat);
  for (const [x, z] of [[-2.55, -1.35], [2.55, 1.35]]) b.add(m.dark, at(cyl(.09, .09, 2.2, 20), x, FLOOR + 1.1, z * .5), at(cyl(.3, .34, .1, 32), x, FLOOR + .05, z * .5));
  b.done();
  const loose = looseSet(); const cache = new Map(), mat = c => { if (!cache.has(c)) cache.set(c, plaster(c, { grain: .7, bounce: [1, 1, 1] })); return cache.get(c); };
  const pieces = loose.map(l => { const o = mesh(l.geo, mat(l.color)); o.position.set(l.x, l.y, l.z); o.rotation.set(l.rx, l.ry, l.rz); g.add(o); return { o, l }; });
  return { group: g, pieces, word, pokes: [], letters: word.L, over: (l, on) => { l.over = on; l.sx.to = on ? 1.05 : 1; l.sy.to = on ? 1.05 : 1; if (on) l.rz.kick((Math.random() - .5) * 2.4); }, update(dt, W) { word.place(W, { y: LEDGE + .004, cap: 2.95, rows: [2, 3], tall: 3.5, frac: .86, fixed: 0, follow: true }); word.step(dt); } };
}
