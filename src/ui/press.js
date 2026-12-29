// Buttons as mechanisms: a cap on a spring. It rises to meet the pointer, leans toward it, sinks when pressed and overshoots on release.
import { Spring } from './spring.js';
const live = new Set(); let tones = 0, sound = null, calm = false; const ARROW = { down: [0, 1], up: [0, -1], ne: [1, -1], right: [1, 0] };
class Press {
  constructor(el) {
    this.el = el; this.tone = tones++; const big = el.classList.contains('btn'), key = el.classList.contains('key'); this.depth = big ? 8 : key ? 5 : 3; this.rise = big ? -4 : key ? -3 : -2; this.lean = big || key;
    this.z = new Spring(0, 900, 22); this.sq = new Spring(0, 420, 13); this.rx = new Spring(0, 260, 18); this.ry = new Spring(0, 260, 18);
    this.label = el.querySelector('.btn__label'); if (this.label) this.say(this.label.textContent, true);
    this.icon = el.querySelector('.btn__knob svg'); this.dir = ARROW[el.dataset.dir] || ARROW[el.hasAttribute('data-push') ? 'down' : el.hasAttribute('data-roof') ? 'up' : el.type === 'submit' ? 'right' : 'ne'];
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'touch') return; this.over = true; this.el.classList.add('hot'); this.z.to = this.rise; this.wave(e); this.fly(); sound?.play('felt', this.tone, .6, e.clientX / innerWidth * 2 - 1); this.wake(); });
    el.addEventListener('pointermove', e => { if (!this.lean || e.pointerType === 'touch') return; const r = el.getBoundingClientRect(); this.ry.to = ((e.clientX - r.left) / r.width - .5) * 16; this.rx.to = -((e.clientY - r.top) / r.height - .5) * 22; this.wake(); });
    el.addEventListener('pointerleave', () => { this.over = false; this.el.classList.remove('hot'); this.z.to = 0; this.rx.to = this.ry.to = 0; this.wake(); });
    el.addEventListener('pointerdown', () => this.down()); addEventListener('pointerup', () => this.up()); addEventListener('pointercancel', () => this.up());
    el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { this.down(); setTimeout(() => this.up(), 90); } });
  }
  // change what a button says; the new letters roll in
  say(t, quiet = false) { const l = this.label; if (!quiet && l.dataset.t === t) return; l.dataset.t = t; l.textContent = ''; const v = document.createElement('span'); v.className = 'vh'; v.textContent = t; l.append(v); this.ch = [...t].map((c, i) => { const e = document.createElement('i'); e.setAttribute('aria-hidden', 'true'); e.textContent = c === ' ' ? '\u00a0' : c; l.append(e); const s = new Spring(0, 420, 15); if (!quiet && !calm) { s.v = 26 + i * 3; } return { e, s }; }); this.wake(); }
  down() { this.held = true; this.z.to = this.depth; this.sq.to = .05; sound?.play('press', this.tone); this.wake(); }
  up() { if (!this.held) return; this.held = false; this.z.to = this.over ? this.rise : 0; this.sq.to = 0; this.sq.kick(-1.6); this.ch?.forEach((c, i) => setTimeout(() => { c.s.kick(-190); this.wake(); }, i * 14)); sound?.play('release', this.tone); this.wake(); }
  wave(e) { if (!this.ch || calm) return; const r = this.el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * this.ch.length; this.ch.forEach((c, i) => setTimeout(() => { c.s.kick(-130); this.wake(); }, Math.abs(i - x) * 22)); }
  fly() { if (!this.icon || calm) return; const [x, y] = this.dir, k = 150; this.icon.animate([{ transform: 'none' }, { transform: `translate(${x * k}%, ${y * k}%)`, offset: .45, easing: 'steps(1)' }, { transform: `translate(${-x * k}%, ${-y * k}%)`, offset: .46 }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.5,0,.2,1)' }); }
  wake() { live.add(this); }
  step(dt) { const s = this.el.style; s.setProperty('--z', this.z.step(dt).toFixed(2)); s.setProperty('--sq', Math.max(-.12, Math.min(.12, this.sq.step(dt))).toFixed(4)); if (this.lean) { s.setProperty('--rx', this.rx.step(dt).toFixed(2)); s.setProperty('--ry', this.ry.step(dt).toFixed(2)); } let still = this.z.still && this.sq.still && this.rx.still && this.ry.still; this.ch?.forEach(c => { if (c.s.still) return; still = false; c.e.style.transform = `translateY(${c.s.step(dt).toFixed(2)}px)`; }); if (still) live.delete(this); }
}
export function initPress(snd, reduced, sel = '.btn, .key, .chip, .lift button, .goods button') { sound = snd; calm = reduced; document.querySelectorAll(sel).forEach(e => { if (!e._press) e._press = new Press(e); }); }
export const stepPress = dt => live.forEach(p => p.step(dt));
