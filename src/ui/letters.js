// Headlines are loose too. Every letter sits on its own spring and jumps when something lands nearby.
import { Spring } from './spring.js';
export class Letters {
  constructor(el, room) {
    const text = el.textContent.trim(); el.setAttribute('aria-label', text); el.textContent = ''; this.el = el; this.room = room; this.k = Math.min(1, Math.max(.2, parseFloat(getComputedStyle(el).fontSize) / 105)); this.c = []; this.q = []; this.awake = new Set();
    text.split(/\s+/).forEach((w, i, all) => { const s = document.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true'); for (const ch of w) { const e = document.createElement('span'); e.className = 'c'; e.textContent = ch; s.append(e); const o = { e, y: new Spring(0, 230, 9.5), r: new Spring(0, 190, 9), x: 0, cy: 0 }; e.addEventListener('pointerenter', ev => { o.y.kick(-620 * this.k * (this.k < .5 ? 1.5 : 1)); o.r.kick((Math.random() - .5) * 460); this.awake.add(o); this.onPluck?.(this.c.indexOf(o), ev); }); this.c.push(o); } el.append(s); if (i < all.length - 1) el.append(' '); });
  }
  measure(stageTop) { for (const o of this.c) { const t = o.e.style.transform; o.e.style.transform = ''; const r = o.e.getBoundingClientRect(); o.e.style.transform = t; o.x = r.left + r.width / 2; o.cy = r.top + r.height / 2 - stageTop; o.h = r.height; } }
  hop(x, power, vw) { for (const o of this.c) { const d = Math.abs(o.x - x) / vw; this.q.push([d * .34, o, -(260 + 560 * power) * this.k * Math.max(.25, 1 - d * .8), (o.x - x > 0 ? 1 : -1) * 170 * power * (.4 + Math.random())]); } }
  drop() { this.c.forEach((o, i) => { o.y.v = -innerHeight * .9 - i * 26; o.y.s = 0; this.awake.add(o); }); }
  step(dt) {
    if (this.q.length) this.q = this.q.filter(e => { e[0] -= dt; if (e[0] > 0) return true; e[1].y.kick(e[2]); e[1].r.kick(e[3]); this.awake.add(e[1]); return false; });
    for (const o of this.awake) { let y = o.y.step(dt); const r = o.r.step(dt); if (y > 0) { o.y.v = y = 0; if (o.y.s > 0) o.y.s *= -.42; } const sq = Math.min(.16, Math.max(-.12, o.y.s * -.00009)); o.e.style.transform = `translateY(${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scaleY(${(1 + sq).toFixed(3)})`; if (Math.abs(o.y.s) < 6 && Math.abs(y) < .4 && o.r.still) { o.e.style.transform = ''; o.y.v = o.y.s = o.r.v = o.r.s = 0; this.awake.delete(o); } }
  }
}
