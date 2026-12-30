// A word you could walk round. Each letter is its own solid block on its own springs, and it knows when you point at it.
import * as THREE from 'three';
import CUT from '../data/cut.json';
import { extrude, poly, plaster, ghost, Spring, clamp } from './kit.js';

const cache = new Map(), UNIT = new THREE.BoxGeometry(1, 1, 1), V = new THREE.Vector3();
// one letter, one unit tall, centred on its own middle, standing on y = 0
function block(ch, depth, side) {
  const key = ch + depth + side; if (cache.has(key)) return cache.get(key);
  const c = CUT[ch], k = c.w / 2, f = p => p.map(([x, y]) => [x - k, y]), g = extrude(poly(f(c.o), c.h.map(f)), depth, { bevel: .012, crease: .5 }), n = g.attributes.normal, tone = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) tone.fill(n.getZ(i) > .5 ? 1 : side, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(tone, 3)); cache.set(key, g); return g;
}
export const letterWidth = ch => CUT[ch].w;
export class Word {
  constructor(parent, text, { color, bounce, side = .62, depth = .3, gap = .075, x = 0, y = 0, z = 0, cap = 2, sky = 0, emissive = null, eInt = 0 } = {}) {
    this.g = new THREE.Group(); parent.add(this.g); this.q = []; this.cap = cap; this.y = y; this.z = z; this.x = x; this.depth = depth; this.mat = plaster(color, { bounce, tones: true, grain: .8, sky, emissive, eInt });
    let w = 0; this.L = [...text].map(ch => { const cw = CUT[ch].w; w += cw + gap; const g = new THREE.Group(), m = new THREE.Mesh(block(ch, depth, side), this.mat); m.castShadow = m.receiveShadow = true; const hit = ghost(UNIT, 0, .5, depth / 2); hit.scale.set(cw + gap, 1.04, depth + .04); g.add(m, hit); this.g.add(g); g.userData.letter = ch; return { ch, g, o: g, m, hit, w: cw, cap: 1, over: false, z: new Spring(0, 170, 13), y: new Spring(0, 210, 10), rx: new Spring(0, 130, 9), ry: new Spring(0, 130, 9), rz: new Spring(0, 150, 8), sx: new Spring(1, 190, 13), sy: new Spring(1, 260, 12) }; });
    w -= gap; this.w = w; this.gap = gap; this.g.position.set(x, y, z); this.lay([text.length], cap);
  }
  // rows of letters, bottom row standing on y = 0; every row is set to the same width, like a poster
  lay(rows, cap, width = 0, tall = 99) {
    const R = []; let i = 0; for (const n of rows) { const L = this.L.slice(i, i + n); i += n; R.push({ L, w: L.reduce((s, l) => s + l.w, 0) + this.gap * (n - 1) }); }
    R.forEach(r => { r.cap = width ? Math.min(cap, width / r.w) : cap; }); const lead = .1, sum = R.reduce((s, r) => s + r.cap * (1 + lead), 0), k = Math.min(1, tall / sum); let y = sum * k;
    for (const r of R) { r.cap *= k; y -= r.cap * (1 + lead); let x = -r.w / 2; for (const l of r.L) { l.cap = r.cap; l.g.scale.setScalar(r.cap); l.g.position.set((x + l.w / 2) * r.cap, y, 0); x += l.w + this.gap; } }
    this.width = Math.max(...R.map(r => r.w * r.cap)); this.top = sum * k; this.cap = R[0].cap; return this;
  }
  // fill the window at this depth. Wide screens get one line; a phone gets the word stacked, and it stays with the camera.
  // `span` keeps it between two edges of the screen: a margin on the left, a world x on the right.
  place(W, { y, cap, rows = null, frac = .84, tall = 99, ny = y, fixed = null, follow = false, span = null, snug = .88 }) {
    const c = W.cam.win, z = this.g.position.z, far = (25 - z) / 25, room = c.w * far, tight = c.w < 9 && rows, key = `${c.w.toFixed(2)}|${c.h.toFixed(2)}|${tight ? 1 : 0}`;
    if (key !== this.key) { this.key = key; this.tight = tight; this.hold = tight || (follow && c.w < 14.5); // `hold`: the window pans here, so the word goes along until something touches it
      if (tight) this.lay(rows, 9, room * (span ? snug - .05 * clamp(c.w - 5.6) : snug), tall); else this.lay([this.L.length], Math.min(cap, (span ? (span[1] - (c.rest - c.w / 2 + span[0])) * far : room * frac) / this.w)); this.onlay?.(); }
    let x = c.x * clamp((14.5 - c.w) / 4); if (fixed !== null && !(this.hold && follow)) x = fixed; else if (span && !tight) { const L = c.x - c.w / 2 + span[0], half = this.width / far / 2; x = c.x + (Math.max(L + half, Math.min(span[1] - half, (L + span[1]) / 2 + (span[1] - L - 2 * half) * .22)) - c.x) * far; }
    if (span && tight) { x -= .5 * far * clamp(c.w - 5.6); ny = Math.min(ny, 4.97 - this.cap); } // an upright tablet: clear of the tower on the right and the buttons on top
    // never past the edge of the window, however far it has panned
    if (!span && (fixed === null || this.hold)) { const free = (room - this.width) / 2; let l = free - .5 * far, r = free - (tight ? .5 : 1) * far; if (l + r < 0) l = -(r = (r - l) / 2); x = c.x + clamp(x - c.x, -l, r); } // the right side leaves room for the floor buttons
    // letters that physics is looking after are moved by live.js, once they've all come to rest
    this.want = x; if (!this.held) this.g.position.x = x; this.g.position.y = tight ? ny : y;
  }
  // which letter is above world x
  near(x) { let b = 0, d = 1e9; this.L.forEach((l, i) => { const q = Math.abs(this.g.position.x + l.g.position.x - x); if (q < d) { d = q; b = i; } }); return b; }
  // which letter a point in the world is on, or within `m` of
  under(p, m = 0) { if (!p) return null; const v = this.g.worldToLocal(V.copy(p)); let b = null, d = m; for (const l of this.L) { const o = l.g.position, q = Math.hypot(Math.max(0, Math.abs(v.x - o.x) - l.w * l.cap / 2), Math.max(0, o.y - v.y, v.y - o.y - l.cap)); if (q <= d) { d = q; b = l; } } return b; }
  // Letters as things you can point at and press. The whole block counts, and it stays put while the letter it stands for turns or hops
  pokes({ over, kick, note = 'block' }) { return this.L.map((l, k) => ({ obj: l.g, hit: l.hit, letter: l, over: on => { l.over = on; over?.(l, on, k); }, kick: (p = 1) => kick(l, p, k), note: [note, k] })); }
  hop(x, p) { this.L.forEach(l => { const d = Math.abs(this.g.position.x + l.g.position.x - x); this.q.push([d * .04, l, p * Math.exp(-d * .16)]); }); }
  step(dt) { if (this.q.length) this.q = this.q.filter(e => { e[0] -= dt; if (e[0] > 0) return true; e[1].y.kick(2.3 * e[2]); e[1].rz.kick((Math.random() - .5) * 1.6 * e[2]); return false; });
    for (const l of this.L) { const m = l.m, y = l.y.step(dt); m.position.set(0, Math.max(0, y), l.z.step(dt)); m.rotation.set(l.rx.step(dt), l.ry.step(dt), clamp(l.rz.step(dt), -.6, .6)); const sy = l.sy.step(dt) * (1 + clamp(Math.min(0, y) * 1.4, -.3, 0)); m.scale.set(l.sx.step(dt) * (2 - sy), sy, 1); } }
}
