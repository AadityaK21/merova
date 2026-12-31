import { NOISE } from './bake.js';
export const HAND = [-14, -29, 28, 64]; // the strip of forest that remembers being touched: x, z, wide, long
export const MID = [0, 3], SPAN = 84; // the square of forest that has its own light map
// ---------- shared by everything: when winter reaches a place, how the wind moves, how deep the snow lies ----------
export const BASE = NOISE + `
uniform mat4 uVP,uV,uP; uniform vec3 uEye,uSun; uniform vec2 uOrigin,uSwing,uRes; uniform float uFront,uThaw,uTime,uMood,uGust,uHigh,uOpen; uniform vec3 uGreen,uAutumn,uSunT;
uniform sampler2D uWay,uTouch; uniform sampler3D uSky;
const vec2 WD=vec2(.83,.56);
// where a hand has been. r: how near the middle of the stroke, g: leaning grass, b: how deep it still is
vec3 touchAt(vec2 p){ return textureLod(uTouch,(p-vec2(${HAND[0]}.,${HAND[1]}.))/vec2(${HAND[2]}.,${HAND[3]}.),0.).rgb; }
float parted(vec2 p){ vec3 t=touchAt(p); return clamp(max(t.g,t.b*smoothstep(.15,.6,t.r)),0.,1.); }
vec2 aside(vec2 p,float c){ vec2 g=vec2(parted(p+vec2(.10,0.))-parted(p-vec2(.10,0.)),parted(p+vec2(0.,.10))-parted(p-vec2(0.,.10))); return -g/(length(g)+.12); }
vec2 ground(vec2 p){ return (p-vec2(${MID[0]}.,${MID[1]}.))/${SPAN}.+.5; }
// 0 = summer, 1 = deep winter. Between them, in order: the green goes, the leaves turn and let go, frost, then snow.
// It spreads from the place where one trail stops, from the tops of the trees down.
#ifdef LOW
#define vs(p) (.5+.25*(sin((p).x*3.1+(p).y*1.7)+sin((p).y*3.7-(p).x*1.3)))
#else
#define vs(p) vn(p)
#endif
float season(vec3 p,float r){
  if(uFront<-2.) return 0.;
  float d=distance(p.xz,uOrigin)-p.y*.50+(r-.5)*3.2+(vs(p.xz*.17+3.)-.5)*7.;
  float w=clamp((uFront-d)/11.,0.,1.);
  float t=clamp((uThaw-distance(p.xz,uSwing)-max(p.y-1.,0.)*.30+(r-.5)*1.3+(uThaw>-2.?(vs(p.xz*.9)-.5)*1.4:0.))/2.2,0.,1.);
  return w*(1.-t);
}
float turnOf(float w){ return smoothstep(.0,.40,w); } float frostOf(float w){ return smoothstep(.26,.50,w); } float snowOf(float w){ return smoothstep(.40,1.,w); }
float gustAt(vec2 p){ float a=vs(p*.07-WD*uTime*.50), b=vs(p*.21-WD*uTime*.85+9.); return (.16+.84*smoothstep(.36,.80,a*.62+b*.38))*uGust; }
vec3 sway(vec2 root,float y,float flex,float ph){
  float g=gustAt(root), k=y*y*.0026, a=sin(uTime*.83+root.x*.7+root.y*.5), b=sin(uTime*1.31+root.x*1.3+1.);
  vec2 o=(WD*(g*1.25+a*.30*(.25+g))+vec2(-WD.y,WD.x)*b*.22*(.25+g))*k; float f=flex*(.16+g), e=ph*6.283;
  return vec3(o.x,-length(o)*.08,o.y)+vec3(WD.x,0.,WD.y)*f*(.046*sin(uTime*1.7+e)+.075*g)+vec3(0.,1.,0.)*f*(.066*sin(uTime*1.25+e*2.)+.020*g*sin(uTime*5.1+e*5.));
}
float wayAt(vec2 p){ return textureLod(uWay,ground(p),0.).r*6.; }
float drift(vec2 p){ return vn(p*.42+3.)*.62+vn(p*1.35+1.)*.28+vn(p*4.1)*.10; }
float liftAt(vec2 p,float w){ float s=snowOf(w); return s<=0.?0.:s*(.085+.20*drift(p))*mix(.62,1.,smoothstep(.4,1.7,wayAt(p))); }
vec3 sunC(float w){ return mix(vec3(8.2,6.5,4.3),vec3(3.3,2.62,2.02),smoothstep(.06,.60,w))*uSunT; }
vec3 skyC(float w){ return mix(vec3(.70,.86,.95),vec3(.47,.57,.76),smoothstep(.06,.70,w)); }
// light from the open sky, as much of it as the trees let through from each side; and light thrown back up by the ground
vec4 skyAt(vec3 p){ return textureLod(uSky,vec3(ground(p.xz),(p.y+1.)/18.),0.); }
vec3 amb(vec4 s,vec3 n,float w){ vec3 d=s.rgb*2.-s.a; float v=max(0.,(s.a+dot(d,n))/1.5); float up=.5-.5*n.y; return skyC(w)*v+mix(vec3(.20,.20,.075),vec3(.34,.40,.52),smoothstep(.2,.8,w))*up*(.18+.82*s.a)+mix(vec3(.028,.040,.022),vec3(.024,.032,.050),smoothstep(.1,.7,w)); }
`;
export const LIGHT = `uniform vec4 uPool; float pool(vec2 p,float s){ if(uPool.w<.01) return s; float d=distance(p,uPool.xy)/uPool.z+(vn(p*1.3+3.)-.5)*.55+(vn(p*4.1)-.5)*.22; return max(s,uPool.w*smoothstep(1.,.45,d)*(.72+.28*smoothstep(.25,.6,vn(p*2.3+9.)))); } // the light that goes along with two people

uniform sampler2DShadow uShS,uShW; uniform mat4 uSM; uniform sampler2DArray uFogT; uniform float uFar,uShK;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float sunAt(vec3 p,float w,float blur){
  vec3 s=(uSM*vec4(p,1.)).xyz; s.xy+=vec2(sin(uTime*.9+p.x*1.7+p.z),cos(uTime*.7+p.z*1.9))*.00022*(.3+uGust); s.z-=.0009; float a=ign(gl_FragCoord.xy)*6.283, c=cos(a)*blur*uShK, n=sin(a)*blur*uShK, v=0.; vec2 e=smoothstep(.49,.46,abs(s.xy-.5)); if(e.x*e.y<=0.) return .4;
  vec2 k[4]; k[0]=vec2(c,n); k[1]=vec2(-n,c); k[2]=-k[0]; k[3]=-k[1]; float lo=0.,hi=0.; bool A=w<.98,B=w>.02;
  
#ifdef LOW
const int TAPS=2;
#else
const int TAPS=4;
#endif
  for(int i=0;i<TAPS;i++){ vec3 q=vec3(s.xy+k[i]*(i<2?1.:.5),s.z); if(A) lo+=textureLod(uShS,q,0.); if(B) hi+=textureLod(uShW,q,0.); } if(!A) lo=hi; if(!B) hi=lo; v=mix(lo,hi,w)/float(TAPS); return mix(.4,v,e.x*e.y); }
// the same, without grain: for the smooth snow that lies on stones
float sunSoft(vec3 p,float w){ vec3 s=(uSM*vec4(p,1.)).xyz; s.z-=.0009; float lo=0.,hi=0.; for(int i=0;i<16;i++){ float r=sqrt((float(i)+.5)/16.)*uShK*2.1, t=float(i)*2.4; vec3 q=vec3(s.xy+vec2(cos(t),sin(t))*r,s.z); if(w<.98) lo+=textureLod(uShS,q,0.); if(w>.02) hi+=textureLod(uShW,q,0.); } if(w>=.98) lo=hi; if(w<=.02) hi=lo; return mix(lo,hi,w)/16.; }
// the air between the eye and the thing: how much of it is lost, and what light the mist adds
vec3 air(vec3 c,vec3 p){ float x=pow(distance(p,uEye)/uFar,1./1.7)*8.; vec2 u=gl_FragCoord.xy/uRes; x=min(x,8.); vec4 a,b; float f; if(x<1.){ a=vec4(0.,0.,0.,1.); b=textureLod(uFogT,vec3(u,0.),0.); f=x; } else { float i=min(floor(x),7.); a=textureLod(uFogT,vec3(u,i-1.),0.); b=textureLod(uFogT,vec3(u,i),0.); f=x-i; } a=mix(a,b,clamp(f,0.,1.)); return c*a.a+a.rgb; }
float spec(vec3 N,vec3 V,float r){ vec3 H=normalize(V+uSun); float a=r*r,a2=a*a,h=max(dot(N,H),0.),d=h*h*(a2-1.)+1.,f=.04+.96*pow(1.-max(dot(V,H),0.),5.); return a2/(3.14159*d*d)*f*.25/max(.25,max(dot(N,V),0.)); }
vec3 snowLit(vec3 N,vec3 V,vec3 P,float sun,vec4 sky,float w,float hollow){
  float nl=dot(N,uSun); vec3 A=vec3(.86,.89,.93), S=sunC(w); vec3 c=A*S*sun*(max(nl,0.)*.86+.14*smoothstep(-.6,.7,nl))/3.14159*1.35+A*amb(sky,N,w)*mix(.62,1.,hollow);
  c+=vec3(.05,.10,.17)*S*sun*smoothstep(-.7,.1,nl)*smoothstep(.75,.05,nl)*.20+vec3(.015,.035,.070)*(1.-hollow)*sky.a; // light that has been inside the snow comes out blue
#ifdef LOW
  return c;
#endif
  float d=distance(P,uEye); vec2 g=(abs(N.y)>.5?P.xz:P.xy)*mix(190.,70.,smoothstep(2.,9.,d)); vec2 i=floor(g); float h=h2(i), k=h2(i+7.7); vec2 q=fract(g)-.5; vec3 m=normalize(vec3(h-.5,.75,k-.5)); float gl=pow(max(dot(normalize(N*.6+m),normalize(V+uSun)),0.),60.)*step(.93,h)*smoothstep(.36,.0,length(q))*smoothstep(16.,3.,d);
  float g2=step(.996,h)*pow(.5+.5*sin(k*90.+dot(V,vec3(37.,51.,43.))*2.),9.)*smoothstep(.4,.05,length(q))*smoothstep(12.,2.,d); return c+S*sun*(gl*1.5)+(S*(.35+sun)*.55+skyC(w)*.5)*g2+S*sun*spec(N,V,.55)*.7;
}
`;
export const SURF = `uniform sampler2DArray uMatA,uMatB; struct Tx{ vec3 c; float h; vec3 n; float ao,ro; };
uniform float uCrisp; // a gathered picture can hold finer texture than any one of the frames it is made of: how many steps finer
Tx tg(int l,vec2 u,vec2 x,vec2 y){ float k=exp2(uCrisp); x*=k; y*=k; vec4 a=textureGrad(uMatA,vec3(u,l),x,y), b=textureGrad(uMatB,vec3(u,l),x,y); vec2 n=b.xy*2.-1.; return Tx(a.rgb*a.rgb,a.a,vec3(n,sqrt(max(0.,1.-dot(n,n)))),b.z,b.w); }
Tx tx(int l,vec2 u){ return tg(l,u,dFdx(u),dFdy(u)); }`;

// ---------- sprays of needles and leaves ----------
export const CARD_VS = BASE + `
layout(location=5) in vec4 iT; layout(location=6) in vec4 iR; uniform sampler2D uCards; uniform int uBase; uniform float uCount,uInst,uDens,uFix,uTall,uLeast; uniform vec3 uOak;
out vec2 vUV; out vec3 vW,vS,vB,vN; out vec4 vSky; flat out vec4 vF; flat out float vK; out float vD;
void main(){
  int c=gl_VertexID/9, k=gl_VertexID%9, t=(uBase+c)*4; vec2 g=vec2(float(k%3),float(k/3))*.5; ivec2 tc=ivec2(t&1023,t>>10); vec4 a=texelFetch(uCards,tc,0),b=texelFetch(uCards,tc+ivec2(1,0),0),n=texelFetch(uCards,tc+ivec2(2,0),0),e=texelFetch(uCards,tc+ivec2(3,0),0);
  int kind=int(n.w+.5); bool needle=kind<4, pad=kind>3&&kind<8, leaf=kind>7&&kind<12, fern=kind==12||kind==13, fallen=kind>13; float s=1.,big=1.; bool far=false; mat3 R=mat3(1.); vec3 O=vec3(0.); vec2 lean=vec2(0.),root=a.xz;
  if(uInst>.5){ float q=iR.x; s=iT.w; R=mat3(cos(q),0.,-sin(q),0.,1.,0.,sin(q),0.,cos(q)); O=iT.xyz; lean=iR.yz; root=iT.xz;
    float d=distance(uEye,vec3(O.x,clamp(uEye.y,O.y,O.y+uTall*s),O.z)); float f=uFix>0.?uFix:clamp(uDens*pow(9./max(d,9.),1.15),uLeast,1.), rank=float(c)/uCount; big=smoothstep(0.,.03,f*1.03-rank)*min(pow(f,-.46),4.2); far=d>30.; }
  vec3 D=b.xyz,N=normalize(n.xyz-b.xyz*dot(n.xyz,b.xyz)),S=cross(D,N); vec3 at=O+R*(a.xyz*s); at.xz+=lean*a.y*s*(.3+a.y*s*.05); float w=season(at,e.x); float bare=uInst>.5?floor(iR.w)*.01:uInst>-.5?uOak.z:0.; if(!leaf) w=mix(w,min(w,.43),bare); float sn=snowOf(w), fall=turnOf(w); float L=a.w*s,W=b.w*s,droop=e.w,arch=.10;
  if(pad){ big*=smoothstep(.30,1.,sn*1.25-e.x*.25); arch=.34*sn; } if(leaf&&uInst<-.5) big*=1.-.55*sn; if(fern){ droop+=.45*fall; big*=1.-.45*sn; arch=.16; } if(fallen){ big*=smoothstep(.10+e.x*.45,.16+e.x*.45,w+(uInst<-.5&&e.x<.10?1.:0.))*(1.-smoothstep(.75,.95,sn)); arch=-.10; }
  if(needle) droop+=.16*sn*e.z; L*=big; W*=big; float u=g.x-.5,v=g.y;
  vec3 q=D*L*v+S*W*u-N*4.*arch*W*u*u; q.y-=droop*L*v*v; if(leaf) q+=N*sin(uTime*(3.1+e.x*3.)+e.x*40.)*.035*W*v*(.4+gustAt(root)*1.6);
  vec3 p=at+R*q; if(!fallen&&!far) p+=sway(root,uInst>.5?p.y-O.y:0.,e.z*(.35+.65*v)*(1.-.55*sn)*(fern?1.6:1.),e.x+floor(a.y*3.)*.37);
  if(uInst>-.5&&uInst<.5) p.xz+=uOak.xy*smoothstep(4.4,9.,p.y);
  if(uInst<-.5){ float c=parted(a.xz); if(c>.004){ vec2 k=aside(a.xz,c); if(fallen){ p+=vec3(k.x,.5,k.y)*c*.10*(.4+e.x); } else { float up=p.y-a.y; p.xz+=k*c*(.16*v+.7*max(up,0.)); p.y-=c*max(up,0.)*.55; } } }
  if(fallen) p.y+=liftAt(at.xz,w)*.9;
  vUV=(vec2(float(kind&3),float(kind>>2))+vec2(g.x,g.y)*.985+.0075)*.25; vW=p; vS=R*S; vB=normalize(R*(D-vec3(0.,2.*droop*v,0.))); vN=normalize(R*(N+S*8.*arch*u)); vF=vec4(float(kind),w,e.x,e.y); vK=big; vD=uInst>.5?clamp(length((p-O).xz)/(1.8*s),0.,1.):.6;
#ifndef DEPTH
  vSky=skyAt(p);
#endif
  gl_Position=big<=.001?vec4(2.,2.,2.,1.):uVP*vec4(p,1.);
}`;
const CARD_A = `uniform sampler2D uLeafA,uLeafB; uniform float uCrisp; in vec2 vUV; in vec3 vW,vS,vB,vN; in vec4 vSky; flat in vec4 vF; flat in float vK; in float vD;
vec4 A,B; float cut(){ A=texture(uLeafA,vUV,uCrisp); vec2 t=vUV*vec2(textureSize(uLeafA,0)); float m=max(0.,.5*log2(max(dot(dFdx(t),dFdx(t)),dot(dFdy(t),dFdy(t))))+uCrisp); float a=A.a*(1.+m*.26); B=texture(uLeafB,vUV,uCrisp)/max(A.a,.002); if(vF.x>7.5&&vF.x<11.5){ float gone=smoothstep(.10,.62,vF.y)*1.05; if(B.a<gone-(vF.z-.5)*.25) a=0.; } return a; }`;
export const CARD_DEPTH_FS = CARD_A + `void main(){ if(cut()<.42) discard; }`;
export const CARD_FS = BASE + LIGHT + CARD_A + `uniform float uEra; out vec4 o;
void main(){
  float a=cut(); a=(a-.5)/max(fwidth(a),.0001)+.5; vec3 V=normalize(uEye-vW), G=normalize(vN); float face=dot(G,V); a*=smoothstep(.015,.13,abs(face));
#ifdef GATHER
  if(a<ign(gl_FragCoord.xy+uEra*5.588238)*.94+.06) discard; a=1.; // half-covered pixels are there in some frames and not in others
#else
  if(a<.06) discard; a=min(a,1.);
#endif
  vec3 c=A.rgb/max(A.a,.002); c*=c; float side=face<0.?-1.:1., w=vF.y, r=vF.z, fall=turnOf(w), fr=frostOf(w), sn=snowOf(w), ao=clamp(B.z,0.,1.)*vF.w; vec2 m=B.xy*2.-1.; int kind=int(vF.x+.5); bool needle=kind<4, pad=kind>3&&kind<8;
  vec3 N=normalize(normalize(vS)*m.x+normalize(vB)*m.y+G*side*sqrt(max(.05,1.-dot(m,m)))); float blur=needle||pad?1.4:1.1, sun=sunAt(vW+G*side*.03,w,blur); vec3 S=sunC(w), L=uSun, col;
  if(pad){ if(side<0.) N.y=-abs(N.y); float grain=vn(vW.xz*38.)*.6+vn(vW.xy*21.)*.4; N=normalize(N+(grain-.5)*.22); col=c.g<c.b*1.3?snowLit(N,V,vW,sun,vSky,w,ao):c*(S*sun*max(dot(N,L),0.)/3.14+amb(vSky,N,w)*.7); if(side<0.) col*=.62; }
  else {
    vec3 T; float gloss=.42; float hue=.5+.45*sin(vW.x*.7+r*2.)*sin(vW.z*.6+1.)+r*.35;
    if(needle){ c*=mix(vec3(.72,.86,.80),vec3(1.28,1.14,.78),hue*.8)*1.15*uGreen; c=mix(c,c*vec3(.62,.74,.92),fall); T=c*vec3(1.5,1.5,.5); }
    else { float id=clamp(B.a,0.,1.); vec3 gold=mix(vec3(.46,.27,.030),vec3(.50,.150,.020),smoothstep(.35,.9,fract(id*7.3+r)))*uAutumn, old=vec3(.17,.090,.040); vec3 y=mix(gold,old,smoothstep(.55,1.,fall+id*.3-.15)); float lum=dot(c,vec3(.3,.6,.1)); c*=mix(vec3(.85,.95,.9),vec3(1.25,1.1,.8),hue*.8)*uGreen; if(kind>13){ c=y*lum*8.5; } else c=mix(c,y*lum*8.,smoothstep(.0,.55,fall*1.35-id*.35)); if(kind==12||kind==13) c=mix(c,vec3(.15,.085,.035)*lum*9.,fall*.8); T=c*vec3(1.75,1.7,.45)+c*.2; }
    if(fr>.01){ float rim=fr*smoothstep(.25,1.,ao)*(.30+.70*vn(vW.xz*7.+vW.y*5.)); c=mix(c,vec3(.62,.70,.78),rim*(needle?.42:.62)); }
    // powder that has settled among the needles, on the side that faces up
    float dust=sn<.01?0.:sn*smoothstep(.10,.75,G.y*side+.25)*smoothstep(.72,.30,vn(vUV*vec2(90.,90.)+r*31.)*.62+vn(vUV*34.+r*7.)*.38-sn*.10); c=mix(c,vec3(.86,.89,.93),dust*.92); T*=1.-dust;
    vec3 E=amb(vSky,normalize(N+vec3(0.,.35,0.)),w)*ao; float nl=dot(N,L); float thru=max(-nl,0.)*.55+pow(max(dot(-V,L),0.),5.)*.75; col=c*(S*sun*(max(nl,0.)*.80+.20*smoothstep(-.5,1.,nl))*mix(.55,1.,ao)/3.14159*1.25+E)+T*S*sun*thru*(needle?.30:.46)*mix(.4,1.,ao)+S*sun*spec(N,V,gloss)*(needle?.55:.8)*(1.-dust)*ao+T*E*.25;
  }
  o=vec4(air(col,vW),a);
}`;

// ---------- wood, stone, rope ----------
export const MESH_VS = BASE + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aU; layout(location=3) in vec2 aF; layout(location=5) in vec4 iT; layout(location=6) in vec4 iR; uniform float uInst,uCap,uBow; uniform mat4 uModel; uniform vec3 uOak;
out vec3 vW,vN,vL; out vec2 vUV; out vec4 vSky; out float vWs; flat out float vM; flat out float vR;
void main(){
  vec3 p=aP,n=aN; vM=aU.z; vR=0.; vL=aP;
  if(uInst>.5){ float q=iR.x; mat3 R=mat3(cos(q),0.,-sin(q),0.,1.,0.,sin(q),0.,cos(q)); vec3 l=p*iT.w; vec3 at=R*l; at.xz+=iR.yz*l.y*(.3+l.y*.05); p=iT.xyz+at; n=R*n; vR=fract(iR.w); vWs=season(p,.5); vWs=mix(vWs,min(vWs,.43),floor(iR.w)*.01*smoothstep(.6,2.,l.y)); p+=sway(iT.xz,l.y,aF.x*(1.-.5*snowOf(vWs)),aF.y); vL=l; }
  else if(uInst<-.5){ float v=clamp(-aP.y/3.3,0.,1.); p.z+=uBow*sin(v*3.14159)*step(aU.z,9.5); if(aU.z>10.5){ float h=aU.x; p.y=mix(aF.x,p.y,uCap); } p=(uModel*vec4(p,1.)).xyz; n=mat3(uModel)*n; vWs=season(p,.5); }
  else { vWs=season(p,.5); float hi=smoothstep(4.4,9.,p.y); p.xz+=uOak.xy*hi; vWs=mix(vWs,min(vWs,.43),uOak.z*smoothstep(4.6,5.6,p.y)); p+=sway(p.xz,0.,aF.x*(1.-.5*snowOf(vWs)),aF.y); }
  float up=smoothstep(.15,.95,n.y); if(vM<8.5&&uInst>-.5){ float s=snowOf(vWs), th=vM>7.5?.10:min(.075,.02+.05*step(aF.x,.5)); p.y+=s*up*th*(.55+.75*vn(p.xz*3.1)); }
  vW=p; vN=n; vUV=aU.xy;
#ifndef DEPTH
  vSky=skyAt(p+n*.25);
#endif
  gl_Position=uVP*vec4(p,1.);
}`;
export const MESH_DEPTH_FS = `void main(){}`;
export const MESH_FS = BASE + LIGHT + SURF + `in vec3 vW,vN,vL; in vec2 vUV; in vec4 vSky; in float vWs; flat in float vM,vR; uniform float uInst,uCap; uniform vec4 uHeart; uniform vec3 uHeartN; out vec4 o;
// a heart cut into the bark, with two short marks in it
float heart(vec2 p){ p.x=abs(p.x); p.y+=.50; if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355; vec2 a=p-vec2(0.,1.), b=p-.5*max(p.x+p.y,0.); return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y); }
float cutIn(vec2 p){ float w=(vn(p*5.)-.5)*.05; float a=abs(heart(p)+w)-.070; vec2 q=abs(vec2(abs(p.x)-.13,p.y-.02+p.x*.10))-vec2(.0,.15); float b=length(max(q,0.))-.030+w*.4; return min(a,b); }
void main(){
  int m=int(vM+.5); vec3 V=normalize(uEye-vW), G=normalize(vN); float w=vWs, sn=snowOf(w), fr=frostOf(w), d=distance(vW,uEye); vec2 k=m==0?vec2(2.,2.1):m==1?vec2(3.,1.35):m==2?vec2(1.,1.15):m==3?vec2(1.,1.):m==9?vec2(1.,19.):vec2(1.);
  if(m==11){ vec3 q=vec3(vn(vW.xz*46.)-.5,0.,vn(vW.zx*46.+9.)-.5); o=vec4(air(snowLit(normalize(G+q*.35),V,vW,sunAt(vW+G*.02,w,1.),vSky,max(w,.8),1.),vW),1.); return; }
  Tx t=tx(m,vUV*k); vec3 dp=dFdx(vW),dq=dFdy(vW); vec2 a=dFdx(vUV),b=dFdy(vUV); vec3 r1=cross(dq,G),r2=cross(G,dp); vec3 T=r1*a.x+r2*b.x,B=r1*a.y+r2*b.y; float I=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); float str=m==2?.8:m==9?1.:1.15; vec3 N=normalize(T*I*t.n.x*str+B*I*t.n.y*str+G*t.n.z);
  vec3 c=t.c; float ao=t.ao, ro=t.ro; if(m==0) c*=mix(vec3(.85,.88,.92),vec3(1.2,1.02,.86),vR); if(m==2) c=mix(c,vec3(.075,.060,.050)*(.6+t.h),smoothstep(1.3,.15,vL.y+(vn(vW.xz*3.+vW.y*4.)-.5)*1.4)*.85*step(.5,uInst));
  float carved=0.; if(m==1&&uInst>-.5&&uInst<.5&&uHeart.w>0.){ vec3 r=vW-uHeart.xyz; if(dot(r,r)<uHeart.w*uHeart.w*2.4){ vec3 X=vec3(uHeartN.z,0.,-uHeartN.x); vec2 h=vec2(dot(r,X),r.y)/uHeart.w; float e=.035, k=cutIn(h); carved=smoothstep(.030,-.022,k); vec2 g=vec2(smoothstep(.06,-.03,cutIn(h+vec2(e,0.)))-smoothstep(.06,-.03,cutIn(h-vec2(e,0.))),smoothstep(.06,-.03,cutIn(h+vec2(0.,e)))-smoothstep(.06,-.03,cutIn(h-vec2(0.,e)))); N=normalize(N*mix(1.,.55,carved)+G*carved*.5+(X*g.x+vec3(0.,g.y,0.))*1.15); c=mix(c,vec3(.62,.42,.235)*(.75+.5*vn(h*vec2(26.,4.))),carved*.88); ao=mix(ao,.62,carved); c*=1.-.45*smoothstep(.10,.02,abs(k-.035))*(1.-carved); } }
  // moss creeps up from the ground and lies along the tops of things
  float mo=smoothstep(.45,.72,vn(vW.xz*2.3+vW.y*1.1)*.6+vn(vW.xz*7.+vW.y*5.)*.4+(m==8?G.y*.30:m==1?G.y*.22:0.)+(uInst>.5?smoothstep(1.2,.0,vL.y)*.30-.10:.02)-(m==2?.12:0.))*(m==3||m==9?0.:1.)*(1.-carved); vec2 mu=vUV*k*1.6+.3, mx=dFdx(mu), my=dFdy(mu); if(mo>.01&&w<.99){ Tx g=tg(6,mu,mx,my); c=mix(c,g.c*1.1,mo); N=normalize(mix(N,G+T*I*g.n.x*.6+B*I*g.n.y*.6,mo*.7)); ao=mix(ao,g.ao,mo*.6); ro=mix(ro,.95,mo); }
  c=mix(c,c*vec3(.60,.68,.82),smoothstep(.1,.7,w)*(m==3?.45:.8)); c=mix(c,vec3(.58,.66,.75),fr*(.18+.45*smoothstep(.5,.9,vn(vW.xz*9.+vW.y*7.)))*smoothstep(.25,.8,t.h)*.55);
  float sun=m==8?sunSoft(vW+G*.13,w):sunAt(vW+G*.045,w,1.1), low=uInst>.5?mix(.55,1.,smoothstep(0.,.7,vL.y)):1.; vec3 S=sunC(w); vec3 E=amb(vSky,N,w)*ao*low; float nl=max(dot(N,uSun),0.); vec3 col=c*(S*sun*nl/3.14159*1.25*mix(.6,1.,ao)+E)+S*sun*spec(N,V,ro)*nl*ao*.8;
  // snow: on every top, and driven by the wind against one side of the trunks
  float lean=smoothstep(.25,.85,dot(normalize(G.xz+1e-4),-WD))*(1.-abs(G.y)), blown=lean*smoothstep(.62,.30,vn(vec2(vW.x+vW.z,vW.y)*vec2(5.,1.6))*.6+(1.-t.h)*.55); float gy=vW.y-(texture(uWay,ground(vW.xz)).a*12.-3.)-.17, foot=uInst<-.5?0.:m==8?smoothstep(.34,.10,gy+(vn(vW.xz*3.1)-.5)*.16):smoothstep(.24,-.04,gy+(vn(vW.xz*3.1+vW.y*.7)-.5)*.30+(.5-t.h)*.05); float on=max(max(foot,smoothstep(m==8?.05:.22,m==8?.40:.62,G.y+(t.h-.5)*(m==8?.12:.35)+(vn(vW.xz*8.)-.5)*(m==8?.18:.35))),blown*.92*step(m==9?2.:0.,1.))*smoothstep(.05,.45,sn)*(uInst<-.5?0.:1.); if(uHeart.w>0.&&m==1&&uInst>-.5&&uInst<.5){ vec3 r=vW-uHeart.xyz; on*=smoothstep(uHeart.w*.75,uHeart.w*1.5,length(r)); on=max(on,carved*smoothstep(.45,.9,sn)*smoothstep(.45,.75,vn(vW.xy*60.)+.22)*.55); } if(m==8){ float k=parted(vW.xz); on*=1.-k*smoothstep(.2,.6,k); } if(on>.004){ vec3 q=normalize(mix(N,G,m==8?1.:.75)+(vn(vW.xz*31.+vW.y*17.)-.5)*.25); col=mix(col,snowLit(q,V,vW,sun,vSky,w,.95),smoothstep(.25,.6,on)); }
  o=vec4(air(col,vW),1.);
}`;

// ---------- the ground ----------
export const GROUND_VS = BASE + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; out vec3 vW,vN; void main(){ vec3 p=aP; float w=season(p,.5); p.y+=liftAt(p.xz,w); vW=p; vN=aN; gl_Position=uVP*vec4(p,1.); }`;
const GROUND_LIB = `uniform sampler2D uSunG; uniform sampler2DShadow uSwingS,uFolkS; uniform mat4 uSW,uFM; uniform float uSwOn,uFolkOn;
// two people nobody can see: only their shadows fall here
float folkShade(vec3 p){ if(uFolkOn<.01) return 1.; vec3 s=(uFM*vec4(p,1.)).xyz; if(abs(s.x-.5)>.47||abs(s.y-.5)>.47||s.z>1.) return 1.; s.z-=.003; float soft=mix(.0018,.0092,clamp((s.y-.381)*4.2,0.,1.));
#ifdef LOW
const int FW=9;
#else
const int FW=22;
#endif
  float v=0.; for(int i=0;i<FW;i++){ float r=sqrt((float(i)+.5)/float(FW))*soft, t=float(i)*2.4; v+=textureLod(uFolkS,vec3(s.xy+vec2(cos(t),sin(t))*r,s.z),0.); } return mix(1.,v/float(FW),uFolkOn); }
vec3 lightAt(vec2 p){ vec2 m=vec2(sin(uTime*.8+p.x*.9+p.y*.4),cos(uTime*.63+p.y*1.1))*(.02+.035*uGust); return texture(uSunG,ground(p+m)).rgb; }
float swingShade(vec3 p){ if(uSwOn<.5) return 1.; vec3 s=(uSW*vec4(p,1.)).xyz; if(abs(s.x-.5)>.48||abs(s.y-.5)>.48) return 1.; s.z-=.004; 
#ifdef LOW
const int SW=8;
#else
const int SW=20;
#endif
  float v=0.; for(int i=0;i<SW;i++){ float r=sqrt((float(i)+.5)/float(SW))*.0072, t=float(i)*2.4; v+=textureLod(uSwingS,vec3(s.xy+vec2(cos(t),sin(t))*r,s.z),0.); } return smoothstep(0.,1.,v/float(SW)); }
// the shape a finger leaves: a trough with a low crumbling bank on either side
float dent(vec2 p){ vec3 t=touchAt(p); float c=t.r+((vn(p*13.)-.5)*.10+(vn(p*41.+3.)-.5)*.05)*smoothstep(.02,.2,t.r), a=smoothstep(.30,.98,c), b=smoothstep(.06,.24,c)*smoothstep(.50,.30,c); return (-(a*.6+a*a*.4)*.105+b*.026*(.25+1.5*vn(p*21.+7.)))*t.b; }`;
export const GROUND_FS = BASE + LIGHT + SURF + GROUND_LIB + `in vec3 vW,vN; out vec4 o;
void main(){
  vec2 p=vW.xz, X=dFdx(p), Y=dFdy(p); vec3 V=normalize(uEye-vW); float d=distance(vW,uEye), f1=fb(p*1.3), f2=vn(p*5.7+3.), w=season(vW,.5+(f1-.5)*.9), sn=snowOf(w), fr=frostOf(w); vec4 wy=texture(uWay,ground(p)); float dp=wy.r*6.; vec3 G=normalize(vN); vec3 l=lightAt(p); float sun=pool(p,mix(l.r,l.g,smoothstep(.2,.6,w)))*swingShade(vW); float folk=folkShade(vW); sun*=folk; l.b*=mix(.84,1.,folk); vec4 sky=vec4((vec3(0.,.5,0.)*l.b+l.b)*.5,l.b); vec3 S=sunC(w);
  vec3 tc=touchAt(p); vec2 tn=vec2(0.); float pit=0.; if(tc.r*tc.b>.004){ float e=.020, h0=dent(p); tn=-vec2(dent(p+vec2(e,0.))-dent(p-vec2(e,0.)),dent(p+vec2(0.,e))-dent(p-vec2(0.,e)))/(2.*e); pit=clamp(-h0/.105,0.,1.);
#ifndef LOW
    vec2 sd=normalize(uSun.xz); float up=uSun.y/length(uSun.xz), k=1.; for(int i=1;i<5;i++){ float q=float(i)*.036; k=min(k,smoothstep(.016,-.006,dent(p+sd*q)-h0-q*up)); } sun*=k;
#endif
  }
  float worn=max(1.-smoothstep(.55,1.10,dp+(fb(p*2.1)-.5)*1.1),1.-smoothstep(1.0,2.0,length(p)+(f1-.5)*1.4)); vec3 col=vec3(0.);
  float keep=smoothstep(.62,.20,sn+(f2-.5)*.25+(vn(p*17.)-.5)*.22); // where the old ground still shows
  if(keep>.003){
    mat2 M=mat2(.8,.6,-.6,.8); Tx a=tg(4,p*.93,X*.93,Y*.93), b=tg(5,p*.71+.2,X*.71,Y*.71), g=tg(6,p*1.21+.4,X*1.21,Y*1.21), a2=tg(4,M*p*.41,M*X*.41,M*Y*.41); a.c=mix(a.c,a2.c,.35); float mossy=smoothstep(.34,.66,wy.g*.8+(f1-.5)*.7+(f2-.5)*.3), hm=mossy*1.25+g.h*.35, hl=(1.-mossy)*1.1+a.h*.45, k=smoothstep(-.12,.12,hm-hl); vec3 c=mix(a.c,g.c,k), n=mix(a.n,g.n,k); float ao=mix(a.ao,g.ao,k), h=mix(a.h,g.h,k), hd=worn*1.5+b.h*.4-.15, q=smoothstep(-.10,.14,hd-.55-h*.35); c=mix(c,b.c*(.85+.3*f1),q); n=mix(n,b.n,q); ao=mix(ao,b.ao,q);
    c*=mix(vec3(.52,.62,.68),vec3(.78,.88,.86),vn(p*.31+4.))*mix(vec3(1.),uGreen,.7); c=mix(c,vec3(.040,.066,.016)*(.5+1.1*h),wy.b*.72*(1.-worn)); float fall=turnOf(w); c=mix(c,vec3(dot(c,vec3(.35,.5,.15)))*vec3(1.05,.92,.78),fall*.65); c=mix(c,vec3(.60,.68,.76),fr*(.15+.75*smoothstep(.35,.75,h+(f2-.5)*.6))*.75);
    c*=1.-.50*pit; vec3 N=normalize(G+vec3(n.x,0.,n.y)*1.35+vec3(tn.x,0.,tn.y)*.55); float nl=max(dot(N,uSun),0.), deep=mix(1.,.66,wy.b*(1.-worn))*(1.-.45*pit); col=c*(S*sun*nl/3.14159*1.25*mix(.55,1.,ao)+amb(sky,N,w)*ao*deep)+S*sun*spec(N,V,.72)*nl*ao*.5;
  }
  if(keep<.997){
    float e=.05; vec2 s0=vec2(drift(p-vec2(e,0.))-drift(p+vec2(e,0.)),drift(p-vec2(0.,e))-drift(p+vec2(0.,e)))/(2.*e); float dt=smoothstep(26.,4.,d); vec4 s1=textureGrad(uMatB,vec3(p*.55,7.),X*.55,Y*.55), s2=textureGrad(uMatB,vec3(p*2.3+.3,7.),X*2.3,Y*2.3); float rip=sin(dot(p,WD)*7.+f1*9.)*.5; vec2 n=s0*.20+(s1.xy*2.-1.)*.55*dt+(s2.xy*2.-1.)*.42*dt+WD*cos(dot(p,WD)*7.+f1*9.)*.035*smoothstep(1.2,2.4,dp)*dt; vec3 N=normalize(G+vec3(n.x+tn.x*1.15,0.,n.y+tn.y*1.15));
    vec3 c=snowLit(N,V,vW,sun,sky,w,mix(.55,1.,smoothstep(.15,.55,drift(p)+s1.z*.2))*(1.-.62*pit));
    { vec2 f=vec2(dot(p,WD),dot(p,vec2(-WD.y,WD.x))); f.y+=.55*sin(f.x*.55-uTime*.35)+.22*sin(f.x*1.4+2.); float run=vn(vec2(f.x*.42-uTime*1.15,f.y*2.3))*.6+vn(vec2(f.x*1.1-uTime*2.1,f.y*6.1+4.))*.4; float veil=smoothstep(.52,.86,run)*smoothstep(.12,.75,gustAt(p))*smoothstep(.55,.95,sn)*(1.-uHigh*.7); c=mix(c,(S*(.25+.75*sun)*.34+skyC(w)*.55)*vec3(.95,.97,1.),veil*.55); } col=mix(c,col,keep);
  }
  o=vec4(air(col,vW),1.);
}`;

// ---------- grass, blade by blade ----------
export const GRASS_VS = BASE + `layout(location=0) in vec4 iA; layout(location=1) in vec4 iB; uniform sampler2D uSunG; uniform mat4 uFM; uniform vec4 uWave[4]; uniform float uPx; out vec3 vW,vN,vS3,vF; out float vV,vU; flat out vec2 vR; out vec3 vG;
void main(){
  int k=gl_VertexID; float v=k==6?1.:float(k/2)/3., s=k==6?0.:(k&1)==1?1.:-1.; vec3 b=iA.xyz; float w=season(b,iB.w), sn=snowOf(w), fall=turnOf(w), d=distance(uEye,b); float h=iB.x*(1.-.25*fall), lean=iB.z+fall*.35*fract(iB.w*7.)+sn*.6; vec2 a=vec2(cos(iA.w),sin(iA.w)); float g=gustAt(b.xz);
  vec2 bend=a*lean*h*v*v+WD*h*v*v*(g*.42+.10*sin(uTime*(1.6+iB.w)+b.x*2.+b.z*1.4)*(.3+g))*(1.-.7*sn); float pc=parted(b.xz); if(pc>.004){ bend=mix(bend,(aside(b.xz,pc)*.95+a*.35)*h*v,pc*.92); h*=1.-.62*pc; } for(int i=0;i<4;i++) if(uWave[i].w>0.){ vec2 q=b.xz-uWave[i].xy; float l=length(q), t=uWave[i].z; float z=exp(-pow((l-t*1.9)*2.6,2.))*exp(-t*1.1)*uWave[i].w; bend+=q/max(l,.05)*h*v*z*1.1; h*=1.-.35*z; } vec3 p=b+vec3(bend.x,h*v*(1.-.28*min(lean,1.6)*v),bend.y); float W=max(iB.y*(1.-.35*v),uPx*d*.62)*(k==6?.1:1.); vec2 sd=vec2(-a.y,a.x); vec3 vv=normalize(uEye-b); float fl=abs(dot(sd,normalize(vv.xz))); sd=normalize(mix(sd,vec2(-vv.z,vv.x)*sign(dot(sd,vec2(-vv.z,vv.x))+1e-4),.35)); p.xz+=sd*W*s;
  vec3 T=normalize(vec3(a.x*2.*lean*v,1.-.56*lean*v,a.y*2.*lean*v)), S=vec3(sd.x,0.,sd.y); vS3=S; vN=normalize(cross(S,T)); vW=p; vV=v; vU=s; vR=vec2(iB.w,w); vec2 off=uSun.xz/uSun.y*(p.y-b.y); vG=textureLod(uSunG,ground(p.xz-off+vec2(sin(uTime*.8+b.x*.9),0.)*(.02+.03*uGust)),0.).rgb; vF=(uFM*vec4(p,1.)).xyz; gl_Position=uVP*vec4(p,1.);
}`;
export const GRASS_FS = BASE + LIGHT + `uniform sampler2DShadow uFolkS; uniform float uFolkOn; in vec3 vF; in vec3 vW,vN,vS3,vG; in float vV,vU; flat in vec2 vR; out vec4 o;
void main(){ float r=vR.x,w=vR.y; vec3 V=normalize(uEye-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N; N=normalize(N+vS3*vU*.45+vec3(0.,.35,0.)); vec3 c=mix(vec3(.055,.095,.018),vec3(.135,.185,.040),r*.6+vV*.4)*uGreen; c=mix(c,vec3(.30,.25,.11),step(.88,r)*.8); c*=1.-.25*smoothstep(.25,.0,abs(vU)); float fall=turnOf(w), fr=frostOf(w), sn=snowOf(w); c=mix(c,mix(vec3(.30,.22,.095),vec3(.17,.115,.060),r),fall*.92); c=mix(c,vec3(.62,.70,.78),fr*(.25+.6*vV)*.75);
  float sun=pool(vW.xz,mix(vG.r,vG.g,smoothstep(.2,.6,w))); if(uFolkOn>.01&&abs(vF.x-.5)<.47&&abs(vF.y-.5)<.47&&vF.z<1.) sun*=mix(1.,textureLod(uFolkS,vec3(vF.xy,vF.z-.003),0.),uFolkOn); vec4 sky=vec4((vec3(0.,.5,0.)*vG.b+vG.b)*.5,vG.b); vec3 S=sunC(w); float ao=mix(.28,1.,vV), nl=dot(N,uSun); vec3 T=c*vec3(1.7,1.65,.5); vec3 col=c*(S*sun*max(nl,0.)/3.14159*1.2+amb(sky,normalize(N+vec3(0.,.8,0.)),w))*ao+T*S*sun*(max(-nl,0.)*.35+pow(max(dot(-V,uSun),0.),4.)*.55)*.42*ao+S*sun*spec(N,V,.42)*.55*ao; o=vec4(air(col,vW),1.); }`;

// A footprint has real depth: each pixel looks down into the pressed ground until it meets the bottom or a wall.
export const PRINT_VS = BASE + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aM; layout(location=3) in vec4 aK; uniform vec2 uWalk; uniform float uFill,uDeep; uniform vec4 uLit; flat out vec3 vKd; flat out float vG; out vec2 q; out vec3 vT,vS,vW; flat out vec4 vM; flat out vec2 vQ; flat out mat3 vR;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 N=normalize(aN.xyz); vec3 f=vec3(sin(aP.w),0.,cos(aP.w)); vec3 F=normalize(f-N*dot(f,N)), R=cross(F,N); float s=aM.x*(1.+uHigh*.62), w=season(aP.xyz,.5); q=c*vec2(.150,.250); vec3 W=aP.xyz+(R*q.x+F*q.y)*s; W.y+=liftAt(W.xz,season(vec3(W.x,aP.y,W.z),.5)); W+=N*.018; vW=W; vec3 E=W-uEye; vT=vec3(dot(E,R),dot(E,F),dot(E,N)); vS=vec3(dot(uSun,R),dot(uSun,F),dot(uSun,N)); vM=aM; vM.z*=uDeep; float made=aK.x>.5?aK.y:smoothstep(aN.w-.07,aN.w+.01,aM.x>1.1?uWalk.x:uWalk.y); if(aK.x>1.5) made*=smoothstep(.7,.95,snowOf(w)); vKd=vec3(aK.x,clamp(aK.z+(aM.x>1.1||aK.x>.5?0.:uFill),0.,.9),aK.w); vQ=vec2(w,made); vG=0.; if(uLit.w>0.&&aK.x<.5&&((aM.x>1.1)==(uLit.x<.5))){ float t=uLit.z, to=uLit.x>.5?min(uLit.y+t*4.2,uWalk.y-.5):uLit.y+t*4.2; vG=exp(-pow((aN.w-to)/.62,2.))*uLit.w*smoothstep(0.,.3,t); } vR=mat3(R,F,N); gl_Position=uVP*vec4(W,1.); gl_Position.z-=.0035*gl_Position.w+.008; if(made<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
export const PRINT_FS = BASE + LIGHT + SURF + GROUND_LIB + `in vec2 q; in vec3 vT,vS,vW; flat in vec4 vM; flat in vec2 vQ; flat in vec3 vKd; flat in float vG; flat in mat3 vR; out vec4 o; float uFine=1.;
float cap(vec2 p,vec2 a,vec2 b,float r,float q){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(r,q,t); }
float oval(vec2 p,vec2 r){ return (length(p/r)-1.)*min(r.x,r.y); }
float sm(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float hand(vec2 p){ p.x*=vM.y; float d=oval(p-vec2(.002,-.052),vec2(.043,.050)); d=sm(d,oval(p-vec2(-.020,-.085),vec2(.026,.032)),.02); d=sm(d,cap(p,vec2(-.026,-.010),vec2(-.040,.086),.0105,.0088),.010); d=sm(d,cap(p,vec2(-.006,.000),vec2(-.009,.108),.0108,.0088),.010); d=sm(d,cap(p,vec2(.015,-.004),vec2(.022,.096),.0104,.0085),.010); d=sm(d,cap(p,vec2(.033,-.018),vec2(.050,.064),.0094,.0078),.010); return sm(d,cap(p,vec2(-.030,-.070),vec2(-.082,.004),.0150,.0105),.016); }
float paw(vec2 p){ float d=oval(p-vec2(0.,-.030),vec2(.026,.021)); p.x=abs(p.x); d=min(d,oval(p-vec2(.012,.022),vec2(.0095,.015))); d=min(d,oval(p-vec2(.032,.004),vec2(.0090,.0135))); return min(d,cap(p,vec2(.013,.044),vec2(.014,.052),.0022,.001)); }
float bird(vec2 p){ float d=cap(p,vec2(0.,-.010),vec2(0.,.062),.0050,.0030); d=min(d,cap(p,vec2(0.,-.010),vec2(0.,-.056),.0048,.0024)); p.x=abs(p.x); return min(d,cap(p,vec2(0.,-.008),vec2(.034,.044),.0046,.0028)); }
float boot(vec2 p);
float sole(vec2 p){ return vKd.x<.5?boot(p):vKd.x<1.5?hand(p):vKd.x<2.5?paw(p):bird(p); }
float boot(vec2 p){ p.x*=vM.y; p.x+=.010*smoothstep(-.02,.14,p.y)-.004; float a=length((p-vec2(.004,.062))/vec2(.0540,.0860))-1.; float b=length((p-vec2(.0,-.090))/vec2(.0400,.0480))-1.; a*=.055; b*=.042; float w=max(abs(p.x)-.027,abs(p.y+.02)-.07); float k=.022; float h=clamp(.5+.5*(b-a)/k,0.,1.); float d=mix(b,a,h)-k*h*(1.-h); h=clamp(.5+.5*(w-d)/.02,0.,1.); return mix(w,d,h)-.02*h*(1.-h); }
float dep(vec2 p){ float s=snowOf(vQ.x); float n=(vn(p*70.+vM.w*50.)-.5)*mix(.007,.013,s)+(vn(p*210.+vM.w*50.)-.5)*.004; n*=mix(.22,1.,uFine); float d=sole(p)+n; float D=vM.z*mix(.036,.098,s)*vQ.y; if(vKd.x>.5) D*=vKd.x<1.5?mix(.40,.80,smoothstep(.030,-.050,p.y)):.42; D*=1.-.55*vKd.y; float tread=0.; if(vKd.x<.5){ vec2 u=vec2(p.x*vM.y,p.y); float edge=smoothstep(-.005,-.015,d); if(vM.x>1.1){ float chev=smoothstep(.30,.62,abs(fract((u.y+abs(u.x)*.42)*34.)-.5)*2.), lug=smoothstep(.22,.5,abs(fract(u.y*47.)-.5)*2.)*smoothstep(-.023,-.017,d); float heel=smoothstep(.25,.55,abs(fract(u.y*42.+.2)-.5)*2.)*smoothstep(.004,.009,abs(u.x)); tread=max(u.y>-.045?chev*smoothstep(-.019,-.026,d)*smoothstep(.0025,.006,abs(u.x)):heel*smoothstep(-.012,-.019,d),lug); } else { float wave=smoothstep(.28,.70,sin(u.y*230.+sin(u.x*105.)*1.7)*.5+.5); float ring=smoothstep(.0045,.0015,abs(length(u-vec2(.004,.068))-.021)); tread=max(wave*smoothstep(.024,.030,length(u-vec2(.004,.068))),ring); } tread*=edge*step(.014,abs(u.y+.036))*(1.-vKd.y); } float wall=mix(.012,.022,s)*(vKd.x>.5?.55:1.+.9*vKd.y); float crumbs=(.35+1.3*vn(p*34.+vM.w*9.)*vn(p*88.+vM.w*3.)); float drag=vKd.z>.01?-D*.42*vKd.z*smoothstep(.008,-.012,cap(p,vec2(.004,-.13),vec2(-.012,-.236),.015,.004)+n*.7)*vQ.y:0.; return min(-D*smoothstep(.006,-wall,d),drag)+tread*mix(.0055,.0085,s)*vQ.y+mix(.007,.022,s)*(vKd.x>1.5?.30:vKd.x>.5?.75:1.)*vQ.y*exp(-max(d,0.)*mix(80.,46.,s))*smoothstep(-.006,.010,d)*crumbs*uFine; }
vec2 PX,PY; vec3 L0,VV; float SH;
// one look into the print: the colour, and how much of the pixel it fills
vec4 into(vec2 p,float px){
  float w=vQ.x, sn=snowOf(w), kd=vKd.x<.5?1.:vKd.x<1.5?.80:.42; vec3 v=normalize(vT); v.z=min(v.z,-.16); vec2 st=v.xy/-v.z*smoothstep(.017,.007,px); float H=.024*(vKd.x>1.5?.35:1.), deep=vM.z*mix(.036,.098,sn)*vQ.y*kd+.006; uFine=smoothstep(.0085,.0030,px);
  float h=H, dz=(H+deep)/18.; bool found=false; int steps=px<.017?22:0, more=5; for(int i=0;i<steps;i++){ bool hit=h<=dep(p); found=found||hit; if(hit&&i==0||more==0||!found&&i>17) break; if(found){ dz*=.5; more--; } float g=hit?-dz:dz; h-=g; p+=st*g; } if(steps>0) p=clamp(p,vec2(-.149,-.249),vec2(.149,.249));
  float d=sole(p), e=max(.0030,px*.6), z0=0., lit=1.; vec3 n=vec3(0.,0.,2.*e), L=normalize(vS); vec2 Ld=normalize(L.xy+1e-5); int all=vQ.y>.002?10:0; // the bottom, its slope, then the way to the sun
  for(int i=0;i<all;i++){ float t=float(i-4)*.017; vec2 at=i==0?vec2(0.):i==1?vec2(-e,0.):i==2?vec2(e,0.):i==3?vec2(0.,-e):i==4?vec2(0.,e):Ld*t; float D=dep(p+at); if(i==0) z0=D; else if(i<3) n.x+=i==1?D:-D; else if(i<5) n.y+=i==3?D:-D; else lit=min(lit,smoothstep(-.010,.004,z0+L.z/max(length(L.xy),.05)*t-D)); } n=normalize(n); float in_=smoothstep(max(.004,px*.6),-max(.014,px),d);
  float sun=SH*lit; vec4 sky=vec4((vec3(0.,.5,0.)*L0.b+L0.b)*.5,L0.b); float hollow=clamp(1.+z0/mix(.05,.115,sn),0.,1.); vec3 N=normalize(vR*n), S=sunC(w), col;
  float a=smoothstep(.034,.004,d-(vn(p*38.+vM.w*31.)-.5)*.026); if(vKd.z>.01) a=max(a,smoothstep(.022,.004,cap(p,vec2(.004,-.13),vec2(-.012,-.228),.014,.004))*step(.5,sn)); a=max(a*.75,in_)*vQ.y;
  if(sn>.5){ vec4 k=sky; k*=mix(.42,1.,hollow); col=snowLit(N,VV,vW,sun,k,w,hollow); col+=vec3(.010,.026,.052)*(1.-hollow)*L0.b*2.; col*=1.-uHigh*.42*in_; }
  else { Tx b=tg(5,vW.xz*.71+.2,PX,PY); vec3 c=b.c*mix(1.12,.42,in_); c=mix(c,vec3(.60,.68,.76),frostOf(w)*.35*(1.-in_)); N=normalize(N+vR*vec3(b.n.xy*.5,0.)); col=c*(S*sun*max(dot(N,uSun),0.)/3.14159*1.25+amb(sky,N,w)*mix(.45,1.,hollow))+S*sun*spec(N,VV,.6)*.5; }
  return vec4(col+vec3(1.9,1.05,.42)*vG*(in_*1.1+.10),a);
}
void main(){
  PX=dFdx(vW.xz)*.71; PY=dFdy(vW.xz)*.71; vec2 X=dFdx(q), Y=dFdy(q); float px=max(fwidth(q.x),fwidth(q.y)), w=vQ.x; L0=lightAt(vW.xz); SH=pool(vW.xz,mix(L0.r,L0.g,smoothstep(.2,.6,w)))*swingShade(vW)*folkShade(vW); VV=normalize(uEye-vW); vec4 c;
  // small on the screen: four looks in every pixel, so the edges stay calm while the view moves
#ifdef LOW
  int n=1;
#else
  int n=px>.0021?4:1;
#endif
  vec4 s=vec4(0.); float fine=n>1?px*.55:px; for(int i=0;i<n;i++){ float t=float(i)*1.5707963+.32; vec2 k=n>1?vec2(cos(t),sin(t))*.395:vec2(0.); vec4 g=into(q+X*k.x+Y*k.y,fine); s+=vec4(g.rgb*g.a,g.a); } c=vec4(s.rgb/max(s.a,1e-4),s.a/float(n));
  if(c.a<.01) discard; o=vec4(air(c.rgb,vW),c.a);
}`;

// ---------- the sky, and the mist with the light in it ----------
const SKYCOL = `vec3 skyCol(vec3 d,float m){ float h=max(d.y,0.), s=max(dot(d,uSun),0.); vec2 q=d.xz/(d.y+.22); float cl=fb(q*1.1+uTime*.006)*.65+fb(q*3.1-uTime*.004)*.35, c1=smoothstep(.42,.75,cl); vec3 a=mix(vec3(1.12,1.00,.74),vec3(.22,.42,.78),pow(h,.40)); a=mix(a,vec3(1.25,1.14,.98),c1*.60)+vec3(2.2,1.55,.80)*(pow(s,6.)*.28+pow(s,60.)*1.6); vec3 b=mix(vec3(.78,.72,.70),vec3(.20,.30,.50),pow(h,.40)); b=mix(b,mix(vec3(.62,.62,.68),vec3(.36,.43,.56),h),smoothstep(.35,.75,cl)*.8)+vec3(.80,.58,.40)*pow(s,6.)*.40; return mix(a,b,m); }`;
export const SKY_VS = `uniform vec3 uEye; uniform mat4 uV,uP; out vec3 vD; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vec3 v=vec3(p.x/uP[0][0],p.y/uP[1][1],-1.); vD=transpose(mat3(uV))*v; gl_Position=vec4(p,.99999,1.); }`;
export const SKY_FS = BASE + LIGHT + SKYCOL + `in vec3 vD; out vec4 o; void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d,uMood); vec4 f=texture(uFogT,vec3(gl_FragCoord.xy/uRes,7.)); float k=smoothstep(.02,.55,d.y); o=vec4(c*mix(f.a,1.,k*.8)+f.rgb*mix(.9,.30,k),1.); }`;
export const FOG_VS = `uniform mat4 uV,uP; out vec3 vD; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vec3 v=vec3(p.x/uP[0][0],p.y/uP[1][1],-1.); vD=transpose(mat3(uV))*v; gl_Position=vec4(p,0.,1.); }`;
// Walk along each line of sight through the mist, asking at every step whether the sun gets there, and write down the sum at eight distances.
export const fogFS = (from, n) => BASE + `uniform sampler2DShadow uShS,uShW; uniform mat4 uSM; uniform float uFar,uFog,uJit; in vec3 vD; ${Array.from({ length: n }, (_, i) => `layout(location=${i}) out vec4 o${i};`).join('')}
#ifdef LOW
const int ST=3;
#else
const int ST=5;
#endif
void main(){ vec3 d=normalize(vD); float T=1., cs=dot(d,uSun), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uJit), ph=.055+.62*pow(max(cs*.5+.5,0.),7.)+.9*pow(max(cs,0.),26.); vec3 L=vec3(0.); float t0=0.;
  for(int k=0;k<${from + n};k++){ float t1=uFar*pow(float(k+1)/8.,1.7), dt=(t1-t0)/float(ST); for(int i=0;i<ST;i++){ float t=t0+(float(i)+j)*dt; vec3 p=uEye+d*t; float w=season(p,.5); float h=max(p.y-textureLod(uWay,ground(p.xz),0.).a*12.+3.,0.); float n=.55+.9*vn(p.xz*.16+vec2(p.y*.25)-WD*uTime*.10); float den=uFog*mix(1.,1.25,w)*(exp(-h*.16)*n+.10); vec3 s=(uSM*vec4(p,1.)).xyz; float v=.35; if(abs(s.x-.5)<.49&&abs(s.y-.5)<.49){ s.z-=.001; v=w<.5?textureLod(uShS,s,0.):textureLod(uShW,s,0.); } vec4 sk=textureLod(uSky,vec3(ground(p.xz),(p.y+1.)/18.),0.);
      vec3 S=sunC(w)*mix(vec3(.82,1.,1.12),vec3(.36,.46,.62),w)*v*ph+(skyC(w)*mix(vec3(1.05,1.02,.80),vec3(.95,.98,1.05),w)*(sk.a*.62+.10))*.42; float a=exp(-den*dt); L+=T*(1.-a)*S; T*=a; } t0=t1; ${Array.from({ length: n }, (_, i) => `if(k==${from + i}) o${i}=vec4(L,T);`).join(' ')} } }`;
export const fogBlurFS = (from, n) => `uniform sampler2DArray uTexA,uTexB; uniform float uKeep; in vec2 vUV; ${Array.from({ length: n }, (_, i) => `layout(location=${i}) out vec4 o${i};`).join('')}
vec4 g(float l){ vec2 e=1./vec2(textureSize(uTexA,0).xy); vec4 s=vec4(0.); float W=0.; for(int y=-2;y<3;y++) for(int x=-2;x<3;x++){ float k=exp(-float(x*x+y*y)*.32); s+=textureLod(uTexA,vec3(vUV+vec2(x,y)*e,l),0.)*k; W+=k; } return mix(s/W,textureLod(uTexB,vec3(vUV,l),0.),uKeep); }
void main(){ ${Array.from({ length: n }, (_, i) => `o${i}=g(${from + i}.);`).join(' ')} }`;

// ---------- light worked out once, before the walk begins ----------
export const SUNMAP_FS = NOISE + `uniform sampler2DShadow uShS,uShW; uniform mat4 uSM; uniform sampler2D uWay,uTexA; in vec2 vUV; out vec4 o; uniform float uShK;
void main(){ vec2 p=(vUV-.5)*${SPAN}.+vec2(${MID[0]}.,${MID[1]}.); float y=texture(uWay,vUV).a*12.-3.; vec3 s=(uSM*vec4(p.x,y+.06,p.y,1.)).xyz; s.z-=.0007; float a=h2(gl_FragCoord.xy)*6.283, A=0.,B=0.; for(int i=0;i<40;i++){ float r=sqrt((float(i)+.5)/40.)*2.6*uShK, t=a+float(i)*2.39996; vec2 k=vec2(cos(t),sin(t))*r; A+=textureLod(uShS,vec3(s.xy+k,s.z),0.); B+=textureLod(uShW,vec3(s.xy+k,s.z),0.); } o=vec4(A/40.,B/40.,texture(uTexA,vUV).r,1.); }`;
export const VOL_FS = `uniform sampler2DShadow uShD; uniform mat4 uSM; uniform vec3 uDir; uniform float uSlice,uW; in vec2 vUV; out vec4 o; void main(){ vec3 p=vec3((vUV.x-.5)*${SPAN}.+${MID[0]}.,uSlice*18.-1.,(vUV.y-.5)*${SPAN}.+${MID[1]}.); vec3 s=(uSM*vec4(p,1.)).xyz; s.z-=.004; float v=0.; for(int i=0;i<4;i++) v+=textureLod(uShD,vec3(s.xy+(vec2(i&1,i>>1)-.5)*.0045,s.z),0.); v*=.25; o=vec4(uDir*.5+.5,1.)*v*uW; }`;
export const SUNV_FS = `uniform sampler2DShadow uShS,uShW; uniform mat4 uSM; uniform float uSlice; in vec2 vUV; out vec4 o; void main(){ vec3 p=vec3((vUV.x-.5)*${SPAN}.+${MID[0]}.,uSlice*18.-1.,(vUV.y-.5)*${SPAN}.+${MID[1]}.); vec3 s=(uSM*vec4(p,1.)).xyz; s.z-=.001; float a=0.,b=0.; for(int i=0;i<9;i++){ vec2 k=(vec2(i%3,i/3)-1.)*.0014; a+=textureLod(uShS,vec3(s.xy+k,s.z),0.); b+=textureLod(uShW,vec3(s.xy+k,s.z),0.); } o=vec4(a/9.,b/9.,0.,1.); }`;
export const SKYG_FS = `uniform sampler2DShadow uShD; uniform mat4 uSM; uniform sampler2D uWay; uniform float uW; in vec2 vUV; out vec4 o; void main(){ vec2 p=(vUV-.5)*${SPAN}.+vec2(${MID[0]}.,${MID[1]}.); float y=texture(uWay,vUV).a*12.-3.; vec3 s=(uSM*vec4(p.x,y+.25,p.y,1.)).xyz; s.z-=.003; float v=0.; for(int i=0;i<4;i++) v+=textureLod(uShD,vec3(s.xy+(vec2(i&1,i>>1)-.5)*.003,s.z),0.); o=vec4(v*.25*uW); }`;

// ---------- things in the air ----------
export const SNOW_VS = BASE + `uniform sampler3D uSunV; uniform vec3 uFall; uniform vec3 uVel; uniform float uPx,uGold,uSize,uCrys; uniform vec4 uStir; uniform vec3 uStirV; out vec2 vUV; out vec4 vC; out vec2 vK; flat out vec4 vX;
void main(){
  int id=gl_VertexID/6, k=gl_VertexID%6; vec2 c=vec2(k==1||k==3||k==4?1:0,k==2||k==3||k==5?1:0); float f=float(id); vec3 h=vec3(h1(f*.0131+.17),h1(f*.0173+.41),h1(f*.0197+.73)); float r=h1(f*.0231+.9), r2=h1(f*.0311+.2), r3=h1(f*.0411+.6); bool close=id<130;
  float box=close?3.2:r<.16?6.5:r<.52?15.:36., sp=mix(.65,1.45,r2)*(close?.72:1.); vec3 p=h*box+uFall*sp; float e=f*1.7; // big flakes rock from side to side as they come down; small ones just drift
  vec3 wob=vec3(sin(uTime*.75*sp+e)+.5*sin(uTime*1.9*sp+e*2.),.25*sin(uTime*1.3+e*3.),cos(uTime*.62*sp+e*1.3)+.5*cos(uTime*1.7+e))*(.10+.22*r2); p+=wob; p=uEye+mod(p-uEye,box)-box*.5;
  { vec3 q=p-uStir.xyz; float g=exp(-dot(q,q)/(uStir.w*uStir.w+.001)); p+=uStirV*g+cross(uStirV,normalize(q+1e-4))*g*.5; } // a hand passing through the air
  float w=season(p,.5), sn=smoothstep(.34,.62,w); vec3 vv=(uV*vec4(p,1.)).xyz; float d=-vv.z; bool mote=sn<.01; float show=mix(step(.55,r2)*step(r,.50)*uGold,1.,sn);
  float R=mote?mix(.0009,.0022,r2*r2):(close?mix(.0034,.0080,r3*r3):mix(.0026,.0080,r2*r2*r2))*uSize; float coc=abs(1./max(d,.05)-1./6.5)*(close?.0015:.0062); float S=max(R+min(coc*d*(mote?.22:.55),.012),uPx*d*.62), fade=min(1.,(R*R*2.4)/(S*S)); fade=mix(fade,sqrt(fade),.45);
  float pr=S/(uPx*max(d,.05)), cr=mote?0.:smoothstep(4.2,7.5,pr)*uCrys*.92, tilt=mix(1.,max(.20,abs(cos(uTime*(.35+.7*r3)+f*3.))),cr);
  vec3 vel=(mat3(uV)*uVel)*sp*.0032; vec2 st=vel.xy*(mote?0.:1.-cr); float len=length(st); vec2 a=len>1e-5?st/len:vec2(1.,0.); if(cr>.01){ float an=f*2.1+uTime*(r-.5)*.8; a=vec2(cos(an),sin(an)); } vec2 b=vec2(-a.y,a.x); vec2 q=c*2.-1.; vec2 off=a*q.x*(S+len*.5)*tilt+b*q.y*S; vv.xy+=off; fade*=S/(S+len*.35); vK=vec2((S+len*.5)/S,r2); vUV=q*vec2(vK.x,1.); float flash=pow(abs(sin(uTime*(.35+.7*r3)+f*3.+.6)),60.);
  float g=(close?smoothstep(.45,1.05,d):smoothstep(.14,.55,d))*smoothstep(box*.5,box*.36,length(p-uEye)); vec4 sk=skyAt(p); vec2 sv=textureLod(uSunV,vec3(ground(p.xz),(p.y+1.)/18.),0.).rg; float sun=mix(sv.r*sv.r,sv.g,w); vec3 V=normalize(p-uEye); float fw=pow(max(dot(V,uSun),0.),3.); vX=vec4(cr,pr,r3,f*.37);
  vec3 col=mote?sunC(0.)*sun*(.35+2.2*fw):sunC(w)*sun*(.34+.7*fw)+skyC(w)*(.42+.75*sk.a)+.05; col*=1.+cr*(flash*2.4*(.3+sun)); vC=vec4(col,clamp(fade,0.,1.)*g*show*(mote?.95:.96)); gl_Position=uP*vec4(vv,1.); if(vC.a<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
// Close to the eye a flake is a crystal: six arms, each the same as the others, no two flakes alike. Further off it is a soft tuft.
export const SNOW_FS = NOISE + `in vec2 vUV; in vec4 vC; in vec2 vK; flat in vec4 vX; out vec4 o;
float arm(vec2 p,vec2 a,vec2 b,float u,float v){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(u,v,t); }
vec2 star(vec2 p,float s){ float r=length(p), a=atan(p.y,p.x)+s*6.283, k=1.0471976, w=max(.040,.46/vX.y); float id=floor((a+k*.5)/k); a=abs(mod(a+k*.5,k)-k*.5); vec2 q=r*vec2(cos(a),sin(a)); float s2=fract(s*7.3), s3=fract(s*13.7), L=.52+.46*fract(sin(mod(id,6.)*12.9+s*78.)*437.5); float d=arm(q,vec2(0.),vec2(L,0.),w*1.2,w*.6); for(int i=0;i<3;i++){ float x=(.30+.20*float(i)+.06*s2)*L*1.15, l=(i==0?.20+.12*s3:i==1?.24+.10*s2:.13)*L; d=min(d,arm(q,vec2(x,0.),vec2(x+l*.5,l*.866),w*.9,w*.4)); } return vec2(d,r-.16); }
vec2 crystal(vec2 p,float s){ vec2 k=star(p*1.05,s); for(int i=1;i<3;i++){ float t=fract(s*(17.3+float(i)*9.1)), z=1.55+t*.9; vec2 o=.40*vec2(cos(t*40.+float(i)*2.4),sin(t*40.+float(i)*2.4)); vec2 b=star((p-o)*z,fract(t*5.7))/z; k=min(k,b); } return k; }
vec2 neat(vec2 p,float s){ float r=length(p), a=atan(p.y,p.x)+s*6.283, k=1.0471976, w=max(.030,.42/vX.y); a=abs(mod(a+k*.5,k)-k*.5); vec2 q=r*vec2(cos(a),sin(a)); float s2=fract(s*7.3), s3=fract(s*13.7), s4=fract(s*29.1), hx=dot(q,vec2(.866,.5));
  if(s4>.80){ float P=.70+.15*s2, rim=abs(hx-P*.866)-w*.8, rib=min(q.y-w*.6,abs(hx-P*.45)-w*.5); return vec2(min(rim,max(rib,hx-P*.866)),max(hx-P*.866,-1.)); }
  float d=arm(q,vec2(0.),vec2(.94,0.),w*1.3,w*.7); for(int i=0;i<4;i++){ float x=.27+.165*float(i)+.05*s2, l=i==0?.12+.18*s3:i==1?.20+.14*s2:i==2?.17+.08*s3:.09+.06*s4; d=min(d,arm(q,vec2(x,0.),vec2(x+l*.5,l*.866),w,w*.45)); } float core=.13+.09*s3; d=min(d,abs(hx-core)-w*.6); return vec2(d,hx-core); }
void main(){ vec2 q=vUV; q.x-=clamp(q.x,-(vK.x-1.),vK.x-1.); float r=length(q); if(r>1.) discard; vec2 dir=q/max(r,.001); float tuft=vX.y>1.6?1.+.42*(vn(dir*1.9+vX.w)-.5)+.25*(vn(q*4.+vX.w)-.5):1.; float m=1.-min(r*r*tuft*tuft,1.); m=m>0.?m*sqrt(m):0.; m*=.85+.3*vn(vUV*2.3+vK.y*50.); vec3 c=vC.rgb;
  if(vX.x>.004){ vec2 k=crystal(q,vX.z); float aa=1.7/vX.y, a=smoothstep(aa,-aa*.7,k.x), body=smoothstep(aa,-aa,k.y)*.42, halo=(1.-r)*(1.-r)*.10; float i=max(a,max(body,halo)); c*=.86+.34*a; m=mix(m,i,vX.x); }
  if(m<.004) discard; o=vec4(c,m*vC.a); }`;
export const TUFT_FS = NOISE + `in vec2 vUV; in vec4 vC; in vec2 vK; out vec4 o; void main(){ float r=length(vUV); float m=1.-r*r; m=m>0.?m*mix(sqrt(m),m,vK.x):0.; vec2 q=vUV+(vec2(vn(vUV*2.1+vK.y*31.),vn(vUV*2.1+vK.y*77.))-.5)*.22; float n=vn(q*1.3+vK.y*50.)*.44+vn(q*3.1+vK.y*90.)*.30+vn(q*8.7+vK.y*20.)*.16+vn(q*21.+vK.y*60.)*.10; m*=mix(.70+.6*vn(vUV*2.3+vK.y*50.),m*(.30+1.15*smoothstep(.22,.86,n)),vK.x); if(m<.004) discard; o=vec4(vC.rgb,min(m,1.)*vC.a); }`;
// What a touch shakes loose: snow from a tree, powder from the ground, dust from a dry path, seeds out of the grass. Each has a place, an age and a kind.
export const BURST_VS = BASE + `uniform sampler3D uSunV; uniform vec4 uBa[10],uBb[10]; uniform float uPx; out vec2 vUV; out vec4 vC; out vec2 vK;
void main(){ int id=gl_VertexID/6, k=gl_VertexID%6, N=300, e=id/N, j=id%N; vec4 A=uBa[e],B=uBb[e]; float i=float(j), f=i+B.w*171., t=A.w, soft=0.; vec3 r=vec3(h1(f*.017+.1),h1(f*.023+.3),h1(f*.031+.7)); float r4=h1(f*.041+.5), an=r.z*6.283, s=.01, al=0.; vec2 c=vec2(k==1||k==3||k==4?1:0,k==2||k==3||k==5?1:0)*2.-1.; vec3 p=A.xyz, col; { float lit=textureLod(uSunV,vec3(ground(p.xz),(p.y+1.+B.y*.6)/18.),0.).g; col=sunC(1.)*(.42+.60*lit)+skyC(1.)*1.75; } int kind=int(B.x+.5);
  if(kind==0){ float y=mix(.14,.96,pow(r.y,1.2)), R=B.z*(1.-y)*(.62+.52*sqrt(r.x))+.10; p+=vec3(cos(an)*R,B.y*y,sin(an)*R); t-=(1.-y)*.40+r4*.45; float g=B.y*y;
    if(j<84){ float q=max(t,0.); float d=min(1.25*q,g*.96); p.y-=d*(.7+.5*r4); p.xz+=WD*q*(.35+.5*r.x); s=.10+.40*sqrt(q)+.24*r4; al=smoothstep(0.,.30,t)*smoothstep(4.4,.7,t)*mix(.17,.32,r.x); soft=1.; c.y*=1.45; c.x+=c.y*.18*(r4-.5); }
    else if(j<206){ float q=max(t,0.), d=q<.55?4.2*q*q:1.27+4.3*(q-.55); s=.016+.095*r4*r4*r4; al=t<0.||d>g?0.:.97; p.y-=d; p.xz+=WD*q*.12; }
    else { float q=max(t,0.); float d=q<.6?1.4*q*q:.504+1.35*(q-.6); d*=.55+.6*r4; p.y-=min(d,g); p.xz+=WD*q*(.35+.6*r.x)+vec2(sin(q*2.+f),cos(q*1.7+f))*.10*q; s=.006+.014*r4*r4; al=t<0.?0.:smoothstep(0.,.15,t)*smoothstep(4.4,2.2,t)*.9; } }
  else if(kind<3){ float v=B.z*(.25+r.x), life=.45+.75*r4; float dr=(1.-exp(-t*2.6))/2.6; p+=vec3(cos(an)*v*dr*2.,0.,sin(an)*v*dr*2.); p.y+=B.y*(.35+r.y)*t-(kind==2?1.5:2.9)*t*t; bool big=j%5==0&&kind==1; s=big?.006+.012*r4:.020+.040*r4*r4+.10*t; soft=big?0.:1.; al=t<0.||p.y<A.y-.03?0.:(big?.9:smoothstep(life,life*.2,t)*(kind==2?.13:.30)); if(kind==2) col=vec3(.30,.22,.13)*(sunC(0.)*.35+skyC(0.)*.7); }
  else if(kind==3){ t-=r4*.9; p+=vec3((r.x-.5)*B.z,.04+.16*r.y,(r.z-.5)*B.z); float q=max(t,0.); p.y+=B.y*(1.-exp(-q*.55))*(.35+.9*r4); p.xz+=WD*q*(.10+.22*r.x)+vec2(sin(q*1.3+f),cos(q*1.1+f*1.7))*.16*min(q,1.); s=.0030+.0030*r.z; vec2 sv=textureLod(uSunV,vec3(ground(p.xz),(p.y+1.)/18.),0.).rg; float w=season(p,.5); col=(sunC(w)*(.12+1.1*mix(sv.r,sv.g,w))+skyC(w)*.55)*vec3(1.,.96,.84); al=t<0.?0.:smoothstep(0.,.5,t)*smoothstep(7.,4.2,t)*.95; }
  else if(kind==6){ // pollen shaken out of a spruce, gold where the sun finds it
    float y=mix(.10,.92,pow(r.y,1.1)), R=B.z*(1.-y)*(.45+.6*sqrt(r.x))+.12; p+=vec3(cos(an)*R,B.y*y,sin(an)*R); t-=r4*.55; float q=max(t,0.); bool w0=j<46; p.y-=q*(w0?.16:.26+.30*r.x); p.xz+=WD*q*(.30+.5*r.x)+vec2(sin(q*1.6+f),cos(q*1.3+f*1.7))*.13*min(q,1.5); vec2 sv=textureLod(uSunV,vec3(ground(p.xz),(p.y+1.)/18.),0.).rg; col=(sunC(0.)*(.14+1.25*sv.r)+skyC(0.)*.45)*vec3(1.,.80,.38); s=w0?.12+.26*sqrt(q)+.10*r4:.0055+.0080*r4*r4; soft=w0?1.:0.; al=t<0.?0.:smoothstep(0.,.25,t)*smoothstep(5.4,1.4,t)*(w0?.004+.030*sv.r:.95); }
  vec3 v=(uV*vec4(p,1.)).xyz; float dd=-v.z, S=max(s,uPx*dd*.7); if(soft>.5) al*=smoothstep(.0,.75,p.y-(texture(uWay,ground(p.xz)).a*12.-3.)+(kind==1||kind==2?.6:0.)); al*=min(1.,s*s/(S*S)*1.4); al*=(kind==0?smoothstep(1.0,2.6,dd)*mix(1.,smoothstep(.20,.055,s/dd),soft):smoothstep(.25,1.1,dd))*(1.-uHigh*.7); v.xy+=c*S; gl_Position=al<.004?vec4(2.,2.,2.,1.):uP*vec4(v,1.); vC=vec4(col,min(al,.95)); vUV=vec2(k==1||k==3||k==4?1:0,k==2||k==3||k==5?1:0)*2.-1.; vK=vec2(soft,r.x); }`;

// ---------- where a hand has been: strokes drawn from above into a map of the ground ----------
export const TOUCH_VS = `layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; out vec2 vP; flat out vec4 vA,vB; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1., d=aA.zw-aA.xy; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); vP=mix(aA.xy,aA.zw,c.x*.5+.5)+d*c.x*aB.x+vec2(-d.y,d.x)*c.y*aB.x; vA=aA; vB=aB; gl_Position=vec4((vP-vec2(${HAND[0]}.,${HAND[1]}.))/vec2(${HAND[2]}.,${HAND[3]}.)*2.-1.,0.,1.); }`;
export const TOUCH_FS = `in vec2 vP; flat in vec4 vA,vB; out vec4 o; void main(){ vec2 d=vA.zw-vA.xy; float t=clamp(dot(vP-vA.xy,d)/max(dot(d,d),1e-6),0.,1.), r=1.-length(vP-vA.xy-d*t)/vB.x; if(r<=0.) discard; o=vec4(vB.z>0.?r:0.,vB.y*smoothstep(0.,.55,r),vB.z*smoothstep(0.,.10,r),1.); }`;
export const FADE_FS = `uniform vec4 uC; out vec4 o; void main(){ o=uC; }`;

// ---------- small living and left-behind things ----------
export const BLOOM_VS = BASE + `uniform float uFarthest; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aC; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; uniform vec3 uHead; uniform float uKind,uUp; uniform vec4 uWave[4]; out vec3 vW,vN; out vec4 vSky; flat out float vP; out float vS;
void main(){ float g=clamp(iB.y*uUp*1.6-iB.w*.6*step(uUp,.9999),0.,1.)*step(.001,uUp); if(uUp>.9999) g=iB.y; float rn=iB.w, w=season(iA.xyz,.5), sn=snowOf(w), fall=turnOf(w); float open=smoothstep(.45,1.,g), up=smoothstep(0.,.75,g), lay=step(1.5,iB.z), wide=max(iB.z-4.,0.); vec3 p=aP; if(aC.y>.5) p=mix(uHead,p,open); if(wide>0.) p=aC.y>.5?uHead+(p-uHead)*vec3(1.+1.7*wide,1.-.3*wide,1.+1.7*wide):vec3(p.x*(1.-.45*wide),p.y,p.z*(1.-.45*wide)); /* seen from high up, a flower is its blossom */ if(aC.y>.5){ float cl=max(uKind>.5?fall:.10,(1.-open)*.8); p.xz=mix(p.xz,uHead.xz+(p.xz-uHead.xz)*.30,cl); p.y+=length(aP.xz-uHead.xz)*cl*.9; } p.y*=up; float c=cos(iB.x),s=sin(iB.x); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); if(lay>.5){ float T=(iB.z>3.9?0.:iB.z-2.)*1.5708, ct=cos(T), st=sin(T); p=vec3(p.x,p.y*ct-p.z*st,p.y*st+p.z*ct); } float z=iA.w*(lay>.5?1.:uKind>.5?1.-sn:smoothstep(.62,.9,sn))*smoothstep(uFarthest,uFarthest*.82,distance(uEye,iA.xyz)); p=R*p*z; vec3 b=iA.xyz; if(uKind<.5&&lay<.5) b.y+=liftAt(b.xz,w)*.94; float y=p.y, gu=gustAt(b.xz); p.xz+=WD*y*(gu*.42+.10*sin(uTime*(1.4+rn)+rn*20.)*(.3+gu))*(1.-lay*.75); float pc=(1.-lay)*parted(b.xz)*(uKind>.5?1.:.4); p.xz+=aside(b.xz,pc)*y*pc*.8; p.y-=y*pc*.35; if(uKind>.5) p.y-=y*fall*.35;
  for(int i=0;i<4;i++) if(uWave[i].w>0.){ vec2 q=b.xz-uWave[i].xy; float l=length(q), t=uWave[i].z; p.xz+=q/max(l,.05)*y*exp(-pow((l-t*1.9)*2.6,2.))*exp(-t*1.1)*uWave[i].w*.9; }
  vW=b+p; vN=R*aN; vP=aC.x+.4*wide; vS=w; vSky=skyAt(vW); gl_Position=z<=.001||g<=.001?vec4(2.,2.,2.,1.):uVP*vec4(vW,1.); }`;
export const BLOOM_FS = BASE + LIGHT + `in vec3 vW,vN; in vec4 vSky; flat in float vP; in float vS; out vec4 o; void main(){ vec3 V=normalize(uEye-vW),N=normalize(vN); if(dot(N,V)<0.) N=-N; int m=int(vP+.5); vec3 c=m==0?vec3(.085,.15,.045)*mix(vec3(1.),uGreen,.5):m==1?mix(vec3(.40,.31,.98),vec3(.66,.56,1.),pow(1.-abs(dot(N,V)),2.)*.7):m==2?vec3(.78,.48,.04):vec3(.16,.32,.08); if(m==1) c=mix(c,vec3(.30,.10,.95),clamp((vP-1.)*2.5,0.,1.)); float w=vS, fall=turnOf(w); if(m!=3) c=mix(c,vec3(.22,.15,.08),fall*(1.-step(.8,snowOf(w)))*.8); float sun=sunAt(vW,w,.8); vec3 S=sunC(w); float nl=dot(N,uSun); vec3 col=c*(S*sun*(max(nl,0.)*.8+.2)/3.14159*1.25+amb(vSky,normalize(N+vec3(0.,.5,0.)),w))+c*vec3(1.1,1.1,.85)*S*sun*(max(-nl,0.)*.45+pow(max(dot(-V,uSun),0.),4.)*.6)*.35; o=vec4(air(col,vW),1.); }`;
export const BIRD_VS = BASE + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aW; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; out vec3 vW,vN; out vec4 vSky; out float vT;
void main(){ vec3 p=aP,n=aN; float t=abs(aW); if(t>.001){ float s=sign(aW), a=iB.z*(.55+.6*t), b=a*.75-.25*(1.-t); float l=p.x*s; p.x=s*l*cos(b); p.y+=l*sin(b); p.z-=t*t*.10*(1.-iB.z*.4); n=vec3(-sin(b)*s*n.y,cos(b)*n.y,n.z); } float cr=cos(iB.w),sr=sin(iB.w); p.xy=vec2(p.x*cr-p.y*sr,p.x*sr+p.y*cr); float cp=cos(iB.y),sp=sin(iB.y); p.yz=vec2(p.y*cp+p.z*sp,-p.y*sp+p.z*cp); float c=cos(iB.x),s=sin(iB.x); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vW=iA.xyz+R*p*iA.w; vN=R*n; vT=t; vSky=skyAt(vW); gl_Position=iA.w<=0.?vec4(2.,2.,2.,1.):uVP*vec4(vW,1.); }`;
export const BIRD_FS = BASE + LIGHT + `in vec3 vW,vN; in vec4 vSky; in float vT; out vec4 o; void main(){ vec3 V=normalize(uEye-vW),N=normalize(vN); if(dot(N,V)<0.) N=-N; float w=season(vW,.5), sun=sunAt(vW,w,2.); vec3 c=mix(vec3(.050,.046,.050),vec3(.10,.085,.075),vT*.6); vec3 S=sunC(w); float nl=dot(N,uSun); o=vec4(air(c*(S*sun*max(nl,0.)/3.14+amb(vSky,N,w))+S*sun*spec(N,V,.45)*.25+c*S*sun*max(-nl,0.)*vT*.35,vW),1.); }`;
export const CLOTH_VS = BASE + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; out vec3 vW,vN; out vec2 vUV; out vec4 vSky; void main(){ vW=aP; vN=aN; vUV=aU;
#ifndef DEPTH
  vSky=skyAt(aP);
#endif
  gl_Position=uVP*vec4(aP,1.); }`;
// knitted wool: rows of little V-shaped stitches, a pale band near each end, loose threads along the edge
export const CLOTH_FS = BASE + LIGHT + `uniform vec3 uWool; uniform float uLong; in vec3 vW,vN; in vec2 vUV; in vec4 vSky; out vec4 o;
float knit(vec2 u){ vec2 g=u*vec2(26.,118.); g.y+=abs(fract(g.x)-.5)*1.5; vec2 f=fract(g)-.5; f.x=abs(f.x)-.25; return exp(-f.x*f.x*30.)*(1.-pow(abs(f.y)*2.,2.6)*.75); }
void main(){ vec3 V=normalize(uEye-vW), G=normalize(vN); if(dot(G,V)<0.) G=-G; float v=vUV.y, end=min(v,uLong-v); if(end<.035){ float th=abs(fract(vUV.x*30.)-.5); if(th>.30-.25*(vn(vec2(floor(vUV.x*30.),3.))*.6)*smoothstep(.035,.0,end)) discard; }
  float h=knit(vUV), e=.0022, hx=knit(vUV+vec2(e*3.,0.))-h, hy=knit(vUV+vec2(0.,e))-h; vec3 dp=dFdx(vW),dq=dFdy(vW); vec2 a=dFdx(vUV),b=dFdy(vUV); vec3 r1=cross(dq,G),r2=cross(G,dp); vec3 T=normalize(r1*a.x+r2*b.x+1e-6),B=normalize(r1*a.y+r2*b.y+1e-6); float fine=smoothstep(3.2,1.2,length(fwidth(vUV)*vec2(26.,118.))); vec3 N=normalize(G-(T*hx+B*hy)*.9*fine); float band=smoothstep(.004,.0,abs(end-.095)-.016)+smoothstep(.002,.0,abs(end-.128)-.005);
  vec3 c=mix(uWool,vec3(.72,.66,.56),clamp(band,0.,1.))*(mix(.72,.35+.75*h,fine)); float w=season(vW,.5), sn=snowOf(w), sun=sunAt(vW+G*.02,w,1.); vec3 S=sunC(w); float nl=dot(N,uSun), rim=pow(1.-max(dot(G,V),0.),3.); vec3 E=amb(vSky,N,w); vec3 col=c*(S*sun*(max(nl,0.)*.8+.2*smoothstep(-.6,.8,nl))/3.14159*1.3+E)+c*(E+S*sun*.25)*rim*.7; float on=smoothstep(.45,.85,G.y+(vn(vW.xz*60.)-.5)*.6)*sn; col=mix(col,snowLit(G,V,vW,sun,vSky,w,1.),on*.9); o=vec4(air(col,vW),1.); }`;
// Two people as the sun would see them. They are only ever drawn into the shadow.
export const FOLK_VS = `layout(location=0) in vec4 aP; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; uniform mat4 uVP,uModel; void main(){ vec3 d=iB.xyz-iA.xyz; float l=length(d); vec3 y=l>1e-4?d/l:vec3(0.,1.,0.), x=normalize(abs(y.y)>.9?cross(y,vec3(1.,0.,0.)):cross(y,vec3(0.,1.,0.))), z=cross(x,y); float r=mix(iA.w,iB.w,aP.w); vec3 p=mix(iA.xyz,iB.xyz,aP.w)+(x*aP.x+y*aP.y+z*aP.z)*r; gl_Position=r<=.0005?vec4(2.,2.,2.,1.):uVP*uModel*vec4(p,1.); }`;
// somebody who is going away: fewer and fewer grains of them stop the light
export const FOLK_FS = `uniform float uSolid; void main(){ if(uSolid<.995&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>uSolid) discard; }`;
// Snow knocked off the seat and the ropes, and the powder that slides from a bough when the wind takes it.
export const PUFF_VS = BASE + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; out vec2 vUV; out vec4 vC; out vec2 vK; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 v=(uV*vec4(aP.xyz,1.)).xyz; v.xy+=c*aP.w; gl_Position=uP*vec4(v,1.); vC=vec4((sunC(1.)*.4+skyC(1.)*.8)*aC.rgb,aC.a); vUV=c; vK=vec2(smoothstep(.010,.022,aP.w),fract(aP.w*913.)); }`;
export const DUST_VS = BASE + `uniform sampler2D uPlumes; uniform float uPlumeN; out vec2 vUV; out vec4 vC; out vec2 vK;
void main(){ int id=gl_VertexID/6, k=gl_VertexID%6, N=70; int e=id/N; float i=float(id%N), f=float(id); vec2 c=vec2(k==1||k==3||k==4?1:0,k==2||k==3||k==5?1:0)*2.-1.; float per=7.+5.*h1(float(e)+.3), T=uTime/per+h1(float(e)*3.1), ep=floor(T), t=fract(T)*per; int n=int(uPlumeN); int pick=int(h1(ep*1.37+float(e)*7.7)*uPlumeN); vec4 a=texelFetch(uPlumes,ivec2(min(pick,n-1),0),0); float d0=h1(i*.71+ep)*1.1; t-=d0; float life=2.6+h1(f*.13)*1.6; vec3 r=vec3(h1(f*.017),h1(f*.023+.3),h1(f*.031+.7));
  vec3 p=a.xyz+(r-.5)*vec3(1.5,.5,1.5); float fall=t<.6?1.4*t*t:.504+1.35*(t-.6); p.y-=max(fall,0.)*(.55+.6*r.y); p.xz+=WD*max(t,0.)*(.35+.6*r.x)+vec2(sin(t*2.+f),cos(t*1.7+f))*.10*t; float w=season(a.xyz,.5); float s=.010+.050*r.z*r.z+.045*max(t,0.); float al=t<0.?0.:smoothstep(0.,.15,t)*smoothstep(life,life*.35,t)*.30*(.012/(s*s+.006)); vec3 v=(uV*vec4(p,1.)).xyz; float dd=-v.z; v.xy+=c*s; al*=smoothstep(.93,1.,w)*smoothstep(.8,2.4,dd)*(1.-uHigh); gl_Position=al<.004?vec4(2.,2.,2.,1.):uP*vec4(v,1.); vC=vec4(sunC(1.)*.42+skyC(1.)*.75,min(al,.55)); vUV=c; vK=vec2(1.,r.x); }`;
// Leaves letting go: each has a home in a crown and a place on the ground, and winter carries it from one to the other. Go back, and it rises again.
const TUMBLE = `mat3 spin(vec3 k,float a){ float c=cos(a),s=sin(a),t=1.-c; return mat3(t*k.x*k.x+c,t*k.x*k.y+s*k.z,t*k.x*k.z-s*k.y,t*k.x*k.y-s*k.z,t*k.y*k.y+c,t*k.y*k.z+s*k.x,t*k.x*k.z+s*k.y,t*k.y*k.z-s*k.x,t*k.z*k.z+c); }`;
export const LEAF_VS = BASE + TUMBLE + `layout(location=0) in vec4 iA; layout(location=1) in vec4 iB; uniform float uBlow; uniform vec4 uBa[10],uBb[10]; out vec2 vUV; out vec3 vW,vN; out vec4 vSky; flat out vec3 vF;
void main(){ vec2 g=vec2(gl_VertexID&1,gl_VertexID>>1); vec3 p; float w,r,oak,show=1.,t=.5; vec3 ax; float an;
  if(uBlow<.5){ r=iA.w; oak=iB.w; w=season(iA.xyz,r); float a0=.08+.30*r; t=clamp((w-a0)/(.34+.30*fract(r*13.)),0.,1.); show=smoothstep(0.,.03,t); float e=t*t*(3.-2.*t)*.5+t*.5; p=mix(iA.xyz,iB.xyz,e); float s=sin(t*3.14159); p.xz+=vec2(sin(t*(9.+r*7.)+r*40.),cos(t*(8.+r*6.)+r*70.))*.55*s+vec2(sin(uTime*1.3+r*50.),cos(uTime*1.1+r*80.))*.10*s; float lie=smoothstep(.93,1.,t); show*=1.-lie*smoothstep(.55,.8,w); ax=normalize(vec3(fract(r*17.)-.5,.35,fract(r*29.)-.5)); an=(t*(14.+10.*r)+uTime*1.6*s)*(1.-lie)+r*6.; ax=mix(ax,vec3(0.,1.,0.),lie); p.y+=.015*lie+liftAt(p.xz,w)*lie; }
  else if(uBlow>1.5){ int e=gl_InstanceID/64; vec4 A=uBa[e],B=uBb[e]; float f=float(gl_InstanceID)+B.w*57.; vec3 h=vec3(h1(f*.013+.1),h1(f*.017+.4),h1(f*.019+.7)); r=h1(f*.023+.9); oak=B.x>4.5?1.:0.; float an2=h.x*6.283, R=B.z*(.3+.7*sqrt(h.y)); vec3 st=A.xyz+vec3(cos(an2)*R,B.y*mix(.42,.96,h.z),sin(an2)*R); w=season(st,.5); float T=A.w-r*1.3; float fall=(T<.4?T*T*1.2:.19+(T-.4)*(.75+.5*h.y)); p=st+vec3(WD.x*T*.45+sin(T*2.6+f)*.32,-fall,WD.y*T*.45+cos(T*2.2+f*1.7)*.32); float g0=texture(uWay,ground(p.xz)).a*12.-3.+liftAt(p.xz,w); float lie=step(p.y,g0+.02); p.y=max(p.y,g0+.02); show=B.x<3.5||T<0.||gl_InstanceID%64>=int(mix(16.,64.,smoothstep(.03,.2,w))*(1.-smoothstep(.55,.8,w)))?0.:smoothstep(0.,.12,T)*smoothstep(9.,7.,T); ax=normalize(mix(vec3(h.x-.5,.35,h.z-.5),vec3(0.,1.,0.),lie)); an=T*(3.+4.*r)*(1.-lie)+f; }
  else { float f=float(gl_InstanceID); vec3 h=vec3(h1(f*.013+.1),h1(f*.017+.4),h1(f*.019+.7)); r=h1(f*.023+.9); oak=step(.55,h1(f*.029)); float box=11.; p=h*box+vec3(WD.x*3.1,-.62,WD.y*3.1)*uTime*(.55+.8*r)*(.6+.4*uGust)+vec3(sin(uTime*1.1+f),sin(uTime*1.7+f*2.)*.7,cos(uTime*.9+f*1.3))*.5; p=uEye+mod(p-uEye,box)-box*.5; w=season(p,.5); show=smoothstep(.06,.20,w)*(1.-smoothstep(.42,.70,w))*smoothstep(5.5,3.9,length(p-uEye))*smoothstep(.5,1.4,length(p-uEye)); ax=normalize(vec3(h.x-.5,.3,h.z-.5)); an=uTime*(2.+4.*r)+f; }
  float L=(oak>.5?.095:.052)*(.8+.5*fract(r*7.))*show; mat3 M=spin(normalize(ax),an); vec3 q=vec3((g.x-.5)*L*.82,(g.x-.5)*(g.x-.5)*L*.5,(g.y-.5)*L); p+=M*q; vN=M*vec3(0.,1.,0.); vW=p; vF=vec3(r,w,t); vUV=(vec2(oak>.5?3.:2.,3.)+g*.985+.0075)*.25; vSky=skyAt(p); gl_Position=show<=.001?vec4(2.,2.,2.,1.):uVP*vec4(p,1.); }`;
export const LEAF_FS = BASE + LIGHT + `uniform sampler2D uLeafA,uLeafB; in vec2 vUV; in vec3 vW,vN; in vec4 vSky; flat in vec3 vF; out vec4 o; void main(){ vec4 A=texture(uLeafA,vUV); float a=(A.a-.5)/max(fwidth(A.a),.0001)+.5; if(a<.06) discard; vec3 V=normalize(uEye-vW),N=normalize(vN); if(dot(N,V)<0.) N=-N; float r=vF.x; vec3 c=A.rgb/max(A.a,.002); c*=c; float lum=dot(c,vec3(.3,.6,.1)); vec3 y=mix(mix(vec3(.50,.31,.035),vec3(.52,.165,.020),smoothstep(.3,.8,fract(r*11.)))*uAutumn,vec3(.20,.105,.045),step(.78,fract(r*5.))); c=mix(vec3(.10,.17,.022)*uGreen*(.7+.6*r),y,smoothstep(.02,.16,vF.y))*lum*8.; float w=vF.y, sun=sunAt(vW,w,1.2); vec3 S=sunC(w); float nl=dot(N,uSun); vec3 col=c*(S*sun*max(nl,0.)/3.14159*1.3+amb(vSky,N,w))+c*vec3(1.6,1.3,.6)*S*sun*(max(-nl,0.)*.35+pow(max(dot(-V,uSun),0.),4.)*.6)*.5; o=vec4(air(col,vW),min(a,1.)); }`;

// The title, written with one flat brush, standing among the trees.
export const LETTER_VS = BASE + `layout(location=0) in vec4 aP; uniform vec4 uAt; uniform float uTurn; out vec2 vU; out vec3 vW; void main(){ vec3 p=vec3(aP.xy*uAt.w,0.); p=vec3(p.x*cos(uTurn),p.y,-p.x*sin(uTurn))+uAt.xyz; vU=aP.zw; vW=p; gl_Position=uVP*vec4(p,1.); }`;
export const LETTER_FS = BASE + LIGHT + `uniform sampler2D uTitle; uniform float uWrite,uGone,uShine; in vec2 vU; in vec3 vW; out vec4 o; void main(){ float a=texture(uTitle,vU).r; if(a<.004) discard; float g=fb(vW.xy*.8+3.); /* it comes the way light comes through leaves, and goes the way breath goes */ a*=smoothstep(0.,.34,uWrite*1.36-vU.x-(g-.5)*.30); a*=1.-smoothstep(0.,.55,uGone*1.6-vU.x*.55-g*.5); if(a<.004) discard; float sun=sunAt(vW,0.,3.); o=vec4(vec3(2.30,2.18,1.98)*uShine*(.88+.30*sun),a); }`;

// ---------- the lens ----------
export const DOWN_FS = `uniform sampler2D uTexA; uniform float uFirst; in vec2 vUV; out vec4 o; vec3 g(vec2 d){ vec3 c=min(texture(uTexA,vUV+d/vec2(textureSize(uTexA,0))).rgb,vec3(24.)); return c; } void main(){ vec3 c=g(vec2(0))*.25+(g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.125+(g(vec2(-2,0))+g(vec2(2,0))+g(vec2(0,-2))+g(vec2(0,2)))*.0625; if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,2.6,l)*.85+.15; } o=vec4(c,1.); }`;
export const UP_FS = `uniform sampler2D uTexA; uniform float uMix; in vec2 vUV; out vec4 o; void main(){ vec2 e=1./vec2(textureSize(uTexA,0)); vec3 c=vec3(0.); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++) c+=texture(uTexA,vUV+vec2(x,y)*e).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.,uMix); }`;
// what is far from the point of focus goes soft, the way it does through glass
export const BLUR_FS = `uniform sampler2D uTexA,uDepth; uniform vec4 uLens; in vec2 vUV; out vec4 o; float dist(vec2 u){ float z=texture(uDepth,u).r*2.-1.; return 2.*uLens.x*uLens.y/(uLens.y+uLens.x-z*(uLens.y-uLens.x)); } float coc(float d){ return clamp((1./uLens.z-1./d)*uLens.w,-1.,1.); }
void main(){ vec2 px=1./vec2(textureSize(uTexA,0)); float d=dist(vUV), c=coc(d); vec3 s=min(texture(uTexA,vUV).rgb,vec3(12.)); float W=1., near=max(-c,0.); float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283; float R=9.; for(int i=0;i<26;i++){ float r=sqrt((float(i)+.5)/26.), t=a+float(i)*2.39996; vec2 k=vec2(cos(t),sin(t))*r*R; vec2 u=vUV+k*px; float dd=dist(u), cc=coc(dd), size=dd>d+.4?min(abs(cc),abs(c)+.02):abs(cc); float m=smoothstep(r-.12,r+.10,size); if(cc<0.) near=max(near,m*-cc); s+=min(texture(uTexA,u).rgb,vec3(12.))*m; W+=m; } o=vec4(s/W,clamp(max(abs(c),near)*1.6,0.,1.)); }`;
const GRADE = `uniform vec2 uRes; uniform float uMood,uDim,uOpen,uExp,uGrad,uSat,uCon,uEdge; uniform vec4 uBurn[2]; uniform vec2 uBurnK;
float burn(vec2 u,vec4 b){ vec2 d=(u-b.xy)/max(b.zw,vec2(1e-4)); return exp(-pow(dot(d,d),1.5)*.62); }
vec3 agx(vec3 v){ const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); v=m*v; v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.); vec3 a=v*v,b=a*a; return 15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232; }
vec3 out_(vec3 v){ const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return m*v; }
vec3 grade(vec3 c,vec2 u){ c*=uExp*mix(.0,1.,smoothstep(0.,.55,uOpen)); vec2 q=(u-.5)*vec2(min(uRes.x/uRes.y,1.6)*.75,1.); c*=1.-uEdge*smoothstep(.18,.85,dot(q,q)*1.9); c*=1.-uGrad*smoothstep(.42,.72,u.y); c*=(1.-uBurnK.x*burn(u,uBurn[0]))*(1.-uBurnK.y*burn(u,uBurn[1])); c=agx(c); // the last step is a graduated filter: a darker sky behind the title
  float l=dot(c,vec3(.2126,.7152,.0722)); vec3 slope=mix(vec3(1.02,1.01,.985),vec3(.99,1.,1.03),uMood); c=pow(max(c*slope,0.),vec3(mix(1.28,1.38,uMood)*uCon)); l=dot(c,vec3(.2126,.7152,.0722)); c=l+mix(1.20,1.16,uMood)*uSat*(c-l); return clamp(out_(c),0.,1.); }`;
export const POST_FS = NOISE + GRADE + `uniform sampler2D uTexA,uTexB,uTexC; uniform float uTime,uSoftOn,uSharp,uGlow,uGrain; uniform vec2 uFrom; in vec2 vUV; out vec4 o;
#ifdef GATHER
#define small(v) (v)
// a picture finer than the screen is fitted to the screen's own points here, because the browser would blur it
vec3 fit(vec2 u){ vec2 p=u*uFrom, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2, m=(c+w2/w)/uFrom, a=(c-1.)/uFrom, b=(c+2.)/uFrom; vec4 s=vec4(texture(uTexA,vec2(m.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture(uTexA,vec2(a.x,m.y)).rgb,1.)*w0.x*w.y+vec4(texture(uTexA,m).rgb,1.)*w.x*w.y+vec4(texture(uTexA,vec2(b.x,m.y)).rgb,1.)*w3.x*w.y+vec4(texture(uTexA,vec2(m.x,b.y)).rgb,1.)*w.x*w3.y; return max(s.rgb/s.a,0.); }
#else
#define small(v) ((v)/(1.+(v)))
#endif
void main(){ vec2 u=vUV; vec3 c=texture(uTexA,u).rgb; vec2 px=1./uRes;
#ifdef GATHER
  if(uFrom.x>uRes.x*1.02) c=fit(u);
#endif
  { vec3 A=texture(uTexA,u+vec2(px.x,0.)).rgb,B=texture(uTexA,u-vec2(px.x,0.)).rgb,C=texture(uTexA,u+vec2(0.,px.y)).rgb,D=texture(uTexA,u-vec2(0.,px.y)).rgb; vec3 m=small(c), a=small(A),b=small(B),e=small(C),f=small(D), lo=min(m,min(min(a,b),min(e,f))), hi=max(m,max(max(a,b),max(e,f))); vec3 k=clamp(m+(m*4.-a-b-e-f)*.25*uSharp,mix(lo,vec3(0.),.18),mix(hi,vec3(.985),.10)); c=k/(1.-min(k,.985)); } if(uSoftOn>.5){ vec4 b=(texture(uTexC,u+px*vec2(1.6,.6))+texture(uTexC,u+px*vec2(-.6,1.6))+texture(uTexC,u+px*vec2(-1.6,-.6))+texture(uTexC,u+px*vec2(.6,-1.6)))*.25; c=mix(c,b.rgb,smoothstep(.10,.45,b.a)); }
  vec3 bl=texture(uTexB,u).rgb; c=c*.93+bl*mix(.070,.075,uMood)*uGlow; c=grade(c,u); float l=dot(c,vec3(.2126,.7152,.0722)); float g=h2(gl_FragCoord.xy+fract(uTime)*vec2(61.,37.))-.5; c+=g*uGrain*(1.-.6*l); c*=1.-uDim; o=vec4(c,1.); }`;

// ---------- one picture, gathered from many frames ----------
// Every frame looks through a slightly different part of each pixel. What was seen before is carried along with the camera, and trusted only as far as it still agrees with what is seen now.
// First, at the small size: how far away the nearest thing is, and how much the colours around each point differ.
export const AROUND_FS = `uniform sampler2D uTexA,uDepth; uniform mat4 uP; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ ivec2 c0=ivec2(gl_FragCoord.xy), top=textureSize(uTexA,0)-1; vec3 m=vec3(0.),me; float l2=0.,l1=0.,z=1.;
  for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ ivec2 i=clamp(c0+ivec2(x,y),ivec2(0),top); vec3 c=texelFetch(uTexA,i,0).rgb; c=c/(1.+c); if(x==0&&y==0) me=c; m+=c; float l=dot(c,vec3(.3,.6,.1)); l1+=l; l2+=l*l; if((x==0)==(y==0)) z=min(z,texelFetch(uDepth,i,0).r); }
  o0=vec4(me,uP[3][2]/(z*2.-1.+uP[2][2])); o1=vec4(m/9.,sqrt(max(l2/9.-l1*l1/81.,0.))); }`;
export const GATHER_FS = `uniform sampler2D uTexA,uTexB,uTexC; uniform mat4 uV,uP,uVPp; uniform vec3 uEye; uniform vec2 uJ,uIn,uRes; uniform float uKeep; in vec2 vUV; out vec4 o;
vec3 past(vec2 u){ vec2 p=u*uRes, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2, m=(c+w2/w)/uRes, a=(c-1.)/uRes, b=(c+2.)/uRes; vec4 s=vec4(texture(uTexC,vec2(m.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture(uTexC,vec2(a.x,m.y)).rgb,1.)*w0.x*w.y+vec4(texture(uTexC,m).rgb,1.)*w.x*w.y+vec4(texture(uTexC,vec2(b.x,m.y)).rgb,1.)*w3.x*w.y+vec4(texture(uTexC,vec2(m.x,b.y)).rgb,1.)*w.x*w3.y; return max(s.rgb/s.a,0.); }
void main(){ vec2 S=vUV*uIn+uJ, su=S/uIn, n=vUV*2.-1., d=fract(S)-.5; vec3 now=texture(uTexA,su).rgb; float vz=-texelFetch(uTexA,clamp(ivec2(floor(S)),ivec2(0),ivec2(uIn)-1),0).a;
  vec3 at=transpose(mat3(uV))*vec3(n*-vz/vec2(uP[0][0],uP[1][1]),vz)+uEye; vec4 q=uVPp*vec4(at,1.); vec2 u=q.xy/q.w*.5+.5; float went=length((u-vUV)*uRes);
  if(uKeep>1.5){ o=vec4(mix(texture(uTexC,vUV).rgb,now,1./(uKeep-1.)),1.); return; } // nothing moves: a plain average, sharper with every picture
  if(uKeep<.5||q.w<=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.){ o=vec4(now,1.); return; }
  vec4 m=texture(uTexB,su); vec3 h=went<.02?texture(uTexC,vUV).rgb:past(u), t=vec3(m.a*mix(1.5,.7,min(went/5.,1.))+.002), g=clamp(h,m.rgb-t,m.rgb+t); // the faster the view moves, the less the past is believed
  float k=uRes.x/uIn.x, a=mix(.035,.14,exp(-dot(d,d)*k*k*.9)); a=min(.5,a+min(went,12.)*.022+.12*smoothstep(.02,.25,length(h-g))); o=vec4(mix(g,now,a),1.); }`;
// The snow falls too fast to be gathered, so there it is laid over the finished picture.
export const SNOW_LATE_FS = SNOW_FS.replace(NOISE, () => NOISE + GRADE + 'uniform sampler2D uDepth;').replace('void main(){', () => 'void main(){ vec2 here=gl_FragCoord.xy/uRes; if(gl_FragCoord.z>texture(uDepth,here).r) discard;').replace('o=vec4(c,m*vC.a);', () => 'o=vec4(grade(c*.93,here)*(1.-uDim),m*vC.a);');
