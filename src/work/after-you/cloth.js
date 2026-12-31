// The scarf that was left on the swing: two ends hanging from a loop round the rope, each a chain of small weights with the wind in it.
import { clamp, mix, smooth, norm, cross, dot } from './gl.js';
const NA = 13, NB = 13, NL = 12, LA = .058, LB = .043, SIDES = 12;
export const RINGS = (NA + NL + NB - 1) * 2 - 1;
export function createScarf(swing) {
  const tails = [NA, NB].map((n, k) => Array.from({ length: n }, () => ({ p: [0, 0, 0], q: [0, 0, 0], l: k ? LB : LA }))), out = new Float32Array(RINGS * (SIDES + 1) * 8), idx = []; let fresh = true, flick = 0;
  for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const HX = -.306, HY = .86, long = (NA - 1) * LA + (NB - 1) * LB + .30; let line = [];
  let hung = '';
  return {
    idx: new Uint16Array(idx), long, get line() { return line; },
    kick(d) { flick = 1; for (const t of tails) t.forEach((o, i) => { const k = i / t.length * .035; o.q[0] -= d[0] * k; o.q[1] -= k * .8; o.q[2] -= d[2] * k; }); },
    step(m, len, dt, { gust, t, still }) {
      const to = (x, y, z) => [0, 1, 2].map(a => m[a] * x + m[4 + a] * y + m[8 + a] * z + m[12 + a]), X = [m[0], m[1], m[2]], F = [m[8], m[9], m[10]], y = -len + HY; flick *= 1 - dt;
      const pins = [to(HX - .012, y - .035, .050), to(HX + .030, y - .045, .046)], key = still ? pins[0].map(v => v.toFixed(3)).join() : ''; if (key !== hung) { hung = key; if (still) fresh = true; } /* in a still picture it hangs at rest, wherever the swing is */ const n = still ? (fresh ? 90 : 0) : Math.max(1, Math.round(dt * 150)), h = 1 / 150;
      tails.forEach((T, k) => { if (fresh) T.forEach((o, i) => { o.p = [pins[k][0], pins[k][1] - i * o.l, pins[k][2]]; o.q = [...o.p]; }); });
      for (let s = 0; s < n; s++) for (const [k, T] of tails.entries()) {
        T.forEach((o, i) => { if (!i) { o.p = [...pins[k]]; o.q = [...o.p]; return; } const w = still ? 0 : gust * (.55 + .45 * Math.sin(t * 2.3 + i * .35 + k)) , v = o.p.map((a, j) => (a - o.q[j]) * .985), a = [.83 * w * 3.4 + Math.sin(t * 5.1 + i * .8 + k * 2) * w * 1.6, -8.2 + w * Math.sin(t * 3.7 + i * .5) * 2.0, .56 * w * 3.4 + Math.cos(t * 4.3 + i * .7) * w * 1.6]; o.q = o.p; o.p = o.p.map((b, j) => b + v[j] + a[j] * h * h); });
        for (let it = 0; it < 7; it++) for (let i = 1; i < T.length; i++) { const a = T[i - 1], b = T[i], d = [0, 1, 2].map(j => b.p[j] - a.p[j]), l = Math.hypot(...d) || 1, e = (l - b.l) / l, wa = i === 1 ? 0 : .5; for (let j = 0; j < 3; j++) { a.p[j] += d[j] * e * wa; b.p[j] -= d[j] * e * (1 - wa); } }
      }
      fresh = false;
      // one long line: up the first end, round the rope, down the second
      const pts = [...tails[0].map(o => o.p)].reverse(); for (let i = 1; i < NL; i++) { const a = i / NL * 6.283 * 1.72 + 1.35, r = .026 + .010 * Math.sin(i * 1.9); pts.push(to(HX + Math.cos(a) * r, y - .010 + Math.sin(i * 1.7) * .020 - i / NL * .018, Math.sin(a) * r + .004)); } pts.push(...tails[1].map(o => o.p)); line = pts;
      let w = X, along = 0, was = null; const N = pts.length, cat = u => { const i = Math.min(N - 2, u | 0), f = u - i, P = [Math.max(0, i - 1), i, i + 1, Math.min(N - 1, i + 2)].map(k => pts[k]); return [0, 1, 2].map(a => .5 * (2 * P[1][a] + (P[2][a] - P[0][a]) * f + (2 * P[0][a] - 5 * P[1][a] + 4 * P[2][a] - P[3][a]) * f * f + (3 * P[1][a] - P[0][a] - 3 * P[2][a] + P[3][a]) * f * f * f)); };
      for (let i = 0; i < RINGS; i++) {
        const u = i / (RINGS - 1) * (N - 1), c = cat(u), T = norm([0, 1, 2].map((a, j) => cat(Math.min(N - 1, u + .3))[j] - cat(Math.max(0, u - .3))[j])); if (was) along += Math.hypot(c[0] - was[0], c[1] - was[1], c[2] - was[2]); was = c;
        const loop = smooth(NA - 3.5, NA + .5, u) * (1 - smooth(NA + NL - 1.5, NA + NL + 2.5, u)), end = Math.min(u, N - 1 - u); w = norm([0, 1, 2].map(j => w[j] - T[j] * dot(w, T))); // carry the face of the cloth along the line without twisting it
        const tw = (1 - loop) * (.55 * Math.sin(u * .33 + (still ? 0 : t * .7)) * (.4 + .6 * Math.min(1, gust)) + (u < NA ? .25 : -.35)), B = cross(T, w), side = [0, 1, 2].map(j => w[j] * Math.cos(tw) + B[j] * Math.sin(tw)), up = cross(T, side), wide = mix(.074 - .010 * smooth(3, 0, end), .034, loop), thick = mix(.0085, .017, loop), curl = .012 * (1 - loop) * Math.sin(u * .9);
        for (let j = 0; j <= SIDES; j++) { const a = j / SIDES * 6.28318, ca = Math.cos(a), sa = Math.sin(a), bend = curl * (ca * ca - .5), nn = norm([0, 1, 2].map(q => side[q] * ca * thick + up[q] * sa * wide)), o = (i * (SIDES + 1) + j) * 8; for (let q = 0; q < 3; q++) { out[o + q] = c[q] + side[q] * ca * wide + up[q] * (sa * thick + bend); out[o + 3 + q] = nn[q]; } out[o + 6] = j / SIDES; out[o + 7] = along; }
      }
      this.total = along; return out;
    },
  };
}
