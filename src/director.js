// Scroll position <-> moment in the ball's journey. Works in both directions, so scrolling up is rewinding.
import { roomY, H, sampleRun } from './world/path.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const STRIKE = .3;      // share of the ground floor's scroll spent on the strike; the sign gets the rest
export class Director {
  constructor(run, els) {
    this.run = run; this.els = els; const m = run.marks;
    this.span = els.map((_, i) => i < 7 ? [m['land' + i], i < 6 ? m['leave' + i] : m.strikeEnd] : [m.end, m.end]);
    // during a drop, pick the moment that keeps the ball steady on screen while the building rushes past
    const p = {}, y = t => sampleRun(run, t, p).y;
    this.drop = Array.from({ length: 6 }, (_, i) => { const t0 = this.span[i][1], t1 = this.span[i + 1][0], a = y(t0) - roomY(i), b = y(t1) - roomY(i + 1), N = 80; return Array.from({ length: N + 1 }, (_, k) => { const u = k / N, e = u * u * (3 - 2 * u), target = roomY(i) - H * u + a + (b - a) * e; let lo = t0, hi = t1; for (let q = 0; q < 26; q++) { const mid = (lo + hi) / 2; if (y(mid) > target) lo = mid; else hi = mid; } return k === 0 ? t0 : k === N ? t1 : lo; }); });
  }
  measure() { this.vh = this.els[0].firstElementChild.offsetHeight; this.S = this.els.map(e => ({ top: e.offsetTop, hold: Math.max(1, e.offsetHeight - this.vh) })); this.max = document.documentElement.scrollHeight - innerHeight; }
  at(s) {
    let i = 0; while (i < this.S.length - 1 && s >= this.S[i + 1].top) i++;
    const { top, hold } = this.S[i], local = Math.max(0, s - top), [t0, t1] = this.span[i];
    if (i === 7) return { i, p: 1, floor: 7 + local / this.vh, t: t1, drop: 0 };
    if (local <= hold) { const p = clamp(local / hold); return { i, p, floor: i, t: t0 + (t1 - t0) * (i === 6 ? clamp(p / STRIKE) : p), drop: 0 }; }
    const u = clamp((local - hold) / this.vh); return { i, p: 1, floor: i + u, t: i < 6 ? this.lut(i, u) : t1, drop: u };
  }
  lut(i, u) { const T = this.drop[i], f = u * (T.length - 1), a = Math.min(T.length - 2, Math.floor(f)); return T[a] + (T[a + 1] - T[a]) * (f - a); }
  scrollFor(t) {
    for (let i = 0; i < 7; i++) {
      const [t0, t1] = this.span[i], { top, hold } = this.S[i];
      if (t <= t1) return top + hold * clamp((t - t0) / (t1 - t0)) * (i === 6 ? STRIKE : 1);
      if (i < 6 && t < this.span[i + 1][0]) { const T = this.drop[i]; let k = 0; while (k < T.length - 2 && T[k + 1] < t) k++; return top + hold + this.vh * clamp((k + (t - T[k]) / Math.max(1e-5, T[k + 1] - T[k])) / (T.length - 1)); }
    }
    return this.S[6].top + this.S[6].hold * STRIKE;
  }
  floorScroll(i, p = 0) { return this.S[i].top + (i === 7 ? 0 : this.S[i].hold * p); }
}
