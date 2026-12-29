/**
 * What a hall of prayer or of assembly is fitted with: a carpet woven in rows, one for each line of people, a niche in the wall that all look towards, high
 * steps to speak from.
 *
 * ```js
 * import { rowedCarpet, speakingSteps, wallNiche } from 'roamwright/geometry/props/devotion-parts.js';
 *
 * rowedCarpet(into, { wide: 12, deep: 9.6, each: 1.2, places: 0.6 }); // rows with a place woven for each who stands there
 * rowedCarpet(into, { wide: 2, deep: 8, each: 8, places: 0, border: 0.18 }); // a runner down a corridor
 * wallNiche(into, { wide: 1.1, high: 2.5, arch: 'pointed' });
 * wallNiche(into, { wide: 0.6, high: 1.2, up: 0.9, arch: 'round', of: 'stone' }); // for a statue or a lamp
 * speakingSteps(into, { steps: 7 });
 * ```
 *
 * @level part
 * @need a prayer room or a hall of assembly: a rowed carpet, a niche, steps to speak from
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { paintedLine } from './painted-line.js';
import { WOODEN } from './plank-top.js';
import { writeShared } from './shared-corners.js';

/** The rise of an arch over its springing at a share of its half breadth from the middle, in half breadths. */
const ARCHES = {
  round: s => Math.sqrt(1 - s * s),
  pointed: s => (Math.sqrt(4 - (1 + s) ** 2) / Math.sqrt(3)) * 1.25,
  flat: () => 0,
};

/** A carpet laid wall to wall in rows across it, the first at -z. Joints: `rows`, the middle of each, looking to -z. */
export const rowedCarpet = definePart(
  'rowedCarpet',
  {
    wide: [8, 0.4, 80, 'm'],
    deep: [6, 0.4, 80, 'm'],
    each: [1.2, 0.3, 40, 'm'], // the depth of a row
    places: [0, 0, 4, 'm'], // the breadth of the place woven for one; 0 for plain rows
    band: [0.1, 0, 1, 'm'], // the stripe between two rows
    border: [0, 0, 1, 'm'], // the stripe round all of it
    thick: [0.012, 0.002, 0.08, 'm'],
    cloth: [0x7b2a2c],
    stripe: [0xc9a768],
    figure: [0x8f3a37], // the places' own color
  },
  (into, own) => {
    const { wide, deep, each, places, band, border, thick, cloth, stripe, figure, detail } = own,
      rows = Math.max(1, Math.round(deep / each)),
      row = deep / rows,
      count = places ? Math.max(1, Math.floor((wide - border * 2) / places)) : 0;
    within(into, 'cloth', own, builder => {
      builder.box(0, 0, 0, wide, thick, deep, C(cloth));
      const over = thick + 0.0015,
        color = C(stripe),
        lay = (points, shape) => paintedLine(builder, points, { lies: true, over, ...shape }, color);
      if (band)
        for (let i = 1; i < rows; i++) {
          const z = -deep / 2 + i * row;
          lay(
            [
              [-wide / 2 + border, z],
              [wide / 2 - border, z],
            ],
            { wide: band },
          );
        }
      if (border) {
        const [x, z] = [wide / 2 - border / 2, deep / 2 - border / 2];
        lay(
          [
            [-x, -z],
            [x, -z],
            [x, z],
            [-x, z],
          ],
          { wide: border, closed: true },
        );
      }
      if (!count || detail > 1) return;
      const [half, back, front] = [places * 0.4, row / 2 - band / 2 - 0.05, -row / 2 + band / 2 + 0.05],
        spring = front + half * 0.9,
        outline = [
          [-half, back],
          [-half, spring],
          ...(detail ? [0] : [-0.6, 0, 0.6]).map(s => [s * half, spring - ARCHES.pointed(Math.abs(s)) * half * 0.8]),
          [half, spring],
          [half, back],
        ];
      for (let i = 0; i < rows; i++)
        for (let k = 0; k < count; k++) {
          const [x, z] = [(k - (count - 1) / 2) * places, -deep / 2 + (i + 0.5) * row],
            at = outline.map(([a, b]) => [x + a, z + b]);
          writeShared(
            builder,
            at.map(([a, b]) => [a, over - 0.0007, b, 0, 1, 0, 1]),
            at.slice(2).flatMap((_, n) => [0, n + 2, n + 1]),
            C(figure),
          );
          if (!detail) lay(at, { wide: 0.018, closed: true });
        }
    });
    return {
      rows: Array.from({ length: rows }, (_, i) => standAt(own, [0, thick, -deep / 2 + (i + 0.5) * row], wide, row, { turn: Math.PI })),
    };
  },
);

/** A niche hollowed into a slab that stands before a wall, its hollow half a round, under an arch. The wall is behind it. Joints: `floor` of the hollow, `face`. */
export const wallNiche = definePart(
  'wallNiche',
  {
    wide: [1.1, 0.1, 8, 'm'], // of the hollow
    high: [2.4, 0.2, 12, 'm'], // to its crown
    hollow: [0.4, 0.03, 4, 'm'], // how deep it goes
    arch: ['pointed'], // 'round' or 'flat'
    up: [0, 0, 6, 'm'], // its floor over the joint
    margin: [0.35, 0.02, 3, 'm'], // the slab round it
    slab: [null, 0, 4, 'm'], // how far that stands before the wall; null, a little more than the hollow is deep
    trim: [0.05, 0, 0.6, 'm'], // the band round the arch and the slab; 0 for none
    of: ['polished'], // tiled; 'stone', 'wood'
    color: [0xe4ddcc],
    inner: [0x2d6a78],
    band: [0xb08d4e],
  },
  (into, own) => {
    const { wide, high, hollow, arch, up, margin, trim, of, color, inner, band, detail } = own,
      shape = ARCHES[arch];
    if (!shape) throw new Error(`A niche's arch is ${Object.keys(ARCHES).join(', ')}, not "${arch}".`);
    const front = own.slab ?? hollow + 0.05,
      half = wide / 2,
      crown = shape(0) * half,
      spring = up + high - crown,
      steps = detail ? 8 : 18,
      top = up + high + margin,
      side = half + margin,
      across = Array.from({ length: steps + 1 }, (_, i) => -Math.cos((i / steps) * Math.PI)), // closer towards the sides, where the arch is steep
      headOf = s => spring + shape(Math.abs(s)) * half;
    within(into, of, own, builder => {
      const [corners, triangles] = [[], []],
        four = (a, b, c, d) => {
          const at = corners.length;
          corners.push(a, b, c, d);
          triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
        },
        flat = ([x0, y0], [x1, y1], [x2, y2], [x3, y3]) =>
          four(
            ...[
              [x0, y0],
              [x1, y1],
              [x2, y2],
              [x3, y3],
            ].map(([x, y]) => [x, y, front, 0, 0, 1, 1]),
          );
      flat([-side, 0], [-half, 0], [-half, top], [-side, top]);
      flat([half, 0], [side, 0], [side, top], [half, top]);
      if (up) flat([-half, 0], [half, 0], [half, up], [-half, up]);
      for (let i = 0; i < steps; i++) {
        const [a, b] = [across[i], across[i + 1]];
        flat([a * half, headOf(a)], [b * half, headOf(b)], [b * half, top], [a * half, top]);
      }
      for (const way of [-1, 1]) {
        const x = way * side,
          edge = [
            [x, 0, way > 0 ? front : 0, way, 0, 0, 0.85],
            [x, 0, way > 0 ? 0 : front, way, 0, 0, 0.85],
            [x, top, way > 0 ? 0 : front, way, 0, 0, 0.95],
            [x, top, way > 0 ? front : 0, way, 0, 0, 0.95],
          ];
        four(...edge);
      }
      four([-side, top, front, 0, 1, 0, 1], [side, top, front, 0, 1, 0, 1], [side, top, 0, 0, 1, 0, 1], [-side, top, 0, 0, 1, 0, 1]);
      writeShared(builder, corners, triangles, C(color));
    });
    within(into, of, own, builder => {
      const [corners, triangles] = [[], []],
        floor = Math.max(up, 0.012), // over what lies on the floor it stands on
        backOf = s => front - Math.sqrt(Math.max(0, 1 - s * s)) * hollow;
      for (const s of across) {
        const [x, z] = [s * half, backOf(s)],
          long = Math.hypot(s, 1);
        // its wall, then its head from the wall out to the arch
        corners.push(
          [x, up, z, -s / long, 0, 1 / long, 0.72],
          [x, headOf(s), z, -s / long, -0.2, 1 / long, 0.86],
          [x, headOf(s), z, 0, -1, 0, 0.55],
          [x, headOf(s), front, 0, -1, 0, 0.7],
          [x, floor, z, 0, 1, 0, 0.7],
          [x, floor, front, 0, 1, 0, 0.95],
        );
      }
      for (let i = 0; i < steps; i++) {
        const [a, b] = [i * 6, i * 6 + 6];
        triangles.push(a, b, b + 1, a, b + 1, a + 1, a + 2, b + 2, b + 3, a + 2, b + 3, a + 3, a + 5, b + 5, b + 4, a + 5, b + 4, a + 4);
      }
      writeShared(builder, corners, triangles, C(inner));
    });
    if (trim)
      within(into, 'polished', own, builder => {
        const over = front + 0.004,
          away = 1 + trim / 2 / half,
          line = [[-half * away, up], ...across.map(s => [s * half * away, headOf(s) + trim / 2]), [half * away, up]],
          [x, y] = [side - trim, top - trim];
        paintedLine(builder, line, { wide: trim, over }, C(band));
        paintedLine(
          builder,
          [
            [-x, 0],
            [-x, y],
            [x, y],
            [x, 0],
          ],
          { wide: trim * 0.7, over },
          C(band),
        );
      });
    return {
      floor: standAt(own, [0, up, front - hollow * 0.45], wide * 0.7, hollow, { high }),
      face: standAt(own, [0, top - margin / 2, front], side * 2, undefined, { high: margin }),
    };
  },
);

/** Steps that go up to a place to speak from, between two solid sides with a rail, the climb towards -z. Joints: `stand`, the place above; `foot`. */
export const speakingSteps = definePart(
  'speakingSteps',
  {
    steps: [7, 1, 40],
    wide: [0.8, 0.3, 4, 'm'],
    rise: [0.2, 0.08, 0.4, 'm'],
    going: [0.27, 0.12, 0.8, 'm'],
    stand: [0.75, 0.2, 4, 'm'], // the depth of the place above
    rail: [0.75, 0, 1.6, 'm'], // the height of its sides over the steps
    back: [1.5, 0, 5, 'm'], // the panel behind whoever speaks, over the place; 0 for none
    ...WOODEN,
    wood: [0x9a6d3e],
  },
  (into, own) => {
    const { steps, wide, rise, going, stand, rail, back, wood, detail } = own,
      high = steps * rise,
      long = (steps - 1) * going,
      front = (long + stand) / 2;
    within(into, 'wood', own, builder => {
      const { board, chance } = joinersBench(builder, own, wood);
      for (let i = 0; i < steps; i++) {
        const last = i === steps - 1,
          [near, far] = [front - i * going, last ? front - long - stand : front - (i + 1) * going];
        board(
          [-wide / 2, (i + 1) * rise - 0.015, (near + far) / 2 + 0.01],
          [wide / 2, (i + 1) * rise - 0.015, (near + far) / 2 + 0.01],
          near - far + 0.02,
          0.03,
        );
        board([-wide / 2, (i + 0.5) * rise - 0.015, near - 0.012], [wide / 2, (i + 0.5) * rise - 0.015, near - 0.012], rise - 0.03, 0.02, {
          across: [0, 1, 0],
          tone: 0.82,
        });
      }
      // each side is boards on end, their heads cut to the slope
      for (const side of [-1, 1]) {
        const x = side * (wide / 2 + 0.02),
          full = long + stand,
          count = detail ? Math.max(3, Math.ceil(steps / 3)) : Math.max(4, Math.round(full / 0.14)),
          headAt = z => Math.min(high, rise + ((front - z) / going) * rise) + rail;
        for (let i = 0; i < count; i++) {
          const z = front - ((i + 0.5) * full) / count;
          board([x, 0, z], [x, headAt(z + full / count / 2) - 0.02, z], full / count - 0.002, 0.03, {
            across: [0, 0, 1],
            tone: 0.95 + 0.1 * chance(),
          });
        }
        const turnAt = front - long;
        board([x, headAt(front), front + 0.01], [x, high + rail, turnAt], 0.065, 0.05, {});
        board([x, high + rail, turnAt], [x, high + rail, front - full], 0.065, 0.05, {});
        board([x, 0, front + 0.02], [x, headAt(front) + 0.08, front + 0.02], 0.075, 0.075);
      }
      const z = front - long - stand - 0.015;
      board([0, 0, z], [0, high + Math.max(rail, back), z], wide + 0.08, 0.03);
      if (back) board([-wide / 2 - 0.09, high + back, z + 0.03], [wide / 2 + 0.09, high + back, z + 0.03], 0.14, 0.05, {});
    });
    return { stand: standAt(own, [0, high, front - long - stand / 2], wide, stand), foot: standAt(own, [0, 0, front + 0.3], wide) };
  },
);
