import * as THREE from 'three';
import { Builder, block, at, mesh, Spring, extrude, archPath as arch } from '../kit.js';
import { mats, room, shell, BACK, FRONT, SIDE } from './common.js';
import { FLOOR, SLAB } from '../path.js';
import { lumpGeometry } from '../hero-ball.js';
import { Word } from '../word.js';

export function basement(text = 'ONE') {
  const i = 7, g = room(i), m = mats(i), b = new Builder(g);
  b.add(m.floor, block(-SIDE, FLOOR - 14, BACK - 2, SIDE, FLOOR, FRONT));
  const holes = [-9.75, -5.85, -1.95, 1.95, 5.85, 9.75].map(x => arch(x, FLOOR, 2.9, 3.4)); shell(b, m, { holes, thick: 1.6 }); b.add(m.deep, block(-SIDE, FLOOR, BACK - 1.9, SIDE, 5.4, BACK - 1.65)); b.done();
  const word = new Word(g, text, { color: m.f.word, bounce: [1.1, .84, .7], depth: .3, z: -4.5, side: .5 });
  // ideas that are still waiting
  const geos = [0, 1, 2].map(s => { const l = lumpGeometry(.62, 12, s * 5 + 1), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(l.lump, 3)); q.setAttribute('normal', new THREE.BufferAttribute(l.ln, 3)); return q; });
  const lumps = []; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const row = (n, y, x0, x1, z) => { for (let k = 0; k < n; k++) { const s = .7 + rnd() * .6, o = mesh(geos[k % 3], [m.light, m.floor, m.wall][Math.floor(rnd() * 3)]); o.scale.setScalar(s); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.position.set(x0 + (x1 - x0) * (k + rnd() * .5) / n, y + .56 * s, z + rnd() * .9); g.add(o); lumps.push({ o, y: o.position.y, h: new Spring(0, 190, 8), r: rnd() * 2 - 1, a: o.rotation.z, v: new Spring(0, 40, 5) }); } };
  row(3, FLOOR, -10.6, -6.6, BACK - 1.0); row(3, FLOOR, -4.4, -.6, BACK - 1.1); row(8, FLOOR, .8, 11.6, -4.1); row(6, FLOOR, 1.8, 10.8, -2.6); row(6, FLOOR + .85, 2, 10, -3.6); row(3, FLOOR + 1.65, 4, 8.4, -3.7);
  return { group: g, word, pokes: [...lumps.map((l, k) => ({ obj: l.o, kick: (p = 1) => { l.h.kick((4 + Math.abs(l.r)) * p); l.v.to += l.r * 2 * p; }, note: ['clay', k] })), ...word.pokes({ over: (l, on) => { l.z.to = on ? .3 : 0; l.rz.to = on ? .09 : 0; }, kick: (l, p) => { l.y.kick(4 * p); } })], update(dt, W) { word.place(W, { y: .1, cap: 3.5, rows: text.length === 3 ? [1, 2] : [2, 2], tall: 4.2, frac: .7, ny: .2 }); word.step(dt); for (const l of lumps) { l.o.position.y = l.y + Math.max(0, l.h.step(dt)); l.o.rotation.z = l.a + l.v.step(dt); } } };
}
