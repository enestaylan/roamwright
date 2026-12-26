/**
 * A beast of parts, or one told whole as numbers, as a creature that is told in words what it does (`createCreature` of creature-figure.js), whatever its count of legs, arms
 * and wings.
 * @level whole
 * @module
 */
import { limbedPose } from '../../motion/animals/limbed-pose.js';
import { creatureMaterial } from './creature-material.js';
import { createLimbedFigure } from './limbed-figure.js';

/**
 * One of them.
 *
 * @param {object} beast What `partsOf` of geometry/animals/creature-kinds.js gives: its `build`, how it `moves` and how `high` it is.
 * @param {object} options
 * @param {import('three').Material} [options.material] Its coat or its hide; `creatureMaterial` if not given.
 * @param {[object, object]} options.skins Its far and its near skin.
 * @param {number} options.seed 0 to 1, sets its breathing out of step with the others'.
 * @param {number} options.size Its size against its kind's.
 * @returns {object} What `createLimbedFigure` gives, and `move`, as `createCreature` has it.
 */
export function createOne({ build, moves, high }, { material, skins, seed, size }) {
  const figure = createLimbedFigure({
      build,
      manner: moves,
      prepared: skins,
      material: material ?? creatureMaterial(!build.cover?.hair),
      scale: size,
      height: high,
    }),
    at = { x: 0, y: 0, z: 0, yaw: 0, seed },
    frame = { dt: 0, t: 40 * seed, scale: size, ground: null };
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
      limbedPose(figure.rig, at, act, frame);
    },
  };
}
