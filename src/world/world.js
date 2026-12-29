import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, ToneMappingEffect, ToneMappingMode, SMAAEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { WindowCamera } from './view.js';
import { HeroBall } from './hero-ball.js';
import { buildRun, sampleRun, roomY, H } from './path.js';
import { shared, clamp, lerp } from './kit.js';
import { FLOORS } from './palette.js';
import { roof } from './rooms/roof.js';
import { listen } from './rooms/listen.js';
import { measure } from './rooms/measure.js';
import { make } from './rooms/make.js';
import { breakRoom } from './rooms/break.js';
import { play } from './rooms/play.js';
import { ground } from './rooms/ground.js';
import { basement } from './rooms/basement.js';

// the sun crosses the building once: morning on the roof, dusk on the street
const SUN = [
  [.72, .6, .62, '#ffe9c0', 4.2], [.5, .52, .9, '#f3eeff', 3.3], [.3, .6, .9, '#fffbe8', 3.0], [.12, .62, .9, '#ffe9d6', 3.5],
  [-.2, .66, .9, '#ffffff', 2.6], [-.42, .58, .9, '#ffeadf', 3.4], [-.75, .42, .8, '#ffb27a', 1.9], [-.8, .3, .8, '#ff9a5c', 1.2],
];
const AMB = [1.15, 1.75, 1.7, 1.6, 1.75, 1.6, 1.15, 1.9];

export class World {
  constructor(canvas, { quality = 2, only = null, word, back = '#f2a21a' } = {}) {
    this.canvas = canvas; this.q = quality;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = true;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(back);
    this.cam = new WindowCamera();
    this.run = buildRun(); this.ballPos = { x: 0, y: 0, z: 0, rot: 0 };
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.scene.add(this.sun, this.sun.target);
    const s = this.sun.shadow; s.mapSize.set(quality > 1 ? 3072 : 1536, quality > 1 ? 3072 : 1536); s.bias = -.0004; s.normalBias = .035; s.radius = 3.2;
    Object.assign(s.camera, { left: -13, right: 13, top: 10, bottom: -10, near: 1, far: 70 });
    this.amb = new THREE.AmbientLight('#fff', 1.8); this.scene.add(this.amb);
    this.ball = new HeroBall(this.scene, r);
    this.rooms = [roof, listen, measure, make, breakRoom, play, ground, basement].map((f, i) => only === null || only === i ? f(word) : null); this.rooms.forEach(o => o && this.scene.add(o.group));
    this.composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: quality > 1 ? 4 : 0 });
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    if (quality > 0) { const ao = this.ao = new N8AOPostPass(this.scene, this.cam, 10, 10); Object.assign(ao.configuration, { aoRadius: 1.5, distanceFalloff: .6, intensity: 3.2, halfRes: quality < 2, gammaCorrection: false, depthAwareUpsampling: true }); ao.setQualityMode(quality > 1 ? 'Medium' : 'Performance'); this.composer.addPass(ao); }
    const fx = [new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })]; if (quality < 2) fx.push(new SMAAEffect()); this.composer.addPass(new EffectPass(this.cam, ...fx));
    this.queue = []; this.floor = 0; this.t = 0; this.time = 0; this.mouse = { x: 0, y: 0, vx: 0 };
  }
  resize(w, h, dpr) { this.vw = w; this.vh = h; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.composer.setSize(w, h, false); this.aspect = w / h; }
  setLight(f) {
    const i = clamp(Math.floor(f), 0, SUN.length - 1), j = Math.min(i + 1, SUN.length - 1), u = f - i, a = SUN[i], b = SUN[j];
    const d = new THREE.Vector3(-lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)).normalize(); this.sunDir = d; shared.uSunY.value = d.y; this.ball.room.value.set(FLOORS[Math.min(i, 7)].light).lerp(new THREE.Color(FLOORS[Math.min(j, 7)].light), u);
    this.sun.color.set(a[3]).lerp(new THREE.Color(b[3]), u); this.sun.intensity = lerp(a[4], b[4], u); this.amb.intensity = lerp(AMB[i], AMB[j], u);
    const c = this.cam.win; this.sun.target.position.set(c.x, c.y, -2); this.sun.position.copy(this.sun.target.position).addScaledVector(d, 34); this.sun.target.updateMatrixWorld();
    this.ball.chromeMat.uniforms.uSun.value.copy(d); this.ball.chromeMat.uniforms.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * .3);
  }
  // a knock on the wall travels outward and lifts whatever it reaches
  pulse(x, y, power = 1, skip = null) { const p = new THREE.Vector3(); this.rooms.forEach((r, i) => { if (!r || Math.abs(i - this.floor) > .7) return; for (const k of r.pokes) { if (k.obj === skip) continue; k.obj.getWorldPosition(p); const d = Math.hypot(p.x - x, p.y - y); if (d < 5.5 * power + 1) this.queue.push({ at: d * .075, k }); } }); }
  frame(dt, { floor, t }) {
    this.queue = this.queue.filter(e => { e.at -= dt; if (e.at > 0) return true; e.k.kick(.6); return false; });
    this.time += dt; shared.uTime.value = this.time; this.t = t; this.floor = floor;
    const p = sampleRun(this.run, t, this.ballPos), c = this.cam, w = c.win;
    const k = this.vh / (this.stageH || this.vh); w.h = H * k; w.w = w.h * this.aspect; const slack = Math.max(0, 8.4 - w.w / 2), gx = floor > 6.02 ? 0 : p.x - (w.w < 9 ? 1.05 * clamp(1 - floor * 2) * clamp((p.x - 2) / 3) : 0); this.camX = this.camX === undefined ? gx : lerp(this.camX, gx, 1 - Math.exp(-dt * 7)); w.x = clamp(this.camX, -slack, slack); w.rest = clamp(this.startX ??= sampleRun(this.run, 0, {}).x, -slack, slack); // where the window stands before the push
    w.y = -H * floor - H * (k - 1) / 2 + (this.shake || 0) * .06;
    c.eye.set(this.mouse.x * 1.6, 1.7 + this.mouse.y * .8, 25); c.apply();
    this.ball.group.position.set(p.x, p.y, p.z); this.ball.set({ t, marks: this.run.marks }, p.rot); { const a = sampleRun(this.run, t - .02, this._a ||= {}), ax = a.x, ay = a.y, b = sampleRun(this.run, t + .02, this._a); this.ball.seat(b.x - ax, b.y - ay); this.ballSpeed = Math.hypot(b.x - ax, b.y - ay) / .04; }
    this.setLight(floor);
    this.rooms.forEach((r, i) => { if (!r) return; r.group.visible = Math.abs(i - floor) < 1.02; if (r.group.visible) r.update(dt, this); });
    this.ball.capture(); this.composer.render(dt);
  }
}
