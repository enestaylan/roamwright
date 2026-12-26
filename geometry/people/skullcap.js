/**
 * An iron cap that is put on and taken off. It stands on its brim, where it meets the head.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { skullcap } from 'roamwright/geometry/people/skullcap.js';
 *
 * skullcap(new GeometryBuilder(), { iron: 0x645f54 });
 * ```
 *
 * It is not beside the cloak (loose-garment.js), for whoever takes that has the cutting of cloth with it.
 *
 * @level part
 * @need an iron cap to put on and take off
 * @module
 */

import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { paint } from '../builder/stuff.js';
import { loft } from './figure-sculpt.js';

const CAP = [
  // height, half its breadth, half its depth, how far back
  [0.16, 0.121, 0.139, 0],
  [0.175, 0.127, 0.148, 0],
  [0.19, 0.124, 0.143, 0],
  [0.247, 0.106, 0.12, 0],
  [0.28, 0.066, 0.079, 0],
  [0.294, 0.004, 0.005, 0],
];

/** An iron skullcap, `iron` its colour. */
export const skullcap = definePart('skullcap', { iron: [0x645f54] }, (into, own) => {
  const colour = paint(into, own.iron);
  inFrame(into, own, () =>
    loft(
      into,
      0,
      -0.16,
      0,
      CAP.map(([y, across, deep, back]) => [y, across, deep, 0, back, colour]),
      24,
    ),
  );
  return { brim: jointAt(own, 0) };
});
