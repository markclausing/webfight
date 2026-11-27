/**
 * The smear a fist or a foot leaves through the air: a ribbon along the path
 * of the striking limb over the last tenth of a second, wide at the limb and
 * thinning to nothing behind it, always turned to face the camera. It is what
 * a cartoonist draws so that a still frame still moves - and it tells the eye
 * where the blow came from before it lands.
 *
 * Render-only: it reads the figure's bones, never the simulation.
 */

import * as THREE from 'three';

const N = 28;
export const LIFE = 0.11;
const _to = new THREE.Vector3();
const _d = new THREE.Vector3();
const _side = new THREE.Vector3();

export class Smear {
  constructor(scene) {
    this.pts = [];
    /** How long the trail hangs in the air: longer for a spin, to draw the ring. */
    this.life = LIFE;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(N * 2 * 3);
    this.fade = new Float32Array(N * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('fade', new THREE.BufferAttribute(this.fade, 1));
    const idx = [];
    for (let i = 0; i < N - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(1.0, 0.93, 0.82) } },
      vertexShader: /* glsl */ `
        attribute float fade;
        varying float vFade;
        void main() {
          vFade = fade;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vFade;
        void main() {
          gl_FragColor = vec4(uColor * 1.5, vFade * 0.7);
        }`,
      // Drawn over the bodies, the way a cartoonist draws it: a smear hidden
      // behind the leg that made it tells nobody anything.
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 45;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Where the limb is now; `width` is how fat the smear is at the limb. */
  push(p, time, width) {
    const last = this.pts[0];
    if (last && last.p.distanceToSquared(p) < 1e-6) {
      last.t = time;
      return;
    }
    this.pts.unshift({ p: p.clone(), t: time, w: width });
    if (this.pts.length > N) this.pts.length = N;
  }

  update(time, camera) {
    const life = this.life;
    while (this.pts.length && time - this.pts[this.pts.length - 1].t > life) this.pts.pop();
    const n = this.pts.length;
    this.mesh.visible = n > 1;
    if (n < 2) return;
    for (let i = 0; i < N; i++) {
      const pt = this.pts[Math.min(i, n - 1)];
      const prev = this.pts[Math.max(0, Math.min(i, n - 1) - 1)];
      const next = this.pts[Math.min(n - 1, i + 1)];
      // Across the path, facing the camera.
      _d.subVectors(prev.p, next.p);
      _to.subVectors(camera.position, pt.p);
      _side.crossVectors(_d, _to).normalize();
      const along = i < n ? 1 - i / (n - 1) : 0;
      const age = 1 - Math.min(1, (time - pt.t) / life);
      const w = pt.w * along * (0.35 + 0.65 * age);
      this.pos.set([pt.p.x + _side.x * w, pt.p.y + _side.y * w, pt.p.z + _side.z * w], i * 6);
      this.pos.set([pt.p.x - _side.x * w, pt.p.y - _side.y * w, pt.p.z - _side.z * w], i * 6 + 3);
      const f = i < n ? along * age : 0;
      this.fade[i * 2] = f;
      this.fade[i * 2 + 1] = f;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.fade.needsUpdate = true;
  }

  dispose(scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
