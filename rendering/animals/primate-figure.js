/**
 * An ape near the visitor, with a fist that holds things, for a film's cast (motion/acting/primate-acting.js moves it).
 *
 * ```js
 * import * as THREE from 'three';
 * import { canineBodies } from 'roamwright/geometry/animals/canine-body.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createPrimateFigure } from 'roamwright/rendering/animals/primate-figure.js';
 *
 * const look = { kind: 'ape', breed: 'ape', h: 1 },
 *   ape = createPrimateFigure(look, { material: creatureMaterial(), bodies: canineBodies(look, 1) });
 * ape.handR.add(new THREE.Mesh(geometry)); // what it holds
 * scene.add(ape.group);
 * ```
 *
 * @level whole
 * @need an ape that holds something in its fist
 * @module
 */
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { LEGS } from '../../motion/animals/quadruped-rig.js';
import { addSocket } from '../bodies/sockets.js';
import { buildCanine } from './animal-canine-figure.js';

const FIST = LEGS[1] + 2, // the hand on the side of a person's right arm
  // what it holds runs through the fist along the row of knuckles, and leaves it by the thumb
  THROUGH_THE_FIST = { at: [0, -0.11, 0.035], turn: [0, -Math.PI / 2, 0] };

/**
 * An ape of the breed its look names.
 *
 * @param {object} look Its look, as `buildCanine` takes it, with its `kind`.
 * @param {object} options
 * @param {import('three').Material} options.material What it is drawn with.
 * @param {[object, object]} options.bodies Its arrays, [far, near] (`canineWork`): a worker shapes them, or the page in steps.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.kit] What the world tells the animal kit.
 * @param {number} [options.high=1.6] Metres one of size 1 stands.
 * @param {number} [options.grip=0.48] How large a thing in its fist is drawn against its own bones, so that it is as large there as in a person's hand.
 * @returns {object} The figure for a cast: its `group`, its near and far mesh `hi` and `lo`, `handR`, the place in its fist, its `height`, `kind` and `rig`.
 */
export function createPrimateFigure(look, { material, bodies, kit = NO_ANIMAL_OPTIONS, high = 1.6, grip = 0.48 }) {
  const { group, hi, lo, rig } = buildCanine(look, material, kit, bodies),
    handR = addSocket(rig.bones[FIST], { ...THROUGH_THE_FIST, size: grip });
  return { group, hi, lo, armL: null, armR: null, handR, height: high * (look.h || 1), kind: look.kind, rig };
}
