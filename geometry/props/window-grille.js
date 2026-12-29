/**
 * Bars before a window of a ground floor: upright rods between two rungs, flat or bulging out below as where a box of flowers stands behind them.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { windowGrille } from 'roamwright/geometry/props/window-grille.js';
 *
 * windowGrille(new GeometryBuilder(), { wide: 2, high: 1.6 }); // white, bulging
 * windowGrille(new GeometryBuilder(), { wide: 1, high: 1.4, bulge: 0, color: 0x1b1c1d });
 * ```
 *
 * @level part
 * @need bars before the windows of a ground floor
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';

/** The bars. Their joint is in the face of the wall under the middle of the window's lower edge, +z the way out. Joint: `top`, the middle of the upper rung. */
export const windowGrille = definePart(
  'windowGrille',
  {
    wide: [1.8, 0.3, 8, 'm'],
    high: [1.5, 0.3, 5, 'm'],
    off: [0.07, 0.01, 0.6, 'm'], // how far it stands from the wall
    bulge: [0.16, 0, 0.8, 'm'], // how much farther its lower part does
    apart: [0.13, 0.05, 0.6, 'm'], // from bar to bar
    thick: [0.016, 0.004, 0.06, 'm'],
    of: ['iron'],
    color: [0xeceae4],
  },
  (into, own) => {
    const { wide, high, off, bulge, apart, thick, of, color, detail } = own,
      half = wide / 2,
      out = off + bulge;
    within(into, of, own, builder => {
      const { plate, tube } = metalBench(builder, own, color),
        many = Math.max(2, Math.round(wide / apart / (detail ? 2 : 1))),
        side = bulge ? [[0, off], [high * 0.1, out], [high * 0.42, out], [high * 0.62, off], [high, off]] : [[0, off], [high, off]]; // prettier-ignore
      for (let i = 0; i <= many; i++) {
        const x = -half + (wide * i) / many;
        tube(side.map(([y, z]) => [x, y, z]), { thick: thick * (detail ? 1.6 : 1) }); // prettier-ignore
      }
      if (detail < 2)
        for (const [y, z] of bulge ? [side[0], side[2], side[4]] : [side[0], [high / 2, off], side[1]])
          plate([-half, y, z], [half, y, z], thick * 1.5, thick * 1.5);
      for (const x of [-half, half]) for (const y of [0, high]) plate([x, y, 0], [x, y, off], thick * 1.5, thick * 1.5);
    });
    return { top: standAt(own, [0, high, off]) };
  },
);
