/**
 * Plants as plain arrays: stems, sprays of leaves and other shapes gathered into one model that is then copied many times.
 *
 * ```js
 * const parts = shapeParts();
 * addShape(parts, new THREE.ConeGeometry(0.1, 0.6, 5), new THREE.Matrix4(), (x, y, z, out) => out.splice(0, 3, 0.1, 0.2, 0.05), 1);
 * const shape = partsGeometry(parts);
 * ```
 *
 * @level matter
 * @need a small plant or shape of my own put together once and copied many times
 * @module
 */

import * as THREE from 'three';
import { unit } from '../../math/numbers/vectors.js';
import { setLighterTwin } from '../meshes/geometry-view.js';
import { indexParts } from '../meshes/index-parts.js';
import { lerp, TAU } from '../../math/numbers/scalar.js';

const _tint = [0, 0, 0],
  _n3 = new THREE.Matrix3(),
  _v = new THREE.Vector3(); // scratch values of this module

/**
 * An empty set of parts: positions, normals, colours and leaf flags. Grown wood adds `b`, its place on the bark (tree-wood.js), and a
 * tree in leaf `light`: `wood`, the parts of the same wood without its thinnest twigs and in fewer sides, and `kept`, the runs
 * ([from, to], in vertices) of the tree's own parts that are drawn with it: its leaves.
 *
 * @returns {{ p: number[], n: number[], c: number[], l: number[] }} The set.
 */
function shapeParts() {
  return { p: [], n: [], c: [], l: [] };
}
/**
 * Adds a geometry to parts, placed by the transform matrix, each vertex coloured by tint(x, y, z, out) in its own space; leaf 1 for foliage.
 */
function addShape(parts, geometry, transform, tint, leaf) {
  const sourceGeometry = geometry.index ? geometry.toNonIndexed() : geometry,
    positions = sourceGeometry.attributes.position.array,
    normals = sourceGeometry.attributes.normal.array;
  _n3.getNormalMatrix(transform);
  for (let i = 0; i < positions.length; i += 3) {
    tint(positions[i], positions[i + 1], positions[i + 2], _tint);
    _v.set(positions[i], positions[i + 1], positions[i + 2]).applyMatrix4(transform);
    parts.p.push(_v.x, _v.y, _v.z);
    _v.set(normals[i], normals[i + 1], normals[i + 2])
      .applyMatrix3(_n3)
      .normalize();
    parts.n.push(_v.x, _v.y, _v.z);
    parts.c.push(_tint[0], _tint[1], _tint[2]);
    parts.l.push(leaf);
  }
}
/**
 * Appends the parts `from` to `into`, placed by the transform matrix (a Matrix4: turned, moved, scaled), their colours and leaf
 * flags kept: so plants grown apart (shrubs of a hedge, stems of a clump) are set together into one model.
 */
function addParts(into, from, transform) {
  _n3.getNormalMatrix(transform);
  for (let i = 0; i < from.p.length; i += 3) {
    _v.set(from.p[i], from.p[i + 1], from.p[i + 2]).applyMatrix4(transform);
    into.p.push(_v.x, _v.y, _v.z);
    _v.set(from.n[i], from.n[i + 1], from.n[i + 2])
      .applyMatrix3(_n3)
      .normalize();
    into.n.push(_v.x, _v.y, _v.z);
  }
  for (let i = 0; i < from.c.length; i++) into.c.push(from.c[i]);
  if (from.b) {
    into.b ??= [];
    while (into.b.length < into.p.length - from.p.length) into.b.push(0);
    for (let i = 0; i < from.b.length; i++) into.b.push(from.b[i]);
  }
  if (from.light) {
    const first = into.l.length;
    into.light ??= { wood: shapeParts(), kept: [] };
    addParts(into.light.wood, from.light.wood, transform);
    for (const [start, end] of from.light.kept) into.light.kept.push([start + first, end + first]);
  }
  for (let i = 0; i < from.l.length; i++) into.l.push(from.l[i]);
}
/**
 * The attributes of a static plant model, its identical vertices welded into one index buffer, so it can be instanced many times.
 * Arithmetic only on plain arrays: a worker can build them for a model too large for one frame on the page and hand them over, and the
 * page makes the geometry (geometryOfParts).
 *
 * @param {object} parts The plant ({@link shapeParts}).
 */
function partsArrays(parts) {
  const wood = parts.light?.wood,
    joined = name => {
      const values = new Float32Array(parts[name].length + (wood?.[name].length ?? 0));
      values.set(parts[name]);
      if (wood) values.set(wood[name], parts[name].length);
      return values;
    },
    attributes = { position: joined('p'), normal: joined('n'), color: joined('c'), aLeaf: joined('l') };
  if (parts.b) {
    attributes.aBark = new Float32Array(attributes.position.length); // where on its bark each vertex lies: none past the wood's own
    attributes.aBark.set(parts.b);
    if (wood) attributes.aBark.set(wood.b, parts.p.length);
  }
  const arrays = indexParts(attributes);
  return wood ? { ...arrays, ...lighterIndex(arrays.index, parts) } : arrays;
}
// The triangles of a model whose lighter wood was welded behind it: the model's own, and those of its leaves on the lighter wood.
function lighterIndex(index, { l, light }) {
  const wood = index.subarray(l.length),
    kept = light.kept.map(([from, to]) => index.subarray(from, to)),
    lighter = new index.constructor(kept.reduce((sum, run) => sum + run.length, wood.length));
  let at = 0;
  for (const run of [wood, ...kept]) {
    lighter.set(run, at);
    at += run.length;
  }
  return { index: index.slice(0, l.length), lighterIndex: lighter };
}
/**
 * A static plant model's geometry from its attributes (partsArrays), as a worker hands them over.
 *
 * @param {object} arrays The attributes by name, and `index`.
 * @param {Uint16Array | Uint32Array} [arrays.lighterIndex] The index of the same vertices for the model on lighter wood.
 * @returns {THREE.BufferGeometry} The geometry.
 */
function geometryOfParts({ lighterIndex: lighter, ...attributes }) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, data] of Object.entries(attributes)) {
    if (name === 'index') geometry.setIndex(new THREE.BufferAttribute(data, 1));
    else geometry.setAttribute(name, new THREE.BufferAttribute(data, name === 'aLeaf' ? 1 : 3));
  }
  geometry.computeBoundingSphere();
  if (lighter) setLighterTwin(geometry, new THREE.BufferAttribute(lighter, 1));
  return geometry;
}
/**
 * A static plant model's geometry: its parts welded and made a geometry in one.
 *
 * @returns {THREE.BufferGeometry} The geometry.
 */
function partsGeometry(parts) {
  return geometryOfParts(partsArrays(parts));
}

// ════════════════════════════════════════════════════════════════════════
//  A limb and a spray of leaves, written straight into parts where they stand in the plant. addShape colours a part in the
//  part's own space before placing it; these colour each vertex where it stands in the plant (tint(x, y, z, out), in metres), so
//  one tint can shade a whole plant from its foot to its tips.
// ════════════════════════════════════════════════════════════════════════
const UP = new THREE.Vector3(0, 1, 0),
  _along = new THREE.Vector3(),
  _side = new THREE.Vector3(),
  _across = new THREE.Vector3(); // scratch values of this module
// A leaf of a spray: how much darker its foot is than its tip, how far apart the tones of two leaves lie, how long a short leaf is
// beside a long one, how narrow it is ([least, most] of its length, its half-width), how far its tip may bend off its length's
// line (a share of the leaf's length), and how far from the heart its foot stands (the same share).
const LEAF_FOOT_SHADE = 0.74,
  LEAF_TIP_SHADE = 1.14,
  LEAF_TONES = [0.8, 1.2],
  SHORT_LEAF = 0.62,
  LEAF_WIDTH = [0.13, 0.22],
  LEAF_FOLD = 0.3,
  LEAF_STANDS_OUT = 0.12;

// Writes one vertex: where it stands and the way it faces (each [x, y, z], the way unit length), its leaf flag, and its colour
// as tint gives it there, times `shade`.
function putVertex(parts, position, facing, tint, leaf, shade) {
  parts.p.push(position[0], position[1], position[2]);
  parts.n.push(facing[0], facing[1], facing[2]);
  tint(position[0], position[1], position[2], _tint);
  parts.c.push(_tint[0] * shade, _tint[1] * shade, _tint[2] * shade);
  parts.l.push(leaf);
}
// Leaves _side and _across as unit vectors square to a direction and to each other, the first of them lying along the ground
// wherever the direction is not upright, so that what is built on them does not turn with its heading.
function frameOf(along) {
  if (Math.abs(along.y) < 0.98) _side.crossVectors(UP, along).normalize();
  else _side.set(1, 0, 0);
  _across.crossVectors(along, _side); // _side, _across and the direction make a right-handed frame
}
const turned = v => [-v[0], -v[1], -v[2]];

/**
 * A limb from `from` to `to` (each [x, y, z]), round in `sides` sides, `foot` metres in radius at its foot and `tip` at its tip, and
 * open at both ends: its foot stands in the ground or in a thicker limb, and its tip carries leaves. Each side faces the way it leaves
 * the middle, so three or four sides are shaded round and read as a stem or a twig rather than a prism. Two triangles a side.
 *
 * @param {object} parts The plant so far; added to.
 * @param {number[]} from Its foot.
 * @param {number[]} to Its tip.
 * @param {object} options
 * @param {number} options.foot Its radius at the foot, metres.
 * @param {number} options.tip And at the tip.
 * @param {number} options.sides How many sides it has.
 * @param {Function} options.tint Writes the colour at a point.
 * @param {0 | 1} [options.leaf=0] 1 for a part that stirs and shines as leaves do.
 */
function addLimb(parts, from, to, { foot, tip, sides, tint, leaf = 0 }) {
  _along.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  frameOf(_along);
  // a corner of the ring at `angle` round the limb, `radius` out from `base`: where it stands, and the way it faces
  const corner = (angle, radius, base) => {
      const c = Math.cos(angle),
        s = Math.sin(angle);
      return [
        base[0] + (_side.x * c + _across.x * s) * radius,
        base[1] + (_side.y * c + _across.y * s) * radius,
        base[2] + (_side.z * c + _across.z * s) * radius,
      ];
    },
    facing = angle => {
      const c = Math.cos(angle),
        s = Math.sin(angle);
      return [_side.x * c + _across.x * s, _side.y * c + _across.y * s, _side.z * c + _across.z * s];
    };
  for (let k = 0; k < sides; k++) {
    const a = (TAU * k) / sides,
      b = (TAU * ((k + 1) % sides)) / sides, // the last side closes on the first corner exactly, so the two write one vertex
      footA = corner(a, foot, from),
      footB = corner(b, foot, from),
      tipA = corner(a, tip, to),
      tipB = corner(b, tip, to),
      wayA = facing(a),
      wayB = facing(b);
    // seen from outside the limb, the ring runs to the right and the limb runs up, so each face turns counter-clockwise as
    // written here, and looks outward
    for (const [place, way] of [
      [footA, wayA],
      [footB, wayB],
      [tipB, wayB],
      [footA, wayA],
      [tipB, wayB],
      [tipA, wayA],
    ])
      putVertex(parts, place, way, tint, leaf, 1);
  }
}

/**
 * A spray of leaves round a heart at `at` (each [x, y, z]) standing on the axis `facing`: the tuft of a twig's end. `leaves` narrow
 * leaves leave the heart round the axis, long and short by turns, each of its own length and bent a little along it, darker at its
 * heart than at its tip and of its own tone: so a spray reads as leaves and never as a disc, and its outline stays ragged however near
 * it is seen. `splay` (radians) is the narrowest angle any leaf makes with the axis, each leaf its own angle between that and a right
 * angle, and each rolled a little about its own length: the default, a right angle, is a flat fan square to the axis, and about 0.5 a
 * tuft whose leaves stand out round a twig and forward along it in every direction. `length` is the long leaves' length in metres and
 * `random` the plant's own stream, so the same stream grows the same spray every time. It costs a triangle a leaf for each side drawn:
 * `sides` is 1 under a material that draws both sides of a face (DoubleSide), and 2 under one that draws front faces only, when the
 * leaves are written twice over, the second time turned round.
 *
 * @param {object} parts The plant so far ({@link shapeParts}); added to.
 * @param {object} o
 * @param {Function} o.tint Writes the colour at a point.
 */
function addLeafSpray(parts, { at, facing, length, leaves, tint, random, sides = 1, splay = Math.PI / 2 }) {
  _along.set(facing[0], facing[1], facing[2]).normalize();
  frameOf(_along);
  const acrossPlane = [_side.x, _side.y, _side.z],
    upPlane = [_across.x, _across.y, _across.z],
    axis = [_along.x, _along.y, _along.z],
    turn = random() * TAU;
  for (let k = 0; k < leaves; k++) {
    const angle = turn + ((k + (random() - 0.5) * 0.5) / leaves) * TAU, // where round the axis the leaf leaves the heart
      lean = (Math.PI / 2 - splay) * (0.25 + 0.75 * random()), // how far it leans from the fan's plane towards the axis
      leafLength = length * (k % 2 ? SHORT_LEAF : 1) * (0.72 + 0.56 * random()),
      halfWidth = leafLength * lerp(LEAF_WIDTH[0], LEAF_WIDTH[1], random()),
      fold = (random() - 0.5) * 2 * LEAF_FOLD * leafLength,
      reach = Math.sqrt(leafLength * leafLength - fold * fold), // how far the leaf runs along its length's line: with its fold, its length
      tone = lerp(LEAF_TONES[0], LEAF_TONES[1], random()),
      roll = Math.PI / 2 + (Math.PI / 2 - splay) * (1 - 2 * random()) * 0.8, // how far the leaf is turned about its length from facing square to the axis
      c = Math.cos(angle),
      s = Math.sin(angle);
    // three ways square to one another at the leaf: `plane` is where it leaves the fan across the plane square to the axis
    const plane = acrossPlane.map((value, i) => value * c + upPlane[i] * s),
      out = plane.map((value, i) => value * Math.cos(lean) + axis[i] * Math.sin(lean)), // along the leaf
      radial = plane.map((value, i) => -value * Math.sin(lean) + axis[i] * Math.cos(lean)), // square to it, towards the axis
      around = [axis[1] * plane[2] - axis[2] * plane[1], axis[2] * plane[0] - axis[0] * plane[2], axis[0] * plane[1] - axis[1] * plane[0]], // and square to both, round the axis
      acrossLeaf = radial.map((value, i) => value * Math.cos(roll) + around[i] * Math.sin(roll)), // across the leaf's width
      face = [
        out[1] * acrossLeaf[2] - out[2] * acrossLeaf[1],
        out[2] * acrossLeaf[0] - out[0] * acrossLeaf[2],
        out[0] * acrossLeaf[1] - out[1] * acrossLeaf[0],
      ], // the way its face looks: square to both
      stands = at.map((value, i) => value + out[i] * reach * LEAF_STANDS_OUT),
      tip = at.map((value, i) => value + out[i] * reach + face[i] * fold),
      // a leaf is a little gathered towards the way it faces at its heart, and turns along its fold towards its tip: its faces
      // turn with it, so two leaves are seldom lit alike
      footWay = unit(face.map((value, i) => value + out[i] * 0.25)),
      tipWay = unit(face.map((value, i) => value - (out[i] * fold) / reach)),
      left = stands.map((value, i) => value + acrossLeaf[i] * halfWidth),
      right = stands.map((value, i) => value - acrossLeaf[i] * halfWidth),
      footShade = LEAF_FOOT_SHADE * tone,
      tipShade = LEAF_TIP_SHADE * tone;
    // left, right, tip turns counter-clockwise seen from the way the leaf faces: its face looks that way
    putVertex(parts, left, footWay, tint, 1, footShade);
    putVertex(parts, right, footWay, tint, 1, footShade);
    putVertex(parts, tip, tipWay, tint, 1, tipShade);
    if (sides > 1) {
      putVertex(parts, right, turned(footWay), tint, 1, footShade);
      putVertex(parts, left, turned(footWay), tint, 1, footShade);
      putVertex(parts, tip, turned(tipWay), tint, 1, tipShade);
    }
  }
}

export { addLeafSpray, addLimb, addParts, addShape, geometryOfParts, partsArrays, partsGeometry, shapeParts };
