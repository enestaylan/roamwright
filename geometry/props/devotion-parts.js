/**
 * What a hall of prayer or of assembly is fitted with: a carpet woven in rows, one for each line of people, a niche in the wall that all look towards, high
 * steps to speak from.
 *
 * ```js
 * import { rowedCarpet, speakingSteps, wallNiche } from 'roamwright/geometry/props/devotion-parts.js';
 *
 * rowedCarpet(into, { wide: 12, deep: 9.6, each: 1.2, places: 0.6 }); // rows with a place woven for each who stands there
 * rowedCarpet(into, { wide: 2, deep: 8, each: 8, places: 0, border: 0.18 }); // a runner down a corridor
 * rowedCarpet(into, { wide: 14.5, deep: 20.8, aslant: 0.33 }); // wall to wall in a house that was not built the way its people face
 * wallNiche(into, { wide: 1.1, high: 2.5, arch: 'pointed' });
 * wallNiche(into, { wide: 0.6, high: 1.2, up: 0.9, arch: 'round', of: 'stone' }); // for a statue or a lamp
 * wallNiche(into, { wide: 1.3, aslant: 0.33 }); // on a wall that does not lie the way its people face
 * speakingSteps(into, { steps: 7 });
 * ```
 *
 * @level part
 * @need a prayer room or a hall of assembly: a rowed carpet, a niche, steps to speak from
 * @module
 */
import { clipTo } from '../../math/plane/polygon-cut.js';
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

/** The ends of the line at `d` along the rows' way that lie within a rectangle, as shares of metres along it; null where it passes beside. */
function spanWithin(turned, d, halfWide, halfDeep) {
  const [ax, az] = turned(0, d),
    [bx, bz] = turned(1, d);
  let [from, to] = [-Infinity, Infinity];
  for (const [start, step, half] of [
    [ax, bx - ax, halfWide],
    [az, bz - az, halfDeep],
  ]) {
    // prettier-ignore
    if (Math.abs(step) < 1e-9) {
      if (Math.abs(start) > half) return null;
      continue;
    }
    const ends = [(-half - start) / step, (half - start) / step];
    from = Math.max(from, Math.min(...ends));
    to = Math.min(to, Math.max(...ends));
  }
  return to > from ? [from, to] : null;
}

/** A carpet laid wall to wall in rows across it, the first at -z. Joints: `rows`, the middle of each, looking the way its people do: to -z, or `aslant` of it. */
export const rowedCarpet = definePart(
  'rowedCarpet',
  {
    wide: [8, 0.4, 80, 'm'],
    deep: [6, 0.4, 80, 'm'],
    each: [1.2, 0.3, 40, 'm'], // the depth of a row
    aslant: [0, -1.5, 1.5], // radians the rows are turned within the carpet's own edges, as a joint's turn goes
    places: [0, 0, 4, 'm'], // the breadth of the place woven for one; 0 for plain rows
    band: [0.1, 0, 1, 'm'], // the stripe between two rows
    border: [0, 0, 1, 'm'], // the stripe round all of it
    thick: [0.012, 0.002, 0.08, 'm'],
    cloth: [0x7b2a2c],
    stripe: [0xc9a768],
    figure: [0x8f3a37], // the places' own color
  },
  (into, own) => {
    const { wide, deep, each, aslant, places, band, border, thick, cloth, stripe, figure, detail } = own,
      [sin, cos] = [Math.sin(aslant), Math.cos(aslant)],
      // from the rows' own frame, x along a row, to the carpet's
      turned = (x, z) => [x * cos + z * sin, z * cos - x * sin],
      reach = deep * cos + wide * Math.abs(sin), // of all rows together, and
      long = wide * cos + deep * Math.abs(sin), // of the longest there could be
      rows = Math.max(1, Math.round(reach / each)),
      row = reach / rows,
      middleOf = i => -reach / 2 + (i + 0.5) * row,
      count = places ? Math.max(1, Math.floor((long - border * 2) / places)) : 0,
      [x1, z1] = [wide / 2 - border, deep / 2 - border],
      field = [[-x1, z1], [x1, z1], [x1, -z1], [-x1, -z1]]; // prettier-ignore
    within(into, 'cloth', own, builder => {
      builder.box(0, 0, 0, wide, thick, deep, C(cloth));
      const over = thick + 0.0015,
        color = C(stripe),
        sheet = (points, y, tint) =>
          writeShared(
            builder,
            points.map(([x, z]) => [x, y, z, 0, 1, 0, 1]),
            points.slice(2).flatMap((_, n) => [0, n + 1, n + 2]),
            tint,
          );
      if (band)
        for (let i = 1; i < rows; i++) {
          const z = i * row - reach / 2,
            across = [[-long, z + band / 2], [long, z + band / 2], [long, z - band / 2], [-long, z - band / 2]], // prettier-ignore
            seen = clipTo(
              across.map(point => turned(...point)),
              field,
            );
          if (seen.length) sheet(seen, over, color);
        }
      if (border) {
        const [x, z] = [(wide - border) / 2, (deep - border) / 2],
          round = [[-x, -z], [x, -z], [x, z], [-x, z]]; // prettier-ignore
        paintedLine(builder, round, { lies: true, over, wide: border, closed: true }, color);
      }
      if (!count || detail > 1) return;
      const [half, back, front] = [places * 0.4, row / 2 - band / 2 - 0.05, -row / 2 + band / 2 + 0.05],
        spring = front + half * 0.9,
        outline = [
          [half, back],
          [half, spring],
          ...(detail ? [0] : [0.6, 0, -0.6]).map(s => [s * half, spring - ARCHES.pointed(Math.abs(s)) * half * 0.8]),
          [-half, spring],
          [-half, back],
        ],
        isWhole = points => points.every(([x, z]) => Math.abs(x) <= x1 && Math.abs(z) <= z1);
      for (let i = 0; i < rows; i++)
        for (let k = 0; k < count; k++) {
          const at = outline.map(([a, b]) => turned((k - (count - 1) / 2) * places + a, middleOf(i) + b));
          if (aslant && !isWhole(at)) continue; // the walls cut through it: plain cloth there
          sheet(at, over - 0.0007, C(figure));
          if (!detail) paintedLine(builder, at, { lies: true, over, wide: 0.018, closed: true }, color);
        }
    });
    return {
      rows: Array.from({ length: rows }, (_, i) => {
        const span = spanWithin(turned, middleOf(i), wide / 2, deep / 2);
        if (!span) return null;
        const [x, z] = turned((span[0] + span[1]) / 2, middleOf(i));
        return standAt(own, [x, thick, z], span[1] - span[0], row, { turn: Math.PI + aslant });
      }).filter(Boolean),
    };
  },
);

/**
 * A niche hollowed into a slab that stands before a wall, its hollow half a round, under an arch. The wall is behind it, whichever way its face is turned: `aslant`
 * leaves no gap there. Joints: `floor` of the hollow, `face`.
 */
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
    aslant: [0, -1.2, 1.2], // radians its face is turned from the wall's, as a joint's turn goes
    trim: [0.05, 0, 0.6, 'm'], // the band round the arch and the slab; 0 for none
    of: ['polished'], // tiled; 'stone', 'wood'
    color: [0xe4ddcc],
    inner: [0x2d6a78],
    band: [0xb08d4e],
  },
  (into, told) => {
    const { wide, high, hollow, arch, up, margin, trim, of, color, inner, band, aslant, detail } = told,
      side = wide / 2 + margin,
      // turned, it stands out until the nearer of its two back corners is at the wall
      out = side * Math.sin(Math.abs(aslant)),
      own = aslant ? { ...told, at: standAt(told, [0, 0, out], 0, 0, { turn: aslant }).at } : told,
      wallAt = x => (aslant ? (x * Math.sin(aslant) - out) / Math.cos(aslant) : 0), // where the wall is behind it, in the face's own frame
      shape = ARCHES[arch];
    if (!shape) throw new Error(`A niche's arch is ${Object.keys(ARCHES).join(', ')}, not "${arch}".`);
    const front = own.slab ?? hollow + 0.05,
      half = wide / 2,
      crown = shape(0) * half,
      spring = up + high - crown,
      steps = detail ? 8 : 18,
      top = up + high + margin,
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
            [x, 0, way > 0 ? front : wallAt(x), way, 0, 0, 0.85],
            [x, 0, way > 0 ? wallAt(x) : front, way, 0, 0, 0.85],
            [x, top, way > 0 ? wallAt(x) : front, way, 0, 0, 0.95],
            [x, top, way > 0 ? front : wallAt(x), way, 0, 0, 0.95],
          ];
        four(...edge);
      }
      four(
        [-side, top, front, 0, 1, 0, 1],
        [side, top, front, 0, 1, 0, 1],
        [side, top, wallAt(side), 0, 1, 0, 1],
        [-side, top, wallAt(-side), 0, 1, 0, 1],
      );
      writeShared(builder, corners, triangles, C(color));
    });
    within(into, of, own, builder => {
      const [corners, triangles] = [[], []],
        floor = Math.max(up, 0.02), // over the carpet that lies before it, stripes and all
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
