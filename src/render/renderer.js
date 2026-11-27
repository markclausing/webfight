/**
 * The picture: three.js through a short post chain.
 *
 *   [street mirror] [canal mirror] -> scene -> bloom -> tone map
 *        -> grade (split tone, vignette, grain, aberration) -> SMAA
 *
 * The grade is where "Rembrandt-noir" lives: shadows pushed towards a deep
 * green-blue, light towards amber, a little contrast and a vignette that
 * closes the corners like the dark varnish round the edge of an old painting.
 *
 * Everything that costs real time hangs off a quality level, which can step
 * down by itself while the game runs (webfiba's arrangement).
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PlanarMirror } from './mirror.js';
import { WATER_Y } from './street.js';

export const QUALITY = {
  low: { ratio: 1, street: 0, water: 0.25, shadow: 0, smaa: false, rain: 0.45, lights: 2 },
  medium: { ratio: 1.25, street: 0.25, water: 0.35, shadow: 1024, smaa: true, rain: 0.7, lights: 3 },
  high: { ratio: 1.5, street: 0.35, water: 0.5, shadow: 2048, smaa: true, rain: 1, lights: 4 },
  ultra: { ratio: 2, street: 0.5, water: 0.65, shadow: 2048, smaa: true, rain: 1.25, lights: 4 },
};
export const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];

export function guessQuality() {
  const touch = globalThis.matchMedia?.('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 700;
  if (touch || small) return 'medium';
  return 'high';
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.42 },
    uGrain: { value: 0.045 },
    uAberration: { value: 0.35 },
    uFlash: { value: 0 },
    uSaturation: { value: 1.0 },
    uShadowTint: { value: new THREE.Color(0.8, 0.98, 1.14) },
    uLightTint: { value: new THREE.Color(1.08, 0.98, 0.86) },
    uContrast: { value: 1.06 },
    uAspect: { value: 16 / 9 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uVignette, uGrain, uAberration, uFlash, uSaturation, uContrast, uAspect;
    uniform vec3 uShadowTint, uLightTint;
    varying vec2 vUv;
    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c * vec2(uAspect / 1.7778, 1.0), c * vec2(uAspect / 1.7778, 1.0));
      vec2 off = c * uAberration * r2 * 0.02;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Split tone: the dark end goes cold, the light end goes warm.
      vec3 tint = mix(uShadowTint, uLightTint, smoothstep(0.02, 0.55, l));
      col *= tint;
      col = mix(vec3(l), col, uSaturation);
      // A gentle S round the middle grey.
      col = clamp((col - 0.18) * uContrast + 0.18, 0.0, 1.0);
      col += uFlash * vec3(1.0, 0.95, 0.85);
      // Vignette: the corners close in like old varnish.
      col *= 1.0 - uVignette * smoothstep(0.06, 0.55, r2);
      float n = fract(sin(dot(vUv * vec2(1931.0, 1087.0) + fract(uTime * 7.31) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * uGrain * (0.25 + l);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export class Renderer {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.9;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.3, 600);
    this.clock = 0;
    this.frameTimes = [];
    this.autoAdjust = false;
    this.onQuality = null;
    this.streetMirror = null;
    this.waterMirror = null;
    this.setQuality(quality);
  }

  setQuality(level) {
    if (!QUALITY[level]) level = 'high';
    this.level = level;
    this.q = QUALITY[level];
    const r = this.renderer;
    r.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, this.q.ratio));
    const hideS = this.streetMirror?.hide || [];
    const hideW = this.waterMirror?.hide || [];
    this.streetMirror?.target.dispose();
    this.waterMirror?.target.dispose();
    this.streetMirror = new PlanarMirror(0, this.q.street);
    this.waterMirror = new PlanarMirror(WATER_Y, this.q.water);
    this.streetMirror.hide = hideS;
    this.waterMirror.hide = hideW;
    r.shadowMap.enabled = this.q.shadow > 0;
    this.buildComposer();
    this.resize();
    this.onQuality?.(level, this.q);
  }

  buildComposer() {
    const r = this.renderer;
    this.composer?.dispose?.();
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 0 });
    const composer = new EffectComposer(r, target);
    composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.38, 0.55, 1.1);
    composer.addPass(this.bloom);
    composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    composer.addPass(this.grade);
    if (this.q.smaa) composer.addPass(new SMAAPass(size.x, size.y));
    this.composer = composer;
  }

  resize(w = globalThis.innerWidth, h = globalThis.innerHeight) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.composer?.setSize(w, h);
    this.streetMirror?.setSize(size.x, size.y);
    this.waterMirror?.setSize(size.x, size.y);
    if (this.grade) this.grade.uniforms.uAspect.value = w / h;
  }

  render(dt) {
    this.clock += dt;
    this.grade.uniforms.uTime.value = this.clock;
    const r = this.renderer;
    this.camera.updateMatrixWorld();
    this.streetMirror.render(r, this.scene, this.camera);
    this.waterMirror.render(r, this.scene, this.camera);
    r.shadowMap.needsUpdate = true;
    this.composer.render(dt);
    this.watch(dt);
  }

  /** Step down if the frame rate has been poor for three seconds. Never up. */
  watch(dt) {
    if (!this.autoAdjust) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 180) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes.length = 0;
    const at = QUALITY_ORDER.indexOf(this.level);
    if (avg > 1 / 45 && at > 0) this.setQuality(QUALITY_ORDER[at - 1]);
  }
}
