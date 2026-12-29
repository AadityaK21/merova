// Two floors run on a live rigid-body engine: the room of loose things, and the letters on the street.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { FLOOR, R, LOOP, PIPE, NOTCH, roomY, G } from './path.js';
import { clamp } from './kit.js';
import { LEDGE } from './rooms/break.js';
import { ARM, HANG, PAN, MARBLE } from './rooms/play.js';
import CUT from '../data/cut.json';
const Q = new THREE.Quaternion(), P = new THREE.Vector3();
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
    while (this.acc >= 1 / 60) { this.acc -= 1 / 60; n++; if (this.grab) { const { it, target, off } = this.grab, a = it.b.translation(), k = 14; const v = { x: (target.x - off.x - a.x) * k, y: (target.y - off.y - a.y) * k, z: (target.z - a.z) * k }, l = Math.hypot(v.x, v.y, v.z), m = l > 34 ? 34 / l : 1; it.b.wakeUp(); it.b.setLinvel({ x: v.x * m, y: v.y * m, z: v.z * m }, true); const w = it.b.angvel(); it.b.setAngvel({ x: w.x * .92, y: w.y * .92, z: w.z * .92 }, true); } this.w.step(this.events); let c = 0; this.events.drainContactForceEvents(e => { if (c++ < 2) { const b = this.w.getCollider(e.collider1())?.parent() || this.w.getCollider(e.collider2())?.parent(); onHit?.(e.maxForceMagnitude(), b ? b.translation().x : 0); } }); }
    if (n) for (const it of this.items) { if (it.b.isSleeping() && !it.moved) continue; const a = it.b.translation(), q = it.b.rotation(); it.mesh.position.set(a.x, a.y, a.z); if (it.off) it.mesh.position.sub(it.off); it.mesh.quaternion.set(q.x, q.y, q.z, q.w); it.moved = !it.b.isSleeping(); }
  }
}
// a solid letter: the outline of the block it was cut from
const letterHull = (ch, k, d) => { const p = [], w = CUT[ch].w / 2; for (const [x, y] of CUT[ch].o) for (const z of [0, d]) p.push((x - w) * k, y * k, z * k); return RAPIER.ColliderDesc.convexHull(new Float32Array(p)); };
// stand a word up as loose letters, fast asleep until something disturbs them
function stand(sim, word, o) {
  sim.items.filter(i => i.word === word).forEach(i => { sim.w.removeRigidBody(i.b); }); sim.items = sim.items.filter(i => i.word !== word); (sim.words ||= new Set()).add(word); const off = word.g.position.clone();
  for (const l of word.L) { l.g.rotation.set(0, 0, 0); const it = sim.add(l.g, letterHull(l.ch, l.cap, word.depth), { off: off.clone(), home: true, ...o }); it.word = word; it.lp = l.g.position.clone(); it.b.sleep(); if (word.hold) it.b.setEnabled(false); }
  word.held = true; word.loose = !word.hold; word.ease = 0;
}
// A phone stacks its words, and one row balanced on another won't stand for long. So it's held, and moves with the window, until something touches it.
function carry(word, dt) { if (word.loose) return; word.ease = Math.min(1, word.ease + dt * 1.4); word.g.position.x += (word.want - word.g.position.x) * word.ease; }
export function rouse(sim) { for (const w of sim.words) { if (w.loose) continue; w.loose = true; for (const it of sim.items) { if (it.word !== w) continue; it.off.copy(w.g.position); it.hp.copy(it.lp).add(it.off); it.b.setEnabled(true); it.b.setTranslation(it.hp, true); it.b.setRotation(it.hq, true); it.b.setLinvel({ x: 0, y: 0, z: 0 }, true); it.b.setAngvel({ x: 0, y: 0, z: 0 }, true); } } }
const hull = geo => RAPIER.ColliderDesc.convexHull(new Float32Array(geo.attributes.position.array));
export async function createLive(W) {
  await RAPIER.init(); let t = performance.now(); const again = [], E = new THREE.Euler();
  // hand the frame back whenever setup has used 3 ms, so loading never stutters the scroll
  const breathe = async () => { if (performance.now() - t > 3) { await new Promise(r => setTimeout(r, 12)); t = performance.now(); } };
  await new Promise(r => setTimeout(r, 12));
  // floor 2
  const A = new Sim(4), room = W.rooms[4]; A.box(8.35, -4.9, 1.45);
  for (let k = 0; k < 30; k++) { const u = (k + .5) / 30, a = -Math.PI / 2 - u * Math.PI * 2, r = LOOP.r + R + .1; Q.setFromAxisAngle(P.set(0, 0, 1), a); A.slick(.09, (LOOP.r + R) * Math.PI / 30 + .02, .5, LOOP.x + Math.cos(a) * r, FLOOR + R + LOOP.r + Math.sin(a) * r, LOOP.dz * Math.cos(u * Math.PI), Q); }
  { const r = PIPE[4] + R, cx = NOTCH.outer - R - PIPE[4], cy = FLOOR + r; for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (Math.PI / 2) * (k + .5) / 9; Q.setFromAxisAngle(P.set(0, 0, 1), a); A.wall(.25, r * Math.PI / 36 + .03, 1.05, cx + Math.cos(a) * (r + .25), cy + Math.sin(a) * (r + .25), 0, Q); } } A.wall(.55, .6, 1.05, -7.15, FLOOR + .6, 0);
  for (const { o, l } of room.pieces) { await breathe(); const [t, a, b, c] = l.col; A.add(o, t === 'cuboid' ? RAPIER.ColliderDesc.cuboid(a, b, c) : t === 'ball' ? RAPIER.ColliderDesc.ball(a) : t === 'cylinder' ? RAPIER.ColliderDesc.cylinder(a, b) : t === 'cone' ? RAPIER.ColliderDesc.cone(a, b) : hull(l.geo), { rest: t === 'ball' ? .72 : .35 }); }
  for (let k = 0; k < 260; k++) { A.w.step(); await breathe(); } A.items.forEach(i => i.moved = true); A.step(1 / 60);
  A.wall(8.6, .15, .9, 0, LEDGE - .15, -4.3); stand(A, room.word, { density: .5, rest: .12 }); room.word.onlay = () => { room.word.L.forEach(l => l.g.rotation.set(0, 0, 0)); again.push(() => stand(A, room.word, { density: .5, rest: .12 })); };
  // street
  const B = new Sim(6, G * 1.6); B.box(9.2, -4.6, 1.5); const pins = W.rooms[6].word; stand(B, pins, { density: .7, rest: .12 }); pins.onlay = () => { again.push(() => stand(B, pins, { density: .7, rest: .12 })); };
  // the scale: its pans follow the beam, the marbles in them are free
  const C = new Sim(5, G * 1.7), play = W.rooms[5]; C.slick(14, 8, 1, 0, 0, -PAN - 1.05); C.slick(14, 8, 1, 0, 0, PAN + 1.05); const ground = C.wall(14, 1, 4, 0, -4.5, 0);
  const pans = play.pans.map(p => { const b = C.w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.s * ARM, 0, 0)), add = d => C.w.createCollider(d.setFriction(.7).setRestitution(.12), b); add(RAPIER.ColliderDesc.cylinder(.06, PAN - .02).setTranslation(0, -HANG - .13, 0)); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; add(RAPIER.ColliderDesc.cuboid(.05, .62, .24).setTranslation(Math.cos(a) * PAN, -HANG + .5, Math.sin(a) * PAN).setRotation(Q.setFromEuler(E.set(0, -a, 0)))); } return { p, b }; });
  play.sim = C; play.spawn = e => { const it = C.add(e.o, RAPIER.ColliderDesc.ball(MARBLE), { density: 2, rest: .22 }); e.b = it.b; e.it = it; it.b.setLinearDamping(.3); it.b.setAngularDamping(1.2); it.b.setLinvel({ x: 0, y: -4, z: 0 }, true); }; play.gone = e => { if (!e.it) return; C.w.removeRigidBody(e.it.b); C.items = C.items.filter(i => i !== e.it); };
  C.move = dt => { ground.setTranslation({ x: 0, y: (play.floor ?? -3.5) - 1, z: 0 }); for (const { p, b } of pans) { b.setNextKinematicTranslation(p.o.position); b.setNextKinematicRotation(p.o.quaternion); } for (const e of play.marbles) if (e.b && !e.landed) { const y = play.pans[e.side < 0 ? 0 : 1].o.position.y - HANG + MARBLE + .12; if (e.b.translation().y < y) play.land(e); } };
  return { A, B, C, mode: 'earth', settle(dt = 1 / 60) { while (again.length) again.pop()(); carry(room.word, dt); carry(pins, dt); }, rouse,
    gravity(m) { if (m !== this.mode) rouse(A); this.mode = m; const g = { earth: -G * 1.5, moon: -G * .16, up: G * .9 }[m]; A.w.gravity = { x: 0, y: g, z: 0 }; A.items.forEach(i => { i.b.wakeUp(); if (m === 'moon') i.b.applyImpulse({ x: (Math.random() - .5) * i.b.mass(), y: i.b.mass() * (2 + Math.random() * 2), z: 0 }, true); }); },
    shake() { rouse(A); A.items.forEach(i => { const m = i.b.mass(); i.b.applyImpulse({ x: (Math.random() - .5) * 16 * m, y: (7 + Math.random() * 9) * m * (this.mode === 'up' ? -1 : 1), z: (Math.random() - .5) * 5 * m }, true); i.b.applyTorqueImpulse({ x: (Math.random() - .5) * m * 2, y: (Math.random() - .5) * m * 2, z: (Math.random() - .5) * m * 2 }, true); }); },
    blast(sim, x, y, z, pow) { rouse(sim); sim.items.forEach(i => { const a = i.b.translation(), dx = a.x - x, dy = a.y - y, dz = a.z - z, d = Math.hypot(dx, dy, dz) + .4; if (d > 4.5) return; const k = pow * i.b.mass() / d; i.b.applyImpulse({ x: dx / d * k * 1.4, y: (dy / d + .7) * k, z: dz / d * k * .4 }, true); i.b.applyTorqueImpulse({ x: dz * k * .05, y: 0, z: -dx * k * .05 }, true); }); },
    // set a word back up, letter by letter
    reset(sim, dt, on) { let out = 0; for (const it of sim.items) { if (!it.home || !it.word.loose) continue; const a = it.b.translation(), off = Math.hypot(a.x - it.hp.x, a.y - it.hp.y, a.z - it.hp.z); if (!on) { it.k = 0; continue; } const q = it.b.rotation(); if (off < .012 && Math.abs(Q.set(q.x, q.y, q.z, q.w).dot(it.hq)) > .9999) { if (it.k) { it.k = 0; it.b.setTranslation(it.hp, false); it.b.setRotation(it.hq, false); it.b.setLinvel({ x: 0, y: 0, z: 0 }, false); it.b.setAngvel({ x: 0, y: 0, z: 0 }, false); it.moved = true; } continue; } out++; it.k = Math.min(1, (it.k || 0) + dt * 1.6); const e = 1 - Math.pow(1 - it.k * .22, dt * 60); P.set(a.x, a.y, a.z).lerp(it.hp, e); P.y += Math.min(off, 1) * .05; Q.slerp(it.hq, e); it.b.setTranslation(P, true); it.b.setRotation(Q, true); it.b.setLinvel({ x: 0, y: 0, z: 0 }, true); it.b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
      if (on && !out) for (const w of sim.words) if (w.hold && w.loose) { w.loose = false; w.ease = 0; sim.items.forEach(i => { if (i.word === w) i.b.setEnabled(false); }); } },
  };
}
