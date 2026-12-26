/**
 * A chart as it lies spread on a table: one large sheet, its edges curling a little, with coasts, a compass rose and the course that was sailed drawn
 * on it in ink. Whoever sees it knows it for a chart from across a cabin, and reads nothing on it.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { chart } from 'roamwright/geometry/props/chart-part.js';
 *
 * const table = new GeometryBuilder();
 * chart(table, { wide: 1.2, deep: 0.8, course: 0x7a2a20, seed: 4 });
 * ```
 *
 * @level part
 * @need a map or a sea chart spread out on a table
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { flatPiece } from './timber.js';

const SHEET = 0.0015, // metres thick
  LINE = 0.004, // how broad a stroke of the pen is, on a sheet a metre wide
  CURL = 0.09; // how much of the sheet's length lifts at each end, as a share

/** A chart lying flat, its breadth along x. Joint: `top`. */
export const chart = definePart(
  'chart',
  {
    wide: [1.1, 0.1, 8, 'm'],
    deep: [0.75, 0.1, 8, 'm'],
    curl: [0.014, 0, 0.5, 'm'], // how far its two ends lift off what it lies on
    coasts: [2, 0, 6], // shores on it, each from a side of the sheet of its own
    points: [8, 0, 32], // of its compass rose; 0, none
    paper: [0xcdbf98],
    ink: [0x4a3826],
    course: [0x7a2a20], // the ink of the course that was sailed,
    sailed: [true], // where one is drawn
  },
  (into, own) => {
    const { wide, deep, curl, coasts, points, paper, ink, course, sailed, detail, seed } = own,
      chance = mulberry32(seed),
      pen = LINE * Math.max(wide, deep),
      flatTo = wide * (0.5 - CURL);
    within(into, 'cloth', own, builder => {
      const sheet = (x0, x1, tone, lift = 0) =>
          flatPiece(
            builder,
            [
              [x0, -deep / 2],
              [x0, deep / 2],
              [x1, deep / 2],
              [x1, -deep / 2],
            ],
            { low: lift, high: lift + SHEET, ease: 0, tone },
            C(paper),
          ),
        stroke = ([ax, az], [bx, bz], color, broad = pen) => {
          const long = Math.hypot(bx - ax, bz - az);
          if (long < 1e-6) return;
          const [nx, nz] = [((bz - az) / long) * broad * 0.5, (-(bx - ax) / long) * broad * 0.5],
            y = SHEET + 0.0006;
          flatPiece(
            builder,
            [
              [ax - nx, az - nz],
              [bx - nx, bz - nz],
              [bx + nx, bz + nz],
              [ax + nx, az + nz],
            ],
            { low: y - 0.0004, high: y, ease: 0, tone: 1 },
            color,
          );
        },
        drawn = (path, color, broad) => path.slice(1).forEach((point, i) => stroke(path[i], point, color, broad));
      sheet(-flatTo, flatTo, 1);
      const steps = curl ? 3 : 1; // the ends, which have been rolled up for years
      for (const side of [-1, 1])
        for (let i = 0; i < steps; i++) {
          const [a, b] = [0, 1].map(k => side * (flatTo + (wide * CURL * (i + k)) / steps));
          sheet(Math.min(a, b), Math.max(a, b), 0.97 - i * 0.03, curl * ((i + 0.5) / steps) ** 2);
        }
      if (detail > 1) return;
      const black = C(ink),
        [halfWide, halfDeep] = [flatTo * 0.97, deep * 0.46],
        margin = [
          [-halfWide, -halfDeep],
          [-halfWide, halfDeep],
          [halfWide, halfDeep],
          [halfWide, -halfDeep],
          [-halfWide, -halfDeep],
        ];
      drawn(margin, black, pen * 0.7);
      for (let shore = 0; shore < coasts; shore++) {
        const along = shore % 2 === 0, // from left to right, or up the sheet
          far = (shore % 4 < 2 ? -1 : 1) * (0.3 + 0.25 * chance()),
          bays = [chance() * 6, chance() * 6, chance() * 6],
          count = detail ? 14 : 34;
        const path = Array.from({ length: count + 1 }, (_, i) => {
          const t = (i / count) * 2 - 1,
            wander = far + 0.16 * Math.sin(t * 3 + bays[0]) + 0.07 * Math.sin(t * 9 + bays[1]) + 0.03 * Math.sin(t * 23 + bays[2]);
          return along ? [t * halfWide, wander * halfDeep] : [wander * halfWide, t * halfDeep];
        });
        drawn(path, black);
      }
      if (points) {
        const [x, z] = [halfWide * 0.62, halfDeep * 0.45],
          radius = Math.min(halfWide, halfDeep) * 0.32;
        for (let i = 0; i < points; i++) {
          const a = (i / points) * Math.PI * 2,
            reach = radius * (i % 2 ? 0.6 : 1);
          stroke([x, z], [x + Math.sin(a) * reach, z + Math.cos(a) * reach], black, pen * (i % 2 ? 0.6 : 1));
        }
      }
      if (!sailed) return;
      const red = C(course),
        legs = [
          [-0.8, 0.5],
          [-0.35, 0.05],
          [0.1, 0.2],
          [0.45, -0.35],
        ].map(([x, z]) => [(x + 0.1 * chance()) * halfWide, (z + 0.1 * chance()) * halfDeep]);
      for (let i = 1; i < legs.length; i++) {
        const [[ax, az], [bx, bz]] = [legs[i - 1], legs[i]],
          dashes = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / (pen * 8)));
        for (let d = 0; d < dashes; d++) {
          const at = share => [ax + (bx - ax) * share, az + (bz - az) * share];
          stroke(at(d / dashes), at((d + 0.62) / dashes), red, pen * 1.2);
        }
      }
    });
    return { top: standAt(own, [0, SHEET, 0], wide, deep) };
  },
);
