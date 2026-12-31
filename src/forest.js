// The end of the Work floor: After You. Scrolling turns the forest from summer to winter, starting at the swing. Scrolling up brings the summer back,
// and so does pointing at the snow, for as long as you stay. The pictures come from the real thing (scripts/forest.mjs); only the leaves and snow in the air are drawn here.
import forest from './data/forest.json';
const at = '/assets/work/after-you/', LAST = forest.n - 1, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sheet = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const seeded = s => () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; const t = Math.imul(s ^ s >>> 13, 3266489917); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
export class Forest {
  // still: one picture, half way between the seasons. few: every other picture, for phones
  constructor(el, { still = false, few = false, sound = null } = {}) {
    this.el = el; this.still = still; this.few = few; this.top = 1e9; this.y = 1e9; this.hold = 1; this.v = 0; this.t = 0; this.sets = {}; this.warm = [];
    if (still) { el.classList.add('near'); return; } el.classList.add('live'); this.stage = el.firstElementChild; this.cv = el.querySelector('canvas'); this.x = this.cv.getContext('2d', { alpha: false });
    const r = seeded(7); this.air = Array.from({ length: few ? 70 : 130 }, (_, i) => ({ x: r(), y: r(), z: .35 + r() * .65, a: r() * 6.283, w: .5 + r(), leaf: i % 4 === 0, c: ['#c8641c', '#e08a24', '#a8481a', '#d9a33a'][i % 16 / 4 | 0] }));
    let was = null; const here = e => { const b = this.cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
    this.stage.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const [x, y] = here(e), d = was ? Math.hypot((x - was[0]) * this.cv.width / this.cv.height, y - was[1]) : 1; this.hand = [x, y]; if (d < .035) return; if (this.v > LAST * .3 && (this.far = (this.far || 0) + Math.min(d, .2)) > .3) { this.far = 0; sound?.play('drip', 0, .12 + Math.random() * .16, x * 2 - 1); } was = [x, y]; this.thaw(x, y, 1); }, { passive: true });
    this.stage.addEventListener('pointerleave', () => { this.hand = was = null; });
    this.stage.addEventListener('click', e => { if (e.target.closest('a')) return; const [x, y] = here(e); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = .05 * Math.sqrt(i); this.thaw(x + Math.cos(a) * d * this.cv.height / this.cv.width, y + Math.sin(a) * d, 1.9); } if (this.v > LAST * .3) sound?.play('drip', 0, .4, x * 2 - 1); });
  }
  thaw(x, y, long) { this.warm.push({ x, y, t: 0, long, turn: Math.random() * 6.283 }); if (this.warm.length > 40) this.warm.shift(); }
  get best() { return this.top + this.hold * .56; }   // where to stand to see both seasons at once
  load() {
    if (this.still) return; this.asked = true; this.el.classList.add('near'); const k = this.shape; if (!k || this.sets[k]) return; const set = this.sets[k] = [], ks = [];
    for (const gap of [LAST, 6, 2, 1]) for (let i = 0; i <= LAST; i += gap) if (!ks.includes(i) && !(this.few && i % 2 && i !== LAST)) ks.push(i);   // the two ends first, then the ones between
    // unpacked away from the scrolling, so they arrive without a hitch
    const next = async () => { const i = ks.shift(); if (i === undefined) return; try { const r = await fetch(`${at}${k}-${String(i).padStart(2, '0')}.webp`); if (r.ok) set[i] = await createImageBitmap(await r.blob()); } catch { /* one picture fewer: the ones on either side cover for it */ } return next(); }; next(); next(); next();
  }
  measure() {
    this.top = this.el.offsetTop; if (this.still) return; const w = this.stage.clientWidth, h = this.stage.offsetHeight; this.hold = Math.max(1, this.el.offsetHeight - h); const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt((this.few ? 1.3e6 : 2.4e6) / (w * h))), W = Math.round(w * k), H = Math.round(h * k); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.shape = w / h < .8 ? 'tall' : W > 1840 && !this.few && !navigator.connection?.saveData ? 'full' : 'wide'; if (this.asked) this.load();   // full: the same pictures, larger
  }
  // fill the frame, keep the swing where it is
  lay(x, pic, zoom) { const { width: W, height: H } = this.cv, k = Math.max(W / pic.width, H / pic.height) * zoom, w = pic.width * k, h = pic.height * k, fx = .47, fy = this.shape === 'tall' ? .52 : .56; x.drawImage(pic, (W - w) * fx, (H - h) * fy, w, h); }
  step(dt, s, vh) {
    this.y = this.top - s; this.covers = this.y <= 0; if (this.still) return; const set = this.sets[this.shape]; if (!set) return; if (this.y > vh) { this.ready(set); return; }
    const to = clamp((-this.y / this.hold - .03) / .82) * LAST, d = to - this.v; this.v = Math.abs(d) < .002 ? to : this.v + clamp(d * (1 - Math.exp(-dt * 8)), -16 * dt, 16 * dt); this.t += dt;
    let a = -1, b = -1; for (let i = 0; i <= LAST; i++) if (set[i]) { if (i <= this.v) a = i; else if (b < 0) b = i; } if (a < 0) a = b; if (b < 0) b = a; if (a < 0) return;
    const { x, cv: { width: W, height: H } } = this, u = this.v / LAST, zoom = 1.07 - .07 * smooth(0, 1, u);   // a slow step back as the year goes by
    if (this.y > 0 || this.off) { this.off = Math.max(0, this.y) * -.3; this.cv.style.transform = this.off ? `translate3d(0, ${this.off.toFixed(1)}px, 0)` : ''; }
    x.globalAlpha = 1; x.imageSmoothingQuality = 'medium'; this.lay(x, set[a], zoom); const f = b > a ? (this.v - a) / (b - a) : 0; if (f > .003) { x.globalAlpha = f; this.lay(x, set[b], zoom); x.globalAlpha = 1; }
    this.melt(dt, x, W, H, u, set[0], zoom); this.fall(x, W, H, u); this.shade(x, W, H);
  }
  // darker behind the words. A CSS gradient does the same for the still picture, but makes some computers miss a few frames when it first scrolls into view
  shade(x, W, H) {
    if (!this.dim) { const c = this.dim = sheet(4, 512), q = c.getContext('2d'); for (const stops of [[[0, .66], [.2, .3], [.38, 0]], [[1, .85], [.85, .72], [.73, .52], [.56, 0]]]) { const g = q.createLinearGradient(0, 0, 0, 512); for (const [at, a] of stops) g.addColorStop(at, `rgba(8,13,14,${a})`); q.fillStyle = g; q.fillRect(0, 0, 4, 512); } }
    x.drawImage(this.dim, 0, -(this.off || 0) * H / this.stage.offsetHeight, W, H);
  }
  // The first time a browser draws a picture, or a new kind of thing, it takes longer. Do each of them once while this is still below the screen, one every few frames
  ready(set) {
    if ((this.tick = (this.tick || 0) + 1) % 4) return; const { x, cv: { width: W, height: H } } = this, seen = this.seen ||= new Set();
    const pic = set.find(p => p && !seen.has(p)); if (pic) { seen.add(pic); x.globalAlpha = .5; this.lay(x, pic, 1); x.globalAlpha = 1; return; }
    if (!set[0] || this.did === W * H) return; const n = this.warmed = (this.warmed || 0) + 1; if (n === 1) { this.fall(x, W, H, .4); this.shade(x, W, H); } else if (n < 5) { const keep = this.warm; this.warm = [{ x: .5, y: .5, t: .6, long: 1, turn: 0 }]; this.melt(0, x, W, H, .5, set[0], 1); this.warm = keep; } else { this.warmed = 0; this.did = W * H; }
  }
  // where somebody points, that evening comes back for a moment
  melt(dt, x, W, H, u, summer, zoom) {
    if (this.hand && this.warm.length && this.warm.at(-1).long === 1) { const w = this.warm.at(-1); w.t = Math.min(w.t, .5); }   // it stays for as long as you do
    this.warm = this.warm.filter(w => (w.t += dt) < 2.6 * w.long); if (!this.warm.length || !summer) return; const much = smooth(.02, .3, u);
    if (much > 0) {
      if (!this.blot) { const c = this.blot = sheet(128), q = c.getContext('2d'), r = seeded(3); for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 34, R = 14 + r() * 18, g = q.createRadialGradient(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, R); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.6, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'transparent'); q.fillStyle = g; q.fillRect(0, 0, 128, 128); } }
      const mh = 200, mw = Math.round(mh * W / H), m = this.mask ||= sheet(1); if (m.width !== mw || m.height !== mh) { m.width = mw; m.height = mh; } const q = m.getContext('2d'); q.clearRect(0, 0, mw, mh);
      for (const w of this.warm) { const k = smooth(0, .45, w.t) * (1 - smooth(.9 * w.long, 2.6 * w.long, w.t)), R = Math.min(mh, mw) * (.19 + .10 * smooth(0, 1.4, w.t)); q.globalAlpha = k * much; q.setTransform(Math.cos(w.turn), Math.sin(w.turn), -Math.sin(w.turn), Math.cos(w.turn), w.x * mw, w.y * mh); q.drawImage(this.blot, -R, -R, R * 2, R * 2); } q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1;
      const T = this.then ||= sheet(1); if (T.width !== W || T.height !== H) { T.width = W; T.height = H; } const t = T.getContext('2d'); t.globalCompositeOperation = 'copy'; t.drawImage(m, 0, 0, W, H); t.globalCompositeOperation = 'source-in'; this.lay(t, summer, zoom); x.drawImage(T, 0, 0);
    }
    const w = this.warm.at(-1), k = smooth(0, .4, w.t) * (1 - smooth(1.2 * w.long, 2.6 * w.long, w.t)); if (k > .01) { const p = this.hand || [w.x, w.y], R = Math.min(W, H) * .24, g = x.createRadialGradient(p[0] * W, p[1] * H, 0, p[0] * W, p[1] * H, R); g.addColorStop(0, `rgba(255,190,110,${(.30 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,170,90,0)'); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(p[0] * W - R, p[1] * H - R, R * 2, R * 2); x.globalCompositeOperation = 'source-over'; }
  }
  // leaves while they come down, then snow
  fall(x, W, H, u) {
    const leaves = smooth(.04, .16, u) * (1 - smooth(.42, .62, u)), snow = smooth(.24, .5, u), t = this.t, k = Math.min(W, H) / 900;
    if (!this.flake) { const c = this.flake = sheet(32), q = c.getContext('2d'), g = q.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(250,252,255,.7)'); g.addColorStop(1, 'rgba(240,246,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 32, 32); }
    for (const o of this.air) {
      const k0 = o.leaf ? leaves : snow; if (k0 < .01) continue; const v = o.leaf ? .075 : .045, y = (o.y + t * v * (.5 + o.z)) % 1.1 - .05, X = ((o.x + t * .012 * o.z + Math.sin(t * o.w + o.a) * .012) % 1.08 + 1.08) % 1.08 - .04;
      if (o.leaf) { const a = t * o.w * 1.7 + o.a, R = (4 + 6 * o.z) * k; x.globalAlpha = k0 * (.5 + .4 * o.z); x.fillStyle = o.c; x.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a) * Math.cos(a * 1.3), Math.cos(a) * Math.cos(a * 1.3), X * W, y * H); x.beginPath(); x.moveTo(-R, 0); x.quadraticCurveTo(0, -R * .8, R, 0); x.quadraticCurveTo(0, R * .8, -R, 0); x.fill(); x.setTransform(1, 0, 0, 1, 0, 0); }
      else { const R = (1.6 + 5.4 * o.z ** 4) * k * 1.5; x.globalAlpha = k0 * (.35 + .55 * o.z); x.drawImage(this.flake, X * W - R, y * H - R, R * 2, R * 2); }
    } x.globalAlpha = 1;
  }
}
