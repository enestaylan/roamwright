/**
 * Unit meshes, transforms and colour helpers for assembling models with a geometry builder.
 *
 * ```js
 * const { box, cyl } = createUnitShapes(); // each one metre across, to be stretched
 * ```
 *
 * @level matter
 * @need the box, cylinder, cone and stone that everything is put together from
 * @module
 */

import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { MASS_KIND } from '../stones/stone-family.js';
import { stoneShape } from '../stones/stones.js';

// ════════════════════════════════════════════════════════════════════════
//  The unit shapes every builder places, the matrix that places them (`TRS`), a colour as a builder takes it (`C`), and a rod
//  between two points (`stick`)
// ════════════════════════════════════════════════════════════════════════
const _m4 = new THREE.Matrix4(),
  rotationScratch = new THREE.Quaternion(),
  eulerScratch = new THREE.Euler(),
  scaleScratch = new THREE.Vector3(),
  positionScratch = new THREE.Vector3(),
  colorScratch = new THREE.Color();
/**
 * Where a shape stands, as a matrix: moved, turned and sized (the letters are translate, rotate, scale). It is always the same matrix,
 * so use it before the next call or copy it.
 *
 * @param {number} x Metres; `y` and `z` likewise.
 * @param {number} y
 * @param {number} z
 * @param {number} [sx=1] Size along x; `sy` and `sz` likewise.
 * @param {number} [sy=1]
 * @param {number} [sz=1]
 * @param {number} [ry=0] Turn about the upright, radians, done first; then `rx` (tipped) and `rz` (rolled).
 * @param {number} [rx=0]
 * @param {number} [rz=0]
 * @returns {THREE.Matrix4} The shared matrix.
 */
function TRS(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) {
  // returns a shared matrix: use it immediately
  eulerScratch.set(rx, ry, rz, 'YXZ');
  rotationScratch.setFromEuler(eulerScratch);
  return _m4.compose(positionScratch.set(x, y, z), rotationScratch, scaleScratch.set(sx, sy, sz));
}
// A unit triangular prism, the shape of a gable roof.
function prismGeometry() {
  const backLeft = [-0.5, 0, -0.5],
    backRight = [0.5, 0, -0.5],
    frontRight = [0.5, 0, 0.5],
    frontLeft = [-0.5, 0, 0.5],
    backRidge = [0, 1, -0.5],
    frontRidge = [0, 1, 0.5];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        backLeft,
        frontLeft,
        frontRidge,
        backLeft,
        frontRidge,
        backRidge,
        backRight,
        backRidge,
        frontRidge,
        backRight,
        frontRidge,
        frontRight,
        frontLeft,
        frontRight,
        frontRidge,
        backRight,
        backLeft,
        backRidge,
      ].flat(),
      3,
    ),
  );
  geometry.computeVertexNormals();
  return geometry;
}
// The two triangular ends of that prism alone: a gable's wall, under a roof drawn without them.
function gableGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5], 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}
// The ways a face can look, as [axis, sign]
const WAYS = { '+x': [0, 1], '-x': [0, -1], '+y': [1, 1], '-y': [1, -1], '+z': [2, 1], '-z': [2, -1] };
/**
 * A unit shape without its flat faces that look the ways named ('+x', '-y', ...), the rest in their order: for a part whose faces lie
 * against something, where no one can see them (the back of a box fixed to a wall, the foot of a rod set in one)
 *
 * @returns {THREE.BufferGeometry} A new shape.
 */
function without(shape, ...ways) {
  const sourceGeometry = shape.index ? shape.toNonIndexed() : shape,
    positions = sourceGeometry.attributes.position.array,
    n = sourceGeometry.attributes.normal.array,
    away = t => ways.some(w => [0, 3, 6].every(k => n[t + k + WAYS[w][0]] * WAYS[w][1] > 0.99)),
    kept = [];
  for (let t = 0; t < positions.length; t += 9) if (!away(t)) kept.push(t);
  const pick = attribute => {
      const out = new Float32Array(kept.length * 9);
      kept.forEach((t, i) => out.set(attribute.subarray(t, t + 9), i * 9));
      return new THREE.BufferAttribute(out, 3);
    },
    q = new THREE.BufferGeometry();
  q.setAttribute('position', pick(positions));
  q.setAttribute('normal', pick(n));
  return q;
}
// Lumps shaped from a sphere, their normals following the shape itself, so that a coarse lump is still shaded round (not in
// facets): an icosahedron split `fineness` times, each point moved to shape(direction, out) and facing the way the shape faces
// there.
const _dir = new THREE.Vector3(),
  _side = new THREE.Vector3(),
  _up = new THREE.Vector3(),
  _here = new THREE.Vector3(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3();
/**
 * A lump shaped from a sphere (a stone, a loaf, a cushion), its light following the shape itself so that a coarse one still looks
 * round.
 *
 * @param {number} fineness How often the sphere's triangles are cut: 0 has 20, each more has four times as many.
 * @param {(direction: THREE.Vector3, out: THREE.Vector3) => THREE.Vector3} shape Writes the point of the lump that lies in a unit
 *   direction.
 * @returns {THREE.BufferGeometry} The lump.
 */
function lump(fineness, shape) {
  const geometry = new THREE.IcosahedronGeometry(1, fineness),
    position = geometry.attributes.position.array,
    normal = geometry.attributes.normal.array,
    near = 0.03; // how far round the sphere the shape is sampled to find which way it faces
  for (let i = 0; i < position.length; i += 3) {
    _dir.set(position[i], position[i + 1], position[i + 2]).normalize();
    _side.set(-_dir.z, 0, _dir.x);
    if (_side.lengthSq() < 1e-4) _side.set(1, 0, 0);
    _side.normalize();
    _up.crossVectors(_side, _dir);
    shape(_dir, _here);
    shape(_a.copy(_dir).addScaledVector(_side, near).normalize(), _a).sub(_here);
    shape(_b.copy(_dir).addScaledVector(_up, near).normalize(), _b).sub(_here);
    _a.cross(_b).normalize();
    if (_a.dot(_dir) < 0) _a.negate();
    position.set([_here.x, _here.y, _here.z], i);
    normal.set([_a.x, _a.y, _a.z], i);
  }
  return geometry;
}
/**
 * A unit dome laid in gores, as lead sheet or stone is laid over a dome: a half sphere of radius 0.5 on y = 0, `gores` flat
 * panels round it, each straight across between two seams and curved from the foot to the crown, so the seams between
 * them catch the light differently from each side. One seam faces +z. Not indexed: each gore has its own normals.
 * @param {number} [gores=16] - Panels round the dome.
 * @param {number} [rings=7] - Courses of each panel from the foot to the crown.
 * @returns {THREE.BufferGeometry} The dome, `gores * (2 * rings - 1)` triangles.
 */
export function goredDomeGeometry(gores = 16, rings = 7) {
  const position = [],
    normal = [],
    at = (j, i) => {
      const a = (j * TAU) / gores,
        e = (i / rings) * (Math.PI / 2);
      return [0.5 * Math.cos(e) * Math.sin(a), 0.5 * Math.sin(e), 0.5 * Math.cos(e) * Math.cos(a)];
    },
    facing = (j, i) => {
      const a = ((j + 0.5) * TAU) / gores,
        e = (i / rings) * (Math.PI / 2);
      return [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
    },
    put = (j, i, side) => {
      position.push(...at(j + side, i));
      normal.push(...facing(j, i));
    };
  for (let j = 0; j < gores; j++)
    for (let i = 0; i < rings; i++) {
      put(j, i, 0);
      put(j, i, 1);
      put(j, i + 1, 1);
      if (i === rings - 1) continue; // the crown: the gore closes to a point
      put(j, i, 0);
      put(j, i + 1, 1);
      put(j, i + 1, 0);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}
// A moulding against a wall. Its back stays flush, its face narrows and its light rolls over the lip.
// The long and short sides lose different shares so that the cut stays about as wide at the ends as along the length.
function moulding(across, up, depth) {
  const ring = (z, x = 0.5, y = 0) => [[-x, y, z], [x, y, z], [x, 1 - y, z], [-x, 1 - y, z]], // prettier-ignore
    back = ring(-0.5),
    lip = ring(0.5 - depth),
    front = ring(0.5, 0.5 - across, up),
    out = [0, 0, 1],
    sides = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], // prettier-ignore
    positions = [],
    normals = [],
    face = (a, b, c, d, start, end) => {
      positions.push(...a, ...b, ...d, ...b, ...c, ...d);
      normals.push(...start, ...start, ...end, ...start, ...end, ...end);
    };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    face(back[i], back[j], lip[j], lip[i], sides[i], sides[i]);
    face(lip[i], lip[j], front[j], front[i], sides[i], out);
  }
  face(front[0], front[1], front[2], front[3], out, out);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return shape;
}

/** A cube one metre along each side, standing on the origin: {@link TRS} makes it any size. It is shared: do not change it. */
const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  cyl6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6).translate(0, 0.5, 0);
// A mass of rock: no flat of its own, narrower to every end, broken at one side.
const MASS_FOOT = 0.3; // how far it reaches under its origin, as the unit rock does: three quarters of a metre from foot to top
const UNIT_MASS = Object.freeze({ square: 2, long: 0.98, high: 0.806, deep: 0.95, skin: 30, breaks: 1, depth: 0.08, wear: 0.7 });
const UNIT_ROCK = Object.freeze({
  long: 0.96,
  high: 0.74,
  deep: 0.92,
  foot: -0.3,
  skin: 12,
  square: 2.9,
  breaks: 5,
  depth: 0.22,
  wear: 0.42,
});
/**
 * Build a library of reusable unit geometries for scenery and roofs.
 * @param {{ stoneSeed?: number }} [options] - `stoneSeed` (0) gives the unit rock another family of stones.
 * @returns {Record<string, THREE.BufferGeometry>} The shapes by name. `rock` is one stone of a family: a builder and the instanced
 *   placers lay, at each place, the one that belongs there. `jamb`, `lintel` and `sill` stand against a wall like `boxF`, with a rounded lip.
 */
export function createUnitShapes({ stoneSeed = 0 } = {}) {
  return {
    box,
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0),
    cyl6,
    taper: new THREE.CylinderGeometry(0.3, 0.5, 1, 6).translate(0, 0.5, 0),
    cone: new THREE.ConeGeometry(0.5, 1, 10).translate(0, 0.5, 0),
    cone6: new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0),
    pyr: new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0),
    dome: new THREE.SphereGeometry(0.5, 10, 5, 0, TAU, 0, Math.PI / 2),
    sph: new THREE.IcosahedronGeometry(0.5, 1),
    rock: stoneShape('broken', { seed: stoneSeed * 101 + 5, family: 5, form: UNIT_ROCK }),
    // for a mass of tens of metres, drawn out as long as one likes: the flats of a stone would make a box of it
    mass: stoneShape('boulder', { seed: stoneSeed * 101 + 11, kind: MASS_KIND, family: 5, stands: MASS_FOOT, form: UNIT_MASS }),
    prism: prismGeometry(),
    eaves: without(prismGeometry(), '+z', '-z'), // a gable roof's two slopes, its ends left open for its gables
    gable: gableGeometry(),
    quad: new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    jamb: moulding(0.1, 0.007, 0.09),
    lintel: moulding(0.009, 0.1, 0.09),
    sill: moulding(0.013, 0.18, 0.095),
    boxF: without(box, '-z'), // a box without its back face, for parts fixed to a wall
    boxFootless: without(box, '-y'), // a box without its foot, for parts that stand on something or go into a wall at their foot
    cyl16: new THREE.CylinderGeometry(0.5, 0.5, 1, 16).translate(0, 0.5, 0),
    cone16: new THREE.ConeGeometry(0.5, 1, 16).translate(0, 0.5, 0),
    taper16: new THREE.CylinderGeometry(0.3, 0.5, 1, 16).translate(0, 0.5, 0), // `taper` rounded, for a smooth shaft that narrows as it rises
    dome16: new THREE.SphereGeometry(0.5, 20, 8, 0, TAU, 0, Math.PI / 2),
    domeGored: goredDomeGeometry(), // a dome in sixteen gores, for lead sheet or stone laid over it
  };
}
let plain = null;
/**
 * The unit shapes that need no noise (box, cylinders, cones, sphere), made once and shared by every caller:
 * without a world's rock sampler. Each is the same geometry `createUnitShapes` makes under the same name.
 * @returns {{box: THREE.BufferGeometry, cyl: THREE.BufferGeometry, cyl6: THREE.BufferGeometry, cyl16: THREE.BufferGeometry, cone6: THREE.BufferGeometry, cone16: THREE.BufferGeometry, sph: THREE.BufferGeometry}}
 */
export function plainUnitShapes() {
  plain ??= {
    box,
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0),
    cyl6,
    cyl16: new THREE.CylinderGeometry(0.5, 0.5, 1, 16).translate(0, 0.5, 0),
    cone6: new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0),
    cone16: new THREE.ConeGeometry(0.5, 1, 16).translate(0, 0.5, 0),
    sph: new THREE.IcosahedronGeometry(0.5, 1),
  };
  return plain;
}
/**
 * The unit shapes a simple figure is built from, each new on every call: a torso and a skirt widening downward from their
 * foot, a round head about its centre, and an open half-cloak hanging from its top edge, its back toward -z.
 * @returns {{torso: THREE.BufferGeometry, skirt: THREE.BufferGeometry, head: THREE.BufferGeometry, cloak: THREE.BufferGeometry}}
 */
export function createFigureUnitShapes() {
  return {
    torso: new THREE.CylinderGeometry(0.5, 0.4, 1, 12).translate(0, 0.5, 0),
    skirt: new THREE.CylinderGeometry(0.32, 0.5, 1, 12).translate(0, 0.5, 0),
    head: new THREE.IcosahedronGeometry(0.5, 2),
    cloak: new THREE.CylinderGeometry(0.5, 0.64, 1, 10, 3, true, Math.PI * 0.5, Math.PI).translate(0, -0.5, 0),
  };
}
/**
 * A colour (sRGB hex, as one picks it) as the linear [r, g, b] every builder and shader here takes.
 *
 * @param {number | number[]} hex The colour, 0xrrggbb, or one that is linear already.
 * @param {number} [jitter=0] How far its lightness may stray, for things that are not all alike: 0.1 is five hundredths either way.
 * @param {() => number} [random] A number from 0 to 1; without it nothing strays.
 * @returns {number[]} The linear colour.
 */
function linearColour(hex, jitter = 0, random) {
  // sRGB hex -> linear [r,g,b], optionally brightness-jittered
  if (hex?.length) colorScratch.fromArray(hex);
  else colorScratch.setHex(hex);
  const k = jitter && random ? 1 + (random() - 0.5) * 2 * jitter : 1;
  return [colorScratch.r * k, colorScratch.g * k, colorScratch.b * k];
}

// Append a rod of the given radius between the start and end points, both [x, y, z].
const _rod = {
    m: new THREE.Matrix4(),
    at: new THREE.Vector3(),
    turn: new THREE.Quaternion(),
    size: new THREE.Vector3(),
    way: new THREE.Vector3(),
  },
  UP = new THREE.Vector3(0, 1, 0);
/**
 * Lays a rod from one point to another in a builder: a pole, a rope drawn tight, a spoke.
 *
 * @param {import('./builder.js').GB} builder The builder.
 * @param {number[]} start One end, metres.
 * @param {number[]} end The other.
 * @param {number} radius Its breadth, metres (the unit shape's own is 1).
 * @param {number[]} color Linear colour.
 * @param {THREE.BufferGeometry} [geometry] The unit shape: a rod of six sides.
 */
function stick(builder, start, end, radius, color, geometry = cyl6) {
  const { m, at, turn, size, way } = _rod;
  way.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  const len = way.length();
  turn.setFromUnitVectors(UP, way.divideScalar(len));
  builder.add(geometry, color, m.compose(at.set(start[0], start[1], start[2]), turn, size.set(radius, len, radius)));
}

/**
 * A colour as builders take it, whichever way it was told.
 *
 * @param {number | number[]} color sRGB hex, or linear already.
 * @returns {number[]} Linear, 0 to 1.
 */
export const colorOf = color => (Array.isArray(color) ? color : linearColour(color));

let sharedUnitShapes = null;
/** Return a lazily created shared library of default unit scenery shapes. */
export const defaultUnitShapes = () => (sharedUnitShapes ??= createUnitShapes());

export { box, linearColour as C, TRS, lump, stick, without };
