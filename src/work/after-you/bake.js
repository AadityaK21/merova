// Every surface is made here, once, when the page opens: bark, soil, moss, snow, rope, and sprays of real needles and leaves.
import { program, rest, rng, mix, clamp, norm } from './gl.js';

export const NOISE = `
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.54+vn(p*2.03+7.)*.29+vn(p*4.1+1.)*.17; }
`;
export const FULL = `out vec2 vUV; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vUV=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

// ---------- surfaces that repeat without a seam ----------
export const MAT = { spruce: 0, oak: 1, birch: 2, wood: 3, litter: 4, dirt: 5, moss: 6, snow: 7, rock: 8, rope: 9 }, LAYERS = 10;
// uOne is always 1: with it the loops stay loops, and the browser builds these programs several times faster
const MAT_FS = NOISE + `uniform int uOne; in vec2 vUV; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
float ph(vec2 i,vec2 r){ return h2(mod(i,r)+17.3); }
float pn(vec2 p,vec2 r){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(ph(i,r),ph(i+vec2(1,0),r),f.x),mix(ph(i+vec2(0,1),r),ph(i+1.,r),f.x),f.y); }
float pf(vec2 u,vec2 r){ float a=0.,w=.5; vec2 p=u*r; for(int i=0;i<6*uOne;i++){ a+=w*pn(p,r); p*=2.; r*=2.; w*=.5; } return a; }
vec3 pv(vec2 u,vec2 r){ vec2 p=u*r,i=floor(p),f=p-i; float a=9.,b=9.,id=0.; for(int k=0;k<9*uOne;k++){ vec2 g=vec2(k%3,k/3)-1.; vec2 c=mod(i+g,r); vec2 o=vec2(h2(c+3.1),h2(c+11.7)); float d=length(g+o-f); if(d<a){ b=a; a=d; id=h2(c+29.); } else if(d<b) b=d; } return vec3(a,b-a,id); }
float hgt(vec2 u){
#if LAYER==0
  vec2 q=u+vec2(pf(u,vec2(5))-.5,pf(u+.3,vec2(5))-.5)*.10; vec3 v=pv(q,vec2(10,7)), v2=pv(q+.37,vec2(23,17)); return .55*smoothstep(.0,.30,v.y)*(.55+.45*v.z)+.22*smoothstep(0.,.35,v2.y)*(.5+.5*v2.z)+.30*pf(u,vec2(24)); 
#endif
#if LAYER==1
  vec2 q=vec2(u.x+(pf(u,vec2(4,3))-.5)*.16,u.y); float a=abs(pf(q,vec2(11,2))*2.-1.), b=abs(pf(q+.4,vec2(19,5))*2.-1.); float c=smoothstep(.0,.42,a)*.62+smoothstep(0.,.5,b)*.22; return c*(.75+.4*pf(u,vec2(7,17)))+.16*pf(u,vec2(40,30)); 
#endif
#if LAYER==2
  float d=smoothstep(.60,.75,pf(u+vec2(0,.2),vec2(3,4))); float l=smoothstep(.62,.72,pf(u,vec2(5,46))); return .62-.42*d*(.4+pf(u,vec2(18)))-.22*l+.10*pf(u,vec2(6,30)); 
#endif
#if LAYER==3
  float y=u.y+(pf(u,vec2(2,3))-.5)*.05; float g=pf(vec2(u.x,y),vec2(2,46)), k=pf(vec2(u.x,y),vec2(1,9)); float c=smoothstep(.05,.0,abs(pf(vec2(u.x,y)+.5,vec2(2,14))-.5))*.5; return .35*g+.45*k-c*.55+.25; 
#endif
#if LAYER==5
  vec3 v=pv(u,vec2(34)); float s=(1.-smoothstep(.18,.42,v.x))*step(.88,v.z); return .55*pf(u,vec2(5))+.22*pf(u+.5,vec2(26))+.16*s; 
#endif
#if LAYER==7
  return .62*pf(u,vec2(5))+.24*pf(u+.2,vec2(20))+.10*h2(floor(u*1024.)); 
#endif
#if LAYER==8
  float r=abs(pf(u,vec2(4))*2.-1.); vec3 v=pv(u+(pf(u,vec2(6))-.5)*.2,vec2(4)); return .5*pf(u+.7,vec2(5))+.25*smoothstep(0.,.10,v.y)+.2*r+.14*pf(u,vec2(40)); 
#endif
#if LAYER==9
  float s=abs(sin(3.14159*(u.x*3.+u.y*3.))), f=pn(vec2((u.x*3.+u.y*3.)*9.,(u.y*2.-u.x)*26.)*1.,vec2(81,78)); return .74*pow(s,.6)+.22*f; 
#endif
#if LAYER==4||LAYER==6
 return .5*pf(u,vec2(6))+.3*pf(u+.3,vec2(22));
#endif
}
void main(){
  vec2 u=vUV; float e=1./1024.; float ht[5]; for(int i=0;i<5*uOne;i++) ht[i]=hgt(u+(i==0?vec2(0.):i==1?vec2(-e,0.):i==2?vec2(e,0.):i==3?vec2(0.,-e):vec2(0.,e))); float h=ht[0]; float K=LAYER==7?.055:LAYER==9?.10:LAYER==3?.05:LAYER==2?.05:LAYER==5?.075:.09;
  vec3 n=normalize(vec3((ht[1]-ht[2])*K/e*.5,(ht[3]-ht[4])*K/e*.5,1.)); vec3 c=vec3(.5); float ro=.85, ao=mix(.35,1.,smoothstep(.1,.6,h)); float f=pf(u+.13,vec2(9)), g=pf(u+.61,vec2(3));
#if LAYER==0
  c=mix(vec3(.050,.028,.018),mix(vec3(.17,.115,.080),vec3(.27,.225,.185),f),smoothstep(.15,.75,h)); c=mix(c,vec3(.29,.31,.22),smoothstep(.60,.74,pf(u+.4,vec2(7)))*.55*smoothstep(.35,.7,h)); 
#endif
#if LAYER==1
  c=mix(vec3(.040,.027,.018),mix(vec3(.17,.125,.088),vec3(.30,.255,.205),f),smoothstep(.12,.80,h)); c=mix(c,vec3(.24,.27,.15),smoothstep(.58,.76,g+f*.12)*.45); 
#endif
#if LAYER==2
  float d=smoothstep(.60,.75,pf(u+vec2(0,.2),vec2(3,4))), l=smoothstep(.62,.72,pf(u,vec2(5,46))); c=mix(vec3(.66,.62,.55),vec3(.80,.77,.71),f); c=mix(c,vec3(.62,.44,.32),smoothstep(.55,.8,pf(u+.8,vec2(3,20)))*.35); c=mix(c,vec3(.075,.060,.052),max(d,l*.85)); ro=.68; ao=mix(.55,1.,smoothstep(.1,.5,h)); 
#endif
#if LAYER==3
  c=mix(vec3(.105,.060,.034),vec3(.36,.235,.135),smoothstep(.2,.85,h)); c=mix(c,vec3(.30,.27,.23),.32*g+.1); ro=.62; 
#endif
#if LAYER==4
  c=mix(vec3(.050,.032,.020),vec3(.13,.082,.047),h); ao=.6; 
#endif
#if LAYER==5
  c=mix(vec3(.090,.058,.036),vec3(.265,.185,.115),smoothstep(.2,.75,h)); c*=.8+.4*g; ao=mix(.6,1.,smoothstep(.2,.6,h)); 
#endif
#if LAYER==6
  c=mix(vec3(.030,.040,.012),vec3(.070,.100,.024),h); ao=.55; 
#endif
#if LAYER==7
  c=vec3(.93,.95,.98)*(.97+.03*f); ro=.55; ao=mix(.8,1.,h); 
#endif
#if LAYER==8
  c=mix(vec3(.10,.098,.092),vec3(.30,.295,.28),smoothstep(.2,.8,h*.7+f*.3)); c=mix(c,vec3(.30,.32,.19),smoothstep(.60,.72,g*.6+f*.4)*.6); 
#endif
#if LAYER==9
  c=mix(vec3(.12,.080,.045),vec3(.50,.385,.245),smoothstep(.15,.9,h)); ro=.92; ao=mix(.4,1.,smoothstep(.1,.7,h)); 
#endif
  oA=vec4(sqrt(c),h); oB=vec4(n.xy*.5+.5,ao,ro);
}`;

// ---------- small solid things laid down one by one: needles, twigs, leaves, fern leaflets, lumps of snow ----------
const PIECE_VS = `layout(location=0) in vec4 iA; layout(location=1) in vec4 iB; layout(location=2) in vec4 iC; layout(location=3) in vec2 iD; uniform vec2 uOff;
out vec2 q; flat out vec4 vC; flat out vec3 vT; flat out vec2 vD,vR; out float vZ;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 d=iB.xy-iA.xy; float L=length(d); vec2 t=L>1e-6?d/L:vec2(0,1), s=vec2(-t.y,t.x); float r=max(iA.w,iB.w); bool ball=iC.w>3.5; float al=mix(ball?-r:0.,ball?r:L,c.x), ac=(c.y*2.-1.)*r; q=vec2(ball?al/r:c.x,c.y*2.-1.); vZ=mix(iA.z,iB.z,c.x); vC=iC; vD=iD; vT=vec3(t,(iB.z-iA.z)/max(L,1e-4)); vR=vec2(iA.w,iB.w)/r; gl_Position=vec4((iA.xy+t*al+s*ac+uOff)*2.-1.,1.-2.*clamp(vZ,0.,1.),1.); }`;
const PIECE_FS = NOISE + `in vec2 q; flat in vec4 vC; flat in vec3 vT; flat in vec2 vD,vR; in float vZ; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void main(){ vec3 T=vec3(vT.xy,0), S=vec3(-vT.y,vT.x,0), n; vec3 c=vC.rgb; float u=q.x, v=q.y, z=vZ; int k=int(vC.w+.5);
  if(k==4){ float r=dot(q,q); if(r>1.) discard; float h=sqrt(1.-r); n=vec3(T.xy*u+S.xy*v,h*1.15+.2); z+=h*.10; }
  else if(k==0){ float r=mix(vR.x,vR.y,u)*min(1.,.25+(1.-u)*9.)*min(1.,.5+u*12.); v/=r; if(abs(v)>1.) discard; n=S*v+vec3(0,0,sqrt(1.-v*v)+.15)-T*clamp(vT.z,-1.5,1.5)*.5; c*=(.82+.36*vn(vec2(u*9.,vD.y*91.)))*(1.+.22*smoothstep(.5,0.,abs(abs(v)-.45))); }
  else { float a=abs(v),w; if(k==1) w=sin(3.14159*pow(u,.62))*(1.-.18*u)*(.93+.07*abs(fract(u*13.)*2.-1.)); else if(k==2) w=pow(max(sin(3.14159*pow(u,1.35)),0.),.75)*(.74+.26*cos((u-.06)*6.283*4.3)); else w=(1.-.86*u)*(.60+.40*abs(sin(u*3.14159*10.))); if(a>w) discard;
    float e=k==3?.0:smoothstep(.16,.02,abs(fract(u*(k==1?6.5:4.3)-a*(k==1?1.0:.75))-.5)*.9); float mid=smoothstep(.09,.01,a); c*=.80+.30*vn(q*vec2(9.,5.)+vD.y*50.); c=mix(c,c*1.55+.012,max(mid*.75,e*.35)); c*=mix(1.,.75,smoothstep(.75,1.,a/w)*.6);
    n=normalize(vec3(0,0,1)+S*sign(v)*(.34*smoothstep(0.,.3,a))+S*e*.12-T*clamp(vT.z,-1.4,1.4)*.8+T*sin(u*5.+vD.y*9.)*.18); }
  n=normalize(n); gl_FragDepth=clamp(1.-z,0.,1.); oA=vec4(sqrt(max(c,0.)),1.); oB=vec4(n.xy*.5+.5,vD.x,vD.y); }`;

class Pieces {
  constructor(seed) { this.d = []; this.r = rng(seed); }
  add(a, b, r0, r1, c, kind, ao = 1, id = this.r()) { this.d.push(a[0], a[1], a[2], r0, b[0], b[1], b[2], r1, c[0], c[1], c[2], kind, ao, id); }
}
const tint = (a, b, t) => a.map((x, i) => mix(x, b[i], t));

// a spray of spruce: one stem, side twigs, side twigs on those, and needles all round each of them
function spray(seed) {
  const P = new Pieces(seed), r = P.r, twig = (a, ang, L, z, lev) => {
    const n = Math.max(3, Math.round(L / .035)), pts = [[...a, z]]; let g = ang; for (let i = 1; i <= n; i++) { g += (r() - .5) * .16 + (lev ? Math.sign(Math.PI / 2 - ang) * .035 : 0); const p = pts[i - 1]; pts.push([p[0] + Math.cos(g) * L / n, p[1] + Math.sin(g) * L / n, z + Math.sin(i / n * 3) * .05 - (lev ? .06 * i / n : 0)]); }
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[i + 1], t = i / n, dir = Math.atan2(q[1] - p[1], q[0] - p[0]); P.add(p, q, .0042 * (1 - t * .6) * (lev ? .62 : 1), .0040 * (1 - t * .6) * (lev ? .62 : 1), tint([.115, .062, .034], [.17, .125, .055], t), 0, .8);
      const k = Math.round(L / n / .0043); for (let j = 0; j < k; j++) for (let s = 0; s < 3; s++) {
        const f = (j + r()) / k, x = mix(p[0], q[0], f), y = mix(p[1], q[1], f), zz = mix(p[2], q[2], f), side = s === 2 ? (r() - .5) * .9 : s ? 1 : -1, an = dir - side * (.66 + r() * .42), l = (.0205 + r() * .009) * (1 - Math.max(0, t - .8) * 1.6), fresh = smoothTip((t + f / n) * (lev ? 1 : .9)), up = s === 2 ? .035 : (r() - .55) * .05;
        P.add([x, y, zz], [x + Math.cos(an) * l, y + Math.sin(an) * l, zz + up], .00135, .00075, tint(tint([.030, .060, .024], [.066, .112, .038], r()), [.150, .215, .060], fresh * (.45 + r() * .5)), 0, clamp(.42 + zz * .6 + up * 5));
      }
    }
    return pts;
  };
  const main = twig([.5, .015], Math.PI / 2 + (r() - .5) * .06, .95, .55, 0);
  for (let i = 2, s = seed & 1 ? 1 : -1; i < main.length - 2; i++, s = -s) { // side twigs leave by turns, with air between them
    if (r() < .07) continue; const t = i / main.length, L = .46 * Math.pow(1 - t, .80) * Math.min(1, .55 + t * 3) * (.62 + r() * .5) + .02, ang = Math.PI / 2 - s * (.92 + r() * .16 - t * .22), sub = twig([main[i][0], main[i][1]], ang, L, .42 + r() * .16, 1);
    if (L > .17) for (let j = 3, S = 1; j < sub.length - 2; j += 2, S = -S) if (r() < .8) twig([sub[j][0], sub[j][1]], ang + S * .78, L * .30 * (1 - j / sub.length) + .032, .34 + r() * .12, 2);
  }
  return P;
}
const smoothTip = t => { const x = clamp((t - .72) / .28); return x * x; };
// snow lying on a bough: many soft lumps, thicker in the middle, with a few needles reaching out from under it
function pad(seed) {
  const P = new Pieces(seed), r = P.r, spine = t => [.5 + Math.sin(t * 4 + seed) * .035, .07 + t * .86], wide = t => .30 * Math.pow(Math.sin(Math.PI * clamp(.06 + t * .9)), .6) * (.8 + .35 * Math.sin(t * 9 + seed * 2));
  for (let i = 0; i < 520; i++) { const t = r(), c = spine(t), s = r() < .5 ? -1 : 1, w = wide(t) * (.7 + r() * .55), l = .035 + r() * .03; P.add([c[0] + s * w * .8, c[1], .05], [c[0] + s * (w * .8 + l), c[1] + l * .7, .05], .0016, .0011, tint([.022, .046, .016], [.05, .08, .03], r()), 0, .45); }
  for (let i = 0; i < 620; i++) { const t = r(), c = spine(t), u = (r() * 2 - 1), W = wide(t) * (.72 + .28 * Math.sin(t * 23 + seed * 3) * Math.sin(t * 57 + seed)), x = u * W * (1 - .1 * r()), e = 1 - Math.abs(u), R = (.007 + .046 * e) * (.5 + r() * .8); P.add([c[0] + x, c[1], .20 + .48 * Math.sqrt(e) + r() * .05], [c[0] + x, c[1], .20], R, R, [.90, .925, .955], 4, .72 + .28 * e); }
  return P;
}
function leaves(seed, kind) {
  const P = new Pieces(seed), r = P.r, oak = kind === 2; const stem = [[.5, .0, .4]]; let g = Math.PI / 2; for (let i = 1; i <= 9; i++) { g += (r() - .5) * .30; const p = stem[i - 1]; stem.push([p[0] + Math.cos(g) * .092, p[1] + Math.sin(g) * .092, .4]); }
  for (let i = 0; i < 9; i++) P.add(stem[i], stem[i + 1], .0055 * (1 - i * .08), .005 * (1 - i * .08), oak ? [.13, .09, .055] : [.10, .055, .04], 0, .7, 1);
  const n = oak ? 26 : 40; for (let i = 0; i < n; i++) {
    const t = .10 + .9 * Math.pow(i / n, .8), k = Math.min(8, t * 9 | 0), p = stem[k], s = i & 1 ? 1 : -1, off = r() * (oak ? .15 : .24), a = Math.PI / 2 - s * (.35 + r() * 1.15), x = p[0] + s * off * .9, y = p[1] + off * .25, L = (oak ? .205 : .135) * (.7 + r() * .5), z = .12 + r() * .78, b = a - s * r() * .4;
    P.add([p[0], p[1], .3], [x, y, z], .0024, .0016, [.13, .12, .05], 0, .7, 1); const base = oak ? tint([.045, .085, .016], [.090, .150, .028], r()) : tint([.075, .125, .018], [.140, .205, .034], r());
    P.add([x, y, z], [x + Math.cos(b) * L, y + Math.sin(b) * L, z + (r() - .5) * .22], L * (oak ? .33 : .37), L * (oak ? .33 : .37), base, kind, clamp(.55 + z * .5), .02 + r() * .94);
  }
  return P;
}
function frond(seed) {
  const P = new Pieces(seed), r = P.r, at = t => [.5 + Math.sin(t * 2.2 + seed) * .025, .01 + t * .97]; for (let i = 0; i < 22; i++) { const a = at(i / 22), b = at((i + 1) / 22); P.add([...a, .5], [...b, .5], .0060 * (1 - i / 26), .0056 * (1 - i / 26), [.13, .13, .045], 0, .7, 1); }
  for (let i = 0; i < 27; i++) for (const s of [-1, 1]) { const t = .13 + .85 * (i + (s > 0 ? .4 : 0)) / 27, a = at(t), L = .43 * Math.pow(1 - t, .80) * Math.min(1, .42 + (t - .13) * 3.4) * (.90 + r() * .16) + .010, g = Math.PI / 2 - s * (1.34 - t * .42 + (r() - .5) * .10), w = .0215 * (1 - t * .72) * (.55 + L * 1.6); P.add([...a, .45 + r() * .1], [a[0] + Math.cos(g) * L, a[1] + Math.sin(g) * L, .42 + r() * .12], w, w, tint([.058, .092, .026], [.110, .158, .044], r() * .7 + t * .3), 3, .8 + .2 * t, .02 + r() * .94); }
  return P;
}
function single(kind) { const P = new Pieces(5 + kind); P.add([.5, .03, .4], [.5, .2, .4], .009, .007, [.14, .11, .05], 0, .9, 1); P.add([.5, .15, .5], [.5, .97, .5], kind === 2 ? .33 : .36, .36, [.105, .165, .030], kind, 1, .5); return P; }

function litter() {
  const P = new Pieces(3), r = P.r, any = () => [r(), r()];
  for (let i = 0; i < 9000; i++) { const p = any(), a = r() * 6.283, l = .016 + r() * .012, z = r() * .55, t = r(); P.add([...p, z], [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l, z + (r() - .5) * .06], .00100, .0008, tint(tint([.115, .060, .028], [.255, .150, .070], t), [.33, .23, .13], r() * r() * .7), 0, .45 + z * .8); }
  for (let i = 0; i < 70; i++) { const p = any(), a = r() * 6.283, l = .045 + r() * .045, k = r() < .6 ? 1 : 2, z = .45 + r() * .3; P.add([...p, z], [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l, z + (r() - .5) * .10], l * .36, l * .36, tint([.13, .070, .030], [.33, .205, .080], r()), k, .85); }
  for (let i = 0; i < 46; i++) { let p = any(), a = r() * 6.283; const n = 3 + r() * 6 | 0, w = .0016 + r() * .003; for (let k = 0; k < n; k++) { a += (r() - .5) * .5; const q = [p[0] + Math.cos(a) * .035, p[1] + Math.sin(a) * .035]; P.add([...p, .66], [...q, .66], w, w * .9, tint([.09, .06, .04], [.21, .165, .125], r()), 0, .95); p = q; } }
  for (let i = 0; i < 3200; i++) { const p = any(), a = r() * 6.283, l = .016 + r() * .012, z = .55 + r() * .38; P.add([...p, z], [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l, z + (r() - .5) * .05], .00095, .0008, tint([.19, .105, .048], [.37, .245, .130], r()), 0, .75 + z * .25); }
  return P;
}
function moss() {
  const P = new Pieces(4), r = P.r; for (let i = 0; i < 1500; i++) { const x = r(), y = r(), k = 9 + r() * 7 | 0, h = r(), dry = r() < .12, base = tint([.050, .080, .014], [.125, .165, .034], h * .8 + r() * .2); for (let j = 0; j < k; j++) { const a = j / k * 6.283 + r() * .6, l = .009 + r() * .012; P.add([x, y, .3 + h * .4 + .08], [x + Math.cos(a) * l, y + Math.sin(a) * l, .24 + h * .4], .0014, .0009, dry ? [.17, .13, .05] : tint(base, [.19, .23, .06], r() * .35), 0, .45 + h * .55); } }
  for (let i = 0; i < 700; i++) { const x = r(), y = r(), a = r() * 6.283, l = .018; P.add([x, y, .8], [x + Math.cos(a) * l, y + Math.sin(a) * l, .8], .0009, .0007, tint([.17, .095, .045], [.32, .21, .11], r()), 0, .95); }
  return P;
}
function trodden() {
  const P = new Pieces(6), r = P.r; for (let i = 0; i < 240; i++) { const R = .002 + r() * r() * .010, x = r(), y = r(); P.add([x, y, .5], [x, y, .5], R, R, tint([.10, .085, .066], [.20, .172, .140], r()), 4, .95); }
  for (let i = 0; i < 1300; i++) { const x = r(), y = r(), a = r() * 6.283, l = .012 + r() * .008; P.add([x, y, .7], [x + Math.cos(a) * l, y + Math.sin(a) * l, .7], .0008, .0006, tint([.13, .070, .034], [.30, .19, .10], r()), 0, .95); }
  for (let i = 0; i < 9; i++) { const x = r(), y = r(), a = r() * 6.283, l = .035 + r() * .02; P.add([x, y, .8], [x + Math.cos(a) * l, y + Math.sin(a) * l, .82], l * .37, l * .37, tint([.15, .085, .035], [.34, .22, .085], r()), 1, 1); }
  return P;
}

export const TILES = 4;
export const tools = gl => ({ mats: Array.from({ length: LAYERS }, (_, i) => program(gl, FULL, `#define LAYER ${i}\n` + MAT_FS, 'surface ' + i)), piece: program(gl, PIECE_VS, PIECE_FS, 'pieces') });
export async function bake(gl, size, leafSize, { mats, piece }) {
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), none = gl.createVertexArray(), lv = n => Math.floor(Math.log2(n)) + 1;
  const arr = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv(size), gl.RGBA8, size, size, LAYERS); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 6); return t; };
  const flat = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, lv(leafSize), gl.RGBA8, leafSize, leafSize); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
  const mA = arr(), mB = arr(), lA = flat(), lB = flat(), both = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1];
  const rig = n => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const S = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = [gl.RGBA8, gl.RGBA8, gl.DEPTH_COMPONENT24].map((fmt, i) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, fmt, n, n); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i < 2 ? both[i] : gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, b); return b; }); gl.drawBuffers(both); return { f, rb, n }; };
  const settle = (R, attach) => { const o = gl.createFramebuffer(); for (let i = 0; i < 2; i++) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.f); gl.readBuffer(both[i]); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o); attach(i); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.blitFramebuffer(0, 0, R.n, R.n, 0, 0, R.n, R.n, gl.COLOR_BUFFER_BIT, gl.NEAREST); } gl.deleteFramebuffer(o); };
  const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); [[0, 4, 0], [1, 4, 16], [2, 4, 32], [3, 2, 48]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 56, o); gl.vertexAttribDivisor(l, 1); });
  const lay = (P, wrap) => { gl.useProgram(piece); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P.d), gl.STREAM_DRAW); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); for (const x of wrap ? [-1, 0, 1] : [0]) for (const y of wrap ? [-1, 0, 1] : [0]) { gl.uniform2f(piece.u.uOff, x, y); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, P.d.length / 14); } };
  gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0);
  const R = rig(size), over = { [MAT.litter]: litter, [MAT.dirt]: trodden, [MAT.moss]: moss };
  for (let l = 0; l < LAYERS; l++) { gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.viewport(0, 0, size, size); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.useProgram(mats[l]); gl.uniform1i(mats[l].u.uOne, 1); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); if (over[l]) lay(over[l](), true); settle(R, i => gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, i ? mB : mA, 0, l)); await rest(); }
  const F = rig(leafSize), T = leafSize / TILES; gl.bindFramebuffer(gl.FRAMEBUFFER, F.f); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  [1, 2, 3, 4].map(spray).concat([11, 12, 13, 14].map(pad), [leaves(21, 1), leaves(22, 1), leaves(23, 2), leaves(24, 2), frond(31), frond(32), single(1), single(2)]).forEach((P, i) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(i % 4 * T, (i / 4 | 0) * T, T, T); gl.viewport(i % 4 * T, (i / 4 | 0) * T, T, T); lay(P, false); }); gl.disable(gl.SCISSOR_TEST);
  settle(F, i => gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, i ? lB : lA, 0));
  for (const X of [R, F]) { gl.deleteFramebuffer(X.f); X.rb.forEach(b => gl.deleteRenderbuffer(b)); } gl.deleteBuffer(vb); gl.deleteVertexArray(vao);
  for (const t of [mA, mB]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } for (const t of [lA, lB]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
  gl.disable(gl.DEPTH_TEST); return { matA: mA, matB: mB, leafA: lA, leafB: lB };
}
