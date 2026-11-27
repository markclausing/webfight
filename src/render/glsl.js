/**
 * Shader snippets that more than one material wants: hashing, value noise,
 * and the street lamps that are too far away to be worth a real light.
 *
 * The lamps are the interesting part. A canal at night is lit by forty lamps,
 * and three.js evaluates every real light for every pixel of every object, so
 * forty real lights would be forty times the cost. Only the few lamps nearest
 * the fight get a real SpotLight (with a shadow); every other lamp is a line
 * in this chunk - a warm falloff, no shadow - which is all a façade thirty
 * metres away needs to get its pool of light.
 */

export const MAX_FAKE_LAMPS = 24;

export const NOISE = /* glsl */`
float h11(float n) { return fract(sin(n * 127.1) * 43758.5453123); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n + 17.17)); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = h21(i), b = h21(i + vec2(1.0, 0.0)), c = h21(i + vec2(0.0, 1.0)), d = h21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}
float fbm3(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}
// Rain rings on a wet surface: a grid of cells, one drop each, each on its own
// clock. Returns the slope of the ring as a 2D normal offset.
vec2 rainRings(vec2 p, float t, float density) {
  vec2 acc = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * density + float(k) * vec2(0.37, 0.71);
    vec2 cell = floor(q);
    vec2 f = fract(q) - 0.5;
    vec2 jit = h22(cell + float(k) * 13.1) - 0.5;
    float phase = fract(t * (0.9 + 0.5 * h21(cell * 1.7)) + h21(cell));
    vec2 d = f - jit * 0.6;
    float r = length(d);
    float ring = phase * 0.55;
    float w = 0.06;
    float x = (r - ring) / w;
    float amp = (1.0 - phase) * exp(-x * x);
    acc += normalize(d + 1e-5) * amp * sin(x * 3.0);
  }
  return acc;
}
`;

/** Uniforms for the fake lamps, shared by every material that uses them. */
export function lampUniforms(THREE) {
  const pos = [];
  for (let i = 0; i < MAX_FAKE_LAMPS; i++) pos.push(new THREE.Vector3(0, -999, 0));
  return {
    uLampPos: { value: pos },
    uLampCount: { value: 0 },
    uLampColor: { value: new THREE.Color(1.0, 0.62, 0.3) },
    uLampPower: { value: 9.0 },
  };
}

export const LAMPS = /* glsl */`
uniform vec3 uLampPos[${MAX_FAKE_LAMPS}];
uniform int uLampCount;
uniform vec3 uLampColor;
uniform float uLampPower;
// Lambert from a point, with a soft inverse-square falloff that does not blow
// up right under the lantern.
vec3 fakeLamps(vec3 wp, vec3 n) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < ${MAX_FAKE_LAMPS}; i++) {
    if (i >= uLampCount) break;
    vec3 d = uLampPos[i] - wp;
    float d2 = dot(d, d);
    vec3 l = d * inversesqrt(d2 + 1e-4);
    float ndl = max(dot(n, l), 0.0) * 0.85 + 0.15;
    float fall = 1.0 / (1.0 + d2 * 0.9);
    // Lanterns throw light down and out, not up into the sky.
    float down = smoothstep(-0.6, 0.35, -l.y + 0.2);
    acc += uLampColor * (ndl * fall * down);
  }
  return acc * uLampPower;
}
`;

/**
 * Patch a MeshStandard/Physical material so it also receives the fake lamps,
 * and hand it the world position. `extra` lets a caller add its own patch.
 */
export function withLamps(material, lamps, extra) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    Object.assign(shader.uniforms, lamps);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #ifdef USE_INSTANCING
          vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          vWNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
        #else
          vWNormal = normalize(mat3(modelMatrix) * objectNormal);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;\n${NOISE}\n${LAMPS}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * fakeLamps(vWPos, normalize(vWNormal));`);
    if (extra) extra(shader, r);
    if (before) before(shader, r);
  };
  return material;
}
