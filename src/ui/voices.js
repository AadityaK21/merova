/* Every sound on the site, worked out from what is being hit. Pure maths, no Web Audio, so it can be tested on its own.
   A struck object rings at its own set of frequencies (modes). What it's made of decides their spacing and how fast they
   die; how hard the thing hitting it is decides how many of them wake up. Nothing here is a recording or a note on a scale. */
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const rng = seed => { let s = (seed * 9301 + 49297) >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); };

// how much of frequency f survives a contact that lasts tc seconds (a raised-cosine push)
const soft = (f, tc) => { const x = f * tc; if (x < 1e-3) return 1; if (Math.abs(x - 1) < 1e-3) return .5; return Math.abs(Math.sin(Math.PI * x) / (Math.PI * x * (1 - x * x))); };
class Tape {
  constructor(sr, sec, r) { this.sr = sr; this.r = r; this.a = new Float32Array(Math.ceil(sr * sec)); }
  // one decaying mode. `bend` is how much higher it starts (a struck skin tightens, then relaxes)
  mode(f, amp, t60, { at = 0, tc = .002, bend = 0, bt = .05, phase = 0, swell = 0 } = {}) {
    const { a, sr } = this, i0 = Math.round(at * sr); amp *= soft(f, tc); if (f > sr * .45 || amp < 1e-5) return this;
    const n = Math.min(a.length - i0, Math.ceil(t60 * 1.15 * sr)), d = Math.exp(-6.9 / (t60 * sr)), rise = Math.max(1, (swell || tc * .5) * sr); let e = amp;
    if (!bend) { const c = Math.cos(TAU * f / sr) * d, s = Math.sin(TAU * f / sr) * d; let x = Math.cos(phase) * amp, y = Math.sin(phase) * amp; for (let i = 0; i < n; i++) { a[i0 + i] += y * (i < rise ? i / rise : 1); const q = x * c - y * s; y = x * s + y * c; x = q; } }
    else { let p = phase; for (let i = 0; i < n; i++) { a[i0 + i] += Math.sin(p) * e * (i < rise ? i / rise : 1); p += TAU * f * (1 + bend * Math.exp(-i / (bt * sr))) / sr; e *= d; } } return this;
  }
  // a set of modes: ratios to f0, each dying faster the higher it is
  set(f0, ratios, { amp = 1, t = .3, p = .8, tc = .002, at = 0, tilt = .6, spread = .012, beat = 0, bend = 0, bt = .05 } = {}) {
    const where = .2 + this.r() * .6; ratios.forEach((q, k) => { const f = f0 * q * (1 + (this.r() - .5) * spread), g = amp * Math.pow(q, -tilt) * (.45 + .55 * Math.abs(Math.sin((k + 1) * Math.PI * where))), o = { at, tc, bend: k < 3 ? bend : 0, bt }; this.mode(f, g, t * Math.pow(q, -p), o); if (beat) this.mode(f * (1 + beat * (.6 + this.r() * .8)), g * .7, t * Math.pow(q, -p) * .92, o); }); return this;
  }
  // rough contact: a burst of noise through a two-pole band
  grit(f, bw, amp, t, { at = 0, rise = .0008, to = f, dust = 0 } = {}) {
    const { a, sr } = this, i0 = Math.round(at * sr), n = Math.min(a.length - i0, Math.ceil((t * 1.4 + rise) * sr)); let y1 = 0, y2 = 0; const R = Math.exp(-Math.PI * bw / sr), g = (1 - R) * 1.8 * amp;
    for (let i = 0; i < n; i++) { const u = i / n, w = TAU * (f + (to - f) * u) / sr; let x = this.r() * 2 - 1; if (dust) x = this.r() < dust ? x * 5 : 0; const y = x * g + 2 * R * Math.cos(w) * y1 - R * R * y2; y2 = y1; y1 = y; const e = i < rise * sr ? i / (rise * sr) : Math.exp(-6.9 * (i / sr - rise) / t); a[i0 + i] += y * e; } return this;
  }
  // something hollow being swallowed or let go
  glide(f0, f1, amp, t, { at = 0, curve = 1, rise = .006, h2 = .25 } = {}) { const { a, sr } = this, i0 = Math.round(at * sr), n = Math.min(a.length - i0, Math.ceil(t * sr)); let p = 0; for (let i = 0; i < n; i++) { const u = i / n; p += TAU * (f0 * Math.pow(f1 / f0, Math.pow(u, curve))) / sr; const e = Math.min(1, i / (rise * sr)) * (1 - u) ** 2; a[i0 + i] += (Math.sin(p) + h2 * Math.sin(2 * p)) * e * amp; } return this; }
  // take the DC out, fade the end, set the level
  done(peak = 1) { const a = this.a; let m = 0, dc = 0; for (let i = 0; i < a.length; i++) { dc += (a[i] - dc) * .0012; a[i] -= dc; } const f = Math.min(a.length, Math.round(this.sr * .02)); for (let i = 0; i < f; i++) a[a.length - 1 - i] *= i / f; for (const x of a) m = Math.max(m, Math.abs(x)); if (m) for (let i = 0; i < a.length; i++) a[i] *= peak / m; return a; }
}

// how each material spaces its modes
const BAR = [1, 2.76, 5.4, 8.93, 13.3], SLATE = [1, 1.49, 2.08, 2.92, 4.1, 5.6], PLATE = [1, 1.52, 2.03, 2.71, 3.44, 4.17, 5.3, 6.6, 8.1, 10.2], SHELL = [1, 1.93, 2.87, 4.31, 6.1], BOWL = [1, 2.71, 5.15, 8.24, 11.9], TUBE = [1, 2.32, 4.25, 6.63], DAYAN = [1, 2, 3, 4, 5], WALL = [1, 1.37, 1.84, 2.51, 3.3];
const VOICED = [73.4, 110, 164.8, 185, 246.9, 277.2];      // the six letters of LISTEN, wide apart, one chord

/* name: [seconds, level 0..1, how much goes to the room, draw(tape, which, r)] */
export const VOICES = {
  // drums with a loaded skin, the way a pakhawaj is weighted, so its first modes line up like a string's
  skin: [1.5, .92, .3, (T, n, r) => { const f = [62, 87, 124, 174][n % 4]; T.set(f, DAYAN, { amp: 1, t: 1.05 - n * .15, p: .5, tc: .003, tilt: .36, spread: .008, bend: .16 - n * .025, bt: .07 }).set(f * 1.61, [1, 1.7, 2.6], { amp: .16, t: .16, tc: .002 }).grit(900 + n * 350, 900, .5, .028).mode(f * .52, .5, .22, { tc: .012 }); }],
  // a big flared horn, blown: the brighter partials arrive late, as they do when the lips open up
  brass: [1.9, .5, .55, (T, n, r) => { const f = [98, 73.4, 130.8][n % 3]; for (let h = 1; h < 15; h++) for (const d of [0, .0035]) T.mode(f * h * (1 + d), Math.pow(h, -.95) * (h % 2 ? 1 : .8) * Math.exp(-(((f * h - 520) / 900) ** 2)) + .02 / h, 1.7 - h * .07, { swell: .035 + h * .011, tc: 1e-5, phase: r() * 6 }); T.grit(700, 1400, .12, .5, { rise: .05 }); }],
  // a bowl of beaten brass: pairs of modes a hair apart, so it breathes
  bowl: [3.4, .55, .6, (T, n, r) => { T.set([196, 262, 311, 233][n % 4], BOWL, { amp: 1, t: 3.1, p: .75, tc: .0038, tilt: .8, beat: .0042, spread: .004 }).grit(1800, 1500, .1, .012); }],
  // a plank landing flat: the bar, then the table under it
  wood: [.5, .62, .16, (T, n, r) => { const f = 560 * Math.pow(.905, n % 16); T.set(f, BAR, { amp: 1, t: .12 + n * .009, p: 1, tc: .0011 + n * .0001, tilt: .5 }).set(105 - n * 2, WALL, { amp: .55, t: .11, tc: .004 }).grit(f * 3, 2400, .28, .009); if (n > 6) T.set(f * 1.03, BAR, { amp: .3, t: .08, at: .021 + r() * .012, tc: .001 }); }],
  boom: [1.3, 1, .34, (T, n, r) => { T.mode(46, 1, .62, { tc: .012, bend: .5, bt: .04 }).set(84, WALL, { amp: .7, t: .3, tc: .005 }).set(236, BAR, { amp: .4, t: .16, tc: .0016 }).grit(420, 700, .8, .07); for (let k = 0; k < 7; k++) T.set(300 + r() * 500, SLATE, { amp: .09 * (1 - k / 8), t: .06, at: .05 + k * .04 + r() * .03 }); }],
  // sheet and girder. Heavy, a bit loose on its bolts
  steel: [1.1, .5, .3, (T, n, r) => { const f = [122, 164, 97, 143, 211, 108][n % 6]; T.set(f, PLATE, { amp: 1, t: .62, p: .62, tc: .0013, tilt: .38, spread: .05 }).grit(2600, 3200, .3, .02); for (let k = 0; k < 3; k++) T.set(f * (2.2 + r()), PLATE.slice(0, 5), { amp: .2 / (k + 1), t: .2, at: .018 + k * .022 + r() * .012, tc: .0006 }); }],
  // the ground taking weight
  stone: [.42, .72, .14, (T, n, r) => { T.mode(n ? 88 : 71, 1, .15, { tc: .007, bend: .3, bt: .02 }).set(210, SLATE, { amp: .38, t: .07, tc: .0022 }).grit(600, 1100, .7, .03).grit(3200, 2600, .12, .02, { dust: .05 }); }],
  ramp: [.8, .85, .24, (T, n, r) => { T.mode(58, 1, .3, { tc: .01, bend: .35, bt: .035 }).set(132, WALL, { amp: .75, t: .26, tc: .0035 }).set(395, BAR, { amp: .22, t: .1 }).grit(500, 900, .55, .05); }],
  // unglazed pots
  clay: [.6, .46, .26, (T, n, r) => { T.set([196, 233, 277, 165, 311, 262][n % 6], SHELL, { amp: 1, t: .26, p: .9, tc: .0019, tilt: .55, spread: .03 }).grit(1500, 1800, .26, .014); }],
  // letters as tall as a door: a dense low knock with a little of the wall in it
  block: [.6, .6, .24, (T, n, r) => { const f = [92, 78, 104, 86, 116, 98, 82][n % 7]; T.set(f, WALL, { amp: 1, t: .2, p: .7, tc: .0046, tilt: .5, bend: .1, bt: .02 }).set(f * 4.1, BAR.slice(0, 3), { amp: .6, t: .1, tc: .0018 }).grit(820, 900, .3, .02); }],
  // LISTEN hums when you touch it. Each letter holds one voice of the same chord
  hum: [2.4, .2, .6, (T, n, r) => { const f = VOICED[n % 6]; for (let h = 1; h < 11; h++) { const F = f * h, mouth = Math.exp(-(((F - 320) / 260) ** 2)) + .35 * Math.exp(-(((F - 900) / 340) ** 2)) + (h === 1 ? .5 : 0); for (const d of [-.002, 0, .0026]) T.mode(F * (1 + d), mouth / h ** .4, 2.1 - h * .08, { swell: .11 + r() * .05, tc: 1e-5, phase: r() * 6 }); } T.grit(420, 300, .05, 1.1, { rise: .15 }); }],
  glass: [1.2, .24, .5, (T, n, r) => { T.set([523, 466, 622, 587][n % 4], TUBE, { amp: 1, t: .8, p: .9, tc: .0016, tilt: .9, beat: .003 }).mode(100, .3, .4, { swell: .02 }).mode(200, .16, .3, { swell: .02 }); }],
  // an agate marble arriving in a brass pan, then settling
  marble: [1.8, .6, .4, (T, n, r) => { let at = 0, a = 1, gap = .085 + r() * .03; for (let k = 0; k < 6; k++) { T.set(2350 + r() * 260, [1, 1.62, 2.4], { amp: .55 * a, t: .03, tc: .00022, at }).set(284, BOWL, { amp: .6 * a, t: 1.5, p: .8, tc: .0011, at, beat: .005, tilt: .7 }).grit(3800, 3000, .14 * a, .006, { at }); at += gap; gap *= .62; a *= .5; } T.mode(118, .7, .2, { tc: .006 }); }],
  plate: [.5, .55, .2, (T, n, r) => { const f = [128, 144, 162][n % 3]; T.set(f, PLATE.slice(0, 6), { amp: 1, t: .17, tc: .0032 }).glide(f * 3.2, f * 2.1, .14, .16, { at: .008 }).grit(900, 800, .3, .014); }],
  paper: [.7, .4, .2, (T, n, r) => { for (let k = 0; k < 5; k++) T.grit(1100 + r() * 2200, 1500, .7 * (1 - k / 6), .03 + r() * .06, { at: k * (.045 + r() * .02), dust: .06, rise: .006 }); T.grit(420, 700, .5, .34, { rise: .09, to: 900 }); }],
  // the machine swallowing the ball, and giving it back
  gulp: [1.1, .85, .3, (T, n, r) => { T.glide(210, 62, 1, .34, { curve: .6 }).grit(520, 420, .9, .3, { to: 160, rise: .03 }).set(97, PLATE, { amp: .55, t: .5, at: .2, tc: .002 }).grit(2200, 2000, .16, .05, { at: .2 }); }],
  pop: [.7, .85, .34, (T, n, r) => { T.glide(150, 520, 1, .085, { curve: 1.6, rise: .002, h2: .1 }).grit(1300, 1500, .9, .05, { at: .012 }).mode(88, .8, .22, { at: .01, tc: .006 }).set(1180, BOWL, { amp: .1, t: 1.0, at: .03, beat: .003 }); }],
  // fingertips and buttons: quiet, close, no pitch to speak of
  felt: [.12, .13, .02, (T, n, r) => { T.grit(420 + (n % 5) * 60, 520, 1, .035, { rise: .006 }).mode(150 + (n % 7) * 9, .5, .045, { tc: .008 }); }],
  press: [.26, .42, .05, (T, n, r) => { T.mode(112 + (n % 5) * 5, 1, .07, { tc: .007, bend: .25, bt: .012 }).set(330, WALL, { amp: .3, t: .035, tc: .0026 }).grit(700, 700, .6, .016); }],
  release: [.2, .24, .05, (T, n, r) => { T.mode(188 + (n % 5) * 7, .8, .045, { tc: .004 }).set(610, WALL, { amp: .35, t: .024, tc: .0015 }).grit(1600, 1300, .4, .01); }],
  latch: [.24, .3, .12, (T, n, r) => { for (const [at, a] of [[0, .6], [.042 + r() * .008, 1]]) T.set(690 + (n % 8) * 24, SLATE, { amp: a, t: .03, tc: .0009, at }).mode(142, a * .8, .05, { at, tc: .004 }).grit(2100, 1800, .2 * a, .006, { at }); }],
  lift: [3.2, .4, .3, (T, n, r) => { const d = clamp(.9 + n * .11, .9, 2.9); T.grit(150, 60, 1.4, d * 1.1, { rise: d * .3, to: 190 }).grit(900, 500, .16, d, { rise: d * .4 }); for (const h of [1, 2, 3, 5]) { const { a, sr } = T, N = Math.round(d * sr); let p = r() * 6; for (let i = 0; i < N; i++) { const u = i / N, s = Math.sin(Math.PI * u); p += TAU * h * (34 + 26 * s) / sr; a[i] += Math.sin(p) * s * s * .5 / h; } } T.set(122, PLATE, { amp: .7, t: .3, at: d - .04, tc: .003 }).mode(64, .9, .2, { at: d - .04, tc: .008 }); }],
  chain: [1.2, .4, .3, (T, n, r) => { let at = 0; for (let k = 0; k < 13; k++) { T.set(1050 + r() * 900, SLATE.slice(0, 4), { amp: .4 * (.4 + r() * .6), t: .05, tc: .0005, at }); at += .018 + r() * .035 + k * .003; } T.glide(130, 96, .7, .5, { at: .1, curve: .5 }).mode(74, 1, .3, { at: .36, tc: .009 }).set(170, WALL, { amp: .5, t: .16, at: .36, tc: .004 }); }],
  gravity: [1.3, .5, .4, (T, n, r) => { const [a, b] = [[150, 52], [58, 98], [52, 190]][n % 3]; T.glide(a, b, 1, 1.0, { curve: .8, rise: .12, h2: .12 }).glide(a * 1.5, b * 1.5, .35, 1.1, { curve: .8, rise: .2 }).grit(300, 300, .3, .8, { rise: .2, to: 500 }); }],
  // everything clicking back where it belongs
  mend: [1.5, .5, .3, (T, n, r) => { for (let k = 0; k < 7; k++) T.set([92, 78, 104, 86, 116][k % 5], WALL, { amp: .5 + k * .07, t: .13, at: .05 + k * .1 - k * k * .004, tc: .004 }).grit(900, 900, .2, .01, { at: .05 + k * .1 - k * k * .004 }); T.set(131, BOWL.slice(0, 3), { amp: .45, t: .9, at: .62, beat: .004, tc: .004 }); }],
  spill: [1.7, .55, .35, (T, n, r) => { for (let k = 0; k < 26; k++) { const at = .12 + r() ** 1.4 * 1.2, a = .5 * (1 - at / 1.7) * (.4 + r()); T.set(2200 + r() * 600, [1, 1.62, 2.4], { amp: a, t: .024, tc: .00025, at }).set(180 + r() * 60, SLATE, { amp: a * .7, t: .05, tc: .0016, at }); } T.set(284, BOWL, { amp: .5, t: .9, beat: .005 }); }],
  // the scale has decided: one bowl if it's quiet, a stack of them if it's loud
  verdict: [3.8, .7, .6, (T, n, r) => { const f = [98, 146.8, 196, 246.9, 370, 554.4].slice(0, 1 + clamp(n, 0, 5)); f.forEach((q, k) => T.set(q, BOWL, { amp: 1 / (1 + k * .22), t: 3.4 - k * .25, p: .8, tc: .004, tilt: 1, beat: .0036, at: k * .055 })); T.mode(49, .7, .8, { tc: .012 }); }],
  drip: [1.0, .3, .9, (T, n, r) => { T.glide(520 + r() * 300, 1150 + r() * 500, 1, .055, { curve: 2.2, rise: .002, h2: .05 }).glide(300, 360, .25, .12, { at: .02 }); }],
};
export function voice(sr, kind, n = 0, seed = 1) { const [sec, , , draw] = VOICES[kind], r = rng(seed * 131 + n * 17 + kind.length * 7), T = new Tape(sr, sec, r); draw(T, n, r); return T.done(1); }

/* The rooms. Early reflections come from the walls' real distances; the tail loses its top end first, as air and plaster take it. */
export const ROOMS = [
  { t: .55, wet: .16, dark: 2600, walls: [38, 61], open: .8 },   // rooftop: almost nothing, one far slap
  { t: 1.15, wet: .5, dark: 2200, walls: [7, 11, 13, 17, 19] },   // plaster room
  { t: 2.3, wet: .5, dark: 4200, walls: [9, 14, 21, 27, 33, 41] }, // stepwell, all stone
  { t: .8, wet: .42, dark: 3400, walls: [6, 8, 11, 15] },         // workshop
  { t: 1.9, wet: .5, dark: 5200, walls: [12, 18, 26, 31] },       // white gallery
  { t: 1.45, wet: .46, dark: 3600, walls: [8, 13, 18, 24, 29] },  // arcade
  { t: .75, wet: .28, dark: 2800, walls: [22, 47], open: .5 },    // street at night
  { t: 3.3, wet: .62, dark: 1500, walls: [10, 16, 23, 34, 45] },  // vaults
];
export function impulse(sr, k) {
  const { t, dark, walls, open = 0 } = ROOMS[k], n = Math.ceil(sr * t * 1.1), out = [new Float32Array(n), new Float32Array(n)], r = rng(k + 3);
  out.forEach((a, ch) => { let y = 0, y2 = 0; for (let i = 0; i < n; i++) { const u = i / sr, c = Math.exp(-TAU * (dark * Math.exp(-u / t * 2.2) + 240) / sr); y = (r() * 2 - 1) * (1 - c) + y * c; y2 += (y - y2) * .6; a[i] = y2 * Math.exp(-6.9 * u / t) * Math.min(1, u / .012) * (1 - open * .85); } for (const [j, m] of walls.entries()) { const at = Math.round((m / 343 + (ch ? .0007 : 0) + r() * .0012) * sr); if (at + 40 < n) { const g = .75 / (1 + m * .06) * (j % 2 === ch ? 1 : .7); for (let q = 0; q < 26; q++) a[at + q] += g * Math.exp(-q / 6) * (q ? .34 : .6) * (r() * .6 + .7); } } });
  let e = 0; for (const a of out) for (const x of a) e += x * x; const g = 1 / Math.sqrt(e / 2); out.forEach(a => { for (let i = 0; i < n; i++) a[i] *= g; }); return out;
}
// what the ball rolls on: [modes in Hz, how long they ring, how rough, how loud]
export const FLOORS_HEARD = [
  { f: [118, 231, 402, 760, 1390], t: .035, rough: 1.0, g: 1 }, { f: [104, 168, 260, 420, 700], t: .05, rough: .7, g: .8 }, { f: [142, 311, 540, 980, 1720], t: .045, rough: .9, g: .9 },
  { f: [96, 188, 337, 611, 1240, 2300], t: .12, rough: .55, g: .8 }, { f: [130, 262, 431, 905, 1810], t: .06, rough: .5, g: .85 }, { f: [92, 176, 298, 505, 840], t: .07, rough: .6, g: .95 }, { f: [110, 247, 470, 890, 1650], t: .04, rough: 1.1, g: .9 }, { f: [90, 160, 280, 500, 900], t: .06, rough: 1, g: .7 },
];
