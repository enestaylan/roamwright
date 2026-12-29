/**
 * A panel stuffed and covered with cloth, its edges and corners round: on the walls of a hall so that no word echoes, at the head of a bed, on a door.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { paddedPanel } from 'roamwright/geometry/props/padded-panel.js';
 *
 * paddedPanel(new GeometryBuilder(), { wide: 1.2, high: 0.6, thick: 0.05, cloth: 0x6b4238 }); // the wall behind it
 * ```
 *
 * @level part
 * @need a padded wall, an acoustic panel, an upholstered headboard or door
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';

const TURNS = [6, 3, 1]; // pieces of a quarter turn, by how far off it is seen

// The rim of a panel `inset` metres within its own, corner by corner: `[x, y, nx, ny]`, the wall seen from before it.
function rimOf(wide, high, round, inset, turns) {
  const bend = Math.max(0, round - inset);
  return [0, 1, 2, 3].flatMap(quarter =>
    Array.from({ length: turns + 1 }, (_, i) => {
      const angle = ((quarter + i / turns) * Math.PI) / 2,
        [nx, ny] = [Math.cos(angle), Math.sin(angle)],
        [right, up] = [quarter === 0 || quarter === 3 ? 1 : -1, quarter < 2 ? 1 : -1];
      return [right * (wide / 2 - inset - bend) + nx * bend, high / 2 + up * (high / 2 - inset - bend) + ny * bend, nx, ny];
    }),
  );
}

/** Its foot on the joint, the wall behind it at z = 0. Joints: `top`, and `face`, the middle of its front. */
export const paddedPanel = definePart(
  'paddedPanel',
  {
    wide: [1.2, 0.1, 6, 'm'],
    high: [1.2, 0.1, 6, 'm'],
    thick: [0.05, 0.01, 0.4, 'm'],
    round: [0.03, 0, 1, 'm'], // of its four corners
    soft: [0.022, 0.002, 0.3, 'm'], // how far in its edge is bent
    cloth: [0x6b7480],
  },
  (into, own) => {
    const { wide, high, thick, cloth, detail } = own,
      round = Math.min(own.round, wide / 2, high / 2),
      soft = Math.min(own.soft, thick, wide / 2, high / 2),
      turns = TURNS[detail ?? 0] ?? 1,
      colour = C(cloth),
      bends = Array.from({ length: turns + 1 }, (_, i) => ((i / turns) * Math.PI) / 2),
      rows = [
        { inset: 0, z: 0, out: 0 },
        ...bends.map(angle => ({ inset: soft * (1 - Math.cos(angle)), z: thick - soft * (1 - Math.sin(angle)), out: Math.sin(angle) })),
      ];
    within(into, 'cloth', own, builder => {
      const first = builder.count / 3,
        rims = rows.map(({ inset }) => rimOf(wide, high, round, inset, turns)),
        many = rims[0].length,
        corners = [];
      rows.forEach(({ z, out }, row) => {
        const across = Math.sqrt(1 - out * out);
        for (const [x, y, nx, ny] of rims[row]) builder.raw(x, y, z, nx * across, ny * across, out, ...colour);
        if (row)
          for (let i = 0; i < many; i++) {
            const [a, b] = [(row - 1) * many + i, (row - 1) * many + ((i + 1) % many)];
            corners.push(a, b, a + many, b, b + many, a + many);
          }
      });
      builder.raw(0, high / 2, thick, 0, 0, 1, ...colour);
      const last = (rows.length - 1) * many;
      for (let i = 0; i < many; i++) corners.push(rows.length * many, last + i, last + ((i + 1) % many));
      builder.triangles(first, corners);
    });
    return { top: standAt(own, [0, high, thick / 2], wide, thick), face: standAt(own, [0, high / 2, thick], wide, 0.02) };
  },
);
