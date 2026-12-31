// The last floor: design work. Scrolling heats the steel from below, then lets it cool, and the room goes dark so you can see it glow.
// The pictures are taken from the real thing by scripts/steel.mjs, so the home page never runs a second 3D scene. Scrolling up rewinds it.
import steel from './data/steel.json';
const DAY = [201, 200, 196], NIGHT = [15, 14, 14], at = '/assets/work/foundry/';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export class Work {
  // still: just show the finished piece. few: every other picture, for phones. room(colour, ink) is told whenever the light changes
  constructor(el, { still = false, few = false, sound = null, room = () => {} } = {}) {
    this.el = el; this.still = still; this.every = few ? 2 : 1; this.onroom = room; this.top = 1e9; this.hold = 1; this.v = 0; this.shown = null; this.pics = [];
    this.cv = el.querySelector('canvas'); const hit = el.querySelector('.work__hit');
    if (still) { el.classList.add('still'); return; } el.classList.add('live');
    // point at it and it heats up again
    hit.addEventListener('pointerenter', e => { if (e.pointerType === 'touch') return; this.hot = true; sound?.play('steel', 1, .5); }); hit.addEventListener('pointerleave', () => { this.hot = false; });
  }
  load() { if (this.asked || this.still) return; this.asked = true; const ks = []; for (const gap of [16, 8, 4, 2, 1]) for (let k = 0; k < steel.n; k += gap) if (k % this.every === 0 && !ks.includes(k)) ks.push(k); // a few spread out first, then the ones between
    fetch(at + 'still.webp').then(r => r.blob()).then(b => createImageBitmap(b, this.cv.width > 300 ? { resizeWidth: this.cv.width, resizeHeight: this.cv.height, resizeQuality: 'high' } : {})).then(b => { this.last = b; this.shown = null; }).catch(() => {});   // the finished piece, larger and sharper. Unpacked and sized away from the scrolling, so it arrives without a hitch
    for (const k of ks) { const i = new Image(); i.onload = () => { this.pics[k] = i; this.shown = null; }; i.src = `${at}${String(k).padStart(2, '0')}.webp`; } }
  measure() { this.top = this.el.offsetTop; this.hold = Math.max(1, this.el.offsetHeight - this.el.firstElementChild.offsetHeight); if (this.still) return; const k = Math.min(devicePixelRatio || 1, 2), w = Math.min(2160, Math.round(this.cv.offsetWidth * k)); if (w && this.cv.width !== w) { this.cv.width = w; this.cv.height = Math.round(w * 2 / 3); this.shown = null; } }
  // fade the picture out towards its edges, so it never shows as a box while the room changes colour
  soften(x) { const { width: w, height: h } = this.cv; if (!this.soft) { const s = this.soft = document.createElement('canvas'), q = s.getContext('2d'), g = q.createRadialGradient(256, 256, 0, 256, 256, 256); s.width = s.height = 512; g.addColorStop(.74, '#000'); g.addColorStop(1, 'transparent'); q.fillStyle = g; q.fillRect(0, 0, 512, 512); } x.globalCompositeOperation = 'destination-in'; x.drawImage(this.soft, 0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
  get glowing() { return this.top + this.hold * (.05 + .85 * steel.hot / (steel.n - 1)); }   // where to stand to see it at its hottest
  // s: how far down the page we are
  step(dt, s, vh) {
    this.y = this.top - s; this.covers = this.y <= 0; if (this.still || this.y > vh) return;
    const last = steel.n - 1, to = this.hot ? steel.hot : clamp((-this.y / this.hold - .05) / .85) * last, d = to - this.v;
    this.v = Math.abs(d) < .02 ? to : this.v + clamp(d * (1 - Math.exp(-dt * 13)), -70 * dt, 70 * dt);
    const i = Math.min(last - 1, Math.floor(this.v)), f = this.v - i, dark = steel.dark[i] + (steel.dark[i + 1] - steel.dark[i]) * f, e = dark * dark * (3 - 2 * dark), c = DAY.map((v, k) => Math.round(v + (NIGHT[k] - v) * e)), css = `rgb(${c})`;
    if (css !== this.css) { this.css = css; this.el.style.backgroundColor = css; const night = .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]) < .179; if (night !== this.night) { this.night = night; this.el.classList.toggle('night', night); } this.onroom(css, night ? '#fff' : '#0b0b0c'); }
    let k = Math.round(this.v), pic = null; if (k === last && this.last) pic = this.last; else for (let r = 0; r <= last && !pic; r++) pic = this.pics[k - r] || this.pics[k + r];
    if (!pic || pic === this.shown) return; this.shown = pic; const x = this.cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, this.cv.width, this.cv.height); x.drawImage(pic, 0, 0, this.cv.width, this.cv.height); this.soften(x);
  }
}
