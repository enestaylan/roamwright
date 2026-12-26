/**
 * A creature of any kind (geometry/animals/creature-names.js) as something to put in a scene: one call from its name to a figure that moves.
 *
 * ```js
 * import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('creature', 'marsh hound', { title: 'Marsh hound', breed: { like: 'hound', leg: 0.6 }, coat: { color: 0x6f6a66 } });
 * const beast = await createCreature('marsh hound'); // or one that is there: 'grazer', 'wolf', 'cat', 'horse', 'cow'
 * scene.add(beast.group);
 * beast.group.position.z += 0.02;
 * beast.move(1 / 60, { watch: { x: 4, y: 1.6, z: 9 } }); // once a frame: the seconds since the last, and what it does
 * ```
 *
 * A beast of parts, with any number of legs, takes a `recipe` where this has a `breed`: docs/make-a-new-creature.md.
 *
 * @level whole
 * @need an animal, a monster or a breed of my own that walks, grazes and fights
 * @module
 */
import { creatureOf } from '../../geometry/animals/creature-families.js';
import { limbedBones } from '../../geometry/animals/limbed-landmarks.js';
import { overFrames } from '../../runtime/frames/in-steps.js';

// How each family is drawn and moved, loaded with its body when one of it is first asked for: a page that shows a horse loads no fish.
const FAMILIES = {
  canine: () => import('./canine-creature.js'),
  hoofed: () => import('./hoofed-creature.js'),
  bird: () => import('./bird-creature.js'),
  fish: () => import('./fish-creature.js'),
  insect: () => import('./insect-creature.js'),
  limbed: () => import('./limbed-creature.js'),
  saurian: () => import('./saurian-creature.js'),
};

// One part of a beast of parts instead of the whole of it, with the bones that move it.
async function onlyPart(skins, { build }, only, kind) {
  if (!Array.isArray(build?.limbs))
    throw new Error(`"${kind}" is no creature of parts: an ear, a horn or a hoof of it comes from geometry/animals/breed-parts.js`);
  const { cutPart } = await import('../../geometry/animals/creature-cut.js');
  return skins.map(skin => cutPart(skin, limbedBones(build), only).skin);
}

const IDLE = Object.freeze({});

/**
 * A creature as a figure: add its `group` to the scene, move and turn that, and call `move` once a frame.
 *
 * @param {string} kind Its name, one of `CREATURE_NAMES` (geometry/animals/creature-names.js) or told by `defineKind('creature', …)`.
 * @param {object} [options]
 * @param {object} [options.told] What this one is told, by its parts: `{ trunk: { high: 2 }, coat: { color: 0x553311 }, horns: null }`; one of a
 *   breed by its `breed`, `high` and `coat`, and a horse by its `tack` (`breedKind` of geometry/animals/breeds.js).
 * @param {number} [options.size=1] Its size against its kind's.
 * @param {number} [options.seed=0.4] 0 to 1, sets its breathing and its idling out of step with the others'.
 * @param {THREE.Material | ((motion: object) => THREE.Material)} [options.material] `creatureMaterial` (creature-material.js) if not given; for a small fish
 *   or an insect what makes one for a motion, as `movingHide` does.
 * @param {[object, object]} [options.prepared] Its skins as `creatureSkins` (geometry/animals/creature-families.js) made them; made here if not given, a few milliseconds a frame, which takes a second or two.
 * @param {string} [options.only] One part of a beast of parts alone, which still moves as that beast does: `'wing'`, `'head'`, `'tail'` and what else `cutPart` of
 *   geometry/animals/creature-cut.js has.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own kinds.
 * @returns {Promise<object>} Its `group`, its `height` in metres and what else its body has, and `move(dt, act, ground)`: `dt` seconds since the last frame, `act` what it does now (`LimbedAct` of
 *   motion/animals/limbed-pose.js: `{ graze: true }`, `{ strike: true }`, `{ dead: true }`), `ground` the ground's height at x and z.
 * @example
 * import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
 *
 * const beast = await createCreature('grazer', { told: { coat: { color: 0x3a2c22 } } });
 * scene.add(beast.group);
 * // once a frame
 * beast.group.position.z += 1.2 / 60;
 * beast.move(1 / 60);
 */
export async function createCreature(kind, { told, size = 1, seed = 0.4, material, prepared, only, kinds } = {}) {
  const { family, breed, skins } = await creatureOf(kind, told, kinds),
    { createOne } = await FAMILIES[family](),
    whole = prepared ?? (await overFrames(skins())),
    one = createOne(breed, { material, skins: only ? await onlyPart(whole, breed, only, kind) : whole, seed, size });
  return { ...one, kind, move: (dt, act = IDLE, ground = null) => one.move(dt, act, ground) };
}
