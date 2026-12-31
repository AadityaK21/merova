// The two who walked here. Nobody is ever drawn: only the shadow they lay on the ground.
import { clamp, mix, smooth } from './gl.js';
import { height } from './world.js';
export const CAPS = 128; // most limbs that can be drawn at once

// a round-ended piece of a body: from here, this thick, to there, that thick
const limbs = () => { const a = new Float32Array(CAPS * 8); let n = 0; return { a, get n() { return n; }, add(p, r, q, s) { if (n < CAPS) { a.set([p[0], p[1], p[2], r, q[0], q[1], q[2], s], n * 8); n++; } }, clear() { n = 0; } }; };
// a knee or an elbow: the place that is l from one end and m from the other, bent towards d
const joint = (a, b, l, m, d) => { const v = [0, 1, 2].map(i => b[i] - a[i]), D = clamp(Math.hypot(...v), .05, l + m - 1e-4), k = (l * l - m * m + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l * l - k * k)), u = v.map(x => x / D), e = d[0] * u[0] + d[1] * u[1] + d[2] * u[2], w = d.map((x, i) => x - e * u[i]), W = Math.hypot(...w) || 1; return a.map((x, i) => x + u[i] * k + w[i] / W * h); };
// no further apart than a limb is long
const reach = (a, b, l) => { const D = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return D <= l ? b : a.map((x, i) => x + (b[i] - x) * l / D); };

export function createFolk(feet) {
  const lists = [0, 1].map(w => feet.filter(f => f.who === w && f.walk).sort((a, b) => a.s - b.s)), body = limbs(), seat = limbs();
  const under = (who, s) => { const L = lists[who]; let i = 0, j = L.length - 1; while (i < j) { const m = i + j + 1 >> 1; if (L[m].s <= s) i = m; else j = m - 1; } return i; };

  // ---------- walking ----------
  // Each walks at a human pace towards where the story has got to, finishes the step they are in, brings the other foot up, and stands.
  // If the story runs ahead of any walk, the shadow lets go, and is found again further on.
  const QUICK = 2.7, walkers = [0, 1].map(who => ({ who, s: null, v: 0, there: 1, stand: 1, trace: 0, seenS: 0, idle: 9 }));
  const plant = (w, aim) => { const L = lists[w.who], i = under(w.who, w.s + .02), here = L[i].s, next = L[i + 1]; if (w.s - here < .05) return here; return next && next.s <= aim + .9 && (w.v >= -.05) ? next.s : here; };
  function stride(w, aim, dt, still) {
    const L = lists[w.who], last = L.at(-1).s; aim = clamp(aim, L[0].s, last); w.pace = w.pace ?? 0; const was = w.aim ?? aim; w.aim = aim;
    if (w.s === null || still || dt <= 0) { w.s = L[under(w.who, aim + .01)].s; w.v = 0; w.there = 1; w.stand = 1; w.trace = w.s; w.pace = 0; return; }
    w.pace += (Math.abs(aim - was) / dt - w.pace) * (1 - Math.exp(-dt * 6)); const going = w.pace > .10 || Math.abs(aim - w.s) > .75, to = going ? aim : plant(w, aim), far = to - w.s;
    // a spring with no bounce, held to a walking pace
    const k = 5.5, x = -far, e = Math.exp(-k * dt), t = (w.v + k * x) * dt; let s = to + (x + t) * e; w.v = (w.v - k * t) * e; const v = clamp((s - w.s) / dt, -QUICK, QUICK); if (Math.abs(v) >= QUICK - .01) { s = w.s + v * dt; w.v = v; } w.s = s;
    if (!going && Math.abs(to - w.s) < .004 && Math.abs(w.v) < .03) { w.s = to; w.v = 0; w.idle += dt; } else w.idle = 0;
    const lost = Math.abs(aim - w.s) > 3.2; w.there = clamp(w.there + (lost || w.gone ? -dt * 4.5 : dt * 2.4)); if (lost) w.gone = true; if (w.gone && w.there <= 0) { w.gone = false; w.s = L[under(w.who, aim + .01)].s; w.v = 0; w.idle = 1; w.stand = 1; }
    w.stand = clamp(w.stand + (w.idle > .10 ? dt * 1.7 : -dt * 3.2));
    // the prints: pressed by the foot that lands on them; if nobody is there to be seen, they simply go on
    const T = w.there > .3 && !w.gone ? w.s : aim, d = T - w.trace; w.trace = Math.abs(d) < .7 && w.there > .3 ? T : w.trace + clamp(d, -16 * dt, 16 * dt);
  }

  function gait(w) { // where the feet are at this point of the walk: always exactly on the prints
    const L = lists[w.who], i = under(w.who, w.s + .001), b = L[i], c = L[i + 1] || b, u = c === b ? 0 : clamp((w.s - b.s) / Math.max(.01, c.s - b.s)), st = w.who && c === b ? 1 : smooth(0, 1, w.stand) * (1 - u), fix = f => f.a + (f.side ? .13 : -.13), turnTo = (p, q) => Math.atan2(Math.sin(q - p), Math.cos(q - p));
    let a = L[i - 1] || b; const hb = fix(b), h = hb + turnTo(hb, fix(c)) * smooth(0, 1, u), sg = b.side ? 1 : -1; // standing still, the foot behind comes up beside the other
    const beside = [b.x + Math.cos(hb) * .21 * sg + Math.sin(hb) * -.05, 0, b.z - Math.sin(hb) * .21 * sg + Math.cos(hb) * -.05]; beside[1] = height(beside[0], beside[2]);
    const A = [mix(a.x, beside[0], st), mix(a.y, beside[1], st) + Math.sin(Math.PI * st) * .035, mix(a.z, beside[2], st)];
    // for a tenth of the step both feet are down; then the heel comes up, the foot passes close by the other, and the heel lands first
    const f = clamp((u - .10) / .84), e = f * f * (3 - 2 * f), lift = Math.pow(Math.sin(Math.PI * Math.pow(f, .82)), 1.25) * .115, bend = f <= 0 || f >= 1 ? 0 : mix(-.62 * Math.sin(Math.PI * Math.min(1, f * 1.9)), .34, smooth(.42, .92, f)) * (1 - smooth(.94, 1, f)), heel = u < .10 ? 0 : 0;
    const k = Math.sin(Math.PI * f) * .035 * -sg, up = [mix(A[0], c.x, e) + Math.cos(h) * -k, mix(A[1], c.y, e) + lift, mix(A[2], c.z, e) - Math.sin(h) * -k];
    // the foot left behind stands on its toes just before it goes
    const off = smooth(.72, 1, u), down = [b.x, b.y, b.z], mid = [mix((A[0] + b.x) / 2, (b.x + c.x) / 2, u), 0, mix((A[2] + b.z) / 2, (b.z + c.z) / 2, u)];
    const S = { at: down, tip: -.34 * off * (c === b ? 0 : 1) }, M = { at: up, tip: bend + heel };
    return { L: b.side ? M : S, R: b.side ? S : M, mid, h, u, st, side: b.side, moving: c !== b };
  }

  const palm = [[null, null], [null, null]];
  // standing somewhere, facing somewhere: one foot a little in front if there is something to push
  const stand = (x, z, h, front = 0) => { const R = [-Math.cos(h), Math.sin(h)], F = [Math.sin(h), Math.cos(h)], foot = (s, d) => { const X = x + R[0] * s * .105 + F[0] * d, Z = z + R[1] * s * .105 + F[1] * d; return { at: [X, height(X, Z), Z], tip: d < 0 ? -.20 : 0 }; }; return { L: foot(-1, front), R: foot(1, -front), mid: [x, 0, z], h, u: 0, st: 1, side: 0, moving: false }; };
  function person(g, { size: z = 1, bow = 0, alone = 0, t = 0, her = false, wind = 0, hold = null, hands = null, crouch = 0, breathe = 0 }) {
    const F = [Math.sin(g.h), 0, Math.cos(g.h)], R = [-Math.cos(g.h), 0, Math.sin(g.h)], at = (o, x, y, d) => [o[0] + R[0] * x + F[0] * d, o[1] + y, o[2] + R[2] * x + F[2] * d], add = (p, r, q, s) => body.add(p, r * z, q, s * z), y = Math.min(height(g.mid[0], g.mid[2]), Math.min(g.L.at[1], g.R.at[1]) + .05), step = g.moving ? 1 - g.st : 0;
    // the weight goes over the foot that is down; the hips are highest as the legs pass
    const over = (g.side ? 1 : -1) * Math.sin(Math.PI * g.u) * .022 * step, rise = -Math.cos(g.u * Math.PI * 2) * .017 * step, sigh = Math.sin(breathe * 1.4) * .005, lean = (.035 * step + bow * .07 + crouch * .17) * z, swing = Math.cos(g.u * Math.PI) * (g.side ? 1 : -1) * step, twist = swing * .035;
    const hip = [g.mid[0] + R[0] * over + F[0] * -.01, y + (.915 + rise - bow * .015 - crouch * .50) * z, g.mid[2] + R[2] * over + F[2] * -.01], waist = at(hip, 0, .19 * z, lean * .45), chest = at(hip, 0, .43 * z + sigh, lean), neck = at(chest, 0, .135 * z, .015 + bow * .05), head = at(neck, 0, .135 * z - bow * .035, .025 + bow * .075);
    // a coat that hangs open below the knee's height, following the legs a little behind
    const hem = her ? .40 : .27, flare = her ? .175 : .150, back = -swing * 0 - .02 * step;
    add(chest, .142, waist, her ? .112 : .130); add(waist, her ? .112 : .130, hip, .145); for (const s of [-1, 1]) add(at(hip, s * .055 * z, 0, 0), .120, at(hip, s * (flare - .075) * z, -hem * z, back + s * swing * .05), flare * .62);
    for (const s of [-1, 1]) add(at(chest, 0, .055 * z, 0), .100, at(chest, s * .145 * z, .052 * z, s * twist), .072);
    add(at(neck, 0, -.03 * z, -.01), .062, neck, .052); add(at(neck, 0, .05 * z, .01), .050, head, .088); add(head, .095, at(head, 0, .055 * z, -.012), .098);
    if (her) { // long hair, and the end of a scarf that the wind takes
      const w = wind * .10; let p = at(head, 0, .03 * z, -.045); for (let i = 0; i < 4; i++) { const q = [p[0] - F[0] * .018 + .83 * w * (.3 + i * .25) + Math.sin(t * 1.9 + i * .9) * .006 * (i + 1), p[1] - .085, p[2] - F[2] * .018 + .56 * w * (.3 + i * .25)]; add(p, .098 - i * .012, q, .086 - i * .014); p = q; }
      p = at(neck, .05, -.02, -.09); for (let i = 0; i < 4; i++) { const q = [p[0] - F[0] * .05 + .83 * wind * .12 + Math.sin(t * 2.6 + i) * .015, p[1] - .085 + wind * .035 + Math.sin(t * 3.3 + i * 1.4) * .012, p[2] - F[2] * .05 + .56 * wind * .12]; add(p, .036, q, .038); p = q; }
    } else { add(at(head, -.05, .075 * z, -.035), .070, at(head, .045, .085 * z, -.01), .068); add(at(neck, -.075 * z, -.045 * z, -.02), .050, at(neck, .075 * z, -.045 * z, -.02), .050); } // short hair, and a collar turned up
    for (const [f, s] of [[g.L, -1], [g.R, 1]]) { // hip, knee, ankle, foot
      const ct = Math.cos(f.tip), sn = Math.sin(f.tip), sole = f.at, pivot = f.tip < 0 ? .10 : -.07, foot = (d, h) => at(sole, 0, (d - pivot) * sn + h * ct, pivot + (d - pivot) * ct - h * sn), root = at(hip, s * .088 * z, -.03 * z, 0), ankle = reach(root, foot(-.045, .085), .872 * z), knee = joint(root, ankle, .445 * z, .43 * z, [F[0] + R[0] * s * .10, .12, F[2] + R[2] * s * .10]);
      add(root, .086, knee, .058); add(knee, .057, ankle, .042); add(foot(-.075, .035), .036, foot(.03, .040), .040); add(foot(.03, .040), .040, foot(.145, .022), .026);
    }
    for (const s of [-1, 1]) { // the arms go against the legs; one of them may be holding a hand
      const sh = at(chest, s * .185 * z, .045 * z, s * twist), sw = -s * swing * (.36 - alone * .24), pocket = alone * .85, hang = at(sh, s * (.055 - pocket * .07), -.53 * z * Math.cos(sw) + pocket * .10, .06 + Math.sin(sw) * .50 + pocket * .10), want = hands?.[s] ?? (hold && hold[0] === s ? hold[1] : hang), w = reach(sh, want, .555 * z), e = joint(sh, w, .285 * z, .275 * z, [-F[0] + R[0] * s * .35, -.15, -F[2] + R[2] * s * .35]);
      palm[her ? 1 : 0][s < 0 ? 0 : 1] = w; add(sh, .062, e, .047); add(e, .045, w, .033); add(w, .034, [w[0] + (w[0] - e[0]) * .22, w[1] + (w[1] - e[1]) * .22, w[2] + (w[2] - e[2]) * .22], .028);
    }
  }
  return {
    walkers,
    // forget how they were walking: they are simply here
    place() { for (const w of walkers) w.s = null; },
    walk(aims, dt, still) { walkers.forEach((w, i) => stride(w, aims[i], dt, still)); return walkers.map(w => w.trace); },
    // me and you: how solid each is, whether hands are held
    // others: more of the two, somewhere else, at some other time: { at, face, front, k, her, ...how they stand }
    pose({ solid, alone, t, wind, still, pick = 0, give = 0, others = [] }) {
      body.clear(); const [m, n] = walkers, a = gait(m), b = gait(n), T = still ? 0 : t, k = [solid[0] * m.there, solid[1] * n.there], apart = Math.hypot(a.mid[0] - b.mid[0], a.mid[2] - b.mid[2]); let hold = null, parts = [];
      if (k[1] > .01 && alone < .5 && apart < 1.25) { const h = a.h, sw = Math.sin((a.u + (a.side ? 1 : 0)) * Math.PI) * .09 * (1 - a.st), x = (a.mid[0] + b.mid[0]) / 2, z = (a.mid[2] + b.mid[2]) / 2; hold = [x + Math.sin(h) * sw, height(x, z) + .79 + Math.abs(sw) * .25, z + Math.cos(h) * sw]; }
      // you bend down for a flower, and hold it out to me
      let reach = null; if (pick > 0 || give > 0) { hold = null; const f = [Math.sin(b.h), Math.cos(b.h)], r = [-Math.cos(b.h), Math.sin(b.h)], X = b.mid[0], Z = b.mid[2], y = height(X, Z), low = [X + r[0] * .46 + f[0] * .34, y + .13, Z + r[1] * .46 + f[1] * .34], mine = [X + r[0] * -.40 + f[0] * .30, y + 1.10, Z + r[1] * -.40 + f[1] * .30], e = smooth(0, 1, give); reach = [mix(low[0], mine[0], e), mix(low[1], mine[1], e) + Math.sin(e * Math.PI) * .10, mix(low[2], mine[2], e)]; }
      if (k[0] > .01) { person(a, { size: 1.03, bow: .10 + alone * .75, alone, t: T, breathe: T, hold: hold && [1, hold] }); parts.push([0, body.n, k[0]]); }
      if (k[1] > .01) { const from = body.n; person(b, { size: .95, bow: .08 + pick * .9, crouch: pick, t: T + 2, breathe: T * 1.1 + 1, wind, her: true, hold: hold && [-1, hold], hands: reach && (give > .02 ? { [-1]: reach } : { 1: reach }) }); parts.push([from, body.n - from, k[1]]); }
      const mine = [...palm[0]], here = [[a.mid, k[0]], [b.mid, k[1]]]; for (const o of others) { if (o.k < .01) continue; const from = body.n; person(stand(o.at[0], o.at[1], o.face, o.front), { size: o.her ? .95 : 1.03, bow: .1, t: T + (o.her ? 2 : 0), breathe: T, wind, ...o }); parts.push([from, body.n - from, o.k]); here.push([[o.at[0], 0, o.at[1]], o.k]); }
      const all = here.reduce((n, h) => n + (h[1] > .01 ? h[1] : 0), 0), c = [0, 2].map(i => all ? here.reduce((n, h) => n + (h[1] > .01 ? h[0][i] * h[1] : 0), 0) / all : 0); return { a: body.a, n: body.n, parts, at: [c[0], height(c[0], c[1]) + .85, c[1]], hand: k[1] > .01 && reach ? reach : null, palm: k[0] > .01 ? mine[0] : null, there: k };
    },
    // someone on the swing: x along the seat, y up from the bough, z the way it faces
    sit({ len, k, lean, t }) {
      seat.clear(); if (k < .01) return { a: seat.a, n: 0 }; const y = -len, B = .10 - lean * .35, hip = [0, y + .13, -.03], chest = [0, y + .50, -.05 - B], head = [0, y + .78, -.06 - B * 1.25], legs = .30 + lean * .55, S = seat.add;
      S(hip, .145, chest, .140); S([-.12, y + .55, -.05 - B], .072, [.12, y + .55, -.05 - B], .072); S([0, y + .62, -.05 - B * 1.1], .055, head, .092); S(head, .098, [0, y + .83, -.07 - B * 1.3], .096);
      { let p = [0, y + .82, -.10 - B * 1.3]; for (let i = 0; i < 4; i++) { const q = [p[0] + .012 * Math.sin(t * 1.7 + i), p[1] - .085, p[2] - .03 - Math.max(0, lean) * .12]; S(p, .094 - i * .012, q, .082 - i * .012); p = q; } }
      for (const s of [-1, 1]) { const kn = [s * .10, y + .12, .40], an = [s * .095, y + .12 - Math.cos(legs) * .42, .40 + Math.sin(legs) * .42]; S([s * .085, y + .13, .02], .088, kn, .062); S(kn, .060, an, .046); S(an, .042, [s * .095, an[1] - .02 + Math.sin(legs) * .03, an[2] + .15], .034); const sh = [s * .19, y + .53, -.05 - B], w = [s * .295, y + .58, .0], e = [s * .29, y + .38, -.08 - B]; S(sh, .056, e, .046); S(e, .044, w, .034); }
      let p = [.05, y + .64, -.12 - B]; for (let i = 0; i < 4; i++) { const q = [p[0] + .02 * Math.sin(t * 2 + i), p[1] - .09 + Math.abs(lean) * .05, p[2] - .035 - Math.max(0, lean) * .10]; S(p, .038, q, .040); p = q; } return { a: seat.a, n: seat.n, parts: [[0, seat.n, k]] };
    },
  };
}
