import { clamp, mix, smooth } from './gl.js';
import { createScene } from './scene.js';
import { STOP, along, at, height, lift, season } from './world.js';
import { WALK, TALL, spline } from './walk.js';
import { createSound } from './sound.js';
import { createHands } from './hands.js';
import { createFolk } from './folk.js';
import { createMemory } from './memory.js';
import { BEATS, START, load, rgb } from './settings.js';
import { createVoice, fill, plain } from './voice.js';

const $ = id => document.getElementById(id), root = document.documentElement, Q = new URLSearchParams(location.search);
const canvas = $('forest'), touch = matchMedia('(pointer: coarse)').matches, small = Math.min(innerWidth, innerHeight) < 700;
let q = Q.has('q') ? +Q.get('q') : touch || small ? .45 : (navigator.hardwareConcurrency || 4) < 6 ? .65 : 1;

let route, hands, folk, memory; const C = { ...START }; // C holds every setting, see settings.js

// ---------- state ----------
const S = { p: 0, to: 0, time: 0, paint: .09, front: -9, mood: 0, thaw: -4, theta: 0, omega: 0, warmAt: null, cap: 1, fall: [0, 0, 0], puffs: [], pushes: 0, mx: 0, my: 0, sx: 0, sy: 0, still: false, dim: 0, beat: 0, walk: [0, 0], pace: 0 };
let scene, sound, W = 1, H = 1, scale = 1, dens = 1, last = 0, ready = false; S.v = 0;
// How fine the picture is. out: the points in the finished picture. each: the points worked out for every frame; the rest are gathered from the frames before it.
// most: how far it may go past the screen's own points. hand: the same for phones, which draw every frame whole
const SIZES = { low: { out: 1.0e6, each: .6e6, most: 1, hand: [1.1, .9e6] }, hd: { out: 2.08e6, each: 2.08e6, most: 1.34, hand: [1.9, 2.0e6] }, '2k': { out: 3.7e6, each: 2.08e6, most: 1.75, hand: [3, 3.7e6] } };
const KEPT = 'after-you-picture'; let size = 'hd', chosen = null; try { const v = localStorage.getItem(KEPT); if (SIZES[v]) chosen = v; } catch { /* nothing can be kept in this browser */ } if (SIZES[Q.get('size')]) chosen = Q.get('size');
const L = 3.4, G = 9.8;

function layout() {
  W = innerWidth - parseFloat(getComputedStyle(root).getPropertyValue('--panel') || 0); H = innerHeight; const a = W / H; route = spline(a < .8 ? TALL : WALK);
  const s = S.still ? Math.max(scale, scene.weak ? .7 : .85) : scale, z = SIZES[size], dpr = devicePixelRatio || 1, room = points => Math.sqrt(points / (W * H)); S.nth = 0; // a still picture has all the time it needs
  if (!scene.many) { const k = Math.min(dpr, z.hand[0], room(z.hand[1])); scene.resize(W * k * s, H * k * s, k * s); }
  else { let out = Math.min(dpr * z.most, room(z.out)); if (size !== 'low' && out > dpr * .88 && out < dpr * 1.2) out = dpr; /* exactly the screen's own points are the sharpest */ const each = scene.weak ? Math.min(dpr, 1, room(3.0e6)) : Math.min(out, room(z.each)); scene.resize(W * each * s, H * each * s, each * s, Math.round(W * out), Math.round(H * out), Math.round(W * Math.min(out, dpr)), Math.round(H * Math.min(out, dpr))); }
  memory?.fit(roomy());
}
const lens = f => { const a = W / H, v = f * Math.PI / 180; if (a >= 1.5) return v; const wide = 2 * Math.atan(Math.tan(v / 2) * 1.5); return Math.min(1.24, Math.max(v, 2 * Math.atan(Math.tan(wide / 2) * mix(.60, 1, clamp((a - .46) / 1.04)) / a))); };

function camera(p) {
  let [x, y, z, az, el, r, f] = route(p); { let i = 0; while (i < BEATS.length - 2 && p > BEATS[i + 1]) i++; const t = smooth(BEATS[i], BEATS[i + 1], p), v = n => mix(C[`view.${i + 1}.${n}`], C[`view.${i + 2}.${n}`], t); r *= 1 + v('near'); el += v('up'); az += v('turn'); f += v('lens'); }
  const k = 1 - smooth(.88, 1, p) * .8, sway = S.still ? 0 : 1;
  const A = (az + (S.sx * 2.6 + Math.sin(S.time * .21) * .35 * sway) * k) * Math.PI / 180, E = (el + (S.sy * 1.5 + Math.sin(S.time * .27 + 1) * .22 * sway) * k) * Math.PI / 180;
  const d = [Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)], R = r * (p > .9 ? 1 : mix(1, 1.0, k));
  const g = S.still ? 0 : S.pace * C['steps.sway'] * (1 - smooth(30, 60, el)), ph = S.walk[0] / .64 * Math.PI, up = -(Math.sin(ph) ** 2) * .020 * g, side = Math.sin(ph) * .014 * g; // if wanted, the view walks too: a soft dip with every step
  return { eye: [x + d[0] * R + Math.cos(A) * side, y + d[1] * R + up, z + d[2] * R - Math.sin(A) * side], f: d.map(v => -v), r: [Math.cos(A), 0, -Math.sin(A)], u: [-Math.sin(A) * Math.sin(E), Math.cos(E), -Math.cos(A) * Math.sin(E)], fov: lens(f), el, far: R };
}

// ---------- the words, tied to the walk, so they go back too ----------
const lines = [...document.querySelectorAll('#story .line')].map((el, i) => { const span = n => (el.dataset[n] || '9 10').split(' ').map(Number), a = span('in'), b = span('out'); return { el, i: i + 1, wide: [a[1] - a[0], b[1] - b[0]], a, b, voice: createVoice(el) }; });
const roomy = () => Math.min(W - 2 * Math.min(128, Math.max(22, W * .064)), 1100);
function write(l) { const from = C[`line.${l.i}.from`], to = C[`line.${l.i}.to`] ?? 9; l.a = [from, from + l.wide[0]]; l.b = [to, to + l.wide[1]]; l.voice.set(C['line.' + l.i], roomy()); l.voice.measure(); }
let saying = null, told = '';
function speak(p) { // one voice at a time
  saying = null; for (const l of lines) { const i = clamp((p - l.a[0]) / (l.a[1] - l.a[0])), o = clamp((p - l.b[0]) / (l.b[1] - l.b[0])), here = i > 0 && o < 1; if (here && !l.here) noteT = Math.min(noteT, 0); l.here = here; l.voice.pose(i, o); if (here) { saying = { l, much: smooth(0, .7, i) * (1 - smooth(.3, 1, o)) }; if (i > .9 && o === 0 && told !== l.i) { told = l.i; $('said').textContent = plain(C['line.' + l.i]); } } }
}
// The picture is held back a little where words stand, so they can be read over sunlight and over snow
const burn = new Float32Array(8), burnK = [0, 0], shade = (i, box, k, dt, px = 62, py = 46) => { const o = i * 4, a = S.still || dt <= 0 ? 1 : 1 - Math.exp(-dt * 6); if (k > .001 && box[2] > box[0]) { const to = [(box[0] + box[2]) / 2 / W, 1 - (box[1] + box[3]) / 2 / H, ((box[2] - box[0]) / 2 + px) / W, ((box[3] - box[1]) / 2 + py) / H], near = burnK[i] > .02 ? a : 1; for (let j = 0; j < 4; j++) burn[o + j] += (to[j] - burn[o + j]) * near; } burnK[i] += (k * C['text.shade'] - burnK[i]) * a; };
function shades(dt) {
  const m = memory.speaking, l = saying && !root.classList.contains('remembering') ? saying.much : 0, bright = mix(.58, .70, S.mood) + .11 * smooth(.93, .98, S.p); if (m > .01) shade(0, memory.voice.box, m * mix(.66, .74, S.winter), dt); else shade(0, saying ? saying.l.voice.box : [0, 0, 0, 0], l * bright, dt);
  const low = ['ends', 'hint', 'pages'].map($).find(e => e.classList.contains('show')); if (noteO < 1 && noteA > 0) shade(1, scrap.box, smooth(0, .5, noteA) * (1 - smooth(.2, 1, noteO)) * bright, dt, 44, 34); else shade(1, low ? (low.box ||= boxOf(low)) : [0, 0, 0, 0], low ? bright * .92 : 0, dt, 60, 30);
}
const boxOf = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };

// ---------- the swing ----------
// how wide it swings: in the summer you are on it; later only while somebody holds on
const together = p => smooth(.352, .372, p) * (1 - smooth(.512, .534, p)), pushing = p => smooth(.350, .366, p) * (1 - smooth(.566, .590, p));
function physics(dt) {
  const mem = memory.of('swing'), more = memory.of('push'), want = Math.max(.215 * together(S.p) * (1 + more * .75), .27 * mem); S.want = want;
  if (S.still) { S.theta = want > .1 ? -.16 : 0; S.omega = 0; return; }
  for (let i = 0; i < 4; i++) { const h = dt / 4, amp = Math.sqrt(S.theta * S.theta + S.omega * S.omega * L / G), over = clamp((amp - want - .02) * 7), dir = S.omega < 0 ? -1 : 1; S.omega += (-G / L * Math.sin(S.theta) - S.omega * (.15 + over * .75) + clamp((want - amp) * 9) * dir * .42 + Math.sin(S.time * .9) * .020 * Math.sin(S.time * .31)) * h; S.theta += S.omega * h; S.spin = (S.spin || 0) + (-(S.twist || 0) * 5.2 - (S.spin || 0) * .5 + Math.sin(S.time * .53) * .05 + S.omega * Math.sin(S.time * .8) * .12) * h; S.twist = (S.twist || 0) + S.spin * h; }
  S.amp = Math.sqrt(S.theta * S.theta + S.omega * S.omega * L / G);
  // the snow on the seat falls off when somebody comes back to it
  const winter = S.mood > .5; if (mem > .10 && S.cap > .4 && winter && !S.shed) { S.shed = true; const seat = scene.seatAt(S.theta), t = Math.sign(S.omega) || 1; for (let i = 0; i < 90; i++) { const e = i / 90 * 2 - 1; S.puffs.push({ x: seat[0] + scene.swing.ax[0] * e * .4, y: seat[1] + .05, z: seat[2] + scene.swing.ax[2] * e * .4, vx: (Math.random() - .5) * 1.1 - scene.swing.fw[0] * t * .5, vy: .3 + Math.random() * .9, vz: (Math.random() - .5) * 1.1 - scene.swing.fw[2] * t * .5, r: .004 + Math.random() ** 3 * .030, a: 1, life: 1.2 + Math.random() }); } }
  if (mem > .10) S.cap = Math.max(0, S.cap - dt * 1.6); else { S.cap = Math.min(1, S.cap + dt * .05); if (S.cap > .8) S.shed = false; } // it snows again
  S.puffs = S.puffs.filter(o => { o.life -= dt; o.vy -= 3.4 * dt; o.vx *= 1 - dt; o.vz *= 1 - dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a = clamp(o.life * 2) * (o.k ?? 1); return o.life > 0 && o.y > (o.y0 ?? scene.swing.floorY); });
}

// ---------- the two of you, wherever that evening was ----------
function company(p) {
  const { at: hang, fw, ax } = scene.swing, face = Math.atan2(fw[0], fw[2]), out = [], mem = memory.of('swing'), him = Math.max(pushing(p), mem);
  if (him > .01 && C['thing.sitter']) { // I stand behind the swing. When it comes back, my hands are there
    const back = 1.10, X = hang[0] - fw[0] * back, Z = hang[2] - fw[2] * back, seat = scene.seatAt(S.theta), rest = 1 - Math.max(together(p), mem), near = smooth(.42, -.12, (seat[0] - X) * fw[0] + (seat[2] - Z) * fw[2] - .52) * (1 - rest), floor = height(X, Z), hands = {}; for (const s of [-1, 1]) { const low = [X - ax[0] * s * .20 + fw[0] * .30, floor + 1.02, Z - ax[2] * s * .20 + fw[2] * .30], on = [seat[0] - fw[0] * .20 - ax[0] * s * .10, seat[1] + .42, seat[2] - fw[2] * .20 - ax[2] * s * .10], down = [X - ax[0] * s * .24 + fw[0] * .06, floor + .84, Z - ax[2] * s * .24 + fw[2] * .06]; hands[s] = low.map((v, i) => mix(mix(v, on[i], near), down[i], rest)); }
    out.push({ at: [X, Z], face, front: .16 * (1 - rest), k: him, hands, bow: .1 + near * .5 + rest * .5 }); }
  const wool = memory.of('scarf'); if (wool > .01) { // you put it round my neck
    const x = .55, z = -1.35, d = .21, f = .5, c = [Math.sin(f), Math.cos(f)], me = [x - c[0] * d, z - c[1] * d], you = [x + c[0] * d, z + c[1] * d], y = height(x, z), neck = [me[0] + c[0] * .05, y + 1.49, me[1] + c[1] * .05], waist = [you[0] - c[0] * .02, y + 1.05, you[1] - c[1] * .02], r = [-c[1], c[0]];
    out.push({ at: me, face: f, k: wool, bow: .55, hands: { [-1]: [waist[0] - r[0] * .13, waist[1], waist[2] - r[1] * .13], 1: [waist[0] + r[0] * .13, waist[1], waist[2] + r[1] * .13] } }, { at: you, face: f + Math.PI, k: wool, her: true, bow: -.2, hands: { [-1]: [neck[0] + r[0] * .10, neck[1], neck[2] + r[1] * .10], 1: [neck[0] - r[0] * .10, neck[1], neck[2] - r[1] * .10] } }); }
  const hum = memory.of('path'); if (hum > .01) { // side by side, a little way behind me
    const o = at(along(-6.5)), n = [-o.tz, o.tx], y = height(o.x, o.z), me = [o.x - n[0] * .42, o.z - n[1] * .42], you = [o.x + n[0] * .42, o.z + n[1] * .42], f = Math.atan2(o.tx, o.tz), hand = [o.x + Math.sin(S.time * .9) * .03, y + .80, o.z + Math.cos(S.time * .9) * .03], left = [Math.cos(f), -Math.sin(f)], near = (left[0] * n[0] + left[1] * n[1]) > 0 ? -1 : 1;
    out.push({ at: me, face: f, k: hum, front: .10, hands: { [near]: hand } }, { at: you, face: f, k: hum, her: true, front: -.10, hands: { [-near]: hand } }); }
  const cut = memory.of('heart'); if (cut > .01) { // I carve, you hold on to my arm
    const h = scene.heart, n = h.n, r = [-n[2], n[0]], me = [h.at[0] + n[0] * .62 - r[0] * .10, h.at[2] + n[2] * .62 - r[1] * .10], you = [h.at[0] + n[0] * .74 + r[0] * .38, h.at[2] + n[2] * .74 + r[1] * .38], f = Math.atan2(-n[0], -n[2]), arm = [me[0] + r[0] * .20, height(...me) + 1.12, me[1] + r[1] * .20];
    out.push({ at: me, face: f, k: cut, bow: .3, hands: { [-1]: [h.at[0] + n[0] * .10, h.at[1] + Math.sin(S.time * 3.1) * .012, h.at[2] + n[2] * .10] } }, { at: you, face: f + .25, k: cut, her: true, bow: .2, hands: { [-1]: arm, 1: arm } }); }
  return out;
}

// ---------- one flower for one push ----------
const posy = { a: new Float32Array(72 * 8), n: 0 }, POCKET = at(along(14.55)), GREW = (() => { const o = 1.02, x = POCKET.x - POCKET.tz * o + POCKET.tx * .30, z = POCKET.z + POCKET.tx * o + POCKET.tz * .30; return [x, height(x, z), z]; })();
let lostNow = null; const lost = () => lostNow ||= (() => { const l = scene.feet.filter(f => f.lost), a = Math.min(...l.map(f => f.s)), b = Math.max(...l.map(f => f.s)); return l.map((f, i) => ({ x: f.x, y: height(f.x, f.z), z: f.z, k: (f.s - a) / (b - a), r: (Math.sin(i * 91.7) * 43758.5) % 1 * .5 + .5 })); })();
function flowers(p, folkNow) {
  posy.n = 0; if (!C['thing.flower']) return posy; const M = scene.swingAt(S.theta, S.twist || 0), len = scene.swing.len, put = (q, size, turn, g, lean, rnd) => { if (size > .02 && g > .01) posy.a.set([q[0], q[1], q[2], size, turn, g, 2 + lean, rnd], posy.n++ * 8); }, on = (x, y, z) => [0, 1, 2].map(i => M[i] * x + M[4 + i] * y + M[8 + i] * z + M[12 + i]), yaw = Math.atan2(M[8], M[10]);
  if (p < .60) { // it grows at the edge of the path, you pick it, hold it out, I carry it, and it goes into the knot on the rope
    const give = smooth(.212, .238, p), mine = smooth(.254, .272, p), tied = smooth(.330, .356, p), w = folk.walkers[0], a = at(w.s ?? 0), hand = folkNow?.hand, side = -.80, y = height(a.x - a.tz * side, a.z + a.tx * side), carry = [a.x - a.tz * side + a.tx * .16, y + .80 + Math.sin(w.s * 9.8) * .015, a.z + a.tx * side + a.tz * .16], rope = on(-.318, -len + .965, .040);
    let q = [...GREW], lean = 0, k = 1; if (give > 0 && hand) q = q.map((v, i) => mix(v, hand[i] - (i === 1 ? .07 : 0), smooth(0, .22, give))); else if (mine > 0 || give >= 1) q = [...carry]; if (mine > 0) { q = q.map((v, i) => mix(v, carry[i], mine)); k = mix(1, w.there, mine * (1 - tied)); } if (tied > 0) { q = q.map((v, i) => mix(v, rope[i], tied)); lean = tied * .30; } put(q, 1.75 * Math.max(k, tied), 1.1 + yaw * tied, 1, lean, .4);
    posy.n && (posy.a[3] *= 1 - smooth(.540, .575, p)); }
  if (p > .69) { const k = smooth(.70, .712, p) * (1 - memory.of('swing')), y = -len + .022 + S.cap * .050; put(on(.06, y - .02, .02), 2.15 * k, yaw + .5, 1, .13, .2); put(on(-.09, y - .02, -.03), 1.75 * k, yaw - 1.1, .95, .30, .7); put(on(.185, y - .02, -.02), 1.6 * k, yaw + 2.3, .9, .26, .9); } // one for every evening since
  // and at the end they come up where your steps should be, one after the other
  if (p > .925) { const l = lost(), high = smooth(35, 80, S.cam.el), w = S.warmAt || [0, 0]; l.forEach((f, i) => { const g = clamp((p - .928 - f.k * .052) / .014); if (g > 0 && posy.n < 72) put([f.x, f.y + lift(f.x, f.z, season(f.x, f.y, f.z, S.front, S.thaw, w)) * .9, f.z], mix(1.7, 3.5, high) * (.72 + .5 * f.r), f.r * 6.28, g, high > 0 ? 2 + high : 0, f.r); }); }
  return posy;
}

// ---------- everything that follows from how far along the path you are ----------
const known = p => 1 - smooth(.335, .352, p), gone = p => smooth(.335, .352, p); // you are beside me on the path as far as the swing
const pick = p => smooth(.180, .204, p) * (1 - smooth(.220, .238, p)), give = p => smooth(.212, .238, p) * (1 - smooth(.262, .282, p));
function follow(p, dt) {
  const w0 = C['season.start'], w1 = C['season.length'], x = clamp((p - w0) / w1), a = walkA(p), end = memory.of('end'), beside = Math.max(memory.of('path'), end, memory.of('prints')), again = Math.max(memory.of('path'), end) > 0 && memory.active; if (S.places) { folk.place(); S.places = false; }
  S.walk = folk.walk([a, again && a > TURN + .5 ? a : Math.min(a, TURN + .5)], S.still ? 0 : dt, S.still); S.front = p <= w0 ? -9 : -1.5 + 90 * Math.pow(x, 2.25) + (p >= w0 + w1 ? 999 : 0);
  { const w = folk.walkers[0]; S.pace = clamp(Math.abs(w.v) / 1.1) * w.there * (1 - w.stand); if (dt > 0 && !S.still) footfall(); }
  const c = S.cam = camera(p), away = Math.hypot(c.eye[0] - STOP[0], c.eye[2] - STOP[1]), felt0 = Math.max(memory.of('swing'), memory.of('scarf'), memory.of('path'), memory.of('prints')); S.winter = smooth(away - 9, away + 8, S.front); S.mood = S.winter * (1 - end * .97) * (1 - felt0 * .22); const gust = 4 * S.winter * (1 - S.winter);
  const k = S.still ? 0 : dt, g = Math.max(S.mood, gust), sw = C['snow.wind'], sp = C['snow.speed'], bl = (S.blow || 0) * 3.2, vel = [mix(.05, (.30 + gust * 2.2) * sw, g) + bl * .83, -mix(.04, (.86 + gust * .8) * sp, S.mood) + bl * .10, mix(.04, (.22 + gust * 1.6) * sw, g) + bl * .56]; vel.forEach((v, i) => { S.fall[i] += v * k; });
  const two = W / H < .8, t = scene.titles[two ? 1 : 0], dist = 10.9, room = 2 * Math.tan(lens(42) / 2) * dist * W / H; const size = Math.min(two ? 9 : 2.55, room * (two ? .80 : .66) / t.wide);
  const up = c.el, high = smooth(48, 80, up), warm = smooth(-1, 5, S.thaw) * S.winter;
  const windy = (S.still ? .4 : .55 + gust * 2.1 + S.mood * .15) * C['forest.wind'] + (S.blow || 0) * 1.5, warmth = C['look.warm'], felt = hands.show(dt, windy * .55 + S.mood * .1), her = Math.max(known(p), end, memory.of('prints')), me = Math.max(known(p), smooth(.596, .618, p)) * (1 - Math.max(memory.of('swing'), memory.of('scarf'), memory.of('heart'), memory.of('path')));
  const shown = C['steps.shadow'] > 0, people = S.walkers = shown ? folk.pose({ solid: [me, her], alone: Math.max(0, smooth(.5, .6, p) - beside), t: S.time, wind: windy * .5, still: S.still, pick: pick(p), give: give(p), others: company(p) }) : null;
  const on = Math.max(together(p), memory.of('swing')), sitter = C['thing.sitter'] ? folk.sit({ len: scene.swing.len, k: on, lean: S.still ? .2 : S.omega * .75, t: S.time }) : null;
  // sunlight goes along with the two of you. Afterwards a little of it lies where there is something to hold on to
  const sun = C['steps.light'] * (1 - S.winter) * smooth(.02, .08, p) * (1 - smooth(.51, .57, p)), lamp = S.lamp, breath = S.still ? 1 : .78 + .22 * Math.sin(S.time * 1.5), light = lamp && S.winter > .3 ? lamp.v * .62 * breath * C['hold.light'] : 0, felt1 = memory.id && memory.id !== 'end' && memory.id !== 'here' ? memory.of(memory.id) : 0, pool = felt1 > .01 && S.winter > .3 && people ? [people.at[0], people.at[2], 2.9, felt1 * .92] : sun > .01 && people ? [people.at[0], people.at[2], 2.7, sun] : light > .01 ? [lamp.s.q[0], lamp.s.q[2], lamp.s.id === 'end' ? 3.4 : lamp.s.id === 'path' ? 1.25 : .95, light] : null;
  const den = S.still ? Math.max(dens, .6) : dens; scene.render({ mark: S.mark, nth: S.nth, ...c, ...felt, dt, folk: people, shadow: C['steps.shadow'], pool, sitter, posy: flowers(p, people), warmAt: S.warmAt, burn, burnK, wool: WOOL, green: GREEN, autumn: AUTUMN, sunTint: [1 + warmth * .22, 1, 1 - warmth * .26], heart: C['thing.heart'], animals: C['steps.animals'], keep: [mix(5.5, 9, S.mood), S.mood > .5 ? C['touch.keep'] : 9], fill: C['steps.fill'] * smooth(.60, .96, p) * (1 - Math.max(memory.of('path'), end)), deep: C['steps.depth'], grown: smooth(.834, .888, p), flake: C['snow.size'], crystals: C['snow.crystals'], lit: S.lit ? [S.lit.who, S.lit.from, S.lit.t, smooth(5, 3.6, S.lit.t)] : null, look: { sharp: C['look.sharp'], colour: C['look.colour'], contrast: C['look.contrast'], glow: C['look.glow'], grain: C['look.grain'], edge: C['look.edge'] }, time: S.time, open: S.paint, front: S.front, thaw: S.thaw, mood: S.mood, gust: windy, theta: S.theta, twist: S.twist, bow: S.omega * -.045, cap: S.cap * smooth(.55, 1, S.winter) * (1 - smooth(-.6, 2.2, S.thaw)), fall: S.fall, vel, puffs: S.puffs, still: S.still, jumped: Math.abs(p - (S.was ?? p)) > .02,
    walk: S.walk, dens: den * mix(1, 2.2, smooth(30, 75, up)), reach: mix(1, 1.6, smooth(30, 70, up)) * clamp(den, .6, 1), flakes: Math.round(mix(3600, 17000, q) * (S.still ? .8 : 1) * (S.winter > .02 ? C['snow.amount'] : 1) * (1 - end * .7)), fog: mix(mix(.0100, .0115, S.mood), .0022, smooth(18, 64, up)) * mix(1.9, 1, smooth(.1, 1, S.paint)) * C['look.mist'], dim: S.dim, high, exp: mix(mix(1.35, 1.25, S.mood), 1.02, warm * .5) * mix(1, .92, high) * C['look.bright'], soft: q > .4 && !high && C['look.blur'] > .02 ? mix(1.1, 1.4, smooth(9, 6, c.far)) * C['look.blur'] : 0, focus: clamp(c.far, 4.4, 10),
    grad: (two ? .46 : .22) * (1 - smooth(.032, .085, p)),
    title: { two, at: [two ? 1.55 : .86, two ? 6.0 + size * .60 : 4.75, 22.4, size], turn: .10, write: clamp((S.paint - .50) / .50) * 1.02, gone: smooth(.030, .088, p) * 1.05 } }); S.was = p;
}
// how far along the path the footprints have been made. The two walk ahead of you, stop for a flower, stop at the swing, and later one goes on
const TURN = along(STOP[1]), GO = [[0, 25], [.06, 20.4], [.115, 17.0], [.170, 14.95], [.268, 14.55], [.316, 6.2], [.345, STOP[1]], [.812, STOP[1]], [.850, -4], [.880, -11], [.935, -17], [.966, -26], [1, -26]].map(([p, z], i) => [p, along(z) + (i === 12 ? 2 : i === 6 || i === 7 ? .34 : 0)]), trek = spline(GO), walkA = p => trek(p)[0];
const steps = () => folkSteps ||= scene.feet.filter(f => !f.kind && f.walk).sort((a, b) => a.s - b.s); let folkSteps = null;
// a foot comes down: a little dust in the summer, a little snow in the winter, and a soft knock if sound is on
function footfall() {
  for (const w of folk.walkers) { const from = w.heard ?? w.s, to = w.heard = w.s; if (to <= from || to - from > .5 || w.there < .5 || (w.who ? S.p > .35 && !memory.active : S.p > .35 && S.p < .59)) continue; for (const f of steps()) { if (f.who !== w.who || f.s <= from || f.s > to) continue; const snow = S.mood > .6; sound.step(f.who, snow, clamp(1.2 - S.pace * .3)); if (!C['steps.puffs']) continue;
    for (let i = 0; i < (snow ? 9 : 6); i++) { const a = Math.random() * 6.283, v = .15 + Math.random() * .5; S.puffs.push({ x: f.x + Math.cos(a) * .10, y: f.y + (snow ? .16 : .03), z: f.z + Math.sin(a) * .14, vx: Math.cos(a) * v, vy: snow ? .45 + Math.random() * .8 : .25 + Math.random() * .35, vz: Math.sin(a) * v, r: snow ? .004 + Math.random() ** 3 * .022 : .012 + Math.random() * .035, a: 1, k: snow ? 1 : .13, c: snow ? null : [.62, .47, .33], life: .45 + Math.random() * .45, y0: f.y - .02 }); } } }
}

// ---------- scrolling ----------
const room = () => root.scrollHeight - innerHeight, page = p => BEATS.reduce((b, x, i) => Math.abs(x - p) < Math.abs(BEATS[b] - p) ? i : b, 0), LAST = BEATS.length - 1;
// how far down the page a place in the story is. With motion off the page is short: one still picture after the other
const down = p => (S.still ? page(p) / LAST : p) * room(), read = () => { if (!glide) { const t = clamp(scrollY / Math.max(1, room())); S.to = S.still ? BEATS[Math.round(t * LAST)] : t; } wake(); };
// while the page moves by itself, the place is kept exactly, not in whole pixels
const carry = p => { S.to = clamp(p); scrollTo(0, down(p)); };
let glide = null; const stopGlide = () => { glide = null; root.classList.remove('watching'); };
// walk by itself, at a walking pace, all the way to the end; any scroll or key takes over again
function walkForMe() { const from = S.to > .97 ? 0 : S.to, T = C['steps.seconds'] * 1000 * (1 - from), t0 = performance.now(), a = .04; S.goal = null; scrollTo(0, down(from)); root.classList.add('watching'); glide = now => { const t = clamp((now - t0) / T), e = t < a ? t * t / (2 * a) : t > 1 - a ? 1 - a - (1 - t) ** 2 / (2 * a) : t - a / 2; carry(mix(from, 1, e / (1 - a))); if (t >= 1) stopGlide(); }; wake(); }
// to another place: a short way is walked, a long way is not. The forest goes dark for a breath, and you are there
function goTo(p, secs) { const from = S.to, to = p, t0 = performance.now(), T = (secs ?? clamp(Math.abs(p - S.to) * 30, 1.8, 6)) * 1000; if (S.still) { glide = null; S.to = BEATS[page(to)]; scrollTo(0, down(to)); wake(); return; } if (Math.abs(to - from) > .30) { cutTo(to); return; } glide = now => { const t = clamp((now - t0) / T), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; carry(mix(from, to, e)); if (t >= 1) glide = null; }; wake(); }
let cutting = 0; function cutTo(p, fresh = false) {
  if (cutting) return; stopGlide(); S.goal = null; root.classList.add('leaving'); wake();
  cutting = setTimeout(() => { memory.forget(); if (fresh) { hands.clear(); S.pushes = 0; S.cap = 1; S.lit = null; S.puffs = []; told = ''; S.paint = .36; } S.theta = S.omega = 0; S.to = S.p = p; S.v = 0; S.places = true; noteT = 0; scrollTo(0, down(p)); wake(); requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.remove('leaving'); cutting = 0; })); }, 620);
}
// once more, from the first evening
function again() { if (S.still) { hands.clear(); memory.forget(); told = ''; S.to = 0; scrollTo(0, 0); wake(); } else cutTo(0, true); $('said').textContent = 'Back at the beginning.'; document.activeElement?.blur(); }
addEventListener('scroll', read, { passive: true }); addEventListener('wheel', stopGlide, { passive: true }); addEventListener('touchmove', () => { if (!press?.drawing) stopGlide(); }, { passive: true });
const step = (d, here = (glide && S.goal) ?? S.to) => (d > 0 ? BEATS.find(b => b > here + .012) : [...BEATS].reverse().find(b => b < here - .012)) ?? (d > 0 ? 1 : 0), move = p => { stopGlide(); S.goal = p; goTo(p); };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select')) return; const btn = e.target.closest?.('button, a'), k = e.key; let to = null;
  if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(k) || (k === ' ' && !e.shiftKey && !btn)) to = step(1); else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(k) || (k === ' ' && e.shiftKey && !btn)) to = step(-1); else if (k === 'Home') to = 0; else if (k === 'End') to = 1;
  if (to !== null) { e.preventDefault(); move(to); }
});

// ---------- hands ----------
// A click or a tap touches one thing. Dragging draws: with a mouse in any direction, with a finger sideways, or in any direction after holding still for a moment.
let press = null, looked = 0, hovered = 0; const mine = e => !e.target.closest?.('button, a, input, textarea');
const over = k => { if (root.dataset.over !== k) root.dataset.over = k; };
addEventListener('pointerdown', e => {
  if (!ready || press || !mine(e) || (e.pointerType === 'mouse' && e.button)) return; press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType, drawing: false }; hands.hold(e.clientX, e.clientY);
  press.wait = setTimeout(() => { if (!press || press.drawing) return; press.held = true; if (press.type !== 'mouse') { press.drawing = true; hands.draw(press.x, press.y, true); } if (S.winter > .6) { const t = hands.find(press.x, press.y, press.type !== 'mouse'); if (t.kind === 'ground' || t.kind === 'step') { press.warm = true; memory.here(t.x, t.z); } } }, 340); // held still, the snow gives way under it
});
addEventListener('pointermove', e => {
  if (!ready) return; const mouse = e.pointerType === 'mouse', now = performance.now();
  if (press && e.pointerId === press.id) { const far = Math.hypot(e.clientX - press.x, e.clientY - press.y); if (!press.drawing && far > (mouse ? 5 : 12)) { if (!mouse && Math.abs(e.clientX - press.x) < Math.abs(e.clientY - press.y) * 1.1) { drop(); return; } press.drawing = true; clearTimeout(press.wait); hands.draw(press.x, press.y, !mouse); } if (press.warm && far > 14) { press.warm = false; memory.letGo(); } if (press.drawing) { for (const q of e.getCoalescedEvents?.().slice(-6) || [e]) hands.draw(q.clientX, q.clientY, !mouse); hands.air(e.clientX, e.clientY); S.touched ||= 1; root.classList.add('drawing'); } return; }
  if (!mouse) return; S.mx = e.clientX / W * 2 - 1; S.my = e.clientY / H * 2 - 1; hands.air(e.clientX, e.clientY); if (now - hovered > 40 && mine(e)) { hovered = now; hands.draw(e.clientX, e.clientY, false, true); } if (now - looked > 90 && mine(e)) { looked = now; over(hands.find(e.clientX, e.clientY).kind); } wake();
}, { passive: true });
const drop = () => { if (press) clearTimeout(press.wait); memory?.letGo(); press = null; hands?.release(); root.classList.remove('drawing'); };
addEventListener('pointerup', e => { if (!press || e.pointerId !== press.id) return; const p = press; drop(); if (!p.drawing || (p.held && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8)) hands.tap(e.clientX, e.clientY, p.type !== 'mouse'); });
addEventListener('pointercancel', drop); addEventListener('blur', drop);
document.addEventListener('touchmove', e => { if (press?.drawing && e.cancelable) e.preventDefault(); }, { passive: false }); document.addEventListener('dragstart', e => e.preventDefault()); document.addEventListener('contextmenu', e => { if (press) e.preventDefault(); });
// for the keyboard: touch whatever is in the middle of the picture
$('feel').addEventListener('click', e => { if (!ready) return; const w = Math.random() * .3 - .15; hands.tap(W * (.5 + w), H * (.62 + Math.random() * .16), true); });
// a few words beside what was touched, then nothing again
const note = $('note'), scrap = createVoice(note); let noteT = 0, noteIn = null, noteA = 0, noteO = 1;
function say(text, x, y, wait = 0) { noteIn = { text, x, y, wait }; }
function speakNote(dt) {
  if (noteIn && (noteIn.wait -= dt) <= 0) { const { text, x, y } = noteIn; noteIn = null; if (memory.busy && memory.k > .2 && memory.id !== 'here') return; $('said').textContent = plain(text); note.style.left = note.style.top = '0px'; scrap.set(text, Math.min(W - 40, 560)); scrap.measure(); scrap.pose(0); noteA = noteO = 0; const [l, t, r, b] = scrap.box, w = r - l, h = b - t, m = 20; let X = clamp(x + (x > W * .6 ? -w - 26 : 26), m, Math.max(m, W - w - m)), Y = clamp(y - h - 14, 74, H - h - 90);
    const taken = [...lines.filter(l => l.here).map(l => l.voice.box), ...[...document.querySelectorAll('.hint.show, .ends.show, .pages.show, .ember.on > span')].map(boxOf)], hits = Y => taken.some(r => X < r[2] + 14 && X + w > r[0] - 14 && Y < r[3] + 8 && Y + h > r[1] - 8); if (hits(Y)) { let best = null; for (let k = 0; k < 20; k++) { const q = 74 + k / 19 * (H - h - 150); if (!hits(q) && (best === null || Math.abs(q - y) < Math.abs(best - y))) best = q; } if (best !== null) Y = best; } note.style.left = X - l + 'px'; note.style.top = Y - t + 'px'; scrap.measure(); noteT = 4.2; }
  if (noteT > 0) noteT -= dt; [noteA, noteO] = turn(scrap, noteA, noteO, noteT > 0, dt);
}
const turn = (v, i, o, here, dt) => { if (o >= 1) return [i, 1]; if (S.still) { i = 1; o = here ? 0 : 1; } else if (here) i = Math.min(1, i + dt / 1.1); else o = Math.min(1, o + dt / .9); v.pose(i, o); return [i, o]; }, talking = () => noteO < 1;
$('watch').addEventListener('click', () => { walkForMe(); document.activeElement.blur(); }); $('again').addEventListener('click', again); $('next').addEventListener('click', () => move(step(1))); $('back').addEventListener('click', () => move(step(-1)));

// ---------- two rows of steps at the foot of the page: one of them ends ----------
const dots = []; { const svg = $('trail'), N = 26, end = 18, ns = 'http://www.w3.org/2000/svg'; svg.setAttribute('viewBox', `0 0 ${N * 7} 14`); for (const who of [0, 1]) for (let i = 0; i < N; i++) if (!who || i < end) { const c = document.createElementNS(ns, 'ellipse'); c.setAttribute('cx', 3 + i * 7 + who * 2); c.setAttribute('cy', (who ? 10 : 3) + (i & 1 ? .9 : -.9)); c.setAttribute('rx', 1.9); c.setAttribute('ry', 1.05); svg.append(c); dots.push([c, i / (N - 1)]); } }
let walked = -1; const mark = p => { const k = Math.floor(p * 25 + .5); if (k === walked) return; walked = k; for (const [c, t] of dots) c.classList.toggle('on', t * 25 <= k); $('trail').classList.toggle('show', p > .02); };

// ---------- switches ----------
sound = createSound(); $('sound').addEventListener('click', () => { const on = sound.toggle(); $('sound').setAttribute('aria-pressed', on); $('sound').querySelector('b').textContent = on ? 'on' : 'off'; });
// With motion off nothing travels. The story is ten still pictures, and one dissolves into the next
const before = $('before'), brush = before.getContext('2d', { alpha: false });
function snap() { // keep what is on the screen now, lay it over the forest, and let it fade
  if (!ready) return; follow(S.p, 0); before.width = canvas.width; before.height = canvas.height; brush.drawImage(canvas, 0, 0); before.style.transition = 'none'; before.style.opacity = 1; before.offsetWidth; before.style.transition = ''; before.style.opacity = 0; S.redo = true; wake(); setTimeout(() => { S.redo = false; }, 60);
}
const setStill = v => { if (v === S.still) return; const p = S.to; stopGlide(); if (ready && v) snap(); S.still = v; memory?.forget(); root.classList.toggle('still', v); document.body.style.height = v ? `${100 + LAST * 60}vh` : ''; $('still').setAttribute('aria-pressed', v); $('still').querySelector('b').textContent = v ? 'off' : 'on'; S.theta = S.omega = 0; S.puffs = []; S.v = 0; if (v) { S.paint = Math.max(S.paint, 1); S.p = S.to = S.shown = BEATS[page(p)]; S.places = true; } else S.to = S.p; scrollTo(0, down(S.to)); if (ready) layout(); requestAnimationFrame(() => { lay(); S.nth = 0; wake(); }); wake(); };
$('still').addEventListener('click', () => setStill(!S.still));
// how fine the picture is: what somebody picks here is kept for next time
const sizes = $('sizes'), offer = on => { sizes.classList.toggle('show', on); $('picture').setAttribute('aria-expanded', on); };
$('picture').addEventListener('click', () => offer(!sizes.classList.contains('show')));
sizes.addEventListener('click', e => { const v = e.target.dataset?.size; if (!v) return; chosen = v; try { localStorage.setItem(KEPT, v); } catch { /* then only for this visit */ } if (!ready) return; beat.trust = 3; beat.tried = -99; beat.held = beat.easy = 0; if (!scene.weak) setLevel(0); setSize(v); offer(false); $('picture').focus({ preventScroll: true }); S.redo = true; wake(); requestAnimationFrame(() => { S.redo = false; }); });
addEventListener('pointerdown', e => { if (!e.target.closest?.('.picture')) offer(false); }); $('picture').parentElement.addEventListener('focusout', e => { if (e.relatedTarget && !e.relatedTarget.closest('.picture')) offer(false); });
$('picture').parentElement.addEventListener('keydown', e => { if (e.key === 'Escape' && sizes.classList.contains('show')) { e.stopPropagation(); offer(false); $('picture').focus(); } }); matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', e => setStill(e.matches));

// ---------- the clock ----------
// The screen has its own beat. Pictures are drawn on every beat, or on every second or third one, but always evenly: sixty to ninety a second.
// The next is only begun when the graphics chip has finished the one before the last (or the last one, on built-in graphics). That is what keeps the walk from
// stuttering. Real windows hear that a picture is finished a few beats late, so waiting for the last one made strong cards look slow.
const beat = { T: 16.7, gaps: [], n: 1, count: 0, late: 0, drawn: 0, last: 0, slower: 0, easy: 0, held: 0, costs: 0, wait: 4, trust: 3, tried: -99, ahead: 2 };
const LEVELS = [[1, 1], [.92, 1], [.85, .95], [.78, .9], [.71, .8], [.65, .7], [.59, .62], [.54, .52], [.49, .44], [.45, .36], [.41, .30]]; let level = 0, best = 0, calm = 0;
const every = () => { let n = 1; while (n * beat.T < (scene?.weak ? 16 : 11) && (n + 1) * beat.T < (scene?.weak ? 18.6 : 17.4)) n++; return n; }, budget = () => beat.n * beat.T;
function setLevel(l) { level = Math.min(LEVELS.length - 1, Math.max(0, l)); const [s, d] = LEVELS[level], same = s === scale; scale = s; dens = d; if (!same) layout(); }
function setSize(v) { size = v; $('picture').querySelector('b').textContent = { low: 'Low', hd: 'HD', '2k': '2K' }[v]; for (const b of $('sizes').children) b.setAttribute('aria-pressed', b.dataset.size === v); if (scene) layout(); }
function steady() { // twice a second: is there time to spare, or not enough?
  if (Q.has('q') || S.still) return; const late = beat.late / Math.max(1, beat.drawn), measured = scene.costs > beat.costs + 3; beat.costs = scene.costs; const load = measured ? scene.cost / budget() : late > .2 ? 1.1 : .75; beat.late = beat.drawn = 0;
  if (load > .97 || late > .30) { beat.easy = 0; calm = -2; if (++beat.held >= 2) { beat.held = 0; if (S.time - beat.tried < 9) beat.trust = Math.min(120, beat.trust * 3); beat.tried = -99;
      if (!chosen && !scene.weak && size !== 'low' && level >= (size === '2k' ? 5 : 8)) { setLevel(level - 2); setSize(size === '2k' ? 'hd' : 'low'); } else if (level < LEVELS.length - 1) setLevel(level + (load > 1.35 ? 2 : 1)); else if (beat.slower < 3) { beat.slower++; beat.n = every() + beat.slower; beat.wait = Math.min(40, beat.wait * 2); } } }
  else { beat.held = 0; const quicker = beat.slower && measured && scene.cost < (beat.n - 1) * beat.T * .93 && late < .06; // a slower rhythm is only for as long as it is needed
    if (quicker) { if (++beat.easy >= beat.wait) { beat.easy = 0; beat.slower--; beat.n = every() + beat.slower; } } else if (!scene.weak) { const finer = !chosen && !touch && { low: 'hd', hd: '2k' }[size]; if ((level || finer) && !beat.slower && load < .80 && late < .06) { if (++beat.easy >= beat.trust) { beat.easy = 0; beat.tried = S.time; if (level) setLevel(level - 1); else { setLevel(2); setSize(finer); } } } else beat.easy = 0; } // a graphics card slows itself down when it has little to do, so its speed only shows by trying
    else if (!beat.slower && load < .52 && late < .06) { if (++beat.easy >= (load < .36 ? 4 : 9)) { beat.easy = 0; if (level > best) setLevel(level - 1); else if (best > 0 && load < .60 && ++calm >= 2) { calm = 0; best--; setLevel(level - 1); } } } else beat.easy = 0; }
}
let running = false; const wake = () => { if (!running && ready && !document.hidden) { running = true; last = beat.last = performance.now(); beat.count = 99; requestAnimationFrame(tick); } };
function tick(now) {
  { const g = now - beat.last; beat.last = now; if (g > 2 && g < 60) { beat.gaps.push(g); if (beat.gaps.length > 45) { const s = beat.gaps.sort((a, b) => a - b); beat.T = s[11]; beat.gaps = []; beat.n = every() + beat.slower; } } beat.count++; }
  if (beat.count < beat.n) { requestAnimationFrame(tick); return; } if (!scene.free(beat.ahead) && beat.count < beat.n + 12) { if (beat.count === beat.n) beat.late++; requestAnimationFrame(tick); return; } beat.count = 0; S.at = now; if (++beat.drawn >= 40) steady();
  const raw = Math.max(0, (now - last) / 1000), dt = Math.min(.05, raw); last = now; if (glide) glide(now);
  if (!S.still) S.time += dt; S.paint = Math.min(1, S.paint + dt / 4.2); S.sx += (S.mx - S.sx) * (1 - Math.exp(-dt * 1.8)); S.sy += (S.my - S.sy) * (1 - Math.exp(-dt * 1.8)); if (S.still || touch) S.sx = S.sy = 0; if (press && S.held0 === undefined) S.held0 = 1;
  let p; if (S.still) { const want = BEATS[page(S.to)]; if (S.shown !== want || S.redo) S.nth = 0; if (S.shown !== want) { snap(); memory.forget(); S.shown = want; S.places = true; } p = S.p = S.shown; } else { const k = 6, x = S.p - S.to, e = Math.exp(-k * dt), t = ((S.v || 0) + k * x) * dt, was = S.p; let to = S.to + (x + t) * e; S.v = (S.v - k * t) * e; const v = dt > 0 ? (to - was) / dt : 0, most = .20; if (Math.abs(v) > most) { S.v = Math.sign(v) * most; to = was + S.v * dt; } S.p = Math.abs(S.to - to) < 1e-6 && Math.abs(S.v) < 1e-6 ? S.to : to; p = S.p; }
  memory.step(dt); physics(dt); hands.step(dt); speak(p); speakNote(dt); shades(dt); follow(p, dt); memory.place(p); mark(p); sound.follow({ mood: S.winter, thaw: memory.k, p, paint: S.paint });
  const start = p < .015 && S.paint > .93 && !S.still; show('hint', start, 'watch'); show('ends', p > .984 && !(memory.active && memory.id === 'end'), 'again', 'more'); if (S.still) { $('back').disabled = p <= 0; $('next').disabled = p >= 1; } show('pages', S.still);
  const quiet = S.still && S.shown === BEATS[page(S.to)] && !memory.busy && S.paint >= 1 && !hands.busy && !talking() && !noteIn && !S.redo; S.nth = quiet ? (S.nth || 0) + 1 : 0;
  if (document.hidden || (quiet && (!scene.many || S.nth > 23))) { running = false; return; } // a still picture sharpens itself over a few more
  requestAnimationFrame(tick);
}
const shownNow = {}; function show(id, on, ...tabs) { if (shownNow[id] === on) return; shownNow[id] = on; const e = $(id); e.box = null; e.classList.toggle('show', on); for (const t of tabs.map($)) { t.tabIndex = on ? 0 : -1; if (!on && document.activeElement === t) t.blur(); } }
document.addEventListener('visibilitychange', () => { sound.rest(document.hidden); wake(); });

// ---------- begin ----------
// Behind the curtain: draw the heaviest places of the walk once, see how long they take, and choose how fine the picture can be before anyone sees it.
async function tune() {
  const places = [.012, .02, .025, .24, .279, .358, .362, .365, .368, .372, .56, .612, .681, .787, .907, 1], look = p => { S.places = true; follow(p, 0); }, paint = S.paint; S.paint = 1; for (const p of places) { look(p); await scene.done(); }
  const time = async p => { look(p); await scene.done(); const t = performance.now(); for (let i = 0; i < 3; i++) look(p); await scene.done(); return (performance.now() - t) / 3; };
  if (!Q.has('q') && !scene.weak) { const t = performance.now(); while (performance.now() - t < 260) await time(1); // wake the card up before judging it
    const cost = async p => { await scene.spent(); const t = await time(p); return await scene.spent() || t; };
    for (let k = 0; k < 8; k++) { let worst = 0; for (const p of [.02, .56, 1]) worst = Math.max(worst, await cost(p)); const load = worst / budget(), to = level + (load > 2 ? 4 : load > 1.45 ? 3 : load > 1.1 ? 2 : 1); (S.tuned ||= []).push([size, level, +worst.toFixed(1)]); if (load < .88 || level >= LEVELS.length - 1) break; if (!chosen && size === '2k' && to > 4) { setLevel(to - 2); setSize('hd'); } else setLevel(to); } }
  else if (!Q.has('q')) for (let k = 0; k < 6; k++) { let worst = 0; for (const p of [.02, .56, 1]) worst = Math.max(worst, await time(p)); const load = worst / budget(); S.tuned = { worst, level }; if (load < .80 || level >= LEVELS.length - 1) break; setLevel(level + (load > 2 ? 4 : load > 1.45 ? 3 : load > 1.12 ? 2 : 1)); }
  S.paint = paint; S.places = true; S.was = undefined; S.fall = [0, 0, 0]; best = scene.weak ? level : 0;
}
function lay() { lines.forEach(write); for (const id of ['hint', 'ends', 'pages']) $(id).box = null; memory?.label(); memory?.fit(roomy()); }
async function begin() {
  Object.assign(C, Q.has('plain') ? {} : load()); const letters = Promise.race([Promise.all(['', 'italic '].map(i => document.fonts.load(i + '400 40px "Instrument Serif"', 'after you \u201c'))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]); W = innerWidth; H = innerHeight; dress();
  try { scene = await createScene(canvas, { q, fixed: Q.has('q'), words: C.title, letters, gather: !touch && !Q.has('whole') }); } catch (e) { console.error(e); }
  if (!scene) { root.classList.add('flat'); return; }
  await letters;
  { const g = []; let was = 0; await new Promise(r => { const f = t => { if (was) g.push(t - was); was = t; g.length > 13 ? r() : requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(r, 700); }); if (g.length > 5) beat.T = Math.min(34, g.sort((a, b) => a - b)[g.length >> 1]); beat.n = every(); }
  q = scene.q; beat.n = every(); if (scene.weak) { LEVELS.push([.37, .27], [.33, .24]); level = best = 8; [scale, dens] = LEVELS[level]; } // built-in graphics: start lighter, and gather each picture over several frames
  if (scene.weak) beat.ahead = 1; setSize(chosen || (scene.weak ? 'low' : touch ? 'hd' : '2k')); hands = createHands({ S, scene, C, size: () => [W, H], say, sound, wake }); folk = createFolk(scene.feet); memory = createMemory({ S, C, scene, sound, wake, size: () => [W, H], scarf: hands.scarf, snap }); S.remember = (id, key) => { const s = memory.SPOTS.find(s => s.id === id); if (!s || S.p < s.from || S.p > s.to) return false; memory.show(s, key); return true; }; layout(); lay(); root.classList.add('warming', 'warm'); const frames = n => Promise.race([new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f(); }), new Promise(r => setTimeout(r, 500))]); await tune(); await frames(8); root.classList.remove('warm'); await frames(2); root.classList.remove('warming');
  let later; addEventListener('resize', () => { layout(); read(); clearTimeout(later); later = setTimeout(() => { lay(); S.redo = true; wake(); requestAnimationFrame(() => { S.redo = false; }); }, 140); }); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; root.classList.add('flat'); }); canvas.addEventListener('webglcontextrestored', () => location.reload());
  ready = true; read(); S.p = S.to; S.places = true; if (matchMedia('(prefers-reduced-motion: reduce)').matches) setStill(true); if (Q.has('quick')) S.paint = 1; root.classList.add('ready'); wake();
}
// ---------- settings ----------
let WOOL, GREEN, AUTUMN, titled = null;
function dress() {
  lines.forEach(write); fill($('hint').querySelector('span'), C['small.hint']); for (const [id, k] of [['watch', 'walk'], ['again', 'again'], ['next', 'next'], ['back', 'back']]) fill($(id), C['small.' + k]); $('hint').box = $('ends').box = $('pages').box = null; memory?.label();
  const name = plain(C.title); document.querySelector('h1').textContent = name; document.title = (name ? name[0].toUpperCase() + name.slice(1) : 'After you') + ' · Merova'; root.style.setProperty('--snow', C['text.colour']); root.style.setProperty('--size', C['text.size']); WOOL = rgb(C['thing.wool']); GREEN = rgb(C['forest.green']); AUTUMN = rgb(C['forest.autumn']); sound.tune(C);
}
const change = (k, v) => { C[k] = v; dress(); if (k === 'title' && titled !== v) { titled = v; scene.setTitle(v || ' '); } S.redo = true; wake(); requestAnimationFrame(() => { S.redo = false; }); };
begin();
if (Q.has('debug')) window.after = { S, get folkAt() { return S.walkers?.at; }, get scene() { return scene; }, jump(p) { glide = null; S.to = S.p = S.still ? BEATS[page(p)] : p; scrollTo(0, down(p)); S.v = 0; S.places = true; }, beat, setSize, get memory() { return memory; }, burn, burnK, again, snap, get level() { return level; }, set level(l) { setLevel(l); }, coarse(l) { best = l; setLevel(l); }, folkWalk: () => folk.walkers, WALK, C, change, get hands() { return hands; }, walkForMe, set q(v) { q = v; }, get perf() { return { size, scale, dens, level, cost: scene.cost, ms: beat.n * beat.T, ...scene.stats, ...scene.counts }; } };
