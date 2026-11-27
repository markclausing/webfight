/**
 * Rain: streaks falling through a box that travels with the camera, and the
 * splashes they make on the street.
 *
 * Rain at night is invisible except where there is light behind it, so each
 * streak asks the lamps how close it is to one and is drawn only as bright as
 * that. Under a lantern it is a curtain; between lanterns it is almost
 * nothing - which is how it looks from a doorway on a wet night.
 */

import * as THREE from 'three';
import { MAX_FAKE_LAMPS } from './glsl.js';
import { rng } from './rng.js';

const RAIN_LAMPS = /* glsl */`
uniform vec3 uRainLamps[${MAX_FAKE_LAMPS}];
uniform int uRainLampCount;
float lampLight(vec3 p) {
  float acc = 0.0;
  for (int i = 0; i < ${MAX_FAKE_LAMPS}; i++) {
    if (i >= uRainLampCount) break;
    vec3 d = uRainLamps[i] - p;
    d.y *= 0.55;
    acc += 1.0 / (1.0 + dot(d, d) * 1.1);
  }
  return acc;
}
`;

export function buildRain(scene, { count = 9000, size = new THREE.Vector3(34, 13, 26), seed = 9 } = {}) {
  const R = rng(seed);
  const quad = new THREE.PlaneGeometry(1, 1);
  quad.translate(0, 0.5, 0);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.attributes.position = quad.attributes.position;
  geo.attributes.uv = quad.attributes.uv;
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([R(), R(), R(), R()], i * 4);
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.instanceCount = count;

  const uniforms = {
    uTime: { value: 0 },
    uCenter: { value: new THREE.Vector3() },
    uSize: { value: size },
    uSpeed: { value: 9.5 },
    uWind: { value: new THREE.Vector3(1.6, 0, 0.6) },
    uRainLamps: { value: Array.from({ length: MAX_FAKE_LAMPS }, () => new THREE.Vector3(0, -999, 0)) },
    uRainLampCount: { value: 0 },
    uColor: { value: new THREE.Color(1.0, 0.72, 0.45) },
    uAmbient: { value: new THREE.Color(0.25, 0.32, 0.45) },
    uAmount: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform float uTime, uSpeed, uAmount;
      uniform vec3 uCenter, uSize, uWind;
      varying vec2 vUv;
      varying float vBright;
      ${RAIN_LAMPS}
      void main() {
        vUv = uv;
        float speed = uSpeed * (0.85 + 0.3 * aSeed.w);
        vec3 lo = uCenter - uSize * 0.5;
        float y = mod(aSeed.y * uSize.y - uTime * speed, uSize.y);
        float x = mod(aSeed.x * uSize.x + uWind.x * uTime * 0.15 - lo.x, uSize.x) + lo.x;
        float z = mod(aSeed.z * uSize.z - lo.z, uSize.z) + lo.z;
        vec3 p = vec3(x, lo.y + y, z);
        vec3 dir = normalize(vec3(uWind.x, -speed, uWind.z));
        vec3 toCam = normalize(cameraPosition - p);
        // toCam x dir, not dir x toCam: the other way round turns every quad
        // away from the camera and the whole downpour is culled.
        vec3 side = normalize(cross(toCam, dir));
        float len = 0.34 + 0.2 * aSeed.w;
        float wid = 0.016 + 0.01 * aSeed.x;
        // The amount knob drops streaks rather than dimming them all.
        float keep = step(aSeed.w, uAmount);
        vec3 wp = p + side * position.x * wid * keep - dir * position.y * len * keep;
        vBright = lampLight(p);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor, uAmbient;
      varying vec2 vUv;
      varying float vBright;
      void main() {
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float along = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
        vec3 c = uAmbient * 0.03 + uColor * vBright * 0.55;
        gl_FragColor = vec4(c * across * along, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  scene.add(mesh);

  // Splashes: short-lived crowns on the paving, each cell on its own clock.
  const sCount = Math.floor(count * 0.22);
  const sQuad = new THREE.PlaneGeometry(1, 1);
  sQuad.rotateX(-Math.PI / 2);
  const sGeo = new THREE.InstancedBufferGeometry();
  sGeo.index = sQuad.index;
  sGeo.attributes.position = sQuad.attributes.position;
  sGeo.attributes.uv = sQuad.attributes.uv;
  const sSeeds = new Float32Array(sCount * 4);
  for (let i = 0; i < sCount; i++) sSeeds.set([R(), R(), R(), R()], i * 4);
  sGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sSeeds, 4));
  sGeo.instanceCount = sCount;
  const sMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform float uTime, uAmount;
      uniform vec3 uCenter, uSize;
      varying vec2 vUv;
      varying float vBright;
      varying float vPhase;
      ${RAIN_LAMPS}
      void main() {
        vUv = uv;
        float rate = 1.6 + aSeed.w;
        float cyc = uTime * rate + aSeed.z * 10.0;
        float k = floor(cyc);
        vPhase = fract(cyc);
        // A new spot each cycle.
        vec2 jit = fract(vec2(sin(k * 12.9898 + aSeed.x * 78.233), sin(k * 39.346 + aSeed.y * 11.135)) * 43758.5453);
        vec3 lo = uCenter - uSize * 0.5;
        vec3 p = vec3(lo.x + fract(aSeed.x + jit.x) * uSize.x, 0.015, lo.z + fract(aSeed.y + jit.y) * uSize.z * 0.62);
        float keep = step(aSeed.w, uAmount);
        float s = (0.05 + vPhase * 0.12) * keep;
        vBright = lampLight(p + vec3(0.0, 0.5, 0.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(p + position * s, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vBright;
      varying float vPhase;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float ring = smoothstep(0.55, 0.8, r) * smoothstep(1.0, 0.85, r);
        float a = ring * (1.0 - vPhase) * (1.0 - vPhase);
        gl_FragColor = vec4(uColor * vBright * a * 0.7, 1.0);
      }
    `,
  });
  const splashes = new THREE.Mesh(sGeo, sMat);
  splashes.frustumCulled = false;
  splashes.renderOrder = 9;
  scene.add(splashes);

  return {
    mesh,
    splashes,
    uniforms,
    setLamps(heads) {
      const n = Math.min(heads.length, MAX_FAKE_LAMPS);
      for (let i = 0; i < n; i++) uniforms.uRainLamps.value[i].copy(heads[i]);
      uniforms.uRainLampCount.value = n;
    },
    update(time, center) {
      uniforms.uTime.value = time;
      uniforms.uCenter.value.copy(center);
    },
  };
}
