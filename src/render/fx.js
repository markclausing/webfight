/**
 * The bits that make a hit land: a flash of light at the point of contact,
 * spokes of light round it, and the word - in Dutch, in a comic-book burst.
 */

import * as THREE from 'three';
import { canvas, glowTexture, onomatopoeia } from './textures.js';
import { LAMPS } from './glsl.js';

let starTex = null;
function starTexture() {
  if (starTex) return starTex;
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  const spokes = 10;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2 + (i % 2) * 0.15;
    const len = (i % 2 ? 0.32 : 0.48) * S;
    const grd = g.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(Math.cos(a + Math.PI / 2) * 7, Math.sin(a + Math.PI / 2) * 7);
    g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    g.lineTo(Math.cos(a - Math.PI / 2) * 7, Math.sin(a - Math.PI / 2) * 7);
    g.fill();
  }
  starTex = new THREE.CanvasTexture(c);
  return starTex;
}

/** A spark of impact: a hot core, a halo, spokes. */
export function hitSpark(position, size = 1) {
  const group = new THREE.Group();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: new THREE.Color(1.0, 0.78, 0.45).multiplyScalar(3.5),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  glow.scale.set(0.9 * size, 0.9 * size, 1);
  const star = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starTexture(), color: new THREE.Color(1.0, 0.92, 0.75).multiplyScalar(4),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, rotation: 0.3,
  }));
  star.scale.set(1.1 * size, 1.1 * size, 1);
  group.add(glow, star);
  group.position.copy(position);
  // A real light, for a moment: the faces nearby flash.
  const flash = new THREE.PointLight(0xffc890, 6, 3.5, 2);
  group.add(flash);
  return group;
}

/** The word, always on top, a little tilted. */
export function word(text, position, size = 1.3, colors) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: onomatopoeia(text, colors), depthTest: false, depthWrite: false, transparent: true,
  }));
  s.scale.set(size * 1.6, size, 1);
  s.position.copy(position);
  s.renderOrder = 50;
  return s;
}

// --- drips -----------------------------------------------------------------------

const MAX_EMIT = 48;

/**
 * Water dripping off people: from fists, chins, the hem of a coat. Each
 * emitter is a point on a bone; each drop hangs there a moment, swells, lets
 * go and falls, lit by whatever lamp is nearest - which is all a drop is at
 * night, a bright point in the dark.
 */
export class Drips {
  constructor(scene, lamps, { perEmitter = 2 } = {}) {
    this.emitters = [];
    const count = MAX_EMIT * perEmitter;
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.translate(0, 0.5, 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.attributes.position = quad.attributes.position;
    geo.attributes.uv = quad.attributes.uv;
    const a = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      a.set([i % MAX_EMIT, Math.random(), 0.45 + Math.random() * 0.9, Math.random()], i * 4);
    }
    geo.setAttribute('aDrop', new THREE.InstancedBufferAttribute(a, 4));
    geo.instanceCount = count;
    this.uniforms = {
      uEmit: { value: Array.from({ length: MAX_EMIT }, () => new THREE.Vector3(0, -99, 0)) },
      uEmitCount: { value: 0 },
      uTime: { value: 0 },
      ...lamps,
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 aDrop;
        uniform vec3 uEmit[${MAX_EMIT}];
        uniform int uEmitCount;
        uniform float uTime;
        varying vec2 vUv;
        varying float vB;
        ${LAMPS}
        void main() {
          vUv = uv;
          int ei = int(aDrop.x + 0.5);
          vec3 e = uEmit[ei];
          float t = fract(uTime * aDrop.z + aDrop.y);
          float hang = 0.45;
          float fall = max(0.0, t - hang) / aDrop.z;
          vec3 p = e + vec3((aDrop.w - 0.5) * 0.05, 0.0, (fract(aDrop.w * 7.3) - 0.5) * 0.05);
          p.y -= 4.9 * fall * fall;
          float alive = step(0.0, p.y) * step(aDrop.x + 0.5, float(uEmitCount));
          float len = 0.025 + min(9.8 * fall * 0.018, 0.14);
          float wid = 0.011 * (t < hang ? t / hang : 1.0);
          vec3 toCam = normalize(cameraPosition - p);
          vec3 side = normalize(cross(toCam, vec3(0.0, 1.0, 0.0)));
          vec3 wp = p + (side * position.x * wid + vec3(0.0, position.y * len, 0.0)) * alive;
          vec3 lit = fakeLamps(p, normalize(toCam + vec3(0.0, 0.5, 0.0)));
          vB = (dot(lit, vec3(0.4, 0.4, 0.2)) * 0.9 + 0.12) * alive;
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        varying float vB;
        void main() {
          float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
          float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
          gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * vB * across * along * 1.4, 1.0);
        }
      `,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    scene.add(this.mesh);
    this._v = new THREE.Vector3();
  }

  /** Drip from this bone, at this point in its own space. */
  add(bone, local = [0, 0, 0]) {
    if (this.emitters.length < MAX_EMIT) this.emitters.push({ bone, local: new THREE.Vector3(...local) });
  }

  /** The usual places on a soaked figure: both fists, the chin, the elbows. */
  addFigure(fig) {
    const H = fig.body.headR;
    this.add(fig.bones.handL, [0, -0.11, 0.01]);
    this.add(fig.bones.handR, [0, -0.11, 0.01]);
    this.add(fig.bones.jaw, [0, -H * 0.35, H * 0.55]);
    this.add(fig.bones.foreArmL, [0, 0.0, -0.03]);
    this.add(fig.bones.foreArmR, [0, 0.0, -0.03]);
  }

  update(time) {
    this.uniforms.uTime.value = time;
    this.emitters.forEach((e, i) => {
      this.uniforms.uEmit.value[i].copy(e.local).applyMatrix4(e.bone.matrixWorld);
    });
    this.uniforms.uEmitCount.value = this.emitters.length;
  }
}
