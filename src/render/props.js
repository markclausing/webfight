/**
 * The furniture of a canal at night: lamp posts, Amsterdammertjes, bikes by
 * the hundred, elms, a brick bridge strung with bulbs, a houseboat, neon.
 *
 * Everything that repeats is instanced or merged. A bike is a few hundred
 * triangles in four colours baked into its vertices, so forty of them are one
 * draw call; the leaves of every tree on the street are one mesh.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { withLamps, NOISE } from './glsl.js';
import { rng } from './rng.js';
import { glowTexture, leafTexture, neonTexture } from './textures.js';
import { pane } from './city.js';

const WARM = new THREE.Color(1.0, 0.62, 0.3);

function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  const col = new THREE.Color(color);
  for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

/** A cylinder from a to b. */
function rod(a, b, r, color, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a);
  const L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1, false);
  g.translate(0, L / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return colored(g, color);
}

function lathe(profile, color, seg = 16) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  return colored(g, color);
}

// --- lamp posts ----------------------------------------------------------------

/**
 * The canal lantern: a cast-iron post in the city's dark green, a four-sided
 * lantern on top with a little crown. Returns the group and where each light
 * actually is, which is what the real and the fake lamps both want.
 */
export function buildLamps(lamps, positions, { cones = true } = {}) {
  const group = new THREE.Group();
  const iron = 0x0f1a15;
  const parts = [];
  // The post: a stepped base, a fluted shaft, a collar.
  parts.push(lathe([
    [0.0001, 0], [0.17, 0], [0.17, 0.08], [0.13, 0.12], [0.13, 0.42], [0.09, 0.5],
    [0.075, 0.56], [0.06, 1.2], [0.05, 3.0], [0.07, 3.08], [0.07, 3.16], [0.04, 3.2], [0.0001, 3.22],
  ], iron, 14));
  // Arms holding the lantern.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    parts.push(rod(new THREE.Vector3(0, 3.12, 0), new THREE.Vector3(Math.cos(a) * 0.16, 3.3, Math.sin(a) * 0.16), 0.012, iron, 4));
  }
  // The lantern frame: a square, wider at the top, and its crown.
  const frame = new THREE.CylinderGeometry(0.2, 0.14, 0.04, 4, 1);
  frame.rotateY(Math.PI / 4);
  frame.translate(0, 3.3, 0);
  parts.push(colored(frame, iron));
  const top = new THREE.CylinderGeometry(0.27, 0.27, 0.05, 4, 1);
  top.rotateY(Math.PI / 4);
  top.translate(0, 3.78, 0);
  parts.push(colored(top, iron));
  const crown = new THREE.ConeGeometry(0.22, 0.28, 4, 1);
  crown.rotateY(Math.PI / 4);
  crown.translate(0, 3.94, 0);
  parts.push(colored(crown, iron));
  parts.push(colored(new THREE.SphereGeometry(0.04, 8, 6).translate(0, 4.1, 0), iron));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    parts.push(rod(
      new THREE.Vector3(Math.cos(a) * 0.14, 3.32, Math.sin(a) * 0.14),
      new THREE.Vector3(Math.cos(a) * 0.26, 3.77, Math.sin(a) * 0.26), 0.012, iron, 4,
    ));
  }
  const postGeo = mergeGeometries(parts, false);
  const ironMat = withLamps(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.32, metalness: 0.55,
  }), lamps);
  const posts = new THREE.InstancedMesh(postGeo, ironMat, positions.length);
  posts.castShadow = true;
  posts.receiveShadow = true;

  // The glass: a warm glow, bright enough to bloom.
  const glassGeo = new THREE.CylinderGeometry(0.25, 0.14, 0.44, 4, 1, true);
  glassGeo.rotateY(Math.PI / 4);
  glassGeo.translate(0, 3.54, 0);
  const glassMat = new THREE.MeshBasicMaterial({ color: WARM.clone().multiplyScalar(5.5), side: THREE.DoubleSide });
  const glass = new THREE.InstancedMesh(glassGeo, glassMat, positions.length);
  // The flame inside, brighter still.
  const coreGeo = new THREE.SphereGeometry(0.07, 10, 8);
  coreGeo.translate(0, 3.5, 0);
  const core = new THREE.InstancedMesh(coreGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.55).multiplyScalar(14) }), positions.length);

  const m = new THREE.Matrix4();
  const heads = [];
  positions.forEach((p, i) => {
    m.makeTranslation(p.x, p.y ?? 0, p.z);
    posts.setMatrixAt(i, m);
    glass.setMatrixAt(i, m);
    core.setMatrixAt(i, m);
    heads.push(new THREE.Vector3(p.x, (p.y ?? 0) + 3.5, p.z));
  });
  group.add(posts, glass, core);

  // Halos in the rain.
  const glow = glowTexture();
  for (const h of heads) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color: WARM.clone().multiplyScalar(0.7), blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true, fog: true,
    }));
    s.position.copy(h);
    s.scale.set(1.5, 1.5, 1);
    group.add(s);
    const s2 = s.clone();
    s2.material = s.material.clone();
    s2.material.color = WARM.clone().multiplyScalar(0.07);
    s2.scale.set(4.5, 4.5, 1);
    group.add(s2);
  }

  // A cone of light falling through the rain.
  if (cones) {
    const coneGeo = new THREE.CylinderGeometry(0.2, 3.2, 3.5, 32, 1, true);
    // Narrow at the lantern, wide on the ground.
    coneGeo.translate(0, 3.5 / 2, 0);
    const coneMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uColor: { value: WARM.clone() }, uStrength: { value: 0.05 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        varying vec3 vN; varying vec3 vV; varying float vH; varying vec3 vW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vH = position.y / 3.5;
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime, uStrength; uniform vec3 uColor;
        varying vec3 vN; varying vec3 vV; varying float vH; varying vec3 vW;
        ${NOISE}
        void main() {
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
          float fall = smoothstep(0.0, 0.25, vH) * pow(vH, 0.7);
          float mist = 0.65 + 0.35 * vnoise(vec2(vW.x * 1.3 + vW.z, vW.y * 2.0 + uTime * 1.5));
          gl_FragColor = vec4(uColor * uStrength * edge * fall * mist, 1.0);
        }
      `,
    });
    for (const h of heads) {
      const c = new THREE.Mesh(coneGeo, coneMat);
      c.position.set(h.x, h.y - 3.5, h.z);
      c.renderOrder = 5;
      group.add(c);
    }
    group.userData.coneMat = coneMat;
  }
  return { group, heads };
}

// --- Amsterdammertjes ----------------------------------------------------------

export function buildBollards(lamps, positions) {
  const geo = lathe([
    [0.0001, 0], [0.11, 0], [0.11, 0.05], [0.085, 0.1], [0.07, 0.2], [0.062, 0.72],
    [0.075, 0.76], [0.075, 0.8], [0.06, 0.83], [0.065, 0.88], [0.04, 0.95], [0.0001, 0.97],
  ], 0x4a1712, 14);
  const mat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35 }), lamps);
  const mesh = new THREE.InstancedMesh(geo, mat, positions.length);
  const m = new THREE.Matrix4();
  positions.forEach((p, i) => {
    m.makeTranslation(p.x, 0, p.z);
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// --- bikes ---------------------------------------------------------------------

/**
 * A Dutch bike: upright, step-through, closed chain guard, a rack on the back,
 * the handlebars sweeping back towards you. Local space: along +x, wheels on
 * the ground at y = 0.
 */
export function bikeParts({ frame = 0x111111, crate = null } = {}) {
  const parts = [];
  const R = 0.34;
  const rear = new THREE.Vector3(-0.55, R, 0);
  const front = new THREE.Vector3(0.55, R, 0);
  // A wheel, about its own hub, so a moving bike can turn it.
  const wheel = [];
  {
    const o = new THREE.Vector3();
    const tyre = new THREE.TorusGeometry(R, 0.024, 6, 36);
    wheel.push(colored(tyre, 0x0a0a0a));
    wheel.push(colored(new THREE.TorusGeometry(R - 0.03, 0.008, 4, 36), 0x8a8a8a));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      wheel.push(rod(o, new THREE.Vector3(Math.cos(a) * (R - 0.03), Math.sin(a) * (R - 0.03), (i % 2 ? 0.02 : -0.02)), 0.0025, 0x9a9a9a, 3));
    }
    wheel.push(colored(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 8).rotateX(Math.PI / 2), 0x777777));
  }
  for (const c of [rear, front]) {
    const guard = new THREE.TorusGeometry(R + 0.04, 0.018, 4, 18, Math.PI * 0.95);
    guard.rotateZ(c === rear ? Math.PI * 0.1 : -Math.PI * 0.05);
    guard.translate(c.x, c.y, c.z);
    parts.push(colored(guard, frame));
  }
  const bb = new THREE.Vector3(-0.1, 0.3, 0);
  const seatTop = new THREE.Vector3(-0.28, 0.88, 0);
  const head = new THREE.Vector3(0.4, 0.92, 0);
  const headLow = new THREE.Vector3(0.46, 0.7, 0);
  // Step-through: the down tube bends low.
  const curve = new THREE.QuadraticBezierCurve3(headLow, new THREE.Vector3(0.05, 0.25, 0), bb);
  parts.push(colored(new THREE.TubeGeometry(curve, 10, 0.022, 6, false), frame));
  const curve2 = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.43, 0.8, 0), new THREE.Vector3(0.1, 0.45, 0), new THREE.Vector3(-0.2, 0.55, 0));
  parts.push(colored(new THREE.TubeGeometry(curve2, 10, 0.016, 6, false), frame));
  parts.push(rod(bb, seatTop, 0.02, frame));
  parts.push(rod(head, headLow, 0.024, frame));
  parts.push(rod(headLow, front, 0.016, frame));
  parts.push(rod(bb, rear, 0.014, frame));
  parts.push(rod(new THREE.Vector3(-0.25, 0.8, 0), rear, 0.012, frame));
  // Chain guard: a closed black case.
  const cg = new THREE.BoxGeometry(0.62, 0.12, 0.05);
  cg.translate(-0.33, 0.33, 0.05);
  parts.push(colored(cg, 0x0c0c0c));
  // Saddle, brown and sprung.
  const saddle = new THREE.SphereGeometry(0.1, 10, 6);
  saddle.scale(1.3, 0.35, 0.8);
  saddle.translate(-0.3, 0.92, 0);
  parts.push(colored(saddle, 0x3a2416));
  // Handlebars sweeping back, and the bell by the right grip.
  const bars = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 1.02, -0.27), new THREE.Vector3(0.36, 1.0, -0.2), new THREE.Vector3(0.4, 0.97, 0),
    new THREE.Vector3(0.36, 1.0, 0.2), new THREE.Vector3(0.2, 1.02, 0.27),
  ]);
  parts.push(colored(new THREE.TubeGeometry(bars, 12, 0.013, 5, false), 0x9a9a9a));
  for (const zz of [-0.27, 0.27]) {
    const grip = new THREE.CylinderGeometry(0.018, 0.018, 0.1, 6);
    grip.rotateZ(Math.PI / 2);
    grip.translate(0.17, 1.02, zz);
    parts.push(colored(grip, 0x1b120c));
  }
  const bell = new THREE.SphereGeometry(0.026, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  bell.translate(0.3, 1.02, 0.19);
  parts.push(colored(bell, 0xd0d0d0));
  // The rack over the back wheel.
  const rack = new THREE.BoxGeometry(0.42, 0.015, 0.14);
  rack.translate(-0.55, 0.76, 0);
  parts.push(colored(rack, 0x222222));
  parts.push(rod(new THREE.Vector3(-0.72, 0.76, 0.06), new THREE.Vector3(-0.55, R, 0.06), 0.006, 0x222222, 3));
  parts.push(rod(new THREE.Vector3(-0.72, 0.76, -0.06), new THREE.Vector3(-0.55, R, -0.06), 0.006, 0x222222, 3));
  // A headlamp.
  parts.push(colored(new THREE.CylinderGeometry(0.03, 0.035, 0.06, 8).rotateZ(Math.PI / 2).translate(0.5, 0.82, 0), 0x777777));
  if (crate) {
    // A plastic crate on a front carrier: the city's luggage.
    const k = new THREE.BoxGeometry(0.36, 0.25, 0.42);
    k.translate(0.62, 0.95, 0);
    parts.push(colored(k, crate));
  }
  // Cranks and pedals, about the bottom bracket.
  const crank = [];
  {
    for (const [sgn, zz] of [[1, 0.075], [-1, -0.075]]) {
      crank.push(rod(new THREE.Vector3(0, 0, zz), new THREE.Vector3(0, -0.17 * sgn, zz), 0.012, 0x888888, 4));
      const pedal = new THREE.BoxGeometry(0.1, 0.02, 0.08);
      pedal.translate(0, -0.17 * sgn, zz + Math.sign(zz) * 0.05);
      crank.push(colored(pedal, 0x222222));
    }
    crank.push(colored(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 16).rotateX(Math.PI / 2).translate(0, 0, 0.06), 0x555555));
  }
  return {
    frame: mergeGeometries(parts, false),
    wheel: mergeGeometries(wheel, false),
    crank: mergeGeometries(crank, false),
    rear, front, bb, R,
  };
}

export function bikeGeometry(opts) {
  const p = bikeParts(opts);
  return mergeGeometries([
    p.frame,
    p.wheel.clone().translate(p.rear.x, p.rear.y, p.rear.z),
    p.wheel.clone().translate(p.front.x, p.front.y, p.front.z),
    p.crank.clone().translate(p.bb.x, p.bb.y, p.bb.z),
  ], false);
}

export function buildBikes(lamps, placements, seed = 5) {
  const R = rng(seed);
  const variants = [
    bikeGeometry({ frame: 0x0d0d0e }),
    bikeGeometry({ frame: 0x16301f }),
    bikeGeometry({ frame: 0x1c2c44, crate: 0x1a1a1a }),
    bikeGeometry({ frame: 0xbfb49a, crate: 0x8a1b14 }),
    bikeGeometry({ frame: 0x5a1a18 }),
  ];
  const mat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 }), lamps);
  const byVariant = variants.map(() => []);
  for (const p of placements) byVariant[p.variant ?? R.int(0, variants.length - 1)].push(p);
  const group = new THREE.Group();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  byVariant.forEach((list, vi) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(variants[vi], mat, list.length);
    list.forEach((p, i) => {
      e.set(p.lean ?? 0, p.yaw ?? 0, 0, 'YXZ');
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(1, 1, 1));
      mesh.setMatrixAt(i, m);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  return group;
}

/** A row of bikes in a rack, perpendicular to the edge they stand along. */
export function bikeRack(from, along, count, yaw, R) {
  const out = [];
  for (let i = 0; i < count; i++) {
    if (R.chance(0.12)) continue;
    out.push({
      x: from.x + along.x * i * 0.62 + R.range(-0.05, 0.05),
      z: from.z + along.z * i * 0.62 + R.range(-0.05, 0.05),
      yaw: yaw + R.range(-0.12, 0.12),
      lean: R.range(-0.05, 0.05),
    });
  }
  return out;
}

// --- trees ---------------------------------------------------------------------

/**
 * Elms. A trunk and a few limbs, and a canopy of leaf cards whose normals
 * point out from the middle of the crown, so the light from the lamps below
 * catches the underside of the whole tree rather than of each card.
 */
export function buildTrees(lamps, positions, seed = 11) {
  const R = rng(seed);
  const bark = [];
  const cards = [];
  for (const p of positions) {
    const s = p.scale ?? R.range(0.85, 1.15);
    const h0 = 3.6 * s;
    const trunk = new THREE.CylinderGeometry(0.16 * s, 0.24 * s, h0, 10, 4);
    trunk.translate(p.x, h0 / 2, p.z);
    bark.push(colored(trunk, 0x2a2420));
    const crown = new THREE.Vector3(p.x, h0 + 3.0 * s, p.z);
    const limbs = R.int(3, 5);
    for (let i = 0; i < limbs; i++) {
      const a = R.range(0, Math.PI * 2);
      const end = new THREE.Vector3(p.x + Math.cos(a) * 2.0 * s, h0 + R.range(2.0, 3.4) * s, p.z + Math.sin(a) * 2.0 * s);
      bark.push(rod(new THREE.Vector3(p.x, h0 - 0.2, p.z), end, 0.09 * s, 0x2a2420, 6));
    }
    const n = Math.round(150 * s);
    for (let i = 0; i < n; i++) {
      // Points in a squashed sphere, biased to the shell.
      const u = R.range(-1, 1);
      const th = R.range(0, Math.PI * 2);
      const rr = Math.pow(R(), 0.35);
      const dir = new THREE.Vector3(Math.sqrt(1 - u * u) * Math.cos(th), u, Math.sqrt(1 - u * u) * Math.sin(th));
      const c = crown.clone().add(new THREE.Vector3(dir.x * 3.4 * s * rr, dir.y * 2.4 * s * rr, dir.z * 3.4 * s * rr));
      const size = R.range(1.1, 1.7) * s;
      const g = new THREE.PlaneGeometry(size, size);
      g.rotateX(R.range(0, Math.PI));
      g.rotateY(R.range(0, Math.PI));
      g.rotateZ(R.range(0, Math.PI));
      g.translate(c.x, c.y, c.z);
      // Normals from the crown's centre, a little of the card's own mixed in.
      const nrm = g.attributes.normal;
      const out = c.clone().sub(crown).normalize();
      for (let k = 0; k < nrm.count; k++) {
        const v = new THREE.Vector3(nrm.getX(k), nrm.getY(k), nrm.getZ(k)).multiplyScalar(0.3).add(out).normalize();
        nrm.setXYZ(k, v.x, v.y, v.z);
      }
      cards.push(colored(g, new THREE.Color().setHSL(R.range(0.22, 0.3), 0.35, R.range(0.22, 0.34))));
    }
  }
  const barkMat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), lamps);
  const trunks = new THREE.Mesh(mergeGeometries(bark, false), barkMat);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  const leafMat = withLamps(new THREE.MeshStandardMaterial({
    vertexColors: true, map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.65,
  }), lamps, (shader) => {
    // Leaves let light through: lamps below show on the top side as well.
    shader.fragmentShader = shader.fragmentShader.replace('totalEmissiveRadiance += diffuseColor.rgb * fakeLamps(vWPos, normalize(vWNormal));',
      'totalEmissiveRadiance += diffuseColor.rgb * (fakeLamps(vWPos, normalize(vWNormal)) + 0.45 * fakeLamps(vWPos, -normalize(vWNormal)));');
  });
  const leaves = new THREE.Mesh(mergeGeometries(cards, false), leafMat);
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  const group = new THREE.Group();
  group.add(trunks, leaves);
  return group;
}

// --- the bridge ----------------------------------------------------------------

/**
 * A humped brick bridge across a canal that runs away from the camera, its
 * arch and its parapet picked out in bulbs: the picture on every postcard.
 * `x` is the middle of the canal, `z` the face towards the camera, `span` the
 * width of the water.
 */
export function buildBridge(materials, lamps, { x, z, span = 12, width = 8, rise = 0.9, seed = 2 }) {
  const group = new THREE.Group();
  const half = span / 2 + 2.6;
  const crownY = 0.35;
  const springY = -1.6;
  const archHalf = span / 2 - 0.6;
  const deck = (u) => rise * Math.max(0, Math.cos((u / half) * Math.PI / 2)) ** 1.4;
  const shape = new THREE.Shape();
  const N = 24;
  shape.moveTo(-half, -3);
  shape.lineTo(half, -3);
  for (let i = N; i >= 0; i--) {
    const u = -half + (2 * half * i) / N;
    shape.lineTo(u, deck(u));
  }
  shape.lineTo(-half, -3);
  const hole = new THREE.Path();
  hole.moveTo(-archHalf, -3.2 + 0.25);
  for (let i = 0; i <= N; i++) {
    const a = Math.PI - (i / N) * Math.PI;
    hole.lineTo(Math.cos(a) * archHalf, springY + Math.sin(a) * (crownY - springY));
  }
  hole.lineTo(archHalf, -3.2 + 0.25);
  hole.lineTo(-archHalf, -3.2 + 0.25);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 1 });
  geo.translate(x, 0, z - width);
  const body = new THREE.Mesh(colored(geo, 0x4a2a20), materials.quay);
  body.receiveShadow = true;
  group.add(body);

  // The deck: a road surface following the hump.
  const deckGeo = new THREE.PlaneGeometry(2 * half, width, N, 1);
  deckGeo.rotateX(-Math.PI / 2);
  const pos = deckGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, deck(pos.getX(i)) + 0.01);
  deckGeo.computeVertexNormals();
  deckGeo.translate(x, 0, z - width / 2);
  group.add(new THREE.Mesh(colored(deckGeo, 0x2b211d), materials.stone));

  // Parapets: a brick wall with stone on top, both sides.
  const parapet = [];
  for (const zz of [z - 0.15, z - width + 0.15]) {
    for (let i = 0; i < N; i++) {
      const u0 = -half + (2 * half * i) / N;
      const u1 = -half + (2 * half * (i + 1)) / N;
      const y0 = deck(u0);
      const y1 = deck(u1);
      const L = Math.hypot(u1 - u0, y1 - y0);
      const g = new THREE.BoxGeometry(L + 0.02, 0.75, 0.3);
      g.translate(0, 0.375, 0);
      g.rotateZ(Math.atan2(y1 - y0, u1 - u0));
      g.translate(x + (u0 + u1) / 2, (y0 + y1) / 2, zz);
      parapet.push(colored(g.toNonIndexed(), 0x4a2a20));
      const c = new THREE.BoxGeometry(L + 0.02, 0.08, 0.38);
      c.translate(0, 0.79, 0);
      c.rotateZ(Math.atan2(y1 - y0, u1 - u0));
      c.translate(x + (u0 + u1) / 2, (y0 + y1) / 2, zz);
      parapet.push(colored(c.toNonIndexed(), 0x9a958c));
    }
  }
  const par = new THREE.Mesh(mergeGeometries(parapet, false), materials.quay);
  par.castShadow = true;
  par.receiveShadow = true;
  group.add(par);

  // The bulbs: round the arch on both faces, and along both parapets.
  const bulbs = [];
  for (const zz of [z + 0.06, z - width - 0.06]) {
    const M = 34;
    for (let i = 0; i <= M; i++) {
      const a = Math.PI - (i / M) * Math.PI;
      bulbs.push(new THREE.Vector3(x + Math.cos(a) * (archHalf + 0.12), springY + Math.sin(a) * (crownY - springY + 0.12), zz));
    }
  }
  for (const zz of [z - 0.02, z - width + 0.02]) {
    const M = 40;
    for (let i = 0; i <= M; i++) {
      const u = -half + 0.3 + ((2 * half - 0.6) * i) / M;
      bulbs.push(new THREE.Vector3(x + u, deck(u) + 0.86, zz));
    }
  }
  const bulbGeo = new THREE.SphereGeometry(0.055, 8, 6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.78, 0.5).multiplyScalar(9) });
  const bm = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbs.length);
  const m = new THREE.Matrix4();
  bulbs.forEach((b, i) => {
    m.makeTranslation(b.x, b.y, b.z);
    bm.setMatrixAt(i, m);
  });
  group.add(bm);
  group.userData.glowPoints = [
    new THREE.Vector3(x, crownY + 0.2, z + 0.4),
    new THREE.Vector3(x - archHalf, -0.6, z + 0.4),
    new THREE.Vector3(x + archHalf, -0.6, z + 0.4),
  ];
  return group;
}

// --- a houseboat ---------------------------------------------------------------

export function buildHouseboat(materials, glassMat, lamps, { x, z, length = 16, seed = 4, facing = 1 }) {
  const R = rng(seed);
  const parts = [];
  const hull = new THREE.BoxGeometry(length, 1.1, 4.2);
  hull.translate(0, -1.25 + 0.3, 0);
  parts.push(colored(hull, 0x141414));
  const cabinL = length * 0.86;
  const cabin = new THREE.BoxGeometry(cabinL, 2.2, 3.6);
  cabin.translate(0, 0.5, 0);
  parts.push(colored(cabin, R.pick([0x1f3a30, 0x3b2a1e, 0x26303a, 0x2c2220])));
  const roof = new THREE.BoxGeometry(cabinL + 0.3, 0.12, 3.9);
  roof.translate(0, 1.66, 0);
  parts.push(colored(roof, 0x111111));
  const wood = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), lamps);
  const body = new THREE.Mesh(mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p), false), wood);
  body.receiveShadow = true;
  // Windows along the side towards the camera.
  const panes = [];
  const n = Math.floor(cabinL / 1.6);
  for (let i = 0; i < n; i++) {
    const wx = -cabinL / 2 + 0.8 + i * 1.6;
    const on = R.chance(0.65) ? R.range(0.7, 1.0) : 0;
    panes.push(pane(1.0, 0.9, wx, 0.6, 1.81 * facing, [R(), on, 0, 2]));
  }
  const glass = new THREE.Mesh(mergeGeometries(panes, false), glassMat);
  const group = new THREE.Group();
  group.add(body, glass);
  // Pot plants on the roof.
  const pots = [];
  for (let i = 0; i < 6; i++) {
    const px = R.range(-cabinL / 2 + 0.5, cabinL / 2 - 0.5);
    const p = new THREE.SphereGeometry(R.range(0.25, 0.45), 8, 6);
    p.translate(px, 1.95, R.range(-1.2, 1.2));
    pots.push(colored(p, new THREE.Color().setHSL(0.27, 0.35, 0.12)));
  }
  const potMat = withLamps(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), lamps);
  group.add(new THREE.Mesh(mergeGeometries(pots, false), potMat));
  if (facing < 0) group.rotation.y = Math.PI;
  group.position.set(x, 0, z);
  return group;
}

// --- neon ----------------------------------------------------------------------

export function buildNeon(text, color, { x, y, z, w = 2.6, h = 0.65, rotY = 0, intensity = 2.2, frame = false }) {
  const t = neonTexture(text, color, { frame });
  const mat = new THREE.MeshBasicMaterial({
    map: t, color: new THREE.Color(intensity, intensity, intensity), blending: THREE.AdditiveBlending,
    transparent: true, depthWrite: false, fog: true,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  return mesh;
}
