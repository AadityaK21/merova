// Runs the domino chain in Rapier against the real ball path and records it, so scroll can play it both ways.
import RAPIER from '@dimforge/rapier3d-compat'; import fs from 'node:fs';
import { buildRun, sampleRun, G, R, FLOOR, roomY } from '../src/world/path.js'; import { DOMINOES, FPS } from '../src/world/dominoes.js';
await RAPIER.init();
const run = buildRun(), m = run.marks, w = new RAPIER.World({ x: 0, y: -G * 3.0, z: 0 }), sub = 4; w.timestep = 1 / (FPS * sub); w.numSolverIterations = 12;
const y0 = roomY(2) + FLOOR;
w.createCollider(RAPIER.ColliderDesc.cuboid(13, .5, 4).setTranslation(0, y0 - .5, -2).setFriction(.7).setRestitution(0));
const bodies = DOMINOES.map(d => { const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(d.x, d.y, d.z).setCcdEnabled(true).setAngularDamping(.12)); w.createCollider(RAPIER.ColliderDesc.roundCuboid(d.d / 2 - .012, d.h / 2 - .012, d.w / 2 - .012, .012).setFriction(.35).setRestitution(.02).setDensity(1), b); return b; });
const p = {}; sampleRun(run, m.land2, p);
const ball = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z)); w.createCollider(RAPIER.ColliderDesc.ball(R).setFriction(.2), ball);
const t0 = m.land2, t1 = m.leave2 + 2.2, frames = Math.ceil((t1 - t0) * FPS), out = new Int16Array(frames * bodies.length * 7), falls = bodies.map(() => null);
for (let f = 0; f < frames; f++) {
  for (let s = 0; s < sub; s++) { sampleRun(run, t0 + (f + s / sub) / FPS, p); ball.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z }); w.step(); }
  bodies.forEach((b, k) => { const a = b.translation(), q = b.rotation(), o = (f * bodies.length + k) * 7, d = DOMINOES[k]; [a.x - d.x, a.y - d.y, a.z - d.z].forEach((v, i) => out[o + i] = Math.round(Math.max(-8, Math.min(8, v)) * 4000)); [q.x, q.y, q.z, q.w].forEach((v, i) => out[o + 3 + i] = Math.round(v * 32000)); if (falls[k] === null && Math.abs(2 * Math.asin(Math.min(1, Math.abs(q.z)))) > .25) falls[k] = +(t0 + f / FPS).toFixed(2); });
}
fs.writeFileSync('src/data/dominoes.bin', Buffer.from(out.buffer)); fs.writeFileSync('src/data/dominoes.json', JSON.stringify({ t0: +t0.toFixed(4), frames, n: bodies.length, falls }));
console.log('land2', m.land2.toFixed(2), 'leave2', m.leave2.toFixed(2), 'frames', frames, 'KB', out.byteLength / 1024 | 0, '\nfalls', falls.join(' '));
console.log('last final', bodies.at(-1).translation(), bodies.at(-1).rotation(), '\nfirst final', bodies[0].translation());
