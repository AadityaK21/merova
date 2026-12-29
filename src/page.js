// Everything except the home page: spring buttons, loose headlines, and (where there's a hero) one live floor of the building.
import { Letters } from './ui/letters.js';
import { initPress, stepPress } from './ui/press.js';
import { Sound } from './ui/sound.js';
import { initForm } from './ui/form.js';
import { Spring, clamp, lerp } from './ui/spring.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, sound = new Sound(), steps = new Set();
initPress(sound, calm);
const letters = $$('.hop').map(e => new Letters(e, 0)), measure = () => letters.forEach(L => L.measure(0)); document.fonts.ready.then(measure); addEventListener('resize', measure);
if (!calm) { const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const L = letters.find(l => l.el === e.target), r = e.target.getBoundingClientRect(); L.hop(r.left, .5, innerWidth); io.unobserve(e.target); }), { threshold: .6 }); document.fonts.ready.then(() => letters.forEach(L => { if (!L.el.closest('.hero')) io.observe(L.el); })); }
letters.forEach(L => { L.onPluck = (i, e) => sound.play('felt', i, .5, e.clientX / innerWidth * 2 - 1); });

/* header takes its colour from the floor behind it */
const tones = $$('[data-tone]').map(e => { const c = getComputedStyle(e); return { e, ink: c.getPropertyValue('--ink').trim(), bg: c.getPropertyValue('--bg').trim() }; }), tints = $$('[data-tint]'); let tone = null;
const retint = () => { const y = 40; let t = tones[0]; for (const o of tones) if (o.e.getBoundingClientRect().top <= y) t = o; if (t === tone || !t) return; tone = t; tints.forEach(e => { e.style.setProperty('--t-ink', t.ink); e.style.setProperty('--t-bg', t.bg); }); $('meta[name=theme-color]').content = t.bg; };
addEventListener('scroll', retint, { passive: true }); retint();

const sb = $('#sound'); sb.addEventListener('click', () => { sound.toggle(); sb.setAttribute('aria-pressed', sound.on); $('.chip__txt', sb).textContent = sound.on ? 'Sound on' : 'Sound off'; });
$$('form[action]').forEach(f => initForm(f, { sound, ok: f.dataset.ok }));
$$('[data-copy]').forEach(b => b.addEventListener('click', async () => { const s = $('span:not(.vh)', b), was = b._was ||= s.textContent; try { await navigator.clipboard.writeText(b.dataset.copy); s.textContent = 'Copied'; } catch { s.textContent = b.dataset.copy; } sound.play('latch', b.dataset.copy.length % 5, 1); clearTimeout(b._t); b._t = setTimeout(() => { s.textContent = was; }, 1400); }));

document.addEventListener('visibilitychange', () => sound.rest(document.hidden));

/* boards hang on two cords and swing when you scroll or brush past */
$$('.room--sign .sign__board').forEach(el => { const a = new Spring(0, 26, 1.7); let y = scrollY; el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') a.kick(e.movementX * .03); }); if (!calm) steps.add(dt => { a.s += clamp((scrollY - y) / dt * .00022, -.5, .5) * dt * 30; y = scrollY; el.style.transform = `rotate(${(clamp(a.step(dt), -.5, .5) * 5).toFixed(3)}deg)`; }); });

/* brand: two planes that want to be an M, and letters that lean on the width axis */
const fold = $('#fold'); if (fold) $$('polygon', fold).forEach(p => { const x = new Spring(0, 150, 7), y = new Spring(0, 150, 7); let g = null; const at = e => { const m = fold.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); }; p.addEventListener('pointerenter', e => { if (e.pointerType === 'touch' || g || calm) return; const s = p.previousElementSibling ? -1 : 1; x.kick(s * 70); y.kick(-40); sound.play('paper', 0, .3); }); p.addEventListener('pointerdown', e => { const q = at(e); g = { x: q.x - x.v, y: q.y - y.v }; p.setPointerCapture(e.pointerId); sound.play('paper', 0, .8); }); p.addEventListener('pointermove', e => { if (!g) return; const q = at(e); x.to = q.x - g.x; y.to = q.y - g.y; }); const up = () => { if (!g) return; g = null; x.to = y.to = 0; sound.play('block', 2, .8); }; p.addEventListener('pointerup', up); p.addEventListener('pointercancel', up); steps.add(dt => { if (x.still && y.still && !g) return; if (calm) { x.v = x.to; y.v = y.to; } else { x.step(dt); y.step(dt); } p.setAttribute('transform', `translate(${x.v.toFixed(3)} ${y.v.toFixed(3)})`); }); });
const st = $('#stretch'); if (st) { const t = st.textContent; st.setAttribute('aria-label', t); st.textContent = ''; const cs = [...t].map(c => { const i = document.createElement('i'); i.setAttribute('aria-hidden', 'true'); i.textContent = c === ' ' ? '\u00a0' : c; st.append(i); return { i, w: new Spring(100, 90, 9), h: new Spring(500, 90, 9) }; }); let mx = null; st.addEventListener('pointermove', e => { mx = e.clientX; }); st.addEventListener('pointerleave', () => { mx = null; }); steps.add(dt => { const r = st.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const T = performance.now() / 900; cs.forEach((c, k) => { let n = calm ? .8 : .5 + .5 * Math.sin(T - k * .55); if (mx !== null) { const q = c.i.offsetLeft + r.left - st.offsetLeft + c.i.offsetWidth / 2; n = Math.exp(-(((q - mx) / (r.width * .16)) ** 2)); } c.w.to = lerp(75, 125, n); c.h.to = lerp(220, 800, n); c.i.style.fontStretch = clamp(c.w.step(dt), 75, 125).toFixed(1) + '%'; c.i.style.fontWeight = Math.round(clamp(c.h.step(dt), 100, 800)); }); }); }

/* paperwork: mark the section you're reading */
const toc = $$('.toc a'); if (toc.length) { const hs = toc.map(a => $(a.hash)); const mark = () => { let k = 0; hs.forEach((h, i) => { if (h && h.getBoundingClientRect().top < innerHeight * .35) k = i; }); toc.forEach((a, i) => a.classList.toggle('on', i === k)); }; addEventListener('scroll', mark, { passive: true }); mark(); }

let last = performance.now(); const loop = now => { requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, .001, .05); last = now; letters.forEach(L => L.step(dt)); stepPress(dt); steps.forEach(f => f(dt)); }; requestAnimationFrame(loop);
const hero = $('[data-room]'); if (hero && !new URLSearchParams(location.search).has('nogl')) import('./floor.js').then(m => m.mountFloor(hero, { sound, calm, letters: letters.filter(L => hero.contains(L.el)) })).catch(e => console.warn('No 3D here, flat colour instead.', e)).finally(() => { window.ready = true; }); else window.ready = true;
