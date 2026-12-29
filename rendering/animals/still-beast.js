/**
 * A beast of the four-legged skeleton (a rat, a cat, a bear, an ape) as one plain geometry in the pose it is asked for, to be drawn
 * many times over or laid into a builder; and its head alone, cut from the same body. In steps (runtime/frames/in-steps.js), since the body
 * is sculpted.
 *
 * ```js
 * const bear = atOnce(stillBeastWork({ look: { breed: 'bear', h: 1.2, c1: 0x4a3626, c2: 0x33251a }, pose: 'idle', detail: 0 }));
 * layStillBeast(into, bear, new THREE.Matrix4().setPosition(2, 0, 0));
 * ```
 *
 * @level whole
 * @need a dead bear, a rat on a shelf, a trophy head: an animal as plain geometry
 * @module
 */

import * as THREE from 'three';
import { TRS } from '../../geometry/builder/primitives.js';
import { gathered } from '../../geometry/land/grid-gather.js';
import { TAU } from '../../math/numbers/scalar.js';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { canineRig, canineWork } from '../../geometry/animals/canine-body.js';
import { castBeast } from '../../motion/animals/animal-bearing.js';
import { caninePose } from '../../motion/animals/animal-canine-bearing.js';
import { BONE, bindRig } from '../../motion/animals/quadruped-rig.js';

const STEP = 1 / 30,
  TURN = 12; // steps between two yields

/**
 * A beast standing or sitting on y = 0 and facing +z, or dead and limp, to be rolled onto its side by whoever places it.
 * @param {object} options
 * @param {object} options.look Its look, as `buildCanine` takes it.
 * @param {string} [options.pose] One of `caninePose`'s.
 * @param {number} [options.size] Against the size its look gives it.
 * @param {number} [options.detail] 0 a far or a small one, 1 across a room, 2 to stand beside.
 * @param {number} [options.settle] Seconds it is given to take the pose up.
 * @param {number} [options.seed] Which of its ways of holding itself it takes.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @returns {Generator<unknown, THREE.BufferGeometry>}
 */
function* stillBeastWork({ look, pose = 'idle', size = 1, detail = 0, settle = 3, seed = 0.37 }, options = NO_ANIMAL_OPTIONS) {
  const body = geometryOf((yield* canineWork(look, detail, options))[1]),
    { rig } = canineRig(look, options),
    mesh = new THREE.SkinnedMesh(body),
    group = new THREE.Group(),
    beast = { rig, pose, seed, x: 0, y: 0, z: 0, yaw: 0, group, fixY: 0, cur: null, hs: null },
    scale = (look.h ?? 1) * size;
  bindRig(mesh, rig);
  group.add(mesh);
  let k = 0;
  for (let t = 0; t < settle; t += STEP) {
    caninePose(beast, STEP, t, null);
    if (++k % TURN === 0) yield;
  }
  group.updateMatrixWorld(true);
  return castBeast({ mesh }, body).scale(scale, scale, scale);
}

/**
 * The severed head of a beast, its jaws parted, the middle of the cut at the origin and its nose to +z.
 * @param {object} options
 * @param {object} options.look
 * @param {number} [options.long] From the cut to the nose, metres.
 * @param {number} [options.detail]
 * @param {number[]} [options.flesh] The colour of the cut, linear.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @returns {Generator<unknown, THREE.BufferGeometry>}
 */
function* beastHeadWork({ look, long = 0.5, detail = 2, flesh = [0.16, 0.035, 0.03] }, options = NO_ANIMAL_OPTIONS) {
  const body = geometryOf((yield* canineWork(look, detail, options))[1]),
    whole = body.index ? body.toNonIndexed() : body,
    { position, normal, color } = whole.attributes,
    { joints } = canineRig(look, options),
    [from, to] = [BONE.neck3, BONE.head].map(bone => new THREE.Vector3(...joints[bone])),
    way = to.clone().sub(from).normalize(), // up the neck: the cut lies across it
    cut = from.clone().lerp(to, 0.55),
    beyond = v => (position.getX(v) - cut.x) * way.x + (position.getY(v) - cut.y) * way.y + (position.getZ(v) - cut.z) * way.z,
    at = [],
    facing = [],
    tint = [],
    rim = [];
  yield;
  const put = (x, y, z, nx, ny, nz, colour) => {
    at.push(x - cut.x, y - cut.y, z - cut.z);
    facing.push(nx, ny, nz);
    tint.push(...colour);
  };
  for (let v = 0; v < position.count; v += 3) {
    if (v % 9000 === 8997) yield;
    const past = [0, 1, 2].map(k => beyond(v + k));
    if (Math.max(...past) <= 0) continue;
    for (let k = 0; k < 3; k++) {
      // a corner behind the cut is drawn up to it
      const i = v + k,
        back = Math.min(0, past[k]),
        p = [position.getX(i) - way.x * back, position.getY(i) - way.y * back, position.getZ(i) - way.z * back];
      if (back) rim.push(p);
      put(...p, normal.getX(i), normal.getY(i), normal.getZ(i), [color.getX(i), color.getY(i), color.getZ(i)]);
    }
  }
  // the cut closed: a fan to the outermost of the drawn-up corners each way round
  const up = new THREE.Vector3(0, 1, 0).projectOnPlane(way).normalize(),
    side = new THREE.Vector3().crossVectors(up, way),
    ROUND = 28,
    edge = Array.from({ length: ROUND }, () => 0),
    turnOf = k => (k / ROUND) * Math.PI * 2;
  for (const [x, y, z] of rim) {
    const [dx, dy, dz] = [x - cut.x, y - cut.y, z - cut.z],
      a = dx * side.x + dy * side.y + dz * side.z,
      b = dx * up.x + dy * up.y + dz * up.z,
      k = Math.round(((Math.atan2(b, a) / Math.PI / 2 + 1) % 1) * ROUND) % ROUND;
    edge[k] = Math.max(edge[k], Math.hypot(a, b));
  }
  const mean = edge.reduce((sum, r) => sum + r, 0) / (edge.filter(Boolean).length || 1),
    spoke = k => {
      const radius = 0.94 * Math.min(edge[k % ROUND] || mean, 1.1 * mean); // a lock's tip stands out past the skin
      return cut
        .clone()
        .addScaledVector(side, radius * Math.cos(turnOf(k)))
        .addScaledVector(up, radius * Math.sin(turnOf(k)));
    },
    middle = cut.clone().addScaledVector(way, -0.01);
  for (let k = 0; k < ROUND; k++)
    for (const [point, dark] of [
      [middle, 0.55],
      [spoke(k + 1), 1],
      [spoke(k), 1],
    ])
      put(
        point.x,
        point.y,
        point.z,
        -way.x,
        -way.y,
        -way.z,
        flesh.map(c => c * dark),
      );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(facing, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  geometry.scale(...Array(3).fill(long / (max.z - Math.min(0, min.z))));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Lays a beast of `stillBeastWork`'s into a builder with the colours of its own coat.
 * @param {import('../../geometry/builder/builder.js').GB} builder
 * @param {THREE.BufferGeometry} beast
 * @param {THREE.Matrix4} at Where it stands.
 * @param {number} [tone] How pale it is against the one that was made.
 */
function layStillBeast(builder, beast, at, tone = 1) {
  const { index } = beast,
    { position, normal, color } = beast.attributes,
    before = builder.M;
  builder.M = before ? new THREE.Matrix4().multiplyMatrices(before, at) : at.clone();
  for (let k = 0, n = index ? index.count : position.count; k < n; k++) {
    const i = index ? index.getX(k) : k,
      c = [color.getX(i), color.getY(i), color.getZ(i)].map(part => Math.min(1, part * tone));
    builder.raw(position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i), ...c);
  }
  builder.M = before;
}

/**
 * A beast that was cast near (`position`, `normal`, `color` and perhaps `index`, as the animal casts give them), made light enough to stand far off by
 * the hundred: its corners gathered on a grid.
 * @param {{ position: Float32Array, normal: ArrayLike<number>, color: ArrayLike<number>, index?: ArrayLike<number> | null }} cast
 * @param {number} [cell=0.1] Metres of the grid: at 0.1 a reindeer keeps under five hundred triangles.
 * @returns {THREE.BufferGeometry}
 */
function thinnedBeast(cast, cell = 0.1) {
  const beast = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color'])
    beast.setAttribute(name, new THREE.BufferAttribute(cast[name], 3, !(cast[name] instanceof Float32Array)));
  if (cast.index) beast.setIndex([...cast.index]);
  return gathered(beast.index ? beast.toNonIndexed() : beast, cell);
}

/**
 * Lays a herd that stands grazing far off into a builder: beasts of a few poses about a middle, thicker towards it, wider than it is deep, each of a
 * size and a shade of its own.
 * @param {import('../../geometry/builder/builder.js').GB} builder
 * @param {THREE.BufferGeometry[]} beasts Its poses; the first is what most of them do.
 * @param {object} herd
 * @param {number} herd.x Its middle, metres; `z` likewise.
 * @param {number} herd.z
 * @param {number} herd.count How many.
 * @param {number} herd.spread How far the outermost stand from the middle.
 * @param {(x: number, z: number) => number} herd.ground The ground's height.
 * @param {() => number} herd.random Numbers from 0 to 1.
 * @param {number} [herd.others=0.2] The share of them that take one of the other poses.
 * @param {[number, number]} [herd.tones=[0.55, 1.05]] How dark and how pale they are against the beast that was made: against a pale sky they are dark.
 * @returns {{ x: number, z: number }[]} Where each stands.
 */
function layStillHerd(builder, beasts, { x, z, count, spread, ground, random, others = 0.2, tones = [0.55, 1.05] }) {
  return Array.from({ length: count }, () => {
    const bearing = random() * TAU,
      off = Math.sqrt(random()) * spread,
      at = { x: x + Math.cos(bearing) * off, z: z + Math.sin(bearing) * off * 0.6 },
      size = 0.85 + random() * 0.35,
      beast = beasts.length > 1 && random() < others ? beasts[1 + Math.floor(random() * (beasts.length - 1))] : beasts[0];
    layStillBeast(
      builder,
      beast,
      TRS(at.x, ground(at.x, at.z) - 0.05, at.z, size, size, size, random() * TAU),
      tones[0] + (tones[1] - tones[0]) * random(),
    );
    return at;
  });
}

export { beastHeadWork, layStillBeast, layStillHerd, stillBeastWork, thinnedBeast };
