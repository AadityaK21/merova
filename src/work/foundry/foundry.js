/* Foundry: the page at /work/foundry. No libraries.
   1 setup   2 shapes   3 WebGL stage   4 flat stage (no WebGL)   5 camera
   6 room and heat   7 heating by hand   8 steel controls   9 casting   10 loop */
import M from './metal.js';
(() => {
  const $ = s => document.querySelector(s), root = document.documentElement;
  const { AMBIENT, T_MAX, smooth } = M;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const params = new URLSearchParams(location.search);

  /* ---------- 1 setup ---------- */
  const F_PATH = 'M0 0H100V36H43a3 3 0 0 0 0 6H78V76A42 42 0 0 0 36 118V124H0Z';
  const DAY = [201, 200, 196], NIGHT = [15, 14, 14];           // the room, lit and dark
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let calm = false;
  const setCalm = () => { calm = calmQuery.matches || params.get('motion') === 'reduced'; root.classList.toggle('calm', calm); };
  setCalm(); calmQuery.addEventListener('change', () => { setCalm(); wake(); });

  const stage = $('#stage'), canvas = $('#view'), mark = $('#mark'), spot = $('#spot'), says = $('#says'), hint = $('#hint');
  const readTemp = $('[data-temp]'), readName = $('[data-name]');
  const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  const TONE = new Uint8ClampedArray(4096);                    // light 0 to 4 -> screen value, soft shoulder
  const shoulder = v => v < 0.7 ? v : 0.7 + 0.3 * Math.tanh((v - 0.7) / 0.3);
  for (let i = 0; i < 4096; i++) TONE[i] = 255 * M.srgb(shoulder(i / 1024)) + 0.5;
  const tone = v => TONE[v <= 0 ? 0 : v >= 3.999 ? 4095 : v * 1024 | 0];
  const GRAIN = 256, grain = M.grain(GRAIN);

  /* ---------- 2 shapes ----------
     World units: the mark stands on y = 0, centred on x = 0, facing +z. Rows run bottom to top. */
  const FONT = '900 300px Archivo, "Arial Black", Arial, sans-serif';
  function soften(d, w, h) { // a light blur rounds the bevels a touch, as polishing does
    const e = new Float32Array(d.length);
    for (let n = 0; n < 1; n++) {
      for (let y = 0; y < h; y++) for (let x = 0, o = y * w; x < w; x++, o++) e[o] = (d[x ? o - 1 : o] + 2 * d[o] + d[x < w - 1 ? o + 1 : o]) / 4;
      for (let y = 0; y < h; y++) for (let x = 0, o = y * w; x < w; x++, o++) d[o] = (e[y ? o - w : o] + 2 * e[o] + e[y < h - 1 ? o + w : o]) / 4;
    }
    return d;
  }
  function makeShape(text) {
    let W = 1, H = 1.24, box = null;
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const type = () => { pen.font = FONT; if ('fontStretch' in pen) pen.fontStretch = 'expanded'; pen.textBaseline = 'alphabetic'; };
    if (text) {
      type(); const m = pen.measureText(text);
      box = { l: m.actualBoundingBoxLeft, a: m.actualBoundingBoxAscent, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
      if (!(box.w > 2 && box.h > 2)) return null;
      H = Math.min(1.22, 2.3 * box.h / box.w); W = H * box.w / box.h;
    }
    const pad = 0.14, tw = W + pad * 2, th = H + pad * 2, res = Math.min(340, 940 / tw);
    const w = Math.ceil(tw * res), h = Math.ceil(th * res);
    const X = 3, big = res * X; // drawn three times larger, then averaged down, so curves stay round
    pen.canvas.width = w * X; pen.canvas.height = h * X;
    pen.setTransform(big, 0, 0, big, pad * big, pad * big);
    if (text) { const k = H / box.h; pen.scale(k, k); type(); pen.fillText(text, box.l, box.a); }
    else { pen.scale(0.01, 0.01); pen.fill(new Path2D(F_PATH)); }
    const px = pen.getImageData(0, 0, w * X, h * X).data, alpha = new Float32Array(w * h);
    let ink = 0;
    for (let y = 0; y < h * X; y++) { const o = (h - 1 - (y / X | 0)) * w; for (let x = 0, i = y * w * X * 4 + 3; x < w * X; x++, i += 4) if (px[i]) alpha[o + (x / X | 0)] += px[i] / (255 * X * X); }
    for (let i = 0; i < alpha.length; i++) ink += alpha[i];
    if (ink < 40) return null;
    const sdf = soften(M.distanceField(alpha, w, h), w, h); let deep = 0;
    for (let i = 0; i < sdf.length; i++) { sdf[i] /= res; if (-sdf[i] > deep) deep = -sdf[i]; }
    const shape = { text: text || 'F', W, H, x0: -W / 2 - pad, y0: -pad, tw, th, w, h, res, sdf,
      depth: text ? clamp(H * 0.17, 0.07, 0.17) : 0.17, bevel: clamp(deep * 0.3, 0.008, 0.036) };
    shape.dist = (x, y) => {
      const u = clamp((x - shape.x0) * res - 0.5, 0, w - 1.001), v = clamp((y - shape.y0) * res - 0.5, 0, h - 1.001);
      const i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * w + i;
      return (sdf[o] * (1 - f) + sdf[o + 1] * f) * (1 - g) + (sdf[o + w] * (1 - f) + sdf[o + w + 1] * f) * g;
    };
    const cell = Math.max(1 / 84, Math.sqrt(tw * th / 17000)), gw = Math.ceil(tw / cell), gh = Math.ceil(th / cell);
    shape.gw = gw; shape.gh = gh; shape.cell = cell;
    shape.heat = new M.Heat(gw, gh, cell, (x, y) => shape.dist(shape.x0 + (x + 0.5) * cell, shape.y0 + (y + 0.5) * cell) < 0.1 * cell);
    shape.yOf = c => shape.y0 + ((c / gw | 0) + 0.5) * cell;
    shape.xOf = c => shape.x0 + (c % gw + 0.5) * cell;
    return shape;
  }

  /* ---------- 3 WebGL stage ---------- */
  const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
  const FRAG = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uSdf,uHeat,uFilm,uGlow,uGrain;
uniform vec4 uRect,uLens;uniform vec2 uCells;uniform vec3 uSize,uCam,uRight,uUp,uFwd,uRoom;
uniform float uBevel,uFill,uDay,uSweep;uniform int uAA;
uniform vec4 uLamp[12];uniform vec3 uLampC[12];
out vec4 o;

float flat2(vec2 p){vec2 uv=(p-uRect.xy)/uRect.zw,c=clamp(uv,.003,.997);return textureLod(uSdf,c,0.).r+length((uv-c)*uRect.zw);}
float map(vec3 p){float a=flat2(p.xy),b=abs(p.z)-uSize.z;return max(max(max(a,b),(a+b+uBevel)*.7071),p.y-uFill);}
vec3 normal(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e));}
bool hitBox(vec3 a,vec3 d,float g,out float n,out float f){
  vec3 c=vec3(0,uSize.y*.5,0),h=vec3(uSize.x*.5,uSize.y*.5,uSize.z)+g,i=1./d,q=(a-c)*i,s=abs(i)*h,l=-q-s,r=-q+s;
  n=max(max(l.x,l.y),max(l.z,0.));f=min(min(r.x,r.y),r.z);return n<f;}

// temperature and highest temperature, smoothed so the grid never shows
vec2 heat(vec2 p){
  vec2 u=(p-uRect.xy)/uRect.zw*uCells-.5,i=floor(u),f=u-i,g=1.-f;
  vec2 a=g*g*g/6.,b=2./3.-.5*f*f*(2.-f),c=2./3.-.5*g*g*(2.-g),d=f*f*f/6.;
  vec2 s=a+b,t=c+d,m=(i-.5+b/s)/uCells,n=(i+1.5+d/t)/uCells;
  return ((textureLod(uHeat,m,0.).rg*s.x+textureLod(uHeat,vec2(n.x,m.y),0.).rg*t.x)*s.y+(textureLod(uHeat,vec2(m.x,n.y),0.).rg*s.x+textureLod(uHeat,n,0.).rg*t.x)*t.y);}
vec3 glow(float t){return textureLod(uGlow,vec2(t,.5),0.).rgb;}

// a daylight studio: one big soft light overhead, a tall one each side, a dark card low in front
float card(vec3 d,vec3 c,vec2 s,float e){
  float t=dot(d,c);vec3 u=normalize(cross(vec3(0,1,0),c)),v=cross(c,u);vec2 q=abs(vec2(dot(d,u),dot(d,v))/max(t,.001))-s;
  return t<=0.?0.:(1.-smoothstep(-e,e,q.x))*(1.-smoothstep(-e,e,q.y));}
vec3 studio(vec3 d,float e){
  float c=cos(uSweep),s=sin(uSweep);d=vec3(c*d.x+s*d.z,d.y,c*d.z-s*d.x);
  float az=atan(d.x,d.z),bank=.5+.5*sin(az*8.5+2.1);
  float v=mix(.16,.66,smoothstep(-.75,.95,d.y));
  v+=.52*bank*bank*smoothstep(-.7,.1,d.y);
  v+=1.55*card(d,normalize(vec3(-.42,.62,.75)),vec2(.62,.34),e);
  v+=1.10*card(d,normalize(vec3(1.,.16,.34)),vec2(.17,.95),e);
  v+=.62*card(d,normalize(vec3(-1.,.10,.55)),vec2(.13,.8),e);
  v*=1.-.55*card(d,normalize(vec3(.25,-.28,1.)),vec2(.55,.16),e+.12);
  return v*mix(vec3(.97,.985,1.),vec3(1.,.985,.955),smoothstep(-.2,.9,d.y));}

vec3 steel(vec3 p,vec3 v,float px){
  vec3 n=normal(p,max(.0032,px));
  float face=smoothstep(.93,.995,abs(n.z)),wall=1.-smoothstep(.05,.3,abs(n.z));
  vec2 h=heat(p.xy);
  vec2 uv=face>.0?p.xy*vec2(.62,3.1):vec2(p.z*.62,(p.x+p.y)*3.1);
  float fine=log2(max(px*794.,1.)),g=textureLod(uGrain,uv,fine).r-.5,g2=textureLod(uGrain,uv*vec2(1.7,2.9)+.37,fine+1.5).r-.5,blot=textureLod(uGrain,p.xy*.31,0.).g-.5;
  float lines=(g+g2*.7)*mix(.12,.62,max(face,wall*.7));
  vec3 m=normalize(n+vec3(blot*.012,lines*.20,0.));
  float e=mix(.05,.42,max(face,wall*.8));
  vec3 r=reflect(-v,m),c=studio(r,e);
  if(face>.01){ // brushing smears reflections across the grain
    c=c*.4+.2*(studio(reflect(-v,normalize(n+vec3(0,.16,0))),e)+studio(reflect(-v,normalize(n-vec3(0,.16,0))),e)+studio(reflect(-v,normalize(n+vec3(0,lines*.5,0))),e));}
  float cosv=clamp(dot(n,v),.0,1.),edge=pow(1.-cosv,5.);
  float shut=clamp(flat2(p.xy+n.xy*.075)/.075,0.,1.);shut=mix(1.,.28+.72*shut,1.-face);
  shut*=mix(.72,1.,smoothstep(0.,.16,p.y));
  vec3 film=textureLod(uFilm,vec2(h.y,cosv),0.).rgb;
  vec3 c2=c*mix(vec3(.70,.692,.676)*film,vec3(.62),edge*.45)*shut*(1.+lines*.16);
  vec3 hot=glow(h.x);
  return c2*mix(.085,1.,uDay)+hot*(1.+lines*.10)*(.82+.18*cosv);}

float shade(vec3 p,vec3 l){
  float a,b;if(!hitBox(p,l,.09,a,b))return 1.;
  float t=max(a,.004),r=1.;for(int i=0;i<18;i++){float d=map(p+l*t);r=min(r,.5+.5*d/(.10*t+.004));if(r<.01)break;t+=clamp(abs(d),.018,.14);if(t>b)break;}
  r=clamp(r,0.,1.);return r*r*(3.-2.*r);}

vec3 room(vec3 a,vec3 d,vec2 q){
  vec3 c=uRoom;
  float near=1.-smoothstep(.2,1.,length(q/vec2(uSize.x*.5+.62,uSize.y*.5+.6)));
  c*=1.+.085*near*uDay;
  // light thrown on the wall by hot metal
  float t=-a.z/d.z;vec3 w=a+d*t;
  if(near>0.)for(int i=0;i<12;i++){vec2 k=w.xy-uLamp[i].xy;float s=dot(k,k);c+=near*near*uLampC[i]*.020/(s+.09)*pow(max(0.,1.-s/1.1),2.);}
  if(d.y<-.0005){
    t=-a.y/d.y;w=a+d*t;
    vec2 k=abs(w.xz)-vec2(uSize.x*.5,uSize.z);float far=length(max(k,0.)),in1=1.-smoothstep(.25,1.35-.5*smoothstep(1.2,2.3,uSize.x),far);
    if(in1>0.){
      float s=shade(w+vec3(0,.002,0),normalize(vec3(-.42,.95,.60))),ao=smoothstep(-.02,.20,map(w));
      c*=1.-in1*(.40*(1.-s)+.42*(1.-ao));
      for(int i=0;i<12;i++){vec3 l=uLamp[i].xyz-w;float q2=dot(l,l);c+=in1*in1*uLampC[i]*.10*l.y/sqrt(q2)/(q2+.03)*(.35+.65*ao);}
      // faint reflection in the floor
      vec3 r=vec3(d.x,-d.y,d.z);float n1,f1;
      if(hitBox(w,r,0.,n1,f1)){float u=n1;bool ok=false;for(int i=0;i<26;i++){float m=map(w+r*u);if(m<.002){ok=true;break;}u+=m;if(u>f1)break;}
        if(ok){vec3 z=w+r*u;vec2 h=heat(z.xy);float fade=exp(-z.y*11.)*in1;vec3 z1=vec3(.30)*textureLod(uFilm,vec2(h.y,.8),0.).rgb*mix(.05,1.,uDay)+glow(h.x)*.8;c=mix(c,z1,.20*fade);}}
    }}
  return c;}

vec3 show(vec3 c){c=mix(c,.7+.3*tanh((c-.7)/.3),step(.7,c));return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 look(vec2 f){
  vec2 q=(f-uLens.xy)/uLens.z;
  vec3 d=normalize(uFwd*uLens.w+uRight*q.x+uUp*q.y);
  float a,b,cover=0.;vec3 hit=vec3(0);
  if(hitBox(uCam,d,.012,a,b)){
    float t=a,best=9.;
    for(int i=0;i<64;i++){
      vec3 p=uCam+d*t;float s=map(p),px=t/(uLens.z*uLens.w);
      if(s/px<best){best=s/px;hit=p;}
      if(s<.0004){best=0.;break;}
      t+=s;if(t>b)break;}
    cover=clamp(1.-best,0.,1.);}
  vec3 c=vec3(0);
  if(cover<1.)c=room(uCam,d,q);
  if(cover>0.)c=mix(c,steel(hit,-d,length(hit-uCam)/(uLens.z*uLens.w)),cover);
  return show(c);}
void main(){
  vec3 c=vec3(0);
  for(int i=0;i<uAA;i++){float k=float(i);c+=look(gl_FragCoord.xy+(uAA>3?vec2(-.375+.25*k,-.125+.5*mod(k,2.)-.25*step(2.,k)):uAA>1?vec2(.25,-.25)*(k*2.-1.):vec2(0)));}
  c/=float(uAA);
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  o=vec4(c+n/255.,1);}`;

  function glStage(cv) {
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    let later, prog, at, tex, lost = false, shapeNow;
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    function texture(unit, filter, wrap) {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
    }
    const up = (unit, fmt, w, h, f, type, data) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[unit]); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, f, type, data); };
    async function start() {
      later = gl.getExtension('KHR_parallel_shader_compile'); prog = gl.createProgram(); const v = compile(gl.VERTEX_SHADER, VERT), f = compile(gl.FRAGMENT_SHADER, FRAG);
      gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
      while (later && !gl.isContextLost() && !gl.getProgramParameter(prog, later.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 16));
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(f) || gl.getProgramInfoLog(prog) || 'shader');
      gl.useProgram(prog); at = {};
      for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(prog, i).name.replace('[0]', ''); at[u] = gl.getUniformLocation(prog, u); }
      gl.bindVertexArray(gl.createVertexArray()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const E = gl.CLAMP_TO_EDGE, L = gl.LINEAR;
      tex = [texture(0, L, E), texture(1, L, E), texture(2, L, E), texture(3, L, E), texture(4, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT)];
      up(2, gl.RGB16F, M.TABLE, M.ANGLES, gl.RGB, gl.FLOAT, M.filmTable());
      up(3, gl.RGB16F, M.TABLE, 1, gl.RGB, gl.FLOAT, M.glowTable());
      up(4, gl.RG8, GRAIN, GRAIN, gl.RG, gl.UNSIGNED_BYTE, grain); gl.generateMipmap(gl.TEXTURE_2D);
      ['uSdf', 'uHeat', 'uFilm', 'uGlow', 'uGrain'].forEach((n, i) => gl.uniform1i(at[n], i));
      shapeNow = null; lost = false;
    }
    const pair = { buf: null }, lamp = new Float32Array(48), lampC = new Float32Array(36);
    function lamps(shape, day) { // hot metal gathered into 12 small lights
      const sum = new Float32Array(12 * 4), { heat } = shape; lampC.fill(0);
      const nx = shape.W > shape.H * 1.4 ? 6 : 3, ny = 12 / nx;
      const GLOW = M.glowTable(), step = (M.TABLE - 1) / T_MAX, area = shape.cell * shape.cell * 9;
      if (heat.max > 505) for (let i = 0; i < heat.cells.length; i++) {
        const c = heat.cells[i], t = heat.t[c]; if (t < 505) continue;
        const x = shape.xOf(c), y = shape.yOf(c); if (y > S.fill) continue;
        const k = clamp((y / shape.H) * ny | 0, 0, ny - 1) * nx + clamp((x / shape.W + 0.5) * nx | 0, 0, nx - 1);
        const g = (t * step + 0.5 | 0) * 3, e = GLOW[g] + GLOW[g + 1] + GLOW[g + 2]; sum[k * 4] += x * e; sum[k * 4 + 1] += y * e; sum[k * 4 + 3] += e;
        for (let j = 0; j < 3; j++) lampC[k * 3 + j] += Math.min(GLOW[g + j], 2.2) * area;
      }
      let all = 0; for (const v of lampC) all += v; const ease = (1 - smooth(0.2, 0.5, day)) / (1 + all * 0.22); for (let i = 0; i < 36; i++) lampC[i] *= ease; // an eye adjusts to a bright pour
      for (let k = 0; k < 12; k++) { const e = sum[k * 4 + 3] || 1; lamp[k * 4] = sum[k * 4] / e; lamp[k * 4 + 1] = sum[k * 4 + 1] / e; }
    }
    function draw(shape, cam, w, h, k, room, day, fine) {
      const fresh = shape !== shapeNow;
      if (fresh) {
        shapeNow = shape; up(0, gl.R16F, shape.w, shape.h, gl.RED, gl.FLOAT, shape.sdf); pair.buf = new Float32Array(shape.gw * shape.gh * 2);
        gl.uniform4f(at.uRect, shape.x0, shape.y0, shape.w / shape.res, shape.h / shape.res);
        gl.uniform2f(at.uCells, shape.w / shape.res / shape.cell, shape.h / shape.res / shape.cell);
        gl.uniform3f(at.uSize, shape.W, shape.H, shape.depth); gl.uniform1f(at.uBevel, shape.bevel);
      }
      const b = pair.buf, { t, peak } = shape.heat; for (let i = 0; i < t.length; i++) { b[i * 2] = t[i] / T_MAX; b[i * 2 + 1] = peak[i] / T_MAX; }
      if (fresh) up(1, gl.RG16F, shape.gw, shape.gh, gl.RG, gl.FLOAT, b); // new storage for a new shape, then only updates
      else { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, shape.gw, shape.gh, gl.RG, gl.FLOAT, b); }
      gl.uniform2f(at.uCells, shape.gw * (shape.w / shape.res) / (shape.gw * shape.cell), shape.gh * (shape.h / shape.res) / (shape.gh * shape.cell));
      gl.uniform4f(at.uLens, cam.cx * k, h - cam.cy * k, cam.S * k, cam.D);
      gl.uniform3fv(at.uCam, cam.pos); gl.uniform3fv(at.uRight, cam.right); gl.uniform3fv(at.uUp, cam.up); gl.uniform3fv(at.uFwd, cam.fwd);
      gl.uniform3f(at.uRoom, lin(room[0]), lin(room[1]), lin(room[2]));
      gl.uniform1f(at.uDay, day); gl.uniform1f(at.uFill, S.fill); gl.uniform1f(at.uSweep, S.sweep); gl.uniform1i(at.uAA, fine ? 4 : S.scale === 1 && k < 1.4 ? 2 : 1);
      lamps(shape, day); gl.uniform4fv(at.uLamp, lamp); gl.uniform3fv(at.uLampC, lampC);
      gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function picture(shape, cam, size, room, day) {
      const rb = gl.createRenderbuffer(), fb = gl.createFramebuffer(), px = new Uint8Array(size * size * 4);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, size, size);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
      draw(shape, cam, size, size, 1, room, day, true); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb);
      const out = new ImageData(size, size); for (let y = 0; y < size; y++) out.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
      return out;
    }
    return { gl, start, draw, picture, get lost() { return lost; }, set lost(v) { lost = v; } };
  }

  /* ---------- 4 flat stage: the same steel, drawn on the processor ---------- */
  const flatCanvas = document.createElement('canvas'); flatCanvas.id = 'flat'; flatCanvas.setAttribute('aria-hidden', 'true');
  function lieOfLight(shape, w, h, scale, ox, oy) { // everything about the picture that does not depend on heat
    const at = [], hold = [], L = [-0.45, 0.8], bevel = shape.bevel * 1.25, k = 0.006;
    for (let y = 0; y < h; y++) {
      const wy = (oy - y - 0.5) / scale; if (wy < -0.02 || wy > shape.H + 0.02) continue; const row = ((wy * 520 | 0) & 255) * GRAIN;
      for (let x = 0; x < w; x++) {
        const wx = (x + 0.5 - ox) / scale; if (Math.abs(wx) > shape.W / 2 + 0.02) continue;
        const e = shape.dist(wx, wy), cover = clamp(0.5 - e * scale); if (cover <= 0) continue;
        const streak = grain[(row + ((wx * 140 + 512 | 0) & 255)) * 2] / 255 - 0.5;
        let light = 0.36 + 0.26 * smooth(-0.1, 1, wy / shape.H + wx * -0.25) + streak * 0.10;
        if (e > -bevel) { const nx = shape.dist(wx + k, wy) - shape.dist(wx - k, wy), ny = shape.dist(wx, wy + k) - shape.dist(wx, wy - k); light = Math.max(0.07, 0.36 + 0.52 * (nx * L[0] + ny * L[1]) / (Math.hypot(nx, ny) || 1)); }
        const u = clamp((wx - shape.x0) / shape.cell - 0.5, 0, shape.gw - 1.01), v = clamp((wy - shape.y0) / shape.cell - 0.5, 0, shape.gh - 1.01);
        at.push(y * w + x, (v | 0) * shape.gw + (u | 0)); hold.push(light, cover, u - (u | 0), v - (v | 0), wy);
      }
    }
    return { key: [w, h, scale, ox, oy].join(), at: Int32Array.from(at), hold: Float32Array.from(hold), img: new ImageData(w, h) };
  }
  function paintFlat(shape, w, h, scale, ox, oy, day, keep) {
    // scale: pixels per world unit. ox, oy: where the foot of the mark's centre lands, y down
    let g = keep && shape.flat; if (!g || g.key !== [w, h, scale, ox, oy].join()) { g = lieOfLight(shape, w, h, scale, ox, oy); if (keep) shape.flat = g; }
    const { at, hold, img } = g, d = img.data, { t, peak } = shape.heat, q = shape.gw, FILM = M.filmTable(), GLOW = M.glowTable(), side = Math.round(0.95 * (M.ANGLES - 1)) * M.TABLE, step = (M.TABLE - 1) / T_MAX, lamp = mix(0.06, 1, day);
    for (let i = 0, j = 0; i < at.length; i += 2, j += 5) {
      const p = at[i] * 4, o = at[i + 1]; if (hold[j + 4] > S.fill) { d[p + 3] = 0; continue; }
      const f = hold[j + 2], e = hold[j + 3], a = (1 - f) * (1 - e), b = f * (1 - e), c = (1 - f) * e, z = f * e;
      const film = (side + ((peak[o] * a + peak[o + 1] * b + peak[o + q] * c + peak[o + q + 1] * z) * step + 0.5 | 0)) * 3, glow = ((t[o] * a + t[o + 1] * b + t[o + q] * c + t[o + q + 1] * z) * step + 0.5 | 0) * 3, lit = hold[j] * lamp;
      d[p] = tone(lit * FILM[film] + GLOW[glow]); d[p + 1] = tone(lit * FILM[film + 1] + GLOW[glow + 1]); d[p + 2] = tone(lit * FILM[film + 2] * 0.965 + GLOW[glow + 2]); d[p + 3] = 255 * hold[j + 1];
    }
    return img;
  }

  /* ---------- 5 camera ---------- */
  const VIEWS = { // turn and tilt in radians, zoom against the free space
    cold: { yaw: -0.56, pitch: 0.13, zoom: 0.94 }, tint: { yaw: -0.36, pitch: 0.09, zoom: 1.10 }, glow: { yaw: 0.30, pitch: 0.05, zoom: 1.10 },
    orange: { yaw: 0.56, pitch: 0.17, zoom: 1.24 }, finish: { yaw: -0.10, pitch: 0.05, zoom: 1.0 }, controls: { yaw: -0.78, pitch: 0.15, zoom: 0.80 },
    cast: { yaw: -0.22, pitch: 0.08, zoom: 1.0 } };
  const D = 4.6, cam = { yaw: 0, pitch: 0, S: 0, cx: 0, cy: 0, D, pos: [0, 0, 0], right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1] };
  let vw = 0, vh = 0, sh = 0, tall = false, head = 72;
  function aim(c, shape) {
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    c.fwd = [-sy * cp, -sp, -cy * cp]; c.right = [cy, 0, -sy]; c.up = [-sy * sp, cp, -cy * sp];
    c.pos = [sy * cp * D, shape.H / 2 + sp * D, cy * cp * D];
  }
  function project(c, x, y, z) {
    const v = [x - c.pos[0], y - c.pos[1], z - c.pos[2]], dot = a => v[0] * a[0] + v[1] * a[1] + v[2] * a[2], k = c.S * D / dot(c.fwd);
    return [c.cx + dot(c.right) * k, c.cy - dot(c.up) * k];
  }
  function bounds(c, shape) {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    for (const x of [-shape.W / 2, shape.W / 2]) for (const y of [0, shape.H]) for (const z of [-shape.depth, shape.depth]) { const p = project(c, x, y, z); l = Math.min(l, p[0]); r = Math.max(r, p[0]); t = Math.min(t, p[1]); b = Math.max(b, p[1]); }
    return { l, t, r, b };
  }
  function frameFor(view, shape) { // where the camera wants to be
    const region = tall ? { l: 20, r: vw - 20, t: head + 6, b: sh - 26 } : { l: vw * 0.50, r: vw - Math.max(24, vw * 0.035), t: head + 18, b: vh - (vh < 520 ? 26 : 92) };
    const v = VIEWS[calm ? 'cold' : view], c = { yaw: flat ? 0 : v.yaw, pitch: flat ? 0 : v.pitch, S: 100, cx: 0, cy: 0 };
    if (tall && !flat) c.yaw *= 0.8;
    aim(c, shape); let q = bounds(c, shape);
    const fit = Math.min((region.r - region.l) / (q.r - q.l), (region.b - region.t) / (q.b - q.t)), zoom = tall ? Math.min(v.zoom, 1) : v.zoom;
    c.S = 100 * fit * zoom; q = bounds(c, shape);
    c.cx = (region.l + region.r) / 2 - (q.l + q.r) / 2; c.cy = (region.t + region.b) / 2 - (q.t + q.b) / 2;
    c.cx += Math.max(0, region.l - q.l - c.cx); c.cy += Math.max(0, region.t - q.t - c.cy);
    return c;
  }
  // screen point -> point on the steel, or null. slack: how far outside the edge still counts
  function touchPoint(px, py, slack = 0.03) {
    const { shape } = S, d = [0, 1, 2].map(i => cam.fwd[i] * D + cam.right[i] * (px - cam.cx) / cam.S - cam.up[i] * (py - cam.cy) / cam.S);
    let best = null;
    for (let i = 0; i <= 6; i++) {
      const z = shape.depth * (1 - i / 3), t = (z - cam.pos[2]) / d[2], x = cam.pos[0] + d[0] * t, y = cam.pos[1] + d[1] * t;
      const e = x < shape.x0 || x > shape.x0 + shape.tw || y < shape.y0 || y > shape.y0 + shape.th ? 9 : shape.dist(x, y);
      if (e < 0) return { x, y, z }; if (e < slack && (!best || e < best.e)) best = { x, y, z, e };
    }
    return best;
  }

  /* ---------- 6 room and heat ---------- */
  const S = { day: 1, shape: makeShape(''), fill: 10, sweep: 0, dark: 0, room: DAY, ink: '', view: 'cold', step: 0, hold: null, heldMax: 0, touched: false, pour: null, polish: null, hintAt: 0, look: [0, 0], scale: 1, frames: 0, sims: 0, rev: 0 };
  const own = S.shape;
  let flat = false, glx = null, ready = false;

  const panels = [...document.querySelectorAll('[data-view]')];
  let spots = [];
  const STORY = { cold: 0, tint: 360, glow: 830, orange: 1150 };
  const climb = f => 0.60 * Math.exp(-f / 0.40) + 0.40 * Math.exp(-f / 1.9);          // how heat from below falls off with height
  let furnaceTop = 0;
  const furnace = { rate: 9, most: 1500, at: c => { const s = S.shape; return AMBIENT + (furnaceTop - AMBIENT) * climb(Math.max(0, s.yOf(c)) / s.H) } };

  function measure() {
    vw = root.clientWidth; vh = innerHeight; const r = stage.getBoundingClientRect(); sh = r.height || vh;
    tall = sh < vh * 0.8; head = $('header').offsetHeight;
    spots = panels.map(p => { const b = p.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
    fitCanvas(); place(true); wake(true);
  }
  function fitCanvas() {
    if (flat) return;
    const max = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (vw * sh)));
    S.k = Math.max(0.6, max * S.scale); const w = Math.round(vw * S.k), h = Math.round(sh * S.k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  function story() { // which part is being read, as a position between panels
    const line = scrollY + (tall ? sh + (vh - sh) * 0.42 : vh / 2);
    let i = 0; while (i < spots.length - 1 && line > spots[i + 1]) i++;
    const t = i < spots.length - 1 ? clamp((line - spots[i]) / (spots[i + 1] - spots[i])) : 0;
    S.step = i + t; S.view = panels[Math.round(S.step)].dataset.view;
    const from = STORY[panels[i].dataset.view] || 0, to = STORY[panels[Math.min(i + 1, spots.length - 1)].dataset.view] || 0, e = smooth(0.25, 0.75, t);
    furnaceTop = to ? mix(from, to, e) : e > 0.02 ? 0 : from;
    return { i, t: smooth(0.2, 0.8, t) };
  }
  const near = (a, b, e) => Math.abs(a - b) < e;
  function place(snap, dt = 0) { // returns true while the camera is still moving
    const { i, t } = story(), a = frameFor(panels[i].dataset.view, S.shape), b = t > 0 && !calm ? frameFor(panels[i + 1].dataset.view, S.shape) : a;
    const k = snap || calm ? 1 : 1 - Math.exp(-dt * 7), want = {}; let moving = false;
    for (const n of ['yaw', 'pitch', 'S', 'cx', 'cy']) {
      want[n] = mix(a[n], b[n], t);
      if (n === 'yaw' && !flat && !calm) want[n] += S.look[0] * 0.13; if (n === 'pitch' && !flat && !calm) want[n] = Math.max(0.02, want[n] - S.look[1] * 0.06);
      const e = n === 'yaw' || n === 'pitch' ? 0.0006 : 0.15;
      if (near(cam[n], want[n], e)) cam[n] = want[n]; else { cam[n] = mix(cam[n], want[n], k); moving = moving || !near(cam[n], want[n], e); }
    }
    aim(cam, S.shape); return moving;
  }
  let lastBox = '';
  function placeButton() {
    const q = bounds(cam, S.shape), l = clamp(q.l, 0, vw), t = clamp(q.t, head, sh), w = Math.max(44, Math.min(q.r, vw) - l), h = Math.max(44, Math.min(q.b, sh) - t);
    const box = `translate(${l.toFixed(1)}px,${t.toFixed(1)}px)|${w.toFixed(1)}|${h.toFixed(1)}`;
    if (box !== lastBox) { lastBox = box; mark.style.transform = box.split('|')[0]; mark.style.width = w + 'px'; mark.style.height = h + 'px'; }
    const p = project(cam, key.x, key.y, S.shape.depth); spot.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
  }

  // brightness of the room, and black or white text to suit it
  function light(dt) {
    const { heat } = S.shape, dark = heat.max > 470 || (S.hold && S.hold.time > 0.12) || (S.pour && S.pour.t < 2.1) ? 1 : 0;
    const was = S.dark; S.dark = clamp(S.dark + (dark ? dt / 0.8 : -dt / 1.2));
    const e = smooth(0, 1, S.dark); S.day = 1 - e;
    if (was !== S.dark || !S.ink) {
      S.room = DAY.map((v, i) => Math.round(mix(v, NIGHT[i], e)));
      const l = M.luminance(S.room.map(lin)), ink = l > 0.179 ? '#000' : '#fff', css = `rgb(${S.room})`;
      root.style.backgroundColor = stage.style.backgroundColor = css; // only these two: a page-wide variable would restyle every element, every frame
      if (ink !== S.ink) { S.ink = ink; root.style.setProperty('--room', `rgb(${ink === '#fff' ? NIGHT : DAY})`); root.style.setProperty('--ink', ink); root.style.colorScheme = ink === '#fff' ? 'dark' : 'light'; }
      if (S.dark === 0 || S.dark === 1) $('meta[name=theme-color]').content = css;
      for (const p of plates) p.cv.style.filter = `brightness(${mix(0.9, 1, S.day).toFixed(3)})`;
    }
    return S.dark !== dark;
  }

  let shown = '', wide = 112;
  function read() {
    const { heat } = S.shape, t = Math.round(heat.max / (heat.max > 100 ? 5 : 1)) * (heat.max > 100 ? 5 : 1), pk = Math.round(heat.peakMax / 5) * 5;
    const name = heat.max >= 525 && heat.max < 640 ? 'First red glow' : heat.max > 60 ? M.nameOf(heat.max) : pk > 265 ? `Reached ${pk} °C` : 'Cold steel', text = t + name;
    if (text !== shown) { shown = text; readTemp.textContent = `${t} °C`; readName.textContent = name; }
  }
  function headline(dt) { // hot metal expands, and so does the headline
    if (calm || tall || scrollY > vh) return false;
    const want = 112 + 8 * smooth(350, 950, S.shape.heat.max), w = near(wide, want, 0.05) ? want : mix(wide, want, 1 - Math.exp(-dt * 3));
    if (w !== wide) { wide = w; $('#title').style.setProperty('--wide', w.toFixed(2)); }
    return w !== want;
  }

  /* the small logo and the tab icon wear the same colours */
  const badge = $('#badge'), icon = $('link[rel=icon]'); let badgeAt = 0, badgeFor = null;
  function drawBadge(now, settled) {
    if (!settled && now - badgeAt < 400) return; badgeAt = now;
    const s = S.shape, box = badge.parentElement;
    if (badgeFor !== s) { badgeFor = s; box.style.width = clamp(32 * s.W / s.H, 20, 84) + 'px'; box.classList.add('on'); }
    const put = (cv, w, h, scale) => { cv.width = w; cv.height = h; const f = S.fill; S.fill = 10; cv.getContext('2d').putImageData(paintFlat(s, w, h, scale, w / 2, (h + s.H * scale) / 2, 1), 0, 0); S.fill = f; };
    const bw = Math.round(parseFloat(box.style.width) * 2), bh = 64; put(badge, bw, bh, Math.min((bw - 2) / s.W, (bh - 2) / s.H));
    if (settled) { const c = document.createElement('canvas'); put(c, 64, 64, 62 / Math.max(s.W, s.H)); icon.href = c.toDataURL(); }
  }

  /* ---------- 7 heating by hand ---------- */
  const key = { x: -0.32, y: 0.62 };
  const yours = () => { S.touched = true; S.hintAt = 0; if (S.passed) S.passed.t = -1; hint.style.visibility = 'hidden'; }; // the visitor always wins over anything automatic
  const POWER = t => 3000 + 7500 * smooth(0, 1.8, t);
  function begin(p, how) {
    if (S.pour) return; yours(); S.hold = { ...p, how, time: 0 }; S.shape.heat.record = true; S.heldMax = 0; wake(true);
  }
  function end() { if (S.hold) { S.hold = null; S.report = true; wake(); } }
  function report() {
    const { heat } = S.shape, seen = new Map(); let n = 0;
    for (const c of heat.cells) { const p = heat.peak[c]; if (p < 265) continue; const k = p > 640 ? 'grey scale' : M.nameOf(p).toLowerCase(); seen.set(k, (seen.get(k) || 0) + 1); n++; }
    const top = [...seen].filter(a => a[1] > heat.cells.length * 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4).map(a => a[0]);
    says.textContent = n ? `Cooling. The steel reached about ${Math.round(S.heldMax / 10) * 10} degrees Celsius. Colours left: ${top.join(', ')}.` : 'Cooling. Not hot enough to leave a colour. Hold for longer.';
  }
  let pending = 0, first = null;
  const drop = () => { clearTimeout(pending); pending = 0; first = null; };
  mark.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary) return;
    const touch = e.pointerType === 'touch', p = touchPoint(e.clientX, e.clientY, touch ? 0.12 : 0.03); if (!p) return;
    if (touch) { first = [e.clientX, e.clientY]; pending = setTimeout(() => { pending = 0; first = null; begin(p, 'touch'); }, 170); }
    else { try { mark.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ } begin(p, 'mouse'); }
  });
  addEventListener('pointermove', e => {
    if (first && Math.hypot(e.clientX - first[0], e.clientY - first[1]) > 9) drop();
    if (S.hold && S.hold.how !== 'key') { const p = touchPoint(e.clientX, e.clientY, 0.3); if (p) Object.assign(S.hold, p); }
    if (e.pointerType === 'mouse' && !calm && !flat) { const x = clamp(e.clientX / vw * 2 - 1, -1, 1), y = clamp(e.clientY / vh * 2 - 1, -1, 1); if (Math.hypot(x - S.look[0], y - S.look[1]) > 0.01) { S.look = [x, y]; wake(); } }
    if (e.target === mark && !S.hold) mark.classList.toggle('over', !!touchPoint(e.clientX, e.clientY));
  }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { drop(); if (S.hold && S.hold.how !== 'key') end(); });
  mark.addEventListener('touchmove', e => { if (S.hold) e.preventDefault(); }, { passive: false });
  mark.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { drop(); end(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); end(); } else wake(); });

  let keyDown = false;
  mark.addEventListener('keydown', e => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat && !S.hold) { keyDown = true; begin({ x: key.x, y: key.y }, 'key'); } return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return;
    e.preventDefault(); const s = S.shape;
    for (let k = 1; k <= 14; k++) { // step over gaps
      const x = key.x + d[0] * 0.05 * k, y = key.y + d[1] * 0.05 * k; if (Math.abs(x) > s.W / 2 || y < 0 || y > s.H) break;
      if (s.dist(x, y) < -0.012) { key.x = x; key.y = y; if (S.hold && S.hold.how === 'key') Object.assign(S.hold, { x, y }); break; }
    }
    wake(true);
  });
  mark.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); keyDown = false; end(); } });
  mark.addEventListener('blur', () => { if (keyDown) { keyDown = false; end(); } });
  mark.addEventListener('focus', () => wake(true));
  // assistive tools send a click with no press: give it a short burst
  mark.addEventListener('click', e => { if (e.detail === 0 && !S.hold) { begin({ x: key.x, y: key.y }, 'key'); setTimeout(end, 1300); } });
  function resetKey() {
    const s = S.shape; let best = null; // start on solid metal, near the middle
    for (const c of s.heat.cells) { const x = s.xOf(c), y = s.yOf(c), v = s.dist(x, y) + 0.25 * Math.hypot(x, y - s.H / 2); if (!best || v < best.v) best = { v, x, y }; }
    key.x = best.x; key.y = best.y;
  }

  /* ---------- 8 steel controls ---------- */
  const plates = [];
  class Plate {
    constructor(el) {
      this.el = el; this.kind = el.dataset.steel || 'press'; this.cv = document.createElement('canvas'); this.cv.setAttribute('aria-hidden', 'true');
      el.prepend(this.cv); el.classList.add('drawn'); this.label = el.querySelector('span');
      if (this.kind === 'hold') { this.over = this.label.cloneNode(true); this.over.setAttribute('aria-hidden', 'true'); this.over.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff'; el.append(this.over); }
      this.a = 0; this.p = 0; this.x = 0; this.y = 0; this.on = false; this.want = 0;
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { this.at(e); this.want = 0.62; wake(); } });
      el.addEventListener('pointermove', e => { this.at(e); wake(); });
      el.addEventListener('pointerleave', () => { this.want = this.focused() ? 0.62 : 0; this.down = false; wake(); });
      el.addEventListener('focus', () => { if (this.focused()) { this.x = this.w / 2; this.y = this.h / 2; this.want = 0.62; wake(); } });
      el.addEventListener('blur', () => { this.want = 0; this.down = false; wake(); });
      const press = e => { if (e.button) return; if (e.clientX) this.at(e); this.down = true; this.want = 1; wake(); }, lift = () => { if (this.down) { this.down = false; this.want = el.matches(':hover') || this.focused() ? 0.62 : 0; wake(); } };
      el.addEventListener('pointerdown', press); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, lift);
      el.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { if (this.kind === 'hold') e.preventDefault(); this.down = true; this.want = 1; wake(); } });
      el.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { if (this.kind === 'hold') e.preventDefault(); this.byKey = this.kind === 'hold'; lift(); } });
      if (this.kind === 'hold') {
        this.text = this.label.textContent; el.addEventListener('contextmenu', e => e.preventDefault());
        el.addEventListener('click', e => { if (e.detail === 0 && !this.byKey) { this.p = this.on ? 0 : 1; this.done(!this.on); wake(); } this.byKey = false; });
        el.addEventListener('pointerdown', () => { if (this.on) { this.done(false); } }); el.addEventListener('keydown', e => { if (this.on && !e.repeat && (e.key === ' ' || e.key === 'Enter')) this.done(false); });
      }
      if (this.kind === 'switch') el.addEventListener('click', () => {
        this.on = !this.on; el.setAttribute('aria-checked', this.on); $('#switch-note').textContent = this.on ? 'On. Tempered blue.' : 'Off. Bare steel.'; if (calm) this.p = +this.on; wake();
      });
      new ResizeObserver(() => { this.size(); this.paint(); }).observe(el); this.size();
    }
    focused() { try { return this.el.matches(':focus-visible'); } catch { return false; } }
    at(e) { const r = this.el.getBoundingClientRect(); this.x = e.clientX - r.left; this.y = e.clientY - r.top; }
    done(v) { this.on = v; const t = v ? this.el.dataset.done : this.text; this.label.textContent = t; this.over.textContent = t; if (v) says.textContent = t; if (!v && calm) this.p = 0; }
    size() {
      const k = Math.min(devicePixelRatio || 1, 2), w = this.w = this.el.offsetWidth, h = this.h = this.el.offsetHeight, W = Math.round(w * k), H = Math.round(h * k); if (!W || !H) return;
      this.k = k; this.cv.width = W; this.cv.height = H; this.base = new Float32Array(W * H); const b = 2.2 * k;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const g = grain[(((y * 1.0 / k * 1.6 | 0) & 255) * GRAIN + ((x / k * 0.7 + 31 | 0) & 255)) * 2] / 255 - 0.5; let v = (0.60 - 0.15 * y / H) * (1 + g * 0.2);
        const l = x, r = W - 1 - x, t = y, u = H - 1 - y, m = Math.min(l, r, t, u);
        if (m < b) v = m === t ? 0.92 : m === u ? 0.27 : m === l ? 0.68 : 0.40;
        this.base[y * W + x] = v;
      }
    }
    temp(x, y) {
      if (this.kind === 'press') { const r = Math.max(62, this.w * 0.42), dx = x - this.x, dy = (y - this.y) * 1.3; return AMBIENT + 285 * this.a * Math.exp(-(dx * dx + dy * dy) / (r * r)); }
      const f = this.p * (this.w + 40) - 16; return AMBIENT + 519 * (1 - smooth(f - 15, f + 15, x)) * (this.p > 0 ? 1 : 0);
    }
    paint() {
      if (!this.base) return; const W = this.cv.width, H = this.cv.height, ctx = this.cv.getContext('2d'), img = ctx.createImageData(W, H), d = img.data, oneRow = this.kind !== 'press', row = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let c; if (oneRow) c = row[x] || (row[x] = M.film(this.temp(x / this.k, 0))); else c = this.a > 0.004 ? M.film(this.temp(x / this.k, y / this.k)) : M.film(AMBIENT);
        const v = this.base[y * W + x], p = (y * W + x) * 4; d[p] = tone(v * c[0]); d[p + 1] = tone(v * c[1]); d[p + 2] = tone(v * c[2] * 0.97); d[p + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      if (this.kind === 'hold') { const x = clamp(this.p * (this.w + 40) - 18, 0, this.w); // white text over dark blue, black over bare steel
        this.over.style.clipPath = `inset(0 ${this.p > 0 ? this.w - x : this.w}px 0 0)`; this.label.style.clipPath = `inset(-20px -40px -20px ${this.p > 0 ? x - this.label.offsetLeft : -40}px)`; }
      if (this.kind === 'switch') {
        const k = this.k, kw = 42 * k, m = 5 * k, x = m + this.p * (W - kw - m * 2), kh = H - m * 2, g = ctx.createLinearGradient(0, m, 0, m + kh);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 5 * k; ctx.shadowOffsetY = 2 * k; g.addColorStop(0, '#f6f5f3'); g.addColorStop(0.08, '#d6d5d2'); g.addColorStop(0.92, '#a3a29f'); g.addColorStop(1, '#6d6c6a');
        ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, m, kw, kh, 3 * k); ctx.fill(); ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,.45)'; for (let i = -1; i <= 1; i++) ctx.fillRect(Math.round(x + kw / 2 + i * 6 * k - k / 2), m + kh * 0.3, k, kh * 0.4);
      }
    }
    tick(dt) { // true while still changing
      const a0 = this.a, p0 = this.p, up = this.want > this.a;
      this.a = near(this.a, this.want, 0.004) ? this.want : mix(this.a, this.want, 1 - Math.exp(-dt * (calm ? 60 : up ? 9 : 3.4)));
      if (this.kind === 'hold' && !this.on) { this.p = clamp(this.p + (this.down ? dt / 1.3 : -dt / 0.5)); if (this.p === 1) this.done(true); }
      if (this.kind === 'switch') this.p = clamp(this.p + (this.on ? dt : -dt) / 0.26);
      if (this.a !== a0 || this.p !== p0 || (this.kind === 'press' && this.a > 0 && (this.x !== this.lx || this.y !== this.ly))) { this.lx = this.x; this.ly = this.y; this.paint(); }
      return this.a !== this.want || this.p !== p0 || (this.kind === 'hold' && this.down && !this.on);
    }
  }

  // one temperature for the whole mark
  const slider = $('#temper'), scaleCv = $('#scale'), LOW = +slider.min, HIGH = +slider.max;
  function drawScale() {
    const k = Math.min(devicePixelRatio || 1, 2), w = Math.round(scaleCv.offsetWidth * k), h = Math.round(scaleCv.offsetHeight * k); if (!w || !h) return;
    scaleCv.width = w; scaleCv.height = h; const ctx = scaleCv.getContext('2d'), img = ctx.createImageData(w, h);
    for (let x = 0; x < w; x++) { const c = M.film(LOW + (HIGH - LOW) * clamp((x / k - 14) / (w / k - 28))); for (let y = 0; y < h; y++) { const g = grain[(((y / k * 1.6 | 0) & 255) * GRAIN + ((x / k * 0.7 | 0) & 255)) * 2] / 255 - 0.5, v = (0.6 - 0.14 * y / h) * (1 + g * 0.18) * (y < 2 * k ? 1.4 : y > h - 2 * k ? 0.5 : 1), p = (y * w + x) * 4; for (let n = 0; n < 3; n++) img.data[p + n] = tone(v * c[n]); img.data[p + 3] = 255; } }
    ctx.putImageData(img, 0, 0);
  }
  const sliderText = () => { const v = +slider.value, n = v < 265 ? 'Bare steel' : M.nameOf(v); $('#temper-out').textContent = `${v} °C`; $('#temper-name').textContent = n; slider.setAttribute('aria-valuetext', `${v} degrees Celsius, ${n}`); };
  slider.addEventListener('input', () => { sliderText(); yours(); const v = +slider.value; S.polish = null; S.shape.heat.set(() => [AMBIENT, v < 265 ? AMBIENT : v]); wake(true); });
  sliderText(); new ResizeObserver(drawScale).observe(scaleCv);
  $('#polish').addEventListener('click', () => { yours(); if (calm) S.shape.heat.clean(); else S.polish = { t: 0 }; says.textContent = 'Polished back to bare steel.'; wake(true); });

  /* ---------- 9 casting ---------- */
  const form = $('#cast-form'), letters = $('#letters'), note = $('#cast-note'), restore = $('#restore');
  const split = s => typeof Intl === 'object' && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map(a => a.segment) : [...s];
  function temperPattern(shape) { // the same letters always get the same bands
    let h = 2166136261; for (const c of shape.text) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
    const r = () => (h = Math.imul(h ^ h >>> 15, 2246822519) >>> 0) / 4294967296, a = r() * 6.283, sx = Math.cos(a), sy = Math.sin(a), wob = 0.5 + r(), ph = r() * 6.283;
    return c => { const x = shape.xOf(c) / shape.W * 2, y = shape.yOf(c) / shape.H * 2 - 1, v = 0.5 + 0.40 * (x * sx + y * sy) + 0.10 * Math.sin(3.1 * (x * sy - y * sx) * wob + ph); return mix(262, 570, clamp(v)); };
  }
  function use(shape) { S.shape = shape; resetKey(); badgeFor = null; lastBox = ''; mark.setAttribute('aria-label', `Steel mark: ${shape.text}`); restore.hidden = shape === own; place(true); }
  function pour(shape) {
    end(); drop(); yours(); S.polish = null;
    const pattern = temperPattern(shape), finish = () => shape.heat.set(c => [undefined, pattern(c)]);
    if (calm) { use(shape); S.fill = 10; shape.heat.clean(); finish(); wake(true); return; }
    S.pour = { t: 0, shape, finish, from: S.shape.H, last: 0 }; wake(true);
  }
  function pouring(dt) {
    const p = S.pour; p.t += dt;
    if (p.t < 0.5) { S.fill = p.from * (1 - smooth(0, 0.5, p.t)); return; }
    if (S.shape !== p.shape) { use(p.shape); p.shape.heat.record = false; p.shape.heat.clean(); p.finish(); }
    const f = smooth(0.5, 2.1, p.t) * (p.shape.H + 0.03); S.fill = Math.max(0.0001, f);
    const { heat } = p.shape; heat.set(c => { const y = p.shape.yOf(c); return [y <= f + 0.03 ? (y > p.last ? 1240 : Math.max(heat.t[c], 1000)) : heat.t[c], undefined]; }); p.last = f + 0.03;
    if (p.t >= 2.1) { S.fill = 10; S.pour = null; says.textContent = `Cast ${p.shape.text}. It is cooling now.`; }
  }
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (S.pour) return; const all = split(letters.value.replace(/\s+/g, ' ').trim()), text = all.slice(0, 8).join('').trim();
    if (!text) { note.textContent = 'Type at least one letter first.'; letters.focus(); return; }
    try { await Promise.race([document.fonts.load(FONT, text), new Promise(r => setTimeout(r, 1500))]); } catch { /* cast in the fallback face */ }
    const shape = makeShape(text); if (!shape) { note.textContent = 'Those characters have no shape to cast. Try others.'; return; }
    note.textContent = all.length > 8 ? 'Only the first 8 were cast.' : ''; if (tall) letters.blur(); pour(shape);
  });
  letters.addEventListener('input', () => { note.textContent = ''; });
  restore.addEventListener('click', () => { own.heat.clean(); pour(own); letters.focus({ preventScroll: true }); });

  function picture(size = 1600) { // the finished mark in daylight, on its own
    const c = { ...cam, yaw: flat ? 0 : -0.42, pitch: flat ? 0 : 0.1, S: 100, cx: 0, cy: 0 }; aim(c, S.shape); let q = bounds(c, S.shape);
    c.S = 100 * size * 0.62 / Math.max(q.r - q.l, q.b - q.t); q = bounds(c, S.shape); c.cx = size / 2 - (q.l + q.r) / 2; c.cy = size / 2 - (q.t + q.b) / 2;
    const cv = document.createElement('canvas'), hold = [S.fill, S.sweep]; cv.width = cv.height = size; const ctx = cv.getContext('2d'); S.fill = 10; S.sweep = 0;
    if (flat) { ctx.fillStyle = `rgb(${DAY})`; ctx.fillRect(0, 0, size, size); const t = document.createElement('canvas'); t.width = t.height = size; t.getContext('2d').putImageData(paintFlat(S.shape, size, size, c.S * D / (D - S.shape.depth), size / 2, q.b + c.cy, 1), 0, 0); ctx.drawImage(t, 0, 0); }
    else ctx.putImageData(glx.picture(S.shape, c, size, DAY, 1), 0, 0);
    [S.fill, S.sweep] = hold; return cv;
  }
  $('#save').addEventListener('click', () => {
    if (!ready) return;
    picture().toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'foundry-mark.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); says.textContent = 'Image saved.'; }, 'image/png');
    wake(true);
  });

  /* ---------- 10 loop: runs only while something is changing ---------- */
  let running = false, last = 0, mustDraw = true, slow = 0, quick = 0, bornAt = 0;
  function wake(draw) { if (draw) mustDraw = true; if (!running && !document.hidden) { running = true; last = 0; requestAnimationFrame(frame); } }
  function render(fine) {
    if (!ready) return; S.frames++;
    if (flat) {
      const { W, H, depth } = S.shape, R = Math.min(460 / H, 700 / W), pad = 5, w = Math.ceil(W * R) + pad * 2, h = Math.ceil(H * R) + pad * 2, z = cam.S * D / (D - depth) / R, foot = project(cam, 0, 0, depth);
      const news = [S.rev, S.day, S.fill, S.shape.text, w].join();
      if (news !== S.news) { S.news = news; if (flatCanvas.width !== w || flatCanvas.height !== h) { flatCanvas.width = w; flatCanvas.height = h; } flatCanvas.getContext('2d').putImageData(paintFlat(S.shape, w, h, R, w / 2, h - pad, S.day, true), 0, 0); }
      Object.assign(flatCanvas.style, { left: foot[0] - w / 2 * z + 'px', top: foot[1] - (h - pad) * z + 'px', width: w * z + 'px', height: h * z + 'px', filter: `drop-shadow(0 ${10 * S.day}px 12px rgb(0 0 0 / ${0.35 * S.day}))` });
    } else if (ready && glx && !glx.lost) glx.draw(S.shape, cam, canvas.width, canvas.height, S.k, S.room, S.day, fine); S.fine = !!fine;
  }
  function frame(now) {
    if (document.hidden) { running = false; return; }
    const raw = last ? (now - last) / 1000 : 1 / 60, dt = Math.min(raw, 0.1); last = now; let more = false, draw = mustDraw; mustDraw = false;
    const { heat } = S.shape, peak0 = heat.peakMax;
    if (ready) {
      if (!bornAt) bornAt = now; const age = (now - bornAt) / 1000;
      if (!calm && !flat && age < 1.45) { S.sweep = -1.25 * Math.pow(1 - clamp(age / 1.4), 3); more = draw = true; } else S.sweep = 0;
      if (!S.touched && !calm && S.step < 0.2 && age < 3.6) { more = true; if (age > 2.2 && age < 3.0) { S.hintAt = 1; } else S.hintAt = 0; } else S.hintAt = 0;
    }
    const slid = place(false, dt); if (slid) more = true;
    if (S.pour) { pouring(dt); more = draw = true; }
    if (S.polish) { S.polish.t += dt; const x = mix(-S.shape.W / 2 - 0.1, S.shape.W / 2 + 0.1, smooth(0, 0.9, S.polish.t)); heat.set(c => S.shape.xOf(c) < x ? [AMBIENT, AMBIENT] : [undefined, undefined]); if (S.polish.t > 0.9) { S.polish = null; } more = draw = true; }

    const lit = furnaceTop > 60 && !S.pour; furnace.rate = calm ? 40 : 9;
    if (S.hold) { S.hold.time += dt; more = true; }
    // jumping straight to the finished part still needs a story: heat it once, quickly
    if (S.view === 'finish' && !S.touched && !S.passed && ready && heat.peakMax < 420) S.passed = { t: 0 };
    let kick = false; if (S.passed && S.passed.t >= 0) { S.passed.t += dt; if (S.passed.t < 1.3) { furnaceTop = STORY.orange; furnace.rate = calm ? 40 : 9; kick = more = true; } else S.passed.t = -1; }
    if (S.hold || S.hintAt || lit || kick || heat.active) {
      const c = S.shape, src = S.hold ? { x: (S.hold.x - c.x0) / c.cell - 0.5, y: (S.hold.y - c.y0) / c.cell - 0.5, r: 0.13 / c.cell, power: POWER(S.hold.time) }
        : S.hintAt ? { x: (c.W * 0.5 - c.x0) / c.cell - 0.5, y: (c.H - c.y0) / c.cell - 0.5, r: 0.24 / c.cell, power: 920 } : null;
      const was = heat.max; heat.step(dt, src, lit || kick ? furnace : null); S.sims++;
      if (heat.record === false && heat.max < 255) heat.record = true;
      if (S.hold) S.heldMax = Math.max(S.heldMax, heat.max);
      if (Math.max(was, heat.max) > 495 || S.hold || S.hintAt || heat.peakMax !== peak0 || ((lit || kick) && Math.abs(was - heat.max) > 0.2)) draw = true;
      if (!(lit && !S.hold && Math.abs(was - heat.max) < 0.02)) more = true;
      if (S.report && !S.hold && heat.max < 400) { S.report = false; report(); }
      if (heat.max > 260) drawBadge(now); S.badge = true;
    } else if (S.badge || badgeFor !== S.shape) { S.badge = false; drawBadge(now, true); if (S.report) { S.report = false; report(); } }
    if (light(dt)) more = true; if (S.dark > 0 && S.dark < 1) draw = true;
    if (headline(dt)) more = true;
    for (const p of plates) if (p.tick(dt)) more = true;
    read(); placeButton();
    if (draw) S.rev++; if (draw || slid) render();
    if (mustDraw && !draw) more = true; // asked for during this frame

    // keep it smooth on slower graphics chips
    if ((draw || slid) && more && !flat && ready && raw < 0.2) {
      slow = raw > 0.024 ? slow + 1 : Math.max(0, slow - 1); quick = raw < 0.0125 ? quick + 1 : 0;
      if (slow > 14 && S.scale > 0.45) { S.scale *= 0.82; slow = 0; fitCanvas(); mustDraw = true; }
    }
    if (more || mustDraw) requestAnimationFrame(frame);
    else { running = false; if (!flat && !S.fine) render(true); } // at rest: one extra-smooth frame, then stop
  }

  /* The flat steel is on screen and usable at once. The 3D takes over when it is ready, or never. */
  function goFlat() {
    flat = true; ready = true; stage.append(flatCanvas); stage.classList.add('on'); stage.classList.remove('gl'); place(true); render(); wake(true);
  }
  function goDeep() {
    flat = false; fitCanvas(); if (calm) place(true); render(); stage.classList.add('gl'); bornAt = 0; setTimeout(() => { if (!flat) flatCanvas.remove(); }, 500); wake(true);
  }
  async function start() {
    goFlat(); if (params.get('render') === 'flat') return;
    try {
      const g = glStage(canvas); if (!g) return; const t0 = performance.now();
      await g.start(); glx = g; S.compiled = performance.now() - t0; goDeep();
    } catch (e) { console.warn('Foundry: drawing without WebGL.', e); }
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (glx) { glx.lost = true; goFlat(); } });
  canvas.addEventListener('webglcontextrestored', async () => { if (!glx) return; try { await glx.start(); goDeep(); } catch { /* stay flat */ } });

  document.querySelectorAll('.steel').forEach(el => plates.push(new Plate(el)));
  $('#demo-press').addEventListener('click', () => { says.textContent = 'Pressed.'; });
  addEventListener('scroll', () => { S.look = S.look || [0, 0]; wake(); }, { passive: true });
  addEventListener('resize', measure); new ResizeObserver(measure).observe($('main'));
  resetKey(); measure(); if (document.fonts) document.fonts.ready.then(measure);
  start();
  window.Foundry = { S, cam, wake, project: (x, y, z = S.shape.depth) => project(cam, x, y, z), picture, get flat() { return flat; }, get running() { return running; }, get calm() { return calm; }, gl: () => glx && glx.gl }; // for tests
})();
