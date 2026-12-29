/**
 * What has come off the great stones of a place and lies about their feet: chips of the same rock, the most of them on the downhill
 * side, so that no boulder stands on bare ground as if it had been set down there this morning.
 *
 * ```js
 * gatherAtStones([[0, 0, 0, 2.4]], {
 *   random: mulberry32(3),
 *   ground: groundAt,
 *   chip: (x, z, size) => into.box(x, groundAt(x, z), z, size, size, size, [0.4, 0.38, 0.35]),
 *   tuft: (x, z) => console.log('grass at', x, z),
 * });
 * ```
 *
 * @level part
 * @need chips and tufts of grass at the foot of a boulder, so that it has always lain there
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { MASS_KIND, stoneFamily } from './stone-family.js';
import { gravelStone } from './stones.js';

/** How the chips lie about a stone's foot ({@link strewStoneFeet}). */
export const STONE_FEET = Object.freeze({
  /** Metres across: the least stone that has chips about it. */
  least: 0.9,
  /** How many lie about one, at least and at most: a stone four times the least has the most. */
  chips: Object.freeze([2, 7]),
  /** Across a chip, metres: most are near the least, and about a large stone they come larger. */
  size: Object.freeze([0.07, 0.3]),
  /** How far out from the stone's middle they lie, shares of its half width. */
  reach: Object.freeze([0.95, 1.9]),
  /** How deep a chip lies in the soil, a share of its size. */
  sunk: 0.16,
  /** The steepest ground they lie on, as rise for a metre. */
  steepest: 0.85,
  /** The most of them under one group: they are small, and seen near by alone. */
  most: 1600,
  /** Which chips. */
  seed: 71,
});

/** What gathers about a great stone that a plan lays rather than a mesh holds ({@link gatherAtStones}). */
export const STONE_GATHERING = Object.freeze({
  /** Metres across: a stone this large or larger has a foot of its own. */
  great: 1.15,
  /** How many chips lie about one, mostly few, and their size, metres, most of them near the least. */
  chips: Object.freeze([2, 6]),
  chip: Object.freeze([0.13, 0.34]),
  /** How far out from its middle they lie, shares of its size. */
  reach: Object.freeze([0.62, 1.5]),
  /** How deep a chip may lie in the soil, a share of its size. */
  sunk: 0.24,
  /** How many tufts stand against it, at most, for each metre it is across, up to two; and how far out, shares of its size. */
  tufts: 1,
  shelter: Object.freeze([0.56, 0.8]),
});

const PLAIN = ['position', 'normal', 'color']; // what a chip's shape has: a stone drawn with more of its own keeps a bare foot
const _matrix = new THREE.Matrix4();
const _place = new THREE.Vector3();
const _size = new THREE.Vector3();
const _turn = new THREE.Quaternion();
const _tilt = new THREE.Euler();
const _colour = new THREE.Color();

/**
 * Strews chips about the feet of the instanced stones under a group, one mesh more for each material they are drawn with. To be asked
 * for once the stones lie in their ground (`settleStonesUnder`); the same group gets the same chips.
 *
 * @param {THREE.Object3D} group - The stones' group, in the ground's own frame or placed in it by its matrices.
 * @param {(x: number, z: number) => number} groundAt - The ground's height at a point.
 * @param {Partial<typeof STONE_FEET>} [shape] - Changes to {@link STONE_FEET}.
 * @returns {THREE.InstancedMesh[]} The meshes added, each beside the first of the stones it belongs to.
 */
export function strewStoneFeet(group, groundAt, shape) {
  const how = { ...STONE_FEET, ...shape },
    random = mulberry32(how.seed),
    byMaterial = new Map(); // material -> { mesh, chips: [{ matrix, colour }] }
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isInstancedMesh || !mesh.count || Array.isArray(mesh.material)) return;
    const { kind } = stoneFamily(mesh.geometry);
    if (!kind || kind === MASS_KIND || Object.keys(mesh.geometry.attributes).some(name => !PLAIN.includes(name))) return;
    for (const stone of greatStones(mesh, how.least)) {
      let laid = byMaterial.get(mesh.material);
      if (!laid) byMaterial.set(mesh.material, (laid = { mesh, chips: [] }));
      chipsAbout(stone, groundAt, random, how, laid.chips);
    }
  });
  const share = Math.min(1, how.most / [...byMaterial.values()].reduce((sum, { chips }) => sum + chips.length, 1)),
    added = [];
  for (const [material, { mesh, chips }] of byMaterial) {
    const kept = share < 1 ? chips.filter(() => random() < share) : chips;
    if (kept.length) added.push(chipMesh(kept, mesh, material));
  }
  return added;
}

// The copies of a mesh that are at least so wide, as they stand in the ground's frame.
function* greatStones(mesh, least) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox,
    long = max.x - min.x,
    deep = max.z - min.z;
  for (let i = 0; i < mesh.count; i++) {
    const e = _matrix.fromArray(mesh.instanceMatrix.array, i * 16).premultiply(mesh.matrixWorld).elements,
      wide = Math.hypot(e[0], e[2]) * long,
      across = Math.hypot(e[8], e[10]) * deep;
    if (Math.max(wide, across) < least) continue;
    const colour = mesh.instanceColor ? _colour.fromArray(mesh.instanceColor.array, i * 3).toArray() : [1, 1, 1];
    yield { x: e[12], z: e[14], y: e[13], wide, across, yaw: Math.atan2(e[2], e[0]), colour };
  }
}

function chipsAbout({ x, y, z, wide, across, yaw, colour }, groundAt, random, how, chips) {
  const size = Math.max(wide, across),
    under = groundAt(x, z),
    fallX = groundAt(x - 1, z) - groundAt(x + 1, z),
    fallZ = groundAt(x, z - 1) - groundAt(x, z + 1),
    slope = Math.min(1, Math.hypot(fallX, fallZ) / 1.2),
    down = Math.atan2(fallZ, fallX),
    count = Math.round(lerp(...how.chips, Math.min(1, (size / how.least - 1) / 3) * (0.4 + 0.6 * random())));
  if (!Number.isFinite(under) || Math.abs(y - under) > size) return; // it stands on something else than the ground
  for (let n = 0; n < count; n++) {
    const a = down + (random() - 0.5) * TAU * lerp(1, 0.5, slope),
      out = lerp(...how.reach, random() ** 1.8) / 2,
      // round the stone's own outline: longer one way than the other, and turned
      along = Math.cos(a - yaw) * wide * out,
      side = Math.sin(a - yaw) * across * out,
      cx = x + Math.cos(yaw) * along - Math.sin(yaw) * side,
      cz = z + Math.sin(yaw) * along + Math.cos(yaw) * side,
      s = lerp(...how.size, random() ** 2.4) * Math.min(2.2, Math.sqrt(size / how.least)),
      cy = groundAt(cx, cz),
      steep = Math.max(Math.abs(groundAt(cx + 0.5, cz) - cy), Math.abs(groundAt(cx, cz + 0.5) - cy)) / 0.5,
      lots = [random(), random(), random(), random()];
    if (!(steep <= how.steepest)) continue;
    _turn.setFromEuler(_tilt.set((lots[0] - 0.5) * 0.7, lots[1] * TAU, (lots[2] - 0.5) * 0.7));
    const matrix = new THREE.Matrix4().compose(_place.set(cx, cy + s * (0.3 - how.sunk - 0.2 * steep), cz), _turn, _size.setScalar(s));
    chips.push({ matrix, colour: colour.map(c => c * lerp(0.86, 1.08, lots[3])) });
  }
}

function chipMesh(chips, stone, material) {
  const mesh = new THREE.InstancedMesh(gravelStone('broken', { seed: 29, family: 1 }), material, chips.length),
    beside = stone.parent,
    home = new THREE.Matrix4().copy(beside.matrixWorld).invert();
  chips.forEach(({ matrix, colour }, i) => {
    mesh.setMatrixAt(i, matrix.premultiply(home));
    mesh.setColorAt(i, _colour.fromArray(colour));
  });
  mesh.receiveShadow = true;
  mesh.layers.mask = stone.layers.mask;
  mesh.computeBoundingSphere();
  beside.add(mesh);
  return mesh;
}

/**
 * Lays what gathers at the feet of the great stones of a plan: the chips that came off each, most of them on its downhill side, and
 * the tufts of grass that find shade and water against it. For land whose cover is planned as places and drawn elsewhere;
 * {@link strewStoneFeet} does it for stones that already stand in a scene.
 *
 * @param {number[][]} stones - The stones as they stand, `[x, y, z, size, ...]`, great and small.
 * @param {object} options
 * @param {() => number} options.random - A stream of its own.
 * @param {(x: number, z: number) => number} options.ground - The height stood at.
 * @param {(x: number, z: number, size: number, sink: number, yaw: number) => void} options.chip - Takes each chip, `sink` a share of its size.
 * @param {(x: number, z: number, size: number, yaw: number) => void} options.tuft - Takes each tuft, its size about 1.
 * @param {Partial<typeof STONE_GATHERING>} [options.shape] - Changes to {@link STONE_GATHERING}.
 */
export function gatherAtStones(stones, { random, ground, chip, tuft, shape }) {
  const how = { ...STONE_GATHERING, ...shape };
  for (const [x, , z, size] of stones) {
    if (size < how.great) continue;
    // the way down from it, where its chips went
    const fallX = ground(x - 2, z) - ground(x + 2, z),
      fallZ = ground(x, z - 2) - ground(x, z + 2),
      down = Math.atan2(fallZ, fallX),
      slope = Math.min(1, Math.hypot(fallX, fallZ) / 1.6);
    for (let n = Math.round(lerp(...how.chips, random() ** 1.5)); n > 0; n--) {
      const a = down + (random() - 0.5) * TAU * lerp(1, 0.45, slope),
        out = size * lerp(...how.reach, random() ** 1.8),
        across = lerp(...how.chip, random() ** 2) * Math.min(1.5, size);
      chip(x + Math.cos(a) * out, z + Math.sin(a) * out, across, how.sunk * random(), random() * TAU);
    }
    for (let n = Math.round(random() * how.tufts * Math.min(2, size)); n > 0; n--) {
      const a = random() * TAU,
        out = size * lerp(...how.shelter, random());
      tuft(x + Math.cos(a) * out, z + Math.sin(a) * out, 0.55 + 0.5 * random(), random() * TAU);
    }
  }
}
