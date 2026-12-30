// Floor 1. A weighing scale big enough to sit in. Each answer drops a marble in a pan, and the lean is the result.
import * as THREE from 'three';
import { Builder, block, box, at, cyl, ball, torus, lathe, mesh, plaster, Spring, clamp, extrude, poly, ghost, archPath as arch } from '../kit.js';
import { mats, slab, shell, pipe, stop, room, BACK } from './common.js';
import { FLOOR, PADS, hump, NOTCH } from '../path.js';
import { FLOORS } from '../palette.js';
import { Word } from '../word.js';

export const ARM = 4.2, HANG = 1.38, PAN = .98, MARBLE = .29, FOOT = -3.5;
export const COLORS = [FLOORS[0].wall, FLOORS[1].light, FLOORS[2].light, '#f8f9fb', FLOORS[6].light];
export function play() {
  const i = 5, g = room(i), m = mats(i), b = new Builder(g);
  slab(b, i, m); pipe(b, m.light, i, -1); stop(b, m.light, i, 1.2);
  // arcade of scalloped arches
  const xs = [-10.6, -7.65, -4.7, -1.75, 1.2, 4.15, 7.1, 10.05]; shell(b, m, { holes: xs.map(x => arch(x, FLOOR + .55, 2.3, 4.35, 8)), thick: 1.5 });
  b.add(m.dark, block(-13, FLOOR, BACK - 1.7, 13, 5.4, BACK - 1.5));
  xs.forEach(x => { b.add(m.light, block(x - 1.3, FLOOR + .42, BACK - 1.5, x + 1.3, FLOOR + .56, BACK + .22)); b.add(m.floor, at(cyl(.2, .2, 2.75, 28), x + 1.475, FLOOR + 2.0, BACK + .05), at(box(.62, .18, .5), x + 1.475, FLOOR + 3.42, BACK + .08), at(box(.62, .2, .5), x + 1.475, FLOOR + .66, BACK + .08)); });
  // pump track
  const p = [[-3.6, FLOOR - .02]]; for (let k = 0; k <= 90; k++) { const x = -3.6 + (NOTCH.inner + 3.6) * k / 90; p.push([x, FLOOR + .015 + hump(x)]); } p.push([NOTCH.inner, FLOOR - .02]); b.add(m.light, at(extrude(poly(p.reverse()), 1.9, { bevel: .02, crease: .35 }), 0, 0, -.95));
  b.done();
  const pads = PADS.map(x => { const o = mesh(at(cyl(.62, .62, .07, 48), 0, 0, 0), m.deep); o.position.set(x, FLOOR + .04, 0); g.add(o); return { o, s: new Spring(0, 400, 14) }; });
  const word = new Word(g, 'PLAY', { color: m.f.word, bounce: [1.12, .88, 1], depth: .28, z: -4.6, side: .58 });

  // the scale. Everything that moves lives in `rig`, whose origin is the pivot
  const rig = new THREE.Group(); rig.position.z = -2.75; g.add(rig);
  const post = new THREE.Group(); rig.add(post); { const q = new Builder(post); q.add(m.light, lathe([[0, 0], [.95, 0], [.95, .1], [.62, .2], [.3, .5], [.2, 1.1], [.16, 2.4], [.2, 3.0], [.34, 3.22], [.2, 3.36], [0, 3.42]], 56, .5)); q.done(); post.position.y = FOOT; }
  const dial = new Builder(rig); for (let k = -5; k <= 5; k++) { const a = Math.PI / 2 + k * .155; dial.add(k ? m.light : m.deep, at(box(k % 5 ? .045 : .07, k % 5 ? .16 : .26, .06, .015), Math.cos(a) * 1.16, Math.sin(a) * 1.16, 0, 0, 0, a - Math.PI / 2)); } dial.done();
  const beam = new THREE.Group(); rig.add(beam); { const q = new Builder(beam); q.add(m.deep, at(extrude(poly([[-ARM - .12, .1], [-ARM - .12, -.02], [-.5, -.2], [0, -.3], [.5, -.2], [ARM + .12, -.02], [ARM + .12, .1], [.5, .2], [0, .28], [-.5, .2]]), .26, { bevel: .04, crease: .4 }), 0, 0, -.13)); q.add(m.light, at(cyl(.24, .24, .42, 36), 0, 0, 0, Math.PI / 2), ...[-1, 1].map(s => at(torus(.13, .045, 28), s * ARM, -.06, 0))); q.add(m.light, at(extrude(poly([[-.06, 0], [.06, 0], [.012, .94], [-.012, .94]]), .08, { bevel: .01 }), 0, .2, .02)); q.done(); }
  const pans = [-1, 1].map(s => {
    const o = new THREE.Group(); rig.add(o); const q = new Builder(o);
    q.add(m.light, at(lathe([[0, -.09], [.55, -.07], [PAN - .1, 0], [PAN, .2], [PAN + .07, .22], [PAN + .07, .16], [PAN - .06, -.06], [.55, -.15], [0, -.17]], 64, .6), 0, -HANG, 0)); q.add(m.deep, at(ball(.09, 16), 0, -.1, 0));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + (s > 0 ? .5 : .5), x = Math.cos(a) * (PAN + .02), z = Math.sin(a) * (PAN + .02), len = Math.hypot(x, z, HANG - .3), c = cyl(.018, .018, len, 8); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-x, HANG - .3, -z).normalize())); c.translate(x / 2, -(HANG - .2) / 2 - .1, z / 2); q.add(m.deep, c); } q.done(); const hit = ghost(cyl(.3, PAN + .1, HANG + .1, 24), 0, -HANG / 2 - .05, 0); o.add(hit);
    return { o, hit, s, sway: new Spring(0, 30, 2.4), tip: new Spring(0, 60, 9), pos: new THREE.Vector3() };
  });
  const tilt = new Spring(0, 24, 2.3), count = [0, 0]; let want = 0, stage = 0;
  const marbleGeo = ball(MARBLE, 36), marbles = [];
  const S = {
    group: g, word, rig, pans, marbles, tilt, count,
    pad(k, p) { pads[k].s.kick(-2.2 * p); word.hop(PADS[k], p); tilt.kick((k - 1) * -.25 * p); },
    // a finger near one side is enough to make it lean
    lean(s) { want = s * -.035; }, sit(s, p = 1) { tilt.kick(-s * 1.15 * p); pans[s < 0 ? 0 : 1].sway.kick((Math.random() - .5) * 2.2); },
    marble(side, k) { const o = mesh(marbleGeo, plaster(COLORS[k % COLORS.length], { rough: .32, grain: .4 })); o.position.set(side * (ARM + (Math.random() - .5) * .5), 4.9 / rig.scale.x, (Math.random() - .5) * .4); rig.add(o); const e = { o, side, landed: false, age: 0 }; marbles.push(e); S.spawn?.(e); return e; },
    land(e) { if (e.landed) return; e.landed = true; count[e.side < 0 ? 0 : 1]++; S.sit(e.side, 1); word.hop(e.side * ARM * rig.scale.x + rig.position.x, .8); S.onland?.(e); },
    empty() { count[0] = count[1] = 0; stage = 1.1; marbles.forEach(e => { e.leaving = 3; }); },
    pokes: [
      ...pans.map(q => ({ obj: q.o, hit: q.hit, kick: (p = 1) => S.sit(q.s, 1.1 * p), note: ['bowl', q.s < 0 ? 0 : 2] })), { obj: beam, kick: (p = 1) => tilt.kick(1.6 * p), note: ['steel', 3] },
      ...word.pokes({ over: (l, on) => { if (on) l.y.kick(2.2); }, kick: (l, p) => { if (p > .5) { l.y.kick(4.4); l.ry.to += Math.PI * 2; } } })],
    update(dt, W) {
      word.place(W, { y: 1.62, cap: 2.7, rows: [2, 2], tall: 3.1, frac: .74, ny: 1.35 }); word.step(dt); for (const l of word.L) if (l.over && l.y.v <= .001 && Math.abs(l.y.s) < 1.3) l.y.kick(2);
      pads.forEach(q => { q.o.position.y = FLOOR + .04 + clamp(q.s.step(dt), -.05, .03); });
      const k = word.tight ? W.cam.win.w * .46 / (ARM + PAN) : 1; rig.scale.setScalar(k); rig.position.x = word.tight ? word.g.position.x : 0; rig.position.y = word.tight ? -1.0 : -.8; post.scale.y = (rig.position.y - FLOOR) / k / -FOOT; post.position.y = (FLOOR - rig.position.y) / k; S.floor = post.position.y;
      tilt.to = clamp((count[0] - count[1]) * .062 + want, -.32, .32); const a = clamp(tilt.step(dt), -.42, .42); beam.rotation.z = a; stage = Math.max(0, stage - dt);
      for (const q of pans) { q.tip.to = stage > 0 ? -q.s * 2.1 : 0; q.sway.kick(-tilt.s * dt * 9 * q.s); q.o.position.set(Math.cos(a) * ARM * q.s, Math.sin(a) * ARM * q.s - .06, 0); q.o.rotation.z = clamp(q.sway.step(dt), -.3, .3) * .4 + q.tip.step(dt); }
      for (let n = marbles.length; n--;) { const e = marbles[n]; e.age += dt; if (!e.b && !S.sim && !e.landed) { const q = pans[e.side < 0 ? 0 : 1].o.position, y = q.y - HANG + MARBLE; e.vy = (e.vy || 0) - 20 * dt; e.o.position.y += e.vy * dt; if (e.o.position.y < y) { e.o.position.y = y; S.land(e); } } if (e.leaving !== undefined) { e.leaving -= dt; if (e.leaving < .4) e.o.scale.setScalar(Math.max(.001, e.leaving / .4)); if (e.leaving <= 0) { rig.remove(e.o); S.gone?.(e); marbles.splice(n, 1); } } }
    },
  };
  return S;
}
