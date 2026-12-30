import * as THREE from 'three';
import { Builder, block, box, at, cyl, ball, torus, mesh, lathe, extrude, plaster, archPath as arch, Spring, lerp, clamp, shared } from '../kit.js';
import { mats, slab, shell, pipe, room, circle, BACK, FRONT } from './common.js';
import { FLOOR } from '../path.js';
import { FLOORS } from '../palette.js';
import { Word } from '../word.js';

export function ground() {
  const i = 6, g = room(i), m = mats(i), b = new Builder(g), lit = plaster('#ff9a3a', { emissive: '#ff7d12', eInt: .95 });
  slab(b, i, m); pipe(b, m.light, i, 1);
  // street front: a big scalloped doorway, lit windows either side
  const holes = [arch(-8.8, FLOOR + 1.5, 1.7, 3.1, 8), arch(-5.6, FLOOR + 1.5, 1.7, 3.1, 8), arch(-2.4, FLOOR + 1.5, 1.7, 3.1, 8), arch(1.2, FLOOR, 3.0, 4.5, 10), arch(4.8, FLOOR + 1.5, 1.7, 3.1, 8), arch(8.0, FLOOR + 1.5, 1.7, 3.1, 8)];
  shell(b, m, { holes, thick: .8 }); const back = mesh(at(new THREE.PlaneGeometry(26, 10).toNonIndexed(), 0, .6, BACK - 1.1), lit, { cast: false, receive: false }); g.add(back);
  for (const x of [-8.8, -5.6, -2.4, 4.8, 8.0]) { b.add(m.light, block(x - 1.1, FLOOR + 1.34, BACK - .6, x + 1.1, FLOOR + 1.5, BACK + .3)); b.add(m.dark, at(cyl(.04, .04, 3, 8), x, FLOOR + 3, BACK - .4), at(box(1.6, .06, .06, .01), x, FLOOR + 2.8, BACK - .4), at(box(1.6, .06, .06, .01), x, FLOOR + 3.6, BACK - .4)); }
  b.add(m.light, block(-.75, FLOOR, BACK, 3.15, FLOOR + .14, BACK + 1.3), block(-.5, FLOOR + .14, BACK, 2.9, FLOOR + .28, BACK + .8));
  // the shop sign, lit from inside
  const open = new Word(g, 'OPEN', { color: '#ff9d3c', emissive: '#ff8a1e', eInt: .62, bounce: [1.2, .8, .5], depth: .3, z: -4.9, side: .5 });
  // paving
  for (let x = -12; x <= 12; x += 1.5) b.add(m.dark, at(new THREE.BoxGeometry(.03, .012, 7), x, FLOOR + .003, -1.95)); for (const z of [-4, -2.5, 1.1]) b.add(m.dark, at(new THREE.BoxGeometry(26, .012, .03), 0, FLOOR + .003, z));
  // festoon lights, a real hanging chain (verlet)
  let buzz = 0;
  const bulbs = [], strands = []; for (const x of [-6.1, 6.1]) b.add(m.deep, at(lathe([[0, 0], [.3, 0], [.3, .1], [.12, .22], [.075, .6], [.06, 6.2], [.12, 6.26], [.12, 6.34], [0, 6.42]], 28, .5), x, FLOOR, -2.2)); for (const [x0, x1, y0, y1, z, q] of [[-14, -6.1, 3.4, 2.2, -2.2, 1.04], [-6.1, 6.1, 2.2, 2.2, -2.2, 1.035], [6.1, 14, 2.2, 3.4, -2.2, 1.04]]) { const n = 22, L = Math.hypot(x1 - x0, y1 - y0) * q / (n - 1), pts = Array.from({ length: n }, (_, k) => { const x = lerp(x0, x1, k / (n - 1)), y = lerp(y0, y1, k / (n - 1)) - Math.sin(k / (n - 1) * Math.PI) * 1.1; return { x, y, px: x, py: y }; }); const lineG = new THREE.BufferGeometry(); lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const line = new THREE.Line(lineG, new THREE.LineBasicMaterial({ color: '#06262d' })); line.frustumCulled = false; g.add(line); const S = { pts, L, line, z, bs: [] }; strands.push(S); for (let k = 2; k < n - 1; k += 3) { const e = new THREE.Mesh(new THREE.SphereGeometry(.105, 18, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd08a').multiplyScalar(1.5) })), halo = new THREE.Sprite(haloMat()); halo.scale.setScalar(1.7); e.add(halo); g.add(e); S.bs.push([k, e]); bulbs.push(e); } }
  const lamp = new THREE.PointLight('#ffae5e', 60, 15, 1.7); lamp.position.set(-1.2, 2.3, 1.4); g.add(lamp); const door = new THREE.PointLight('#ff9d45', 34, 9, 1.8); door.position.set(1.2, -1.2, -4.2); g.add(door);
  if (!shared.q) { const glow = new THREE.Sprite(haloMat().clone()); glow.material.opacity = .8; glow.scale.set(9, 11, 1); glow.position.set(1.2, -1.1, -5.35); g.add(glow); }   // without a shine on the wall the doorway's light needs painting in
  b.done();
  // the name, letter by letter, standing like pins
  const word = new Word(g, 'MEROVA', { color: FLOORS[0].wall, bounce: [1.2, .92, .6], depth: .62, z: 0, side: .7 }), letters = word.L;
  let gust = 0;
  return {
    group: g, letters, word, open, over: (l, on) => { l.over = on; l.sx.to = on ? 1.06 : 1; l.sy.to = on ? 1.06 : 1; }, pokes: open.pokes({ over: (l, on) => { l.ry.to = on ? -.7 : 0; l.z.to = on ? .2 : 0; }, kick: (l, p) => { l.ry.kick(-9 * p); gust += p; }, note: 'glass' }), gust(p) { gust += p; },
    update(dt, W) {
      word.place(W, { y: FLOOR + .005, cap: 1.62, rows: [3, 3], tall: 4.4, frac: .7, fixed: W.cam.win.w < 9 ? 0 : -1.35 }); word.step(dt); open.place(W, { y: 1.35, cap: 2.5, rows: [4], tall: 2, frac: .62, ny: 2.45 }); open.step(dt); // the form comes down, the word goes up: they hang on the same rope
      open.L.forEach((l, k) => { const u = clamp((this.hush || 0) * 1.5 - k * .13), e = u * u * (3 - 2 * u); l.m.position.y += e * 4.6 / l.cap; l.g.visible = e < .99; }); // every so often the sign's current dips and comes back, as a slow double breath; a dip one frame long would look like a fault
      if (buzz <= 0 && Math.random() < .11 * dt) buzz = 1; buzz = Math.max(0, buzz - dt / .9); open.mat.emissiveIntensity = (.62 - .17 * Math.sin(buzz * Math.PI) * (.55 - .45 * Math.cos(buzz * Math.PI * 4))) * (1 - (this.hush || 0) * .35);
      gust *= Math.exp(-2 * dt); const wind = Math.sin(W.time * .8) * .35 + Math.sin(W.time * 1.9) * .2 + W.mouse.vx * .4;
      // the same rope at any frame rate: `f` is this frame measured in sixtieths of a second, `r` against the one before
      const f = Math.min(dt * 60, 2.5), r = f / (this.f || f), hold = Math.pow(.985, f), f2 = f * f; this.f = f;
      for (const S of strands) { const P = S.pts, n = P.length; for (let k = 1; k < n - 1; k++) { const p = P[k], vx = (p.x - p.px) * r * hold, vy = (p.y - p.py) * r * hold; p.px = p.x; p.py = p.y; p.x += vx + (wind * .0009 + Math.sin(W.time * 23 + k * 5) * gust * .008) * f2; p.y += vy - (.0032 - gust * .008 * Math.sin(k)) * f2; }
        for (let it = 0; it < 8; it++) for (let k = 0; k < n - 1; k++) { const a = P[k], c = P[k + 1], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1, q = (d - S.L) / d / 2; if (k) { a.x += dx * q; a.y += dy * q; } if (k + 1 < n - 1) { c.x -= dx * q; c.y -= dy * q; } }
        const arr = S.line.geometry.attributes.position; P.forEach((p, k) => arr.setXYZ(k, p.x, p.y, S.z)); arr.needsUpdate = true; for (const [k, e] of S.bs) e.position.set(P[k].x, P[k].y - .13, S.z); }
    },
  };
}
let hm; function haloMat() { if (hm) return hm; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let q = 0; q <= 16; q++) { const u = q / 16; gr.addColorStop(u, `rgba(255,${Math.round(190 - 40 * u)},${Math.round(110 - 50 * u)},${(.6 * Math.pow(1 - u, 3)).toFixed(4)})`); }; x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return hm = new THREE.SpriteMaterial({ map: t, blending: shared.q ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true }); }   // drawn straight to the screen, adding light turns orange on teal into green
