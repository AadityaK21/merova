/* The ball rolling, after Agarwal, Cusimano, Traer and McDermott (DAFx 2021). The surface is a height profile. The ball feels its
   curvature, scaled by speed squared and softly limited by its weight; that force, plus tiny knocks, rings the floor's modes. */
class Roll extends AudioWorkletProcessor {
  constructor() {
    super(); const N = this.N = 65536, h = new Float32Array(N); let a = 0, b = 0, c = 0; for (let i = 0; i < N; i++) { const w = Math.random() * 2 - 1; a += (w - a) * .5; b += (a - b) * .5; c += (b - c) * .35; h[i] = c; }
    this.z = new Float32Array(N); let m = 0; for (let i = 0; i < N; i++) { const q = h[(i + 1) % N] - 2 * h[i] + h[(i + N - 1) % N]; this.z[i] = q; m = Math.max(m, Math.abs(q)); } for (let i = 0; i < N; i++) this.z[i] /= m;
    this.x = 0; this.v = 0; this.to = 0; this.k = 0; this.rough = 1; this.g = 1; this.R = []; this.spin = 0; this.lp = 0; this.port.onmessage = e => { const d = e.data; if (d.v !== undefined) this.to = d.v; if (d.f) this.floor(d); };
  }
  // modes glide from one floor's to the next one's rather than switching
  floor({ f, t, rough, g }) { this.rough = rough; this.g = g; this.R = f.map((q, i) => { const r = Math.exp(-6.9 / (t * Math.pow(q / f[0], -.35) * sampleRate)), w = 2 * Math.PI * q / sampleRate, o = this.R[i]; return { a: 2 * r * Math.cos(w), b: -r * r, g: (1 - r) * 2.4 * Math.pow(q / f[0], -.45), y1: o?.y1 || 0, y2: o?.y2 || 0 }; }); }
  process(_, [out]) {
    const o = out[0], N = this.N; if (this.to < .01 && this.v < .01) { o.fill(0); this.R.forEach(r => { r.y1 = r.y2 = 0; }); return true; }
    for (let i = 0; i < o.length; i++) {
      this.v += (this.to - this.v) * .0009; const v = this.v, u = v / 9; this.x += .02 + v * .19; if (this.x >= N) this.x -= N; const j = this.x | 0, q = this.x - j, z = this.z[j] + (this.z[(j + 1) % N] - this.z[j]) * q;
      this.spin += v / .55 / sampleRate; const wob = .72 + .28 * Math.sin(this.spin * 1.0) * (.6 + .4 * Math.sin(this.spin * 3));      // it was never perfectly round
      const s = Math.tanh(z * this.rough * (1.2 + u * u * 34)) * .6 + z * u * 1.4 + (Math.random() < .00005 * v * this.rough ? (Math.random() - .3) * 3 : 0); this.lp += (s - this.lp) * .55; let y = 0;
      for (const r of this.R) { const w = this.lp * r.g + r.a * r.y1 + r.b * r.y2; r.y2 = r.y1; r.y1 = w; y += w; } o[i] = Math.tanh(y * 5.5 * wob) * this.g * Math.min(1, u * 1.7) ** 1.2 * .5;
    } return true;
  }
}
registerProcessor('merova-roll', Roll);
