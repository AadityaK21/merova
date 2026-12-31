// What the forest does when somebody touches it. Trees, grass, snow, tracks, the scarf, the old oak, the air: each one answers in its own way.
import { clamp, mix, smooth, norm, dot, rng } from './gl.js';
import { height, normal, way, lift, season, OAK, OAK2 } from './world.js';
import { HAND } from './shaders.js';
import { createScarf } from './cloth.js';

export function createHands({ S, scene, C, size, say, sound, wake }) {
  const { trees, feet, swing, heart } = scene, here = [swing.at[0], swing.at[2]], rand = rng(2024), strokes = [], bursts = [], waves = [], birds = [], grown = [[], []], moving = new Set();
  const oaks = [{ x: OAK[0], z: OAK[1], R: .40 }, { x: OAK2[0], z: OAK2[1], R: .34 }].map(o => ({ ...o, y: height(o.x, o.z), oak: true, H: 9.5, kind: 'oak' })), oak = { qx: 0, qz: 0, vx: 0, vz: 0, bare: 0, want: 0 };
  const bareNow = [0, 0, 0], buffers = grown.map(() => ({ a: new Float32Array(90 * 8), n: 0 })), flock = { a: new Float32Array(8 * 8), n: 0 }, hands = []; let nHands = 0, stir = [0, -99, 0, 1], stirV = [0, 0, 0], lastAir = null, quiet = 9, seed = 0;
  const cold = (x, y, z) => season(x, y, z, S.front, S.thaw, S.warmAt || here), floor = (x, z) => height(x, z) + lift(x, z, cold(x, height(x, z), z));

  // ---------- what is under the finger ----------
  function ray(px, py) { const [W, H] = size(), c = S.cam, t = Math.tan(c.fov / 2), x = (px / W * 2 - 1) * t * W / H, y = (1 - py / H * 2) * t; return { o: c.eye, d: norm([0, 1, 2].map(i => c.f[i] + c.r[i] * x + c.u[i] * y)) }; }
  function land({ o, d }, far = 60) { let t = .3, was = t; for (let i = 0; i < 90 && t < far; i++) { const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t, h = y - floor(x, z); if (h <= 0) { let a = was, b = t; for (let k = 0; k < 9; k++) { const m = (a + b) / 2, X = o[0] + d[0] * m, Z = o[2] + d[2] * m; if (o[1] + d[1] * m - floor(X, Z) > 0) a = m; else b = m; } return { t: b, x: o[0] + d[0] * b, z: o[2] + d[2] * b, y: o[1] + d[1] * b }; } was = t; t += Math.max(.06, h * (d[1] < -.6 ? .85 : .45), d[1] >= 0 ? .8 : 0); if (d[1] > .35 && y > 14) break; } return null; }
  function wood({ o, d }, far) { // trunks and crowns, as simple shapes
    const l2 = d[0] * d[0] + d[2] * d[2]; let best = null; if (l2 < 1e-6) return null; const test = t => {
      const ax = t.x - o[0], az = t.z - o[2], k = (ax * d[0] + az * d[2]) / l2; if (k < .4) return; const hd = Math.hypot(ax - d[0] * k, az - d[2] * k), y = o[1] + d[1] * k - t.y, v = y / t.H; if (v < 0 || v > 1.02 || hd > 4) return;
      const r = t.oak ? (y < 4.4 ? t.R * 1.25 : 2.7 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 6.6) / 3.2, 2)))) : t.kind === 'birch' ? Math.max(.26, v > .35 ? 1.35 * t.s * Math.sin(Math.min(1, (v - .35) / .65) * 3.1) : 0) : t.kind === 'snag' ? .32 : v < (t.kind === 'tall' ? .28 : .03) ? .36 : 2.05 * t.s * Math.pow(1 - v, .8) * (t.kind === 'young' ? .5 : 1);
      if (hd < r) { const at = k - Math.sqrt(r * r - hd * hd) / Math.sqrt(l2); if (at < (best ? best.t : far)) best = { t: Math.max(.3, at), tree: t, x: o[0] + d[0] * at, y: o[1] + d[1] * at, z: o[2] + d[2] * at }; }
    }; const steep = d[1] < -.75; for (const t of trees) if (Math.abs(t.x - o[0]) < 44 && Math.abs(t.z - o[2]) < 44 && (!steep || t.kind !== 'x')) test(t); oaks.forEach(test); return best;
  }
  const near = (p, px, py, r) => { const [W, H] = size(), a = scene.project(p); return a.w > 0 && Math.hypot(a.x * W - px, a.y * H - py) < r; };
  function find(px, py, coarse) {
    const slack = coarse ? 1.7 : 1, r = ray(px, py), g = land(r), limit = g ? g.t : 46, w = wood(r, limit + .2), front = Math.min(limit, w ? w.t : 1e9);
    if (C['thing.scarf'] && scarf.line.length && S.p > .43 && S.p < .96 && scarf.line.some((p, i) => i % 2 === 0 && near(p, px, py, 15 * slack))) return { kind: 'scarf', ray: r };
    if (C['thing.heart']) { const p = [heart.at[0], heart.at[1], heart.at[2]], e = S.cam.eye, v = [p[0] - e[0], p[1] - e[1], p[2] - e[2]], l = Math.hypot(...v); if (l < 17 && dot(v, heart.n) < 0 && front > l - 1.2 && near(p, px, py, Math.max(16, .19 / l / Math.tan(S.cam.fov / 2) * size()[1] * .55) * slack)) return { kind: 'heart', ray: r }; }
    if (w && w.t < limit) return { kind: 'tree', ...w, ray: r };
    if (g) { let f = null, b = .20 * slack + g.t * .010; for (const s of feet) { if (s.kind || s.s > S.walk[s.who]) continue; const k = Math.hypot(s.x - g.x, s.z - g.z); if (k < b) { b = k; f = s; } } return { kind: f ? 'step' : 'ground', foot: f, ...g, ray: r }; }
    return { kind: 'sky', ray: r };
  }

  // ---------- small helpers ----------
  const burst = (kind, x, y, z, h, r, wait = 0) => { if (S.still) return; if (bursts.length > 9) bursts.splice(Math.max(0, bursts.findIndex(b => b.kind === 1 || b.kind === 2)), 1); bursts.push({ kind, x, y, z, h, r, t: -wait, seed: (seed = (seed * 7 + 3) % 97) / 97 }); };
  const word = (key, px, py, wait = 0) => { if (C.notes && C['note.' + key]) say(C['note.' + key], px, py, wait); };
  const inside = (x, z) => x > HAND[0] && z > HAND[1] && x < HAND[0] + HAND[2] && z < HAND[1] + HAND[3];
  function flower(k, x, z, scale, wait) { if (!C['thing.flowers']) return; const l = grown[k]; if (l.length >= 90) l.shift(); l.push({ x, z, y: height(x, z), scale, turn: rand() * 6.283, g: S.still ? 1 : -wait, rnd: rand() }); }
  function stroke(a, b, dist, soft) { if (!inside(b.x, b.z)) return; const w = cold(b.x, b.y, b.z), snow = smooth(.55, .85, w), R = clamp(dist * .028, .17, .80) * C['touch.width']; strokes.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, R: soft ? R * .8 : R, g: soft ? .62 : mix(1, .5, snow), d: soft ? 0 : mix(.62, 1, snow) }); if (!soft && snow < .5) strokes.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, R: R * 2.3, g: 1, d: 0 }); quiet = 0; }

  // ---------- trees ----------
  function shake(t, from, k, px, py, quietly) {
    const o = t.oak ? oak : t, y = t.y, w = cold(t.x, y + t.H * .5, t.z), snow = smooth(.62, .9, w), f = C['touch.shake'] * k * (t.kind === 'young' ? 1.7 : t.oak ? .55 : 1), l = Math.hypot(from[0], from[2]) || 1; if (!S.still) { o.vx = (o.vx || 0) + from[0] / l * .46 * f; o.vz = (o.vz || 0) + from[2] / l * .46 * f; }
    const heavy = snow > .3 && (o.bare || 0) < .35; o.want = snow > .1 ? 1 : 0; o.hold = 14; moving.add(o); wake();
    if (heavy) burst(0, t.x, y, t.z, t.H * (t.oak ? .95 : 1), t.oak ? 3.6 : t.kind === 'birch' ? 1.5 : 3.1 * t.s, .06);
    if (t.kind !== 'birch' && !t.oak && t.kind !== 'snag' && w < .3) burst(6, t.x, y, t.z, t.H, 2.1 * t.s, .05);
    if ((t.kind === 'birch' || t.oak) && w < .62) burst(t.oak ? 5 : 4, t.x, y, t.z, t.H, t.oak ? 3.2 : 1.3, .1);
    if (C['thing.birds'] && !S.still && t.H > 5 && (o.nested ?? 1) && birds.length < 6) { const n = w < .5 ? 2 : 1; o.nested = 0; setTimeout(() => { o.nested = 1; }, 26000); fly([t.x, y + t.H * .72, t.z], from, n); }
    if (!quietly) { sound.touch('tree', w); word(w > .6 ? 'winterTree' : 'summerTree', px, py, .5); }
  }
  // two fly up from a summer tree, and stay together. From a winter one, only one
  function fly(p, away, n) { const a = Math.atan2(away[0], away[2]) + (rand() < .5 ? -1 : 1) * (.75 + rand() * .5); for (let i = 0; i < n; i++) birds.push({ p: [p[0] + (i ? .3 : 0), p[1] - i * .25, p[2]], a: a + i * .10, v: 0, up: 2.4 - i * .2, t: -.25 - i * .16, life: 7.5, ph: rand() * 6, k: 1.15, mate: i ? birds.at(-1) : null }); }

  // ---------- one touch ----------
  function tap(px, py, coarse) {
    const t = find(px, py, coarse), d = t.ray.d, [W, H] = size(); quiet = 0; wake(); S.touched = (S.touched || 0) + 1; S.last = t.kind;
    if (t.kind === 'scarf') { scarf.kick(d); if (!S.remember?.('scarf')) sound.touch('scarf'); return t; }
    if (t.kind === 'heart') { if (!S.remember?.('heart')) sound.touch('heart'); return t; }
    if (t.kind === 'tree') { shake(t.tree, d, 1, px, py); return t; }
    if (t.kind === 'sky') { S.blow = 1; S.blowDir = [d[0] * .2 + (px / W - .5), d[2]]; sound.touch('air'); return t; }
    const w = cold(t.x, t.y, t.z), snow = w > .72; if (t.kind === 'step') { const who = t.foot.who; S.lit = { who, t: 0, from: t.foot.s }; sound.touch(who ? 'yours' : 'mine'); word(who ? 'yours' : 'mine', px, py); if (snow) burst(1, t.x, t.y, t.z, .5, .3); return t; }
    if (!inside(t.x, t.z)) { burst(snow ? 1 : 3, t.x, t.y, t.z, 1, 1); sound.touch(snow ? 'snow' : 'grass'); return t; }
    const bare = way(t.x, t.z).d < .72 || (w > .3 && !snow); S.ground = snow ? 'snow' : bare ? 'path' : 'grass';
    if (snow || bare) {
      if (C['touch.hands']) { const h = { kind: 1, made: S.still ? 1 : 0, x: t.x, y: height(t.x, t.z), z: t.z, n: normal(t.x, t.z, .3), a: Math.atan2(d[0], d[2]) + (rand() - .5) * .5, side: px > W / 2 ? 1 : 0, size: clamp(.95 + t.t * .07, 1.1, 3.2), deep: 1.25, rnd: rand(), t: 0, i: nHands++ % scene.HANDS }; const old = hands.findIndex(o => o.i === h.i); if (old >= 0) hands.splice(old, 1); hands.push(h); scene.press(h.i, h); }
      burst(snow ? 1 : 2, t.x, t.y + .02, t.z, snow ? 1.15 : .7, snow ? .62 : .4); sound.touch(snow ? 'snow' : 'path'); if (snow) { word('snow', px, py); S.waiting = { x: t.x, z: t.z, t: 1.7, px, py, d: t.t }; }
    } else {
      waves.push({ x: t.x, z: t.z, t: 0, k: 1 }); if (waves.length > 4) waves.shift(); strokes.push({ ax: t.x, az: t.z, bx: t.x, bz: t.z, R: clamp(t.t * .045, .3, 1), g: .85, d: 0 }); burst(3, t.x, t.y, t.z, 1.7, 1.3); sound.touch('grass'); word('grass', px, py, .4);
      const n = 13, big = clamp(.85 + t.t * .13, 1.2, 2.7); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rand(), r = (.05 + Math.sqrt(rand()) * .42) * big, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (way(x, z).d > .7) flower(1, x, z, big * (.85 + rand() * .4), .25 + r * 1.4 + rand() * .3); }
    }
    return t;
  }

  // ---------- drawing with the finger or the mouse ----------
  let held = null; const brushed = new Map();
  function draw(px, py, coarse, soft) {
    if (soft && (S.mood > .7 || S.still)) return null; const r = ray(px, py), g = land(r, 40), w = soft ? null : wood(r, g ? g.t + .2 : 40);
    if (w && (!g || w.t < g.t - .5)) { const last = brushed.get(w.tree) || -9; if (S.clock - last > 1.1) { brushed.set(w.tree, S.clock); shake(w.tree, r.d, .55, px, py, true); sound.touch('brush'); } if (held) held.at = null; return 'tree'; }
    if (!g) { if (held) held.at = null; return 'sky'; } const from = soft ? S.hover : held?.at, far = from ? Math.hypot(from.x - g.x, from.z - g.z) : 0, ok = from && far < Math.max(1.2, g.t * .5); if (ok && far < .02) return 'ground';
    stroke(ok ? from : g, g, g.t, soft); if (soft) S.hover = g; else if (held) { held.at = g; held.far = (held.far || 0) + far; if (!S.still) { const n = cold(g.x, g.y, g.z) > .7 ? 3 : 0; for (let i = 0; i < n; i++) S.puffs.push({ x: g.x + (rand() - .5) * .1, y: g.y + .02, z: g.z + (rand() - .5) * .1, vx: (rand() - .5) * .7, vy: .35 + rand() * .7, vz: (rand() - .5) * .7, r: .004 + rand() ** 3 * .018, a: 1, life: .5 + rand() * .4, y0: g.y - .02 }); } } wake(); return 'ground';
  }
  // the air follows the pointer
  function air(px, py) { const r = ray(px, py), D = 3.2, p = [0, 1, 2].map(i => r.o[i] + r.d[i] * D), now = performance.now(); if (lastAir && now - lastAir.t < 200) { const v = [0, 1, 2].map(i => clamp((p[i] - lastAir.p[i]) * 1.6, -.7, .7)); stirV = stirV.map((a, i) => clamp(a * .7 + v[i], -.9, .9)); } stir = [...p, 1.0]; lastAir = { p, t: now }; }

  const scarf = createScarf(swing);
  // ---------- time ----------
  function step(dt, gust) {
    S.clock = (S.clock || 0) + dt; quiet += dt; stirV = stirV.map(v => v * Math.exp(-dt * 1.5)); S.blow = (S.blow || 0) * Math.exp(-dt * .75); if (S.blow < .004) S.blow = 0;
    for (const o of moving) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, k = o.H ? 34 * Math.pow(9 / Math.max(3, o.H), .8) : 30; for (let i = 0; i < n; i++) { o.vx = (o.vx || 0) + (-(o.qx || 0) * k - (o.vx || 0) * 1.35) * h; o.vz = (o.vz || 0) + (-(o.qz || 0) * k - (o.vz || 0) * 1.35) * h; o.qx = (o.qx || 0) + o.vx * h; o.qz = (o.qz || 0) + o.vz * h; }
      if (o.want) o.bare = S.still ? .92 : Math.min(.92, (o.bare || 0) + dt * 1.5); if (o.bare >= .92) o.want = 0; o.hold = (o.hold || 0) - dt; if (!o.want && o.hold < 0) o.bare = Math.max(0, (o.bare || 0) - dt / (C['touch.keep'] * .7)); if (S.mood < .02) o.bare = 0; if (!o.want && !o.bare && Math.abs(o.vx) + Math.abs(o.vz) + Math.abs(o.qx) * 9 + Math.abs(o.qz) * 9 < .002) { o.qx = o.qz = o.vx = o.vz = 0; moving.delete(o); } }
    for (let i = bursts.length - 1; i >= 0; i--) { bursts[i].t += dt; if (bursts[i].t > [4.6, 1.5, 1.5, 7.4, 9, 9, 6][bursts[i].kind]) bursts.splice(i, 1); } for (let i = waves.length - 1; i >= 0; i--) { waves[i].t += dt; if (waves[i].t > 4) waves.splice(i, 1); }
    for (const h of hands) if (h.made < 1 && h.t < 2 || h.t > C['touch.keep'] * .55) { h.t += dt; h.made = h.t < 2 ? smooth(0, .16, h.t) : clamp(1 - (h.t - C['touch.keep'] * .55) / (C['touch.keep'] * .5)); scene.press(h.i, h); } else h.t += dt;
    for (const l of grown) for (const f of l) if (f.g < 1) f.g = Math.min(1, f.g + dt / (l === grown[0] ? 3.6 : 1.5));
    const wait = S.waiting; if (wait && (wait.t -= dt) <= 0) { S.waiting = null; const big = clamp(1 + wait.d * .10, 1.3, 2.7), n = 2 + (rand() * 3 | 0); for (let i = 0; i < n; i++) { const a = rand() * 6.283, far = i ? .10 + rand() * .10 : 0; flower(0, wait.x + Math.cos(a) * far * big, wait.z + Math.sin(a) * far * big, big * (i ? .55 + rand() * .3 : .95), i * .45); } /* the first one grows out of the palm */ if (C['thing.flowers']) word('grow', wait.px, wait.py, 1.8); }
    // birds
    for (let i = birds.length - 1; i >= 0; i--) { const b = birds[i]; b.t += dt; b.life -= dt; if (b.life <= 0) { birds.splice(i, 1); continue; } if (b.t < 0) continue; b.v = Math.min(b.cruise || 5.6, b.v + dt * 7); b.up += ((b.level ?? 1.15) - b.up) * dt * .8; b.a += Math.sin(b.t * .9 + (b.ph || 0) * .1) * .25 * dt; if (b.mate && b.mate.life > 0) { const m = b.mate, dx = m.p[0] - b.p[0], dz = m.p[2] - b.p[2], want = Math.atan2(dx, dz), q = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a)); b.a += clamp(q, -1, 1) * dt * 1.4; b.v = Math.min(7, b.v + (Math.hypot(dx, dz) - .8) * dt * 1.5); } b.p[0] += Math.sin(b.a) * b.v * dt; b.p[2] += Math.cos(b.a) * b.v * dt; b.p[1] += b.up * dt; b.ph += dt * (b.up > .7 ? 21 : 12); }
    if (C['thing.birds'] && !S.still && S.cam) { S.nextBird = (S.nextBird ?? 3.5) - dt; const early = S.p < .15 && S.mood < .1, late = S.p > .862 && S.p < .945; if (S.nextBird <= 0 && (early || late) && !birds.length) { S.nextBird = early ? 13 : 9; const c = S.cam, s = rand() < .5 ? -1 : 1, D = early ? 21 : 13, o = [0, 1, 2].map(i => c.eye[i] + c.f[i] * D + c.r[i] * s * D * .62 * Math.max(.5, size()[0] / size()[1] * .7)); o[1] = c.eye[1] + (early ? 4.6 : 3.4) + rand(); const a = Math.atan2(-c.r[0] * s + c.f[0] * .25, -c.r[2] * s + c.f[2] * .25); for (let i = 0; i < (early ? 2 : 1); i++) birds.push({ p: [o[0] - i * .5, o[1] - i * .35, o[2] + i * .5], a, v: 4.6, cruise: 4.8, up: .35, level: .30, t: -i * .2, life: 12, ph: rand() * 6, k: 1.25, mate: i ? birds.at(-1) : null }); } }
    if (S.lit) { S.lit.t += dt; if (S.lit.t > 5) S.lit = null; }
  }
  function show(dt, gust) {
    grown.forEach((l, k) => { let n = 0; for (const f of l) if (f.g > 0) buffers[k].a.set([f.x, f.y, f.z, f.scale, f.turn, f.g, 0, f.rnd], n++ * 8); buffers[k].n = n; });
    let n = 0; for (const b of birds) if (b.t >= 0 && n < 8) { const beat = b.up > .75 || Math.sin(b.t * 1.3 + b.k) > -.25 ? Math.sin(b.ph) : .18; flock.a.set([...b.p, b.k * smooth(0, .3, b.life), b.a, clamp(b.up * .12, -.3, .5), beat, Math.sin(b.t * .9) * .12], n++ * 8); } flock.n = n;
    let cloth = null; const worn = smooth(.402, .440, S.p); if (C['thing.scarf'] && worn > .01) cloth = { v: scarf.step(scene.swingAt(S.theta, S.twist || 0), swing.len, Math.min(dt, .033), { gust, t: S.time, still: S.still }), idx: scarf.idx, long: scarf.total || scarf.long }; if (cloth && worn < 1) { const k = scarf.line[18], v = cloth.v; /* it opens out from the knot */ for (let i = 0; i < v.length; i += 8) for (let j = 0; j < 3; j++) v[i + j] = k[j] + (v[i + j] - k[j]) * worn; }
    const out = { strokes: strokes.splice(0), bursts, waves, flowers: C['thing.flowers'] ? buffers : null, birds: flock, hands: Math.min(scene.HANDS, nHands), scarf: cloth, stir, stirV: S.still ? [0, 0, 0] : stirV, oak: [oak.qx || 0, oak.qz || 0, oak.bare || 0] }; return out;
  }
  return {
    find, tap, draw, air, step, show, burst, scarf, birds, moving, grown, hands,
    hold(px, py) { held = { px, py }; S.hover = null; }, release() { held = null; }, get held() { return held; },
    get busy() { return strokes.length || bursts.length || waves.length || S.waiting || S.lit || hands.some(h => h.made < 1) || moving.size && [...moving].some(o => o.want) || grown.some(l => l.some(f => f.g < 1)) || quiet < 1; },
    clear() { scene.wipe(); hands.length = 0; nHands = 0; grown.forEach(l => { l.length = 0; }); },
  };
}
