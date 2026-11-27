import * as THREE from 'three';

/**
 * A horizontal mirror at height `y`: the scene rendered upside down into a
 * small target with mipmaps, so a surface can sample a blurred reflection at
 * whatever roughness it likes.
 *
 * Two of these do most of the work of making the night look wet: one for the
 * street (puddles, the sheen on the paving) and one for the canal. Webfiba's
 * floor mirror with the height made a parameter, because a canal is a metre
 * and a bit below the street and a reflection taken in the wrong plane puts
 * the lights of the far bank in the wrong place on the water.
 */
export class PlanarMirror {
  constructor(y, scale) {
    this.y = y;
    this.scale = scale;
    this.camera = new THREE.PerspectiveCamera();
    this.target = new THREE.WebGLRenderTarget(16, 16, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      colorSpace: THREE.LinearSRGBColorSpace,
    });
    this.matrix = new THREE.Matrix4();
    this.enabled = scale > 0;
    /** Objects that must not see themselves: the mirror surface itself. */
    this.hide = [];
    this._look = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this._plane = new THREE.Plane();
    this._clip = new THREE.Vector4();
    this._q = new THREE.Vector4();
  }

  setSize(w, h) {
    if (!this.enabled) return;
    this.target.setSize(Math.max(64, Math.floor(w * this.scale)), Math.max(64, Math.floor(h * this.scale)));
  }

  render(renderer, scene, camera) {
    if (!this.enabled) return;
    const cam = this.camera;
    const y = this.y;
    cam.copy(camera);
    cam.position.set(camera.position.x, 2 * y - camera.position.y, camera.position.z);
    const look = this._look.set(0, 0, -1).applyQuaternion(camera.quaternion);
    look.y = -look.y;
    const up = this._up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    up.y = -up.y;
    cam.up.copy(up);
    cam.lookAt(cam.position.clone().add(look));
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);

    // Oblique near plane: nothing below the mirror leaks into it.
    const plane = this._plane.set(new THREE.Vector3(0, 1, 0), -y);
    plane.applyMatrix4(cam.matrixWorldInverse);
    const clip = this._clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const proj = cam.projectionMatrix;
    const q = this._q.set(
      (Math.sign(clip.x) + proj.elements[8]) / proj.elements[0],
      (Math.sign(clip.y) + proj.elements[9]) / proj.elements[5],
      -1,
      (1 + proj.elements[10]) / proj.elements[14],
    );
    clip.multiplyScalar(2 / clip.dot(q));
    proj.elements[2] = clip.x;
    proj.elements[6] = clip.y;
    proj.elements[10] = clip.z + 1;
    proj.elements[14] = clip.w;
    cam.projectionMatrixInverse.copy(proj).invert();

    this.matrix.set(
      0.5, 0, 0, 0.5,
      0, 0.5, 0, 0.5,
      0, 0, 0.5, 0.5,
      0, 0, 0, 1,
    );
    this.matrix.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);

    const target = renderer.getRenderTarget();
    const shadowAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    // Hide, and afterwards put back exactly as it was: something hidden for
    // its own reasons must not be switched on by the mirror.
    const was = this.hide.map((o) => o.visible);
    for (const o of this.hide) o.visible = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, cam);
    this.hide.forEach((o, i) => { o.visible = was[i]; });
    renderer.setRenderTarget(target);
    renderer.shadowMap.autoUpdate = shadowAuto;
  }
}
