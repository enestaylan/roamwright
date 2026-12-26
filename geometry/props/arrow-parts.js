/**
 * What flies from a bow, by its parts: the vanes at its tail, of feather or of bone, and the head let into its shaft. The shaft is a `haft`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { fletching } from 'roamwright/geometry/props/arrow-parts.js';
 * import { buildTool } from 'roamwright/geometry/props/build-tool.js';
 *
 * const into = new GeometryBuilder();
 * buildTool(into, 'arrow', { fletching: { color: 0x8f3a2a } }); // held at its middle, its point ahead
 * fletching(into, { vanes: 2, of: 'bone', long: 0.09 }); // vanes for a shaft of my own
 * ```
 *
 * @level part
 * @need the feathers of an arrow or a bolt, or its head
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { limb } from './limb.js';
import { writeShared } from './shared-corners.js';

/** Vanes round the tail of a shaft that runs along z, the joint at its very end. A feather's are whole, a bone's are a fish's spines set side by side. */
export const fletching = definePart(
  'fletching',
  {
    vanes: [3, 1, 8],
    of: ['feather'], // or 'bone'
    long: [0.14, 0.02, 0.6, 'm'], // along the shaft
    high: [0.014, 0.004, 0.1, 'm'], // how far they stand out of it
    shaft: [0.009, 0.003, 0.05, 'm'], // how thick that is
    ragged: [0.15, 0, 1], // how much is worn off a vane's edge
    turn: [0, -Math.PI, Math.PI, 'radians'], // where the first stands
    color: [0xe9e2d2],
    cock: [null], // the colour of the first vane, by which the shaft is laid to the string; null for the others'
    binding: [0x2e241c],
  },
  (into, told) => {
    const own = { ...told, at: (told.at?.clone() ?? new Matrix4()).multiply(new Matrix4().makeTranslation(0, 0, told.long + 0.012)) },
      { vanes, of, long, high, shaft, ragged, turn, cock, detail, seed } = own,
      chance = mulberry32(seed),
      round = shaft / 2;
    inFrame(into, own, () => {
      for (let k = 0; k < vanes; k++) {
        const angle = turn + (k / vanes) * TAU,
          [x, y] = [Math.sin(angle), Math.cos(angle)],
          color = C(cock !== null && !k ? cock : own.color),
          out = (r_, z) => [x * r_, y * r_, z];
        if (of === 'bone') {
          const spines = detail ? 4 : Math.max(3, Math.round(long / 0.016));
          for (let i = 0; i < spines; i++) {
            const z = -(i / spines) * long * 0.85,
              tall = high * (0.8 + 0.4 * chance());
            limb(into, [out(round * 0.6, z), out(round + tall * 0.6, z - long * 0.07), out(round + tall, z - long * 0.16)], { thick: 0.0042, tip: 0.3, sides: 3, chance }, color); // prettier-ignore
          }
          continue;
        }
        // low at its fore end, highest near the nock, cut slanting behind; seen from both sides
        const steps = detail ? 2 : 7,
          corners = [],
          triangles = [];
        for (let i = 0; i <= steps; i++) {
          const share = i / steps,
            tall = high * Math.min(1, share * 1.7 + 0.1) * (share === 1 ? 0.75 : 1) * (1 - ragged * chance() * (i % steps ? 1 : 0));
          for (const [far, tone] of [[round * 0.8, 0.8], [round + tall, 1.05]]) // prettier-ignore
            for (const side of [1, -1]) corners.push([...out(far, -share * long), side * y, -side * x, 0, tone]);
          if (i) {
            const a = (i - 1) * 4,
              b = i * 4;
            triangles.push(a, b, b + 2, a, b + 2, a + 2, a + 1, b + 3, b + 1, a + 1, a + 3, b + 3);
          }
        }
        writeShared(into, corners, triangles, color);
      }
      if (!detail)
        for (const z of [0.006, -long * 0.98])
          limb(into, [[0, 0, z + 0.006], [0, 0, z - 0.006]], { thick: shaft * 1.25, tip: 1, sides: 6, chance }, C(own.binding)); // prettier-ignore
    });
    return { nock: jointAt(told) };
  },
);

/** The head of an arrow or a bolt on the end of a shaft: `'broad'`, two barbs; `'bodkin'`, a square spike. Joint: `tip`. */
export const arrowHead = definePart(
  'arrowHead',
  {
    long: [0.055, 0.01, 0.4, 'm'],
    wide: [0.026, 0.005, 0.2, 'm'],
    shape: ['broad'],
    steel: [0x9aa0a4],
  },
  (into, own) => {
    const { long, wide, shape } = own,
      steel = paint(into, own.steel),
      broad = shape === 'broad',
      // rings of four corners, `[along, half breadth, half thickness]`
      rows = broad
        ? [[-0.25, 0.5, 0.04], [0, 0.2, 0.14], [0.55, 0.3, 0.1], [1, 0, 0]] // prettier-ignore
        : [[-0.3, 0.2, 0.2], [0, 0.32, 0.32], [0.3, 0.26, 0.26], [1, 0, 0]]; // prettier-ignore
    inFrame(into, own, () => {
      const point = ([along, x, y], k) => {
        const [side, up] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k % 4]; // prettier-ignore
        return [side * x * wide, up * y * wide, along * long];
      };
      for (let i = 0; i + 1 < rows.length; i++)
        for (let k = 0; k < 4; k++) {
          const face = [point(rows[i], k), point(rows[i], k + 1), point(rows[i + 1], k + 1), point(rows[i + 1], k)],
            u = face[1].map((v, n) => v - face[0][n]),
            w = face[3].map((v, n) => v - face[0][n]),
            normal = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
            size = Math.hypot(...normal) || 1,
            corners = face.map(each => [...each, ...normal.map(v => v / size), 0.9 + 0.12 * (k % 2)]);
          writeShared(into, corners, [0, 1, 2, 0, 2, 3], steel);
        }
    });
    return { tip: jointAt(own, long) };
  },
);
