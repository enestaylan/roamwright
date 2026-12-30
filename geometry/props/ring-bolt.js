/**
 * An iron ring on an eye that is let into stone or wood: what a prisoner, a boat, a bull or a hawser is made fast to, on a wall's top, on a quay, in
 * a stable's floor. Its eye stands at the joint, and the ring has fallen over to one side; hung from a wall it is turned to look out of it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { ringBolt } from 'roamwright/geometry/props/ring-bolt.js';
 *
 * ringBolt(new GeometryBuilder(), { wide: 0.45, thick: 0.08, plate: 0.3 });
 * ```
 *
 * @level part
 * @need a ring to chain somebody to, to moor a boat or tie a horse
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { bentRod, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

/** The ring, its eye upright at the frame's origin. Joint: `ring`, the middle of the ring's far side, where a chain is made fast. */
export const ringBolt = definePart(
  'ringBolt',
  {
    wide: [0.24, 0.02, 4, 'm'], // across the ring, from the middle of its iron to the middle
    thick: [0.03, 0.003, 0.6, 'm'], // its iron
    leans: [null, 0, 2.4, 'radians'], // how far it has fallen over from upright: until it lies on what the eye stands in, if not said
    turn: [null, -7, 7, 'radians'], // to which side it fell; by chance if not said
    plate: [0, 0, 3, 'm'], // across a round plate under the eye, 0 for none
    iron: [0x3c3530],
    rust: [0x5a3a26],
    rusted: [0.35, 0, 1],
  },
  (into, own) => {
    const { wide, thick, plate, rusted, detail, seed } = own,
      chance = mulberry32(seed),
      [iron, rust] = [C(own.iron), C(own.rust)],
      tone = share => iron.map((value, k) => lerp(value, rust[k], rusted * share)),
      sides = Math.min(8, sidesFor(thick / 2, detail)),
      eye = thick * 2.1, // how high the middle of the eye's bow is over the stone
      way = own.turn ?? chance() * TAU,
      lying = Math.acos(-Math.min(0.7, (eye - thick / 2) / wide)),
      leans = Math.min(own.leans ?? lying, lying),
      out = [Math.sin(way) * Math.sin(leans), Math.cos(leans), Math.cos(way) * Math.sin(leans)],
      along = [Math.cos(way), 0, -Math.sin(way)],
      square = [along[1] * out[2] - along[2] * out[1], along[2] * out[0] - along[0] * out[2], along[0] * out[1] - along[1] * out[0]],
      round = detail ? 14 : 22,
      spot = angle => [0, 1, 2].map(k => (k === 1 ? eye : 0) + (wide / 2) * (along[k] * Math.sin(angle) - out[k] * (Math.cos(angle) - 1)));
    within(into, 'iron', own, builder => {
      bentRod(builder, Array.from({ length: round }, (_, i) => spot((i / round) * TAU)), { thick, across: square, sides, closed: true }, tone(chance())); // prettier-ignore
      // the eye: a bow of the same iron across the ring's way, both feet let into the stone
      const bow = Array.from({ length: 7 }, (_, i) => {
        const angle = (i / 6 - 0.5) * Math.PI;
        return [Math.sin(way) * Math.sin(angle) * eye * 0.75, Math.cos(angle) * eye * 1.5, Math.cos(way) * Math.sin(angle) * eye * 0.75];
      });
      bow[0][1] = bow[6][1] = -thick;
      bentRod(builder, bow, { thick: thick * 0.9, across: along, sides, sunk: true }, tone(1));
      if (plate) {
        const rim = Math.min(0.02, thick * 0.4);
        turned(builder, [[plate / 2, 0], [plate / 2, rim], [plate / 2 - rim, rim * 1.6], [0, rim * 1.9]], { sides: sidesFor(plate / 2, detail) }, tone(0.8)); // prettier-ignore
      }
    });
    return { ring: standAt(own, spot(Math.PI), wide * 0.2, thick) };
  },
);
