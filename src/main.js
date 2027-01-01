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
import { Seam } from './ui/seam.js';
import { initPress, stepPress } from './ui/press.js';
import { initQuiz } from './ui/quiz.js';
import { Sound } from './ui/sound.js';
import { react } from './world/react.js';
import { initForm } from './ui/form.js';
import { Work } from './work.js';
import { Forest } from './forest.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, params = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const sections = $$('.floor'), sound = new Sound(), canvas = $('#world'), css = i => getComputedStyle(sections[i]);
const tint = sections.map((_, i) => ({ ink: css(i).getPropertyValue('--ink').trim(), bg: css(i).getPropertyValue('--bg').trim() }));
tint.push({ ink: '#0b0b0c', bg: '#c9c8c4' }, { ink: '#fff', bg: '#141c18' });   // the design work, below the basement: the steel, then the forest
history.scrollRestoration = 'manual';

/* lift panel */
const lift = $('#lift'), NAMES = ['Roof', 'Listen', 'Measure', 'Make', 'Break', 'Play', 'Front door', 'Basement', 'Work'];
lift.innerHTML = '<i class="lift__cab" aria-hidden="true"></i>' + [...FLOORS, { key: 'W' }].map((f, i) => `<button type="button" data-floor="${i}" data-tint aria-label="${NAMES[i]}"><span>${f.key}</span><em>${NAMES[i]}</em></button>`).join('') + '<button type="button" class="lift__run" id="run" data-tint aria-label="Let it run" aria-pressed="false"><span><svg viewBox="0 0 16 16"><path d="M3 1.5v13l11-6.5z"/></svg></span><em>Let it run</em></button>';
const cab = $('.lift__cab'), liftBtns = $$('[data-floor]', lift);
initPress(sound, calm);
const letters = $$('.hop').map(e => new Letters(e, sections.indexOf(e.closest('.floor'))));
letters.forEach(L => { L.onPluck = (i, e) => { if (!calm) sound.play('felt', i, .35, e.clientX / innerWidth * 2 - 1); }; });

let work = null, forest = null, W = null, live = null, D = null, pins = null, seam = null, quiz = null, vw = innerWidth, vh = innerHeight, ch = vh, lenis = null, booted = false;
const pointer = { x: vw / 2, y: vh / 2, on: false }, S = { s: 0, t: 0, floor: 0, play: null, ride: null, mode: 'earth' };
const signEl = $('#front-door'), sign = { y: new Spring(-1.25, 60, 9), a: new Spring(0, 26, 1.7), on: false };
const bar = $('.bar'), pushBtn = $('#push'), cabS = { y: new Spring(0, 210, 19) }, shakeS = new Spring(0, 520, 15);

async function boot() {
  const q = params.has('nogl') ? -1 : tier(); if (q < 0) { plain(); return; }
  const num = $('#ride-num'), t0 = performance.now(), tick = () => new Promise(r => setTimeout(r, 0));
  await tick();
  try { W = new World(canvas, { quality: q }); } catch { plain(); return; }
  root.classList.add('gl'); W.dpr = sharp(q); D = new Director(W.run, sections); pins = new Pins(W, () => ({ vw, vh: ch })); pins.rail = $('#lift'); pinAll(); work = new Work($('#work'), { still: calm || !!navigator.connection?.saveData, few: touch, sound, room: (bg, ink) => { Object.assign(tint[8], { bg, ink }); seam.retint(8); if (prevFloorI === 8 && !forest?.covers) $('meta[name=theme-color]').content = bg; } }); forest = new Forest($('#after-you'), { still: work.still, few: touch, sound }); seam = new Seam(W, [bar, lift], tint, () => ({ vw, vh: ch }), () => [work.y, forest.y]);
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); resize();
  const cold = warm();
  // ride up: every floor is rendered once on the way, so nothing stutters later
  const culled = []; W.scene.traverse(o => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } }); // draw even what's off screen, so its shader is ready too
  for (let i = 7; i >= 0; i--) { num.textContent = FLOORS[i].key; const [a, b] = D.span[i]; W.frame(1 / 60, { floor: i, t: (a + b) / 2 }); W.ball.capture(true); await tick(); const left = 620 * (8 - i) / 8 - (performance.now() - t0); if (!calm && left > 0) await new Promise(r => setTimeout(r, left)); }
  culled.forEach(o => { o.frustumCulled = true; }); resize(); if (!params.has('hold')) await fit(tick); setupScroll(); bind(); initForm($('#enquiry'), { onSent: celebrate, sound });
  const hash = location.hash.slice(1), at = sections.findIndex(s => s.id === hash); if (hash === 'front-door' || hash === 'enquire') toDoor(true); else if (hash === 'work') jump(work.glowing, true); else if (hash === 'after-you') jump(forest.best, true); else if (hash === 'balloon-dog') jump($('#balloon-dog').offsetTop, true); else if (at > 0) jump(D.floorScroll(at, .2), true);
  cold(); booted = true; last = performance.now(); if (!params.has('hold')) requestAnimationFrame(loop);
  $('#ride').classList.add('open'); if (!calm && scrollY < 10) W.rooms[0].word.L.forEach((l, i) => { l.y.v = 1.5 + i * .35; l.y.s = 0; l.rz.kick((i % 2 ? 1 : -1) * 2); }); setTimeout(() => $('#ride').classList.add('gone'), 1200);
  if (params.has('hold')) physics(); else if (!navigator.connection?.saveData) setTimeout(physics, calm ? 0 : 1250);
  window.ready = true;
}
// The browser also prepares each new kind of drawing the first time it's on screen, which costs a few frames. Show it the form and the two-tone header once, all but invisible, while the doors are shut.
function warm() {
  const box = document.createElement('div'); box.className = 'warm'; box.inert = true; box.setAttribute('aria-hidden', 'true');
  for (const e of [signEl, bar, lift]) { const c = e.cloneNode(true); [c, ...c.querySelectorAll('*')].forEach(n => { n.removeAttribute('id'); n.removeAttribute('for'); n.removeAttribute('name'); n.removeAttribute('aria-live'); }); c.classList.add('on'); if (e !== signEl) { c.classList.add('cut'); c.style.setProperty('--cut', '31.5px'); } box.append(c); }
  document.body.append(box); return () => box.remove();
}
// Behind the closed doors, time the two heaviest floors and settle on how sharp the picture can be. Doing it here means it never has to change while you're scrolling.
async function fit(tick) {
  const gl = W.renderer.getContext(), px = new Uint8Array(4), time = f => { const [a, b] = D.span[f], t = performance.now(); W.frame(1 / 60, { floor: f, t: (a + b) / 2 }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  const cost = async () => { let c = 0; for (const f of [4, 1]) { let m = 1e9; for (let k = 0; k < 5; k++) { m = Math.min(m, time(f)); if (k & 1) await tick(); } c = Math.max(c, m); } return c; };
  let c = await cost(); const room = 12.5; if (c > room * 1.5 && W.ao) { W.ao.enabled = false; c = await cost(); }
  if (c > room) { W.dpr = Math.max(Math.min(.75, W.dpr), W.dpr * Math.sqrt(room / c)); resize(); } W.fit = { ms: c, dpr: W.dpr };
}
// 1 MB of physics engine. Fetched while you're still looking at the roof, so that starting it never lands in the middle of a fall; on a metered connection, only once you're on your way down.
let asked = false; const physics = () => { if (asked) return; asked = true; import('./world/live.js').then(m => m.createLive(W)).then(l => { live = l; window.__live = l; if (S.mode !== 'earth') l.gravity(S.mode); }).catch(() => { asked = false; }); };

// no 3D on this machine: the same words, the same quiz and the same form, as a plain page
function plain() {
  root.classList.add('no-gl'); $('#ride').classList.add('gone'); canvas.remove(); const go = el => el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  new Work($('#work'), { still: true }); new Forest($('#after-you'), { still: true }); $$('[data-floor]').forEach((b, i) => b.addEventListener('click', () => go(sections[i] || $('#work')))); pushBtn.addEventListener('click', () => go(sections[1])); $('[data-roof]').addEventListener('click', () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })); if (location.hash === '#balloon-dog') go($('#balloon-dog'));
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

// where you are, in floors instead of pixels, so turning a phone or resizing the window leaves you in the same room
function place() {
  const s = S.now, { i, p, drop } = S.st, a = D.S[7].top, under = s >= work.top ? (s < forest.top ? work : forest) : null, k = under ? (s - under.top) / under.hold : (s - a) / (work.top - a);
  if (under) return () => under.top + under.hold * k; if (i === 7) return () => D.S[7].top + (work.top - D.S[7].top) * k; return () => D.S[i].top + D.S[i].hold * p + D.vh * drop;
}
function resize() {
  vw = innerWidth; vh = innerHeight; D.measure(); W.stageH = D.vh; ch = canvas.clientHeight || vh; W.resize(canvas.clientWidth || vw, ch, W.dpr); W.narrow = vw <= 760;
  // someone in the old city is flying the Merova mark from their own roof
  if (W.narrow) { W.kiteX = 3.35; W.kiteY = 1.9; W.kiteS = .36; W.kiteA = [2.2, -2.6]; } else { W.kiteX = -Math.min(5.9, W.aspect * 5 - 1.6); W.kiteY = -1.05; W.kiteS = .52; W.kiteA = [-1.9, -2.9]; }
  pins.measure(); const top = sections.map(s => s.firstElementChild.getBoundingClientRect().top); letters.forEach(L => L.measure(top[L.room]));
  seam.measure(); work.measure(); forest.measure();
}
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
  const pick = (k, loud, mine = true) => { goods.k = k; note.setAttribute('aria-live', mine ? 'polite' : 'off'); list.forEach((b, j) => b.setAttribute('aria-pressed', j === k)); if (note.textContent !== list[k].dataset.line) { note.textContent = list[k].dataset.line; note.classList.remove('in'); void note.offsetWidth; note.classList.add('in'); if (goods.pin) { goods.pin.w = note.offsetWidth; goods.pin.h = note.offsetHeight; } } W?.rooms[3].focus(k); if (mine) $('#q-type').value = list[k].dataset.type; if (loud) sound.play('wood', k * 3, .8); };
  list.forEach((b, k) => { b.addEventListener('click', () => pick(k, true)); b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') pick(k, true); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) pick(k); }); });
  pick(0); goods.pick = pick;
}
function soundButton() { const sb = $('#sound'), paint = () => { sb.setAttribute('aria-pressed', sound.on); $('.chip__txt', sb).textContent = sound.on ? 'Sound on' : 'Sound off'; }; sb.addEventListener('click', () => { sound.toggle(); paint(); }); }
function fill(r) { $('#q-type').value = r.type; $('#q-time').value = r.time; const i = $('#q-idea'); i.value = r.idea; i.dispatchEvent(new Event('input', { bubbles: true })); }

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), near = new THREE.Vector3(); let hover = null, grab = null;
let recheck = () => {}, moveGrab = () => {}, checked = 0;
const sight = () => { ndc.set(pointer.x / vw * 2 - 1, -(pointer.y / ch) * 2 + 1); ray.setFromCamera(ndc, W.cam); };
function aim(e) { pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = true; sight(); }
const solid = e => e.target.closest?.('a,button,input,select,textarea,label,.sign__board,.papers,.quiz__end,.work,.forest');
function pick() {
  const f = W.floor, objs = [], map = new Map(), add = (o, v) => { objs.push(o); map.set(o, v); }, loose = [];
  W.rooms.forEach((r, i) => { if (Math.abs(i - f) > .98) return; for (const p of r.pokes) if (p.obj.visible) add(p.hit || p.obj, p); const sim = live && (i === 4 ? live.A : i === 6 ? live.B : null); if (sim) for (const it of sim.items) { const l = it.word?.L.find(l => l.g === it.mesh), v = { item: it, sim, letter: l, over: on => l ? r.over(l, on) : live.point(it, on) }; add(l ? l.hit : it.mesh, v); if (!l) loose.push(v); } });
  if (f < .6 && W.ball.group.visible) add(W.ball.group, { ball: true });
  const h = ray.intersectObjects(objs, true)[0]; if (h) { let o = h.object; while (o && !map.has(o)) o = o.parent; return o ? { ...map.get(o), point: h.point, obj: o } : null; }
  // near enough counts: the hole in a ring, or the space under an arch, belongs to the piece round it
  let b = null, d = 1; for (const v of loose) { const m = v.item.mesh, r = m.geometry.boundingSphere?.radius || .5, q = ray.ray.distanceToPoint(m.getWorldPosition(near)) / (r * .75); if (q < d) { d = q; b = v; } } if (!b) return null;
  b.item.mesh.getWorldPosition(near); return { ...b, point: ray.ray.closestPointToPoint(near, new THREE.Vector3()), obj: b.item.mesh };
}
// Pointing at something is enough to make it answer. `still` means the page moved under a resting arrow, so it's only shown, not nudged or heard
function setHover(h, still = false) {
  if ((h?.obj || null) === (hover?.obj || null)) return; hover?.over?.(false); hover = h; document.body.style.cursor = h ? (h.item ? 'grab' : 'pointer') : ''; if (!h || calm) return;
  const pan = pointer.x / vw * 2 - 1; if (h.over) h.over(true); if (still) return; if (h.kick && !h.over) h.kick(.34);
  if (h.note) sound.play(h.note[0], h.note[1], .3, pan); else if (h.item) sound.play(h.item.word ? 'block' : 'clay', h.item.word ? h.item.word.L.indexOf(h.letter) : (h.obj.id % 6), .22, pan); else if (h.ball) W.ball.group.userData.nudge?.();
}
function bind() {
  let queued = null, busy = false; const under = () => { const e = document.elementFromPoint(pointer.x, pointer.y); return !e || solid({ target: e }) ? null : pick(); };
  // the arrow can rest while the page, or a falling letter, moves beneath it
  recheck = () => { if (!pointer.on || touch || grab) return; sight(); setHover(under(), true); };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch' && !grab) return; aim(e); if (grab) { moveGrab(); return; } queued = e; if (busy) return; busy = true; requestAnimationFrame(() => { busy = false; setHover(solid(queued) ? null : pick()); }); }, { passive: true });
  moveGrab = () => { sight(); const o = ray.ray.origin, d = ray.ray.direction, k = (grab.g.z + grab.g.arm - o.z) / d.z; grab.g.to.x = o.x + d.x * k; grab.g.to.y = o.y + d.y * k - grab.sim.y0; };
  addEventListener('pointerdown', e => {
    if (solid(e) || e.button) return; aim(e); const h = pick(), pan = e.clientX / vw * 2 - 1;
    if (h?.ball) { push(); return; }
    if (h?.item) { live.rouse(h.sim); grab = { sim: h.sim, g: h.sim.hold(h.item, { x: h.point.x, y: h.point.y - h.sim.y0, z: h.point.z }) }; moveGrab(); if (h.sim === live.A) { S.mine = true; S.fell = false; S.fix = 0; } document.body.style.cursor = 'grabbing'; sound.play(h.item.word ? 'block' : 'clay', 2, .7, pan); if (e.pointerType === 'touch') canvas.style.touchAction = 'none'; return; }
    if (h) { h.kick(1); sound.play(h.note[0], h.note[1], 1, pan); if (h.service !== undefined) goods.pick(h.service); }   // only the thing you pressed answers
    else sound.play('stone', 1, .5, pan);   // bare wall: a knock, and nothing moves
  });
  // or the browser selects the page's text as you drag, and next time drags that text away and drops what you're holding
  for (const t of ['mousedown', 'dragstart']) addEventListener(t, e => { if (!grab && !(hover && !solid(e))) return; e.preventDefault(); getSelection()?.removeAllRanges(); });
  addEventListener('touchmove', e => { if (grab) e.preventDefault(); }, { passive: false });
  const drop = () => { if (!grab) return; grab.sim.grab = null; grab = null; document.body.style.cursor = hover ? 'grab' : ''; canvas.style.touchAction = ''; }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('blur', drop);
  document.addEventListener('pointerleave', () => { pointer.on = false; setHover(null); });
  liftBtns.forEach((b, i) => { b.addEventListener('click', () => jump(i === 8 ? work.glowing : D.floorScroll(i, i === 0 || i === 7 ? 0 : i === 6 ? .72 : .3))); });
  $('#run').addEventListener('click', () => { if (S.play) { S.play = null; paintRun(); } else { if (D.at(scrollY).i >= 6) setScroll(0); play(W.run.marks.strikeEnd, .62); } });
  pushBtn.addEventListener('click', push); $('[data-roof]').addEventListener('click', () => jump(0));
  $$('a[href="#front-door"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); toDoor(a.classList.contains('skip'), () => $('#q-name').focus({ preventScroll: true })); }));
  $$('a[href="#work"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); jump(work.glowing); }));
  // tabbing to something on another floor takes you there
  work.el.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && (!work.covers || forest.y < vh)) jump(work.glowing, true); });
  forest.el.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && !forest.covers) jump(forest.best, true); });
  sections.forEach((s, i) => s.addEventListener('focusin', e => { if (i === 6) { if (!sign.on) { toDoor(true); sign.y.v = -.3; } return; } if (e.target.matches(':focus-visible') && Math.round(W.floor) !== i) jump(D.floorScroll(i, i === 0 || i === 7 ? 0 : .3), true); }));
  soundButton();
  const mode = m => { S.mode = m; live?.gravity(m); $$('[data-gravity]').forEach(o => o.setAttribute('aria-pressed', o.dataset.gravity === m)); };
  $$('[data-gravity]').forEach(b => b.addEventListener('click', () => { const on = S.mode !== b.dataset.gravity; mode(on ? b.dataset.gravity : 'earth'); S.fix = 0; sound.play('gravity', on ? (b.dataset.gravity === 'up' ? 2 : 1) : 0, .8); }));
  $('[data-shake]').addEventListener('click', () => { S.fix = 0; live?.shake(); shakeS.kick(3.4); sound.play('boom', 0, .9); if (!calm) letters.filter(L => L.room === 4).forEach(L => L.hop(vw * .5, .8, vw)); });
  $('[data-fix]').addEventListener('click', () => { mode('earth'); S.fix = 2.6; S.mine = false; sound.play('mend', 0, .9); });
  const P = W.rooms[5]; P.onland = e => sound.play('marble', e.o.id, 1, e.side * .5);
  quiz = initQuiz($('#quiz'), { calm, sound, drop: (s, k) => P.marble(s, k), lean: s => P.lean(s), empty: () => P.empty(), changed: () => pins.measure(), take: r => { fill(r); toDoor(false, () => $('#q-name').focus({ preventScroll: true })); } });
  goods(); let rz, back = null; addEventListener('resize', () => { if (!back && S.st && !S.ride && !S.play) back = place(); clearTimeout(rz); rz = setTimeout(() => { const to = back; back = null; if (touch && Math.abs(innerWidth - vw) < 2) return; resize(); if (to) { lenis?.resize(); setScroll(to()); } }, 120); }); document.fonts.ready.then(resize);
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

// The ball comes over the top of the loop and brings the word down with it. On its way out, everything that fell is put back.
// Once you've picked something up the letters are yours: nothing falls or gets tidied by itself until you've left the floor or pressed Fix it.
function tumble(st, pt) {
  const m = W.run.marks, top = lerp(m.loop0, m.loop1, .5), out = lerp(m.loop1, m.leave4, W.rooms[4].word.hold ? .4 : .85), over = t => (pt < t) !== (S.t < t); if (calm || S.mine || S.mode !== 'earth' || live.A.grab) return;
  if (over(top) && pt < S.t && S.t - pt < .6 && !S.ride && live.topple(W.ballPos.x)) { S.fell = true; S.fix = 0; if (st.i === 4) { sound.play('boom', 0, .55); shakeS.kick(1.5); } }
  else if (S.fell && (over(out) || over(top) || S.t > out || S.t < top)) { S.fell = false; S.fix = 2.6; if (st.i === 4) sound.play('mend', 0, .6); }
}

let last = 0, slow = 0, seen = 0, prevFloorI = -1, dark = false;
function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; step(clamp(raw, .001, .05)); // keep it smooth on weaker GPUs: shed resolution first, then ambient occlusion
  if (!document.hidden && raw < .2) { seen++; slow = slow * .96 + raw * 1000 * .04; if (seen > 150 && slow > 24) { seen = 0; if (W.dpr > 1.05) { W.dpr = Math.max(1, W.dpr * .78); } else if (W.ao?.enabled) W.ao.enabled = false; else if (W.dpr > .7) W.dpr *= .85; W.resize(canvas.clientWidth, canvas.clientHeight, W.dpr); } } }
function step(dt) {
  if (S.ride) { const r = S.ride; r.t += dt / r.T; const u = clamp(r.t), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; setScroll(lerp(r.from, r.to, e)); if (u >= 1) { S.ride = null; r.done?.(); } }
  else if (S.play) { const p = S.play; p.t += dt * p.rate; if (p.t >= p.until) { p.t = p.until; S.play = null; paintRun(); } setScroll(D.scrollFor(p.t)); }
  lenis?.raf(performance.now());
  const s = lenis && !S.ride && !S.play ? lenis.animatedScroll : scrollY, st = D.at(clamp(s, 0, D.max)); S.st = st; S.now = s;
  let tt = st.t; if (calm && st.i < 7) { const [a, b] = D.span[st.drop > .5 ? Math.min(6, st.i + 1) : st.i]; tt = lerp(a, b, st.i === 0 && st.drop <= .5 ? 0 : .6); }
  const pt = S.t; S.t = Math.abs(tt - S.t) > 5 || calm ? tt : lerp(S.t, tt, 1 - Math.exp(-dt * 22));
  if (!events.length) { const m = W.rooms[2].falls; let c = 0; events = [...W.run.events.map(e => e.kind === 'clank' ? { ...e, n: c++ } : e), ...m.map((t, i) => ({ t, kind: 'domino', i, x: 3 - i * .55, y: roomY(2) - 3, power: .3 + i * .045 }))].sort((a, b) => a.t - b.t); }
  if (!asked && st.floor > .55) physics();
  const v = (S.t - pt) / dt, lo = Math.min(pt, S.t), hi = Math.max(pt, S.t); if (hi - lo < .6 && !calm) { let n = 0; for (const e of events) if (e.t > lo && e.t <= hi && n++ < 4) fire(e, clamp(Math.abs(v) * .55, .22, 1) * (e.power ?? 1) * (S.ride ? .45 : 1)); }
  // eye follows the pointer; the page plane never moves
  const look = pointer.on && !touch && !calm, mx = look ? pointer.x / vw * 2 - 1 : Math.sin(performance.now() / 4200) * (touch && !calm ? .35 : 0), my = look ? -(pointer.y / vh * 2 - 1) : 0, ox = W.mouse.x; W.mouse.x += (mx - W.mouse.x) * (1 - Math.exp(-dt * 4)); W.mouse.y += (my - W.mouse.y) * (1 - Math.exp(-dt * 4)); W.mouse.vx = (W.mouse.x - ox) / dt; W.pointer = pointer.on && W.floor < .8 ? W.cam.at(pointer.x, pointer.y, vw, ch, -.4, W._p ||= new THREE.Vector3()) : null;
  W.shake = calm ? 0 : shakeS.step(dt); W.at = z => pointer.on ? W.cam.at(pointer.x, pointer.y, vw, ch, z, W._q ||= new THREE.Vector3()) : null;
  if (grab) moveGrab(); else if ((checked += dt) > .1) { checked = 0; recheck(); }
  if (live) {
    live.settle(dt); const b = W.ballPos, hit = (kind, floor, div) => (f, x) => { if (f > floor) sound.play(kind, (Math.random() * 6) | 0, clamp(f / div, .05, 1), clamp(x / 8, -1, 1)); };
    if (st.floor > 3.3 && st.floor < 4.9) { S.fix = Math.max(0, (S.fix || 0) - dt); tumble(st, pt); live.reset(live.A, dt, S.fix > 0 && !live.A.grab); live.A.setBall(b, S.t > W.run.marks.land4 - .55 && S.t < W.run.marks.leave4 + .4); live.A.step(dt, hit('clay', 900, 9000)); }
    // out of sight, put the ledge back in order
    if (st.floor < 3 || st.floor > 5.2) { if (S.tidy) { S.tidy = S.mine = S.fell = false; S.fix = 0; live.tidy(); } } else S.tidy = true;
    if (st.floor > 5.2 && st.floor < 6.95) { const before = S.t < W.run.marks.land6 + .02, cheer = S.cheer > 0; if (cheer) S.cheer -= dt; live.reset(live.B, dt, (before || cheer) && !live.B.grab); const P = W.rooms[6].word, near = b.x - (P.g.position.x + P.width / 2) < 1.1; if (near && !before && !cheer && !P.loose) live.rouse(live.B); live.B.setBall(b, S.t > W.run.marks.land6 - .4 && !cheer); live.B.step(dt, hit('block', 1200, 9000)); }
    if (st.floor > 4.1 && st.floor < 5.95) { live.C.move(dt); live.C.step(dt, hit('marble', 260, 1500)); }
  }
  work.step(dt, clamp(s, 0, D.max), vh); forest.step(dt, clamp(s, 0, D.max), vh); if (st.floor > 5.2) work.load(); if (st.floor > 6.6) forest.load();
  if (work.covers) W.floor = st.floor; else W.frame(dt, { floor: st.floor, t: S.t });   // nothing to draw once the last floor fills the screen
  const air = !W.ball.group.visible || !W.run.down.some(([a, b]) => S.t >= a && S.t <= b); sound.roll(air ? 0 : Math.abs(v) * W.ballSpeed, clamp(W.ballPos.x / 8, -1, 1), clamp(Math.round(st.floor), 0, 7)); sound.at(st.floor);
  pins.step(st.floor); seam.step(st.floor); letters.forEach(L => L.step(dt)); stepPress(dt); ui(st, dt);
}
function ui(st, dt) {
  const cur = clamp(Math.round(st.floor - .02), 0, 8); if (cur !== prevFloorI) { liftBtns.forEach((b, i) => b.setAttribute('aria-current', i === cur)); if (prevFloorI >= 0) sound.play('latch', cur, .35); prevFloorI = cur; $('meta[name=theme-color]').content = tint[cur].bg; if (cur === 3 && calm) goods.pick(goods.k ?? 0, false, false); }
  if (cur === 8 && forest.covers !== dark) { dark = forest.covers; $('meta[name=theme-color]').content = tint[dark ? 9 : 8].bg; } else if (cur !== 8) dark = false;
  // while the ball is inside the machine, scrolling turns out one thing after another; pointing at one yourself always wins
  if (st.i === 3 && !calm) { const k = clamp(Math.floor((st.p - .07) / .19), 0, 3); if (k !== goods.at) { goods.at = k; goods.pick(k, false, false); if (st.p > .01 && st.p < 1) sound.play('wood', k * 3, .5); } }
  const n = clamp(st.floor, 0, 8), size = 47; cabS.y.to = Math.round(n * 1000) / 1000 * size; const y = calm ? (cabS.y.v = cabS.y.to) : cabS.y.step(dt), sq = clamp(Math.abs(cabS.y.s) * .0011, 0, .5); cab.style.transform = `translateY(${y.toFixed(1)}px) scale(${1 - sq * .4}, ${1 + sq})`;
  // the sign drops in on its cords and swings
  const on = (st.i === 6 && st.p > .4) || st.i === 7; if (on !== sign.on) { sign.on = on; signEl.classList.add('on'); signEl.style.pointerEvents = on ? '' : 'none'; sign.y.to = on ? 0 : -1.25; if (on) { sign.a.kick(1.6); sound.play('chain', 0, .7); } } const sy = calm ? (sign.y.v = sign.y.to) : sign.y.step(dt); if (!calm) { sign.a.s += -W.mouse.vx * dt * .5; sign.a.step(dt); } const sv = lenis ? lenis.velocity * .00025 : 0; sign.a.s += sv * dt * 30; signEl.style.transform = `translate3d(0, ${(sy * vh).toFixed(1)}px, 0) rotate(${(clamp(sign.a.v, -.5, .5) * 5).toFixed(3)}deg)`; if (!on && sy < -1.2) signEl.classList.remove('on');
  W.rooms[6].hush = lerp(W.rooms[6].hush ?? 0, on ? 1 : 0, 1 - Math.exp(-dt * 6));
  // the push button rides on the ball until the ball leaves
  const rest = st.i === 0 && st.p < .05 && !S.play; pushBtn.classList.toggle('gone', !rest); bar.classList.toggle('away', vw <= 760 && scrollY > D.S[7].top + 24 && work.y > 0);
}
// used by the scripts: jump to a scroll position and advance the clock by hand
window.__go = (s, n = 90) => { setScroll(s); for (let i = 0; i < n; i++) step(1 / 60); }; window.__d = () => ({ D, W, S, live, quiz, pins, sound, at: (x, y) => { aim({ clientX: x, clientY: y }); return pick(); } });
boot();
