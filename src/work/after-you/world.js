// The place: where the ground rises, where the path runs, where every tree and footprint is.
import { clamp, mix, smooth, noise, fbm, rng } from './gl.js';
import { passes, sight, now } from './walk.js';

// ---------- the path ----------
const WAY = [[5.6, 46], [4.0, 38], [2.4, 31], [.2, 24.5], [-1.5, 18.6], [-.7, 12.8], [1.2, 7.6], [1.15, 3.3], [1.75, .2], [1.9, -3.2], [.6, -7], [-1.1, -10.8], [-.6, -15], [1.9, -18.7], [3.4, -22.2], [3.7, -25]];
export const path = (() => {
  const out = [], n = WAY.length;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, P = [Math.max(0, i - 1), i, i + 1, Math.min(n - 1, i + 2)].map(j => WAY[j]);
    out.push([0, 1].map(a => .5 * (2 * P[1][a] + (P[2][a] - P[0][a]) * t + (2 * P[0][a] - 5 * P[1][a] + 4 * P[2][a] - P[3][a]) * t * t + (3 * P[1][a] - P[0][a] - 3 * P[2][a] + P[3][a]) * t * t * t)));
  }
  let s = 0; return out.map((p, i) => { const q = out[Math.min(out.length - 1, i + 1)], b = out[Math.max(0, i - 1)], l = Math.hypot(q[0] - b[0], q[1] - b[1]); if (i) s += Math.hypot(p[0] - b[0], p[1] - b[1]) / 1; return { x: p[0], z: p[1], tx: (q[0] - b[0]) / l, tz: (q[1] - b[1]) / l, s }; });
})();
export const at = s => { let i = path.findIndex(p => p.s >= s); if (i < 0) i = path.length - 1; const b = path[i], a = path[Math.max(0, i - 1)], t = b.s > a.s ? clamp((s - a.s) / (b.s - a.s)) : 0; return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), tx: mix(a.tx, b.tx, t), tz: mix(a.tz, b.tz, t) }; };
const G = 1, X0 = -80, GN = 161, field = new Float32Array(GN * GN), near = new Int16Array(GN * GN);
for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { let b = 1e9, k = 0; const x = X0 + i * G, z = X0 + j * G; for (let q = 0; q < path.length; q += 3) { const d = (path[q].x - x) ** 2 + (path[q].z - z) ** 2; if (d < b) { b = d; k = q; } } field[j * GN + i] = Math.sqrt(b); near[j * GN + i] = k; }
// distance to the path, and the way it runs there
export function way(x, z) {
  const i = clamp((x - X0) / G, 0, GN - 1) | 0, j = clamp((z - X0) / G, 0, GN - 1) | 0; let k = near[j * GN + i], b = 1e9;
  if (field[j * GN + i] < 9) { const m = k; for (let q = Math.max(0, m - 24); q < Math.min(path.length, m + 24); q++) { const d = (path[q].x - x) ** 2 + (path[q].z - z) ** 2; if (d < b) { b = d; k = q; } } return { d: Math.sqrt(b), k }; }
  return { d: field[j * GN + i], k };
}
export const STOP = [1.88, 2.30];            // where one trail ends
export const END = path[path.length - 22];   // where the other one does

// ---------- the ground ----------
export function height(x, z) {
  const d = way(x, z).d, c = Math.hypot(x, z), open = smooth(1.2, 4.6, d) * smooth(3, 8, c);
  let h = (fbm(x * .055 + 3, z * .055 + 8) - .5) * 1.3 * smooth(4, 14, c);
  h += (fbm(x * .33 + 20, z * .33) - .42) * .62 * open + (noise(x * .95, z * .95) - .5) * .13 * smooth(.9, 2, d);
  h -= .10 * (1 - smooth(.55, 1.7, d));
  return h + smooth(10, 46, Math.min(d, c)) * (4.2 + 5 * fbm(x * .03, z * .03 + 5));
}
export function normal(x, z, e = .22) { const l = height(x - e, z), r = height(x + e, z), a = height(x, z - e), b = height(x, z + e), v = [(l - r) / (2 * e), 1, (a - b) / (2 * e)], m = Math.hypot(...v); return v.map(q => q / m); }

// ---------- the light: low enough to lay the trees across the snow ----------
export const SUN = (() => { const v = [-.66, .90, -.78], l = Math.hypot(...v); return v.map(a => a / l); })();

// ---------- where the trees stand ----------
export const OAK = [-3.7, 2.0], OAK2 = [4.55, -2.5];
export function plant(kinds, density = 1) {
  const r = rng(77), out = [], cell = new Map(), key = (i, j) => i * 1000 + j;
  const far = (x, z, m) => { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const t of cell.get(key(i + a, j + b)) || []) if (Math.hypot(t.x - x, t.z - z) < Math.min(m, 3.9)) return false; return true; };
  const add = (x, z, kind, s, turn = r() * 6.283) => { const t = { x, z, y: height(x, z) - .12, kind, s, turn, lx: (r() - .5) * .10, lz: (r() - .5) * .10, rnd: r(), d: way(x, z).d }; out.push(t); const k = key(Math.floor(x / 4), Math.floor(z / 4)); cell.set(k, [...(cell.get(k) || []), t]); return t; };
  // a few set by hand, because the camera walks right past them
  for (const [x, z, k, s] of [[-6.9, 26.4, 'tall', 1.02], [9.9, 25.0, 'spruce', 1.04], [-6.6, 20.4, 'spruce', 1.0], [4.6, 19.2, 'tall', .96], [4.0, 13.6, 'birch', 1], [-5.8, 13.0, 'tall', 1.0], [-4.4, 9.2, 'birch', .94], [6.6, 9.4, 'spruce', .95], [-8.2, 6.6, 'spruce', 1.05], [-8.6, -2.6, 'spruce', 1.1], [-9.3, -6.2, 'tall', 1.0], [-6.2, -14.4, 'spruce', .95], [8.2, -11.6, 'birch', 1.02], [2.2, 27.6 + 9, 'young', 1]]) if (k !== 'young') add(x, z, k, s);
  for (let i = 0; i < 15000 * density && out.length < 1050 * density; i++) {
    const a = r() * 6.283, q = 62 * Math.sqrt(r()), x = Math.cos(a) * q, z = Math.sin(a) * q * 1.08 + 3, w = way(x, z), c = Math.hypot(x, z), e = Math.hypot(x - END.x, z - END.z);
    const wood = noise(x * .09 + 40, z * .09); let kind = r() < .50 ? 'spruce' : r() < .62 ? 'tall' : 'birch';
    if (wood > .66 && r() < .5) kind = 'birch'; if (kind === 'birch' && w.d > 22) kind = 'spruce'; if (w.d < 6 && r() < .24) kind = 'young'; if (r() < .02) kind = 'snag';
    const room = kind === 'young' ? 2.5 : kind === 'birch' || kind === 'snag' ? 3.3 : kind === 'tall' ? 4.1 : 5.0;
    const s = .78 + r() * .5, reach = kind === 'young' ? 1.9 : kind === 'birch' || kind === 'snag' ? 2.7 : 3.1;
    if (passes.some(q => q[1] < 13 && Math.hypot(q[0] - x, q[2] - z) < reach + (z > 27 ? .6 : z < 0 ? 1.5 : 0))) continue;
    if (z < 0 && sight.some(q => { const vx = .6 - q[0], vz = -.5 - q[2], t = clamp(((x - q[0]) * vx + (z - q[2]) * vz) / (vx * vx + vz * vz)); return Math.hypot(q[0] + vx * t - x, q[2] + vz * t - z) < (kind === 'young' ? 1.7 : 2.6); })) continue;
    if (w.d < room || c < 7.6 + (kind === 'young' ? -.9 : 0) || e < 4.4 || (z > 21.6 && Math.abs(x - 1.9) < 8.3 - Math.max(0, z - 25) * .62 && z < 38)) continue;
    { const along = -x * .646 - z * .763, off = Math.abs(x * .763 - z * .646); if (along > 0 && along < 15 && off < (kind === 'young' ? 1.3 : along < 5 ? 2.2 : 2.9)) continue; } // a gap, so the afternoon finds the swing
    if (!far(x, z, kind === 'young' ? 1.5 : w.d < 14 ? 2.35 : 3.0)) continue;
    add(x, z, kind, s);
  }
  return out.filter(t => !now.some(q => q[1] < 13 && Math.hypot(q[0] - t.x, q[2] - t.z) < (t.kind === 'young' ? 1.3 : t.kind === 'birch' || t.kind === 'snag' ? 1.7 : 2.5))); // nothing stands where the camera goes now
}

// ---------- how deep the snow lies, the same sum the picture uses, so a hand lands exactly where it seems to ----------
const fr = x => x - Math.floor(x), h2 = (x, y) => { let a = fr(x * .1031), b = fr(y * .1031), c = fr(x * .1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
export const drift = (x, z) => vn(x * .42 + 3, z * .42 + 3) * .62 + vn(x * 1.35 + 1, z * 1.35 + 1) * .28 + vn(x * 4.1, z * 4.1) * .10;
export const lift = (x, z, w) => { const s = smooth(.40, 1, w); return s <= 0 ? 0 : s * (.085 + .20 * drift(x, z)) * mix(.62, 1, smooth(.4, 1.7, way(x, z).d)); };
export const season = (x, y, z, front, thaw, at) => { const d = Math.hypot(x - STOP[0], z - STOP[1]) - y * .5 + (vn(x * .17 + 3, z * .17 + 3) - .5) * 7, w = clamp((front - d) / 11), t = clamp((thaw - Math.hypot(x - at[0], z - at[1]) - Math.max(y - 1, 0) * .3 + (vn(x * .9, z * .9) - .5) * 1.4) / 2.2); return w * (1 - t); };

// ---------- footprints: two people in step as far as the swing, one of them after it ----------
// kind 0 a boot, 1 a hand, 2 a fox, 3 a bird. fill: how far the snow has begun to close it. drag: a foot not quite lifted.
export function steps() {
  const r = rng(5), out = [], put = (x, z, a, who, side, s, deep = 1, more = {}) => { const n = normal(x, z, .3), k = more.kind || 0; out.push({ x, z, s, y: height(x, z), n, a: a + (k ? 0 : side ? -.13 : .13) + (r() - .5) * .10, who, side, deep: deep * (.85 + r() * .3), rnd: r(), kind: 0, fill: 0, drag: 0, size: who ? 1.02 : 1.16, walk: false, ...more }); };
  const last = path[path.length - 22], total = last.s, near = (x, z) => path.reduce((b, p) => Math.hypot(p.x - x, p.z - z) < Math.hypot(b.x - x, b.z - z) ? p : b), turn = near(...STOP).s;
  const trail = (who, off, from, to, len, phase, tired) => { let k = 0; for (let s = from + phase; s < to; k++) { const p = at(s), nx = -p.tz, nz = p.tx, side = k & 1, t = tired ? smooth(turn + .5, turn + 2, s) : 0, o = off + (side ? .10 : -.10) * (1 + t * .15) + (r() - .5) * mix(.03, .09, t) + Math.sin(s * .5 + who * 2) * .03; put(p.x + nx * o, p.z + nz * o, Math.atan2(p.tx, p.tz) + (r() - .5) * .16 * t, who, side, s, 1 + t * .12, { walk: true, drag: t * (.35 + r() * .65), fill: t * r() * .12 }); s += mix(len, len * .84, t) * (.96 + r() * .08); } };
  // nx,nz points to the walker's right. One keeps to the left the whole way. As far as the swing their steps fall together; afterwards the steps are shorter, and drag.
  trail(0, -.54, 6, total - .2, .64, 0, true); trail(1, .54, 6, turn - .35, .64, .05);
  // once, in the summer, they stopped and turned to each other
  { const p = path.reduce((b, q) => Math.abs(q.z - 14.7) < Math.abs(b.z - 14.7) ? q : b), nx = -p.tz, nz = p.tx; for (const [who, o, f] of [[0, -.185, 1], [1, .185, -1]]) for (const side of [0, 1]) { const k = (side ? 1 : -1) * f * .105; put(p.x + nx * o + p.tx * k, p.z + nz * o + p.tz * k, Math.atan2(nx * f, nz * f), who, side, p.s + .2 + side * .1, 1.1); } }
  const f = Math.atan2(-STOP[0], -STOP[1] * .8); // the last two, side by side, facing the swing
  put(STOP[0] + .08, STOP[1] - .14, f, 1, 1, turn, 1.2, { walk: true }); put(STOP[0] - .08, STOP[1] + .10, f, 1, 0, turn + .26, 1.2, { walk: true });
  { const x = .74, z = 2.62, a = Math.atan2(STOP[0] - x, STOP[1] - z); for (const side of [0, 1]) put(x + Math.cos(a) * (side ? -.1 : .1), z - Math.sin(a) * (side ? -.1 : .1), a, 0, side, turn + .25, 1.3); } // here the other one waited
  for (const z0 of [-6.4, -13.2]) { const p = path.reduce((b, q) => Math.abs(q.z - z0) < Math.abs(b.z - z0) ? q : b), nx = -p.tz, nz = p.tx, a = Math.atan2(-p.tx, -p.tz) + .25; for (const side of [0, 1]) put(p.x - nx * (.96 + (side ? .1 : -.1)), p.z - nz * (.96 + (side ? .1 : -.1)), a, 0, side, p.s + .15 + side * .1, 1.15); } // and twice, further on, looked round
  const back = Math.atan2(-last.tx, -last.tz) + .12; // the very last two have turned round as well
  { const ends = [[last.x - .52, last.z - .30], [last.x - .27, last.z - .38]], one = 1 - out.filter(o => o.who === 0 && o.walk).sort((a, b) => a.s - b.s).at(-1).side; for (const [side, s] of [[one, total], [1 - one, total + .3]]) put(...ends[side], back, 0, side, s, 1.2, { walk: true }); }
  // a fox has crossed the path since, and birds have been under the swing
  { const A = [[-9.5, -1.6], [-4.2, -4.4], [.2, -5.2], [4.4, -6.9], [9.6, -7.4]]; let k = 0; for (let i = 0; i < 4; i++) { const [x0, z0] = A[i], [x1, z1] = A[i + 1], l = Math.hypot(x1 - x0, z1 - z0); for (let d = 0; d < l; d += .33, k++) { const t = d / l, a = Math.atan2(x1 - x0, z1 - z0) + Math.sin(k * .21) * .18, o = (k & 1 ? .045 : -.045) + Math.sin(k * .13) * .16; put(mix(x0, x1, t) + Math.cos(a) * o, mix(z0, z1, t) - Math.sin(a) * o, a, 2, k & 1, 0, .9, { kind: 2, size: 1.05, fill: r() * .25 }); } } }
  for (const [x, z, a0, n] of [[.95, -.85, 2.3, 13], [-.9, .9, .8, 9], [1.5, 1.05, 4.4, 8]]) { let a = a0, X = x, Z = z; for (let k = 0; k < n; k++) { a += (r() - .5) * .8; X += Math.sin(a) * .17; Z += Math.cos(a) * .17; for (const s of [-1, 1]) put(X + Math.cos(a) * s * .028, Z - Math.sin(a) * s * .028, a + s * .1, 3, 0, 0, .9, { kind: 3, size: 1.0, fill: r() * .2 }); } }
  // and the steps you never took: beside mine, from the swing to the end. They only show while somebody remembers
  { const q = rng(31); let k = 0; for (let s = turn + 1.7; s < total - .1; k++) { const p = at(s), nx = -p.tz, nz = p.tx, side = k & 1, o = .54 + (side ? .10 : -.10) + (q() - .5) * .03; put(p.x + nx * o, p.z + nz * o, Math.atan2(p.tx, p.tz), 1, side, s, 1, { walk: true, lost: true }); s += .64 * (.96 + q() * .08); } }
  return out;
}
// how far along the path a place is
export const along = z => { let b = path[0]; for (const p of path) if (Math.abs(p.z - z) < Math.abs(b.z - z)) b = p; return b.s; };
