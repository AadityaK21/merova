import * as THREE from 'three';
import { Builder, block, box, at, cyl, lathe, extrude, poly, plaster, lerp, mesh, Spring, clamp } from '../kit.js';
import { mats, slab, room } from './common.js';
import { FLOOR, R, RAMP, rampY } from '../path.js';
import { Word } from '../word.js';

const profile = pts => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(40).map(p => [Math.max(0, p.x), p.y]);
export const dome = (r, h = 1) => lathe([...profile([[0, r * 1.3 * h], [.045 * r, r * 1.12 * h], [.2 * r, r * h], [.55 * r, r * .84 * h], [.86 * r, r * .54 * h], [1.0 * r, r * .2 * h], [.97 * r, 0]]), [r * 1.08, 0], [r * 1.08, -.08 * r], [0, -.08 * r]], 48, .9);
export const chhatri = (b, m, x, y, z, s = 1) => {      // the small domed pavilion on every Rajasthani roof
  b.add(m.light, at(dome(.95 * s), x, y + 2.05 * s, z));
  b.add(m.wall, at(box(2.3 * s, .16 * s, 2.3 * s), x, y + 1.9 * s, z), at(box(2 * s, .2 * s, 2 * s), x, y + .1 * s, z));
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(m.wall, at(cyl(.09 * s, .12 * s, 1.7 * s, 20), x + i * .8 * s, y + 1.03 * s, z + j * .8 * s));
};
const merlon = () => { const s = new THREE.Shape(); s.moveTo(-.55, 0); s.lineTo(-.55, .7); s.quadraticCurveTo(-.5, 1.15, 0, 1.45); s.quadraticCurveTo(.5, 1.15, .55, .7); s.lineTo(.55, 0); s.lineTo(-.55, 0); return s; };

export function roof(text = 'PUSH') {
  const i = 0, g = room(i), m = mats(i), b = new Builder(g);
  slab(b, i, m);
  // the sundial ramp: a solid gnomon with a channel for the ball, stairs climbing behind it
  const top = [], n = 60, xEnd = 7.35;
  for (let k = 0; k <= n; k++) { const x = lerp(RAMP.x1 - .02, RAMP.x0, k / n), y = rampY(x), s = (rampY(x + .01) - y) / .01, l = Math.hypot(1, s); top.push([x + s / l * R, y - R / l]); }
  const crown = top[top.length - 1]; top.push([crown[0] + .05, crown[1] + .05], [crown[0] + .16, crown[1] + .14], [crown[0] + .3, crown[1] + .17], [xEnd, crown[1] + .17], [xEnd, FLOOR - .02], [RAMP.x1, FLOOR - .02]);
  b.add(m.wall, at(extrude(poly(top), 2.0, { bevel: .015, crease: .35 }), 0, 0, -1.0));
  const steps = 15, sx0 = 1.6, sx1 = 7.35;
  for (let k = 0; k < steps; k++) { const x0 = lerp(sx0, sx1, k / steps), x1 = lerp(sx0, sx1, (k + 1) / steps), y = lerp(FLOOR + .25, 2.35, (k + 1) / steps); b.add(k % 2 ? m.wall : m.floor, block(x0, FLOOR, -3.0, x1 + .02, y, -1.0, .03)); }
  b.add(m.light, block(sx1, FLOOR, -3.0, sx1 + 1.5, 2.35, 1.0));
  chhatri(b, m, 8.1, 2.35, -1.9, .72);
  // the two quadrant arms of the sundial, sweeping behind
  const arm = (x, r, z, w, t) => { const s = new THREE.Shape(); s.absarc(0, 0, r, Math.PI, 1.5 * Math.PI, false); s.absarc(0, 0, r - t, 1.5 * Math.PI, Math.PI, true); return at(extrude(s, w, { bevel: .03 }), x, FLOOR + r - .02, z); };
  b.add(m.dark, arm(-1.5, 2.9, -4.6, .9, .5)); b.add(m.floor, arm(-1.5, 3.5, -5.2, .5, .28));
  b.add(m.floor, at(extrude(merlon(), 2, { bevel: .04 }), -7.15, FLOOR - .02, -1.0));
  for (let k = 1; k < 5; k++) b.add(m.floor, at(extrude(merlon(), .5, { bevel: .04 }), -7.15 - k * 1.25, FLOOR - .02, -.25));
  b.done();

  // the word is a rooftop sign: solid letters on a scaffold, standing over the old city
  const rig = new THREE.Group(); rig.position.z = -7.6; g.add(rig); const sc = new Builder(rig);
  sc.add(m.dark, block(-9.2, -.34, -.5, 9.2, -.06, .5)); for (let k = 0; k < 9; k++) { const x = -8.6 + k * 2.15; sc.add(m.dark, block(x - .07, -9, -.1, x + .07, -.3, .1, .02)); if (k < 8) sc.add(m.dark, at(box(.07, 3.1, .07, .02), x + 1.07, -1.55, -.2, 0, 0, k % 2 ? .75 : -.75)); } sc.done();
  const word = new Word(g, text, { color: m.f.word, bounce: [1.15, .92, .66], sky: 1, depth: .24, z: -7.6, side: .56 });

  // the old city behind, three layers fading into the haze
  const haze = new THREE.Color('#ffc04e'), base = new THREE.Color('#d97a0c'), tone = f => '#' + base.clone().lerp(haze, Math.max(0, Math.min(1, f))).getHexString();
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11);
  for (const [z, f, s] of [[-9, .32, 1], [-15, .58, 1.5], [-24, .8, 2.3]]) {
    const o = { sky: 1, bounce: m.f.bounce }, mm = { wall: plaster(tone(f), o), light: plaster(tone(f + .1), o), dark: plaster(tone(f - .22), o) }, c = new Builder(g);
    for (let x = -21 * s; x < 21 * s;) {
      const w = (1.6 + rnd() * 2.6) * s, h = (1.2 + rnd() * 2.2 + (rnd() > .86 ? .8 : 0)) * s * .8 * lerp(.36, 1, clamp((x / s + 1.5) / 6)), y = FLOOR - 1.5 * s;
      c.add(mm.wall, block(x, y - 3, z - 2, x + w, y + h, z, .02));
      if (h > 1.6 * s) for (let q = 0; q < Math.floor(w / (.62 * s)); q++) for (let r = 0; r < 2; r++) c.add(mm.dark, block(x + (.22 + q * .62) * s, y + h - (1.0 + r * .8) * s, z - .06, x + (.46 + q * .62) * s, y + h - (.5 + r * .8) * s, z + .03, .01));
      const k = rnd(); if (k > .72) c.add(mm.light, at(dome(w * .32), x + w / 2, y + h, z - 1)); else if (k > .5) chhatri(c, mm, x + w / 2, y + h, z - 1, .5 * s); else if (k > .3) c.add(mm.wall, block(x + w * .1, y + h - .02, z - 1.5, x + w * .5, y + h + .5 * s, z - .3, .02));
      x += w + rnd() * .15;
    }
    c.done({ cast: false });
  }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { a: { value: new THREE.Color('#ffbe3c') }, b: { value: new THREE.Color('#ef7f00') } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying vec2 u; void main(){ gl_FragColor = vec4(mix(a, b, smoothstep(.46,.74,u.y)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  sky.position.set(0, 4, -45); sky.renderOrder = -10; g.add(sky);
  
  // the kite: the Merova mark, folded paper, on a real string
  const paper = (c) => { const q = plaster(c, { sky: 1, bounce: [1.1, 1, .9] }); q.side = THREE.DoubleSide; return q; }, kite = new THREE.Group(), KS = .036;
  const plane = (pts, mat) => { const o = mesh(at(extrude(poly(pts.map(p => [(p[0] - 50) * KS, (50 - p[1]) * KS])), .035, { bevel: .008 }), 0, 0, -.017), mat); return o; };
  const right = plane([[84, 78], [42, 78], [42, 64], [84, 22]], paper('#d63a14')), left = plane([[16, 78], [58, 78], [58, 64], [16, 22]].reverse(), paper('#fff1d6')); right.position.z = -.12; kite.add(right, left); g.add(kite);
  const N = 26, S0 = new THREE.Vector3(-2.6, -3.1, -.4), str = Array.from({ length: N }, (_, k) => ({ x: lerp(S0.x, 3.6, k / (N - 1)), y: lerp(S0.y, 3.4, k / (N - 1)), px: 0, py: 0 })); str.forEach(p => { p.px = p.x; p.py = p.y; });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const line = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: '#7a2c04' })); line.frustumCulled = false; g.add(line);
  const TN = 9, tails = [0, 1].map(j => { const pts = Array.from({ length: TN }, () => ({ x: 3.6, y: 2.4, px: 3.6, py: 2.4 })), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); const ix = []; for (let k = 0; k < TN - 1; k++) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); q.setIndex(ix); const o = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: j ? '#c9340f' : '#ffe9c2', side: THREE.DoubleSide })); o.frustumCulled = false; o.castShadow = true; g.add(o); return { pts, o }; });
  const kp = { x: 3.7, y: 3.3, vx: 0, vy: 0, roll: new Spring(0, 14, 3.2), loop: 0 };
  return {
    group: g, word, pokes: [{ obj: kite, kick(p = 1) { if (p > .5) { kp.loop = 1; kp.vy += 5; } else kp.vy += 2.4; }, note: ['paper', 0] }, ...word.pokes({ over: (l, on) => { l.z.to = on ? -.3 : 0; l.rx.to = on ? -.05 : 0; }, kick: (l, p) => { l.z.kick(-5.5 * p); } })],
    update(dt, W) {
      word.place(W, { y: .1, cap: 4.25, rows: [text.length], tall: 1.9, ny: 3.5, snug: .8, span: [.55, 4.85] }); word.step(dt); rig.position.x = word.g.position.x; rig.scale.x = (word.width + 1.2) / 18.4; rig.position.y = word.g.position.y + .05;
      const T = W.time, h = Math.min(dt, .033), k = W.kiteX ?? 3.9, ks = W.kiteS ?? 1, gx = k + Math.sin(T * .53) * .5 + Math.sin(T * 1.3) * .16, gy = (W.kiteY ?? 3.35) + Math.sin(T * .74 + 1) * .28 + Math.sin(T * 1.9) * .08;
      const near = W.pointer ? Math.exp(-((W.pointer.x - gx) ** 2 + (W.pointer.y - gy) ** 2) / 14) : 0, tx = lerp(gx, W.pointer?.x ?? gx, near * .45), ty = lerp(gy, W.pointer?.y ?? gy, near * .45);
      kp.vx += ((tx - kp.x) * 5 - kp.vx * 2.1) * h; kp.vy += ((ty - kp.y) * 5 - kp.vy * 2.1) * h; kp.loop = Math.max(0, kp.loop - h * .8); const lp = 1 - kp.loop, la = kp.loop ? lp * lp * (3 - 2 * lp) * Math.PI * 2 : 0;
      kp.x += kp.vx * h; kp.y += kp.vy * h; const ox = Math.sin(la) * .8, oy = (1 - Math.cos(la)) * .5; kite.position.set(kp.x + ox, kp.y + oy, -.4); kp.roll.to = -kp.vx * .22; kite.rotation.set(.12 + Math.sin(T * 1.7) * .08, Math.sin(T * .9) * .28 + kp.vx * .12, kp.roll.step(dt) + Math.sin(T * 1.1) * .07 - la); const fl = .34 + Math.sin(T * 5.1) * .035 + Math.abs(kp.vx) * .05; right.rotation.y = -fl; left.rotation.y = fl * .7;
      if (W.kiteA) S0.set(W.kiteA[0], W.kiteA[1], -.4); str[0].x = S0.x; str[0].y = S0.y; const e = str[N - 1]; kite.scale.setScalar(ks); e.x = kite.position.x; e.y = kite.position.y - .5 * ks; const rest = Math.hypot(e.x - S0.x, e.y - S0.y) * 1.05 / (N - 1);
      const f = Math.min(dt * 60, 2.5), r = f / (this.f || f), f2 = f * f, hs = Math.pow(.97, f) * r, ht = Math.pow(.94, f) * r; this.f = f;   // the same string at any frame rate
      for (let i = 1; i < N - 1; i++) { const p = str[i], vx = (p.x - p.px) * hs, vy = (p.y - p.py) * hs; p.px = p.x; p.py = p.y; p.x += vx - .0004 * f2; p.y += vy - .0016 * f2; }
      for (let it = 0; it < 6; it++) for (let i = 0; i < N - 1; i++) { const a = str[i], b = str[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, q = (d - rest) / d / 2; if (i) { a.x += dx * q; a.y += dy * q; } if (i + 1 < N - 1) { b.x -= dx * q; b.y -= dy * q; } }
      const A = sg.attributes.position; str.forEach((p, i) => A.setXYZ(i, p.x, p.y, -.4)); A.needsUpdate = true;
      tails.forEach(({ pts, o }, j) => { const c = Math.cos(kite.rotation.z), n = Math.sin(kite.rotation.z), lx = (j ? .95 : -.95) * ks, ly = -1.0 * ks; pts[0].x = kite.position.x + lx * c - ly * n; pts[0].y = kite.position.y + lx * n + ly * c; for (let i = 1; i < TN; i++) { const p = pts[i], vx = (p.x - p.px) * ht, vy = (p.y - p.py) * ht; p.px = p.x; p.py = p.y; p.x += vx + (Math.sin(T * 6 + i * .9 + j) * .0022 - .0035) * f2; p.y += vy - .0045 * f2; } for (let it = 0; it < 4; it++) for (let i = 0; i < TN - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, q = (d - .13) / d; if (i) { a.x += dx * q * .5; a.y += dy * q * .5; b.x -= dx * q * .5; b.y -= dy * q * .5; } else { b.x -= dx * q; b.y -= dy * q; } } const B = o.geometry.attributes.position; pts.forEach((p, i) => { const w = .05 * (1 - i / TN * .4), a = T * 3 + i * .7; B.setXYZ(i * 2, p.x - w, p.y, -.42 + Math.sin(a) * .04); B.setXYZ(i * 2 + 1, p.x + w, p.y + Math.cos(a) * .02, -.42 - Math.sin(a) * .04); }); B.needsUpdate = true; });
    },
  };
}
