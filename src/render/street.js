/**
 * The ground: wet paving, the stone edge of the quay, the brick wall that
 * drops from it into the canal, and the canal itself.
 *
 * The paving is drawn in its shader, measured from the edge of the quay
 * inwards: a granite edge stone, a strip of round setts where the trees, the
 * lamps and the bikes stand, a kerb, and then the road in herringbone brick.
 * Rain has filled the low places. In a puddle the street is a mirror; between
 * them it is a wet, broken one - which is exactly what a planar reflection
 * blurred by roughness looks like.
 */

import * as THREE from 'three';
import { NOISE, LAMPS, withLamps } from './glsl.js';

export const WATER_Y = -0.95;

const PAVING = /* glsl */`
uniform vec4 uEdge;          // xy: a point on the quay edge, zw: the direction inland
uniform float uTime;
uniform float uWet;
uniform sampler2D tMirror;
uniform mat4 uMirrorMatrix;
uniform float uMirrorOn;
varying vec4 vMirrorUv;

float pRough;
float pWater;
vec3 pNormal;

// Herringbone in 2:1 bricks, in brick-width units. Two bricks per cell - one
// lying, one standing - on a lattice of (1,1) and (2,-2).
vec4 herring(vec2 p) {
  float v = (p.x - p.y) * 0.25;
  float best = 1e9;
  vec2 bid = vec2(0.0);
  float bt = 0.0;
  for (int dj = -1; dj <= 1; dj++) {
    float j = floor(v) + float(dj);
    vec2 q = p - j * vec2(2.0, -2.0);
    // Lying brick [0,2]x[0,1] stepped along (1,1).
    float i = floor(q.y);
    vec2 r = q - vec2(i);
    if (r.x >= 0.0 && r.x <= 2.0) {
      float e = min(min(r.x, 2.0 - r.x), min(r.y, 1.0 - r.y));
      best = e; bid = vec2(i, j); bt = 0.0;
    }
    // Standing brick [0,1]x[1,3].
    float i2 = floor(q.x);
    vec2 r2 = q - vec2(i2);
    if (r2.y >= 1.0 && r2.y <= 3.0) {
      float e2 = min(min(r2.x, 1.0 - r2.x), min(r2.y - 1.0, 3.0 - r2.y));
      if (e2 >= 0.0 && e2 < 1e8) { best = e2; bid = vec2(i2, j); bt = 1.0; }
    }
  }
  return vec4(best, bid, bt);
}

// Round setts in rows, a little irregular.
vec3 setts(vec2 p) {
  vec2 q = p / vec2(0.16, 0.14);
  float row = floor(q.y);
  q.x += h11(row) * 0.9;
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;
  f += (h22(id) - 0.5) * 0.16;
  float d = length(f * vec2(1.0, 1.1));
  return vec3(d, id);
}

vec3 pavingColor(vec3 wp) {
  vec2 a = uEdge.xy;
  vec2 inland = normalize(uEdge.zw);
  vec2 along = vec2(inland.y, -inland.x);
  vec2 rel = wp.xz - a;
  float d = dot(rel, inland);          // metres from the quay edge
  float s = dot(rel, along);           // metres along it
  vec3 col;
  float edgeGap = 0.0;
  float height = 0.0;
  pRough = 0.5;
  vec2 grad = vec2(0.0);

  if (d < 0.38) {
    // The edge stone: grey granite in long slabs.
    float slab = floor(s / 1.1);
    float seam = 1.0 - smoothstep(0.0, 0.012, abs(fract(s / 1.1) - 0.5) - 0.494);
    col = vec3(0.34, 0.34, 0.33) * (0.85 + 0.25 * h11(slab)) * (0.9 + 0.2 * vnoise(wp.xz * 7.0));
    edgeGap = seam;
    pRough = 0.42;
  } else if (d < 1.55) {
    vec3 c = setts(vec2(s, d));
    float bump = 1.0 - smoothstep(0.28, 0.5, c.x);
    height = bump;
    edgeGap = smoothstep(0.36, 0.5, c.x);
    float tone = h21(c.yz);
    col = mix(vec3(0.20, 0.19, 0.18), vec3(0.33, 0.31, 0.28), tone);
    pRough = 0.38 + 0.25 * bump;
  } else if (d < 1.72) {
    // The kerb.
    col = vec3(0.42, 0.41, 0.39) * (0.9 + 0.15 * vnoise(wp.xz * 9.0));
    edgeGap = 1.0 - smoothstep(0.0, 0.02, min(d - 1.55, 1.72 - d));
    pRough = 0.4;
  } else {
    vec2 hp = vec2(s + d, d - s) * 0.70710678 / 0.1;
    vec4 h = herring(hp);
    float e = h.x;
    float fw = fwidth(hp.x) * 1.2;
    edgeGap = 1.0 - smoothstep(0.05, 0.12 + fw, e);
    height = smoothstep(0.0, 0.3, e);
    float tone = h21(h.yz + h.w * 7.31);
    vec3 b1 = vec3(0.23, 0.13, 0.10);
    vec3 b2 = vec3(0.30, 0.20, 0.15);
    vec3 b3 = vec3(0.17, 0.15, 0.14);
    col = mix(b1, b2, tone);
    col = mix(col, b3, step(0.82, h21(h.yz * 3.1 + h.w)));
    pRough = 0.35 + 0.2 * tone;
  }
  col *= 0.85 + 0.3 * vnoise(wp.xz * 1.3);

  // Puddles in the low places; wet joints everywhere.
  float low = fbm(wp.xz * 0.28 + 3.0) + 0.25 * vnoise(wp.xz * 1.9);
  float puddle = smoothstep(0.74, 0.8, low) * uWet;
  pWater = max(puddle, edgeGap * 0.85 * uWet);
  col = mix(col, col * 0.45, pWater);
  col = mix(col, vec3(0.03, 0.03, 0.035), edgeGap * 0.6);
  pRough = mix(pRough, 0.02, pWater);

  // Normal: bricks domed a little, rain rings in the water.
  vec2 rings = rainRings(wp.xz, uTime * 1.1, 4.2) * puddle;
  pNormal = normalize(vec3(rings.x * 0.16 + (1.0 - pWater) * (vnoise(wp.xz * 31.0) - 0.5) * 0.1, 1.0,
                           rings.y * 0.16 + (1.0 - pWater) * (vnoise(wp.zx * 29.0) - 0.5) * 0.1));
  return col;
}
`;

/**
 * One stretch of street. `edge` is a point on the quay edge, `inland` the
 * direction away from the water; the paving is laid out from there.
 */
export function buildStreet(lamps, { width, depth, center, edge, inland }) {
  const uniforms = {
    uEdge: { value: new THREE.Vector4(edge.x, edge.z, inland.x, inland.z) },
    uTime: { value: 0 },
    uWet: { value: 1 },
    tMirror: { value: null },
    uMirrorMatrix: { value: new THREE.Matrix4() },
    uMirrorOn: { value: 0 },
  };
  const mat = withLamps(new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.5, metalness: 0,
  }), lamps, (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uMirrorMatrix;\nvarying vec4 vMirrorUv;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vMirrorUv = uMirrorMatrix * vec4((modelMatrix * vec4(transformed, 1.0)).xyz, 1.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${PAVING}`)
      .replace('#include <map_fragment>', `vec3 pcol = pavingColor(vWPos);\ndiffuseColor.rgb = pcol;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize((viewMatrix * vec4(pNormal, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `
        if (uMirrorOn > 0.5) {
          vec2 muv = vMirrorUv.xy / vMirrorUv.w + pNormal.xz * 0.05;
          float lod = 0.5 + pRough * 7.0;
          vec3 refl = textureLod(tMirror, muv, lod).rgb;
          vec3 vdir = normalize(vViewPosition);
          float ndv = clamp(dot(normal, vdir), 0.0, 1.0);
          float F = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);
          float strength = mix(0.18, 1.0, pWater) * (1.0 - pRough * 0.9);
          outgoingLight = outgoingLight * (1.0 - F * pWater * 0.5) + refl * F * strength * 1.6;
        }
        #include <opaque_fragment>`);
  });
  const geo = new THREE.PlaneGeometry(width, depth, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(center.x, 0, center.z);
  mesh.receiveShadow = true;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

/** Point a street at this frame's mirror. */
export function setStreetMirror(mesh, mirror, time) {
  const u = mesh.userData.uniforms;
  u.uTime.value = time;
  u.uMirrorOn.value = mirror && mirror.enabled ? 1 : 0;
  if (mirror && mirror.enabled) {
    u.tMirror.value = mirror.target.texture;
    u.uMirrorMatrix.value.copy(mirror.matrix);
  }
}

/** The brick wall of a quay, from the street down into the water. */
export function buildQuayWall(materials, { from, to, facing }) {
  const len = from.distanceTo(to);
  const geo = new THREE.BoxGeometry(len, 3.4, 0.6).toNonIndexed();
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  const col = new THREE.Color(0x3a241c);
  for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const mesh = new THREE.Mesh(geo, materials.quay);
  const mid = from.clone().add(to).multiplyScalar(0.5);
  mesh.position.set(mid.x - facing.x * 0.3, -1.7, mid.z - facing.z * 0.3);
  mesh.userData.wall = true;
  mesh.rotation.y = Math.atan2(-(to.z - from.z), to.x - from.x);
  mesh.receiveShadow = true;
  return mesh;
}

/** The material for quay walls: brick, black and green at the waterline. */
export function quayMaterial(lamps) {
  return withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), lamps, (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 an = abs(vWNormal);
        vec2 bp = an.x > 0.5 ? vWPos.zy : (an.z > 0.5 ? vWPos.xy : vWPos.xz);
        vec2 q = bp / vec2(0.22, 0.075);
        float row = floor(q.y);
        q.x += mod(row, 2.0) * 0.5;
        vec2 f = fract(q);
        float fw = length(fwidth(q));
        float mortar = clamp((1.0 - smoothstep(0.0, 0.1, min(f.y, 1.0 - f.y))) + (1.0 - smoothstep(0.0, 0.04, min(f.x, 1.0 - f.x))), 0.0, 1.0);
        mortar *= 1.0 - smoothstep(0.25, 0.7, fw);
        diffuseColor.rgb *= 1.0 + (h21(floor(q)) - 0.5) * 0.4 * (1.0 - smoothstep(0.3, 1.2, fw));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.18), mortar * 0.5);
        // The waterline: black with wet, green with weed just above it.
        float wl = vWPos.y - ${WATER_Y.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.07, 0.04), smoothstep(0.7, 0.05, wl) * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.025, 0.02), smoothstep(0.15, -0.05, wl));
        diffuseColor.rgb *= 0.8 + 0.3 * fbm3(vec2(bp.x * 1.5, bp.y * 0.3));
        // The coping: a course of grey stone along the top.
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.3, 0.29), smoothstep(-0.2, -0.17, vWPos.y));
      }`);
  });
}

/**
 * The canal: black, murky green near the lamps, and above all a mirror - the
 * lights of the far bank stretched into long, broken columns by the ripples.
 */
export function buildWater(lamps, { center, width, depth }) {
  const uniforms = {
    uTime: { value: 0 },
    tMirror: { value: null },
    uMirrorMatrix: { value: new THREE.Matrix4() },
    uMirrorOn: { value: 0 },
    uDeep: { value: new THREE.Color(0x040808) },
    uMurk: { value: new THREE.Color(0x0c1a14) },
    // A boat on the water: x, z, which way it is heading (+1 / -1), half its length.
    uBoat: { value: new THREE.Vector4(0, 0, 1, 10) },
    uBoatOn: { value: 0 },
    ...lamps,
    ...THREE.UniformsLib.fog,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: /* glsl */`
      uniform mat4 uMirrorMatrix;
      varying vec3 vWPos;
      varying vec4 vMirrorUv;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vMirrorUv = uMirrorMatrix * wp;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uMirrorOn;
      uniform sampler2D tMirror;
      uniform vec3 uDeep, uMurk;
      uniform vec4 uBoat;
      uniform float uBoatOn;
      varying vec3 vWPos;
      varying vec4 vMirrorUv;
      ${NOISE}
      // The wake: a Kelvin wedge of ripples opening behind the stern, a bow
      // wave along the hull, and broken white water where they are steepest.
      vec3 wake(vec2 p, float t) {
        if (uBoatOn < 0.5) return vec3(0.0);
        vec2 rel = p - uBoat.xy;
        float u = -rel.x * uBoat.z;               // distance behind the middle of the boat
        float v = rel.y;
        float behind = u - uBoat.w;               // ...and behind the stern
        float halfBeam = 2.1;
        float edge = halfBeam + max(behind, 0.0) * 0.36;
        float fade = exp(-max(behind, 0.0) * 0.045) * step(-uBoat.w - 1.5, u);
        float arm = exp(-pow(abs(v) - edge, 2.0) * 1.2) * fade * step(0.0, behind + 0.5);
        float inside = smoothstep(0.5, -0.8, abs(v) - edge) * fade * step(0.0, behind);
        float hull = exp(-pow(max(abs(u) - uBoat.w, 0.0), 2.0) * 1.5) * exp(-pow(abs(v) - halfBeam, 2.0) * 3.0);
        float ph = behind * 3.2 - t * 4.5;
        vec2 n = vec2(0.0);
        n.x += sin(ph) * inside * 0.55 + sin((abs(v) - edge) * 6.0 - t * 5.0) * arm * 0.5;
        n.y += cos(ph * 0.7 + v * 2.0) * inside * 0.35 + sign(v) * cos((abs(v) - edge) * 6.0 - t * 5.0) * arm * 0.6;
        n += hull * vec2(sin(u * 5.0 - t * 7.0), cos(u * 4.0 + t * 6.0)) * 0.5;
        float foam = (arm * 0.5 + hull * 0.9 + inside * 0.12 * step(behind, 6.0)) * (0.55 + 0.45 * vnoise(p * 4.0 + t));
        return vec3(n, foam);
      }
      ${LAMPS}
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vWPos.xz;
        float t = uTime;
        vec2 n = vec2(vnoise(p * vec2(0.35, 0.9) + vec2(t * 0.12, 0.0)), vnoise(p * vec2(0.35, 0.9) + vec2(5.2, 1.3) - vec2(0.0, t * 0.1))) - 0.5;
        n += (vec2(vnoise(p * 1.7 + t * 0.35), vnoise(p * 1.7 + vec2(3.1, 7.7) - t * 0.3)) - 0.5) * 0.6;
        n += rainRings(p, t * 1.2, 1.3) * 0.5;
        vec3 wk = wake(p, t);
        n += wk.xy;
        vec3 nrm = normalize(vec3(n.x * 0.22, 1.0, n.y * 0.22));
        vec3 v = normalize(cameraPosition - vWPos);
        float ndv = clamp(dot(nrm, v), 0.0, 1.0);
        float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);

        vec3 refl = vec3(0.0);
        if (uMirrorOn > 0.5) {
          vec2 muv = vMirrorUv.xy / vMirrorUv.w + nrm.xz * vec2(0.012, 0.05);
          // Light on rippled water runs in columns: blur along the vertical.
          float wsum = 0.0;
          for (int i = 0; i < 7; i++) {
            float o = (float(i) - 3.0) / 3.0;
            float w = exp(-o * o * 1.6);
            refl += textureLod(tMirror, muv + vec2(0.0, o * 0.018), 1.5).rgb * w;
            wsum += w;
          }
          refl /= wsum;
        }
        vec3 body = uDeep + uMurk * fakeLamps(vWPos + vec3(0.0, 0.5, 0.0), vec3(0.0, 1.0, 0.0)) * 0.6;
        vec3 col = body * (1.0 - F) + refl * (0.25 + 0.95 * F);
        col += vec3(0.16, 0.18, 0.2) * wk.z * (0.35 + fakeLamps(vWPos + vec3(0.0, 0.5, 0.0), vec3(0.0, 1.0, 0.0)) * 0.8);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
  });
  const geo = new THREE.PlaneGeometry(width, depth, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(center.x, WATER_Y, center.z);
  mesh.userData.uniforms = uniforms;
  return mesh;
}

export function setWaterMirror(mesh, mirror, time) {
  const u = mesh.userData.uniforms;
  u.uTime.value = time;
  u.uMirrorOn.value = mirror && mirror.enabled ? 1 : 0;
  if (mirror && mirror.enabled) {
    u.tMirror.value = mirror.target.texture;
    u.uMirrorMatrix.value.copy(mirror.matrix);
  }
}
