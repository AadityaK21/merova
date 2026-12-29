import './styles/home.css';
import * as THREE from 'three';
import Lenis from 'lenis';
import { World } from './world/world.js';
import { FLOORS } from './world/palette.js';
import { roomY, H, FLOOR, SLAB } from './world/path.js';
import { FRONT } from './world/rooms/common.js';
import { Spring, clamp, lerp } from './world/kit.js';
import { tier, sharp } from './world/tier.js';
import { Director } from './director.js';
import { Letters } from './ui/letters.js';
import { Pins } from './ui/pins.js';
import { initPress, stepPress } from './ui/press.js';
import { initQuiz } from './ui/quiz.js';
import { Sound } from './ui/sound.js';
import { react } from './world/react.js';
import { initForm } from './ui/form.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, params = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const sections = $$('.floor'), sound = new Sound(), canvas = $('#world'), css = i => getComputedStyle(sections[i]);
const tint = sections.map((_, i) => ({ ink: css(i).getPropertyValue('--ink').trim(), bg: css(i).getPropertyValue('--bg').trim() }));
history.scrollRestoration = 'manual';

/* lift panel */
const lift = $('#lift'), NAMES = ['Roof', 'Listen', 'Measure', 'Make', 'Break', 'Play', 'Front door', 'Basement'];
lift.innerHTML = '<i class="lift__cab" aria-hidden="true"></i>' + FLOORS.map((f, i) => `<button type="button" data-floor="${i}" data-tint aria-label="${NAMES[i]}"><span>${f.key}</span><em>${NAMES[i]}</em></button>`).join('') + '<button type="button" class="lift__run" id="run" data-tint aria-label="Let it run" aria-pressed="false"><span><svg viewBox="0 0 16 16"><path d="M3 1.5v13l11-6.5z"/></svg></span><em>Let it run</em></button>';
const cab = $('.lift__cab'), liftBtns = $$('[data-floor]', lift);
initPress(sound, calm);
const letters = $$('.hop').map(e => new Letters(e, sections.indexOf(e.closest('.floor'))));
letters.forEach(L => { L.onPluck = (i, e) => { if (!calm) sound.play('felt', i, .35, e.clientX / innerWidth * 2 - 1); }; });

let W = null, live = null, D = null, pins = null, quiz = null, vw = innerWidth, vh = innerHeight, ch = vh, lenis = null, booted = false;
const pointer = { x: vw / 2, y: vh / 2, on: false }, S = { s: 0, t: 0, floor: 0, play: null, ride: null, mode: 'earth' };
const signEl = $('#front-door'), sign = { y: new Spring(-1.25, 60, 9), a: new Spring(0, 26, 1.7), on: false };
const bar = $('.bar'), pushBtn = $('#push'), cabS = { y: new Spring(0, 210, 19) }, shakeS = new Spring(0, 520, 15);

async function boot() {
  const q = params.has('nogl') ? -1 : tier(); if (q < 0) { plain(); return; }
  const num = $('#ride-num'), t0 = performance.now(), tick = () => new Promise(r => setTimeout(r, 0));
  await tick();
  try { W = new World(canvas, { quality: q }); } catch { plain(); return; }
  root.classList.add('gl'); W.dpr = sharp(q); D = new Director(W.run, sections); pins = new Pins(W, () => ({ vw, vh: ch })); pins.rail = $('#lift'); pinAll();
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); resize();
  // ride up: every floor is rendered once on the way, so nothing stutters later
  const culled = []; W.scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } }); // draw even what's off screen, so its shader is ready too
  for (let i = 7; i >= 0; i--) { num.textContent = FLOORS[i].key; const [a, b] = D.span[i]; W.frame(1 / 60, { floor: i, t: (a + b) / 2 }); W.ball.capture(true); await tick(); const left = 620 * (8 - i) / 8 - (performance.now() - t0); if (!calm && left > 0) await new Promise(r => setTimeout(r, left)); }
  culled.forEach(o => { o.frustumCulled = true; }); resize(); setupScroll(); bind(); initForm($('#enquiry'), { onSent: celebrate, sound });
  const hash = location.hash.slice(1), at = sections.findIndex(s => s.id === hash); if (hash === 'front-door' || hash === 'enquire') toDoor(true); else if (at > 0) jump(D.floorScroll(at, .2), true);
  booted = true; last = performance.now(); if (!params.has('hold')) requestAnimationFrame(loop);
  $('#ride').classList.add('open'); if (!calm && scrollY < 10) W.rooms[0].word.L.forEach((l, i) => { l.y.v = 1.5 + i * .35; l.y.s = 0; l.rz.kick((i % 2 ? 1 : -1) * 2); }); setTimeout(() => $('#ride').classList.add('gone'), 1200);
  if (params.has('hold')) physics();
  window.ready = true;
}
// 1 MB of physics engine, fetched once you're on your way down to the floors that need it
let asked = false; const physics = () => { if (asked) return; asked = true; import('./world/live.js').then(m => m.createLive(W)).then(l => { live = l; window.__live = l; if (S.mode !== 'earth') l.gravity(S.mode); }).catch(() => { asked = false; }); };

// no 3D on this machine: the same words, the same quiz and the same form, as a plain page
function plain() {
  root.classList.add('no-gl'); $('#ride').classList.add('gone'); canvas.remove(); const go = el => el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  $$('[data-floor]').forEach((b, i) => b.addEventListener('click', () => go(sections[i]))); pushBtn.addEventListener('click', () => go(sections[1])); $('[data-roof]').addEventListener('click', () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));
  $$('[data-tint]').forEach(e => { e.style.setProperty('--t-ink', '#1a0c04'); e.style.setProperty('--t-bg', '#fff1d6'); }); sign.on = true; signEl.classList.add('on'); goods(); initForm($('#enquiry'), {}); initQuiz($('#quiz'), { calm: true, sound, take: r => { fill(r); go(signEl); } });
  soundButton(); const spin = () => { requestAnimationFrame(spin); letters.forEach(L => L.step(1 / 60)); stepPress(1 / 60); }; spin();
}

/* every word and button is fixed to the thing it's about */
function pinAll() {
  const R = W.rooms, mid = () => W.cam.win.x;
  sections.forEach((s, i) => { const c = $('.cap', s); if (c) pins.add(c, i, () => [mid(), FLOOR - SLAB / 2, FRONT + .01], { keep: null }); });
  pushBtn.pin = pins.add(pushBtn, 0, () => [W.ballPos.x, W.ballPos.y + .86, 0], { ay: 1, keep: 10 });
  pins.add($('.keys'), 4, () => [mid(), 1.7 + 2.1 * 29.5 / 25, -4.5]);
  const g = () => { const k = Math.max(0, goods.k ?? 0), o = R[3].goods[k].o.position; return [o.x, o.y + 1.62, o.z]; }; goods.pin = pins.add($('#good-line'), 3, g, { ay: 1 });
  const P = R[5], side = s => () => { const q = P.pans[s < 0 ? 0 : 1].o, k = P.rig.scale.x; return [P.rig.position.x + q.position.x * k, P.rig.position.y + (q.position.y - 1.62) * k, P.rig.position.z + k]; };
  pins.add($('.quiz__q'), 5, () => [P.rig.position.x, P.rig.position.y + (P.word.tight ? 1.62 : 1.78), -2.4]); $$('.quiz__a').forEach(b => pins.add(b, 5, side(+b.dataset.side), { ay: P.word.tight ? 0 : .35, keep: 8 })); pins.add($('.quiz__end'), 5, () => [P.rig.position.x, P.rig.position.y + (P.word.tight ? 1.2 : .55), -1.6], { ay: .5 });
}

function resize() {
  vw = innerWidth; vh = innerHeight; D.measure(); W.stageH = D.vh; ch = canvas.clientHeight || vh; W.resize(canvas.clientWidth || vw, ch, W.dpr); W.narrow = vw <= 760;
  // someone in the old city is flying the Merova mark from their own roof
  if (W.narrow) { W.kiteX = 3.35; W.kiteY = 1.9; W.kiteS = .36; W.kiteA = [2.2, -2.6]; } else { W.kiteX = -Math.min(5.9, W.aspect * 5 - 1.6); W.kiteY = -1.05; W.kiteS = .52; W.kiteA = [-1.9, -2.9]; }
  pins.measure(); const top = sections.map(s => s.firstElementChild.getBoundingClientRect().top); letters.forEach(L => L.measure(top[L.room]));
  liftY = liftBtns.map(b => { const r = b.getBoundingClientRect(); return r.top + r.height / 2; }); tints = $$('[data-tint]').map(e => { const r = e.getBoundingClientRect(); return { e, y: r.top + r.height / 2, i: -1 }; }); tints.push({ e: lift, y: vh / 2, i: -1 }, { e: cab, y: vh / 2, i: -1 });
}
let liftY = [], tints = [];
function setupScroll() {
  if (!calm && !touch) { lenis = new Lenis({ lerp: .095, wheelMultiplier: .95, autoRaf: false }); }
  const stop = () => { if (S.play) { S.play = null; paintRun(); } if (S.ride) { S.ride = null; } }; addEventListener('wheel', stop, { passive: true }); addEventListener('touchstart', e => { if (!e.target.closest('button,a')) stop(); }, { passive: true }); addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key) && !e.target.closest('button,input,textarea,select')) stop(); });
}
const setScroll = s => { if (lenis) lenis.scrollTo(s, { immediate: true, force: true }); else scrollTo(0, s); S.s = s; };
// take the lift: an eased ride whose length depends on the distance
function jump(s, now = false, done = null) { S.play = null; paintRun(); s = clamp(s, 0, D.max); if (now || calm) { setScroll(s); done && setTimeout(done, 60); return; } const from = scrollY, d = Math.abs(s - from); if (d > vh * .6) sound.play('lift', clamp(d / vh, 0, 20), .8); S.ride = { from, to: s, t: 0, T: clamp(.7 + d / vh * .13, .7, 2.6), done }; }
const toDoor = (now, done) => jump(D.floorScroll(6, .72), now, done);
function play(until, rate) { if (calm) { jump(D.scrollFor(until)); return; } S.ride = null; S.play = { t: D.at(scrollY).t, until, rate }; paintRun(); }
const paintRun = () => { const b = $('#run'), on = !!S.play; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Pause' : 'Let it run'); $('em', b).textContent = on ? 'Pause' : 'Let it run'; $('path', b).setAttribute('d', on ? 'M3 2h3.6v12H3zM9.4 2H13v12H9.4z' : 'M3 1.5v13l11-6.5z'); };
const push = () => { sound.play('stone', 0, 1); if (!calm) { letters[0].hop(vw * .8, .5, vw); W.rooms[0].word.L.forEach((l, i) => l.z.kick(-3 - i)); } play(W.run.marks.land1 + 4.6, 1); };

function goods() {
  const list = $$('#goods button'), note = $('#good-line');
  const pick = (k, loud) => { goods.k = k; list.forEach((b, j) => b.setAttribute('aria-pressed', j === k)); if (note.textContent !== list[k].dataset.line) { note.textContent = list[k].dataset.line; note.classList.remove('in'); void note.offsetWidth; note.classList.add('in'); if (goods.pin) { goods.pin.w = note.offsetWidth; goods.pin.h = note.offsetHeight; } } W?.rooms[3].focus(k); $('#q-type').value = list[k].dataset.type; if (loud) sound.play('wood', k * 3, .8); };
  list.forEach((b, k) => { b.addEventListener('click', () => pick(k, true)); b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') pick(k, true); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) pick(k); }); });
  pick(0); goods.pick = pick;
}
function soundButton() { const sb = $('#sound'), paint = () => { sb.setAttribute('aria-pressed', sound.on); $('.chip__txt', sb).textContent = sound.on ? 'Sound on' : 'Sound off'; }; sb.addEventListener('click', () => { sound.toggle(); paint(); }); }
function fill(r) { $('#q-type').value = r.type; $('#q-time').value = r.time; const i = $('#q-idea'); i.value = r.idea; i.dispatchEvent(new Event('input', { bubbles: true })); }

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3(); let hover = null, grab = null;
function aim(e) { pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = true; ndc.set(e.clientX / vw * 2 - 1, -(e.clientY / ch) * 2 + 1); ray.setFromCamera(ndc, W.cam); }
const solid = e => e.target.closest?.('a,button,input,select,textarea,label,.sign__board,.papers,.quiz__end');
function pick() {
  const f = W.floor, objs = [], map = new Map(), add = (o, v) => { objs.push(o); map.set(o, v); };
  W.rooms.forEach((r, i) => { if (Math.abs(i - f) > .98) return; for (const p of r.pokes) add(p.obj, p); const sim = live && (i === 4 ? live.A : i === 6 ? live.B : null); if (sim) for (const it of sim.items) add(it.mesh, { item: it, sim, over: it.word ? on => r.over(it.word.L.find(l => l.g === it.mesh), on) : null }); });
  if (f < .6 && W.ball.group.visible) add(W.ball.group, { ball: true });
  const h = ray.intersectObjects(objs, true)[0]; if (!h) return null; let o = h.object; while (o && !map.has(o)) o = o.parent; return o ? { ...map.get(o), point: h.point, obj: o } : null;
}
// pointing at something is enough to make it answer
function setHover(h) {
  if ((h?.obj || null) === (hover?.obj || null)) return; hover?.over?.(false); hover = h; document.body.style.cursor = h ? (h.item ? 'grab' : 'pointer') : ''; if (!h || calm) return;
  const pan = pointer.x / vw * 2 - 1; if (h.over) h.over(true); else if (h.kick) h.kick(.34); else if (h.item && !h.sim.grab) { const m = h.item.b.mass(); h.item.b.applyImpulse({ x: 0, y: m * 2.1 * (S.mode === 'up' ? -1 : 1), z: 0 }, true); h.item.b.applyTorqueImpulse({ x: 0, y: 0, z: (Math.random() - .5) * m * .5 }, true); }
  if (h.note) sound.play(h.note[0], h.note[1], .3, pan); else if (h.item) sound.play(h.item.word ? 'block' : 'clay', h.item.word ? h.item.word.L.findIndex(l => l.g === h.obj) : (h.obj.id % 6), .22, pan); else if (h.ball) W.ball.group.userData.nudge?.();
}
function bind() {
  let queued = null, busy = false;
  addEventListener('pointermove', e => { if (e.pointerType === 'touch' && !grab) return; aim(e); if (grab) { moveGrab(); return; } queued = e; if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; setHover(solid(queued) ? null : pick()); }); }, { passive: true });
  const target = new THREE.Vector3(), moveGrab = () => { const o = ray.ray.origin, d = ray.ray.direction, k = (grab.z - o.z) / d.z; target.set(o.x + d.x * k, o.y + d.y * k - grab.sim.y0, grab.z); grab.g.target.copy(target); };
  addEventListener('pointerdown', e => {
    if (solid(e) || e.button) return; aim(e); const h = pick(), pan = e.clientX / vw * 2 - 1;
    if (h?.ball) { push(); return; }
    if (h?.item) { const a = h.item.b.translation(), z = clamp(h.point.z, -3.0, .9); grab = { sim: h.sim, z, g: { it: h.item, target: new THREE.Vector3(h.point.x, h.point.y - h.sim.y0, z), off: { x: (h.point.x - a.x) * .6, y: (h.point.y - h.sim.y0 - a.y) * .6 } } }; live.rouse(h.sim); h.sim.grab = grab.g; document.body.style.cursor = 'grabbing'; sound.play(h.item.word ? 'block' : 'clay', 2, .7, pan); if (e.pointerType === 'touch') canvas.style.touchAction = 'none'; return; }
    if (h) { h.kick(1); sound.play(h.note[0], h.note[1], 1, pan); if (h.service !== undefined) goods.pick(h.service); W.pulse(h.point.x, h.point.y, .35, h.obj); }
    else { const p = W.cam.at(e.clientX, e.clientY, vw, ch, -1, hitP); W.pulse(p.x, p.y, 1); W.rooms[clamp(Math.round(W.floor), 0, 7)].word?.hop(p.x, .55); sound.play('stone', 1, .7, pan); if (live) { const i = Math.round(W.floor); if (i === 4) live.blast(live.A, p.x, p.y - live.A.y0, -1.5, 13); if (i === 6) live.blast(live.B, p.x, p.y - live.B.y0, 0, 7); } }
    if (!calm) letters.filter(L => Math.abs(L.room - W.floor) < .6).forEach(L => L.hop(e.clientX, .22, vw));
  });
  addEventListener('touchmove', e => { if (grab) e.preventDefault(); }, { passive: false });
  const drop = () => { if (!grab) return; grab.sim.grab = null; grab = null; document.body.style.cursor = ''; canvas.style.touchAction = ''; }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('blur', drop);
  document.addEventListener('pointerleave', () => { pointer.on = false; setHover(null); });
  liftBtns.forEach((b, i) => { b.addEventListener('click', () => jump(D.floorScroll(i, i === 0 || i === 7 ? 0 : i === 6 ? .72 : .3))); });
  $('#run').addEventListener('click', () => { if (S.play) { S.play = null; paintRun(); } else { if (D.at(scrollY).i >= 6) setScroll(0); play(W.run.marks.strikeEnd, .62); } });
  pushBtn.addEventListener('click', push); $('[data-roof]').addEventListener('click', () => jump(0));
  $$('a[href="#front-door"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); toDoor(a.classList.contains('skip'), () => $('#q-name').focus({ preventScroll: true })); }));
  // tabbing to something on another floor takes you there
  sections.forEach((s, i) => s.addEventListener('focusin', e => { if (i === 6) { if (!sign.on) { toDoor(true); sign.y.v = -.3; } return; } if (e.target.matches(':focus-visible') && Math.round(W.floor) !== i) jump(D.floorScroll(i, i === 0 || i === 7 ? 0 : .3), true); }));
  soundButton();
  const mode = m => { S.mode = m; live?.gravity(m); $$('[data-gravity]').forEach(o => o.setAttribute('aria-pressed', o.dataset.gravity === m)); };
  $$('[data-gravity]').forEach(b => b.addEventListener('click', () => { const on = S.mode !== b.dataset.gravity; mode(on ? b.dataset.gravity : 'earth'); S.fix = 0; sound.play('gravity', on ? (b.dataset.gravity === 'up' ? 2 : 1) : 0, .8); }));
  $('[data-shake]').addEventListener('click', () => { S.fix = 0; live?.shake(); shakeS.kick(3.4); sound.play('boom', 0, .9); if (!calm) letters.filter(L => L.room === 4).forEach(L => L.hop(vw * .5, .8, vw)); });
  $('[data-fix]').addEventListener('click', () => { mode('earth'); S.fix = 2.6; sound.play('mend', 0, .9); });
  const P = W.rooms[5]; P.onland = e => sound.play('marble', e.o.id, 1, e.side * .5);
  quiz = initQuiz($('#quiz'), { calm, sound, drop: (s, k) => P.marble(s, k), lean: s => P.lean(s), empty: () => P.empty(), changed: () => pins.measure(), take: r => { fill(r); toDoor(false, () => $('#q-name').focus({ preventScroll: true })); } });
  goods(); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (touch && Math.abs(innerWidth - vw) < 2) return; resize(); }, 120); }); document.fonts.ready.then(resize);
  document.addEventListener('visibilitychange', () => { last = performance.now(); sound.rest(document.hidden); });
}
function celebrate() { if (!live) return; live.rouse(live.B); live.B.items.forEach((it, k) => setTimeout(() => { it.b.applyImpulse({ x: 0, y: 11 * it.b.mass(), z: 0 }, true); sound.play('block', k, .8); setTimeout(() => { S.cheer = 1.6; }, 500); }, k * 90)); }

/* things that happen when the ball touches something, whichever way time is running */
let events = []; const fire = (e, p) => {
  const pan = clamp(e.x / (W.cam.win.w / 2), -1, 1), px = (e.x - W.cam.win.x) / W.cam.win.w * vw + vw / 2, cur = clamp(Math.round(W.floor), 0, 7);
  react(W, e, p, pan, sound); if (e.kind === 'domino' && e.i === 15) shakeS.kick(2.2 * p); if (e.kind === 'pipe' && e.y < roomY(6) + 5) shakeS.kick(1.2 * p); if (calm) return;
  const big = { drum: 1 - (e.i || 0) * .15, machine: 1, pop: .9, pipe: .7, pad: .45, floor: .35, wall: .2, clank: .25 }[e.kind] ?? (e.i === 15 ? 1 : .08 + e.i * .02); if (big <= .1) return;
  letters.forEach(L => { if (L.room === cur) L.hop(px, big * p, vw); }); if (cur !== 1 && cur !== 5) W.rooms[cur].word?.hop(e.x, big * p * .8);
};

let last = 0, slow = 0, seen = 0, prevFloorI = -1;
function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; step(clamp(raw, .001, .05)); // keep it smooth on weaker GPUs: shed resolution first, then ambient occlusion
  if (!document.hidden && raw < .2) { seen++; slow = slow * .96 + raw * 1000 * .04; if (seen > 90 && slow > 23) { seen = 0; if (W.dpr > 1.05) { W.dpr = Math.max(1, W.dpr * .78); } else if (W.ao?.enabled) W.ao.enabled = false; else if (W.dpr > .7) W.dpr *= .85; W.resize(canvas.clientWidth, canvas.clientHeight, W.dpr); } } }
function step(dt) {
  if (S.ride) { const r = S.ride; r.t += dt / r.T; const u = clamp(r.t), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; setScroll(lerp(r.from, r.to, e)); if (u >= 1) { S.ride = null; r.done?.(); } }
  else if (S.play) { const p = S.play; p.t += dt * p.rate; if (p.t >= p.until) { p.t = p.until; S.play = null; paintRun(); } setScroll(D.scrollFor(p.t)); }
  lenis?.raf(performance.now());
  const s = lenis && !S.ride && !S.play ? lenis.animatedScroll : scrollY, st = D.at(clamp(s, 0, D.max)); S.st = st;
  let tt = st.t; if (calm && st.i < 7) { const [a, b] = D.span[st.drop > .5 ? Math.min(6, st.i + 1) : st.i]; tt = lerp(a, b, st.i === 0 && st.drop <= .5 ? 0 : .6); }
  const pt = S.t; S.t = Math.abs(tt - S.t) > 5 || calm ? tt : lerp(S.t, tt, 1 - Math.exp(-dt * 22));
  if (!events.length) { const m = W.rooms[2].falls; let c = 0; events = [...W.run.events.map(e => e.kind === 'clank' ? { ...e, n: c++ } : e), ...m.map((t, i) => ({ t, kind: 'domino', i, x: 3 - i * .55, y: roomY(2) - 3, power: .3 + i * .045 }))].sort((a, b) => a.t - b.t); }
  if (!asked && st.floor > .55) physics();
  const v = (S.t - pt) / dt, lo = Math.min(pt, S.t), hi = Math.max(pt, S.t); if (hi - lo < .6 && !calm) { let n = 0; for (const e of events) if (e.t > lo && e.t <= hi && n++ < 4) fire(e, clamp(Math.abs(v) * .55, .22, 1) * (e.power ?? 1) * (S.ride ? .45 : 1)); }
  // eye follows the pointer; the page plane never moves
  const look = pointer.on && !touch && !calm, mx = look ? pointer.x / vw * 2 - 1 : Math.sin(performance.now() / 4200) * (touch && !calm ? .35 : 0), my = look ? -(pointer.y / vh * 2 - 1) : 0, ox = W.mouse.x; W.mouse.x += (mx - W.mouse.x) * (1 - Math.exp(-dt * 4)); W.mouse.y += (my - W.mouse.y) * (1 - Math.exp(-dt * 4)); W.mouse.vx = (W.mouse.x - ox) / dt; W.pointer = pointer.on && W.floor < .8 ? W.cam.at(pointer.x, pointer.y, vw, ch, -.4, W._p ||= new THREE.Vector3()) : null;
  W.shake = calm ? 0 : shakeS.step(dt);
  if (live) {
    live.settle(dt); const b = W.ballPos, hit = (kind, floor, div) => (f, x) => { if (f > floor) sound.play(kind, (Math.random() * 6) | 0, clamp(f / div, .05, 1), clamp(x / 8, -1, 1)); };
    if (st.floor > 3.3 && st.floor < 4.9) { S.fix = Math.max(0, (S.fix || 0) - dt); live.reset(live.A, dt, S.fix > 0 && !live.A.grab); live.A.setBall(b, S.t > W.run.marks.land4 - .55 && S.t < W.run.marks.leave4 + .4); live.A.step(dt, hit('clay', 900, 9000)); }
    // out of sight, put the ledge back in order
    if (st.floor < 3 || st.floor > 5.2) { if (S.tidy > 0) { S.tidy--; live.reset(live.A, 1, true); live.A.step(1 / 60); } } else S.tidy = 4;
    if (st.floor > 5.2 && st.floor < 6.95) { const before = S.t < W.run.marks.land6 + .02, cheer = S.cheer > 0; if (cheer) S.cheer -= dt; live.reset(live.B, dt, (before || cheer) && !live.B.grab); const P = W.rooms[6].word, near = b.x - (P.g.position.x + P.width / 2) < 1.1; if (near && !before && !cheer && !P.loose) live.rouse(live.B); live.B.setBall(b, S.t > W.run.marks.land6 - .4 && !cheer); live.B.step(dt, hit('block', 1200, 9000)); }
    if (st.floor > 4.1 && st.floor < 5.95) { live.C.move(dt); live.C.step(dt, hit('marble', 260, 1500)); }
  }
  W.frame(dt, { floor: st.floor, t: S.t }); const air = !W.ball.group.visible || !W.run.down.some(([a, b]) => S.t >= a && S.t <= b); sound.roll(air ? 0 : Math.abs(v) * W.ballSpeed, clamp(W.ballPos.x / 8, -1, 1), clamp(Math.round(st.floor), 0, 7)); sound.at(st.floor);
  pins.step(st.floor); letters.forEach(L => L.step(dt)); stepPress(dt); ui(st, dt);
}
function ui(st, dt) {
  const cur = clamp(Math.round(st.floor - .02), 0, 7); if (cur !== prevFloorI) { liftBtns.forEach((b, i) => b.setAttribute('aria-current', i === cur)); if (prevFloorI >= 0) sound.play('latch', cur, .35); prevFloorI = cur; $('meta[name=theme-color]').content = tint[cur].bg; if (cur === 3) goods.pick(goods.k ?? 0); }
  for (const t of tints) { const wy = -H * st.floor + (.5 - t.y / D.vh) * H, i = clamp(Math.ceil((-wy - 4.6) / H), 0, 7); if (i !== t.i) { t.i = i; t.e.style.setProperty('--t-ink', tint[i].ink); t.e.style.setProperty('--t-bg', tint[i].bg); if (t.e === cab) cab.style.background = tint[i].ink; } }
  const n = clamp(st.floor, 0, 7), size = 47; cabS.y.to = Math.round(n * 1000) / 1000 * size; const y = calm ? (cabS.y.v = cabS.y.to) : cabS.y.step(dt), sq = clamp(Math.abs(cabS.y.s) * .0011, 0, .5); cab.style.transform = `translateY(${y.toFixed(1)}px) scale(${1 - sq * .4}, ${1 + sq})`;
  // the sign drops in on its cords and swings
  const on = (st.i === 6 && st.p > .4) || st.i === 7; if (on !== sign.on) { sign.on = on; signEl.classList.add('on'); signEl.style.pointerEvents = on ? '' : 'none'; sign.y.to = on ? 0 : -1.25; if (on) { sign.a.kick(1.6); sound.play('chain', 0, .7); } } const sy = calm ? (sign.y.v = sign.y.to) : sign.y.step(dt); if (!calm) { sign.a.s += -W.mouse.vx * dt * .5; sign.a.step(dt); } const sv = lenis ? lenis.velocity * .00025 : 0; sign.a.s += sv * dt * 30; signEl.style.transform = `translate3d(0, ${(sy * vh).toFixed(1)}px, 0) rotate(${(clamp(sign.a.v, -.5, .5) * 5).toFixed(3)}deg)`; if (!on && sy < -1.2) signEl.classList.remove('on');
  W.rooms[6].hush = lerp(W.rooms[6].hush ?? 0, on ? 1 : 0, 1 - Math.exp(-dt * 6));
  // the push button rides on the ball until the ball leaves
  const rest = st.i === 0 && st.p < .05 && !S.play; pushBtn.classList.toggle('gone', !rest); bar.classList.toggle('away', vw <= 760 && scrollY > D.S[7].top + 24);
}
// used by the scripts: jump to a scroll position and advance the clock by hand
window.__go = (s, n = 90) => { setScroll(s); for (let i = 0; i < n; i++) step(1 / 60); }; window.__d = () => ({ D, W, S, live, quiz, pins, sound });
boot();
