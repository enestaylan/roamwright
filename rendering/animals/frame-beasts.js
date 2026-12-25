/**
 * Beasts of a host baked standing and at the moments of one stride (`bakeStrideFrames` of rendering/bodies/posed-skin.js), drawn from a table of
 * those poses by rendering/animals/pose-beasts.js: any skinned creature, by the hundred, in a few draws.
 * @module
 */

import { packPoseTable } from '../../motion/pose-table.js';
import { createPoseBeasts } from './pose-beasts.js';
import { bindPoseTable } from '../bodies/pose-table.js';

const STILL = 0.15, // m/s threshold below which a beast stands
  BOUND = [3, 3.5]; // metres a beast reaches round and above its place

const arraysOf = ({ attributes: { position, normal } }) => ({ position: position.array, normal: normal.array });

function bindFrames({ stand, walk, stride }) {
  const poses = [stand, ...walk].map(arraysOf);
  return {
    stand,
    table: bindPoseTable(packPoseTable(poses)),
    paces: walk.length ? [{ first: 1, count: walk.length, stride }] : [{ first: 0, count: 1, stride }],
    fallen: -1,
    materials: null,
  };
}

/**
 * One level of detail of a frame-baked beast.
 * @typedef {object} FrameBeastLevel
 * @property {import('three').BufferGeometry} stand - The beast standing.
 * @property {import('three').BufferGeometry[]} walk - The moments of its stride, evenly round it; empty for one that does not walk.
 * @property {number} stride - Metres one stride covers at size 1.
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
