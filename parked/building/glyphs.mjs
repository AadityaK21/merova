// Turns the wordmark and the Devanagari floor numerals into plain polygons for the 3D scene.
import fs from 'node:fs';
import * as ot from 'opentype.js';
const parse = ot.parse ?? ot.default?.parse;
import wawoff from 'wawoff2';

const quad = (a, c, b, t) => (1 - t) ** 2 * a + 2 * (1 - t) * t * c + t * t * b;
const cubic = (a, c, d, b, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * c + 3 * (1 - t) * t * t * d + t ** 3 * b;

function contours(cmds, seg = 10) {
  const out = []; let cur = null, x = 0, y = 0;
  const push = (px, py) => { const l = cur[cur.length - 1]; if (!l || Math.hypot(l[0] - px, l[1] - py) > 1e-3) cur.push([px, py]); x = px; y = py; };
  for (const c of cmds) {
    if (c.type === 'M') { cur = []; out.push(cur); push(c.x, c.y); }
    else if (c.type === 'L') push(c.x, c.y);
    else if (c.type === 'Q') { const x0 = x, y0 = y; for (let i = 1; i <= seg; i++) push(quad(x0, c.x1, c.x, i / seg), quad(y0, c.y1, c.y, i / seg)); }
    else if (c.type === 'C') { const x0 = x, y0 = y; for (let i = 1; i <= seg; i++) push(cubic(x0, c.x1, c.x2, c.x, i / seg), cubic(y0, c.y1, c.y2, c.y, i / seg)); }
  }
  return out.map(p => { const a = p[0], b = p[p.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-2) p.pop(); return p; }).filter(p => p.length > 2);
}
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const inside = (pt, poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) r = !r; } return r; };

function group(cs) {
  const sorted = [...cs].sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const shapes = [];
  for (const c of sorted) {
    const host = shapes.find(s => inside(c[0], s.outer) && Math.sign(area(c)) !== Math.sign(area(s.outer)));
    if (host) host.holes.push(c); else shapes.push({ outer: c, holes: [] });
  }
  return shapes;
}
// normalise: centre in x, sit on y=0, height 1
function normalise(shapes, H, x0, x1, y0) {
  const cx = (x0 + x1) / 2, f = p => p.map(([x, y]) => [+((x - cx) / H).toFixed(4), +((y - y0) / H).toFixed(4)]);
  return shapes.map(s => ({ outer: f(s.outer), holes: s.holes.map(f) }));
}
const bounds = shapes => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const s of shapes) for (const [x, y] of s.outer) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return [a, b, c, d]; };

// 1. wordmark, straight from the brand SVG
const svg = fs.readFileSync('public/assets/brand/merova-lockup-horizontal-bone.svg', 'utf8');
const d = svg.match(/<path[^>]* d="([^"]+)"/)[1];
const toks = d.match(/[A-Za-z]|-?\d*\.?\d+/g);
const cmds = []; let i = 0, x = 0, y = 0, cmd = '', sx = 0, sy = 0; const num = () => parseFloat(toks[i++]);
while (i < toks.length) {
  if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++];
  if (cmd === 'M') { x = num(); y = num(); sx = x; sy = y; cmds.push({ type: 'M', x, y }); cmd = 'L'; }
  else if (cmd === 'L') { x = num(); y = num(); cmds.push({ type: 'L', x, y }); }
  else if (cmd === 'H') { x = num(); cmds.push({ type: 'L', x, y }); }
  else if (cmd === 'V') { y = num(); cmds.push({ type: 'L', x, y }); }
  else if (cmd === 'Q') { const x1 = num(), y1 = num(); x = num(); y = num(); cmds.push({ type: 'Q', x1, y1, x, y }); }
  else if (cmd === 'Z') { x = sx; y = sy; }
  else throw new Error('unhandled ' + cmd);
}
const all = contours(cmds, 8).map(p => p.map(([a, b]) => [a, -b]));
const starts = [0, 950, 1560, 1915, 2513, 3060, 9999];
const word = 'merova'.split('').map((ch, k) => {
  const cs = all.filter(p => { const mx = Math.min(...p.map(q => q[0])); return mx >= starts[k] && mx < starts[k + 1]; });
  const shapes = group(cs); const [a, b, c, e] = bounds(shapes);
  return { ch, x: +(((a + b) / 2 - 1813) / 560).toFixed(4), w: +((b - a) / 560).toFixed(4), h: +((e - c) / 560).toFixed(4), shapes: normalise(shapes, 560, a, b, c) };
});

// 2. Devanagari numerals, Anek by Ek Type
const ttf = await wawoff.decompress(fs.readFileSync('node_modules/@fontsource/anek-devanagari/files/anek-devanagari-devanagari-700-normal.woff2'));
const font = parse(Uint8Array.from(ttf).buffer);
const numerals = {};
for (const [k, ch] of Object.entries({ 0: '०', 1: '१', 2: '२', 3: '३', 4: '४', 5: '५' })) {
  const p = font.charToGlyph(ch).getPath(0, 0, 1000);
  const shapes = group(contours(p.commands, 12).map(q => q.map(([a, b]) => [a, -b])));
  const [a, b, c, e] = bounds(shapes);
  numerals[k] = { w: +((b - a) / (e - c)).toFixed(4), shapes: normalise(shapes, e - c, a, b, c) };
}
fs.writeFileSync('src/data/glyphs.json', JSON.stringify({ word, numerals }));
console.log(word.map(w => `${w.ch} x${w.x} w${w.w} h${w.h} s${w.shapes.length} holes${w.shapes.map(s => s.holes.length)}`).join('\n'));
console.log(Object.entries(numerals).map(([k, n]) => `${k}: w${n.w} shapes${n.shapes.length} holes${n.shapes.map(s => s.holes.length)}`).join('\n'), fs.statSync('src/data/glyphs.json').size);
