import * as THREE from 'three';
import { Builder, block, box, at, cyl, ball, torus, mesh, glyph, Spring, clamp, extrude, poly, archPath as arch, smooth } from '../kit.js';
import { mats, slab, shell, pipe, stop, room, BACK } from './common.js';
import { FLOOR, PADS, hump, NOTCH } from '../path.js';
import glyphs from '../../data/glyphs.json';

const rr = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
export function shelf(loader) {
  const i = 5, g = room(i), m = mats(i), b = new Builder(g);
  slab(b, i, m); pipe(b, m.light, i, -1); stop(b, m.light, i, 1.2);
  // arcade of scalloped arches, each a display niche
  const xs = [-10.6, -7.65, -4.7, -1.75, 1.2, 4.15, 7.1, 10.05]; shell(b, m, { holes: xs.map(x => arch(x, FLOOR + .55, 2.3, 5.9, 8)), thick: 1.5 });
  b.add(m.dark, block(-13, FLOOR, BACK - 1.7, 13, 5.4, BACK - 1.5));
  xs.forEach(x => { b.add(m.light, block(x - 1.3, FLOOR + .42, BACK - 1.5, x + 1.3, FLOOR + .56, BACK + .22)); b.add(m.floor, at(cyl(.2, .2, 3.6, 28), x + 1.475, FLOOR + 2.4, BACK + .05), at(box(.62, .18, .5), x + 1.475, FLOOR + 4.28, BACK + .08), at(box(.62, .2, .5), x + 1.475, FLOOR + .66, BACK + .08)); });
  b.add(m.light, at(glyph(glyphs.numerals[1], 2.6, .35), 7.1, FLOOR + .58, BACK - .9));
  // pump track
  const p = [[-3.6, FLOOR - .02]]; for (let k = 0; k <= 90; k++) { const x = -3.6 + (NOTCH.inner + 3.6) * k / 90; p.push([x, FLOOR + .015 + hump(x)]); } p.push([NOTCH.inner, FLOOR - .02]); b.add(m.light, at(extrude(poly(p.reverse()), 1.9, { bevel: .02, crease: .35 }), 0, 0, -.95));
  const pads = PADS.map(x => { const o = mesh(at(cyl(.62, .62, .07, 48), 0, 0, 0), m.deep); o.position.set(x, FLOOR + .04, 0); g.add(o); return { o, s: new Spring(0, 400, 14) }; });
  // three phones on sprung plinths
  const W = 1.86, Hh = W * 967 / 480 + .02;
  const phones = PADS.map((x, k) => {
    const root = new THREE.Group(); root.position.set(x + .05, FLOOR, -2.35); g.add(root); b.add(m.wall, at(cyl(1.0, 1.08, .5, 56), x + .05, FLOOR + .25, -2.35)); b.add(m.light, at(torus(1.0, .06, 64), x + .05, FLOOR + .5, -2.35, Math.PI / 2));
    const ph = new THREE.Group(); ph.position.y = .58; root.add(ph); const inner = new THREE.Group(); inner.position.y = Hh / 2 + .08; ph.add(inner);
    inner.add(mesh(at(extrude(rr(W + .16, Hh + .16, .3), .22, { bevel: .05 }), 0, 0, -.11), m.deep)); const geo = new THREE.ShapeGeometry(rr(W, Hh, .22), 12), uv = geo.attributes.uv, P = geo.attributes.position; for (let q = 0; q < P.count; q++) uv.setXY(q, P.getX(q) / W + .5, P.getY(q) / Hh + .5);
    const tex = loader.load(['/assets/fit/screen-eat.webp', '/assets/fit/screen-home.webp', '/assets/fit/screen-train.webp'][k]); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const scr = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.z = .115; inner.add(scr);
    const back = new THREE.Mesh(geo, m.light); back.rotation.y = Math.PI; back.position.z = -.115; inner.add(back);
    return { ph, inner, rock: new Spring(0, 130, 5), hop: new Spring(0, 200, 9), yaw: new Spring((k - 1) * -.1, 46, 6.5), base: (k - 1) * -.1 };
  });
  // gym corner
  const kb = (x, z, s) => { const o = new THREE.Group(); o.position.set(x, FLOOR, z); g.add(o); o.add(mesh(at(ball(.5 * s, 36), 0, .47 * s, 0), m.deep), mesh(at(torus(.3 * s, .085 * s, 40, Math.PI * 1.3), 0, .98 * s, 0, 0, 0, -.47), m.dark)); return { o, sp: new Spring(0, 90, 4), hop: new Spring(0, 220, 9) }; };
  const bells = [kb(7.6, -1.9, 1.15), kb(9.1, -2.6, .85), kb(-8.7, -.9, 1.0)];
  b.done();
  return {
    group: g, phones, pad(k, p) { pads[k].s.kick(-2.2 * p); phones[k].rock.kick(-2.4 * p); phones[k].hop.kick(3.2 * p); },
    pokes: [...phones.map((p, k) => ({ obj: p.ph, kick() { p.yaw.to += Math.PI * 2; p.hop.kick(2.4); }, note: ['glass', k] })), ...bells.map((e, k) => ({ obj: e.o, kick() { e.sp.kick(2.4); e.hop.kick(2); }, note: ['bell', k] }))],
    update(dt, Wd) {
      pads.forEach(p => { p.o.position.y = FLOOR + .04 + clamp(p.s.step(dt), -.05, .03); });
      phones.forEach((p, k) => { p.ph.rotation.x = clamp(p.rock.step(dt), -.4, .4); p.ph.position.y = .58 + Math.max(0, p.hop.step(dt)); p.inner.rotation.y = p.yaw.step(dt) + Math.sin(Wd.time * .7 + k) * .03 + Wd.mouse.x * .12; });
      bells.forEach(e => { e.o.rotation.z = clamp(e.sp.step(dt), -.4, .4); e.o.position.y = FLOOR + Math.max(0, e.hop.step(dt)); });
    },
  };
}
