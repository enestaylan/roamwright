/**
 * A reptile on two legs told whole, as a creature that is told in words what it does (`createCreature` of creature-figure.js).
 * @level whole
 * @module
 */
import { saurianPose } from '../../motion/animals/saurian-pose.js';
import { creatureMaterial } from './creature-material.js';
import { createSaurianFigure } from './saurian-figure.js';

/**
 * One of them.
 *
 * @param {object} beast What `partsOf` of geometry/animals/family-saurian.js gives: its `build`, how it `moves` and how `high` it is.
 * @param {object} options
 * @param {import('three').Material} [options.material] Its hide; `creatureMaterial` if not given.
 * @param {[object, object]} options.skins Its far and its near skin.
 * @param {number} options.seed 0 to 1, sets its breathing out of step with the others'.
 * @param {number} options.size Its size against its kind's.
 * @returns {object} What `createSaurianFigure` gives, and `move`, as `createCreature` has it.
 */
export function createOne({ build, moves, high }, { material, skins, seed, size }) {
  const figure = createSaurianFigure({
      build,
      manner: moves,
      prepared: skins,
      material: material ?? creatureMaterial(true),
      scale: size,
      height: high,
    }),
    at = { x: 0, y: 0, z: 0, yaw: 0, seed },
    frame = { dt: 0, t: 40 * seed, scale: size, ground: null },
    now = {};
  return {
    ...figure,
    move(dt, act, ground) {
      const { position, rotation } = figure.group;
      at.x = position.x;
      at.y = position.y;
      at.z = position.z;
      at.yaw = rotation.y;
      frame.dt = dt;
      frame.t += dt;
      frame.ground = ground;
      Object.assign(now, NOTHING, act);
      if (act.fly !== undefined) now.air = act.fly; // it flies by the word the other winged ones have for it
      saurianPose(figure.rig, at, now, frame);
    },
  };
}

// What it does unless it is told: the same object is filled anew each frame.
const NOTHING = Object.freeze({
  guard: false,
  strike: false,
  reach: false,
  carry: false,
  held: false,
  roar: false,
  maimed: false,
  dead: false,
  floored: false,
  air: 0,
  climb: 0,
  watch: null,
});
