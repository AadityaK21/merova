/* Foundry: the metal itself. No drawing surface needed, so it can be tested on its own.
   - film():  the colour an oxide skin gives to stainless steel, from thin-film interference
   - glow():  the light hot steel gives off, from Planck's law
   - Heat:    heat flowing through a shape, with a record of the hottest each point has been
   - distanceField(): turns any black shape into a smooth distance map                        */
export default (() => {

  const AMBIENT = 21;          // room temperature, degrees C
  const ROOM4 = Math.pow(AMBIENT + 273.15, 4);
  const T_MAX = 1300;          // the colour tables cover 0 to T_MAX
  const TABLE = 512;           // entries along temperature
  const ANGLES = 16;           // entries along viewing angle

  /* ---------- light ---------- */

  // CIE 1931 colour matching, fitted with Gaussians (Wyman, Sloan and Shirley, 2013)
  const lobe = (x, m, a, b) => { const t = (x - m) * (x < m ? a : b); return Math.exp(-0.5 * t * t); };
  const cie = l => [
    0.362 * lobe(l, 442.0, 0.0624, 0.0374) + 1.056 * lobe(l, 599.8, 0.0264, 0.0323) - 0.065 * lobe(l, 501.1, 0.0490, 0.0382),
    0.821 * lobe(l, 568.8, 0.0213, 0.0247) + 0.286 * lobe(l, 530.9, 0.0613, 0.0322),
    1.217 * lobe(l, 437.0, 0.0845, 0.0278) + 0.681 * lobe(l, 459.0, 0.0385, 0.0725)];
  const toLinear = ([x, y, z]) => [
    3.2406 * x - 1.5372 * y - 0.4986 * z,
    -0.9689 * x + 1.8758 * y + 0.0415 * z,
    0.0557 * x - 0.2040 * y + 1.0570 * z];
  const WAVES = []; for (let l = 400; l <= 700; l += 10) WAVES.push(l);

  // complex numbers as [re, im]
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const root2 = a => { const r = Math.hypot(a[0], a[1]), s = Math.sqrt((r + a[0]) / 2); return [s, (a[1] < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (r - a[0]) / 2))]; };
  const expi = a => { const e = Math.exp(-a[1]); return [e * Math.cos(a[0]), e * Math.sin(a[0])]; };

  // Reflectance of air / oxide / steel at one wavelength, averaged over both polarisations
  function reflect(l, nm, cos) {
    const u = (l - 400) / 300;
    const n1 = [2.42, 0.30 * (1 - u) * (1 - u) + 0.03];       // chromium-iron oxide
    const n2 = [1.75 + 1.15 * u, 2.95 + 0.95 * u];            // stainless steel
    const s2 = 1 - cos * cos, one = [1, 0];
    const c1 = root2(sub(one, div([s2, 0], mul(n1, n1))));
    const c2 = root2(sub(one, div([s2, 0], mul(n2, n2))));
    const c0 = [cos, 0], n0 = one;
    const phase = expi(mul([4 * Math.PI * nm / l, 0], mul(n1, c1)));
    let sum = 0;
    for (const p of [0, 1]) {
      const r = (na, ca, nb, cb) => p ? div(sub(mul(nb, ca), mul(na, cb)), add(mul(nb, ca), mul(na, cb)))
                                      : div(sub(mul(na, ca), mul(nb, cb)), add(mul(na, ca), mul(nb, cb)));
      const a = r(n0, c0, n1, c1), b = mul(r(n1, c1, n2, c2), phase);
      const t = div(add(a, b), add(one, mul(a, b)));
      sum += t[0] * t[0] + t[1] * t[1];
    }
    return sum / 2;
  }
  function filmRGB(nm, cos) {
    const c = [0, 0, 0], w = [0, 0, 0];
    for (const l of WAVES) {
      const m = cie(l), r = reflect(l, nm, cos), b = reflect(l, 0, cos);
      for (let i = 0; i < 3; i++) { c[i] += m[i] * r; w[i] += m[i] * b; }
    }
    const a = toLinear(c), b = toLinear(w);
    return a.map((v, i) => Math.max(0, v / b[i]));            // relative to bare steel
  }

  /* ---------- temperature to oxide thickness ----------
     Matched so the colours land on the published chart for 304 stainless heated in air. */
  const SKIN = [[0, 0], [215, 0], [290, 17], [340, 25.5], [370, 30], [390, 33.5], [420, 38], [450, 42], [540, 48.5], [600, 53], [700, 66], [900, 92], [1300, 118]];
  function thickness(t) {
    for (let i = 1; i < SKIN.length; i++) if (t <= SKIN[i][0]) {
      const [a, x] = SKIN[i - 1], [b, y] = SKIN[i]; return x + (y - x) * (t - a) / (b - a);
    }
    return SKIN[SKIN.length - 1][1];
  }
  const NAMES = [[0, 'Cold steel'], [60, 'Warm steel'], [265, 'Pale yellow'], [315, 'Straw yellow'], [355, 'Dark yellow'], [380, 'Brown'], [405, 'Purple brown'], [435, 'Dark purple'], [500, 'Blue'], [570, 'Dark blue'], [640, 'Dull red heat'], [800, 'Cherry red heat'], [980, 'Orange heat'], [1080, 'Bright orange heat']];
  function nameOf(t) { let n = NAMES[0][1]; for (const [a, b] of NAMES) if (t >= a) n = b; return n; }

  let FILM, GLOW;
  function tables() {
    if (FILM) return;
    FILM = new Float32Array(TABLE * ANGLES * 3); GLOW = new Float32Array(TABLE * 3);
    for (let a = 0; a < ANGLES; a++) {
      const cos = Math.max(0.08, a / (ANGLES - 1));
      // the thickness curve is smooth, so solve at 1 nm steps and interpolate
      const nm = []; for (let d = 0; d <= 120; d += 2) nm.push(filmRGB(d, cos));
      for (let i = 0; i < TABLE; i++) {
        const t = i / (TABLE - 1) * T_MAX, d = thickness(t) / 2, k = Math.min(59, Math.floor(d)), f = d - k;
        const scale = 1 - 0.62 * smooth(740, 1050, t);         // thick scale turns dull and dark
        const c = [0, 1, 2].map(j => nm[k][j] + (nm[k + 1][j] - nm[k][j]) * f);
        const grey = 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2], dull = 1 - 0.75 * smooth(720, 950, t);
        for (let j = 0; j < 3; j++) FILM[(a * TABLE + i) * 3 + j] = Math.max(0, grey + (c[j] - grey) * 1.12 * dull) * scale;
      }
    }
    for (let i = 0; i < TABLE; i++) {
      const t = i / (TABLE - 1) * T_MAX, k = t + 273.15, c = [0, 0, 0];
      for (const l of WAVES) {
        const m = cie(l), e = Math.pow(l / 560, -5) / (Math.exp(1.4388e7 / (l * k)) - 1) * 1e9;
        for (let j = 0; j < 3; j++) c[j] += m[j] * e;
      }
      const rgb = toLinear(c).map(v => Math.max(0, v)), top = Math.max(...rgb, 1e-30);
      // true brightness climbs by many thousands; compress it the way a camera would
      const lift = t < 500 ? 0 : 3.4 * Math.pow((t - 500) / 600, 2.1);
      for (let j = 0; j < 3; j++) GLOW[i * 3 + j] = rgb[j] / top * lift;
    }
  }
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function film(t, cos = 1) {
    tables();
    const i = Math.min(TABLE - 1, Math.max(0, Math.round(t / T_MAX * (TABLE - 1)))), a = Math.round(cos * (ANGLES - 1));
    const o = (a * TABLE + i) * 3; return [FILM[o], FILM[o + 1], FILM[o + 2]];
  }
  function glow(t) {
    tables();
    const o = Math.min(TABLE - 1, Math.max(0, Math.round(t / T_MAX * (TABLE - 1)))) * 3; return [GLOW[o], GLOW[o + 1], GLOW[o + 2]];
  }

  /* ---------- heat ---------- */

  class Heat {
    // inside(x, y): true where there is metal, in cells. cell: size of one cell in world units
    constructor(w, h, cell, inside) {
      this.w = w; this.h = h; this.cell = cell;
      const n = w * h;
      this.t = new Float32Array(n).fill(AMBIENT);
      this.next = new Float32Array(n).fill(AMBIENT);
      this.peak = new Float32Array(n).fill(AMBIENT);
      this.mask = new Uint8Array(n);
      const cells = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (inside(x, y)) { this.mask[y * w + x] = 1; cells.push(y * w + x); }
      const link = c => this.mask[c - 1] | this.mask[c + 1] << 1 | this.mask[c - w] << 2 | this.mask[c + w] << 3; // which neighbours are metal
      const inner = cells.filter(c => link(c) === 15); this.whole = inner.length; // cells with metal all round come first: they need no checks
      this.cells = Int32Array.from(inner.concat(cells.filter(c => link(c) !== 15))); this.links = Uint8Array.from(this.cells, link);
      this.spot = new Int32Array(cells.length); this.warm = new Float32Array(cells.length); this.goal = new Float32Array(cells.length);
      // two rings of cells outside the edge copy their neighbours, so smooth sampling never sees a cold rim
      this.rim = []; const seen = Uint8Array.from(this.mask);
      for (let ring = 0; ring < 2; ring++) {
        const found = [];
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
          const c = y * w + x; if (seen[c]) continue;
          const from = [c - 1, c + 1, c - w, c + w].filter(k => seen[k]);
          if (from.length) { this.rim.push([c, from]); found.push(c); }
        }
        for (const c of found) seen[c] = 1;
      }
      this.max = AMBIENT; this.peakMax = AMBIENT; this.record = true;   // record: false while metal is being poured
      this.spread = 0.02; this.air = 0.42; this.shine = 1.25e-10;
    }
    /* source: { x, y, r, power } in cells and degrees per second
       furnace: { at(cell) -> target, rate, most } pulls the metal towards a target, at most `most` degrees a second */
    step(dt, source, furnace) {
      const { w, cells, links, whole, air, shine, spot, warm, goal } = this, all = cells.length, k = this.spread / (this.cell * this.cell);
      const n = Math.max(1, Math.ceil(dt * k / 0.22)) /* above 0.25 it would become unstable */, d = dt / n, kd = k * d;
      // the shape of the flame and the furnace do not change within a frame, so work them out once
      let lit = 0;
      if (source) for (let i = 0; i < all; i++) {
        const c = cells[i], x = c % w - source.x, y = (c / w | 0) - source.y, q = (x * x + y * y) / (source.r * source.r);
        if (q < 6) { spot[lit] = c; warm[lit++] = d * source.power * Math.exp(-q); }
      }
      if (furnace) for (let i = 0; i < all; i++) goal[i] = furnace.at(cells[i]);
      const pull = furnace ? Math.min(1, furnace.rate * d) : 0, most = furnace ? (furnace.rate > 20 ? 1e6 : furnace.most) * d : 0;
      for (let s = 0; s < n; s++) {
        const a = this.t, b = this.next;
        for (let i = 0; i < whole; i++) {
          const c = cells[i], t = a[c], kel = t + 273.15, k2 = kel * kel;
          const v = t + kd * (a[c - 1] + a[c + 1] + a[c - w] + a[c + w] - 4 * t) - d * ((t - AMBIENT) * air + shine * (k2 * k2 - ROOM4));
          b[c] = v < AMBIENT ? AMBIENT : v;
        }
        for (let i = whole; i < all; i++) {
          const c = cells[i], t = a[c], l = links[i], kel = t + 273.15, k2 = kel * kel; let flow = 0;
          if (l & 1) flow += a[c - 1] - t;
          if (l & 2) flow += a[c + 1] - t;
          if (l & 4) flow += a[c - w] - t;
          if (l & 8) flow += a[c + w] - t;
          const v = t + kd * flow - d * ((t - AMBIENT) * air * 1.35 + shine * (k2 * k2 - ROOM4));
          b[c] = v < AMBIENT ? AMBIENT : v;
        }
        for (let i = 0; i < lit; i++) { const c = spot[i], t = a[c]; if (t < 1180) b[c] += warm[i] * (1 - t / 1180); }
        if (furnace) for (let i = 0; i < all; i++) { const c = cells[i], up = goal[i] - b[c]; if (up > 0) b[c] += Math.min(up * pull, most); }
        this.t = b; this.next = a;
      }
      let hot = AMBIENT, pk = AMBIENT; const { t, peak, record } = this;
      for (let i = 0; i < all; i++) { const c = cells[i], v = t[c]; if (v > hot) hot = v; if (record && v > peak[c]) peak[c] = v; if (peak[c] > pk) pk = peak[c]; }
      this.max = hot; this.peakMax = pk; this.edge();
    }
    edge() {
      for (const [c, from] of this.rim) { let a = 0, b = 0; for (const f of from) { a += this.t[f]; b += this.peak[f]; } this.t[c] = a / from.length; this.peak[c] = b / from.length; }
    }
    // fn(cell) -> [temperature, peak]; either may be undefined to leave it alone
    set(fn) {
      let hot = AMBIENT, pk = AMBIENT;
      for (const c of this.cells) { const [a, b] = fn(c); if (a !== undefined) this.t[c] = a; if (b !== undefined) this.peak[c] = b; hot = Math.max(hot, this.t[c]); pk = Math.max(pk, this.peak[c]); }
      this.max = hot; this.peakMax = pk; this.edge();
    }
    clean() { this.set(() => [AMBIENT, AMBIENT]); }
    get active() { return this.max > AMBIENT + 6; }
  }

  /* ---------- distance field ----------
     alpha: coverage 0 to 1 of a shape. Returns signed distance in pixels, negative inside.
     Every soft pixel on the outline gives an exact point on the edge and the direction it faces;
     each pixel then finds its nearest edge point (Felzenszwalb and Huttenlocher's transform). */
  function distanceField(alpha, w, h) {
    const FAR = 1e12, n = w * h, g = new Float64Array(n).fill(FAR), seed = new Int32Array(n).fill(-1);
    const ex = new Float32Array(n), ey = new Float32Array(n), nx = new Float32Array(n), ny = new Float32Array(n);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, a = alpha[i], hard = a > 0.996 && (alpha[i - 1] < 0.004 || alpha[i + 1] < 0.004 || alpha[i - w] < 0.004 || alpha[i + w] < 0.004);
      if (!hard && (a <= 0.004 || a >= 0.996)) continue;
      const q = 1.41421;
      let gx = alpha[i + 1 - w] + q * alpha[i + 1] + alpha[i + 1 + w] - alpha[i - 1 - w] - q * alpha[i - 1] - alpha[i - 1 + w];
      let gy = alpha[i + w - 1] + q * alpha[i + w] + alpha[i + w + 1] - alpha[i - w - 1] - q * alpha[i - w] - alpha[i - w + 1];
      const l = Math.hypot(gx, gy); if (l < 1e-4) continue; gx /= l; gy /= l;
      const u = Math.max(Math.abs(gx), Math.abs(gy)), v = Math.min(Math.abs(gx), Math.abs(gy)), c = 0.5 * v / u;
      const d = v < 1e-4 ? 0.5 - a : a < c ? 0.5 * (u + v) - Math.sqrt(2 * u * v * a) : a < 1 - c ? (0.5 - a) * u : -0.5 * (u + v) + Math.sqrt(2 * u * v * (1 - a));
      ex[i] = x + gx * d; ey[i] = y + gy * d; nx[i] = gx; ny[i] = gy; g[i] = 0; seed[i] = i;
    }
    const m = Math.max(w, h), f = new Float64Array(m), z = new Float64Array(m + 1), v = new Int32Array(m), who = new Int32Array(m);
    const line = (off, step, len) => {
      let k = 0, s; v[0] = 0; z[0] = -FAR; z[1] = FAR; f[0] = g[off]; who[0] = seed[off];
      for (let q = 1; q < len; q++) {
        f[q] = g[off + q * step]; who[q] = seed[off + q * step];
        do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
        k++; v[k] = q; z[k] = s; z[k + 1] = FAR;
      }
      for (let q = 0, j = 0; q < len; q++) { while (z[j + 1] < q) j++; const r = v[j]; g[off + q * step] = f[r] + (q - r) * (q - r); seed[off + q * step] = who[r]; }
    };
    for (let x = 0; x < w; x++) line(x, w, h);
    for (let y = 0; y < h; y++) line(y * w, 1, w);
    // the nearest pixel is not always the one with the nearest edge: sweep both ways comparing real edge points
    const gap = (s, x, y) => { const a = ex[s] - x, b = ey[s] - y; return a * a + b * b; };
    for (const back of [0, 1]) for (let r = 0; r < h; r++) for (let q = 0; q < w; q++) {
      const y = back ? h - 1 - r : r, x = back ? w - 1 - q : q, i = y * w + x, e = back ? 1 : -1; let s = seed[i], b = s < 0 ? FAR : gap(s, x, y);
      const look = (dx, dy) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) return; const t = seed[Y * w + X]; if (t >= 0 && t !== s) { const c = gap(t, x, y); if (c < b) { b = c; s = t; } } };
      look(e, 0); look(-1, e); look(0, e); look(1, e); seed[i] = s;
    }
    const out = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, s = seed[i]; if (s < 0) { out[i] = alpha[i] > 0.5 ? -m : m; continue; }
      let best = 1e9, plane = 0;
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const t = s + j * w + k; if (t < 0 || t >= n || (nx[t] === 0 && ny[t] === 0)) continue;
        const dx = ex[t] - x, dy = ey[t] - y, d = Math.hypot(dx, dy); if (d < best) { best = d; plane = dx * nx[t] + dy * ny[t]; }
      }
      const side = alpha[i] > 0.5 ? -1 : 1, close = smooth(1.2, 2.6, best);
      out[i] = plane * (1 - close) + side * best * close;
    }
    return out;
  }

  // Brushed grain: long streaks in the first channel, soft blotches in the second. Repeats at the edges.
  function grain(size) {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const px = new Uint8Array(size * size * 2), row = new Float32Array(size);
    for (let y = 0; y < size; y++) {
      const base = rnd();
      for (let x = 0; x < size; x++) row[x] = 0.55 * base + 0.45 * rnd();
      for (let pass = 0; pass < 3; pass++) { let a = row[size - 1]; for (let x = 0; x < size * 2; x++) { a += (row[x % size] - a) * 0.06; row[x % size] = a; } }
      for (let x = 0; x < size; x++) px[(y * size + x) * 2] = 255 * Math.min(1, Math.max(0, 0.5 + (row[x] - 0.5) * 1.7));
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const a = x / size * 6.28318, b = y / size * 6.28318;
      const v = Math.sin(a * 2 + 1.3 * Math.sin(b * 3)) + Math.sin(b * 2 + 1.7 * Math.sin(a * 3 + 1)) + 0.6 * Math.sin(a * 5 + b * 4 + Math.sin(b * 2) * 2);
      px[(y * size + x) * 2 + 1] = 255 * (0.5 + v / 5.4);
    }
    return px;
  }

  const srgb = v => v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  const luminance = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

  const api = { AMBIENT, T_MAX, TABLE, ANGLES, Heat, film, glow, nameOf, thickness, distanceField, grain, srgb, luminance, smooth,
    filmTable() { tables(); return FILM; }, glowTable() { tables(); return GLOW; } };
  return api;
})();
