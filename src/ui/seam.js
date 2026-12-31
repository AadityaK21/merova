// The header and the floor buttons change colour exactly along the edge of the floor going past behind them, as if they were cut by it.
// Each one is drawn twice, once in each floor's colours, and the edge decides how much of each you see. Only the first copy is real.
import * as THREE from 'three';
import { roomY, FLOOR, SLAB } from '../world/path.js';
import { FRONT, BACK } from '../world/rooms/common.js';
const v = new THREE.Vector3(), all = r => [r, ...r.querySelectorAll('*')];
export class Seam {
  // feet: how far down the screen each piece on the Work floor starts. They are part of the page, not of the building
  constructor(W, els, tints, size, feet) {
    this.W = W; this.tints = tints; this.size = size; this.feet = feet;
    this.parts = els.map(el => { const c = el.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.inert = true; c.classList.add('under'); for (const e of all(c)) { e.removeAttribute('id'); e.removeAttribute('aria-live'); if (e.matches('a,button')) e.tabIndex = -1; } el.after(c); return { el, c, a: all(el), b: all(c), i: -1, split: false }; });
  }
  measure() { for (const p of this.parts) { const r = p.el.getBoundingClientRect(); p.top = r.top; p.h = r.height; } }
  // where floor i stops on the screen: the bottom edge of its slab, or the far edge of its underside once you can see that
  edge(i, vw, vh) { return Math.max(...[FRONT, BACK].map(z => this.W.cam.px(v.set(0, roomY(i) + FLOOR - SLAB, z), vw, vh).y)); }
  paint(e, i) { e.style.setProperty('--t-ink', this.tints[i].ink); e.style.setProperty('--t-bg', this.tints[i].bg); }
  // the light on that floor has changed
  retint(i) { for (const p of this.parts) { if (p.i === i) { p.flip = true; p.el.classList.add('flip'); this.paint(p.el, i); } if (p.ci === i) this.paint(p.c, i); } }
  step(floor) {
    const { vw, vh } = this.size(), k = Math.max(0, Math.floor(floor) - 1), ys = []; for (let i = k; i < Math.min(7, k + 4); i++) ys.push([i, this.edge(i, vw, vh)]); this.feet().forEach((y, j) => ys.push([7 + j, y]));
    for (const p of this.parts) {
      if (!p.h) continue; if (p.flip) { p.flip = false; p.el.classList.remove('flip'); }
      const cut = ys.find(q => q[1] > p.top), i = cut ? cut[0] : this.tints.length - 1, y = cut ? cut[1] - p.top : 1e9, split = y < p.h;
      if (i !== p.i) { p.i = i; p.flip = true; p.el.classList.add('flip'); this.paint(p.el, i); }
      if (split) {
        if (p.ci !== i + 1) { p.ci = i + 1; this.paint(p.c, i + 1); } const at = y.toFixed(1) + 'px'; p.el.style.setProperty('--cut', at); p.c.style.setProperty('--cut', at); p.c.classList.toggle('away', p.el.classList.contains('away'));
        const f = document.activeElement, ring = f && p.el.contains(f) && f.matches(':focus-visible') ? f : null;
        // the second copy does whatever the first one is doing
        for (let n = 1; n < p.a.length; n++) { const s = p.a[n], d = p.b[n]; if ((s === ring) !== d.hasAttribute('data-ring')) d.toggleAttribute('data-ring', s === ring); const cls = s.getAttribute('class'), css = s.getAttribute('style'), cur = s.getAttribute('aria-current'), prs = s.getAttribute('aria-pressed'); if (cls !== d.getAttribute('class')) d.setAttribute('class', cls || ''); if (css !== d._css) { d._css = css; d.style.cssText = css || ''; } if (cur !== d.getAttribute('aria-current')) cur === null ? d.removeAttribute('aria-current') : d.setAttribute('aria-current', cur); if (prs !== d.getAttribute('aria-pressed')) prs === null ? d.removeAttribute('aria-pressed') : d.setAttribute('aria-pressed', prs); if (!s.children.length && s.textContent !== d.textContent) d.textContent = s.textContent; if (s.tagName === 'path' && s.getAttribute('d') !== d.getAttribute('d')) d.setAttribute('d', s.getAttribute('d')); }
      }
      if (split !== p.split) { p.split = split; p.el.classList.toggle('cut', split); p.c.classList.toggle('on', split); }
    }
  }
}
