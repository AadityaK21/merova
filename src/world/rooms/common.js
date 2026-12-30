import * as THREE from 'three';
import { FLOORS } from '../palette.js';
import { plaster, block, extrude, poly, archPath, circle, clamp, at, Builder, shared } from '../kit.js';
import { roomY, FLOOR, SLAB, NOTCH, EXIT, PIPE, R, H } from '../path.js';

export const BACK = -5.5, FRONT = 1.6, SIDE = 13, CEIL = H + FLOOR - SLAB; // 5.4
export function mats(i) {
  const f = FLOORS[i], o = { bounce: f.bounce, sky: i === 0 || i === 6 ? 1 : 0, sheen: shared.q > 0 };
  return { wall: plaster(f.wall, o), floor: plaster(f.floor, o), light: plaster(f.light, o), dark: plaster(f.dark, o), deep: plaster(f.deep, o), f };
}
// the slab you stand on, with the hole the ball leaves through
export function slab(B, i, m) {
  const b = new Builder(B.g); slabInto(b, i, m); b.done({ cast: false, last: true, tag: 'slab' });
}
function slabInto(b, i, m) {
  const y1 = FLOOR, y0 = FLOOR - SLAB, s = EXIT[i];
  if (s === undefined) { b.add(m.floor, block(-SIDE - 9, y0, BACK, SIDE + 9, y1, FRONT)); return; }
  const lo = s < 0 ? -NOTCH.outer : NOTCH.inner, hi = s < 0 ? -NOTCH.inner : NOTCH.outer;
  b.add(m.floor, block(-SIDE - 9, y0, BACK, lo, y1, FRONT), block(hi, y0, BACK, SIDE + 9, y1, FRONT), block(lo - .1, y0, BACK, hi + .1, y1, -1.0, .02));
}
export function shell(B, m, { holes = [], z = BACK, thick = .6, sides = true } = {}) {
  const b = new Builder(B.g);
  const s = poly([[-SIDE, FLOOR - .1], [SIDE, FLOOR - .1], [SIDE, CEIL + .05], [-SIDE, CEIL + .05]]); s.holes = holes;
  b.add(m.wall, at(extrude(s, thick, { bevel: .03 }), 0, 0, z - thick));
  if (sides) b.add(m.wall, block(-SIDE - 9, FLOOR - .5, BACK - .5, -SIDE + .05, CEIL + .5, FRONT - .01), block(SIDE - .05, FLOOR - .5, BACK - .5, SIDE + 9, CEIL + .5, FRONT - .01));
  b.done({ cast: false, last: true });   // drawn after what stands in front of it, so hidden wall costs nothing
}
// quarter pipe that catches the falling ball: side 1 = right wall
export function pipe(b, mat, i, side, { z0 = -1.05, z1 = 1.05, back = .5 } = {}) {
  const r = PIPE[i] + R, cx = side * (NOTCH.outer - R - PIPE[i]), cy = FLOOR + r, pts = [];
  for (let k = 0; k <= 40; k++) { const a = side > 0 ? -Math.PI / 2 + (Math.PI / 2) * k / 40 : 1.5 * Math.PI - (Math.PI / 2) * k / 40; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  pts.push([cx + side * (r + back), cy], [cx + side * (r + back), FLOOR - .02], [cx, FLOOR - .02]);
  b.add(mat, at(extrude(poly(side > 0 ? pts : pts.reverse()), z1 - z0, { bevel: .04, crease: .4 }), 0, 0, z0));
}
// low rounded stop beyond each hole
export function stop(b, mat, i, h = 1.5) {
  const s = EXIT[i], x = s * NOTCH.outer, w = 1.0, sh = new THREE.Shape();
  sh.moveTo(x, FLOOR - .02); sh.lineTo(x, FLOOR + h - .1); sh.quadraticCurveTo(x, FLOOR + h, x + s * .1, FLOOR + h);
  sh.absarc(x + s * .1, FLOOR + h - w, w, Math.PI / 2, s > 0 ? 0 : Math.PI, s > 0); sh.lineTo(x + s * (w + .1), FLOOR - .02); sh.lineTo(x, FLOOR - .02);
  b.add(mat, at(extrude(sh, 2.1, { bevel: .04 }), 0, 0, -1.05));
}
export { archPath, circle, clamp };
export const room = i => { const g = new THREE.Group(); g.position.y = roomY(i); g.updateMatrixWorld(true); return g; };
