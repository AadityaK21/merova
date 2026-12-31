// What is left of the two of them. In a few places a little warmth has stayed. While somebody holds on to one,
// that evening comes back round it. When they let go, the winter does. Nothing in the story needs it.
import { clamp, mix, smooth } from './gl.js';
import { STOP, OAK, at, along, height } from './world.js';
import { createVoice, fill, plain } from './voice.js';

export function createMemory({ S, C, scene, sound, wake, size, scarf, snap }) {
  const root = document.documentElement, home = document.getElementById('embers'), said = document.getElementById('said'), voice = createVoice(document.getElementById('memory')), here = [scene.swing.at[0], scene.swing.at[2]], ground = (x, z, y = .12) => [x, height(x, z) + y, z];
  const seat = (up = 0) => { const s = scene.seatAt(S.theta); return [s[0], s[1] + up, s[2]]; }, lane = (() => { const p = at(along(-5.9)); return [p.x - p.tz * .54, p.z + p.tx * .54]; })(), oak = [OAK[0] + scene.heart.n[0] * 1.3, OAK[1] + scene.heart.n[2] * 1.3];
  // from, to: where on the walk it can be found. wide: how far the warmth reaches. up, down: seconds to come and to go
  const SPOTS = [
    { id: 'push', from: .360, to: .512, name: 'Push the swing', label: 'small.push', words: ['mem.push'], slot: 'at-left', where: () => seat(.30), at: here, wide: 0, up: .8, down: 1.6 },
    { id: 'heart', from: .604, to: .656, name: 'the heart in the oak', words: ['mem.heart'], slot: 'at-mid', where: () => scene.heart.at, at: oak, wide: 5.6, up: 1.7, down: 2.2, on: () => C['thing.heart'] },
    { id: 'prints', from: .672, to: .722, name: 'your last steps', words: ['mem.prints'], slot: 'at-left', where: () => ground(STOP[0] + .02, STOP[1] - .02), at: STOP, wide: 5.0, up: 1.7, down: 2.2 },
    { id: 'swing', from: .752, to: .830, name: 'the swing', words: ['mem.swing.1', 'mem.swing.2', 'mem.swing.3'], slot: 'at-left', where: () => { const s = seat(.58), a = scene.swing.ax; return [s[0] + a[0] * .13, s[1], s[2] + a[2] * .13]; }, at: here, wide: 7.6, up: 1.9, down: 2.6 },
    { id: 'scarf', from: .752, to: .830, name: 'the scarf', words: ['mem.scarf'], slot: 'at-left', where: () => scarf.line[3] || seat(.8), at: here, wide: 6.6, up: 1.8, down: 2.4, on: () => C['thing.scarf'] },
    { id: 'path', from: .884, to: .940, name: 'the empty side of the path', words: ['mem.path'], slot: 'at-top', where: () => ground(...lane, .2), at: lane, wide: 9, up: 2.0, down: 2.6 },
    { id: 'end', from: .986, to: 2, name: 'the summer', words: ['mem.end'], slot: 'at-end', where: () => seat(0), at: STOP, wide: 74, up: 5.2, down: 4.0 },
  ];
  const spare = { id: 'here', words: [], slot: '', at: [0, 0], wide: 3.0, up: 1.2, down: 2.0 }; // any other place in the snow: only a little warmth, and no words
  let now = null, next = null, k = 0, said1 = 0, said0 = 1, times = {}, room = 500;

  for (const s of SPOTS) {
    const b = s.b = document.createElement('button'); b.type = 'button'; b.className = 'ember'; b.id = 'ember-' + s.id; b.tabIndex = -1; b.innerHTML = '<i></i><i></i><span></span>'; b.setAttribute('aria-describedby', 'said'); home.append(b); let keyed = false, pointed = 0, soon = 0, sure = 0;
    const nearest = e => SPOTS.reduce((m, o) => o.b.classList.contains('on') && Math.hypot(o.x - e.clientX, o.y - e.clientY) < Math.hypot(m.x - e.clientX, m.y - e.clientY) ? o : m, s); let meant = s;
    b.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; pointed = performance.now(); meant = nearest(e); try { b.setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ } clearTimeout(soon); soon = 0; if (e.pointerType === 'mouse') press(meant); else soon = setTimeout(() => { soon = 0; sure = performance.now(); press(meant); }, 110); });
    b.addEventListener('touchmove', e => { if (sure && performance.now() - sure > 120 && e.cancelable) e.preventDefault(); }, { passive: false }); b.addEventListener('pointercancel', () => { clearTimeout(soon); soon = 0; });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { if (soon) { clearTimeout(soon); soon = 0; press(meant); } sure = 0; release(meant); }); b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) { keyed = true; press(s); } }); b.addEventListener('keyup', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); keyed = false; release(s); }); b.addEventListener('blur', () => { if (keyed) { keyed = false; release(s); } });
    b.addEventListener('click', e => { if (performance.now() - pointed > 900 && !e.detail) { press(s); release(s); } }); // a screen reader can only press
  }
  const label = () => { for (const s of SPOTS) { fill(s.b.lastChild, C[s.label || 'small.hold']); s.b.setAttribute('aria-label', s.wide ? `${plain(C['small.hold'])}: ${s.name}` : `${s.name}: ${plain(C['small.push'])}`); } };

  function press(s) { if (now && now.s !== s && k > .02) { next = { s, held: true }; return; } if (now?.s === s) { now.held = true; now.t = 0; if (now.gone) { now.gone = false; words(s); } } else begin(s, true); wake(); }
  // a short touch keeps it for a while. After a real hold it goes as soon as the hand does, though never before it could be read
  function release(s) { if (next?.s === s) next.held = false; if (now?.s === s && now.held) { now.held = false; now.until = now.t > .5 ? Math.max(now.t + .3, 2.4) : stay(); } }
  function begin(s, held) { if (S.still) snap(); now = { s, held, t: 0, until: 0, gone: false }; if (!held) now.until = stay(); next = null; S.warmAt = [...s.at]; words(s); sound.hold(s.id, true); if (S.still) k = 1; }
  function words(s) { const n = times[s.id] = (times[s.id] ?? -1) + 1, text = s.only ? C[s.only] : s.words.length ? C[s.words[n % s.words.length]] : ''; s.only = ''; now.text = plain(text); if (!now.text) return; voice.el.className = 'line ' + s.slot; voice.set(text, room); said1 = 0; said0 = 0; voice.pose(0); said.textContent = now.text; }
  const stay = () => now.s.id === 'end' ? C['hold.stay'] + 3 : now.s.wide ? C['hold.stay'] : C['hold.stay'] * .7;

  return {
    SPOTS, label, press, release, voice,
    // while it is being written: show this one
    show(s, key) { s.only = key; if (now?.s === s && !now.gone) { words(s); now.held = false; now.until = now.t + stay(); said1 = .6; } else { press(s); release(s); } wake(); },
    // somewhere in the snow
    here(x, z) { if (now && now.s !== spare) return; spare.at = [x, z]; if (now) { if (k > .25) return; } begin(spare, true); }, letGo() { release(spare); },
    get k() { return k; }, get id() { return now?.s.id || ''; }, of: id => now?.s.id === id ? k * k * (3 - 2 * k) : 0, get active() { return !!now && !now.gone; }, get busy() { return !!now || said0 < 1; }, get speaking() { return now && !now.gone && now.text ? Math.min(1, said1 * 1.6) : Math.max(0, said1 > 0 ? 1 - said0 * 1.4 : 0); }, get said() { return times; },
    fit(w) { room = w; if (now?.text) voice.measure(); },
    forget() { now = next = null; k = 0; said1 = 0; said0 = 1; voice.pose(0); S.thaw = -4; times = {}; root.classList.remove('remembering'); },
    step(dt) {
      if (now) {
        const { s } = now; now.t += dt; const away = s.b && (S.p < s.from - .004 || S.p > s.to + .004), on = !away && !next && (now.held || now.t < now.until);
        if (!on && !now.gone) { now.gone = true; sound.hold(s.id, false); if (S.still) { snap(); k = 0; } }
        if (!S.still) k = clamp(k + (on ? dt / s.up : -dt / s.down * (next || away ? 3 : 1)) * (on ? C['hold.quick'] : 1)); if (k > .9 && s.wide && s.b) root.classList.add('knows'); if (k > .9 && !s.wide) root.classList.add('pushed');
        if (now.text) { if (S.still) { said1 = 1; said0 = now.gone ? 1 : 0; } else if (now.gone) said0 = Math.min(1, said0 + dt / 1.2); else if (k > .16) said1 = Math.min(1, said1 + dt / 1.5); voice.pose(said1, said0); }
        if (now.gone && k <= 0 && (said0 >= 1 || !now.text)) { const n = next; now = null; next = null; if (n) begin(n.s, n.held); }
      }
      const e = k * k * (3 - 2 * k), far = now?.s.wide ? now.s.wide * C['hold.wide'] : 0; S.thaw = far ? mix(-4, far, now.s.id === 'end' ? k * k : e) : -4; root.classList.toggle('remembering', !!now?.text && (now.gone ? k > .30 : true));
    },
    // the small lights that say: here
    place(p) {
      const [W, H] = size(); let best = null; for (const s of SPOTS) {
        let v = smooth(s.from, s.from + .010, p) * (1 - smooth(s.to - .010, s.to, p)); if (v > 0 && s.on && !s.on()) v = 0; let x = 0, y = 0; if (v > 0) { const q = s.where(), a = scene.project(q); x = a.x * W; y = a.y * H; if (a.w <= 0 || x < 24 || x > W - 24 || y < 60 || y > H - 40) v = 0; s.q = q; s.x = x; s.y = y; }
        const mine = now?.s === s, dim = !now ? 1 : mine ? 1 - .75 * k : 1 - Math.min(1, k * 2.5), o = v * dim; if (v > 0) s.b.style.transform = `translate3d(${(x - 48).toFixed(1)}px,${(y - 48).toFixed(1)}px,0)`; const tight = y > H - 104; if (tight !== s.tight) { s.tight = tight; s.b.classList.toggle('above', tight); } const slip = s.id === 'scarf' ? 0 : Math.round(clamp(x, 62, W - 62) - x); if (slip !== s.slip) { s.slip = slip; s.b.lastChild.style.marginLeft = slip + 'px'; } const see = o.toFixed(2); if (see !== s.see) { s.see = see; s.b.style.opacity = see; } const on = v > .5; if (on !== s.on1) { s.on1 = on; s.b.tabIndex = on ? 0 : -1; s.b.classList.toggle('on', on); if (!on && document.activeElement === s.b) s.b.blur(); } s.b.classList.toggle('held', mine && !now.gone);
        if (o > (best?.v || 0) && s.wide) best = { v: o, s }; } S.lamp = best;
    },
  };
}
