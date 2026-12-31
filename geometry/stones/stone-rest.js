/**
 * Lets stones down into the ground they stand on: a stone laid level on a slope, or set down on its underside like a cup, is turned
 * with the ground and sunk in it, so that none shows its underside or stands on an edge. Where it lies across the ground stays as it was.
 *
 * ```js
 * const moved = settleStonesUnder(worldGroup, groundAt); // after they are placed, before the first picture
 * ```
 *
 * @level part
 * @need boulders that lie in the slope they stand on, none tilted off the ground
 * @module
 */

import * as THREE from 'three';
import { atOnce, inBreaths } from '../../runtime/frames/in-steps.js';
import { MASS_KIND, stoneFamily, stonesNoted } from './stone-family.js';

/** How a stone comes to rest, for {@link settleStones} and {@link settleStonesUnder}. */
export const STONE_REST = Object.freeze({
  /** The least share of its height that lies in the ground. */
  sunk: 0.16,
  /** How much deeper than that, as shares of its height, a stone is let down whose underside is clear of uneven ground at some side. */
  deeper: 0.3,
  /** And the most of it that such a stone has in the ground then. */
  sunkMost: 0.6,
  /** The steepest a stone is turned with its ground, as rise for a metre: on more it would have rolled on. */
  steepest: 0.9,
  /** A ground flatter than this, as rise for a metre, turns no stone. */
  level: 0.05,
  /** The most of a ledge's height that lies in the ground at its middle: sunk deeper, only a thin end of it is seen. */
  ledge: 0.72,
  /** The least of a ledge's height that a lift leaves under the lowest ground round it: its foot narrows, and would show as a point. */
  root: 0.34,
  /** The least of its height that lies under the lowest ground round it, or it is let down: on a slope its foot would stand clear. */
  foot: 0.1,
  /** The least of a ledge's height that is still seen over the ground at its middle when it has been let down. */
  seen: 0.42,
  /** How much taller a ledge may be drawn, downward from its top, where letting it down is not enough: a cliff's foot on a steep slope. */
  taller: 1.7,
  /** How many times smaller a ledge is drawn, step by step, where even that leaves its foot in the air or a corner of it to be seen. */
  smaller: [0.62, 0.38],
  /** A stone whose underside is higher over the ground than this share of its height stands on something built, and is left. */
  over: 0.55,
  /** And so does, or hangs there, one whose underside is more than this many metres over the ground, however tall it is. */
  clear: 2.5,
});

const _matrix = new THREE.Matrix4();
const _turn = new THREE.Matrix4();
const _quaternion = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _normal = new THREE.Vector3();
const _corner = new THREE.Vector3();
const REACH = 0.45; // where round a stone its ground is asked for, a share of its size
const ROUNDED = 0.6; // a stone's underside rises toward its sides: so much of the least it is sunk is in the ground there
const CORNERS = [-1, 1].flatMap(x => [-1, 1].map(z => [x * Math.SQRT1_2, z * Math.SQRT1_2]));
const LEANS_ON = 0.34; // of two stones' sizes together: nearer than this one lies on the other
// Where round a ledge its ground is asked for, in shares of its size: near its edge, and between its sides too, where a corner of
// a high block would come out over a slope that falls slantwise to it.
const LEDGE_SIDES = Array.from({ length: 8 }, (_, i) => [0.42 * Math.cos((i * Math.PI) / 4), 0.42 * Math.sin((i * Math.PI) / 4)]);
const CELL = 2; // metres, the squares stones are looked up in to find what they lie on

// What holds a stone up: whether one of at least half its size lies under it, close enough to carry it.
function createHeap(boxes) {
  const cells = new Map(),
    cellOf = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
  boxes.forEach((box, i) => {
    const key = cellOf(box.x, box.z);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  });
  return i => {
    const box = boxes[i];
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const j of cells.get(cellOf(box.x + dx * CELL, box.z + dz * CELL)) ?? []) {
          const other = boxes[j];
          // it lies lower, and its top reaches this one's underside
          if (j === i || other.low > box.low - box.height * 0.2 || other.low + other.height < box.low || other.size < box.size * 0.5)
            continue;
          if (Math.hypot(other.x - box.x, other.z - box.z) < (other.size + box.size) * LEANS_ON) return true;
        }
    return false;
  };
}

/**
 * How a stone has to move to lie in its ground.
 *
 * @param {{ x: number, y: number, z: number, size: number, low: number, height: number }} box - Its middle, its size across, its
 *   underside's height and its own height, metres.
 * @param {(x: number, z: number) => number} groundAt - The ground's height at a point.
 * @param {typeof STONE_REST} rest
 * @param {THREE.Matrix4} out - Written: the move, about the world's origin.
 * @returns {boolean} False for a stone that lies well as it is, or stands on something built: `out` is not written then.
 */
function restOf(box, groundAt, rest, out) {
  const { x, y, z, size, low, height } = box,
    under = groundAt(x, z);
  if (!Number.isFinite(under) || low - under > Math.min(height * rest.over, rest.clear) || height <= 0) return false;
  const share = (under - low) / height;
  if (share >= 1) return false; // under the ground: nobody sees it
  const reach = size * REACH,
    east = groundAt(x + reach, z),
    west = groundAt(x - reach, z),
    south = groundAt(x, z + reach),
    north = groundAt(x, z - reach),
    slopeX = (east - west) / (2 * reach),
    slopeZ = (south - north) / (2 * reach),
    steep = Math.hypot(slopeX, slopeZ);
  if (!Number.isFinite(steep)) return false;
  const turns = steep > rest.level,
    least = Math.min(1, rest.steepest / (steep || 1)),
    lies = turns ? Math.max(share, rest.sunk) : share,
    // how far its underside stands clear of the ground at the side where it is clearest: over a hollow, or on a brow
    foot = lies * height - rest.sunk * height * ROUNDED,
    clear = side => under + (turns ? (slopeX * side[0] + slopeZ * side[1]) * least : 0) - foot - side[2];
  let hangs = 0;
  for (const side of [
    [reach, 0, east],
    [-reach, 0, west],
    [0, reach, south],
    [0, -reach, north],
  ])
    hangs = Math.max(hangs, clear(side));
  if (hangs > 0 || turns)
    for (const [dx, dz] of CORNERS) hangs = Math.max(hangs, clear([dx * reach, dz * reach, groundAt(x + dx * reach, z + dz * reach)]));
  const deeper = Number.isFinite(hangs) ? Math.min(hangs / height, rest.deeper) : 0;
  if (!turns && share >= rest.sunk && deeper < rest.sunk * 0.1) return false;
  const sunk = Math.min(Math.max(share, rest.sunk) + deeper, Math.max(share, rest.sunkMost));
  _normal.set(-slopeX * least, 1, -slopeZ * least).normalize();
  // its middle stands off the ground along the ground's own normal by what of it is over the ground
  const off = (y - low - sunk * height) / _normal.y;
  out.makeTranslation(x, under + off, z);
  if (turns) out.multiply(_turn.makeRotationFromQuaternion(_quaternion.setFromUnitVectors(_up, _normal)));
  out.multiply(_turn.makeTranslation(-x, -y, -z));
  return true;
}

/**
 * How a ledge has to move to stand in its slope: up where it was set too deep for its beds to be seen, and never so far that its foot
 * comes out; down, and drawn out downward, where its foot stands clear of the ground on the downhill side.
 *
 * @param {{ x: number, z: number, size: number, low: number, height: number }} box - As {@link restOf}'s.
 * @param {(x: number, z: number) => number} groundAt - The ground's height at a point.
 * @param {typeof STONE_REST} rest
 * @returns {{ lift: number, taller: number, stands: boolean }} Metres up, less than nought for down, and how many times taller it is
 *   drawn from its top, 0 and 1 for a ledge that stands well enough or is wholly under the ground; and whether it stands well then.
 */
function ledgeMove({ x, z, size, low, height }, groundAt, rest) {
  const under = groundAt(x, z),
    around = LEDGE_SIDES.map(([across, along]) => groundAt(x + across * size, z + along * size)),
    lowest = Math.min(...around),
    lift = under - low - rest.ledge * height,
    room = lowest - low - rest.root * height,
    stays = { lift: 0, taller: 1, stands: true };
  if (!Number.isFinite(lift + room) || low + height < lowest) return stays;
  if (low - under > height * rest.over) return stays; // on something built
  const short = low + rest.foot * height - lowest;
  if (short <= 0) {
    const up = Math.max(0, Math.min(lift, room));
    return { lift: up, taller: 1, stands: low + up + height >= under }; // or no more of it than a corner is seen
  }
  const down = Math.min(short, Math.max(0, low + height - under - rest.seen * height));
  const taller = 1 + (short - down) / height;
  return { lift: -down, taller: Math.min(taller, rest.taller), stands: taller <= rest.taller };
}

// The move of a ledge about the world's origin, written to `out`: ledgeMove's, of a smaller one where the ground falls away too steeply
// for its own size, and down out of sight where no size of it can stand: on the face of a cliff. Returns false for one that stays as it is.
function ledgeRest(box, groundAt, rest, out) {
  const under = groundAt(box.x, box.z);
  let small = 1,
    move = ledgeMove(box, groundAt, rest),
    { low, height } = box;
  for (const smaller of rest.smaller) {
    if (move.stands) break;
    small = smaller; // about the point of the ground it stands on
    low = under + (box.low - under) * small;
    height = box.height * small;
    move = ledgeMove({ ...box, size: box.size * small, low, height }, groundAt, rest);
  }
  if (!move.stands) {
    const lowest = Math.min(
      ...LEDGE_SIDES.map(([across, along]) => groundAt(box.x + across * box.size * small, box.z + along * box.size * small)),
    );
    move = { lift: Math.min(under, lowest) - low - height * 1.1, taller: 1 };
  }
  const { lift, taller } = move;
  if (!lift && taller === 1 && small === 1) return false;
  const still = 1 - small;
  out.makeTranslation(box.x * still, lift + (low + height) * (1 - taller) + under * still * taller, box.z * still);
  out.scale(_corner.set(small, small * taller, small));
  return true;
}

const AT_A_STEP = 16; // stones between two steps of the work

// Lets down the stones among `positions`, two numbers of `ranges` to each, and turns their light with them (`turnNormal(at, move)`).
function* settleRangesWork({ positions, ranges, world, turnNormal }, groundAt, rest) {
  const boxes = [],
    home = world && new THREE.Matrix4().copy(world).invert();
  for (let s = 0; s < ranges.length; s += 2) {
    if (s % (2 * AT_A_STEP) === 0) yield;
    boxes.push(boxOf(positions, ranges[s], ranges[s + 1], world));
  }
  const lies = createHeap(boxes);
  let moved = 0;
  for (const [s, box] of boxes.entries()) {
    if (s % AT_A_STEP === 0) yield;
    if (lies(s) || !restOf(box, groundAt, rest, _matrix)) continue;
    moved++;
    if (world) _matrix.premultiply(home).multiply(world);
    for (let i = ranges[s * 2]; i < ranges[s * 2 + 1]; i += 3) {
      _corner.fromArray(positions, i).applyMatrix4(_matrix).toArray(positions, i);
      turnNormal(i, _matrix);
    }
  }
  return moved;
}
const settleRanges = (...given) => atOnce(settleRangesWork(...given));

/**
 * Lets down the stones a builder was given (`GB.add` with a shape of a stone family), before it is meshed or handed to another
 * thread. Stones that lie on other stones stay, and so do those that stand on something built.
 *
 * @param {import('../builder/builder.js').GB} builder - Its numbers in the ground's own frame, metres.
 * @param {(x: number, z: number) => number} groundAt - The ground's height at a point.
 * @param {Partial<typeof STONE_REST>} [rest] - Overrides to {@link STONE_REST}.
 * @param {() => Promise<unknown>} [breathe] - Asked between two steps whether the page should have a frame, for a set that rises while a visitor looks.
 * @returns {number | Promise<number>} How many were moved, promised when given a breather.
 */
export function settleStones(builder, groundAt, rest, breathe) {
  const { stones, positions, normals, settled } = builder;
  if (!stones?.length || settled) return breathe ? Promise.resolve(0) : 0;
  builder.settled = true; // each is let down once
  const turnNormal = (i, move) => builder.turnNormal(i, _corner.fromArray(normals, i).transformDirection(move));
  const work = settleRangesWork({ positions, ranges: stones, turnNormal }, groundAt, { ...STONE_REST, ...rest });
  return breathe ? inBreaths(work, breathe) : atOnce(work);
}

function boxOf(positions, from, to, world) {
  let x0 = Infinity,
    x1 = -Infinity,
    low = Infinity,
    high = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (let i = from; i < to; i += 3) {
    _corner.fromArray(positions, i);
    if (world) _corner.applyMatrix4(world);
    x0 = Math.min(x0, _corner.x);
    x1 = Math.max(x1, _corner.x);
    low = Math.min(low, _corner.y);
    high = Math.max(high, _corner.y);
    z0 = Math.min(z0, _corner.z);
    z1 = Math.max(z1, _corner.z);
  }
  return { x: (x0 + x1) / 2, y: (low + high) / 2, z: (z0 + z1) / 2, low, height: high - low, size: Math.max(x1 - x0, z1 - z0) };
}

const letDown = new WeakSet(); // copies and merged shapes seen to already: a set's own finish and its space's may both ask
const LAID_LEVEL = 'outcrop'; // beds keep the dip they were laid with, and are only moved up or down
const NORMAL_BYTES = 127; // a unit normal's length in signed bytes

/**
 * Lets down every stone under a group that has its place: those merged into a mesh by a builder (`GB.mesh`) and the instanced ones.
 * To be asked for before the first frame, while the arrays are still held.
 *
 * @param {THREE.Object3D} group - Its meshes in the ground's own frame, or placed in it by their own matrices.
 * @param {(x: number, z: number) => number} groundAt - The ground's height at a point.
 * @param {Partial<typeof STONE_REST>} [rest] - Overrides to {@link STONE_REST}.
 * @returns {number} How many were moved.
 */
export function settleStonesUnder(group, groundAt, rest) {
  const how = { ...STONE_REST, ...rest };
  let moved = 0;
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (mesh.isInstancedMesh) {
      const { kind } = stoneFamily(mesh.geometry);
      if (!kind || kind === MASS_KIND || !mesh.count || letDown.has(mesh)) return;
      letDown.add(mesh);
      moved += settleCopies(mesh, groundAt, how, kind === LAID_LEVEL);
      return;
    }
    const { position, normal } = mesh.geometry.attributes,
      ranges = stonesNoted(position?.array);
    // a shape drawn before, in another group, lies as it was laid there: its arrays are with the graphics card (geometry-view.js), and
    // a page that keeps the corners in memory for its rays has let go of the normals all the same
    if (!ranges || !normal.array || letDown.has(position.array)) return;
    letDown.add(position.array);
    const facing = normal.array,
      wide = normal.itemSize,
      full = facing instanceof Float32Array ? 1 : NORMAL_BYTES,
      turnNormal = (i, move) => {
        const at = (i / 3) * wide;
        _corner.fromArray(facing, at).transformDirection(move);
        for (let k = 0; k < 3; k++) facing[at + k] = full === 1 ? _corner.getComponent(k) : Math.round(_corner.getComponent(k) * full);
      };
    moved += settleRanges({ positions: position.array, ranges, world: mesh.matrixWorld, turnNormal }, groundAt, how);
  });
  return moved;
}

function settleCopies(mesh, groundAt, rest, ledges) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox,
    matrices = mesh.instanceMatrix.array,
    world = mesh.matrixWorld,
    home = new THREE.Matrix4().copy(world).invert(),
    placed = new THREE.Matrix4(),
    boxes = [];
  for (let i = 0; i < mesh.count; i++) {
    const e = placed.fromArray(matrices, i * 16).premultiply(world).elements,
      across = [0, 1, 2].map(k => {
        // the box of a turned box: half its sizes along each axis, and its middle
        const middle = e[k] * (min.x + max.x) * 0.5 + e[k + 4] * (min.y + max.y) * 0.5 + e[k + 8] * (min.z + max.z) * 0.5 + e[k + 12],
          half =
            Math.abs(e[k]) * (max.x - min.x) * 0.5 +
            Math.abs(e[k + 4]) * (max.y - min.y) * 0.5 +
            Math.abs(e[k + 8]) * (max.z - min.z) * 0.5;
        return [middle, half];
      });
    boxes.push({
      x: across[0][0],
      y: across[1][0],
      z: across[2][0],
      low: across[1][0] - across[1][1],
      height: across[1][1] * 2,
      size: Math.max(across[0][1], across[2][1]) * 2,
    });
  }
  const lies = createHeap(boxes);
  let moved = 0;
  boxes.forEach((box, i) => {
    if (ledges) {
      if (!ledgeRest(box, groundAt, rest, _matrix)) return;
    } else if (lies(i) || !restOf(box, groundAt, rest, _matrix)) return;
    moved++;
    placed
      .fromArray(matrices, i * 16)
      .premultiply(world)
      .premultiply(_matrix)
      .premultiply(home)
      .toArray(matrices, i * 16);
  });
  if (!moved) return 0;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  if (mesh.boundingBox) mesh.computeBoundingBox();
  return moved;
}
