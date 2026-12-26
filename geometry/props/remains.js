/**
 * Remains: the bones, skulls and dead a battle, a siege, a famine or a burned town leaves on the ground. A heap of bones is
 * thousands of copies of a few small shapes, so they are gathered as instances (`createRemains`, drawn by
 * `remainsMeshes` in `rendering/props/remains.js`) rather than merged into a set's geometry; the shapes themselves (`longBone`,
 * `beastSkull`, `ribRack`, `skull`, `femur`) write into any sink with a geometry builder's `add`, so a town's few charred
 * bones can stay in its merged kit while a trench of thousands is instanced. `strewFallen` lays a field's dead, thickest at its
 * middle. Worker-safe (no DOM or WebGL).
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, box as unitBox, stick } from '../builder/primitives.js';

/** Bone as it lies after a battle or a feast: burnt white by fire, red and raw, or gnawed and weathered (sRGB hex). */
export const BONE_TONES = Object.freeze({ calcined: 0xdcd8ce, raw: 0x8e4638, gnawed: 0xcbc3b2, socket: 0x2a2420 });

const MATRIX_NUMBERS = 16;
const COLOUR_NUMBERS = 3;

/**
 * Gathers remains as instances: each piece is a unit shape, a colour and a transform, kept by shape. It has a geometry
 * builder's `add(geometry, colour, matrix)` and `box(...)`, and its `M` frames every piece added as a builder's does, so a
 * builder's code fills it unchanged. Matrices are kept in double precision until `remainsMeshes` writes them out, so the
 * pieces baked back into a builder in the order they came (`forEachPiece`) give the very bytes the builder would have made.
 * @returns {{
 *   M: THREE.Matrix4 | null,
 *   add: (geometry: THREE.BufferGeometry, color: number[], matrix: THREE.Matrix4) => void,
 *   box: (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number[], ry?: number, rx?: number, rz?: number) => void,
 *   count: number,
 *   shapes: () => Array<{ geometry: THREE.BufferGeometry, index: number, count: number, matrices: number[], colors: number[] }>,
 *   forEachPiece: (visit: (geometry: THREE.BufferGeometry, color: number[], matrix: THREE.Matrix4) => void) => void,
 *   release: () => void,
 * }}
 */
export function createRemains() {
  const byShape = new Map();
  const framed = new THREE.Matrix4();
  // the shape of each piece in the order the pieces came, so they can be visited in that order
  let order = [];
  let count = 0;
  const remains = {
    M: null,
    add(geometry, color, matrix) {
      let shape = byShape.get(geometry);
      if (!shape) byShape.set(geometry, (shape = { geometry, index: byShape.size, count: 0, matrices: [], colors: [] }));
      order.push(shape.index);
      const placed = remains.M ? framed.multiplyMatrices(remains.M, matrix) : matrix;
      for (let i = 0; i < MATRIX_NUMBERS; i++) shape.matrices.push(placed.elements[i]);
      shape.colors.push(color[0], color[1], color[2]);
      shape.count++;
      count++;
    },
    box(x, y, z, sx, sy, sz, color, ry = 0, rx = 0, rz = 0) {
      remains.add(unitBox, color, TRS(x, y, z, sx, sy, sz, ry, rx, rz));
    },
    get count() {
      return count;
    },
    shapes: () => [...byShape.values()],
    forEachPiece(visit) {
      const matrix = new THREE.Matrix4(),
        shapes = [...byShape.values()],
        next = new Array(shapes.length).fill(0);
      for (const index of order) {
        const { geometry, matrices, colors } = shapes[index],
          i = next[index]++;
        visit(geometry, colors.slice(i * COLOUR_NUMBERS, (i + 1) * COLOUR_NUMBERS), matrix.fromArray(matrices, i * MATRIX_NUMBERS));
      }
    },
    release() {
      byShape.clear();
      order = [];
      count = 0;
    },
  };
  return remains;
}

/**
 * A long bone (a thigh, shin or arm bone) as a thin six-sided shaft of `length` metres and `radius`, standing from (x, y, z)
 * and turned by `ry`, `rx`, `rz` (radians, as `TRS` turns): laid along the ground with `rz` a quarter turn.
 * @param {{ add: Function }} sink A geometry builder or `createRemains`.
 * @param {{ cyl6: THREE.BufferGeometry }} shapes The unit shapes (`createUnitShapes`, or `plainUnitShapes` from `primitives.js`).
 * @param {object} options
 * @param {number} options.x
 * @param {number} options.y
 * @param {number} options.z
 * @param {number} options.radius Metres.
 * @param {number} options.length Metres.
 * @param {number} options.ry
 * @param {number} options.rx
 * @param {number} options.rz
 * @param {number[]} options.color Linear RGB.
 */
export function longBone(sink, shapes, { x, y, z, radius, length, ry, rx, rz, color }) {
  sink.add(shapes.cyl6, color, TRS(x, y, z, radius, length, radius, ry, rx, rz));
}

/**
 * The skull of a large beast (an ox, a horse, a mule; a dog's at `size` near a half) lying on the ground at (x, y, z): the
 * braincase, the long face forward along `yaw`, and an eye socket.
 * @param {{ add: Function }} sink
 * @param {{ sph: THREE.BufferGeometry, box: THREE.BufferGeometry }} shapes
 * @param {object} options
 * @param {number} options.x
 * @param {number} options.y Ground height at (x, z).
 * @param {number} options.z
 * @param {number} options.size 1 for an ox or a horse.
 * @param {number} options.yaw Radians: the way the face points (`sin(yaw)`, `cos(yaw)` in x and z).
 * @param {number[]} options.color The bone's colour.
 * @param {number[]} options.socket The eye socket's colour.
 */
export function beastSkull(sink, shapes, { x, y, z, size, yaw, color, socket }) {
  const s = size;
  sink.add(shapes.sph, color, TRS(x, y + 0.1 * s, z, 0.24 * s, 0.2 * s, 0.32 * s, yaw));
  sink.add(
    shapes.box,
    dim(color, 0.95),
    TRS(x + Math.sin(yaw) * 0.3 * s, y + 0.06 * s, z + Math.cos(yaw) * 0.3 * s, 0.14 * s, 0.12 * s, 0.38 * s, yaw),
  );
  sink.add(shapes.sph, socket, TRS(x + Math.cos(yaw) * 0.09 * s, y + 0.14 * s, z - Math.sin(yaw) * 0.09 * s, 0.05 * s, 0.05 * s, 0.05 * s));
}

/** A rack of ribs' defaults: ribs, metres between them, a rib's radius and length, its lift off the ground, its curl (radians). */
export const RIB_RACK = Object.freeze({ ribs: 6, spacing: 0.12, radius: 0.025, length: 0.5, lift: 0.12, curl: 0.6 });

/**
 * A rack of ribs lying curved up off the ground at (x, y, z), its spine along `yaw`.
 * @param {{ add: Function }} sink
 * @param {{ cyl6: THREE.BufferGeometry }} shapes
 * @param {object} options
 * @param {number} options.x
 * @param {number} options.y
 * @param {number} options.z
 * @param {number} options.yaw Radians.
 * @param {number[]} options.color
 * @param {Partial<typeof RIB_RACK>} [options.rack]
 */
export function ribRack(sink, shapes, { x, y, z, yaw, color, rack = RIB_RACK }) {
  const { ribs, spacing, radius, length, lift, curl } = { ...RIB_RACK, ...rack },
    middle = (ribs - 1) / 2;
  for (let r = 0; r < ribs; r++) {
    const across = yaw + Math.PI / 2,
      along = (r - middle) * spacing;
    sink.add(
      shapes.cyl6,
      color,
      TRS(x + Math.cos(yaw) * along, y + lift, z - Math.sin(yaw) * along, radius, length, radius, across, 0, curl),
    );
  }
}

/**
 * A human skull at (x, y, z) facing along `yaw`, small enough at `scale` near a third of a metre to read as one of a heap:
 * the braincase, the jaw, two dark eye sockets and the nose's hollow.
 * @param {{ add: Function }} sink
 * @param {{ sph: THREE.BufferGeometry, cone6: THREE.BufferGeometry }} shapes
 * @param {object} options
 * @param {number} options.x
 * @param {number} options.y
 * @param {number} options.z
 * @param {number} options.scale Metres, the skull's height.
 * @param {number} options.yaw Radians.
 * @param {number[]} options.tone The bone's colour.
 * @param {number[]} options.dark The sockets' colour.
 */
export function skull(sink, shapes, { x, y, z, scale, yaw, tone, dark }) {
  sink.add(shapes.sph, tone, TRS(x, y + scale * 0.36, z, scale * 0.72, scale * 0.68, scale * 0.58, yaw));
  sink.add(shapes.sph, tone, TRS(x, y + scale * 0.08, z + scale * 0.05, scale * 0.43, scale * 0.28, scale * 0.38, yaw));
  for (const side of [-1, 1]) {
    const ex = x + Math.cos(yaw) * side * scale * 0.15 + Math.sin(yaw) * scale * 0.25,
      ez = z - Math.sin(yaw) * side * scale * 0.15 + Math.cos(yaw) * scale * 0.25;
    sink.add(shapes.sph, dark, TRS(ex, y + scale * 0.36, ez, scale * 0.16, scale * 0.13, scale * 0.055, yaw));
  }
  sink.add(shapes.cone6, dark, TRS(x, y + scale * 0.19, z + scale * 0.29, scale * 0.08, scale * 0.1, scale * 0.05));
}

/** A severed head's defaults: metres at a scale of 1, and its colours (sRGB hex). */
export const SEVERED_HEAD = Object.freeze({
  /** Long braids hanging from the scalp, spilling out past the cut neck. */
  braids: 6,
  /** How far the braids run from the scalp, metres. */
  braidLength: 0.34,
  skin: 0x2c2826,
  hair: 0x3e2c1e,
  /** A beard on the chin, the jaw and the lip; null for none. */
  beard: null,
  /** The cut neck's raw face. */
  wound: 0x5a1612,
  /** The whites of the eyes. */
  white: 0xb8b2a4,
  /** The lips and the mouth's shadow. */
  mouth: 0x1c1514,
});

const _head = new THREE.Matrix4(),
  _part = new THREE.Matrix4(),
  _point = new THREE.Vector3();

/**
 * A head struck from its body: the skull's mass, brow, cheeks and jaw, nose, ears and closed mouth, the whites of two open
 * eyes, the short stump of the neck with its raw cut face, the hair over the crown and back, and long braids spilling from
 * it. Built at a size of 1 in its own frame (its face to +z, up +y, the cut face at the origin) and set down by `at`. The
 * eyes are left without irises, so that a caller can give them ones that turn (`rendering/people/watching-eyes.js`): their
 * sockets come back in the sink's frame.
 * @param {{ add: Function }} sink A geometry builder or remains gatherer.
 * @param {{ sph: THREE.BufferGeometry, box: THREE.BufferGeometry, cyl6: THREE.BufferGeometry, taper: THREE.BufferGeometry }} shapes
 * @param {{ x: number, y: number, z: number, yaw?: number, pitch?: number, roll?: number, scale?: number }} at Where its cut
 * face's middle lies, how it is turned (radians, applied yaw, then pitch, then roll) and its size (1 a grown man's).
 * @param {object} [options] Any of {@link SEVERED_HEAD}; `random` jitters the tones.
 * @returns {{ centre: number[], forward: number[], radius: number }[]} Each eye's middle, the way the face looks, and the
 * eyeball's radius, in the sink's frame.
 */
export function severedHead(sink, shapes, at, options = {}) {
  const { braids, braidLength, skin, hair, beard, wound, white, mouth } = { ...SEVERED_HEAD, ...options };
  const random = options.random,
    scale = at.scale ?? 1,
    tone = (hex, jitter = 0.08) => C(hex, jitter, random);
  _head.copy(TRS(at.x, at.y, at.z, scale, scale, scale, at.yaw ?? 0, at.pitch ?? 0, at.roll ?? 0));
  const put = (shape, colour, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) =>
    sink.add(shape, colour, _part.multiplyMatrices(_head, TRS(x, y, z, sx, sy, sz, ry, rx, rz)));
  const flesh = tone(skin);
  put(shapes.cyl6, flesh, 0, 0, 0.01, 0.11, 0.07, 0.105); // the neck's stump
  put(shapes.cyl6, tone(wound, 0.12), 0, -0.004, 0.01, 0.1, 0.012, 0.095); // its cut face
  put(shapes.sph, flesh, 0, 0.165, -0.005, 0.165, 0.2, 0.2); // the skull's mass
  put(shapes.sph, flesh, 0, 0.085, 0.035, 0.135, 0.11, 0.135); // the cheeks and jaw
  put(shapes.sph, flesh, 0, 0.055, 0.075, 0.06, 0.05, 0.05); // the chin
  put(shapes.box, flesh, 0, 0.185, 0.085, 0.13, 0.022, 0.03, 0, -0.2); // the brow
  put(shapes.box, flesh, 0, 0.14, 0.105, 0.022, 0.05, 0.03, 0, 0.32); // the nose
  put(shapes.box, tone(mouth, 0), 0, 0.087, 0.096, 0.046, 0.009, 0.012); // the mouth
  for (const side of [-1, 1]) put(shapes.sph, flesh, side * 0.084, 0.14, 0, 0.022, 0.05, 0.034); // the ears
  const eyes = [];
  for (const side of [-1, 1]) {
    const x = side * 0.034,
      y = 0.158,
      z = 0.083,
      radius = 0.014;
    put(shapes.sph, tone(white, 0.05), x, y, z, radius * 2, radius * 1.7, radius * 1.6);
    const centre = _point.set(x, y, z).applyMatrix4(_head).toArray(),
      forward = _point.set(0, 0, 1).transformDirection(_head).toArray();
    eyes.push({ centre, forward, radius: radius * scale });
  }
  if (beard !== null) {
    const bristles = tone(beard, 0.12);
    put(shapes.sph, bristles, 0, 0.064, 0.034, 0.143, 0.104, 0.146); // over the jaw and the chin
    put(shapes.sph, bristles, 0, 0.101, 0.096, 0.062, 0.012, 0.026); // on the lip
  }
  // the hair over the crown and the back of the skull, and the braids spilling from it
  const locks = tone(hair, 0.12);
  put(shapes.sph, locks, 0, 0.185, -0.025, 0.178, 0.19, 0.19);
  for (let k = 0; k < braids; k++) {
    const a = Math.PI * (0.15 + (0.7 * k) / Math.max(1, braids - 1)) + (random ? (random() - 0.5) * 0.2 : 0),
      from = [Math.cos(a) * 0.075, 0.13, -Math.sin(a) * 0.06],
      out = [Math.cos(a) * 0.12, -braidLength * 0.55, -Math.sin(a) * 0.1 - braidLength * 0.5],
      to = [from[0] + out[0], from[1] + out[1], from[2] + out[2]],
      [fx, fy, fz] = _point
        .set(...from)
        .applyMatrix4(_head)
        .toArray(),
      [tx, ty, tz] = _point
        .set(...to)
        .applyMatrix4(_head)
        .toArray();
    stick(sink, [fx, fy, fz], [tx, ty, tz], 0.013 * scale, locks);
  }
  return eyes;
}

let plain;

/**
 * The plainest shapes a bone can be made of, for the thousands of a mass grave: a knob of twenty faces.
 *
 * @returns {{ sph: THREE.BufferGeometry }} As `femur` takes its shapes; the same ones each time.
 */
export const plainBoneShapes = () => (plain ??= { sph: new THREE.IcosahedronGeometry(0.5) });

/**
 * A femur from `from` to `to` ([x, y, z] each): a narrow shaft with the paired rounded knobs at either end that make a heap
 * read as bones rather than sticks.
 * @param {{ add: Function }} sink
 * @param {{ sph: THREE.BufferGeometry }} shapes
 * @param {number[]} from
 * @param {number[]} to
 * @param {object} options
 * @param {number} options.radius The shaft's radius, metres.
 * @param {number[]} options.tone
 */
export function femur(sink, shapes, from, to, { radius, tone }) {
  stick(sink, from, to, radius, tone);
  for (const end of [from, to])
    for (const side of [-1, 1])
      sink.add(shapes.sph, tone, TRS(end[0] + side * radius * 0.75, end[1], end[2], radius * 1.25, radius * 1.05, radius * 1.2));
}

/** A field of the dead's defaults: a beast every `every`, at `beastAt` in each run, and a breath every `breatheEvery`. */
export const FALLEN_FIELD = Object.freeze({ every: 12, beastAt: 5, breatheEvery: 24 });

/**
 * Lays the dead of a field within (`rx`, `rz`) of (`x`, `z`), thickest at its middle: each at a random bearing and at the
 * product of two random draws of the reach, a beast (a horse) to every `every` and a body for the rest. What lies there is the
 * caller's (`body`, `beast`: they draw their own colours and turns from `random` in their own order), so the field can be
 * any army's. A breath is taken every `breatheEvery`, so a big field is laid over several frames.
 * @param {object} o
 * @param {number} o.count How many lie there.
 * @param {() => number} o.random The field's stream.
 * @param {number} o.x The field's middle.
 * @param {number} o.z
 * @param {number} o.rx Its reach in x, metres.
 * @param {number} o.rz Its reach in z, metres.
 * @param {(index: number, x: number, z: number) => void} o.body Lays a body at (x, z).
 * @param {(index: number, x: number, z: number) => void} o.beast Lays a beast at (x, z).
 * @param {() => Promise<void>} [o.breathe] Gives a frame back.
 * @param {number} [o.every]
 * @param {number} [o.beastAt]
 * @param {number} [o.breatheEvery]
 * @returns {Promise<void>}
 */
export async function strewFallen({
  count,
  random,
  x,
  z,
  rx,
  rz,
  body,
  beast,
  breathe = async () => {},
  every = FALLEN_FIELD.every,
  beastAt = FALLEN_FIELD.beastAt,
  breatheEvery = FALLEN_FIELD.breatheEvery,
}) {
  for (let i = 0; i < count; i++) {
    const a = random() * TAU,
      d = random() * random(),
      px = x + Math.cos(a) * d * rx,
      pz = z + Math.sin(a) * d * rz;
    const isBeast = i % every === beastAt;
    if (isBeast) beast(i, px, pz);
    else body(i, px, pz);
    // A sculpted beast is far heavier than a fallen body: offer a breath right after each beast as well as every `breatheEvery`.
    if (isBeast || i % breatheEvery === breatheEvery - 1) await breathe();
  }
}

/**
 * A small scatter of charred and pale bones lying on a dark smear of char (a street or yard after fire).
 * @param {{ add: Function, box: Function }} sink Geometry builder or remains sink.
 * @param {{ rock: THREE.BufferGeometry }} shapes Unit shapes.
 * @param {() => number} random Seeded random stream.
 * @param {object} o
 * @param {number} o.x The centre's X in sink space, metres.
 * @param {number} o.z The centre's Z in sink space, metres.
 * @param {(x: number, z: number) => number} o.heightAt Ground height sampler in sink space `(x, z) => y`.
 * @param {number} [o.charTone=0x34312d] Char smear sRGB hex.
 * @param {number} [o.boneTone=0xcfc6b0] Pale bone sRGB hex.
 * @param {number} [o.scorchedTone=0x5a5248] Scorched bone sRGB hex.
 * @param {number} [o.zSign=1] Sign applied to Z offsets (`-1` when the caller's frame negates V into Z).
 */
export function charredBoneScatter(
  sink,
  shapes,
  random,
  { x, z, heightAt, charTone = 0x34312d, boneTone = 0xcfc6b0, scorchedTone = 0x5a5248, zSign = 1 },
) {
  const y = heightAt(x, z);
  sink.add(shapes.rock, C(charTone, 0.08, random), TRS(x, y - 0.12, z, 2.4 + random() * 1.5, 0.16, 1.8 + random(), random() * TAU));
  for (let i = 0, n = 4 + ((random() * 4) | 0); i < n; i++) {
    const bx = x + (random() - 0.5) * 2.6,
      bz = z + zSign * (random() - 0.5) * 2;
    sink.box(
      bx,
      heightAt(bx, bz) + 0.03,
      bz,
      0.11,
      0.09,
      0.4 + random() * 0.5,
      C(i % 2 ? boneTone : scorchedTone, 0.1, random),
      random() * TAU,
    );
  }
}

/**
 * A low mound of grey ash over a charred heart with burnt bones lying on and around its slopes.
 * @param {{ add: Function, box: Function }} sink Geometry builder or remains sink.
 * @param {{ rock: THREE.BufferGeometry }} shapes Unit shapes.
 * @param {() => number} random Seeded random stream.
 * @param {object} o
 * @param {number} o.x The centre's X in sink space, metres.
 * @param {number} o.z The centre's Z in sink space, metres.
 * @param {number} o.radius Mound radius, metres.
 * @param {(x: number, z: number) => number} o.heightAt Ground height sampler in sink space `(x, z) => y`.
 * @param {number} [o.ashTone=0x58554f] Ash mound sRGB hex.
 * @param {number} [o.charTone=0x34312d] Charred core sRGB hex.
 * @param {number} [o.boneTone=0xcfc6b0] Burnt bone sRGB hex.
 * @param {number} [o.bones=14] Number of bones strewn over the mound.
 * @param {number} [o.zSign=1] Sign applied to Z offsets (`-1` when the caller's frame negates V into Z).
 */
export function ashBoneMound(
  sink,
  shapes,
  random,
  { x, z, radius, heightAt, ashTone = 0x58554f, charTone = 0x34312d, boneTone = 0xcfc6b0, bones = 14, zSign = 1 },
) {
  const y = heightAt(x, z);
  sink.add(
    shapes.rock,
    C(ashTone, 0.06, random),
    TRS(x, y - 0.5, z, radius * 2, radius * 0.5 + random() * 0.5, radius * 1.7, random() * TAU),
  );
  sink.add(
    shapes.rock,
    C(charTone, 0.08, random),
    TRS(x + (random() - 0.5) * radius * 0.4, y + radius * 0.2, z, radius * 0.9, radius * 0.25, radius * 0.8, random() * TAU),
  );
  for (let i = 0; i < bones; i++) {
    const a = random() * TAU,
      d = radius * (0.2 + random() * 0.9),
      bx = x + Math.cos(a) * d,
      bz = z + zSign * Math.sin(a) * d;
    sink.box(
      bx,
      heightAt(bx, bz) + 0.05 + (1 - d / radius) * radius * 0.22,
      bz,
      0.14,
      0.12,
      0.7 + random() * 0.6,
      C(boneTone, 0.08, random),
      random() * TAU,
    );
  }
}

/**
 * A dark smouldering heap of ash and char domes with pale bones sticking out around its skirts.
 * @param {{ add: Function }} sink Geometry builder or remains sink.
 * @param {{ dome: THREE.BufferGeometry }} shapes Unit shapes.
 * @param {() => number} random Seeded random stream.
 * @param {object} o
 * @param {number} o.x The centre's X, metres.
 * @param {number} o.y Ground Y, metres.
 * @param {number} o.z The centre's Z, metres.
 * @param {number} [o.size=1.4] Scale factor.
 * @param {number} [o.charTone=0x231d19] Outer char dome sRGB hex.
 * @param {number} [o.emberTone=0x3a2c24] Inner ash/ember dome sRGB hex.
 * @param {number} [o.boneTone=0xb3a98f] Pale bone sRGB hex.
 * @param {number} [o.bones=6] Number of bones around the heap.
 */
export function emberBoneHeap(
  sink,
  shapes,
  random,
  { x, y, z, size = 1.4, charTone = 0x231d19, emberTone = 0x3a2c24, boneTone = 0xb3a98f, bones = 6 },
) {
  sink.add(shapes.dome, C(charTone, 0.1, random), TRS(x, y - 0.05, z, 1.5 * size, 0.42 * size, 1.3 * size, random() * TAU));
  sink.add(shapes.dome, C(emberTone, 0.1, random), TRS(x + 0.3, y, z - 0.2, 0.9 * size, 0.3 * size, 0.8 * size, random() * TAU));
  for (let k = 0; k < bones; k++) {
    const a = random() * TAU,
      r = (0.4 + random() * 0.9) * size;
    stick(
      sink,
      [x + Math.cos(a) * r, y + 0.05, z + Math.sin(a) * r],
      [x + Math.cos(a) * r + (random() - 0.5) * 0.5, y + 0.12, z + Math.sin(a) * r + (random() - 0.5) * 0.5],
      0.035,
      C(boneTone, 0.1, random),
    );
  }
}

/** Bones strewn on the ground, in metres: how high they lie and a bone's radius, its least length and how much longer another is, a skull's height. */
export const STREWN = Object.freeze({ lift: 0.04, radius: 0.04, length: 0.32, more: 0.28, skull: 0.23 });

/**
 * Bones strewn about a point, and skulls among them, nearer its middle.
 * @param {{ add: Function }} sink
 * @param {{ cyl6: THREE.BufferGeometry, sph: THREE.BufferGeometry, cone6: THREE.BufferGeometry }} shapes
 * @param {() => number} random
 * @param {object} options
 * @param {number} [options.x=0]
 * @param {number} [options.y=0] The ground's height there.
 * @param {number} [options.z=0]
 * @param {number} [options.wide=1] How far they lie, metres from side to side.
 * @param {number} [options.bones=5]
 * @param {number} [options.skulls=0]
 * @param {() => number[]} options.color A bone's colour, linear, asked once for each.
 * @param {number[]} options.dark The colour in a skull's sockets.
 * @param {Partial<typeof STREWN>} [options.shape]
 */
export function strewBones(sink, shapes, random, { x = 0, y = 0, z = 0, wide = 1, bones = 5, skulls = 0, color, dark, shape }) {
  const { lift, radius, length, more, skull: scale } = { ...STREWN, ...shape },
    turn = () => random() * Math.PI * 2,
    near = share => (random() - 0.5) * wide * share;
  for (let i = 0; i < bones; i++)
    longBone(sink, shapes, {
      x: x + near(1),
      y: y + lift,
      z: z + near(1),
      radius,
      length: length + random() * more,
      ry: turn(),
      rx: 0.12,
      rz: Math.PI / 2,
      color: color(),
    });
  for (let i = 0; i < skulls; i++)
    skull(sink, shapes, { x: x + near(0.6), y: y + scale * 0.4, z: z + near(0.6), scale, yaw: turn(), tone: color(), dark });
}

/** Single bones over a wide ground, in metres: how high one lies and its radius, its least length and how much longer another is, a skull's breadth. */
export const LITTERED = Object.freeze({ lift: 0.06, radius: 0.05, length: 0.36, more: 0.18, skull: 0.12 });

/**
 * A ground littered with single bones, as the trenches under a wall or the field of an old battle are, each on the ground where it lies.
 *
 * ```js
 * import { createUnitShapes } from 'roamwright';
 * import { scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';
 * import { createRemains, litterBones } from 'roamwright/geometry/props/remains.js';
 *
 * const bones = createRemains(); // thousands of them are drawn as instances
 * litterBones(bones, createUnitShapes(), scatteredPlaces({ count: 900, area: [-20, -8, 20, 8] }), { colorOf: () => [0.7, 0.66, 0.56] });
 * console.log(bones.count);
 * ```
 *
 * @param {{ add: Function }} sink
 * @param {{ cyl6: THREE.BufferGeometry, sph: THREE.BufferGeometry }} shapes
 * @param {import('../ground/scattered-places.js').ScatteredPlace[]} places
 * @param {object} options
 * @param {(place: import('../ground/scattered-places.js').ScatteredPlace) => number[]} options.colorOf One's colour, linear.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height, metres; level at 0 unless told.
 * @param {number} [options.skulls=0] The share of them that are skulls.
 * @param {Partial<typeof LITTERED>} [options.shape]
 */
export function litterBones(sink, shapes, places, { colorOf, groundAt = () => 0, skulls = 0, shape }) {
  const { lift, radius, length, more, skull: broad } = { ...LITTERED, ...shape };
  for (const place of places) {
    const { x, z, turn, share, other } = place,
      y = groundAt(x, z);
    if (other < skulls) sink.add(shapes.sph, colorOf(place), TRS(x, y + broad * 0.6, z, broad * 0.9, broad, broad * 1.15, turn));
    else longBone(sink, shapes, { x, y: y + lift, z, radius, length: length + share * more, ry: turn, rx: 0, rz: Math.PI / 2 - 0.1 * other, color: colorOf(place) }); // prettier-ignore
  }
}
