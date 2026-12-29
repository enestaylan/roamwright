/**
 * Beasts of a host baked standing and at the moments of one stride (`bakeStrideFrames` of rendering/bodies/posed-skin.js), drawn from a table of
 * those poses by rendering/animals/pose-beasts.js: any skinned creature, by the hundred, in a few draws.
 *
 * ```js
 * const makeBeasts = createFrameBeasts({
 *   ...{ camera, material: () => material },
 *   levels: [{ stand: geometry, walk: [], stride: 2, from: 0 }], // nearest first
 * });
 * const herd = makeBeasts(scene, 60); // room for sixty
 * ```
 *
 * @level place
 * @need an army's camels or oxen by the hundred, from one body posed a few times
 * @module
 */

import { packPoseTable, packPoseWork } from '../../motion/bodies/pose-table.js';
import { inBreaths } from '../../runtime/frames/in-steps.js';
import { createPoseBeasts } from './pose-beasts.js';
import { bindPoseTable } from '../bodies/pose-table.js';

const STILL = 0.15, // m/s threshold below which a beast stands
  BOUND = [3, 3.5]; // metres a beast reaches round and above its place

const arraysOf = ({ attributes: { position, normal } }) => ({ position: position.array, normal: normal.array });

const posesOf = ({ stand, walk }) => [stand, ...walk].map(arraysOf);

function bindFrames(level) {
  const { stand, walk, stride } = level;
  return {
    stand,
    table: bindPoseTable(level.table ?? packPoseTable(posesOf(level))),
    paces: walk.length ? [{ first: 1, count: walk.length, stride }] : [{ first: 0, count: 1, stride }],
    fallen: -1,
    materials: null,
  };
}

/**
 * Packs the frames of a level a pose at a time, for a dense body whose beasts are raised while the page draws: `createFrameBeasts` packs what comes
 * to it unpacked in one go.
 * @template {{ stand: import('three').BufferGeometry, walk: import('three').BufferGeometry[] }} T
 * @param {T} level - What `bakeStrideFrames` gave, or a whole level.
 * @param {() => Promise<void>} breathe - Awaited between two poses.
 * @returns {Promise<T & { table: import('../../motion/bodies/pose-table.js').PoseTable }>} The same with its `table`.
 * @example
 * ```js
 * import { BoxGeometry } from 'three';
 * import { packFrames } from 'roamwright/rendering/animals/frame-beasts.js';
 * import { nextFrame } from 'roamwright/runtime/frames/frame-yield.js';
 *
 * const beast = new BoxGeometry(1, 1, 2);
 * const { table } = await packFrames({ stand: beast, walk: [beast.clone()] }, nextFrame);
 * ```
 */
export const packFrames = async (level, breathe) => ({ ...level, table: await inBreaths(packPoseWork(posesOf(level)), breathe) });

/**
 * One level of detail of a frame-baked beast.
 * @typedef {object} FrameBeastLevel
 * @property {import('three').BufferGeometry} stand - The beast standing.
 * @property {import('three').BufferGeometry[]} walk - The moments of its stride, evenly round it; empty for one that does not walk.
 * @property {number} stride - Metres one stride covers at size 1.
 * @property {import('../../motion/bodies/pose-table.js').PoseTable} [table] - Its poses packed beforehand (`packFrames`).
 * @property {number} [from=0] - Metres past which this level is drawn.
 * @property {number | (() => number)} [most] - How many it draws at most.
 * @property {import('three').Material | (() => import('three').Material)} [material] - Its own material; the host's without one.
 */

/**
 * A maker of frame-baked beast hosts, in the shape the troop director's `beastKinds` takes: `makeBeasts(group, n)` returns
 * `{ ready, begin, beast, end }`, and `beast(x, y, z, yaw, speed, travel, tint, size, castsShadow, id)` draws one beast of the
 * frame begun with `begin(seconds)`. When `levels[0].most` is finite, the nearest `most` beasts within `levels[1].from` win level 0 with a
 * hysteresis band keyed by `id`, and overflow falls back to the next level. The levels' tables are shared by every host made.
 * @param {object} options
 * @param {FrameBeastLevel[]} options.levels - The levels, nearest first.
 * @param {() => import('three').Material} options.material - The material for a host's meshes (instance colours tint it).
 * @param {{ position: { x: number, z: number } }} options.camera - The camera whose distance picks the level.
 * @param {(mesh: import('three').Object3D) => Promise<void>} [options.warmShaders] - Readies a mesh's programs before it is shown.
 * @param {string} [options.name='frame-beasts'] - The meshes' name.
 * @returns {(group: import('three').Object3D, n: number) => { ready: () => boolean, begin: Function, beast: Function, end: Function }}
 */
export function createFrameBeasts({ levels, material, camera, warmShaders = () => Promise.resolve(), name = 'frame-beasts' }) {
  const bound = levels.map(level => {
    const cast = bindFrames(level),
      own = level.material ?? material;
    return { cast: () => cast, from: level.from ?? 0, most: level.most, material: typeof own === 'function' ? own : () => own };
  });
  return function makeBeasts(group, n) {
    const { ready, begin, place, end } = createPoseBeasts({
      ...{ group, room: Math.max(1, n), name, levels: bound, camera, warmShaders },
      ...{ upTo: [Infinity], still: STILL, bound: BOUND },
    });
    return {
      ...{ ready, begin, end },
      beast: (x, y, z, yaw, speed, travel, tint, size = 1, casts = true, id = -1) =>
        place(x, y, z, yaw, speed, travel, tint, size, 0, casts, id),
    };
  };
}
