import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { Spring, clamp, lerp, smooth } from '../ui/spring.js';
export { Spring, clamp, lerp, smooth };

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* Limewash plaster: matte, faintly uneven, and lit from below by its own floor so shadows stay coloured. */
const NOISE = /* glsl */`
  float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }`;
export const shared = { uTime: { value: 0 }, uSunY: { value: .5 } };
/* Light belongs to a room. Anything that casts from above this room's own ceiling is ignored, so a floor never shows
   the shadows of the floor above it, and nothing pops when a neighbour is switched on or off. */
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap[ i ]', 'roomShadow( directionalShadowMap[ i ]');
const ROOM_SHADOW = /* glsl */`
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  float roomShadow(sampler2DShadow m, vec2 s, float i, float b, float r, vec4 c) {
    float top = floor((vWp.y + 4.6) / 10.) * 10. + 5.4; vec4 q = c; q.z -= (top - vWp.y) / max(uSunY, .05) / 69.;
    return min(1., getShadow(m, s, i, b, r, c) + i * (1. - getShadow(m, s, 1., b, r, q)));
  }
  #endif`;

export function plaster(color, { bounce = [1, 1, 1], rough = 0.9, grain = 1, emissive = null, eInt = 0, sky = 0, tones = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: tones });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = eInt; }
  m.onBeforeCompile = s => {
    s.uniforms.uBounce = { value: new THREE.Vector3(...bounce) }; s.uniforms.uGrain = { value: grain }; s.uniforms.uSky = { value: sky }; s.uniforms.uSunY = shared.uSunY;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wpp = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wpp = instanceMatrix * wpp;
        #endif
        vWp = (modelMatrix * wpp).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform vec3 uBounce; uniform float uGrain, uSky, uSunY;${NOISE}`)
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>' + ROOM_SHADOW).replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cloud = vn(vWp * .55) * .6 + vn(vWp * 2.3) * .4, fine = vn(vWp * 34.);
        diffuseColor.rgb *= 1. + uGrain * ((cloud - .5) * .1 + (fine - .5) * .045);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + uGrain * .055 * (vec3(vn(vWp * 21.), vn(vWp * 21. + 9.), vn(vWp * 21. + 17.)) - .5));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float up = fract((-vWp.y + 5.4) / 10.);                    // 0 at the ceiling, 1 at the floor
        reflectedLight.indirectDiffuse *= mix(uBounce, vec3(1.), .15) * mix(mix(.72, 1.28, up), 1.1, uSky);`);
  };
  return m;
}

/* geometry helpers: everything returns a plain non-indexed geometry with position + normal */
const clean = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.morphAttributes = {}; return g; };
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
export const box = (w, h, d, r = 0.045) => clean(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
// box from min corner to max corner
export const block = (x0, y0, z0, x1, y1, z1, r) => at(box(x1 - x0, y1 - y0, z1 - z0, r), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
export const cyl = (r0, r1, h, n = 48) => clean(new THREE.CylinderGeometry(r0, r1, h, n));
export const ball = (r, n = 32) => clean(new THREE.SphereGeometry(r, n, Math.round(n * .7)));
export const lathe = (pts, n = 64, crease = 0.7) => toCreasedNormals(clean(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n)), crease);
export const torus = (r, t, n = 64, arc = Math.PI * 2) => clean(new THREE.TorusGeometry(r, t, 14, n, arc));
export const tube = (pts, r, n = 60, closed = false) => clean(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), n, r, 12, closed));
export function extrude(shape, depth, { bevel = 0.035, curve = 24, crease = 0.55 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: curve });
  g.translate(0, 0, bevel); return toCreasedNormals(clean(g), crease);
}
export const poly = (pts, holes = []) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); s.holes = holes.map(h => h instanceof THREE.Path ? h : new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); return s; };
export const glyphShapes = (g, h) => g.shapes.map(s => poly(s.outer.map(p => [p[0] * h, p[1] * h]), s.holes.map(q => q.map(p => [p[0] * h, p[1] * h]))));
export const glyph = (g, h, depth, bevel = 0.05) => mergeGeometries(glyphShapes(g, h).map(s => extrude(s, depth, { bevel, crease: 0.5 })));

// arch opening as a path: x centre, base y, width, total height; `foils` gives the scalloped Rajasthani arch
export function archPath(x, y, w, h, foils = 0, P = THREE.Path) {
  const r = w / 2, p = new P(), sy = y + h - r * (foils ? 1.12 : 1);
  p.moveTo(x - r, y); p.lineTo(x - r, sy);
  if (!foils) p.absarc(x, sy, r, Math.PI, 0, true);
  else {
    const pts = []; for (let k = 0; k <= foils; k++) { const a = Math.PI - Math.PI * k / foils, lift = k === foils / 2 ? 1.12 : 1; pts.push([x + Math.cos(a) * r, sy + Math.sin(a) * r * lift]); }
    for (let k = 0; k < foils; k++) { const a = pts[k], b = pts[k + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = mx - x, dy = my - sy, l = Math.hypot(dx, dy) || 1, o = r * 0.34; p.quadraticCurveTo(mx + dx / l * o, my + dy / l * o, b[0], b[1]); }
  }
  p.lineTo(x + r, y); p.lineTo(x - r, y); return p;
}
export const circle = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };

/* Collects geometry per material, merges it, and hands back one mesh per material. */
export class Builder {
  constructor(group) { this.g = group; this.b = new Map(); }
  add(mat, ...geos) { if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(...geos.map(clean)); return this; }
  done({ cast = true, receive = true } = {}) { for (const [m, list] of this.b) { const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = cast; mesh.receiveShadow = receive; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); this.g.add(mesh); } this.b.clear(); return this; }
}
export const mesh = (geo, mat, { cast = true, receive = true } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; };

