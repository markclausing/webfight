import * as THREE from 'three';
import { NOISE } from './glsl.js';

/**
 * The sky over the city: never black. A real night sky over Amsterdam is a
 * low ceiling of cloud lit orange from underneath by the streets, with the
 * moon breaking through it now and then - which is lucky, because a black sky
 * would turn every gable into a hole.
 *
 * `uDawn` runs from 0 (midnight) to 1 (sunrise over the IJ). The stages turn
 * it up as the night goes on; the look-dev has a key for it.
 */
export function buildSky(scene) {
  const uniforms = {
    uTime: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(-0.35, 0.32, -0.88).normalize() },
    uDawn: { value: 0 },
    uZenith: { value: new THREE.Color(0x03050c) },
    uHorizon: { value: new THREE.Color(0x1b2133) },
    uGlow: { value: new THREE.Color(0x5a3426) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        // Rotation only: the sky is always centred on whoever is looking at it,
        // including the upside-down cameras of the two mirrors.
        vec4 p = vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_Position.z = gl_Position.w * 0.99999;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uDawn;
      uniform vec3 uMoonDir, uZenith, uHorizon, uGlow;
      varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        // Base gradient, with the orange of the streets low down.
        vec3 dawnZen = vec3(0.10, 0.16, 0.32);
        vec3 dawnHor = vec3(0.95, 0.52, 0.30);
        vec3 zen = mix(uZenith, dawnZen, uDawn);
        vec3 hor = mix(uHorizon, dawnHor * 0.8, uDawn);
        vec3 col = mix(hor, zen, smoothstep(-0.02, 0.55, h));
        col += uGlow * (1.0 - uDawn * 0.6) * pow(1.0 - clamp(h, 0.0, 1.0), 6.0) * 0.9;

        // Cloud deck: a plane over the city, seen from below.
        float k = max(d.y, 0.02) + 0.08;
        vec2 uv = d.xz / k * 0.9 + vec2(uTime * 0.012, uTime * 0.004);
        float c = fbm(uv * 0.55);
        float c2 = fbm(uv * 1.7 + 3.1);
        float cloud = smoothstep(0.38, 0.78, c * 0.75 + c2 * 0.35);
        float fadeLow = smoothstep(0.0, 0.12, d.y);
        cloud *= fadeLow;

        // The moon, and the light it puts through the thin parts of the cloud.
        float md = dot(d, normalize(uMoonDir));
        float disc = smoothstep(0.99945, 0.99965, md);
        float halo = pow(max(md, 0.0), 220.0) * 1.4 + pow(max(md, 0.0), 18.0) * 0.18;
        vec3 moonCol = vec3(0.78, 0.84, 1.0);
        float thin = 1.0 - cloud;
        col += moonCol * halo * (0.35 + 0.65 * thin);
        col += moonCol * 2.6 * disc * smoothstep(0.25, 0.9, thin);

        // Clouds: dark, with undersides lit by the streets and edges by the moon.
        vec3 under = mix(vec3(0.16, 0.10, 0.09), vec3(0.85, 0.48, 0.35), uDawn);
        vec3 cloudCol = mix(zen * 1.6, under, pow(1.0 - clamp(h, 0.0, 1.0), 2.5));
        float rim = pow(max(md, 0.0), 30.0) * (1.0 - smoothstep(0.55, 0.95, cloud)) * cloud;
        cloudCol += moonCol * rim * 1.4;
        col = mix(col, cloudCol, cloud * 0.85);

        // Stars where the cloud is thin and the city glow has faded.
        vec2 sp = d.xz / (d.y + 1.0) * 380.0;
        float star = step(0.9985, h21(floor(sp))) * smoothstep(0.25, 0.6, h) * thin * (1.0 - uDawn);
        col += vec3(star) * 0.6 * (0.5 + 0.5 * sin(uTime * 3.0 + h21(floor(sp)) * 40.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 48, 24), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
  return { mesh: sky, uniforms };
}
