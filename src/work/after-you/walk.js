import { clamp } from './gl.js';
// The walk: where the camera looks, from which side, how high, how far, through which lens.
//        p     focus x   y    z     side  up   away  lens
export const WALK = [
  // together
  [0,    .55, 5.5, 12.0,   6,   -1,  21.5, 42],
  [.035, .45, 4.9, 12.6,   6,    1,  19.5, 42],
  [.090, -.2, 1.7, 13.4,   5,    9,  12.2, 41],
  [.150, -1.0, .6, 14.6,   4,   20,   8.2, 41],
  [.205, -1.2, .35, 14.5,  3,   26,   6.0, 40],
  [.270, -1.1, .35, 14.3, -2,   30,   5.6, 40],
  [.320,  .1, 1.9, 6.2,   -1,   14,  10.6, 43],
  [.360, .55, 1.25, .9,   10,   17,   7.8, 43],
  [.400, .50, 1.25, .8,   12,   16,   7.2, 43],
  [.455, .15, 1.35, .3,   22,    9,   4.9, 42],
  [.505, .20, 1.45, .4,   19,   10,   5.6, 43],
  // the evening it turns
  [.575, .55, 3.0, 2.2,    3,   10,  13.0, 46],
  [.640, .60, 2.4, 1.4,    4,   10,  11.6, 45],
  // where your steps end, and nobody says anything
  [.680, 1.45, .35, 2.5,  10,   37,   5.4, 42],
  [.700, 1.45, .35, 2.5,  12,   38,   5.2, 42],
  [.745, .30, 1.65, .25,  25,   11,   6.4, 43],
  [.800, .30, 1.20, .25,  35,   14,   5.3, 42],
  // alone
  [.838, .70, .95, -1.0,  84,   14,   6.4, 43],
  [.870, .95, .90, -2.6, 130,   15,   8.6, 43],
  [.895, .55, .75, -3.2, 166,   17,  10.2, 43],
  [.925, .55, .70, -3.4, 168,   20,  11.0, 43],
  [.962, .9,  .1, -3.2,  130,   58,  22.0, 41],
  [1,    .9,   0, -2.6,   90,   83,  37.5, 40],
];
export const TALL = WALK.slice(0, -2).map(k => k[0] === .64 ? [.640, -1.05, 2.4, 1.4, 6, 10, 12.4, 45] : k).concat([[.962, 1.0, 0, -3.4, 174, 58, 27, 40], [1, 1.0, 0, -2.2, 180, 83, 43, 40]]);
// The forest was planted round this first way through it, and has kept its shape since.
const FIRST = [
  [0,    .55, 5.5, 12.0,   6,   -1,  21.5, 42],
  [.055, .45, 4.9, 12.6,   6,    1,  19.5, 42],
  [.145, -.2, 1.7, 13.4,   5,    9,  12.2, 41],
  [.235, -1.0, .35, 14.4,  3,   24,   6.8, 40],
  [.32,  -.72, .10, 11.8, -4,   36,   5.6, 40],
  [.395, .20, 2.2, 5.8,   -1,   13,  11.2, 43],
  [.48,  .55, 3.0, 2.2,    2,    9,  13.0, 46],
  [.575, .60, 2.1, 1.0,    9,    8,  10.6, 44],
  [.655, .24, 2.10, 0,    25,    5,   6.3, 43],
  [.735, .22, 1.50, 0,    38,    7,   5.0, 42],
  [.79,  .70, .95, -1.0,  84,   14,   6.4, 43],
  [.838, .95, .90, -2.6, 130,   15,   8.6, 43],
  [.882, .55, .75, -3.2, 166,   17,  10.2, 43],
  [.905, .55, .70, -3.4, 168,   20,  11.0, 43],
  [.950, .9, .1, -3.2,   130,   58,  22.0, 41],
  [1,    .9, 0, -2.6,     90,   83,  37.5, 40],
];
const FIRST_TALL = FIRST.slice(0, -2).concat([[.950, 1.0, 0, -3.4, 174, 58, 27, 40], [1, 1.0, 0, -2.2, 180, 83, 43, 40]]);
export function spline(keys) { // passes through every key and never overshoots between them
  const n = keys.length, X = keys.map(k => k[0]), D = [];
  for (let c = 1; c < keys[0].length; c++) { const Y = keys.map(k => k[c]), s = []; for (let i = 0; i < n - 1; i++) s.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); D.push({ Y, m: Y.map((_, i) => i === 0 || i === n - 1 || s[i - 1] * s[i] <= 0 ? 0 : 3 * (X[i + 1] - X[i - 1]) / ((2 * X[i + 1] - X[i] - X[i - 1]) / s[i - 1] + (X[i + 1] + X[i] - 2 * X[i - 1]) / s[i])) }); }
  return x => { let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = clamp((x - X[i]) / h), a = t * t, b = a * t; return D.map(({ Y, m }) => (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * h * m[i] + (-2 * b + 3 * a) * Y[i + 1] + (b - a) * h * m[i + 1]); };
}
// Places the camera itself passes through, so no tree is planted there. On the look back at the swing the view is kept open too.
const eyes = (ways, to = .955) => ways.flatMap(k => { const f = spline(k), out = []; for (let p = 0; p <= to; p += .006) { const [x, y, z, az, el, r] = f(p), A = az * Math.PI / 180, E = el * Math.PI / 180; out.push([x + Math.sin(A) * Math.cos(E) * r, y + Math.sin(E) * r, z + Math.cos(A) * Math.cos(E) * r, p]); } return out; });
export const passes = eyes([FIRST, FIRST_TALL]), now = eyes([WALK, TALL], .965);
export const sight = passes.filter(q => q[3] > .835 && q[3] < .915);
