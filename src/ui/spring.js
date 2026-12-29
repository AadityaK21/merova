export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/* A damped spring. Every button, drum, letter and gear on the site moves on one of these. */
export class Spring {
  constructor(v = 0, k = 180, c = 14) { this.v = v; this.to = v; this.s = 0; this.k = k; this.c = c; }
  kick(s) { this.s += s; return this; }
  step(dt) { const n = dt > 0.012 ? 2 : 1, h = dt / n; for (let i = 0; i < n; i++) { this.s += (-this.k * (this.v - this.to) - this.c * this.s) * h; this.v += this.s * h; } return this.v; }
  get still() { return Math.abs(this.s) < 1e-3 && Math.abs(this.v - this.to) < 1e-3; }
}
