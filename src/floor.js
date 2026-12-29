// One live floor at the top of a page. Same world, same ball, on a loop, with a word of its own.
import * as THREE from 'three';
import { World } from './world/world.js';
import { tier, sharp } from './world/tier.js';
import { FLOORS } from './world/palette.js';
import { FLOOR, SLAB } from './world/path.js';
import { FRONT } from './world/rooms/common.js';
import { plaster } from './world/kit.js';
import { react } from './world/react.js';
import { clamp, lerp } from './ui/spring.js';
import { Pins } from './ui/pins.js';
export async function mountFloor(el, { sound, calm, letters }) {
  const q = tier(); if (q < 0) return;
  const floor = +el.dataset.room, canvas = el.querySelector('canvas');
  const W = new World(canvas, { quality: q, only: floor, word: el.dataset.word, back: el.dataset.next }), m = W.run.marks, R = W.rooms[floor]; let dpr = sharp(q), vw, vh;
  if (floor) { const lid = new THREE.Mesh(new THREE.BoxGeometry(27, .6, 7.1), plaster(FLOORS[floor].floor, { bounce: FLOORS[floor].bounce })); lid.position.set(0, 5.7, -1.95); lid.receiveShadow = true; R.group.add(lid); }
  el.classList.add('live'); const pins = new Pins(W, () => ({ vw, vh })), mid = () => W.cam.win.x; pins.add(el.querySelector('.cap'), floor, () => [mid(), FLOOR - SLAB / 2, FRONT + .01], { keep: null });
  const act = el.querySelector('.hero__act'); pins.add(act, floor, { roof: () => [mid(), -2.15, 0], under: () => [mid(), R.word.g.position.y - .2, -4.5], low: () => [mid(), -.75, -4.5] }[act.dataset.at], { ay: act.dataset.at === 'under' ? 0 : .5 });
  const size = () => { vw = el.clientWidth; vh = el.clientHeight; W.resize(vw, vh, dpr); W.narrow = vw <= 760; if (W.narrow) { W.kiteX = 3.35; W.kiteY = 1.9; W.kiteS = .36; W.kiteA = [2.2, -2.6]; } else { W.kiteX = -Math.min(5.9, W.aspect * 5 - 1.6); W.kiteY = -.75; W.kiteS = .52; W.kiteA = [-1.9, -2.9]; } pins.measure(); }; size(); addEventListener('resize', size); document.fonts.ready.then(size);
  // the ball drops in, does its thing, leaves through the floor, and comes round again
  const t0 = floor === 0 ? 0 : floor === 7 ? m.end : m['land' + floor] - 1.15, t1 = floor === 7 ? m.end : m['leave' + floor] + 1.1, still = floor === 7 ? m.end : lerp(m['land' + floor], m['leave' + floor], floor ? .6 : 0), rest = floor ? .8 : 5; let t = calm ? still : t0, wait = floor ? 0 : 3.2, on = true, last = performance.now(), slow = 0, n = 0, hover = null;
  const events = W.run.events.filter(e => e.t > t0 && e.t < t1 && e.y > -10 * floor - 6);
  const mouse = { x: 0, y: 0 }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), objs = R.pokes.map(p => p.obj);
  const pick = e => { const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / vw, y = (e.clientY - r.top) / vh; mouse.x = x * 2 - 1; mouse.y = 1 - y * 2; W.pointer = W.cam.at(x * vw, y * vh, vw, vh, -.4, W._p ||= new THREE.Vector3()); ndc.set(mouse.x, mouse.y); ray.setFromCamera(ndc, W.cam); if (floor === 0 && ray.intersectObject(W.ball.group, true)[0]) return { ball: true }; const h = ray.intersectObjects(objs, true)[0]; if (!h) return null; let o = h.object; while (o && !objs.includes(o)) o = o.parent; return { k: R.pokes[objs.indexOf(o)], point: h.point }; };
  const free = e => !e.target.closest('a,button'), over = (h, x) => { const k = h?.k || null; if (k === hover) return; hover?.over?.(false); hover = k; if (!k || calm) return; if (k.over) k.over(true); else k.kick(.34); sound.play(k.note[0], k.note[1], .3, x); };
  let queued = null; const look = () => { const e = queued; queued = null; const h = free(e) ? pick(e) : null; el.style.cursor = h ? 'pointer' : ''; over(h, e.clientX / vw * 2 - 1); }; el.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; if (!queued) requestAnimationFrame(() => queued && look()); queued = e; }); el.addEventListener('pointerleave', () => { queued = null; mouse.x = mouse.y = 0; W.pointer = null; over(null); });
  el.addEventListener('pointerdown', e => { if (!free(e) || e.button) return; const h = pick(e), pan = e.clientX / vw * 2 - 1; if (h?.ball) { t = 0; wait = 0; sound.play('stone'); } else if (h) { h.k.kick(1); sound.play(h.k.note[0], h.k.note[1], 1, pan); W.pulse(h.point.x, h.point.y, .35, h.k.obj); } else { const r = canvas.getBoundingClientRect(), p = W.cam.at(e.clientX - r.left, e.clientY - r.top, vw, vh, -1); W.pulse(p.x, p.y, 1); R.word.hop(p.x, .55); sound.play('stone', 1, .7, pan); } if (!calm) letters.forEach(L => L.hop(e.clientX, .25, vw)); });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; last = performance.now(); if (!on) sound.roll(0, 0, floor); }).observe(el);
  const frame = dt => {
    if (!calm && floor !== 7) { if (wait > 0) wait -= dt; else { const a = t; t += dt; for (const e of events) if (e.t > a && e.t <= t) { react(W, e, clamp(e.power ?? 1, .25, 1), clamp(e.x / 8, -1, 1), sound); if (e.kind === 'drum') letters.forEach(L => L.hop((e.x - W.cam.win.x) / W.cam.win.w * vw + vw / 2, .45, vw)); } if (t > t1) { t = t0; wait = rest; } } }
    const ox = W.mouse.x; W.mouse.x += ((calm ? 0 : mouse.x) - W.mouse.x) * (1 - Math.exp(-dt * 4)); W.mouse.y += ((calm ? 0 : mouse.y) - W.mouse.y) * (1 - Math.exp(-dt * 4)); W.mouse.vx = (W.mouse.x - ox) / dt; W.frame(dt, { floor, t }); pins.step(floor);
    const rolling = wait <= 0 && !calm && W.run.down.some(([a, b]) => t >= a && t <= b); sound.roll(rolling ? W.ballSpeed : 0, clamp(W.ballPos.x / 8, -1, 1), floor); sound.at(floor);
  };
  frame(1 / 60); el.classList.add('shown');
  const loop = now => { requestAnimationFrame(loop); if (!on || document.hidden) { last = now; return; } const raw = (now - last) / 1000; last = now; frame(clamp(raw, .001, .05)); if (raw < .2) { slow = slow * .96 + raw * 40; if (++n > 90 && slow > 23) { n = 0; if (dpr > 1.05) dpr = Math.max(1, dpr * .78); else if (W.ao?.enabled) W.ao.enabled = false; else if (dpr > .7) dpr *= .85; W.resize(vw, vh, dpr); } } }; requestAnimationFrame(loop);
}
