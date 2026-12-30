import * as THREE from 'three';
import { Builder, block, box, at, cyl, lathe, mesh, Spring, clamp, extrude, poly } from '../kit.js';
import { mats, slab, shell, pipe, stop, room, BACK, FRONT } from './common.js';
import { FLOOR } from '../path.js';
import { DOMINOES, FPS } from '../dominoes.js';
import meta from '../../data/dominoes.json'; import binUrl from '../../data/dominoes.bin?url'; import { Word } from '../word.js';

const tri = (x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); return at(g, x, y, z); };
export function measure() {
  const i = 2, g = room(i), m = mats(i), b = new Builder(g);
  slab(b, i, m); shell(b, m); pipe(b, m.light, i, 1); stop(b, m.light, i, 1.2);
  // a stepwell wall: tiers of paired stairs, the shape Chand Baori is made of
  const tiers = 4, th = 1.3, pitch = 3.25, n = 6;
  for (let t = 0; t < tiers; t++) {
    const y = FLOOR + t * th, z = BACK + 1.45 - t * .29;
    b.add(t % 2 ? m.floor : m.wall, tri(0, y + th / 2, (z + BACK) / 2, 26, th, z - BACK));
    for (let c = -4; c < 5; c++) { const cx = -1.625 + c * pitch + (t % 2) * pitch / 2; for (let s = 0; s < n; s++) { const w = (pitch - .3) * (1 - s / n), h = th / n; b.add(m.light, tri(cx, y + h * (s + .5), z + .16, w, h - .004, .32)); } }
  }
  // ruler cut into the edge of the slab
  for (let k = -48; k <= 48; k++) { if (Math.abs(k) < 21) continue; const long = k % 5 === 0; b.add(m.deep, tri(k * .25, FLOOR - (long ? .19 : .11), FRONT + .004, .028, long ? .34 : .18, .02)); }
  b.done();
  // the word stands on the top step, and a pair of calipers measures whatever you point at
  const TOP = FLOOR + tiers * th, word = new Word(g, 'MEASURE', { color: m.f.word, bounce: [.95, 1.15, .8], depth: .3, z: -4.95, side: .62 });
  const cal = new THREE.Group(); cal.position.z = -4.35; g.add(cal); const beam = mesh(box(1, .1, .14, .02), m.deep), jaws = [-1, 1].map(d => { const j = new THREE.Group(); j.add(mesh(at(extrude(poly(d < 0 ? [[-.16, .12], [.12, .12], [0, -1], [-.05, -1], [-.16, -.3]] : [[.16, .12], [.16, -.3], [.05, -1], [0, -1], [-.12, .12]]), .16, { bevel: .015 }), 0, 0, -.08), m.deep)); cal.add(j); return { j, x: new Spring(d * 6, 120, 15) }; }), ticks = Array.from({ length: 81 }, (_, k) => { const t = mesh(new THREE.BoxGeometry(.03, k % 5 ? .13 : .26, .03), m.deep, { cast: false }); t.position.set(0, .05 + (k % 5 ? .065 : .13), 0); cal.add(t); return t; }); cal.add(beam);
  // dominoes
  const ds = DOMINOES.map((d, k) => { const o = new THREE.Group(); const me = mesh(box(d.d, d.h, d.w, Math.min(.05, d.d * .3)), k % 2 ? m.dark : m.deep); o.add(me); const dot = r => mesh(cyl(r, r, .03, 24).rotateZ(Math.PI / 2), m.light, { cast: false }); const pips = (k % 6) + 1, P = [[0, 0]], q = .24; const sets = { 1: P, 2: [[-q, q], [q, -q]], 3: [[-q, q], [0, 0], [q, -q]], 4: [[-q, q], [q, q], [-q, -q], [q, -q]], 5: [[-q, q], [q, q], [-q, -q], [q, -q], [0, 0]], 6: [[-q, q], [q, q], [-q, 0], [q, 0], [-q, -q], [q, -q]] }; for (const [a, c] of sets[pips]) { const e = dot(d.w * .085); e.position.set(d.d / 2 + .004, d.h * .22 + c * d.w * .9, a * d.w * 1.05); me.add(e); } o.position.set(d.x, d.y + 20, d.z); g.add(o); return { o, me, d, hop: new Spring(0, 210, 9), tw: new Spring(0, 120, 7) }; });
  let data = null; fetch(binUrl).then(r => r.arrayBuffer()).then(a => { data = new Int16Array(a); });
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  return {
    group: g, falls: meta.falls, word, jaws: () => jaws.map(q => q.x.v),
    pokes: [...ds.map((d, k) => ({ obj: d.o, kick: (p = 1) => { d.hop.kick(3.4 * p); d.tw.kick((k % 2 ? 1 : -1) * 3 * p); }, note: ['wood', k] })), ...word.pokes({ over: (l, on) => { l.sx.to = on ? 1.12 : 1; l.sy.to = on ? 1.1 : 1; }, kick: (l, p) => { l.sy.kick(-3.4 * p); l.sx.kick(2.4 * p); } })],
    update(dt, W) {
      word.place(W, { y: TOP, cap: 2.05, rows: [3, 4], tall: 2.7, frac: .86 }); word.step(dt);
      // calipers: closed on whichever letter the pointer is on or beside, holes and gaps included; open across the whole word once it leaves
      const l = word.under(W.at?.(word.z + word.depth * word.cap), .45), cx = word.g.position.x, top = word.g.position.y + (l && word.tight ? l.g.position.y + l.cap : word.top - (word.tight ? .1 : .1) * word.cap) + .42, wide = word.width / 2 + .02;
      jaws[0].x.to = l ? l.g.position.x - l.w * l.cap * .56 : -wide; jaws[1].x.to = l ? l.g.position.x + l.w * l.cap * .56 : wide; const a0 = jaws[0].x.step(dt), a1 = jaws[1].x.step(dt); jaws[0].j.position.x = a0; jaws[1].j.position.x = a1; cal.position.x = cx; cal.position.y += (top - cal.position.y) * (1 - Math.exp(-dt * 10)); beam.scale.x = Math.max(.1, word.width + .7);
      ticks.forEach((t, k) => { const x = (k / 80 - .5) * word.width; t.position.x = x; const on = x > a0 - .02 && x < a1 + .02; t.scale.y += ((on ? 1 : .45) - t.scale.y) * (1 - Math.exp(-dt * 14)); });
      if (!data) return;
      const f = clamp((W.t - meta.t0) * FPS, 0, meta.frames - 1.001), a = Math.floor(f), u = f - a;
      ds.forEach((e, k) => {
        const o0 = (a * meta.n + k) * 7, o1 = o0 + meta.n * 7, L = j => (data[o0 + j] + (data[o1 + j] - data[o0 + j]) * u) / 4000;
        e.o.position.set(e.d.x + L(0), e.d.y + 20 + L(1) + Math.max(0, e.hop.step(dt)), e.d.z + L(2));
        q0.set(data[o0 + 3], data[o0 + 4], data[o0 + 5], data[o0 + 6]).normalize(); q1.set(data[o1 + 3], data[o1 + 4], data[o1 + 5], data[o1 + 6]).normalize(); e.o.quaternion.copy(q0).slerp(q1, u);
        e.me.rotation.y = clamp(e.tw.step(dt), -1, 1);
      });
    },
  };
}
