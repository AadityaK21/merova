// Small WebGL2 and maths helpers. Nothing else is needed: no library.
export function program(gl, vs, fs, name = '') {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler3D;\nprecision highp sampler2DArray;\nprecision highp sampler2DShadow;\n' + src);
    gl.compileShader(s); gl.attachShader(p, s); p['s' + type] = s;
  }
  p.label = name; return p;
}
// Building a forest takes a few seconds. It is done in small steps with a breath between them, so the page never stops moving while it waits.
let since = 0; export const rest = async () => { await new Promise(r => setTimeout(r)); since = performance.now(); };
export const breathe = () => performance.now() - since > 9 ? rest() : null;
// Linking is asked for once for every program, so browsers can compile them side by side while the trees are grown.
export function link(gl, programs) { for (const p of programs) gl.linkProgram(p); }
// Then they are collected, each when it is ready.
export async function collect(gl, programs) {
  const side = gl.getExtension('KHR_parallel_shader_compile');
  for (const p of programs) {
    if (side) while (!gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR) && !gl.isContextLost()) await new Promise(r => setTimeout(r, 12)); await breathe();
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(p.label + ': ' + gl.getProgramInfoLog(p) + ' ' + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join(' '));
    p.u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); p.u[k] = gl.getUniformLocation(p, a.name); }
  }
}
export function texture(gl, w, h, { data = null, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, mips = false } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
  if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}
export function target(gl, tex) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return f; }

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
export function perspective(fovY, aspect, n, f) { const t = 1 / Math.tan(fovY / 2); return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); }
export function view(eye, r, u, f) { return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]); }

export const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const h2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); }
export const fbm = (x, y) => noise(x, y) * .54 + noise(x * 2.03 + 7, y * 2.03 + 3) * .29 + noise(x * 4.1 + 1, y * 4.1 + 9) * .17;
