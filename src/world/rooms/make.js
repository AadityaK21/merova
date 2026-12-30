import * as THREE from 'three';
import { Builder, block, box, at, cyl, ball, lathe, torus, mesh, Spring, clamp, lerp, extrude, poly, plaster, tube, smooth, ghost } from '../kit.js';
import { mats, slab, shell, stop, room, circle, BACK, FRONT } from './common.js';
import { FLOOR, MACHINE as M, R } from '../path.js';
import { lumpGeometry } from '../hero-ball.js';
import { Word } from '../word.js';

const gearShape = (r, n, d = .26) => { const p = [], N = n * 4; for (let k = 0; k < N; k++) { const a = (k + (k % 4 === 1 ? -.18 : k % 4 === 2 ? .18 : 0)) / N * Math.PI * 2, q = k % 4 === 1 || k % 4 === 2 ? r + d : r; p.push([Math.cos(a) * q, Math.sin(a) * q]); } const s = poly(p); s.holes = [circle(0, 0, r * .16)]; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; s.holes.push(circle(Math.cos(a) * r * .58, Math.sin(a) * r * .58, r * .2)); } return s; };
export function make() {
  const i = 3, g = room(i), m = mats(i), b = new Builder(g);
  slab(b, i, m); shell(b, m); stop(b, m.light, i, 1.2);
  const hot = plaster('#ffb347', { emissive: '#ff8a2a', eInt: 1.4 });
  const word = new Word(g, 'MAKE', { color: m.f.word, bounce: [1.15, .85, .76], depth: .3, z: -4.25, side: .6 });
  // gears on the back wall, meshing behind the word
  const gears = [[0, 2.75, 2.1, 24, 1], [-4.06, 2.5, 1.55, 18, -24 / 18], [4.06, 2.95, 1.55, 18, -24 / 18], [-7.05, 3.2, 1.05, 12, 2], [7.05, 2.25, 1.05, 12, 2]].map(([x, y, r, n, ratio], k) => { const o = mesh(at(extrude(gearShape(r, n), .5, { bevel: .04, crease: .4 }), 0, 0, -.25), k % 2 ? m.dark : m.deep); o.position.set(x, y, BACK + .4); o.add(mesh(at(cyl(r * .13, r * .13, 1.2, 24), 0, 0, -.05, Math.PI / 2), m.deep)); const hit = ghost(at(cyl(r * 1.05, r * 1.05, .5, 32), 0, 0, 0, Math.PI / 2)); o.add(hit); g.add(o); return { o, hit, ratio }; });
  let gearA = 0; const gv = new Spring(0, 0, 1.6);
  // the machine
  const mc = new THREE.Group(); g.add(mc); const w = M.x1 - M.x0, cx = (M.x0 + M.x1) / 2, h = M.top - FLOOR; mc.position.set(cx, FLOOR, -.7);
  const body = new Builder(mc);
  const face = new THREE.Shape(); { const r = .55, a = -w / 2, c = w / 2; face.moveTo(a, 0); face.lineTo(a, h - r); face.quadraticCurveTo(a, h, a + r, h); face.lineTo(c - r, h); face.quadraticCurveTo(c, h, c, h - r); face.lineTo(c, 0); face.lineTo(a, 0); face.holes = [circle(-.2, h * .5, .82)]; }
  body.add(m.floor, at(extrude(face, 2.5, { bevel: .09 }), 0, 0, -.75)); body.add(m.wall, block(-w / 2 + .1, .05, -1.75, w / 2 - .1, h - .15, -.7));
  body.add(m.light, at(torus(.86, .11, 64), -.2, h * .5, 1.76)); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; body.add(m.dark, at(ball(.05, 12), -.2 + Math.cos(a) * 1.12, h * .5 + Math.sin(a) * 1.12, 1.75)); }
  body.add(m.dark, block(-w / 2 - .06, 0, -1.8, w / 2 + .06, .22, 1.86));
  for (let k = 0; k < 7; k++) body.add(m.dark, at(box(1.35, .07, .1, .03), 2.45, h * .5 - .45 + k * .15, 1.75));
  // hopper and exit port
  const hx = M.hopperX - cx; body.add(m.light, at(lathe([[.66, -.2], [.66, .1], [1.55, 1.05], [1.62, 1.05], [1.62, .96], [.8, .05], [.8, -.2]], 64, .5), hx, h, .7));
  body.add(m.light, at(torus(.72, .12, 48), w / 2 + .02, M.portY - FLOOR, .7, 0, Math.PI / 2)); body.add(m.deep, at(cyl(.68, .68, .06, 48), w / 2 + .01, M.portY - FLOOR, .7, 0, 0, Math.PI / 2));
  body.done();
  const glow = mesh(at(cyl(.8, .8, .1, 48), -.2, h * .5, .6, Math.PI / 2), hot, { cast: false, receive: false }); mc.add(glow);
  const fan = mesh(at(extrude(gearShape(.62, 9, .1), .16, { bevel: .02, crease: .4 }), 0, 0, 0), m.deep); fan.position.set(-.2, h * .5, 1.05); mc.add(fan);
  const dial = new THREE.Group(); dial.position.set(-2.35, h * .56, 1.76); mc.add(dial); dial.add(mesh(cyl(.5, .5, .08, 48).rotateX(Math.PI / 2), m.light)); const needle = mesh(at(box(.05, .42, .04, .01), 0, .17, .07), m.deep); dial.add(needle);
  const lamps = [0, 1, 2].map(k => { const l = mesh(at(ball(.11, 20), -2.75 + k * .4, h * .22, 1.78), plaster('#ffd9a0', { emissive: '#ffb45a', eInt: 0 }), { cast: false }); mc.add(l); return l; });
  const pistons = [0, 1, 2].map(k => { const p = new THREE.Group(); p.position.set(.35 + k * 1.0, h, .1); mc.add(p); mc.add(mesh(at(cyl(.36, .4, .34, 40), .35 + k * 1.0, h + .1, .1), m.dark)); p.add(mesh(at(cyl(.2, .2, 1.5, 32), 0, -.1, 0), m.light), mesh(at(cyl(.32, .32, .2, 40), 0, .72, 0), m.floor)); return p; });
  // slide out of the port
  { const pts = []; for (let k = 0; k <= 40; k++) { const u = k / 40, x = M.x1 - .7 + 3.4 * u, s = u * u * (3 - 2 * u), dy = (FLOOR + R - M.portY) * 6 * u * (1 - u) / 3.4, l = Math.hypot(1, dy); pts.push([x + dy / l * R, M.portY + (FLOOR + R - M.portY) * s - R / l]); } pts.push([pts[40][0], FLOOR - .02], [M.x1 - .5, FLOOR - .02]); b.add(m.wall, at(extrude(poly(pts.filter(p => p[0] >= M.x1 - .5).concat()), 1.7, { bevel: .04, crease: .35 }), 0, 0, -.85)); }
  // four things it makes
  const shelfY = -2.35; b.add(m.floor, block(1.75, shelfY - .28, -4.9, 9.6, shelfY, -2.5)); for (let k = 0; k < 5; k++) b.add(m.dark, at(cyl(.12, .16, shelfY - .28 - FLOOR, 24), 2.1 + k * 1.82, (shelfY - .28 + FLOOR) / 2, -3.7));
  b.done();
  const goods = [0, 1, 2, 3].map(k => { const o = new THREE.Group(); o.position.set(2.75 + k * 1.95, shelfY, -3.6); g.add(o); return { o, y: new Spring(0, 170, 9), r: new Spring(0, 70, 9), s: new Spring(1, 220, 12), on: false }; });
  { const o = goods[0].o, f = poly([[-.75, 0], [.75, 0], [.75, 1.25], [-.75, 1.25]], [[[-.6, .15], [.6, .15], [.6, .92], [-.6, .92]]]); o.add(mesh(at(extrude(f, .34, { bevel: .04 }), 0, 0, -.17), m.light)); o.add(mesh(at(box(1.1, .62, .1, .02), 0, .5, -.02), m.dark)); for (let k = 0; k < 3; k++) o.add(mesh(at(ball(.05, 12), -.58 + k * .16, 1.09, .18), m.deep)); o.add(mesh(at(extrude(archWin(), .1, { bevel: .015 }), 0, .2, .04), m.floor)); }
  let coil; { const o = goods[1].o, pts = []; for (let k = 0; k <= 130; k++) { const a = k / 130 * Math.PI * 2 * 5; pts.push(new THREE.Vector3(Math.cos(a) * .42, .1 + k / 130 * .95, Math.sin(a) * .42)); } coil = mesh(tube(pts, .062, 220), m.light); o.add(coil, mesh(at(cyl(.56, .56, .1, 40), 0, .05, 0), m.dark)); goods[1].ball = mesh(ball(.3, 28), m.floor); o.add(goods[1].ball); }
  { const o = goods[2].o; [[-.36, .3, .6, .56, 0], [.36, .2, .6, .36, 1], [.36, .62, .6, .4, 2], [-.36, .87, .6, .5, 1], [.36, 1.06, .6, .36, 0]].forEach(([x, y, w, h, c]) => o.add(mesh(at(box(w, h, .62, .05), x, y, 0), [m.light, m.floor, m.dark][c]))); }
  { const o = goods[3].o, l = lumpGeometry(.58, 14, 3); const half = new THREE.BufferGeometry(); const P = l.sphere.attributes.position, pos = [], nor = []; for (let k = 0; k < P.count; k += 3) { const cxx = (P.getX(k) + P.getX(k + 1) + P.getX(k + 2)) / 3; for (let j = 0; j < 3; j++) { const id = k + j; if (cxx < 0) { pos.push(l.lump[id * 3], l.lump[id * 3 + 1], l.lump[id * 3 + 2]); nor.push(l.ln[id * 3], l.ln[id * 3 + 1], l.ln[id * 3 + 2]); } else { pos.push(P.getX(id), P.getY(id), P.getZ(id)); nor.push(l.sn[id * 3], l.sn[id * 3 + 1], l.sn[id * 3 + 2]); } } } half.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); half.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); const hm = mesh(half, m.light); hm.position.y = .72; o.add(hm, mesh(at(lathe([[0, 0], [.42, 0], [.42, .08], [.16, .16], [.16, .24], [.3, .3], [0, .3]], 40, .4), 0, 0, 0), m.dark)); }
  goods.forEach(e => e.o.add(e.hit = ghost(cyl(.82, .82, 1.5, 20), 0, .75, 0)));
  const jolt = new Spring(0, 420, 10), tilt = new Spring(0, 260, 8);
  return {
    group: g, goods, word, shelfY, focus(k) { goods.forEach((o, j) => { const on = j === k; if (on && !o.on) { o.y.kick(3.2); o.r.to += Math.PI * 2; } o.on = on; o.y.to = on ? .32 : 0; o.s.to = on ? 1.16 : 1; }); },
    shake: p => { jolt.kick(-2.6 * p); tilt.kick((Math.random() - .5) * 1.4 * p); }, spin: p => { gv.s += p; gv.v += p; },
    pokes: [{ obj: mc, kick(p = 1) { jolt.kick(-3.4 * p); tilt.kick(.7 * p); gv.v += 5 * p; }, note: ['steel', 1] }, ...gears.map((e, k) => ({ obj: e.o, hit: e.hit, kick: (p = 1) => { gv.v += 7 * p; }, note: ['steel', k + 2] })), ...goods.map((e, k) => ({ obj: e.o, hit: e.hit, kick: (p = 1) => { e.y.kick(4.5 * p); if (p > .5) e.r.to += Math.PI * 2; }, note: ['wood', k * 3], service: k })), ...word.pokes({ over: (l, on) => { l.z.to = on ? .25 : 0; l.ry.to = on ? .38 : 0; }, kick: (l, p) => { if (p > .5) l.rx.to += Math.PI * 2; } })],
    update(dt, W) {
      word.place(W, { y: .95, cap: 2.95, rows: [2, 2], tall: 3.4, frac: .8, ny: .55 }); word.step(dt);
      const k = W.run.marks, busy = smooth(k.land3, k.hide, W.t) * (1 - smooth(k.show - .1, k.show + .5, W.t));
      gv.v *= Math.exp(-1.5 * dt); gearA += (gv.v + busy * 3) * dt; const a = gearA + W.t * 2.1; gears.forEach(e => { e.o.rotation.z = a * e.ratio * .5; e.o.visible = true; });
      const j = clamp(jolt.step(dt), -.2, .2); mc.scale.set(1 - j * .5, 1 + j, 1); mc.rotation.z = clamp(tilt.step(dt), -.06, .06) + busy * Math.sin(W.t * 47) * .006;
      fan.rotation.z = -a * 2.2; glow.material.emissiveIntensity = .5 + busy * 2.2; needle.rotation.z = 1.9 - busy * 3.6 + busy * Math.sin(W.t * 31) * .2;
      pistons.forEach((p, n) => { p.position.y = h + .12 + (.16 + busy * .3) * Math.sin(a * 2.4 + n * 2.1); }); lamps.forEach((l, n) => { l.material.emissiveIntensity = busy > .05 ? (Math.sin(W.t * 14 + n * 2) > 0 ? 2.6 : .1) : .05; });
      goods.forEach((e, n) => { const y = e.y.step(dt); e.o.position.y = shelfY + Math.max(0, y); e.o.rotation.y = e.r.step(dt) + (e.on ? 0 : 0); const s = e.s.step(dt), sq = clamp(-Math.min(0, y) * .8, 0, .25); e.o.scale.set(s * (1 + sq * .5), s * (1 - sq), s * (1 + sq * .5)); });
      const c = 1 + .18 * Math.sin(W.time * 3.2) * (goods[1].on ? 1.6 : .5); coil.scale.y = c; goods[1].ball.position.y = .1 + .98 * c + .3;
    },
  };
}
function archWin() { const s = new THREE.Shape(); s.moveTo(-.2, 0); s.lineTo(-.2, .28); s.absarc(0, .28, .2, Math.PI, 0, true); s.lineTo(.2, 0); s.lineTo(-.2, 0); return s; }
