// Draws "Merova Cut", the site's own display typeface, and writes it twice: as a web font and as outlines for the 3D rooms.
// Three rules. A letter is a solid block. A closed counter is a hole the ball could fall through. An open counter is one straight cut.
import fs from 'node:fs';
import * as ot from 'opentype.js';
import wawoff from 'wawoff2';
const { Font, Glyph, Path } = ot.default?.Font ? ot.default : ot;
const H = 700, g = 40, K = .5522847498;
const rad = d => d * Math.PI / 180;
// outline builder: points plus true circular arcs
class Out {
  constructor(x, y) { this.c = [['M', x, y]]; this.x = x; this.y = y; }
  to(...p) { for (let i = 0; i < p.length; i += 2) { this.c.push(['L', p[i], p[i + 1]]); this.x = p[i]; this.y = p[i + 1]; } return this; }
  // arc round (cx,cy) from angle a to b in degrees
  arc(cx, cy, r, a, b, ry = r) { const n = Math.max(1, Math.ceil(Math.abs(b - a) / 45 - 1e-6)), s = (b - a) / n; for (let i = 0; i < n; i++) { const p = rad(a + s * i), q = rad(a + s * (i + 1)), k = 4 / 3 * Math.tan((q - p) / 4), x0 = cx + Math.cos(p) * r, y0 = cy + Math.sin(p) * ry, x3 = cx + Math.cos(q) * r, y3 = cy + Math.sin(q) * ry; if (Math.hypot(x0 - this.x, y0 - this.y) > .5) this.c.push(['L', x0, y0]); this.c.push(['C', x0 - Math.sin(p) * r * k, y0 + Math.cos(p) * ry * k, x3 + Math.sin(q) * r * k, y3 - Math.cos(q) * ry * k, x3, y3]); this.x = x3; this.y = y3; } return this; }
}
const at = (x, y) => new Out(x, y), hole = (x, y, r) => at(x + r, y).arc(x, y, r, 0, -360), dot = (x, y, r) => at(x + r, y).arc(x, y, r, 0, 360);
const h = g / 2, B = 78, up = 474, lo = 226;       // ball hole radius, and where horizontal cuts sit
const G = {
  A: [700, at(0, 0).to(350 - h, 0, 350 - h, 190, 350 + h, 190, 350 + h, 0, 700, 0).to(700, 350).arc(350, 350, 350, 0, 180), hole(350, 390, B)],
  B: [610, at(0, 0).to(425, 0).arc(425, 180, 180, -90, 62).arc(425, 520, 180, -62, 90).to(0, 700), hole(330, 184, 62), hole(330, 516, 62)],
  C: [690, at(350, 0).arc(350, 350, 350, -90, -h / 350 * 57.3).to(330, 350 - h, 330, 350 + h).arc(350, 350, 350, h / 350 * 57.3, 270)],
  D: [650, at(0, 0).to(300, 0).arc(300, 350, 350, -90, 90).to(0, 700), hole(322, 350, B)],
  E: [560, at(0, 0).to(560, 0, 560, lo - h, 210, lo - h, 210, lo + h, 560, lo + h, 560, up - h, 210, up - h, 210, up + h, 560, up + h, 560, 700, 0, 700)],
  F: [540, at(0, 0).to(250, 0, 250, lo - h, 540, lo - h, 540, up - h, 210, up - h, 210, up + h, 540, up + h, 540, 700, 0, 700)],
  G: [690, at(350, 0).to(690, 0, 690, 390 - h, 330 + h, 390 - h, 330 + h, 205, 330 - h, 205, 330 - h, 390 + h).arc(350, 350, 350, 9.9, 270)],
  H: [670, at(0, 0).to(335 - h, 0, 335 - h, 280, 335 + h, 280, 335 + h, 0, 670, 0, 670, 700, 335 + h, 700, 335 + h, 420, 335 - h, 420, 335 - h, 700, 0, 700)],
  I: [270, at(0, 0).to(270, 0, 270, 700, 0, 700)],
  J: [540, at(270, 0).arc(270, 270, 270, -90, 0).to(540, 700, 270, 700, 270, 270 + h, 0, 270 + h).to(0, 270).arc(270, 270, 270, 180, 270)],
  K: [690, at(0, 0).to(260 - h, 0, 260 - h, 240, 260 + h, 240, 260 + h, 0, 690, 0, 340 + 0, 350, 690, 700, 260 + h, 700, 260 + h, 460, 260 - h, 460, 260 - h, 700, 0, 700)],
  L: [530, at(0, 0).to(530, 0, 530, 230).arc(530, 500, 270, 270, 180).to(260, 700, 0, 700)],
  M: [860, at(0, 0).to(270 - h, 0, 270 - h, 300, 270 + h, 300, 270 + h, 0, 590 - h, 0, 590 - h, 300, 590 + h, 300, 590 + h, 0, 860, 0, 860, 700, 690, 700, 430, 440, 170, 700, 0, 700)],
  N: [680, at(0, 0).to(235 - h, 0, 235 - h, 430, 235 + h, 430, 235 + h, 0, 680, 0, 680, 700, 445 + h, 700, 445 + h, 270, 445 - h, 270, 445 - h, 700, 0, 700)],
  O: [700, dot(350, 350, 350), hole(350, 350, B)],
  P: [610, at(0, 0).to(260, 0, 260, 240, 380, 240).arc(380, 470, 230, -90, 90).to(0, 700), hole(350, 470, B)],
  Q: [700, at(350, 0).to(700, 0, 700, 350).arc(350, 350, 350, 0, 270), hole(350, 350, B)],
  R: [640, at(0, 0).to(280 - h, 0, 280 - h, 170, 280 + h, 170, 280 + h, 0, 640, 0).arc(330, 0, 310, 0, 66, 330).arc(410, 500, 200, -66, 90).to(0, 700), hole(350, 500, 66)],
  S: [600, at(0, 0).to(300, 0).arc(300, 300, 300, -90, 0).to(600, up - h, 200, up - h, 200, up + h, 600, up + h, 600, 700, 300, 700).arc(300, 400, 300, 90, 180).to(0, lo + h, 400, lo + h, 400, lo - h, 0, lo - h)],
  T: [650, at(195, 0).to(455, 0, 455, 260).arc(650, 260, 195, 180, 90).to(650, 700, 0, 700, 0, 455).arc(0, 260, 195, 90, 0)],
  U: [660, at(330, 0).arc(330, 330, 330, -90, 0).to(660, 700, 330 + h, 700, 330 + h, 280, 330 - h, 280, 330 - h, 700, 0, 700, 0, 330).arc(330, 330, 330, 180, 270)],
  V: [720, at(235, 0).to(485, 0, 720, 700, 360 + h, 700, 360 + h, 320, 360 - h, 320, 360 - h, 700, 0, 700)],
  W: [900, at(225, 0).arc(225, 225, 225, -90, -42).arc(675, 225, 225, 222, 360).to(900, 700, 600 + h, 700, 600 + h, 260, 600 - h, 260, 600 - h, 700, 300 + h, 700, 300 + h, 260, 300 - h, 260, 300 - h, 700, 0, 700, 0, 225).arc(225, 225, 225, 180, 270)],
  X: [700, at(0, 0).to(230, 0, 350, 150, 470, 0, 700, 0, 530, 350, 700, 700, 470, 700, 350, 550, 230, 700, 0, 700, 170, 350)],
  Y: [690, at(215, 0).to(475, 0, 475, 250).arc(345, 555, 345, -62, 0).to(690, 700, 345 + h, 700, 345 + h, 420, 345 - h, 420, 345 - h, 700, 0, 700, 0, 555).arc(345, 555, 345, 180, 242).to(215, 250)],
  Z: [600, at(0, 0).to(600, 0, 600, lo - h, 210, lo - h, 210, lo + h, 460, lo + h, 600, up - h - 90, 600, 700, 0, 700, 0, up + h, 390, up + h, 390, up - h, 140, up - h, 0, lo + h + 90)],
  0: [600, at(300, 0).arc(300, 300, 300, -90, 0).to(600, 400).arc(300, 400, 300, 0, 180).to(0, 300).arc(300, 300, 300, 180, 270), hole(300, 350, B)],
  1: [390, at(130, 0).to(390, 0, 390, 700, 130, 700).arc(0, 700, 130, 0, -90).to(0, 430, 130, 430)],
  2: [600, at(0, 0).to(600, 0, 600, lo - h, 210, lo - h, 210, lo + h, 350, lo + h).arc(350, 473, 250, -90, 90, 227).to(0, 700, 0, up + h, 390, up + h, 390, up - h, 170, up - h).arc(170, lo + h, 170, 90, 180, up - lo - g).to(0, 0)],
  3: [590, at(0, 0).to(400, 0).arc(400, 182, 182, -90, 62).arc(400, 518, 182, -62, 90).to(0, 700, 0, 518 + h, 350, 518 + h, 350, 518 - h, 0, 518 - h, 0, 182 + h, 350, 182 + h, 350, 182 - h, 0, 182 - h)],
  4: [650, at(360, 0).to(620, 0, 620, 150, 650, 150, 650, 390, 620, 390, 620, 700, 300 + h, 700, 300 + h, 400, 300 - h, 400, 300 - h, 700, 0, 700, 0, 150, 360, 150)],
  5: [600, at(0, 0).to(330, 0).arc(330, 270, 270, -90, 0).to(600, 270).arc(420, 270, 180, 0, 90, up - h - 270).to(210, up - h, 210, up + h, 580, up + h, 580, 700, 0, 700, 0, lo + h, 390, lo + h, 390, lo - h, 0, lo - h)],
  6: [620, at(310, 0).arc(310, 310, 310, -90, 0).arc(310, 310, 310, 0, 50).to(560, 700, 310, 700).arc(310, 390, 310, 90, 180).to(0, 310).arc(310, 310, 310, 180, 270), hole(310, 270, B)],
  7: [580, at(90, 0).to(360, 0, 580, 460, 580, 700, 0, 700, 0, 450, 270, 450)],
  8: [620, at(310, 0).arc(310, 190, 190, -90, -90).to(410, 0).arc(410, 190, 190, -90, 60).arc(400, 520, 180, -60, 90).to(220, 700).arc(220, 520, 180, 90, 240).arc(210, 190, 190, 120, 270), hole(310, 186, 62), hole(310, 516, 62)],
  9: [620, at(310, 700).arc(310, 390, 310, 90, 230).to(60, 0, 310, 0).arc(310, 310, 310, -90, 0).to(620, 390).arc(310, 390, 310, 0, 90), hole(310, 430, B)],
  '.': [200, dot(100, 100, 100)], ',': [200, at(20, -120).to(110, -120).arc(100, 100, 100, -40, 230)], ':': [200, dot(100, 100, 100), dot(100, 430, 100)],
  "'": [170, at(40, 430).to(130, 430, 170, 700, 0, 700)], '’': [170, at(40, 430).to(130, 430, 170, 700, 0, 700)], '-': [330, at(0, 240).to(330, 240, 330, 440, 0, 440)], '–': [560, at(0, 240).to(560, 240, 560, 440, 0, 440)],
  '!': [240, at(20, 250).to(220, 250, 240, 700, 0, 700), dot(120, 100, 100)], '?': [560, at(150, 250).to(330, 250).arc(330, 475, 225, -90, 90).to(0, 700, 0, up + h, 340, up + h, 340, up - h, 150, up - h), dot(240, 100, 100)],
  '&': [700, at(200, 0).to(700, 0, 560, 200, 700, 200, 700, 380, 540, 380).arc(300, 500, 200, -30, 210).arc(200, 200, 200, 110, 270), hole(300, 500, 62), hole(250, 190, 62)], '/': [420, at(0, 0).to(200, 0, 420, 700, 220, 700)],
};
const SB = 24;     // tight fit: blocks stand almost shoulder to shoulder
const draw = (list, dx = 0) => { const p = new Path(); for (const o of list) { for (const [t, ...v] of o.c) { const q = v.map((n, i) => i % 2 ? n : n + dx); t === 'M' ? p.moveTo(...q) : t === 'L' ? p.lineTo(...q) : p.curveTo(...q); } p.close(); } return p; };
const glyphs = [new Glyph({ name: '.notdef', unicode: 0, advanceWidth: 500, path: new Path() }), new Glyph({ name: 'space', unicode: 32, advanceWidth: 230, path: new Path() }), new Glyph({ name: 'nbsp', unicode: 160, advanceWidth: 230, path: new Path() })];
for (const [ch, [w, ...o]] of Object.entries(G)) { const mk = (c, n) => new Glyph({ name: n, unicode: c.codePointAt(0), advanceWidth: w + SB * 2, path: draw(o, SB) }); glyphs.push(mk(ch, 'u' + ch.codePointAt(0).toString(16))); if (/[A-Z]/.test(ch)) glyphs.push(mk(ch.toLowerCase(), 'l' + ch.toLowerCase())); }
const font = new Font({ familyName: 'Merova Cut', styleName: 'Regular', unitsPerEm: 1000, ascender: 760, descender: -240, glyphs, designer: 'Merova', copyright: 'Merova' });
const buf = Buffer.from(font.toArrayBuffer()); fs.writeFileSync('.shots/merova-cut.otf', buf); fs.writeFileSync('src/styles/merova-cut.woff2', Buffer.from(await wawoff.compress(buf)));
// 3D outlines: unit = cap height, baseline at 0, left edge at 0
const flat = (o, n = 14) => { const p = []; let x = 0, y = 0; const push = (a, b) => { const l = p[p.length - 1]; if (!l || Math.hypot(l[0] - a, l[1] - b) > .6) p.push([a, b]); x = a; y = b; }; for (const [t, ...v] of o.c) { if (t !== 'C') push(v[0], v[1]); else { const [a, b, c, d, e, f] = v, x0 = x, y0 = y; for (let i = 1; i <= n; i++) { const s = i / n, r = 1 - s; push(r ** 3 * x0 + 3 * r * r * s * a + 3 * r * s * s * c + s ** 3 * e, r ** 3 * y0 + 3 * r * r * s * b + 3 * r * s * s * d + s ** 3 * f); } } } const a = p[0], z = p[p.length - 1]; if (Math.hypot(a[0] - z[0], a[1] - z[1]) < 1) p.pop(); return p.map(([a, b]) => [+(a / H).toFixed(4), +(b / H).toFixed(4)]); };
const need = 'ABCDEFGHIKLMNOPRSTUVWY'; const out = {}; for (const c of need) { const [w, ...o] = G[c]; out[c] = { w: +(w / H).toFixed(4), o: flat(o[0]), h: o.slice(1).map(q => flat(q)) }; }
fs.writeFileSync('src/data/cut.json', JSON.stringify(out)); console.log('font', (fs.statSync('src/styles/merova-cut.woff2').size / 1024).toFixed(1), 'KB, outlines', (fs.statSync('src/data/cut.json').size / 1024).toFixed(1), 'KB,', glyphs.length, 'glyphs');
