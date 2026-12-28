/**
 * An open wound on somebody, or on a beast: torn flesh with a ragged rim, dark and wet at its middle, that stands a little proud of the skin round
 * whatever made it. It lies on what it is worn on; blood soaked into cloth is `soakedStain` (geometry/props/worn-parts.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { wound } from 'roamwright/geometry/people/wound-part.js';
 *
 * const into = new GeometryBuilder();
 * wound(into, { wide: 0.03 }); // where an arrow went in
 * wound(into, { wide: 0.02, high: 0.09, ragged: 0.4 }); // a cut
 * ```
 *
 * @level part
 * @need a wound where a blade or an arrow went in, on a body or a carcass
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from '../props/craft.js';
import { turned } from '../props/turned.js';

const SIDES = [14, 9, 6],
  TEETH = [3, 5, 9], // waves round its rim that tear it, fewer than its sides can show
  DARK = 0.3; // how light its middle is beside the flesh at its rim

/** A wound that looks along +z out of the skin, `wide` across x and `high` up y. Joint: `middle`, where what made it stands. */
export const wound = definePart(
  'wound',
  {
    wide: [0.04, 0.002, 4, 'm'],
    high: [null, 0.002, 4, 'm'], // as wide, if not said
    proud: [0.12, 0, 1], // how far its rim stands out of the skin, a share of its breadth
    ragged: [0.25, 0, 0.8],
    flesh: [0x5a1410],
  },
  (into, own) => {
    const { wide, proud, ragged, flesh, seed, detail } = own,
      high = own.high ?? wide,
      chance = mulberry32(seed),
      waves = TEETH.map(count => [count, chance() * 7, (0.4 + 0.6 * chance()) / TEETH.length]),
      lip = wide * proud,
      drawn = angle => 1 + ragged * waves.reduce((sum, [count, from, much]) => sum + much * Math.sin(angle * count + from), 0),
      // turned about the upright, so it is laid on its back and drawn out to its height
      laid = new Matrix4().makeRotationX(Math.PI / 2).multiply(new Matrix4().makeScale(1, 1, high / wide)),
      profile = [
        [wide * 0.5, -lip * 0.6, 0.9],
        [wide * 0.42, lip, 1.1],
        [wide * 0.24, lip * 0.5, 0.6],
        [0, -lip * 0.2, DARK],
      ];
    within(into, 'cloth', { ...own, at: own.at ? own.at.clone().multiply(laid) : laid }, builder =>
      turned(builder, profile, { sides: SIDES[detail], drawn }, C(flesh)),
    );
    return { middle: standAt(own, [0, 0, 0], wide, high) };
  },
);
