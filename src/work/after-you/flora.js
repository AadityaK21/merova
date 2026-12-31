// Every plant is grown here: trunk, boughs, twigs, then sprays of needles or leaves set on them.
import { breathe, clamp, mix, smooth, norm, cross, noise, rng } from './gl.js';
import { height, normal, way, path, OAK, OAK2, END } from './world.js';
import { MAT } from './bake.js';
export const CELL = 7;

// A spray: where it starts, how it runs, which way it faces, and how loosely it hangs.
export class Cards {
  constructor() { this.a = []; }
  add(p, dir, len, n, wide, tile, { rnd = 0, ao = 1, flex = .5, droop = 0 } = {}) { this.a.push([p[0], p[1], p[2], len, ...norm(dir), wide, ...norm(n), tile, rnd, ao, flex, droop]); }
  get n() { return this.a.length; }
  shuffle(seed) { const r = rng(seed), a = this.a; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return this; }
}
// Solid wood, stone and rope. [x,y,z, nx,ny,nz, u,v, material, flex, phase], kept in order of size so distant trees can skip the twigs
export const ML = 11;
export class Mesh {
  constructor() { this.v = []; this.parts = [[], [], []]; }
  get i() { return this.parts.flat(); }
  tube(line, rad, row, sides = 10, { flex = [0, 0], ph = 0, part = 0, v0 = 0, close = false } = {}) {
    let side = null, len = v0; const base = this.v.length / ML, I = this.parts[part], N = line.length - 1;
    line.forEach((p, k) => {
      const q = line[Math.min(N, k + 1)], b = line[Math.max(0, k - 1)], t = norm([q[0] - b[0], q[1] - b[1], q[2] - b[2]]);
      if (!side) side = norm(cross(t, Math.abs(t[1]) > .8 ? [0, 0, 1] : [0, 1, 0])); side = norm([0, 1, 2].map(a => side[a] - t[a] * (side[0] * t[0] + side[1] * t[1] + side[2] * t[2]))); const up = cross(side, t);
      if (k) { const o = line[k - 1]; len += Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); }
      for (let j = 0; j <= sides; j++) { const a = j / sides * 6.28318, c = Math.cos(a), s = Math.sin(a), n = [0, 1, 2].map(m => side[m] * c + up[m] * s), R = typeof rad === 'function' ? rad(k / N, a, k) : rad[k]; this.v.push(p[0] + n[0] * R, p[1] + n[1] * R, p[2] + n[2] * R, ...n, j / sides, len, row, mix(flex[0], flex[1], k / N), ph); }
    });
    for (let k = 0; k < N; k++) for (let j = 0; j < sides; j++) { const a = base + k * (sides + 1) + j, b = a + sides + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    if (close) for (const e of [0, N]) { const p = line[e], q = line[e ? N - 1 : 1], n = norm([p[0] - q[0], p[1] - q[1], p[2] - q[2]]), c = this.v.length / ML; this.v.push(...p, ...n, .5, .5, MAT.wood, 0, 0); for (let j = 0; j <= sides; j++) { const s = (base + e * (sides + 1) + j) * ML; this.v.push(this.v[s], this.v[s + 1], this.v[s + 2], ...n, .5 + .4 * Math.cos(j / sides * 6.283), .5 + .4 * Math.sin(j / sides * 6.283), MAT.wood, 0, 0); if (j) I.push(c, c + j, c + j + 1); } }
  }
  // a closed lumpy stone
  stone(c, s, seed, row = MAT.rock) { const base = this.v.length / ML, A = 34, B = 20, P = (a, b) => { const d = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)], k = .72 + .5 * noise(d[0] * 1.6 + seed, d[2] * 1.6 + d[1] * 2.1) + .16 * noise(d[0] * 5 + seed, d[2] * 5 + d[1] * 4); return d.map((x, i) => c[i] + x * k * s[i]); };
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i / A * 6.28318, b = .02 + j / B * 3.10, p = P(a, b), q = P(a + .1, b), t = P(a, b + .1), n = norm(cross([0, 1, 2].map(k => q[k] - p[k]), [0, 1, 2].map(k => t[k] - p[k]))); const o = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], f = n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? -1 : 1; this.v.push(...p, ...n.map(x => x * f), i / A * 2 * Math.ceil(s[0] * 2), j / B * Math.ceil(s[1] * 2), row, 0, 0); }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = base + j * (A + 1) + i, b = a + A + 1; this.parts[0].push(a, b, a + 1, a + 1, b, b + 1); } }
}
const dirOf = (a, p) => [Math.cos(a) * Math.cos(p), Math.sin(p), Math.sin(a) * Math.cos(p)];

export function spruce(seed, { H, base, R, dense = 1, droop = .5, ragged = .25 }) {
  const r = rng(seed), C = new Cards(), M = new Mesh(), bend = [(r() - .5) * .45, (r() - .5) * .45], tr = .0125 * H * (.85 + r() * .3), wob = r() * 9;
  const trunk = y => { const t = y / H; return [bend[0] * t * t + Math.sin(y * .7 + wob) * .018, y, bend[1] * t * t + Math.cos(y * .6 + wob) * .018]; };
  const line = []; for (let k = 0; k <= 16; k++) line.push(trunk(-.35 + (H * .985 + .35) * Math.pow(k / 16, 1.25))); M.tube(line, (t, a, k) => { const y = line[k][1]; return Math.max(.006, tr * (1 - y / H) * (1 + .9 * Math.exp(-Math.max(y + .1, 0) * 3.4) * (.55 + .45 * Math.sin(a * 5 + seed) + .2 * Math.sin(a * 3 + seed * 2)))); }, MAT.spruce, 14);
  // old dead branches below the green ones
  if (base > 1) for (let y = .9; y < base + .6; y += .13 + r() * .13) { const a = r() * 6.28, L = .25 + Math.pow(r(), 2) * 1.5, d = dirOf(a, .08 - r() * .35), p = trunk(y), e = [p[0] + d[0] * L, y + d[1] * L - L * .10, p[2] + d[2] * L], m = [p[0] + d[0] * L * .5, y + d[1] * L * .5 + .02, p[2] + d[2] * L * .5]; M.tube([p, m, e], t => .010 * (1 - t * .8) + .001, MAT.spruce, 4, { flex: [0, .4], ph: r(), part: 1 }); for (let k = 0; k < 3; k++) if (r() < .7) { const f = .35 + r() * .6, s = [mix(p[0], e[0], f), mix(p[1], e[1], f), mix(p[2], e[2], f)], g = dirOf(a + (r() - .5) * 2, (r() - .5) * .7), l = L * (.2 + r() * .3); M.tube([s, [s[0] + g[0] * l, s[1] + g[1] * l, s[2] + g[2] * l]], t => .0042 * (1 - t * .7), MAT.spruce, 3, { flex: [.3, .5], ph: r(), part: 2 }); } }
  let y = base, turn = r() * 6;
  while (y < H * .975) {
    const t = (y - base) / (H - base), n = Math.round(mix(6.4, 4.4, t) * (.85 + r() * .3)); turn += 1.1 + r();
    for (let k = 0; k < n; k++) {
      if (r() < .05 + ragged * .12) continue;
      const a = turn + (k + (r() - .5) * .7) / n * 6.283, L = Math.max(.20, R * Math.pow(1 - t, .80) * (1 - ragged * .45 + r() * ragged * 1.1) * mix(.80, 1, smooth(0, .14, t))), o = [Math.cos(a), 0, Math.sin(a)], sd = [-o[2], 0, o[0]], ph = r();
      const p0 = trunk(y + (r() - .5) * .22), rise = mix(.02, .75, t * t) + (r() - .5) * .14, dr = droop * mix(1.05, .22, t), lift = .34 + r() * .2, at = b => [p0[0] + o[0] * L * b, p0[1] + L * (rise * b - dr * b * b + lift * b * b * b * .8), p0[2] + o[2] * L * b];
      if (L > .3) M.tube([0, .3, .62, .95].map(at), q => (.0052 + L * .0058) * (1 - q * .82), MAT.spruce, 4, { flex: [0, 1], ph, part: L > 1 ? 1 : 2 });
      const m = Math.max(2, Math.round((1.6 + L * 4.6) * dense)), heavy = noise(a * 1.7 + seed, y * .9);
      for (let q = 0; q < m; q++) {
        const tip = q === m - 1, b = tip ? .74 : clamp((q + .15 + r() * .6) / m, .05, .92), c = at(b), e = at(Math.min(1, b + .1)), tan = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), s = q & 1 ? 1 : -1, fan = tip ? 0 : (.62 + r() * .5) * s, hang = .05 + r() * .20;
        const len = clamp((.30 + .30 * r()) * (.62 + .55 * Math.min(1, L / 1.6)), .22, .80) * (tip ? 1.12 : 1), d = [tan[0] * Math.cos(fan) + sd[0] * Math.sin(fan), tan[1] * Math.cos(fan) - hang, tan[2] * Math.cos(fan) + sd[2] * Math.sin(fan)], roll = (.22 + r() * .55) * s;
        C.add([c[0] - d[0] * .03, c[1], c[2] - d[2] * .03], d, len, [sd[0] * roll + (r() - .5) * .3, 1, sd[2] * roll + (r() - .5) * .3], len * (.80 + r() * .2), r() * 4 | 0, { rnd: r(), ao: mix(.30, 1, Math.pow(b, .75)) * mix(.8, 1, r()), flex: b, droop: .10 + r() * .16 });
        // the small twigs that hang from the bough like a curtain
        if (L > .55 && r() < .62) { const f = [tan[0] * .45 + sd[0] * (r() - .5) * .5, -.75 - r() * .5, tan[2] * .45 + sd[2] * (r() - .5) * .5], l = len * (.70 + r() * .35); C.add([c[0], c[1] - .005, c[2]], f, l, [o[0] * (r() < .6 ? 1 : -.2) + sd[0] * (r() - .5) * 1.4, .35, o[2] * (r() < .6 ? 1 : -.2) + sd[2] * (r() - .5) * 1.4], l * .74, r() * 4 | 0, { rnd: r(), ao: mix(.26, .82, b) * mix(.75, 1, r()), flex: b, droop: .02 }); }
      }
      const caps = Math.round((.5 + L * 2.0) * dense * (.45 + smooth(.12, .6, heavy)));
      for (let q = 0; q < caps; q++) { const b = mix(.22, .98, (q + r()) / caps), c = at(b), e = at(Math.min(1, b + .1)), tan = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), s = (r() - .5) * 1.5, d = [tan[0] + sd[0] * s, tan[1] - .06, tan[2] + sd[2] * s], l = (.24 + r() * .36) * (.7 + .4 * Math.min(1, L / 1.6)); C.add([c[0] - d[0] * l * .35 + sd[0] * s * .05, c[1] + .030, c[2] - d[2] * l * .35 + sd[2] * s * .05], d, l, [(r() - .5) * .3 + sd[0] * s * .15, 1, (r() - .5) * .3 + sd[2] * s * .15], l * (.62 + r() * .22), 4 + (r() * 4 | 0), { rnd: r(), ao: mix(.62, 1, b), flex: b, droop: .10 }); }
    }
    y += mix(.36, .21, t) * (.8 + r() * .4) / Math.sqrt(dense);
  }
  const top = trunk(H * .97); for (let k = 0; k < 6; k++) { const a = k * 1.05 + r(), up = k ? .9 : 9; C.add([top[0], top[1] - .55 + k * .07, top[2]], [Math.cos(a), up, Math.sin(a)], k ? .34 : .66, [Math.cos(a + 1.5), .3, Math.sin(a + 1.5)], .26, r() * 4 | 0, { rnd: r(), flex: 1.2 }); }
  return { C: C.shuffle(seed), M, H, R: R + .4 };
}

// One limb, then the limbs that leave it, down to the last twig.
function limb(r, M, C, p, d, len, rad, lv, o) {
  const n = lv > 3 ? 7 : lv > 1 ? 5 : 3, line = [p], step = len / n, ph = r(); let q = p, v = d; const dirs = [d];
  for (let k = 0; k < n; k++) { v = norm([v[0] + (r() - .5) * o.wild, v[1] + (r() - .5) * o.wild * .8 + o.up * (lv > 1 ? 1 : .3) / n - o.hang * (lv < 2 ? 1 : .15) / n * 3, v[2] + (r() - .5) * o.wild]); q = [q[0] + v[0] * step, q[1] + v[1] * step, q[2] + v[2] * step]; line.push(q); dirs.push(v); }
  const end = lv ? .55 : .25; M.tube(line, t => Math.max(.0016, rad * mix(1, end, t)), o.row, lv > 3 ? 11 : lv > 2 ? 7 : lv > 1 ? 5 : 3, { flex: [clamp(.9 - lv * .3), clamp(1.15 - lv * .3)], ph, part: lv > 2 ? 0 : lv > 1 ? 1 : 2 });
  if (lv <= o.leafy) for (let k = 0; k < o.leaves; k++) { const i = 1 + (r() * n | 0), c = line[i], g = dirs[i], a = r() * 6.283, e = norm([g[0] * .6 + Math.cos(a) * .7, g[1] * .5 - .15 + (r() - .5) * .6 - o.hang * .5, g[2] * .6 + Math.sin(a) * .7]), l = o.leaf * (.7 + r() * .55); C.add(c, e, l, [(r() - .5) * 1.1, 1, (r() - .5) * 1.1], l * .95, o.tile + (r() * 2 | 0), { rnd: r(), ao: .62 + r() * .38, flex: .8 + r() * .5, droop: .12 + o.hang * .3 }); }
  if (!lv) return; const kids = o.kids[lv]; let a = r() * 6.28;
  for (let k = 0; k < kids; k++) { const t = k === kids - 1 ? 1 : mix(.26, .95, (k + r() * .7) / kids), i = Math.min(n, Math.round(t * n)), c = line[i], g = dirs[i]; a += 2.4 + (r() - .5) * .8; const s = norm(cross(g, Math.abs(g[1]) > .8 ? [1, 0, 0] : [0, 1, 0])), u = cross(s, g), w = t === 1 ? .22 + r() * .25 : .55 + r() * .45, e = norm([0, 1, 2].map(m => g[m] * Math.cos(w) + (s[m] * Math.cos(a) + u[m] * Math.sin(a)) * Math.sin(w))); limb(r, M, C, c, e, len * (.56 + r() * .24) * (t === 1 ? 1.05 : 1), rad * mix(1, end, t) * (t === 1 ? .92 : .50 + r() * .2), lv - 1, o); }
}
export function birch(seed, H) {
  const r = rng(seed), C = new Cards(), M = new Mesh(), lean = [(r() - .5) * 1.1, (r() - .5) * 1.1], line = [], tr = .0088 * H * (.9 + r() * .3); for (let k = 0; k <= 16; k++) { const t = k / 16; line.push([lean[0] * t * t + Math.sin(t * 7 + seed) * .06, -.3 + (H * .92 + .3) * t, lean[1] * t * t + Math.cos(t * 6 + seed) * .06]); }
  M.tube(line, (t, a) => tr * (1 - t * .86) * (1 + .7 * Math.exp(-t * 26) * (.6 + .4 * Math.sin(a * 4 + seed))), MAT.birch, 14);
  const o = { wild: .34, up: .30, hang: .30, row: MAT.birch, kids: [0, 4, 4, 3], leaves: 5, leafy: 1, leaf: .40, tile: 8 };
  for (let k = 4; k < 16; k++) for (let j = 0; j < (k < 7 ? 1 : 2); j++) { const a = k * 2.4 + j * 2.9 + r(), p = line[k], t = k / 16; limb(r, M, C, p, dirOf(a, .55 + r() * .35), mix(1.75, .75, t) * (.8 + r() * .4), mix(.030, .013, t), 2, o); }
  return { C: C.shuffle(seed), M, H, R: 2.4 };
}
export function snag(seed, H) {
  const r = rng(seed), M = new Mesh(), line = []; for (let k = 0; k <= 12; k++) line.push([Math.sin(k * .5 + seed) * .08, -.3 + H * k / 12, Math.cos(k * .6) * .08]); M.tube(line, (t, a) => .15 * (1 - t * .72) * (1 + .7 * Math.exp(-t * 20)) * (t > .99 ? .4 : 1) + .012 * Math.sin(a * 5), MAT.spruce, 12);
  for (let y = 1.0; y < H * .95; y += .22 + r() * .2) { const a = r() * 6.28, i = Math.min(11, y / H * 12 | 0); limb(r, M, new Cards(), line[i], dirOf(a, -.1 + r() * .4), .4 + r() * 1.0, .016, 1, { wild: .5, up: 0, hang: .05, row: MAT.spruce, kids: [0, 3], leaves: 0, leafy: -1 }); } return { C: new Cards(), M, H, R: 1.4 };
}

// The two old trees, and the bough between them that carries the swing. Grown where they stand.
export function oaks() {
  const r = rng(4), C = new Cards(), M = new Mesh(), o = { wild: .46, up: .28, hang: .06, row: MAT.oak, kids: [0, 4, 4, 4, 4], leaves: 3, leafy: 1, leaf: .46, tile: 10 };
  const y1 = height(...OAK), y2 = height(...OAK2), root = (x, z, y, R, H, lean, seed) => { const line = []; for (let k = 0; k <= 26; k++) { const t = k / 26; line.push([x + lean[0] * t * t + Math.sin(t * 6 + seed) * .06, y - .35 + (H + .35) * t, z + lean[1] * t * t + Math.cos(t * 5 + seed) * .06]); } M.tube(line, (t, a) => R * (mix(1, .62, t) + 1.25 * Math.exp(-t * 14) * (.35 + .65 * Math.pow(Math.max(0, Math.sin(a * 2.5 + seed)), 1.4)) + .035 * Math.sin(a * 7 + t * 9) + .05 * noise(a * 3 + seed, t * 22)), MAT.oak, 40); return line[26]; };
  const a = root(OAK[0], OAK[1], y1, .36, 4.0, [.12, -.10], 1), b = root(OAK2[0], OAK2[1], y2, .29, 4.6, [-.45, .30], 4);
  const bough = [], n = 28; for (let k = 0; k <= n; k++) { const t = k / n; bough.push([mix(a[0] + .05, b[0] - .05, t), mix(a[1] - .35, b[1] - .05, t) + Math.sin(t * 3.1416) * .22 + Math.sin(t * 11) * .055, mix(a[2], b[2] + .1, t) + Math.sin(t * 7) * .10]); }
  const thick = t => mix(.205, .095, t); M.tube(bough, (t, q) => thick(t) * (1 + .06 * Math.sin(q * 4 + t * 22) + .10 * (noise(q * 2 + 3, t * 26) - .5)) + .10 * Math.exp(-t * 16) + .06 * Math.exp(-(1 - t) * 18), MAT.oak, 22);
  for (const [p, R, seed] of [[a, .215, 1], [b, .175, 2]]) for (let k = 0; k < 6; k++) { const q = k / 6 * 6.283 + seed * .5; limb(r, M, C, [p[0], p[1] - .12, p[2]], dirOf(q, k ? .50 + r() * .5 : 1.25), 2.0 + r() * .6, R * (.52 + r() * .22), 4, o); }
  for (const t of [.17, .30, .72, .84, .92]) limb(r, M, C, bough[Math.round(t * n)], norm([(r() - .5) * .6, 1, (r() - .5) * 1.6]), .9 + r() * .5, .038, 2, o);
  return { C: C.shuffle(4), M, bough, thick };
}

// Stones, a fallen trunk, broken branches: the things that make a wood a wood.
// Each stone is listed, so only the ones in the picture are drawn, and the far ones more simply.
export function floorThings(M) {
  const stones = [];
  const r = rng(91), spot = (dMin, dMax) => { for (;;) { const p = path[r() * path.length | 0], s = r() < .5 ? -1 : 1, o = mix(dMin, dMax, r()), x = p.x - p.tz * o * s, z = p.z + p.tx * o * s; if (way(x, z).d > dMin * .9 && Math.hypot(x, z) > 2.6 && Math.hypot(x - END.x, z - END.z) > 1.4) return [x, z]; } };
  for (let i = 0; i < 62; i++) { const [x, z] = spot(1.15, 9), s = .07 + Math.pow(r(), 3) * .55; const y = height(x, z) + s * .06, base = M.v.length / ML, from = M.parts[0].length; M.stone([x, y, z], [s * (1 + r() * .5), s * .72, s * (.9 + r() * .5)], i * 7.3); stones.push({ c: [x, y, z], r: s * 1.9, base, from, n: M.parts[0].length - from }); }
  for (const [x, z, a, L, R] of [[-4.6, 17.2, .5, 4.6, .19], [5.6, 6.4, 2.2, 3.4, .15], [-5.4, -4.6, 1.2, 3.8, .17], [4.9, -12.6, .3, 3.2, .14]]) { const line = []; for (let k = 0; k <= 14; k++) { const t = k / 14 - .5, X = x + Math.cos(a) * L * t, Z = z + Math.sin(a) * L * t; line.push([X, height(X, Z) + R * .55, Z + Math.sin(k * .8) * .02]); } M.tube(line, (t, q) => R * (1 - t * .3) * (1 + .10 * (noise(q * 2, t * 9) - .5)), MAT.oak, 16, { close: true }); for (let k = 0; k < 4; k++) { const p = line[2 + (r() * 10 | 0)], d = dirOf(r() * 6.28, .5 + r() * .6), l = .12 + r() * .35; M.tube([p, [p[0] + d[0] * (R + l), p[1] + d[1] * (R + l), p[2] + d[2] * (R + l)]], t => .026 * (1 - t * .5), MAT.spruce, 6, { close: true }); } }
  for (let i = 0; i < 150; i++) { const [x, z] = spot(.2, 7); let a = r() * 6.283, p = [x, height(x, z) + .012, z]; const line = [p], n = 3 + r() * 4 | 0, R = .003 + r() * r() * .010; for (let k = 0; k < n; k++) { a += (r() - .5) * .8; const X = p[0] + Math.cos(a) * .11, Z = p[2] + Math.sin(a) * .11; p = [X, height(X, Z) + .012 + r() * .02, Z]; line.push(p); } M.tube(line, t => R * (1 - t * .6), MAT.spruce, 5); }
  return stones;
}

// Ferns, low shrubs and the leaves that will lie on the ground. Kept in squares, so only what is near is drawn.
export async function undergrowth(q = 1) {
  const r = rng(31), cells = new Map(), into = (x, z) => { const k = Math.floor(x / CELL) * 1000 + Math.floor(z / CELL); if (!cells.has(k)) cells.set(k, new Cards()); return cells.get(k); };
  const near = max => { const p = path[r() * path.length | 0], o = (r() < .5 ? -1 : 1) * (.2 + Math.pow(r(), 1.5) * max); return [p.x - p.tz * o + (r() - .5), p.z + p.tx * o + (r() - .5)]; };
  for (let i = 0, k = 0; k < 330 * q && i < 9000; i++) { const [x, z] = near(9), w = way(x, z), c = Math.hypot(x, z), g = noise(x * .35 + 60, z * .35); if (w.d < 1.45 || c < 3.4 || g < .50) continue; k++; const y = height(x, z), n = 7 + r() * 5 | 0, S = .55 + r() * .45, C = into(x, z), t0 = r() * 6; for (let j = 0; j < n; j++) { const a = t0 + j / n * 6.283 + (r() - .5) * .4, up = 1.0 + r() * .7, L = S * (.75 + r() * .4); C.add([x + Math.cos(a) * .03, y - .01, z + Math.sin(a) * .03], [Math.cos(a), up, Math.sin(a)], L, [-Math.cos(a) * up, 1, -Math.sin(a) * up], L * .52, 12 + (r() * 2 | 0), { rnd: r(), ao: .8, flex: .55, droop: .42 + r() * .22 }); } }
  for (let i = 0, k = 0; k < 420 * q && i < 9000; i++) { const [x, z] = near(8), w = way(x, z), g = noise(x * .5 + 20, z * .5 + 9); if (w.d < 1.2 || Math.hypot(x, z) < 3 || g < .52) continue; k++; const y = height(x, z), C = into(x, z), n = 5 + r() * 5 | 0; for (let j = 0; j < n; j++) { const a = r() * 6.283, l = .16 + r() * .20; C.add([x + Math.cos(a) * .10 * r(), y - .02, z + Math.sin(a) * .10 * r()], [Math.cos(a) * .7, 1, Math.sin(a) * .7], l, [Math.cos(a + 1.4), .6, Math.sin(a + 1.4)], l * .85, 8 + (r() * 2 | 0), { rnd: r(), ao: .75, flex: .3, droop: .1 }); } }
  for (let i = 0; i < 5200 * q; i++) { if (!(i % 400)) await breathe(); const [x, z] = near(6.5), n = normal(x, z), a = r() * 6.283, l = r() < .45 ? .085 + r() * .04 : .05 + r() * .02; into(x, z).add([x, height(x, z) + .008 + r() * .015, z], [Math.cos(a), (r() - .4) * .3, Math.sin(a)], l, [n[0] + (r() - .5) * .5, n[1], n[2] + (r() - .5) * .5], l * .8, l > .08 ? 15 : 14, { rnd: r(), ao: 1, flex: 0, droop: -.12 }); }
  return cells;
}
// Single blades of grass: where, which way, how tall, how wide, how far over.
export async function grass(q = 1) {
  const r = rng(47), cells = new Map();
  for (let i = 0; i < 560000 * q; i++) {
    if (!(i % 2000)) await breathe();
    const p = path[r() * path.length | 0], o = (r() < .5 ? -1 : 1) * (.35 + Math.pow(r(), 1.6) * 8.5), x = p.x - p.tz * o + (r() - .5), z = p.z + p.tx * o + (r() - .5), w = way(x, z).d, c = Math.hypot(x, z), g = noise(x * .55 + 5, z * .55) * .6 + noise(x * 2.1, z * 2.1 + 7) * .4;
    if (w < .42 + g * .62 + noise(x * 3.1 + 9, z * 3.1) * .42 + r() * .22 || c < 1.35 + g * .8 || r() > smooth(.24, .56, g) * mix(1, .35, smooth(4, 9, w)) + .04) continue;
    const k = Math.floor(x / CELL) * 1000 + Math.floor(z / CELL); if (!cells.has(k)) cells.set(k, []); const tall = (.09 + .16 * r() + .22 * smooth(.42, .75, g) * (.4 + .6 * r())) * mix(.55, 1.15, smooth(.7, 2.4, w)); cells.get(k).push(x, height(x, z) - .01, z, r() * 6.283, tall, .0028 + r() * .0030, .15 + r() * r() * .95, r());
  }
  return cells;
}
// Leaves that will let go when winter reaches their tree, and where each of them comes down.
export function letGo(trees, crown, count) {
  const r = rng(17), out = [], from = trees.filter(t => t.kind === 'birch' && Math.hypot(t.x, t.z - 4) < 24); for (let i = 0; i < count; i++) { let p, oak = 0; if (r() < .62 || !from.length) { p = crown[r() * crown.length | 0].slice(0, 3); oak = 1; } else { const t = from[r() * from.length | 0], a = r() * 6.283, q = Math.sqrt(r()) * 2.2; p = [t.x + Math.cos(a) * q, t.y + t.H * (.45 + r() * .5), t.z + Math.sin(a) * q]; } const run = 1.5 + r() * 5, x = p[0] + .83 * run + (r() - .5) * 2, z = p[2] + .56 * run + (r() - .5) * 2; out.push(p[0], p[1], p[2], r(), x, height(x, z), z, oak); } return new Float32Array(out);
}
