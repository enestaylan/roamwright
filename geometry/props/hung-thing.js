/**
 * Any thing hung up by one of its ends: a bundle by its neck, a skull or a jug on a cord, feathers with their quills up, hams under a beam.
 *
 * ```js
 * import { hungThing } from 'roamwright/geometry/props/hung-thing.js';
 * import { hangingRope } from 'roamwright/geometry/props/rope-parts.js';
 * import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
 * import { assemble } from 'roamwright';
 *
 * assemble(into, {
 *   cord: { part: hangingRope, long: 0.6, thick: 0.012, loose: 0 },
 *   charm: { part: hungThing, on: 'cord.end', thing: THINGS.bundle, by: 'right', told: { long: 0.3 } },
 * });
 * hungThing(into, { thing: THINGS.jug, by: 'foot' }); // by itself, upside down
 * ```
 *
 * @level part
 * @need a thing hung from a cord, a hook or a beam
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { assembleFitted, definePart } from '../builder/assemble.js';
import { GB } from '../builder/builder.js';
import { standAt } from './craft.js';

const QUARTER = Math.PI / 2,
  // which of its ends comes up
  UP = {
    top: () => new Matrix4(),
    foot: () => new Matrix4().makeRotationX(Math.PI),
    right: () => new Matrix4().makeRotationZ(QUARTER),
    left: () => new Matrix4().makeRotationZ(-QUARTER),
    front: () => new Matrix4().makeRotationX(-QUARTER),
    back: () => new Matrix4().makeRotationX(QUARTER),
  };

/** The thing, its highest place at the joint and its middle under it. Joint: `end`, its lowest, for what hangs from it in turn. */
export const hungThing = definePart(
  'hungThing',
  {
    // its kind's row, `{ recipe, usual }`: `THINGS.jug`, or one of a world's own; of a list, one after another on a row of joints
    thing: [null],
    told: [{}], // what it is told
    by: [null], // which end is up, as the thing's own row says (`by`) or its top, if not said: 'top', 'foot', 'right' (+x), 'left', 'front' (+z) or 'back'
    turn: [0, -7, 7, 'radians'],
    size: [1, 0.01, 100, 'times'],
  },
  (into, own) => {
    const { turn, size, told, seed, detail, bone } = own,
      thing = Array.isArray(own.thing) ? own.thing[seed % own.thing.length] : own.thing,
      by = own.by ?? thing?.by ?? 'top';
    if (!thing?.recipe) throw new Error('What is hung is told by its row: `thing: THINGS.jug`');
    if (!UP[by]) throw new Error(`A thing hangs by its ${Object.keys(UP).join(', ')}, not by its "${by}"`);
    const laid = new Matrix4()
        .makeRotationY(turn)
        .multiply(UP[by]())
        .scale(new Vector3(size, size, size)),
      words = { ...thing.usual, ...told, seed, detail: Math.max(detail, told.detail ?? 0) },
      // where it reaches is known once it is made
      trial = new GB();
    assembleFitted(trial, thing.recipe, { ...words, at: laid });
    const { position } = trial.parts(false),
      spans = [0, 1, 2].map(axis => {
        let [low, high] = [Infinity, -Infinity];
        for (let i = axis; i < position.length; i += 3) [low, high] = [Math.min(low, position[i]), Math.max(high, position[i])];
        return [low, high];
      }),
      [[left, right], [low, high], [back, front]] = spans,
      set = new Matrix4().makeTranslation(-(left + right) / 2, -high, -(back + front) / 2).multiply(laid);
    assembleFitted(into, thing.recipe, { ...words, at: own.at ? own.at.clone().multiply(set) : set, bone });
    return { end: standAt(own, [0, low - high, 0]) };
  },
);
