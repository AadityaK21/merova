// Two floors run on a live rigid-body engine: the room of loose things, and the letters on the street.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { FLOOR, R, LOOP, PIPE, NOTCH, roomY, G } from './path.js';
import { clamp, Spring } from './kit.js';
import { LEDGE } from './rooms/break.js';
import { ARM, HANG, PAN, MARBLE } from './rooms/play.js';
import CUT from '../data/cut.json';
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3();
class Sim {
  constructor(i, g = G * 1.5) { this.i = i; this.y0 = roomY(i); this.w = new RAPIER.World({ x: 0, y: -g, z: 0 }); this.w.timestep = 1 / 60; this.items = []; this.acc = 0; this.ball = this.w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 40, 0)); this.w.createCollider(RAPIER.ColliderDesc.ball(R).setRestitution(.4).setFriction(.3), this.ball); this.events = new RAPIER.EventQueue(true); }
  wall(hx, hy, hz, x, y, z, rot) { const d = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(.55).setRestitution(.25); if (rot) d.setRotation(rot); return this.w.createCollider(d); }
  // no grip at all: otherwise a piece can wedge between the hoop and the unseen pane that keeps things in the room, and hang in mid-air
  slick(...a) { const c = this.wall(...a); c.setFriction(0); c.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min); return c; }
  box(sx, back, front) { this.wall(14, 1, 5, 0, FLOOR - 1, -2); this.wall(14, 1, 5, 0, 6.4, -2); this.slick(14, 8, 1, 0, 0, back - 1); this.slick(14, 8, 1, 0, 0, front + 1); this.slick(1, 8, 5, -sx - 1, 0, -2); this.slick(1, 8, 5, sx + 1, 0, -2); }
  // `off` is where the mesh's parent stands, for things that live inside a group
  add(mesh, cd, { home = null, density = 1, rest = .35, off = null } = {}) { const p = off ? mesh.position.clone().add(off) : mesh.position, q = mesh.quaternion, b = this.w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinearDamping(.08).setAngularDamping(.25).setCcdEnabled(true)); for (const c of [].concat(cd)) this.w.createCollider(c.setDensity(density).setFriction(.5).setRestitution(rest).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(60), b); const it = { mesh, b, home, off, hq: q.clone(), hp: p.clone() }; mesh.userData.item = it; this.items.push(it); return it; }
  setBall(p, active) {
    const y = p.y - this.y0, o = this.bp; this.bp = { x: p.x, y, on: active }; if (!active) { if (!o || o.on) this.ball.setTranslation({ x: 0, y: 40, z: 0 }, false); return; }
    const d = o ? Math.hypot(p.x - o.x, y - o.y) : 0; if (o?.on && d < 1.2) { this.ball.setNextKinematicTranslation({ x: p.x, y, z: p.z }); return; }
    this.ball.setTranslation({ x: p.x, y, z: p.z }, false); if (!o || d < .05 || d > 30) return;
    // a flicked scroll can carry the ball right past things between two frames: sweep its path instead of tunnelling
    for (const it of this.items) { const a = it.b.translation(), u = clamp(((a.x - o.x) * (p.x - o.x) + (a.y - o.y) * (y - o.y)) / (d * d)), dx = a.x - (o.x + (p.x - o.x) * u), dy = a.y - (o.y + (y - o.y) * u); if (Math.hypot(dx, dy) > R + .75 || Math.abs(a.z - p.z) > 1.3) continue; const s = Math.sign(p.x - o.x) || 1, q = () => Math.random() - .5; it.b.setLinvel({ x: s * (7 + Math.random() * 6), y: 4 + Math.random() * 5, z: q() * 4 }, true); it.b.setAngvel({ x: q() * 9, y: q() * 9, z: -s * (4 + Math.random() * 6) }, true); }
  }
  step(dt, onHit) {
    this.acc = Math.min(this.acc + dt, .05); let n = 0;
    while (this.acc >= 1 / 60) { this.acc -= 1 / 60; n++; if (this.acc < 1 / 60) for (const it of this.items) this.pose(it, it.a ||= {}); if (this.grab) this.carry(this.grab); this.w.step(this.events); let c = 0; this.events.drainContactForceEvents(e => { if (c++ < 2) { const b = this.w.getCollider(e.collider1())?.parent() || this.w.getCollider(e.collider2())?.parent(); onHit?.(e.maxForceMagnitude(), b ? b.translation().x : 0); } }); }
    // The engine ticks 60 times a second; screens don't. Show each piece where it is between the last two ticks, or it judders on a fast screen.
    const u = this.acc * 60; for (const it of this.items) {
      if (n) { const asleep = it.b.isSleeping(); if (asleep && !it.moved) { if (!it.still && it.a) { it.still = true; this.show(it, 1); } continue; } this.pose(it, it.z ||= {}); it.still = false; it.moved = !asleep; }
      if (!it.still && it.z) this.show(it, u);
    }
  }
  // Take hold of a piece at the exact spot that was pressed (`p`, in the room). It's brought forward, clear of the ledge and the wall, and that spot stays under the pointer.
  hold(it, p) { const a = it.b.translation(), q = it.b.rotation(), c = it.b.worldCom(); this.grab = { it, at: new THREE.Vector3(p.x - a.x, p.y - a.y, p.z - a.z).applyQuaternion(Q.set(q.x, q.y, q.z, q.w).invert()), to: { x: p.x, y: p.y }, z: clamp(c.z, -2.4, .5), arm: p.z - c.z }; return this.grab; }
  carry(g) {
    const b = g.it.b, a = b.translation(), q = b.rotation(), c = b.worldCom(), w = b.angvel(), k = 24; Q.set(q.x, q.y, q.z, q.w); P.copy(g.at).applyQuaternion(Q); const rx = a.x + P.x - c.x, ry = a.y + P.y - c.y, rz = g.arm = a.z + P.z - c.z;
    // a letter turns to face you while you hold it; anything else just stops spinning
    let tx = 0, ty = 0, tz = 0; if (g.it.home) { Q2.copy(g.it.hq).multiply(Q.invert()); if (Q2.w < 0) Q2.set(-Q2.x, -Q2.y, -Q2.z, -Q2.w); const s = Math.hypot(Q2.x, Q2.y, Q2.z), t = s > 1e-5 ? 2 * Math.atan2(s, Q2.w) / s * 9 : 0; tx = Q2.x * t; ty = Q2.y * t; tz = Q2.z * t; }
    const e = g.it.home ? .3 : .1, wx = w.x + (tx - w.x) * e, wy = w.y + (ty - w.y) * e, wz = w.z + (tz - w.z) * e; let x = (g.to.x - c.x - rx) * k, y = (g.to.y - c.y - ry) * k, z = (g.z - c.z) * k; const l = Math.hypot(x, y, z), m = l > 40 ? 40 / l : 1;
    b.wakeUp(); b.setAngvel({ x: wx, y: wy, z: wz }, true); b.setLinvel({ x: x * m - (wy * rz - wz * ry), y: y * m - (wz * rx - wx * rz), z: z * m }, true);
  }
  pose(it, o) { const p = it.b.translation(), q = it.b.rotation(); o.x = p.x; o.y = p.y; o.z = p.z; (o.q ||= new THREE.Quaternion()).set(q.x, q.y, q.z, q.w); return o; }
  show(it, u) { if (u >= 1) this.pose(it, it.z ||= {}); const a = u < 1 && it.a || it.z, z = it.z; it.mesh.position.set(a.x + (z.x - a.x) * u, a.y + (z.y - a.y) * u, a.z + (z.z - a.z) * u); if (it.off) it.mesh.position.sub(it.off); it.mesh.quaternion.slerpQuaternions(a.q, z.q, u); }
}
// a solid letter: the outline of the block it was cut from
const letterHull = (ch, k, d) => { const p = [], w = CUT[ch].w / 2; for (const [x, y] of CUT[ch].o) for (const z of [0, d]) p.push((x - w) * k, y * k, z * k); return RAPIER.ColliderDesc.convexHull(new Float32Array(p)); };
// stand a word up as loose letters, fast asleep until something disturbs them
function stand(sim, word, o) {
  if (sim.grab?.it.word === word) sim.grab = null;
  // (one tick after taking the old letters out: the engine reuses their numbers, and new ones would inherit whatever the old ones were touching)
  const old = sim.items.filter(i => i.word === word); old.forEach(i => { sim.w.removeRigidBody(i.b); }); if (old.length) sim.w.step(); sim.items = sim.items.filter(i => i.word !== word); (sim.words ||= new Set()).add(word); if (word.want !== undefined) word.g.position.x = word.want; const off = word.g.position.clone();   // (the place it stands moves when the window is resized or the phone turned)
  for (const l of word.L) { l.g.rotation.set(0, 0, 0); const it = sim.add(l.g, letterHull(l.ch, l.cap, word.depth), { off: off.clone(), home: true, ...o }); it.word = word; it.lp = l.g.position.clone(); it.b.sleep(); if (word.hold) it.b.setEnabled(false); }
  word.held = true; word.loose = !word.hold; word.ease = 0;
  // let them find the ledge under them now, or they'd sink a little and pop back up the first time anything wakes them
  if (!word.hold) { const L = sim.items.filter(i => i.word === word), home = () => L.forEach(i => { i.b.setTranslation(i.hp, true); i.b.setLinvel({ x: 0, y: 0, z: 0 }, true); i.b.setAngvel({ x: 0, y: 0, z: 0 }, true); }); home(); for (let k = 0; k < 12; k++) sim.w.step(); home(); L.forEach(i => { i.b.setRotation(i.hq, true); i.b.sleep(); }); }
}
// A phone stacks its words, and one row balanced on another won't stand for long. So it's held, and moves with the window, until something touches it.
function carry(word, dt) { if (word.loose) return; word.ease = Math.min(1, word.ease + dt * 1.4); word.g.position.x += (word.want - word.g.position.x) * word.ease; }
export function rouse(sim) { for (const w of sim.words) { if (w.loose) continue; w.loose = true; for (const it of sim.items) { if (it.word !== w) continue; it.off.copy(w.g.position); it.hp.copy(it.lp).add(it.off); it.b.setEnabled(true); it.b.setTranslation(it.hp, true); it.b.setRotation(it.hq, true); it.b.setLinvel({ x: 0, y: 0, z: 0 }, true); it.b.setAngvel({ x: 0, y: 0, z: 0 }, true); } } }
// the outline of a loose piece, from a handful of its points: all of them would take 50 ms to wrap, in one go
const hull = geo => { const a = geo.attributes.position.array, seen = new Set(), p = []; for (let i = 0; i < a.length; i += 3) { const k = `${Math.round(a[i] * 14)},${Math.round(a[i + 1] * 14)},${Math.round(a[i + 2] * 14)}`; if (!seen.has(k)) { seen.add(k); p.push(a[i], a[i + 1], a[i + 2]); } } return RAPIER.ColliderDesc.convexHull(new Float32Array(p)); };
export async function createLive(W) {
  await RAPIER.init(); let t = performance.now(); const again = [], later = [], E = new THREE.Euler();
  // hand the frame back whenever setup has used 3 ms, so loading never stutters the scroll
  const breathe = async () => { if (performance.now() - t > 3) { await new Promise(r => setTimeout(r, 12)); t = performance.now(); } };
  await new Promise(r => setTimeout(r, 12));
  // floor 2
  const A = new Sim(4), room = W.rooms[4]; A.box(8.35, -4.9, 1.45);
  for (let k = 0; k < 30; k++) { const u = (k + .5) / 30, a = -Math.PI / 2 - u * Math.PI * 2, r = LOOP.r + R + .1; Q.setFromAxisAngle(P.set(0, 0, 1), a); A.slick(.09, (LOOP.r + R) * Math.PI / 30 + .02, .5, LOOP.x + Math.cos(a) * r, FLOOR + R + LOOP.r + Math.sin(a) * r, LOOP.dz * Math.cos(u * Math.PI), Q); }
  { const r = PIPE[4] + R, cx = NOTCH.outer - R - PIPE[4], cy = FLOOR + r; for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (Math.PI / 2) * (k + .5) / 9; Q.setFromAxisAngle(P.set(0, 0, 1), a); A.wall(.25, r * Math.PI / 36 + .03, 1.05, cx + Math.cos(a) * (r + .25), cy + Math.sin(a) * (r + .25), 0, Q); } } A.wall(.55, .6, 1.05, -7.15, FLOOR + .6, 0);
  for (const { o, l } of room.pieces) { await breathe(); const [t, a, b, c] = l.col; A.add(o, t === 'cuboid' ? RAPIER.ColliderDesc.cuboid(a, b, c) : t === 'ball' ? RAPIER.ColliderDesc.ball(a) : t === 'cylinder' ? RAPIER.ColliderDesc.cylinder(a, b) : t === 'cone' ? RAPIER.ColliderDesc.cone(a, b) : hull(l.geo), { rest: t === 'ball' ? .72 : .35 }); }
  await breathe(); for (let k = 0; k < 260; k++) { A.w.step(); await breathe(); } A.items.forEach(i => i.moved = true); A.step(1 / 60);
  A.wall(8.6, .15, .9, 0, LEDGE - .15, -4.3); stand(A, room.word, { density: .5, rest: .12 }); room.word.onlay = () => { room.word.L.forEach(l => l.g.rotation.set(0, 0, 0)); again.push(() => stand(A, room.word, { density: .5, rest: .12 })); };
  // street
  await breathe(); const B = new Sim(6, G * 1.6); B.box(9.2, -4.6, 1.5); const pins = W.rooms[6].word; stand(B, pins, { density: .7, rest: .12 }); pins.onlay = () => { again.push(() => stand(B, pins, { density: .7, rest: .12 })); };
  // the scale: its pans follow the beam, the marbles in them are free
  await breathe(); const C = new Sim(5, G * 1.7), play = W.rooms[5]; C.slick(14, 8, 1, 0, 0, -PAN - 1.05); C.slick(14, 8, 1, 0, 0, PAN + 1.05); const ground = C.wall(14, 1, 4, 0, -4.5, 0);
  const pans = play.pans.map(p => { const b = C.w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.s * ARM, 0, 0)), add = d => C.w.createCollider(d.setFriction(.7).setRestitution(.12), b); add(RAPIER.ColliderDesc.cylinder(.06, PAN - .02).setTranslation(0, -HANG - .13, 0)); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; add(RAPIER.ColliderDesc.cuboid(.05, .62, .24).setTranslation(Math.cos(a) * PAN, -HANG + .5, Math.sin(a) * PAN).setRotation(Q.setFromEuler(E.set(0, -a, 0)))); } return { p, b }; });
  play.sim = C; play.spawn = e => { const it = C.add(e.o, RAPIER.ColliderDesc.ball(MARBLE), { density: 2, rest: .22 }); e.b = it.b; e.it = it; it.b.setLinearDamping(.3); it.b.setAngularDamping(1.2); it.b.setLinvel({ x: 0, y: -4, z: 0 }, true); }; play.gone = e => { if (!e.it) return; C.w.removeRigidBody(e.it.b); C.items = C.items.filter(i => i !== e.it); };
  C.move = dt => { ground.setTranslation({ x: 0, y: (play.floor ?? -3.5) - 1, z: 0 }); for (const { p, b } of pans) { b.setNextKinematicTranslation(p.o.position); b.setNextKinematicRotation(p.o.quaternion); } for (const e of play.marbles) if (e.b && !e.landed) { const y = play.pans[e.side < 0 ? 0 : 1].o.position.y - HANG + MARBLE + .12; if (e.b.translation().y < y) play.land(e); } };
  return { A, B, C, mode: 'earth', settle(dt = 1 / 60) { for (const it of A.items) if (it.big) { const s = it.big.step(dt); it.mesh.scale.setScalar(s); if (it.big.to === 1 && it.big.still) { it.mesh.scale.setScalar(1); it.big = null; } } for (let k = later.length; k--;) if ((later[k].t -= dt) <= 0) later.splice(k, 1)[0].go(); while (again.length) again.pop()(); carry(room.word, dt); carry(pins, dt); }, rouse,
    gravity(m) { if (m !== this.mode) rouse(A); this.mode = m; const g = { earth: -G * 1.5, moon: -G * .16, up: G * .9 }[m]; A.w.gravity = { x: 0, y: g, z: 0 }; A.items.forEach(i => { i.b.wakeUp(); if (m === 'moon') i.b.applyImpulse({ x: (Math.random() - .5) * i.b.mass(), y: i.b.mass() * (2 + Math.random() * 2), z: 0 }, true); }); },
    shake() { rouse(A); A.items.forEach(i => { const m = i.b.mass(); i.b.applyImpulse({ x: (Math.random() - .5) * 16 * m, y: (7 + Math.random() * 9) * m * (this.mode === 'up' ? -1 : 1), z: (Math.random() - .5) * 5 * m }, true); i.b.applyTorqueImpulse({ x: (Math.random() - .5) * m * 2, y: (Math.random() - .5) * m * 2, z: (Math.random() - .5) * m * 2 }, true); }); },
    // pointing at a loose piece makes it swell; nothing it's leaning on feels that
    point(it, on) { (it.big ||= new Spring(1, 320, 13)).to = on ? 1.09 : 1; },
    // tip the standing letters off their ledge, the nearest first
    topple(x) { const word = room.word, L = A.items.filter(i => i.word === word); if (!L.length || L.some(i => { const a = i.b.translation(); return word.loose && Math.hypot(a.x - i.hp.x, a.y - i.hp.y, a.z - i.hp.z) > .3; })) return false; rouse(A); L.forEach(i => { const d = Math.abs(i.hp.x - x), go = () => { if (A.grab?.it === i) return; const h = i.lp && i.mesh.scale.x, m = i.b.mass(), a = i.b.translation(), s = (i.lp.x * 7.3) % 1; i.k = 0; i.b.applyImpulseAtPoint({ x: s * .5 * m, y: 1.6 * m, z: 3.1 * m }, { x: a.x + s * .3, y: a.y + h * .8, z: a.z }, true); }; if (d < .5) go(); else later.push({ t: d * .055, go }); }); return true; },
    // the same, but at once, for while nobody can see
    tidy() {
      const word = room.word, L = A.items.filter(i => i.word === word), q = i => { const r = i.b.rotation(); return Q.set(r.x, r.y, r.z, r.w); }, home = () => L.forEach(i => { i.b.setTranslation(i.hp, true); i.b.setRotation(i.hq, true); i.b.setLinvel({ x: 0, y: 0, z: 0 }, true); i.b.setAngvel({ x: 0, y: 0, z: 0 }, true); });
      if (!word.loose || (!word.hold && L.every(i => { const a = i.b.translation(); return Math.hypot(a.x - i.hp.x, a.y - i.hp.y, a.z - i.hp.z) < .03 && Math.abs(q(i).dot(i.hq)) > .9999; }))) return; if (A.grab?.it.word === word) A.grab = null; later.length = 0;
      if (word.hold) { word.g.position.x = word.want; word.loose = false; word.ease = 0; L.forEach(i => { i.off.copy(word.g.position); i.hp.copy(i.lp).add(i.off); }); }
      home(); for (let k = 0; k < 3; k++) A.w.step(); home(); L.forEach(i => { i.k = 0; A.show(i, 1); i.still = true; i.moved = false; i.b.sleep(); if (word.hold) i.b.setEnabled(false); });
    },
    // set a word back up, letter by letter. On a narrow screen that's wherever the window has got to by now
    reset(sim, dt, on) { let out = 0; for (const it of sim.items) { if (!it.home || !it.word.loose || sim.grab?.it === it) continue; if (on && it.word.hold) it.hp.x = it.lp.x + it.word.want; const a = it.b.translation(), off = Math.hypot(a.x - it.hp.x, a.y - it.hp.y, a.z - it.hp.z); if (!on) { it.k = 0; continue; } const q = it.b.rotation(); Q.set(q.x, q.y, q.z, q.w); if (off < .012 && Math.abs(Q.dot(it.hq)) > .9999) { if (it.k) { it.k = 0; it.b.setTranslation(it.hp, false); it.b.setRotation(it.hq, false); it.b.setLinvel({ x: 0, y: 0, z: 0 }, false); it.b.setAngvel({ x: 0, y: 0, z: 0 }, false); it.moved = true; } continue; } out++; it.k = Math.min(1, (it.k || 0) + dt * 1.6); const e = 1 - Math.pow(1 - it.k * .22, dt * 60); P.set(a.x, a.y, a.z).lerp(it.hp, e); P.y += Math.min(off, 1) * .05; Q.slerp(it.hq, e); it.b.setTranslation(P, true); it.b.setRotation(Q, true); it.b.setLinvel({ x: 0, y: 0, z: 0 }, true); it.b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
      if (on && !out) for (const w of sim.words) if (w.hold && w.loose) { w.loose = false; w.ease = 0; w.g.position.x = w.want; sim.items.forEach(i => { if (i.word !== w) return; i.off.copy(w.g.position); i.b.setTranslation(i.hp, false); sim.show(i, 1); i.still = true; i.b.setEnabled(false); }); } },
  };
}
