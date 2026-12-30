// Words and buttons that belong to a thing in the room, so they go where it goes.
import { roomY, FLOOR, SLAB, H } from '../world/path.js';
import { FRONT } from '../world/rooms/common.js';
import * as THREE from 'three';
const v = new THREE.Vector3(), edge = (W, i, y, vw, vh) => { v.set(0, y + roomY(i), FRONT); return W.cam.px(v, vw, vh).y; };
export class Pins {
  constructor(W, size) { this.W = W; this.size = size; this.list = []; }
  // `at` returns [x, y, z] inside room i; `ax`/`ay` say which point of the element sits there (0..1)
  add(el, i, at, { ax = .5, ay = .5, keep = 12 } = {}) { if (!el) return null; const p = { el, i, at, ax, ay, keep, on: true, near: false, w: 0, h: 0 }; el.classList.add('pinned', 'away'); this.list.push(p); return p; }
  // the logo and the header buttons, which nothing should slide underneath
  measure() { this.head = [...document.querySelectorAll('.bar:not(.under) .logo, .bar:not(.under) .bar__end')].map(e => e.getBoundingClientRect()).filter(r => r.width); const l = this.rail?.getBoundingClientRect(); this.side = l?.width ? l : null; for (const p of this.list) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; } }
  step(floor) {
    const { vw, vh } = this.size();
    for (const p of this.list) {
      const by = Math.abs(p.i - floor) < 1.05 && p.on; let near = by, X, Y;
      if (by) {
        const [x, y, z] = p.at(); v.set(x, y + roomY(p.i), z); this.W.cam.px(v, vw, vh); X = v.x - p.w * p.ax; Y = v.y - p.h * p.ay;
        if (floor - p.i > .03 && this.head.some(r => Y < r.bottom && X < r.right + 6 && X + p.w > r.left - 6)) near = false;
        // anything standing inside the room goes behind the concrete when you look in from the floor above or below
        if (z < FRONT) { const top = p.i ? edge(this.W, p.i, H + FLOOR - SLAB, vw, vh) : -1e9, foot = edge(this.W, p.i, FLOOR, vw, vh); if (Y < top - 6 || Y + p.h > foot + 6) near = false; }
      }
      if (near !== p.near) { p.near = near; p.el.classList.toggle('away', !near); } if (!by) continue;   // while it fades it still moves with its floor
      // the row of floor buttons down the side keeps its own space; things ease out of its way before they reach it
      if (p.keep !== null) { const s = this.side, free = vw - p.keep, k = s ? Math.max(0, Math.min(1, 1 + Math.min(s.bottom + 6 - Y, Y + p.h - s.top + 6) / 110)) : 0, wall = s ? free + (s.left - 10 - free) * k * k * (3 - 2 * k) : free; X = Math.max(p.keep, Math.min(wall - p.w, X)); } // `translate`, not `transform`: a scale animation on the element then grows from where it is, not from the corner of the page
      const t = `${X.toFixed(1)}px ${Y.toFixed(1)}px`; if (t !== p.t) { p.t = t; p.el.style.translate = t; }
    }
  }
}
