/**
 * Panels that make current of the sun, on a flat roof or in a field: rows of dark glass in frames of metal, tilted a little on low feet.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { sunPanels } from 'roamwright/geometry/props/sun-panels.js';
 *
 * sunPanels(new GeometryBuilder(), { across: 6, rows: 2 });
 * sunPanels(new GeometryBuilder(), { across: 12, rows: 5, tilt: 0.5, apart: 2.4 }); // in a field
 * ```
 *
 * @level part
 * @need solar panels on a roof or in a field
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';

/** The rows, their joint on the ground under their middle; they look towards +z. Joint: `middle`, over the middle row. */
export const sunPanels = definePart(
  'sunPanels',
  {
    across: [6, 1, 60], // panels in a row
    rows: [2, 1, 40],
    wide: [1.05, 0.3, 4, 'm'], // one panel
    long: [1.75, 0.3, 4, 'm'],
    tilt: [0.16, 0, 1.4, 'rad'],
    apart: [0.35, 0, 20, 'm'], // from one row to the next, on the ground
    foot: [0.22, 0, 3, 'm'], // its lower edge over the roof
    of: ['iron'],
    glass: [0x141d33],
    color: [0xb9bdc0], // frames and feet
  },
  (into, own) => {
    const { across, rows, wide, long, tilt, apart, foot, of, glass, color, detail } = own,
      [run, rise] = [Math.cos(tilt) * long, Math.sin(tilt) * long],
      each = run + apart,
      from = ((rows - 1) * each) / 2;
    within(into, of, own, builder => {
      const metal = metalBench(builder, own, color),
        dark = metalBench(builder, own, glass);
      for (let row = 0; row < rows; row++) {
        const z = from - row * each + run / 2;
        for (let i = 0; i < across; i++) {
          const x = (i - (across - 1) / 2) * wide,
            [low, high] = [[x, foot, z], [x, foot + rise, z - run]]; // prettier-ignore
          metal.plate(low, high, wide - 0.02, 0.035, { across: [1, 0, 0] });
          const up = (point, share) => [point[0], point[1] + 0.024, point[2] + share];
          dark.plate(up(low, -0.03), up(high, 0.03), wide - 0.07, 0.02, { across: [1, 0, 0] });
          if (detail < 2 && i % 2 === 0) {
            metal.plate([x, 0, z - 0.1], [x, foot, z - 0.1], 0.04, 0.04);
            metal.plate([x, 0, z - run + 0.1], [x, foot + rise, z - run + 0.1], 0.04, 0.04);
          }
        }
      }
    });
    return { middle: standAt(own, [0, foot + rise, 0]) };
  },
);
