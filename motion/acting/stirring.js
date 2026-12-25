/**
 * What hardly moves and yet lives, as one of a film's cast: a beast that hangs bound and breathes, its head and the end of its tail giving a little; a doll with something in it,
 * which shifts its slight weight.
 *
 * ```js
 * import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
 * import { breatheBound, createBoundActing } from 'roamwright/motion/acting/stirring.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
 *
 * const { group, rig } = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) });
 * breatheBound(group, { ribs: rig.bones.chest, gives: [rig.bones.neck, rig.bones.head] }); // once it hangs as it hangs
 * const { poseActor } = createFigurePose({ creatures: { captive: createBoundActing() } });
 * ```
 *
 * @level part
 * @need a bound beast that still breathes, or a thing that stirs by itself
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';

const living = new WeakMap(); // the group of each that hangs -> the bones that stir, with the turn each hangs at

/**
 * Tells what of a beast that hangs still stirs.
 *
 * @param {THREE.Object3D} group Its figure's group.
 * @param {object} of
 * @param {THREE.Object3D} of.ribs The bone its breath widens.
 * @param {THREE.Object3D[]} of.gives Bones that give with it, from the first to the last a little later, each as it is turned now.
 * @param {number} [of.stiff=0] How many of the first of them turn half as far to the side as nod.
 */
export function breatheBound(group, { ribs, gives, stiff = 0 }) {
  living.set(group, { ribs, gives: gives.map((bone, i) => ({ bone, rest: bone.rotation.clone(), aside: i < stiff ? 0.5 : 1.5 })) });
}

/**
 * How one that hangs bears itself in a cast: upright where it is set, and breathing.
 *
 * @param {object} [options]
 * @param {number} [options.breath=9] Seconds to one breath.
 * @param {number[]} [options.widens=[0.045, 0.035]] How much wider and deeper its ribs are when it is full.
 * @param {number} [options.gives=0.02] How far each bone gives, radians.
 * @returns {{ motion: Function, place: Function }}
 */
export const createBoundActing = ({ breath = 9, widens = [0.045, 0.035], gives = 0.02 } = {}) => ({
  motion(a, w, _dt, t) {
    w.bob = 0;
    const own = living.get(a.group);
    if (!own) return;
    const phase = (t / breath) * TAU,
      full = 0.5 - 0.5 * Math.cos(phase);
    own.ribs.scale.set(1 + widens[0] * full, 1 + widens[1] * full, 1);
    for (let i = 0; i < own.gives.length; i++) {
      const { bone, rest, aside } = own.gives[i],
        give = 0.9 * gives * Math.sin(phase - 0.5 * i) + gives * Math.sin(t * 0.21 + i * 1.7);
      bone.rotation.set(rest.x + give, rest.y + aside * give, rest.z);
    }
  },
  place(a, w, group) {
    group.rotation.set(0, a.yaw, 0);
  },
});

/**
 * How a doll with something in it stirs, without the cadence of a living body.
 *
 * @param {object} [options]
 * @param {number} [options.lifts=0.0015] Metres it rises and sinks.
 * @param {number} [options.leans=0.025] Radians it leans from side to side.
 * @returns {{ motion: Function }}
 */
export const createDollActing = ({ lifts = 0.0015, leans = 0.025 } = {}) => ({
  motion(a, w, _dt, t) {
    w.bob = Math.sin(t * 2.3 + a.seed * 5) * lifts;
    a.group.rotation.z = Math.sin(t * 1.7 + a.seed * 3) * leans;
  },
});
