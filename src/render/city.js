/**
 * Canal houses, generated.
 *
 * Every house is a façade with its gable cut out of it - step, neck, bell,
 * spout or a straight cornice - windows punched through it, white stone along
 * the top, a hoisting beam under the gable and a body and a roof behind it.
 * They lean a little, forwards and to the side, the way the real ones do
 * after three hundred years on wooden piles.
 *
 * A row of thirty houses is merged into a handful of meshes - brick, stone,
 * roof, glass - so the whole far bank costs five draw calls. The brick is
 * drawn in the shader from the world position, so there are no textures to
 * load and a wall is as sharp up close as it is across the water.
 *
 * The windows are the heart of it. Each one is a pane with a few numbers on
 * it (lit or not, curtains or net curtains, a television, plants on the sill)
 * and the shader paints the rest: white frames and sash bars, a warm room
 * behind, the cold sky in the glass of the dark ones.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, LAMPS, withLamps } from './glsl.js';
import { rng } from './rng.js';

const BRICKS = [
  0x6a2e22, 0x5a2a20, 0x7a3a28, 0x4e2a22, 0x63362a, 0x3f2a24, 0x5c3326, 0x733c2c,
];
const PAINTED = [0xd6ccb4, 0xe2ddd2, 0x7f8180, 0x26302c, 0x5b2220, 0x31353a, 0xc9b48e];
const DOORS = [0x1d3a2c, 0x14171a, 0x4a1612, 0x1a2a44, 0x2c2a1c, 0x5a3a14];

// --- the parts of a house, in house space: x along the street, y up, z out of
// the façade towards the water. The front of the façade is at z = 0.

function gableContour(type, w, R) {
  // From the left corner of the cornice to the right, over the top.
  const pts = [];
  const cx = w / 2;
  if (type === 'step') {
    const steps = w > 6 ? R.int(3, 5) : R.int(2, 4);
    const top = Math.max(1.0, w * R.range(0.18, 0.26));
    const gh = Math.min(5.2, w * R.range(0.62, 0.78));
    const rise = gh / (steps + 0.6);
    const run = (w - top) / 2 / steps;
    let x = 0;
    let y = 0;
    pts.push([0, 0]);
    for (let i = 0; i < steps; i++) {
      y += rise;
      pts.push([x, y]);
      x += run;
      pts.push([x, y]);
    }
    pts.push([x, gh]);
    pts.push([w - x, gh]);
    for (let i = steps - 1; i >= 0; i--) {
      pts.push([w - x, y]);
      x -= run;
      pts.push([w - x, y]);
      y -= rise;
    }
    pts.push([w, 0]);
    return { pts, gh, top, kind: 'step' };
  }
  if (type === 'neck' || type === 'bell') {
    const nw = Math.max(1.6, w * R.range(0.36, 0.46));
    const s = type === 'neck' ? R.range(0.9, 1.4) : 0;
    const nh = type === 'neck' ? R.range(3.0, 3.8) : R.range(3.2, 4.2);
    const top = type === 'neck' ? R.range(0.6, 1.0) : R.range(0.5, 0.8);
    pts.push([0, 0]);
    const seg = 10;
    if (type === 'neck') {
      // Shoulders: a quarter curve in from the corner to the neck.
      for (let i = 1; i <= seg; i++) {
        const t = i / seg;
        const a = t * Math.PI / 2;
        pts.push([(cx - nw / 2) * Math.sin(a), s * (1 - Math.cos(a))]);
      }
      pts.push([cx - nw / 2, nh]);
    } else {
      // Bell: an S from the corner to the waist of the bell.
      for (let i = 1; i <= seg * 2; i++) {
        const t = i / (seg * 2);
        const bx = (cx - nw / 2) * (t - Math.sin(t * Math.PI * 2) * 0.12);
        const by = nh * (t * t * (3 - 2 * t));
        pts.push([bx, by]);
      }
    }
    // Top: a round or pointed pediment.
    const round = R.chance(0.55);
    for (let i = 1; i < seg; i++) {
      const t = i / seg;
      const px = cx - nw / 2 + nw * t;
      const py = nh + (round ? Math.sin(t * Math.PI) * top : (1 - Math.abs(t * 2 - 1)) * top);
      pts.push([px, py]);
    }
    pts.push([cx + nw / 2, nh]);
    if (type === 'neck') {
      for (let i = seg; i >= 1; i--) {
        const t = i / seg;
        const a = t * Math.PI / 2;
        pts.push([w - (cx - nw / 2) * Math.sin(a), s * (1 - Math.cos(a))]);
      }
    } else {
      for (let i = seg * 2; i >= 1; i--) {
        const t = i / (seg * 2);
        const bx = (cx - nw / 2) * (t - Math.sin(t * Math.PI * 2) * 0.12);
        const by = nh * (t * t * (3 - 2 * t));
        pts.push([w - bx, by]);
      }
    }
    pts.push([w, 0]);
    return { pts, gh: nh + top, top: nw, kind: type };
  }
  if (type === 'spout') {
    const gh = Math.min(5.5, w * R.range(0.7, 0.9));
    const top = 0.5;
    pts.push([0, 0], [cx - top / 2, gh], [cx + top / 2, gh], [w, 0]);
    return { pts, gh, top, kind: 'spout' };
  }
  // A straight cornice: the eighteenth century, when gables went out of fashion.
  pts.push([0, 0], [w, 0]);
  return { pts, gh: 0, top: w, kind: 'cornice' };
}

function boxAt(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y, z);
  return g;
}

function paint(geo, color) {
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  const col = new THREE.Color(color);
  for (let i = 0; i < n; i++) {
    c[i * 3] = col.r;
    c[i * 3 + 1] = col.g;
    c[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return geo;
}

/** A pane of glass (or a door) with the numbers the window shader reads. */
export function pane(w, h, x, y, z, win) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
  g.translate(x, y, z);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 4);
  const s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    a.set(win, i * 4);
    s.set([w, h], i * 2);
  }
  g.setAttribute('aWin', new THREE.BufferAttribute(a, 4));
  g.setAttribute('aSize', new THREE.BufferAttribute(s, 2));
  return g;
}

/**
 * One house. Returns its parts in house space; the caller places them.
 * `opts.lit` is the chance a window has somebody home behind it.
 */
function house(w, R, opts) {
  const parts = { brick: [], stone: [], roof: [], glass: [] };
  const floors = R.int(opts.minFloors ?? 3, opts.maxFloors ?? 5);
  const ground = R.range(3.6, 4.2);
  const heights = [ground];
  for (let i = 1; i <= floors; i++) heights.push(Math.max(2.5, R.range(3.0, 3.35) - i * 0.12));
  const Hc = heights.reduce((a, b) => a + b, 0);
  const type = R.pick(opts.gables || ['step', 'neck', 'neck', 'bell', 'bell', 'cornice', 'cornice', 'spout']);
  const gable = gableContour(w < 4.6 && type === 'step' ? 'spout' : type, w, R);
  const painted = R.chance(0.22);
  const wall = painted ? R.pick(PAINTED) : R.pick(BRICKS);
  const trim = R.chance(0.85) ? 0xd9d3c5 : 0x2a2622;

  // --- the façade outline with its gable, and the holes for the windows
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(w, 0);
  shape.lineTo(w, Hc);
  for (let i = gable.pts.length - 2; i >= 1; i--) {
    const [px, py] = gable.pts[i];
    shape.lineTo(px, Hc + py);
  }
  shape.lineTo(0, Hc);
  shape.lineTo(0, 0);

  const cols = w < 5.2 ? 2 : (w < 7.4 ? 3 : 4);
  const holes = [];
  const lit = opts.lit ?? 0.38;
  const reveal = 0.2;
  const winRow = (y0, fh, kindRow) => {
    const ww = Math.min(1.3, (w / cols) * R.range(0.5, 0.6));
    const wh = fh * (kindRow === 'ground' ? 0.62 : R.range(0.58, 0.66));
    const yb = y0 + (fh - wh) * (kindRow === 'ground' ? 0.62 : 0.55);
    for (let c = 0; c < cols; c++) {
      const xc = (w * (c + 0.5)) / cols;
      holes.push({ x: xc - ww / 2, y: yb, w: ww, h: wh, kind: 0 });
    }
  };

  // Ground floor: a door at one side, windows in the rest, sometimes a shop.
  const shop = opts.shop ?? R.chance(0.16);
  const doorCol = R.chance(0.5) ? 0 : cols - 1;
  const doorW = 1.1;
  const stoop = shop ? 0 : R.range(0.5, 1.1);
  const doorH = Math.min(2.45, ground - stoop - 0.9);
  if (shop) {
    holes.push({ x: 0.35, y: 0.35, w: w - 0.7, h: ground * 0.68, kind: 1 });
  } else {
    for (let c = 0; c < cols; c++) {
      const xc = (w * (c + 0.5)) / cols;
      if (c === doorCol) {
        holes.push({ x: xc - doorW / 2, y: stoop, w: doorW, h: doorH, kind: 2 });
        holes.push({ x: xc - doorW / 2, y: stoop + doorH + 0.12, w: doorW, h: 0.55, kind: 3 });
      } else {
        const ww = Math.min(1.3, (w / cols) * 0.56);
        holes.push({ x: xc - ww / 2, y: stoop + 0.7, w: ww, h: ground - stoop - 1.25, kind: 0 });
        if (stoop > 0.7) holes.push({ x: xc - ww / 2, y: 0.12, w: ww, h: stoop - 0.1, kind: 3 });
      }
    }
  }
  let y = ground;
  for (let f = 1; f < heights.length; f++) {
    winRow(y, heights[f], 'upper');
    y += heights[f];
  }
  // The gable: a window or two, and the hoist door at the top.
  if (gable.kind !== 'cornice' && gable.gh > 2.6) {
    const gw = Math.min(0.95, gable.top * 0.55);
    if (gable.kind === 'step' && gable.gh > 3.6 && w > 5.5) {
      holes.push({ x: w * 0.5 - 1.3 - gw / 2, y: Hc + 0.5, w: gw, h: 1.3, kind: 0 });
      holes.push({ x: w * 0.5 + 1.3 - gw / 2, y: Hc + 0.5, w: gw, h: 1.3, kind: 0 });
    } else {
      holes.push({ x: w * 0.5 - gw / 2, y: Hc + 0.45, w: gw, h: Math.min(1.5, gable.gh * 0.36), kind: 0 });
    }
    if (gable.gh > 3.8) {
      const hw = Math.min(0.7, gable.top * 0.6);
      holes.push({ x: w * 0.5 - hw / 2, y: Hc + gable.gh - 1.75, w: hw, h: 0.95, kind: 0 });
    }
  }

  // Every hole has to sit inside the outline and clear of every other one, or
  // the triangulation gives up and the house is left with no front at all.
  const outline = shape.getPoints();
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const a = outline[i];
      const b = outline[j];
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  };
  const m = 0.12;
  const ok = [];
  for (const h of holes) {
    if (h.z) continue;
    const fits = inside(h.x - m, h.y - m) && inside(h.x + h.w + m, h.y - m)
      && inside(h.x - m, h.y + h.h + m) && inside(h.x + h.w + m, h.y + h.h + m);
    const clear = ok.every((o) => h.x + h.w + 0.06 < o.x || o.x + o.w + 0.06 < h.x
      || h.y + h.h + 0.06 < o.y || o.y + o.h + 0.06 < h.y);
    if (fits && clear) ok.push(h);
  }
  holes.length = 0;
  holes.push(...ok);

  for (const h of holes) {
    const p = new THREE.Path();
    p.moveTo(h.x, h.y);
    p.lineTo(h.x, h.y + h.h);
    p.lineTo(h.x + h.w, h.y + h.h);
    p.lineTo(h.x + h.w, h.y);
    p.lineTo(h.x, h.y);
    shape.holes.push(p);
  }

  const depth = 0.32;
  const front = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  front.translate(0, 0, -depth);
  parts.brick.push(paint(front.toNonIndexed(), wall));

  // The house behind it. Darker, and mostly seen when a neighbour is shorter.
  const bodyD = 11;
  parts.brick.push(paint(boxAt(w - 0.04, Hc, bodyD, w / 2, Hc / 2, -depth - bodyD / 2),
    new THREE.Color(wall).multiplyScalar(0.7)));

  // The roof: a ridge running back from the gable.
  const rh = Math.max(2.2, gable.gh * 0.92);
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.05, 0);
  roofShape.lineTo(w + 0.05, 0);
  roofShape.lineTo(w / 2, rh);
  roofShape.lineTo(-0.05, 0);
  const roof = new THREE.ExtrudeGeometry(roofShape, { depth: bodyD * 0.85, bevelEnabled: false });
  roof.translate(0, Hc - 0.01, -depth - bodyD * 0.85 - (gable.kind === 'cornice' ? 0.6 : 0.05));
  parts.roof.push(paint(roof.toNonIndexed(), 0x1b1918));

  // White stone along the top of the gable.
  if (gable.kind !== 'cornice') {
    const pts = gable.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const L = Math.hypot(dx, dy);
      if (L < 0.01) continue;
      const g = new THREE.BoxGeometry(L + 0.06, 0.16, depth + 0.1).toNonIndexed();
      g.rotateZ(Math.atan2(dy, dx));
      g.translate((x0 + x1) / 2, Hc + (y0 + y1) / 2 - 0.02, -depth / 2 + 0.04);
      parts.stone.push(paint(g, trim));
    }
    // The hoisting beam with its hook.
    if (gable.gh > 2.8) {
      const top = Hc + gable.gh;
      parts.stone.push(paint(boxAt(0.16, 0.18, 1.0, w / 2, top - 0.45, 0.35), 0x1a1612));
      parts.stone.push(paint(boxAt(0.03, 0.3, 0.03, w / 2, top - 0.7, 0.8), 0x111111));
    }
  } else {
    // The cornice: a deep white moulding with a little attic window above.
    parts.stone.push(paint(boxAt(w + 0.1, 0.55, 0.55, w / 2, Hc + 0.05, 0.08), trim));
    parts.stone.push(paint(boxAt(w + 0.2, 0.12, 0.7, w / 2, Hc + 0.36, 0.12), trim));
    if (R.chance(0.5)) {
      parts.brick.push(paint(boxAt(w * 0.4, 1.5, 0.3, w / 2, Hc + 1.1, -0.5), wall));
      parts.stone.push(paint(boxAt(w * 0.44, 0.14, 0.5, w / 2, Hc + 1.88, -0.45), trim));
      holes.push({ x: w / 2 - 0.4, y: Hc + 0.6, w: 0.8, h: 0.95, kind: 0, z: -0.14 });
    }
  }

  // String courses between floors on the grander houses.
  if (R.chance(0.35) && !painted) {
    let yy = ground;
    for (let f = 1; f < heights.length; f++) {
      parts.stone.push(paint(boxAt(w, 0.1, 0.08, w / 2, yy, 0.02), trim));
      yy += heights[f];
    }
  }

  // Sills and lintels; the stoop and its steps.
  for (const h of holes) {
    if (h.kind === 0 && !h.z) {
      parts.stone.push(paint(boxAt(h.w + 0.12, 0.07, 0.14, h.x + h.w / 2, h.y - 0.03, 0.04), trim));
    }
  }
  if (stoop > 0) {
    const dx = (w * (doorCol + 0.5)) / cols;
    const steps = Math.max(2, Math.round(stoop / 0.2));
    for (let s = 0; s < steps; s++) {
      const sh = stoop * (1 - s / steps);
      parts.stone.push(paint(boxAt(doorW + 0.5, sh, 0.3, dx, sh / 2, 0.15 + s * 0.3), 0x8a857c));
    }
  }

  // The glass. Rows of windows usually share a household, so lit goes by floor.
  const floorLit = heights.map(() => R() < lit);
  const tops = [];
  heights.reduce((acc, fh) => {
    tops.push(acc + fh);
    return acc + fh;
  }, 0);
  for (const h of holes) {
    const seed = R();
    let floor = tops.findIndex((t) => h.y < t);
    if (floor < 0) floor = heights.length - 1;
    let on = (floorLit[floor] ? R() < 0.8 : R() < 0.12) ? R.range(0.6, 1.0) : 0;
    let kind = h.kind;
    if (kind === 1) on = 1;
    if (kind === 2) on = 0;
    if (kind === 3) on = R() < 0.45 ? R.range(0.5, 0.9) : 0;
    const grid = kind === 0 ? (R.chance(0.35) ? 3 : 2) : 1;
    const zz = (h.z ?? 0) - reveal;
    parts.glass.push(pane(h.w, h.h, h.x + h.w / 2, h.y + h.h / 2, zz, [seed, on, kind, grid]));
  }

  // An end wall that nobody stands against - the corner of a block, the side
  // of a canal - gets windows of its own, or it shows as a blank cliff.
  const bodyDepth = 11;
  const addEnd = (which) => {
    const sh = new THREE.Shape();
    sh.moveTo(-bodyDepth, 0);
    sh.lineTo(0, 0);
    sh.lineTo(0, Hc);
    sh.lineTo(-bodyDepth, Hc);
    sh.lineTo(-bodyDepth, 0);
    const wins = [];
    let yy = ground;
    const ncol = Math.max(2, Math.floor(bodyDepth / 2.7));
    for (let f = 1; f < heights.length; f++) {
      const fh = heights[f];
      for (let c = 0; c < ncol; c++) {
        const uc = -bodyDepth + (bodyDepth * (c + 0.5)) / ncol;
        wins.push({ x: uc - 0.45, y: yy + fh * 0.22, w: 0.9, h: fh * 0.58 });
      }
      yy += fh;
    }
    for (let c = 1; c < ncol - 1; c++) {
      const uc = -bodyDepth + (bodyDepth * (c + 0.5)) / ncol;
      wins.push({ x: uc - 0.45, y: 0.9, w: 0.9, h: ground - 1.6 });
    }
    for (const h of wins) {
      const p = new THREE.Path();
      p.moveTo(h.x, h.y);
      p.lineTo(h.x, h.y + h.h);
      p.lineTo(h.x + h.w, h.y + h.h);
      p.lineTo(h.x + h.w, h.y);
      p.lineTo(h.x, h.y);
      sh.holes.push(p);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -0.25);
    const place = new THREE.Matrix4();
    if (which === 'left') place.makeRotationY(-Math.PI / 2);
    else place.makeRotationY(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(w, 0, 0));
    // The end starts behind the front façade.
    place.premultiply(new THREE.Matrix4().makeTranslation(0, 0, -depth + 0.01));
    if (which === 'right') {
      // Mirror the run of u so the wall runs back from the front, not forward.
      place.multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    }
    g.applyMatrix4(place);
    parts.brick.push(paint(which === 'right' ? flipWinding(g.toNonIndexed()) : g.toNonIndexed(), wall));
    for (const h of wins) {
      const pg = pane(h.w, h.h, h.x + h.w / 2, h.y + h.h / 2, -0.17, [R(), R() < lit * 0.8 ? R.range(0.6, 1) : 0, 0, 2]);
      pg.applyMatrix4(place);
      parts.glass.push(which === 'right' ? flipWinding(pg) : pg);
    }
  };
  if (opts.ends?.left) addEnd('left');
  if (opts.ends?.right) addEnd('right');

  return { parts, height: Hc + gable.gh, Hc, doorCol, cols, shop, wall };
}

/** Reverse every triangle of a non-indexed geometry (after a mirror). */
function flipWinding(g) {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name];
    const n = a.itemSize;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < n; k++) {
        const t = a.array[(i + 1) * n + k];
        a.array[(i + 1) * n + k] = a.array[(i + 2) * n + k];
        a.array[(i + 2) * n + k] = t;
      }
    }
  }
  const nrm = g.attributes.normal;
  if (nrm) for (let i = 0; i < nrm.count; i++) nrm.setX(i, -nrm.getX(i));
  return g;
}

/**
 * The materials, shared by every row of houses in the scene. `lamps` is the
 * uniform block of the fake lamps (see glsl.js).
 */
export function cityMaterials(lamps) {
  const brick = withLamps(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.82, metalness: 0,
  }), lamps, (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        // Running bond, from the world position, on whichever face this is.
        vec3 an = abs(vWNormal);
        vec2 bp = an.x > 0.5 ? vWPos.zy : (an.z > 0.5 ? vWPos.xy : vWPos.xz);
        vec2 bs = vec2(0.22, 0.075);
        vec2 q = bp / bs;
        float row = floor(q.y);
        q.x += mod(row, 2.0) * 0.5;
        vec2 f = fract(q);
        vec2 id = floor(q);
        float fw = length(fwidth(q));
        float mortar = (1.0 - smoothstep(0.0, 0.08, min(f.y, 1.0 - f.y))) + (1.0 - smoothstep(0.0, 0.035, min(f.x, 1.0 - f.x)));
        mortar = clamp(mortar, 0.0, 1.0) * (1.0 - smoothstep(0.25, 0.7, fw));
        float var = h21(id) - 0.5;
        float fade = 1.0 - smoothstep(0.3, 1.2, fw);
        diffuseColor.rgb *= 1.0 + var * 0.35 * fade;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.30, 0.28), mortar * 0.55);
        // Rain streaks and soot: long vertical smears, darker low down.
        float streak = fbm3(vec2(bp.x * 2.2, bp.y * 0.18));
        diffuseColor.rgb *= 0.78 + 0.32 * streak;
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 2.5, vWPos.y));
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.55, 0.9, fbm3(vWPos.xy * 0.7));`);
  });

  const stone = withLamps(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.55, metalness: 0,
  }), lamps);

  const roof = withLamps(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.5, metalness: 0.1,
  }), lamps);

  const glassUniforms = {
    uTime: { value: 0 },
    uSkyLow: { value: new THREE.Color(0x232838) },
    uSkyHigh: { value: new THREE.Color(0x070a12) },
    ...lamps,
    ...THREE.UniformsLib.fog,
  };
  const glass = new THREE.ShaderMaterial({
    uniforms: glassUniforms,
    fog: true,
    vertexShader: /* glsl */`
      attribute vec4 aWin;
      attribute vec2 aSize;
      varying vec2 vUv;
      varying vec4 vWin;
      varying vec2 vSize;
      varying vec3 vWPos;
      varying vec3 vWNormal;
      varying vec3 vView;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vWin = aWin;
        vSize = aSize;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vWNormal = normalize(mat3(modelMatrix) * normal);
        vView = wp.xyz - cameraPosition;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform vec3 uSkyLow, uSkyHigh;
      varying vec2 vUv;
      varying vec4 vWin;
      varying vec2 vSize;
      varying vec3 vWPos;
      varying vec3 vWNormal;
      varying vec3 vView;
      ${NOISE}
      ${LAMPS}
      #include <fog_pars_fragment>
      float box(vec2 p, vec2 lo, vec2 hi) {
        vec2 fw = fwidth(p) * 0.75;
        vec2 a = smoothstep(lo - fw, lo + fw, p) * (1.0 - smoothstep(hi - fw, hi + fw, p));
        return a.x * a.y;
      }
      void main() {
        float seed = vWin.x;
        float lit = vWin.y;
        int kind = int(vWin.z + 0.5);
        float grid = vWin.w;
        vec2 m = vUv * vSize;                 // metres across the pane
        vec3 n = normalize(vWNormal);
        vec3 outside = vec3(0.012, 0.014, 0.02) + fakeLamps(vWPos + n * 0.3, n) * 0.5;
        vec3 col;

        if (kind == 2) {
          // A painted door with raised panels and a brass knob.
          vec3 dc = vec3(0.05, 0.11, 0.08);
          float pick = floor(seed * 6.0);
          if (pick == 1.0) dc = vec3(0.03, 0.035, 0.04);
          else if (pick == 2.0) dc = vec3(0.17, 0.04, 0.035);
          else if (pick == 3.0) dc = vec3(0.04, 0.07, 0.14);
          else if (pick == 4.0) dc = vec3(0.09, 0.085, 0.05);
          float panels = box(m, vec2(0.14, 0.18), vec2(vSize.x - 0.14, vSize.y * 0.48))
                       + box(m, vec2(0.14, vSize.y * 0.54), vec2(vSize.x - 0.14, vSize.y - 0.16));
          col = dc * (0.7 + 0.3 * panels) * (outside * 6.0 + 0.05);
          float knob = 1.0 - smoothstep(0.02, 0.04, length(m - vec2(vSize.x * 0.82, vSize.y * 0.5)));
          col += vec3(1.0, 0.75, 0.4) * knob * (outside.r * 10.0 + 0.02);
        } else {
          float frameW = kind == 1 ? 0.09 : 0.075;
          float bar = 0.035;
          float glassMask = box(m, vec2(frameW), vSize - vec2(frameW));
          // Sash bars: a cross for the ordinary windows, finer for the old ones.
          if (kind == 0) {
            float rows = grid > 2.5 ? 3.0 : 2.0;
            float cols2 = grid > 2.5 ? 2.0 : 1.0;
            for (float i = 1.0; i < 3.0; i++) {
              if (i < rows) {
                float yy = vSize.y * i / rows;
                glassMask *= 1.0 - box(m, vec2(0.0, yy - bar), vec2(vSize.x, yy + bar));
              }
            }
            if (cols2 > 1.5) {
              float xx = vSize.x * 0.5;
              glassMask *= 1.0 - box(m, vec2(xx - bar * 0.8, 0.0), vec2(xx + bar * 0.8, vSize.y));
            }
          } else if (kind == 3) {
            // A fanlight: a few radiating bars.
            float xx = vSize.x * 0.5;
            glassMask *= 1.0 - box(m, vec2(xx - bar, 0.0), vec2(xx + bar, vSize.y));
          }

          vec3 frame = vec3(0.82, 0.8, 0.75) * (outside * 4.0 + 0.012 + lit * vec3(0.06, 0.04, 0.02));
          vec3 g;
          if (lit > 0.01) {
            // A room: warm, brighter where the lamp hangs, the walls falling off.
            vec2 uv = vUv;
            float warmth = h11(seed * 91.3);
            vec3 room = mix(vec3(1.0, 0.56, 0.26), vec3(1.0, 0.8, 0.55), warmth);
            float lampx = 0.3 + 0.4 * h11(seed * 17.0);
            float glow = exp(-pow(length((uv - vec2(lampx, 0.78)) * vec2(1.4, 1.0)), 2.0) * 3.5);
            g = room * (0.35 + 1.4 * glow) * (0.7 + 0.3 * vnoise(uv * 3.0 + seed * 10.0));
            float tv = step(0.86, h11(seed * 3.7));
            if (tv > 0.5) {
              float flick = 0.6 + 0.4 * sin(uTime * 7.0 + seed * 30.0) * sin(uTime * 2.3 + seed);
              g = mix(g, vec3(0.35, 0.55, 1.0) * (0.6 + 0.5 * flick), 0.6);
            }
            // Curtains, net curtains, plants on the sill.
            float style = h11(seed * 5.1);
            if (style < 0.35) {
              float cw = 0.16 + 0.12 * h11(seed * 7.7);
              float side = smoothstep(cw, cw - 0.02, uv.x) + smoothstep(1.0 - cw, 1.0 - cw + 0.02, uv.x);
              vec3 fabric = mix(vec3(0.55, 0.12, 0.06), vec3(0.4, 0.3, 0.12), h11(seed * 2.2));
              float folds = 0.6 + 0.4 * sin(uv.x * 60.0 + seed * 10.0);
              g = mix(g, fabric * g * 1.2 * folds + fabric * 0.1, clamp(side, 0.0, 1.0));
            } else if (style < 0.6) {
              float net = smoothstep(0.52, 0.5, uv.y);
              float weave = 0.85 + 0.15 * sin(uv.x * 140.0) * sin(uv.y * 140.0);
              g = mix(g, vec3(1.0, 0.85, 0.7) * (0.55 + 0.5 * glow) * weave, net * 0.85);
            }
            if (h11(seed * 9.9) < 0.4 && kind == 0) {
              float leaves = smoothstep(0.55, 0.45, vnoise(vec2(uv.x * 9.0 + seed * 40.0, uv.y * 6.0)) + uv.y * 3.0 - 0.4);
              g *= 1.0 - leaves * 0.85;
            }
            // Now and then a cat on the sill; now and then somebody crossing the room.
            if (kind == 0 && h11(seed * 13.3) < 0.09) {
              float cx = vSize.x * (0.25 + 0.5 * h11(seed * 2.9));
              vec2 pm = m - vec2(cx, frameW);
              float body = length((pm - vec2(0.0, 0.1)) / vec2(0.13, 0.095));
              float head = length(pm - vec2(0.11, 0.22)) / 0.065;
              float ears = min(length(pm - vec2(0.08, 0.285)), length(pm - vec2(0.14, 0.285))) / 0.028;
              float tail = (pm.x < -0.1 && pm.y < 0.16) ? abs(length(pm - vec2(-0.19, 0.08)) - 0.09) / 0.016 : 9.0;
              float cat = 1.0 - smoothstep(0.85, 1.05, min(min(body, head), min(ears, tail)));
              g = mix(g, g * 0.05, cat);
            }
            if (kind == 0 && h11(seed * 21.7) < 0.14) {
              float px = vSize.x * (fract(uTime * 0.035 * (0.6 + h11(seed * 4.4)) + seed) * 2.2 - 0.6);
              vec2 pp = m - vec2(px, 0.0);
              float headP = length(pp - vec2(0.0, vSize.y * 0.74)) / 0.11;
              float bodyP = length((pp - vec2(0.0, vSize.y * 0.22)) / vec2(0.21, vSize.y * 0.45));
              float person = 1.0 - smoothstep(0.8, 1.2, min(headP, bodyP));
              g = mix(g, g * 0.22, person);
            }
            if (kind == 1) g *= 0.9;
            g *= lit * 1.5;
          } else {
            // Dark glass: the night sky and the far bank in it, very faintly.
            vec3 v = normalize(vView);
            vec3 r = reflect(v, n);
            float up = clamp(r.y * 0.5 + 0.5, 0.0, 1.0);
            g = mix(uSkyLow, uSkyHigh, up) * 0.9;
            float specks = step(0.93, vnoise(vec2(vUv.x * 14.0 + seed * 20.0, vUv.y * 5.0)));
            g += vec3(1.0, 0.6, 0.3) * specks * 0.12;
            g += outside * 0.6;
            // Old glass is not flat.
            g *= 0.8 + 0.4 * vnoise(vUv * vec2(6.0, 9.0) + seed * 4.0);
          }
          col = mix(frame, g, glassMask);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
  });
  return { brick, stone, roof, glass, glassUniforms };
}

/**
 * A row of houses along a line. `origin` is where the row starts, `dir` the
 * direction it runs in (a unit vector in the ground plane), and the façades
 * face `dir` turned a quarter to the left - so a row running along +x faces
 * +z, towards the camera.
 *
 * `gaps` is a list of [from, to] distances along the row where there are no
 * houses: the mouth of a side canal, a bridge.
 */
export function buildRow(materials, { origin, dir, length, seed = 1, gaps = [], lit, scale = 1, ...opts }) {
  const R = rng(seed);
  const buckets = { brick: [], stone: [], roof: [], glass: [] };
  const m = new THREE.Matrix4();
  const d = new THREE.Vector3(dir.x, 0, dir.z).normalize();
  // The façades face d x up: a row running along +x faces +z, towards the
  // camera. Kept right-handed, or every triangle would turn inside out.
  const up = new THREE.Vector3(0, 1, 0);
  const facing = new THREE.Vector3().crossVectors(d, up);
  const basis = new THREE.Matrix4().makeBasis(d, up, facing);
  const out = [];
  let s = 0;
  while (s < length) {
    const gap = gaps.find(([a, b]) => s >= a - 0.01 && s < b);
    if (gap) {
      s = gap[1];
      continue;
    }
    // Widths in the world; the house itself is built at 1/scale and shrunk.
    let ww = R.range(4.4, 8.2) * scale;
    const next = gaps.find(([a]) => a > s);
    if (next && s + ww > next[0]) ww = next[0] - s;
    if (s + ww > length) ww = length - s;
    if (ww < 3.4 * scale) {
      s += ww;
      continue;
    }
    const w = ww / scale;
    const prevGap = s < 0.01 || gaps.some(([, b]) => Math.abs(b - s) < 0.01);
    const nextGap = s + ww >= length - 0.01 || gaps.some(([a]) => Math.abs(a - (s + ww)) < 0.01);
    const h = house(w, R, { lit, ...opts, ends: { left: prevGap, right: nextGap } });
    // Lean: a degree or so forwards, and now and then to the side.
    const lean = new THREE.Matrix4().makeRotationX(-R.range(0.002, 0.022));
    const tilt = new THREE.Matrix4().makeRotationZ(R.chance(0.3) ? R.range(-0.012, 0.012) : 0);
    const setback = R.range(-0.05, 0.12);
    m.copy(basis);
    m.multiply(new THREE.Matrix4().makeScale(scale, scale, scale));
    m.setPosition(origin.x + d.x * s - facing.x * setback, origin.y ?? 0, origin.z + d.z * s - facing.z * setback);
    m.multiply(tilt).multiply(lean);
    for (const k of Object.keys(buckets)) {
      for (const g of h.parts[k]) {
        g.applyMatrix4(m);
        buckets[k].push(g);
      }
    }
    out.push({ s, w: ww, height: h.height * scale, shop: h.shop, doorCol: h.doorCol, cols: h.cols, scale });
    s += ww;
  }
  const group = new THREE.Group();
  for (const k of Object.keys(buckets)) {
    if (!buckets[k].length) continue;
    const geo = mergeGeometries(buckets[k], false);
    for (const g of buckets[k]) g.dispose();
    const mesh = new THREE.Mesh(geo, materials[k]);
    mesh.receiveShadow = k !== 'glass';
    group.add(mesh);
  }
  group.userData.houses = out;
  return group;
}

/**
 * The city beyond: towers, roofs and a few windows, as dark shapes against
 * the orange of the cloud. Far enough away that it never needs to be more.
 */
export function buildSkyline(scene, { z = -170, from = -200, to = 300, seed = 7 } = {}) {
  const R = rng(seed);
  const geos = [];
  const lights = [];
  let x = from;
  while (x < to) {
    const w = R.range(6, 16);
    const h = R.range(10, 22);
    const g = new THREE.BoxGeometry(w, h, 8).toNonIndexed();
    g.translate(x + w / 2, h / 2, z + R.range(-20, 20));
    geos.push(g);
    if (R.chance(0.5)) {
      const r = new THREE.ConeGeometry(w * 0.7, R.range(3, 7), 4, 1).toNonIndexed();
      r.rotateY(Math.PI / 4);
      r.translate(x + w / 2, h + 2, z);
      geos.push(r);
    }
    for (let i = 0; i < 4; i++) {
      if (R.chance(0.6)) lights.push([x + R.range(0.5, w - 0.5), R.range(2, h - 1), z + 4.1]);
    }
    if (R.chance(0.05)) {
      // A church tower with a spire.
      const t = new THREE.BoxGeometry(5, 34, 5).toNonIndexed();
      t.translate(x + w / 2, 17, z + 10);
      const s = new THREE.ConeGeometry(3.4, 22, 8).toNonIndexed();
      s.translate(x + w / 2, 45, z + 10);
      geos.push(t, s);
    }
    x += w * R.range(0.7, 1.0);
  }
  const mat = new THREE.MeshBasicMaterial({ color: 0x07080c, fog: false });
  const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
  scene.add(mesh);
  const pos = new Float32Array(lights.length * 3);
  lights.forEach((l, i) => pos.set(l, i * 3));
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({
    color: new THREE.Color(1.0, 0.65, 0.3).multiplyScalar(1.4), size: 0.9, sizeAttenuation: true, fog: false,
  }));
  scene.add(pts);
  return { mesh, pts };
}
