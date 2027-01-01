/**
 * What is painted on a road besides lines: arrows, humps in two colours, a bay for the disabled with its wheelchair, green bays for electric cars, a hatched
 * corner where nobody may stop. Each is told where it lies
 * and which way it is read, and is given as areas for a laid ground. Worker-safe.
 *
 * ```js
 * import { roadArrow, roadHump, disabledBay, chargingBays, hatchedCorner, wheelchairStrokes } from 'roamwright/geometry/ground/road-symbols.js';
 *
 * const symbol = wheelchairStrokes(); // wheel, seat, arm and head
 * const areas = [
 *   ...roadArrow({ at: [0, 20], way: [0, -1] }), // straight on
 *   ...roadArrow({ at: [3, 20], way: [0, -1], turn: 1 }), // to the right
 *   ...roadHump({ from: [-3.5, 0], to: [3.5, 0] }), // rows of dashes from kerb to kerb
 *   ...roadHump({ from: [-3.5, -30], to: [3.5, -30], form: 'stripes', deep: 4 }), // a table with stripes along the way one drives
 *   ...disabledBay({ x: 10, z: 0, way: [0, 1] }),
 *   ...chargingBays({ from: [20, 0], to: [20, 10], count: 4 }), // side by side, each with a plug
 *   ...hatchedCorner({ points: [[12.5, -2.5], [12.5, 2.5], [14, 2.5], [14, -2.5]] }),
 * ];
 * ```
 *
 * @level part
 * @need an arrow on a road, a speed hump's paint, a disabled parking bay, bays for charging electric cars, yellow hatching
 * @module
 */
import { ROAD_MARK, markSeed, roadMarks } from './road-marks.js';

/** The paints a road is marked with, sRGB: white for its lanes, yellow where nobody may stop, blue for a bay kept for the disabled. Any `colour` here may be given another. */
export const ROAD_PAINT = Object.freeze({ white: ROAD_MARK.colour, yellow: 0xd0a53c, blue: 0x2f5f9e });

/**
 * What each of these takes besides its own: how the paint looks and lies.
 * @typedef {object} PaintLook
 * @property {number} [colour] sRGB. @property {number} [wear] 0 to 1. @property {number} [under] How bright the road under it is ({@link geometry/ground/road-marks!ROAD_MARK | ROAD_MARK}). @property {number} [rise] How much higher than the land the road lies, metres.
 */

// Points told along (`on`, the way it is read) and to the right of it, about a place.
const about =
  ([x, z], [wx, wz]) =>
  (right, on) => [x - wz * right + wx * on, z + wx * right + wz * on];

/**
 * An arrow as it is painted in a lane, long and narrow, for it is read from far and low.
 *
 * @param {{ at: number[], way: number[], turn?: -1 | 0 | 1, long?: number, wide?: number } & PaintLook} o `at` its middle and `way` where it points, one long; `turn` to the left, straight on or to the right; `long` metres, `wide` its head's breadth.
 * @returns {object[]} Areas for `layGround`.
 */
export function roadArrow({ at, way, turn = 0, long = 2.6, wide = 0.7, ...look }) {
  const put = about(at, way),
    [half, shaft, head] = [long / 2, wide * 0.2, long * 0.38],
    { surface, colour, wear, under, rise } = { ...ROAD_MARK, ...look },
    area = points => ({
      surface,
      colour,
      wear,
      rise,
      group: 'marks',
      edge: false,
      seed: under !== undefined ? markSeed(under) : 0,
      points,
    });
  if (!turn) return [area([put(-shaft, -half), put(shaft, -half), put(shaft, half - head), put(wide / 2, half - head), put(0, half), put(-wide / 2, half - head), put(-shaft, half - head)])]; // prettier-ignore
  const side = right => right * turn,
    points = [[-shaft, -half], [shaft, -half], [shaft, half * 0.3], [wide * 0.55, half * 0.3], [wide * 0.55, half * 0.02], [wide * 1.25, half * 0.48], [wide * 0.55, half * 0.94], [wide * 0.55, half * 0.66], [-shaft, half * 0.66]]; // prettier-ignore
  return [area((turn > 0 ? points : [...points].reverse()).map(([right, on]) => put(side(right), on)))];
}

/**
 * The paint of a hump: `rows` of dashes by turns in two colours, or stripes along the way one drives.
 *
 * @param {{ from: number[], to: number[], form?: 'dashes' | 'stripes', deep?: number, rows?: number, colours?: number[] } & PaintLook} o `from` one kerb `to` the other; `deep` metres along the road.
 * @returns {object[]}
 */
export function roadHump({ from, to, form = 'dashes', deep = 2.2, rows = 4, colours = [ROAD_PAINT.white, ROAD_PAINT.yellow], ...look }) {
  if (form === 'stripes')
    return roadMarks([{ colour: colours.at(-1), ...look, line: [from, to], bars: { long: deep, wide: 0.32, gap: 0.55 } }]);
  const each = deep / rows,
    DASH = 0.95; // metres
  return Array.from({ length: rows }, (_, row) => row).flatMap(row =>
    [0, 1].flatMap(turn =>
      roadMarks([
        {
          ...{ ...look, line: [from, to], at: [(row - (rows - 1) / 2) * each], width: each * 0.72 },
          ...{ colour: colours[(row + turn) % 2], dash: [DASH, DASH + 0.2], ends: [0.1 + turn * (DASH + 0.1), 0.1] },
        },
      ]),
    ),
  );
}

/**
 * The wheelchair on a bay and on its upright sign. The head is one short broad stroke.
 * @returns {{points: number[][], width: number, dot?: number[]}[]} Lines in metres to the right and up as one reads the symbol. A dot gives its centre where a round pen can be used.
 */
export function wheelchairStrokes() {
  const ring = Array.from({ length: 17 }, (_, i) => {
      const turn = -0.35 * Math.PI + (i / 16) * 1.45 * Math.PI;
      return [-Math.sin(turn) * 0.4 + 0.02, -Math.cos(turn) * 0.4 - 0.3];
    }),
    chair = [ring, [[-0.06, 0.55], [-0.02, -0.02], [0.34, -0.04], [0.5, -0.52], [0.64, -0.48]], [[-0.04, 0.26], [0.26, 0.26]]]; // prettier-ignore
  return [...chair.map(points => ({points, width:0.12})), { points: [[-0.06, 0.66], [-0.06, 0.88]], width:0.22, dot: [-0.06, 0.77] }]; // prettier-ignore
}

/**
 * A bay kept for the disabled: blue, with a border and a wheelchair on it.
 *
 * @param {{ x: number, z: number, way: number[], bay?: number[], colour?: number, borderColour?: number, signColour?: number } & Omit<PaintLook, 'colour'>} o Its middle, `way` how one drives into it, `bay` its breadth and depth.
 * @returns {object[]}
 */
export function disabledBay({
  x,
  z,
  way,
  bay: [wide, deep] = [2.5, 5],
  colour = ROAD_PAINT.blue,
  borderColour = 0xe6d9a0,
  signColour = ROAD_PAINT.white,
  ...look
}) {
  const put = about([x, z], way),
    [u, v] = [wide / 2 - 0.12, deep / 2 - 0.15],
    line = (points, width, own) => ({ ...look, least: 0, colour: own, line: points.map(([right, on]) => put(right, on)), width });
  return roadMarks([
    { ...look, colour, line: [put(0, -v), put(0, v)], width: 2 * u },
    line([[-u, -v], [-u, v], [u, v], [u, -v], [-u, -v]], 0.1, borderColour), // prettier-ignore
    ...wheelchairStrokes().map(({ points, width }) => line(points, width, signColour)),
  ]);
}

/**
 * Slanting lines within an outline, and the outline's own: where nobody may stop.
 *
 * @param {{ points: number[][], every?: number, width?: number, slant?: number } & PaintLook} o `points` a convex outline; `every` metres from one line to the next, `slant` their turn from its first side, radians; `colour` as in {@link ROAD_PAINT}.
 * @returns {object[]}
 */
export function hatchedCorner({ points, every = 0.8, width = 0.12, slant = Math.PI / 4, colour = ROAD_PAINT.yellow, ...look }) {
  const [a, b] = points,
    turn = Math.atan2(b[1] - a[1], b[0] - a[0]) + slant,
    [ux, uz] = [Math.cos(turn), Math.sin(turn)],
    across = points.map(([x, z]) => z * ux - x * uz),
    rows = [{ line: [...points, points[0]] }];
  for (let at = Math.min(...across) + every / 2; at < Math.max(...across); at += every) {
    const cuts = points.flatMap((from, i) => {
      const to = points[(i + 1) % points.length],
        [p, q] = [across[i] - at, across[(i + 1) % points.length] - at];
      if (p > 0 === q > 0) return [];
      const share = p / (p - q);
      return [[from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]];
    });
    if (cuts.length === 2 && Math.hypot(cuts[1][0] - cuts[0][0], cuts[1][1] - cuts[0][1]) > 0.3) rows.push({ line: cuts });
  }
  return roadMarks(rows.map(row => ({ ...look, ...row, colour, width })));
}

/**
 * Bays for electric cars, side by side: each a field of colour between white lines, with a plug drawn in it.
 *
 * @param {{ from: number[], to: number[], count?: number, long?: number, field?: number } & PaintLook} o `from` and `to` the ends of the line the cars' noses stand at, the bays on its right; `count` of them share it, each `long` metres; `field` the colour between the lines, sRGB, and `colour` that of lines and plug.
 * @returns {object[]} Areas for `layGround`.
 */
export function chargingBays({ from, to, count = 1, long = 4.5, field = 0xc3d2b8, ...look }) {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]],
    length = Math.hypot(dx, dz),
    wide = length / count,
    put = about(from, [dx / length, dz / length]),
    { surface, wear, rise } = { ...ROAD_MARK, ...look },
    stroke = (a, b, width) => ({ ...look, line: [put(...a), put(...b)], width }),
    each = [...Array(count).keys()],
    [prongs, body, lead, end] = [0.28, 0.35, 0.53, 0.72].map(share => share * long); // the plug, from the bay's head to its open side
  return [
    ...each.map(i => ({
      ...{ surface, rise, group: 'marks', edge: false, colour: field, wear: wear + 0.06 },
      points: [[0, i * wide + 0.05], [long, i * wide + 0.05], [long, (i + 1) * wide - 0.05], [0, (i + 1) * wide - 0.05]].map(p => put(...p)), // prettier-ignore
    })),
    ...roadMarks([
      ...[...each, count].map(i => stroke([0, i * wide], [long, i * wide], 0.1)),
      ...each.flatMap(i => {
        const on = (i + 0.5) * wide;
        return [stroke([body, on], [lead, on], 0.42), stroke([lead, on], [end, on], 0.09), ...[-0.12, 0.12].map(off => stroke([prongs, on + off], [body, on + off], 0.07))]; // prettier-ignore
      }),
    ]),
  ];
}
