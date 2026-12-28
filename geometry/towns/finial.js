/**
 * What crowns a dome, a cone, a gable or a tent's pole: balls on a rod, and over them a cross, a crescent or a vane. Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 4 });
 * finial(into, { up: 6, high: 1.2, ends: 'crescent' }); // on a dome
 * finial(into, { aside: 4, up: 9, high: 1.6, ends: 'cross', balls: 1 }); // on the gable of a church
 * finial(into, { aside: 8, up: 7, high: 1.4, ends: 'vane', gilt: 0x4a4c4e, turn: 0.7 }); // on a town hall
 * ```
 *
 * @level part
 * @need a cross, a crescent, a ball or a weather vane on top of a roof
 * @module
 */
import { placedPart } from '../builder/placed-part.js';
import { inFrame } from '../builder/assemble.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';

/** What a finial may end in. */
export const FINIALS = Object.freeze(['ball', 'crescent', 'cross', 'vane']);

/** It stands upright on its joint. Joints: `top`. */
export const finial = placedPart(
  'finial',
  {
    high: [1, 0.05, 30, 'm'],
    ends: ['ball'], // of `FINIALS`
    balls: [2, 0, 4],
    gilt: [0xb08d3e],
    stuff: ['metal'],
  },
  (into, own) => {
    if (!FINIALS.includes(own.ends)) throw new Error(`finial: one ends in ${FINIALS.join(', ')}, not "${own.ends}"`);
    const { high, balls } = own,
      builder = into[own.stuff],
      gilt = paint(into, own.gilt),
      block = (x, y, wide, tall, deep) => builder.box(high * x, high * y, 0, high * wide, high * tall, high * deep, gilt),
      put = (shape, up, across, tall) =>
        builder.add(into.shapes[shape], gilt, uprightJoint({}, [0, up * high, 0]).at.clone().scale({ x: across * high, y: tall * high, z: across * high })); // prettier-ignore
    inFrame(into, own, () => {
      put('cyl6', -0.06, 0.035, own.ends === 'ball' ? 0.9 : 1.02);
      for (let k = 0; k < balls; k++) put('sph', 0.2 + k * 0.2, 0.2 * 0.68 ** k, 0.2 * 0.68 ** k);
      if (own.ends === 'cross') {
        block(0, 0.56, 0.07, 0.44, 0.05);
        block(0, 0.76, 0.3, 0.07, 0.05);
      }
      if (own.ends === 'vane') {
        block(0.05, 0.84, 0.62, 0.035, 0.03); // the arrow, its tail the broader
        block(-0.24, 0.77, 0.16, 0.18, 0.02);
        block(0.36, 0.815, 0.06, 0.085, 0.03);
      }
      if (own.ends === 'crescent')
        for (let i = 0; i < 9; i++) {
          // a horned moon that lies open upward
          const angle = Math.PI * (0.26 + (i / 8) * 1.48),
            thick = Math.sin((Math.PI * (i + 0.6)) / 9.2) * 0.075 + 0.015;
          block(Math.sin(angle) * 0.15, 0.78 + Math.cos(angle) * 0.15, 0.075, thick, 0.03);
        }
    });
    return { top: uprightJoint(own, [0, high, 0]) };
  },
);
