import * as THREE from 'three';
import { plaster, clamp, lerp } from './kit.js';
import { R } from './path.js';

const n3 = (x, y, z) => { const h = (i, j, k) => { let s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), L = (p, q, t) => p + (q - p) * t; return L(L(L(h(X, Y, Z), h(X + 1, Y, Z), a), L(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), a), b), L(L(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), a), L(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), a), b), c); };

export function lumpGeometry(r = R, detail = 22, seed = 0, squash = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, lump = new Float32Array(p.count * 3), v = new THREE.Vector3();
  const flats = Array.from({ length: 7 }, (_, i) => new THREE.Vector3(Math.sin(i * 2.4 + seed), Math.cos(i * 1.7 + seed * 2), Math.sin(i * 3.1 + 1 + seed)).normalize());
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let d = 1 + (n3(v.x * 1.7 + 5 + seed, v.y * 1.7 + 9, v.z * 1.7 + 3) - .5) * .5 + (n3(v.x * 5 + 2, v.y * 5 + seed, v.z * 5) - .5) * .1;
    for (const f of flats) { const c = v.dot(f) * d; if (c > .84) d *= lerp(1, .84 / c, .8); }     // thumb-pressed flats
    lump[i * 3] = v.x * d * r; lump[i * 3 + 1] = v.y * d * r * squash; lump[i * 3 + 2] = v.z * d * r;
  }
  const tmp = new THREE.BufferGeometry(); tmp.setAttribute('position', new THREE.BufferAttribute(lump, 3));
  // smooth normals across shared positions
  const acc = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromArray(lump, i * 3); b.fromArray(lump, i * 3 + 3); c.fromArray(lump, i * 3 + 6); b.sub(a); c.sub(a); b.cross(c); for (let k = 0; k < 3; k++) { const q = key(i + k), e = acc.get(q); if (e) e.add(b); else acc.set(q, b.clone()); } }
  const ln = new Float32Array(lump.length), sn = new Float32Array(lump.length);
  for (let i = 0; i < p.count; i++) { a.copy(acc.get(key(i))).normalize().toArray(ln, i * 3); v.fromBufferAttribute(p, i).normalize().toArray(sn, i * 3); }
  return { sphere: g, lump, ln, sn };
}

export class HeroBall {
  constructor(scene, renderer) {
    this.group = new THREE.Group(); scene.add(this.group);
    const { sphere, lump, ln, sn } = lumpGeometry();
    sphere.setAttribute('normal', new THREE.BufferAttribute(sn, 3)); sphere.deleteAttribute('uv');
    sphere.morphAttributes.position = [new THREE.BufferAttribute(lump, 3)]; sphere.morphAttributes.normal = [new THREE.BufferAttribute(ln, 3)];
    this.lines = { value: 0 };
    const mat = plaster('#e9e0d6', { grain: 1.5, sheen: true }); const base = mat.onBeforeCompile;
    mat.onBeforeCompile = s => { base(s); s.uniforms.uLines = this.lines;
      s.vertexShader = s.vertexShader.replace('varying vec3 vWp;', 'varying vec3 vWp; varying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position;');
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vWp;', 'varying vec3 vWp; varying vec3 vLp; uniform float uLines;').replace('#include <roughnessmap_fragment>', `
        vec3 q = normalize(vLp); float w = .012, L = 0.;
        L = max(L, (1. - smoothstep(w, w*2., abs(q.z))) * step(atan(q.y, q.x) / 6.2832 + .5, uLines * 1.6));
        L = max(L, (1. - smoothstep(w, w*2., abs(q.x))) * step(atan(q.z, q.y) / 6.2832 + .5, uLines * 1.6 - .3));
        L = max(L, (1. - smoothstep(w, w*2., abs(q.y))) * step(atan(q.x, q.z) / 6.2832 + .5, uLines * 1.6 - .6));
        L = max(L, (1. - smoothstep(w*.7, w*1.5, abs(q.y - .5))) * step(atan(q.x, q.z) / 6.2832 + .5, uLines * 1.6 - .6) * .8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .2, .06), L * .85);
        #include <roughnessmap_fragment>`); };
    this.lump = new THREE.Mesh(sphere, mat); this.lump.morphTargetInfluences = [1]; this.lump.castShadow = this.lump.receiveShadow = true; this.group.add(this.lump);

    // chrome: a true mirror fed by a live cube capture of the room it is in (one face per frame)
    this.rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cube = new THREE.CubeCamera(.3, 60, this.rt); scene.add(this.cube); this.face = 0;
    this.chromeMat = new THREE.ShaderMaterial({
      uniforms: { uEnv: { value: this.rt.texture }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#fff') }, uTint: { value: new THREE.Color('#ffffff') } },
      vertexShader: `varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform samplerCube uEnv; uniform vec3 uSun, uSunCol, uTint; varying vec3 vN, vW;
        void main(){ vec3 n = normalize(vN), v = normalize(vW - cameraPosition), r = reflect(v, n);
          vec3 c = textureLod(uEnv, vec3(-r.x, r.y, r.z), .4).rgb;
          float f = pow(1. - max(dot(-v, n), 0.), 4.);
          c = mix(c * uTint * .92, c * 1.08 + .04, f);
          c = mix(c, c * c * 1.25, .35);                                   // polished metal has more contrast than its room
          float s = max(dot(r, uSun), 0.); c += uSunCol * (pow(s, 900.) * 9. + pow(s, 60.) * .35);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    // what a photographer would put in front of a chrome ball: a soft room and two tall windows. Only the ball's own camera sees it.
    this.room = { value: new THREE.Color('#fff') };
    this.studio = new THREE.Mesh(new THREE.SphereGeometry(26, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uRoom: this.room }, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.); }', fragmentShader: `uniform vec3 uRoom; varying vec3 d; void main(){
      float up = smoothstep(-.6, .9, d.y); vec3 c = mix(uRoom * .1, uRoom * .62, up); vec2 q = d.xy / max(d.z, .001);
      float w = 0.; for (int i = 0; i < 2; i++) { vec2 p = q - vec2(i == 0 ? -.95 : 1.15, .55); vec2 a = abs(p) - vec2(i == 0 ? .3 : .14, .72); w += (1. - smoothstep(-.02, .06, max(a.x, a.y))) * (.55 + .45 * smoothstep(-.7, .7, p.y)); }
      c += step(0., d.z) * w * (vec3(2.6) + uRoom); gl_FragColor = vec4(c, 1.); }` })); this.studio.layers.set(1); this.studio.frustumCulled = false; scene.add(this.studio); this.cube.children.forEach(k => k.layers.enable(1));
    // a few hundred points of its surface, to find how far it really sticks out toward the ground
    const S = sphere.attributes.position.array, n = S.length / 3, idx = []; for (let i = 0; i < n; i += 41) idx.push(i); this.pts = idx.map(i => [S[i * 3], S[i * 3 + 1], S[i * 3 + 2], lump[i * 3], lump[i * 3 + 1], lump[i * 3 + 2]]); this.n = new THREE.Vector3(); this.along = new THREE.Vector3(-.6, .8, 0); this.m4 = new THREE.Matrix4();
    this.chrome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), this.chromeMat); this.chrome.castShadow = true; this.chrome.visible = false; this.group.add(this.chrome);
    this.renderer = renderer; this.scene = scene;
  }
  // It isn't round, so it can't sit like something round: move it by whatever its lowest lump needs, but only while it's touching something.
  // `roll`: how firmly it rides the surface it's following. `bounce`: how firmly it's pressed straight down onto something.
  seat(dx, dy, roll = 1, bounce = 0) {
    const l = Math.hypot(dx, dy), n = this.n; if (roll && l > 1e-4) this.along.set(dy, -dx, 0).multiplyScalar(dx > 0 ? -1 / l : 1 / l);
    const w = Math.max(roll, bounce); if (this.isChrome || w < .001) { this.lump.position.set(0, 0, 0); return; }
    n.copy(this.along).multiplyScalar(roll); n.y += bounce; n.normalize(); const k = clamp((n.y - .15) / .5) * w; if (!k) { this.lump.position.set(0, 0, 0); return; }
    const e = this.m4.makeRotationFromEuler(this.lump.rotation).elements, a = -(n.x * e[0] + n.y * e[1]), b = -(n.x * e[4] + n.y * e[5]), c = -(n.x * e[8] + n.y * e[9]), u = this.lump.morphTargetInfluences[0]; let far = 0;
    for (const p of this.pts) { const d = a * (p[0] + (p[3] - p[0]) * u) + b * (p[1] + (p[4] - p[1]) * u) + c * (p[2] + (p[5] - p[2]) * u); if (d > far) far = d; }
    this.lump.position.set(n.x, n.y, 0).multiplyScalar((far - R) * k);
  }
  set(state, spin) {
    const { t, marks } = state;
    this.group.visible = !(t > marks.hide && t < marks.show);
    const chrome = t >= marks.show; this.isChrome = chrome;
    this.chrome.visible = chrome; this.lump.visible = !chrome;
    if (!chrome) {
      const worn = clamp((t - marks.land1) / (marks.leave1 - marks.land1)), mid = clamp((t - marks.land2) / (marks.leave2 - marks.land2));
      this.lump.morphTargetInfluences[0] = 1 - worn * .45 - mid * .55; this.lines.value = mid;
      this.lump.rotation.set(0.35, 0.2, spin, 'ZXY');
    }
  }
  capture(full = false) {
    if (!this.isChrome) return;
    this.cube.position.copy(this.group.position); this.studio.position.copy(this.group.position); this.cube.updateMatrixWorld(true);
    if (this.cube.coordinateSystem !== this.renderer.coordinateSystem) { this.cube.coordinateSystem = this.renderer.coordinateSystem; this.cube.updateCoordinateSystem(); this.cube.updateMatrixWorld(true); }
    const r = this.renderer, prev = r.getRenderTarget(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.group.visible = false;
    for (let n = full ? 6 : 1; n--;) { this.face = (this.face + 1) % 6; this.rt.texture.generateMipmaps = this.face === 5 || full; r.setRenderTarget(this.rt, this.face); r.clear(); r.render(this.scene, this.cube.children[this.face]); }
    r.setRenderTarget(prev); r.shadowMap.autoUpdate = sh; this.group.visible = true;
  }
}
