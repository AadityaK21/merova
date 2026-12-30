// The ball's whole journey as one continuous, physically computed timeline.
// Rolling: solid sphere on a curve (a = 5/7 g sin θ, minus rolling loss). Flying: plain ballistics.
// Pure maths, no three.js, so the bake script and the browser share the exact same run.

export const H = 10;            // one floor = one window height
export const R = 0.55;          // ball radius
export const FLOOR = -4;        // floor surface, relative to the room centre
export const SLAB = 0.6;
export const G = 12;
export const DT = 1 / 120;
export const roomY = i => -H * i;
const REST = FLOOR + R;

// where the ball drops through each floor (side: -1 left, 1 right)
export const EXIT = [-1, 1, -1, 1, -1, 1];
export const NOTCH = { inner: 5.0, outer: 6.6 };  // |x| range of the hole
const WALL = NOTCH.outer - R;                     // ball centre when touching the stop

export const DRUMS = [
  { x: -5.75, top: -1.75, r: 1.15, apex: 1.5 },
  { x: -2.35, top: -2.25, r: 1.0, apex: 0.45 },
  { x: 0.7, top: -2.7, r: 0.88, apex: -0.75 },
  { x: 3.1, top: -3.1, r: 0.76, apex: -1.7 },
];
export const PIPE = [null, null, 2.5, null, 3.1, 2.7, 2.9];   // quarter-pipe radius (ball centre) per room
export const MACHINE = { x0: -7.3, x1: -0.9, top: -1.05, hopperX: -5.55, hopperY: 0.15, portY: -2.35 };
export const LOOP = { x: 0, r: 1.62, dz: 0.62 };
export const PADS = [-1.7, 1.25, 4.2];           // floor 1, pressure pads in front of the phones
export const hump = x => { let h = 0; for (const p of [-0.22, 2.72]) h += 0.42 * Math.exp(-(((x - p) / 0.62) ** 2)); return h; };

class Run {
  constructor() { this.s = []; this.events = []; this.t = 0; this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.rot = 0; this.marks = {}; this.down = []; }
  put() { this.s.push(this.x, this.y, this.z, this.rot); this.t += DT; }
  mark(k) { this.marks[k] = this.t; return this; }
  hit(kind, power, extra = {}) { this.events.push({ t: this.t, x: this.x, y: this.y, power, kind, ...extra }); return this; }
  at(x, y) { this.x = x; this.y = y; return this; }
  wait(sec) { for (let i = 0; i < sec / DT; i++) this.put(); return this; }
  // follow a polyline of ball-centre points
  roll(pts, { v = 0, mu = 0.02, min = 0.6, z = null, max = 99 } = {}) {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = L[L.length - 1], began = this.t; let s = 0, k = 1, sp = Math.max(v, 0);
    while (s < total) {
      while (k < L.length - 1 && L[k] < s) k++;
      const a = pts[k - 1], b = pts[k], f = (s - L[k - 1]) / (L[k] - L[k - 1] || 1);
      const dx = (b[0] - a[0]) / (L[k] - L[k - 1] || 1), dy = (b[1] - a[1]) / (L[k] - L[k - 1] || 1);
      this.x = a[0] + (b[0] - a[0]) * f; this.y = a[1] + (b[1] - a[1]) * f;
      if (z) this.z = z(s / total);
      this.put();
      sp += (-(5 / 7) * G * dy - mu * G * Math.sign(sp) - 0.02 * sp) * DT; sp = Math.min(Math.max(sp, min), max);
      s += sp * DT; this.rot -= (sp * DT / R) * (dx >= 0 ? 1 : -1) * (Math.abs(dx) < 0.02 ? 0.6 : 1);
      this.vx = dx * sp; this.vy = dy * sp;
    }
    const e = pts[pts.length - 1]; this.x = e[0]; this.y = e[1]; this.v = sp; this.down.push([began, this.t]); return this;
  }
  // ballistic until y reaches yEnd going down; optional wall on x
  fall(yEnd, { wall = null, e = 0.12, spin = null, kind = 'wall', xEnd = null } = {}) {
    let w = spin ?? -this.vx / R; const i0 = this.s.length / 4;
    for (let g = 0; g < 4000; g++) {
      this.put(); this.vy -= G * DT; this.x += this.vx * DT; this.y += this.vy * DT; this.rot += w * DT;
      if (wall !== null && (wall < 0 ? this.x < wall : this.x > wall)) { this.x = wall; if (Math.abs(this.vx) > 0.8) this.hit(kind, Math.min(1, Math.abs(this.vx) / 9)); this.vx *= -e; if (Math.abs(this.vx) < 0.4) this.vx = 0; w *= -0.4; wall = null; }
      if (this.y <= yEnd && this.vy < 0) { this.y = yEnd; break; }
    }
    if (xEnd !== null) {   // steer the drop so it meets the next surface exactly
      const n = this.s.length / 4 - i0, d = xEnd - this.x;
      for (let k = 0; k < n; k++) { const u = k / n; this.s[(i0 + k) * 4] += d * u * u * (3 - 2 * u); }
      this.x = xEnd;
    }
    return this;
  }
  // leave with exactly the velocity that lands on (x1,y1) after peaking at `apex`
  leap(x1, y1, apex) {
    const up = Math.sqrt(2 * G * (apex - this.y)), T = up / G + Math.sqrt((2 * (apex - y1)) / G);
    this.vy = up; this.vx = (x1 - this.x) / T; this.fall(y1); this.x = x1; return this;
  }
}

const arc = (cx, cy, r, a0, a1, n = 48) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
export const pipePts = (i, side) => {   // enters falling at |x|=WALL, leaves flat toward the other side
  const r = PIPE[i], cx = side * (WALL - r), cy = roomY(i) + REST + r;
  return side > 0 ? arc(cx, cy, r, 0, -Math.PI / 2) : arc(cx, cy, r, Math.PI, 1.5 * Math.PI);
};
// the roof ramp: an s-curve like the big sundial at Jantar Mantar
export const RAMP = { x0: 6.15, y0: 1.55, x1: 0.4 };
export const rampY = x => { const u = Math.min(1, Math.max(0, (x - RAMP.x1) / (RAMP.x0 - RAMP.x1))); return REST + (RAMP.y0 - REST) * Math.pow(u, 1.75); };

export function buildRun() {
  const b = new Run();
  const flat = (i, x0, x1, n = 24) => Array.from({ length: n + 1 }, (_, k) => [x0 + (x1 - x0) * k / n, roomY(i) + REST]);
  const leave = (i) => { const s = EXIT[i]; b.mark('leave' + i); b.vy = 0; return s * WALL; };

  // Roof
  b.at(RAMP.x0, RAMP.y0).mark('land0');
  b.wait(0.25);
  const ramp = Array.from({ length: 80 }, (_, k) => { const x = RAMP.x0 + (RAMP.x1 - RAMP.x0) * k / 79; return [x, rampY(x)]; });
  b.roll([...ramp, ...flat(0, RAMP.x1 - 0.05, -NOTCH.inner)], { v: 0.7, mu: 0.05, max: 6.2 });
  let wall = leave(0);

  // 5 Listen: drum to drum
  const y1 = roomY(1);
  b.fall(y1 + DRUMS[0].top + R, { wall, xEnd: DRUMS[0].x }); b.mark('land1').hit('drum', 1, { i: 0 });
  for (let k = 1; k < DRUMS.length; k++) { b.leap(DRUMS[k].x, y1 + DRUMS[k].top + R, y1 + DRUMS[k - 1].apex).hit('drum', 1 - k * 0.16, { i: k }); }
  b.leap(4.7, y1 + REST, y1 + DRUMS[3].apex).hit('floor', 0.4);
  b.roll(flat(1, 4.7, NOTCH.inner), { v: 2.6 }); wall = leave(1);

  // 4 Measure: quarter pipe, then race the dominoes
  let p = pipePts(2, 1);
  b.vx = 1.6; b.fall(p[0][1], { wall, xEnd: p[0][0] }); b.mark('land2').hit('pipe', 0.8);
  b.roll(p, { v: 5.2, mu: 0.03, max: 6 }); b.roll(flat(2, b.x, -NOTCH.inner), { v: 4.4, mu: 0.034, min: 2.25 }); wall = leave(2);

  // 3 Make: into the hopper, a lot of noise, out as chrome
  const y3 = roomY(3);
  b.fall(y3 + MACHINE.hopperY, { wall, xEnd: MACHINE.hopperX }); b.mark('land3').hit('machine', 1);
  b.vx = 0; b.fall(y3 + MACHINE.top - 0.9); b.mark('hide');
  const n = Math.round(2.3 / DT), hx = b.x, hy = b.y;
  for (let k = 0; k < n; k++) { const u = k / n; b.x = hx + (MACHINE.x1 - 0.7 - hx) * u; b.y = hy + (y3 + MACHINE.portY - hy) * u; b.rot -= 0.08; b.put(); if (k % 46 === 20) b.hit('clank', 0.35 + 0.3 * Math.abs(Math.sin(k))); }
  b.mark('show').hit('pop', 1);
  const slide = Array.from({ length: 40 }, (_, k) => { const u = k / 39, x = MACHINE.x1 - 0.7 + 3.4 * u; const s = u * u * (3 - 2 * u); return [x, y3 + MACHINE.portY + (REST - MACHINE.portY) * s]; });
  b.roll([...slide, ...flat(3, slide[39][0] + 0.05, NOTCH.inner)], { v: 1.6, max: 4.4 }); wall = leave(3);

  // 2 Break: loop the loop
  p = pipePts(4, 1);
  b.fall(p[0][1], { wall, xEnd: p[0][0] }); b.mark('land4').hit('pipe', 0.9);
  b.roll(p, { v: 10.6, mu: 0.0 });
  b.roll(flat(4, b.x, LOOP.x), { v: Math.max(b.v, 11.2), mu: 0.0, z: u => LOOP.dz * u * u * (3 - 2 * u) }); b.mark('loop0');
  b.roll(arc(LOOP.x, roomY(4) + REST + LOOP.r, LOOP.r, -Math.PI / 2, -2.5 * Math.PI, 120), { v: b.v, mu: 0, min: 4.4, z: u => LOOP.dz * Math.cos(u * Math.PI) }); b.mark('loop1');
  b.roll(flat(4, LOOP.x - 0.01, -NOTCH.inner), { v: b.v, mu: 0.05, z: u => -LOOP.dz * (1 - u * u * (3 - 2 * u)) }); b.z = 0; wall = leave(4);

  // 1 One I made earlier: over the bumps, past the phones
  p = pipePts(5, -1);
  b.fall(p[0][1], { wall, xEnd: p[0][0] }); b.mark('land5').hit('pipe', 0.8);
  b.roll(p, { v: 6.4, mu: 0.02, max: 6.2 });
  const y5 = roomY(5) + REST; let from = b.x;
  for (let k = 0; k <= PADS.length; k++) {
    const to = k < PADS.length ? PADS[k] : NOTCH.inner;
    b.roll(Array.from({ length: 41 }, (_, q) => { const x = from + (to - from) * q / 40; return [x, y5 + hump(x)]; }), { v: b.v, mu: 0.015, min: 3.2 });
    if (k < PADS.length) b.hit('pad', 0.6, { i: k }); from = to;
  }
  wall = leave(5);

  // Ground: strike
  p = pipePts(6, 1);
  b.fall(p[0][1], { wall, xEnd: p[0][0] }); b.mark('land6').hit('pipe', 1);
  b.roll(p, { v: 10, mu: 0 });
  b.roll(flat(6, b.x, -6.6, 60), { v: 9.2, mu: 0.115, min: 0 + 0.35 }); b.mark('strikeEnd');
  b.wait(0.2).mark('end');
  // clay on goatskin: both give a little where they meet. Worked out from the clock, so it holds at any scroll speed, either way, even standing still.
  const bounces = b.events.filter(e => e.kind === 'drum' || e.kind === 'floor').map(e => ({ t: e.t, i: e.kind === 'drum' ? e.i : -1, d: e.kind === 'drum' ? .1 * e.power : 0, power: e.power }));
  return { samples: new Float32Array(b.s), count: b.s.length / 4, events: b.events, marks: b.marks, down: b.down, bounces, duration: b.s.length / 4 * DT };
}

// What the ball is resting on at time t: `roll` and `bounce` say how firmly (0..1), and `hit` is the bounce it's nearest to
export function touching(run, t, out) {
  out.roll = t < run.down[0][0] ? 1 : 0; for (const [a, b] of run.down) { const d = t < a ? a - t : t > b ? t - b : 0; if (d < .08) { const u = 1 - d / .08; out.roll = Math.max(out.roll, u * u * (3 - 2 * u)); } }
  out.bounce = 0; out.hit = null; for (const h of run.bounces) { const k = Math.exp(-(((t - h.t) / .055) ** 2)); if (k > .01 && k > out.bounce) { out.bounce = k; out.hit = h; } } return out;
}
export function sampleRun(run, t, out) {
  const f = Math.min(Math.max(t / DT, 0), run.count - 1.001), i = Math.floor(f), u = f - i, s = run.samples, k = i * 4;
  out.x = s[k] + (s[k + 4] - s[k]) * u; out.y = s[k + 1] + (s[k + 5] - s[k + 1]) * u;
  out.z = s[k + 2] + (s[k + 6] - s[k + 2]) * u; out.rot = s[k + 3] + (s[k + 7] - s[k + 3]) * u; return out;
}
