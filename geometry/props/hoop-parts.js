/**
 * A hoop that hangs level by its cords: of loose strips wound round each other with light between them, of one plain band, or of a timber rim
 * that candles stand on. It hangs at its joint, on the ceiling, y up.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hangingHoop } from 'roamwright/geometry/props/hoop-parts.js';
 *
 * hangingHoop(new GeometryBuilder(), { wide: 1.6, drop: 2.2, strips: 16 });
 * ```
 *
 * @level part
 * @need a ring of light over a table or a hall, or a wheel of candles
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench, RUBBER } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';

const TAU = Math.PI * 2,
  ROUND = [56, 28, 14], // flat pieces to a strip's whole turn: near, across a room, far
  WARM = 0xffe2b0;

/** The hoop, its light and its cords. Joints: `seats` (round its rim, where candles or small lamps stand), `flame` (its middle), `hoop`. */
export const hangingHoop = definePart(
  'hangingHoop',
  {
    wide: [1.6, 0.2, 12, 'm'],
    drop: [1.4, 0.05, 30, 'm'], // from the ceiling to its middle
    strips: [10, 1, 80],
    strip: [0.035, 0.005, 1.5, 'm'], // how broad each is
    loose: [0.09, 0, 0.6, 'm'], // how far they wander in and out and up and down
    waves: [5, 1, 40], // how often, to a turn
    thick: [0, 0, 0.4, 'm'], // of a hoop of timber or iron; 0 for strips as thin as shavings
    cords: [3, 1, 24],
    cord: [0.006, 0.002, 0.1, 'm'],
    seats: [0, 0, 60],
    lit: [true],
    glow: [WARM],
    of: ['wood'],
    color: [0xc99a62],
    cordColor: [RUBBER],
  },
  (into, own) => {
    const { wide, drop, strips, strip, loose, waves, thick, cords, cord, seats, lit, glow, of, color, cordColor, detail } = own,
      radius = wide / 2 - (loose + thick) / 2,
      round = Math.max(ROUND[detail], detail ? 0 : Math.min(160, waves * 8)),
      count = detail > 1 ? Math.min(strips, 4) : detail ? Math.min(strips, 8) : strips,
      chance = mulberry32(own.seed),
      places = many => Array.from({ length: many }, (_, i) => [Math.cos((i / many) * TAU), Math.sin((i / many) * TAU)]);
    within(into, of, own, builder => {
      for (let k = 0; k < count; k++) {
        const [phase, up, tone] = [chance() * TAU, chance() * TAU, 0.8 + chance() * 0.35],
          turns = Math.max(1, Math.round(waves * (0.7 + chance() * 0.6))),
          spine = Array.from({ length: round }, (_, i) => {
            const angle = (i / round) * TAU;
            return [angle, radius + Math.cos(angle * turns + phase) * loose * 0.5, -drop + Math.sin(angle * turns + up) * loose * 0.5];
          }),
          corners = [],
          triangles = [],
          // its cross-section, from the lower inner corner outwards; a thin one is a face each way
          section = [
            [thick / 2 + 0.0004, -1, 1, 1, 0],
            [thick / 2 + 0.0004, 1, 1, 1, 0],
            [-thick / 2 - 0.0004, 1, -1, -1, 0],
            [-thick / 2 - 0.0004, -1, -1, -1, 0],
          ],
          faces = [
            [section[0], section[1], 1, 0],
            [section[2], section[3], -1, 0],
            ...(thick ? [[section[1], section[2], 0, 1], [section[3], section[0], 0, -1]] : []), // prettier-ignore
          ];
        for (const [a, b, out, over] of faces) {
          const first = corners.length;
          for (const [angle, far, y] of spine) {
            const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
            for (const [aside, level] of [a, b]) corners.push([cx * (far + aside), y + (level * strip) / 2, cz * (far + aside), cx * out, over, cz * out, tone]); // prettier-ignore
          }
          for (let i = 0; i < round; i++) {
            const [p, q] = [first + i * 2, first + ((i + 1) % round) * 2];
            triangles.push(p, p + 1, q + 1, p, q + 1, q);
          }
        }
        writeShared(builder, corners, triangles, C(color));
      }
    });
    if (lit)
      within(into, 'glow', own, builder => {
        const within = radius - thick / 2 - loose * 0.55 - 0.02, // clear of the strips, and seen between them
          line = places(detail ? 14 : 28).map(([x, z]) => [x * within, -drop, z * within]);
        metalBench(builder, own, glow).tube(line, { thick: Math.min(0.03, Math.max(0.012, strip * 0.5)), closed: true, tone: 1 });
      });
    within(into, 'iron', own, builder => {
      const { tube, casing } = metalBench(builder, own, cordColor);
      for (const [x, z] of places(cords)) tube([[x * radius, -drop + strip * 0.3, z * radius], [x * 0.03, -0.02, z * 0.03]], { thick: cord, sunk: true }); // prettier-ignore
      casing([-0.05, -0.025, -0.05], [0.05, 0, 0.05]);
    });
    return {
      seats: places(seats).map(([x, z]) => standAt(own, [x * radius, -drop + strip / 2, z * radius], Math.max(strip, thick))),
      flame: lit ? standAt(own, [0, -drop, 0]) : undefined,
      hoop: standAt(own, [0, -drop, 0], wide, wide),
    };
  },
);
