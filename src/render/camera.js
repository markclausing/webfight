import * as THREE from 'three';

/**
 * The fight camera.
 *
 * The play window is a width in metres, not a share of the screen: the
 * simulation will keep everybody inside `width` metres of street, and this
 * places the camera so exactly that much is in view at the depth of the fight,
 * whatever shape the screen is. A phone held upright sees the same stretch of
 * street and more sky above it; nobody gets to see an enemy that another
 * player cannot.
 *
 * A long-ish lens and a camera a few metres up: enough height to read who is
 * standing in front of whom, little enough that the houses across the water
 * stand up like a backdrop rather than lying down like a map.
 */
export const FIGHT = {
  width: 12.5,     // metres of street in view at the depth of the fight
  focusY: 1.5,    // what the camera looks at, above the street
  focusZ: 0.2,     // ...and at what depth
  pitch: 0.05,    // radians down
  fov: 34,
};

export function frameFight(camera, x, opts = {}) {
  const o = { ...FIGHT, ...opts };
  if (camera.fov !== o.fov) {
    camera.fov = o.fov;
    camera.updateProjectionMatrix();
  }
  const halfV = THREE.MathUtils.degToRad(camera.fov) / 2;
  const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
  const dist = (o.width / 2) / Math.tan(halfH);
  camera.position.set(x, o.focusY + Math.sin(o.pitch) * dist, o.focusZ + Math.cos(o.pitch) * dist);
  camera.lookAt(x, o.focusY, o.focusZ);
  camera.updateMatrixWorld();
  return dist;
}
