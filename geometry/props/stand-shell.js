/**
 * What carries a raked stand of concrete and closes it: a parapet before the first row with a cap on it, a cheek beside each end with a rail, the smooth
 * slab one sees from below, and pairs of raking piers, padded where people play or walk between them. Under the high end of the rows is room to use.
 *
 * ```js
 * import { raisedRows } from 'roamwright/geometry/props/raised-rows.js';
 * import { shellPlan, standShell } from 'roamwright/geometry/props/stand-shell.js';
 *
 * const told = { wide: 26, rows: 9, deep: 0.85, rise: 0.42, base: 0.8 };
 * raisedRows(into, { ...told, open: 'shell' }); // the treads and risers alone
 * standShell(into, { ...told, piers: 4, pad: 0xa02a30 });
 * const { underAt } = shellPlan(told); // how high the slab hangs over the floor, for whoever walks under it
 * ```
 *
 * @level part
 * @need a concrete stand with room under it: its slab, parapet, cheeks, rails and raking piers
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { metalBench } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';
import { timber } from './timber.js';

const CAP = { over: 0.03, thick: 0.05 }, // metres a cap hangs over its wall, and its own thickness
  POSTS = 1.3, // metres from one post of a rail to the next
  PAD = 0.07; // metres of a pad

const minus = (a, b) => a.map((value, k) => value - b[k]);

// Flat four-cornered faces, each `[corners, tone]`, counter-clockwise as one looks at it.
function faces(builder, list, color) {
  const corners = [],
    triangles = [];
  for (const [four, tone = 1] of list) {
    const at = corners.length,
      normal = unit(cross(minus(four[1], four[0]), minus(four[2], four[0])));
    for (const point of four) corners.push([...point, ...normal, tone]);
    triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  writeShared(builder, corners, triangles, color);
}

/**
 * How high the slab hangs, as numbers alone.
 *
 * @param {object} told As `standShell` takes it: `wide`, `rows`, `deep`, `rise`, `base`, `thick`.
 * @returns {{ under: (reach: number) => number, underAt: (x: number, z: number) => number, long: number, top: number }} `under` its height behind the
 *   front of the first row, `underAt` the same by place in the frame of `raisedRows`, 0 beside the stand; `long` how far the stand goes back, `top` the height of its last row.
 */
export function shellPlan({ wide = 10, rows = 8, deep = 0.95, rise = 0.3, base = 0, thick = 0.2 } = {}) {
  const long = rows * deep,
    under = reach => Math.max(0, base - rise + (rise * reach) / deep - thick);
  return {
    under,
    underAt: (x, z) => (Math.abs(x) > wide / 2 || z > 0 || -z > long ? 0 : under(-z)),
    long,
    top: base + (rows - 1) * rise,
  };
}

/**
 * The concrete round and under straight rows, with their joint and their words. Joints: `cap`, the middle of the parapet's top; `under`, the middle of the
 * open edge of the slab at the back; `bars`, what stops a walker, each with its half sizes `hx`, `hz` and what it is between, `foot` and `top`.
 */
export const standShell = definePart(
  'standShell',
  {
    wide: [10, 0.5, 200, 'm'],
    rows: [8, 1, 120],
    deep: [0.95, 0.3, 6, 'm'],
    rise: [0.3, 0, 2, 'm'],
    base: [0, 0, 20, 'm'],
    thick: [0.2, 0.05, 1.5, 'm'], // from the lowest corner of the steps straight down to the slab's smooth face
    front: [0.45, 0, 2, 'm'], // how far the parapet stands over the first row; 0 for none
    wall: [0.16, 0.05, 1, 'm'], // how thick the parapet and the cheeks are
    cap: [0xb98a52], // the timber on the parapet; null for bare concrete
    cheeks: [0.45, 0.05, 2, 'm'], // how far those beside the ends stand over the rows
    rail: [0x2c2e31], // on the cheeks; null for none
    hand: [0.42, 0.1, 1.2, 'm'], // how far over the cheek it runs
    piers: [0, 0, 60], // pairs of raking legs under the slab
    back: [0.72, 0.1, 1], // how far behind the front they stand, a share of the rows' depth
    spread: [1.5, 0, 8, 'm'], // between the two of a pair, at their heads
    leg: [0.42, 0.1, 2, 'm'], // breadth of a leg; it is two thirds as thick
    pad: [null], // the cloth of the pads on the legs; null for none
    padded: [[0.75, 2.1]], // metres over the floor between which they are
    colour: [0xb9b4a8],
    lining: [null], // of the slab from below and the legs; null, as the rest
    ...WOODEN,
  },
  (into, own) => {
    const { wide, rise, deep, base, front, wall, cap, cheeks, rail, hand, piers, spread, leg, pad, padded, colour, lining, wear, detail } =
        own,
      { under, long } = shellPlan(own),
      half = wide / 2,
      out = front ? wall : 0, // the parapet stands before the first row
      stone = C(colour),
      inner = C(lining ?? colour),
      lip = base + front,
      // the line the front edges of the treads lie on
      nose = reach => base + (rise * Math.max(0, reach)) / deep,
      flush = shellFoot(own),
      bars = [];
    within(into, 'stone', own, builder => {
      const list = [];
      if (front) {
        list.push([[[-half, 0, wall], [half, 0, wall], [half, lip, wall], [-half, lip, wall]], 0.94]); // prettier-ignore
        list.push([[[half, base, 0], [-half, base, 0], [-half, lip, 0], [half, lip, 0]], 0.9]); // prettier-ignore
        list.push([[[-half, lip, wall], [half, lip, wall], [half, lip, 0], [-half, lip, 0]]]); // prettier-ignore
      }
      for (const side of [-1, 1]) {
        const [near, far] = [side * half, side * (half + wall)],
          [head, low, tail] = [Math.max(lip, base + cheeks), base + cheeks, nose(long) + cheeks],
          wind = four => (side > 0 ? four : four.reverse());
        // level over the parapet, then up beside the rows
        for (const [from, to, a, b] of [...(out ? [[-out, 0, head, head]] : []), [0, long, low, tail]]) {
          list.push([wind([[far, 0, -from], [far, 0, -to], [far, b, -to], [far, a, -from]]), 0.95]); // prettier-ignore
          list.push([wind([[near, 0, -to], [near, 0, -from], [near, a, -from], [near, b, -to]]), 0.88]); // prettier-ignore
          list.push([wind([[near, a, -from], [far, a, -from], [far, b, -to], [near, b, -to]])]); // prettier-ignore
        }
        if (head > low + 1e-3) list.push([wind([[far, low, 0], [near, low, 0], [near, head, 0], [far, head, 0]]), 0.9]); // prettier-ignore
        list.push([wind([[near, 0, out], [far, 0, out], [far, head, out], [near, head, out]]), 0.92]); // prettier-ignore
        list.push([wind([[far, 0, -long], [near, 0, -long], [near, tail, -long], [far, tail, -long]]), 0.9]); // prettier-ignore
      }
      faces(builder, list, stone);
    });
    within(into, 'stone', own, builder => {
      // the smooth slab, from where it leaves the floor
      faces(
        builder,
        [
          [[[-half, under(long), -long], [half, under(long), -long], [half, under(flush), -flush], [-half, under(flush), -flush]], 0.86], // prettier-ignore
          // the inside of the parapet's foot, where the slab has not come down to the floor
          ...(under(flush) > 0.01 ? [[[[half, 0, -flush], [-half, 0, -flush], [-half, under(flush), -flush], [half, under(flush), -flush]], 0.7]] : []), // prettier-ignore
        ],
        inner,
      );
      for (const { foot, head, broad, thick } of legsOf(own))
        timber(builder, foot, head, { wide: broad, thick, across: [1, 0, 0], ease: detail ? 0 : 0.012, step: Infinity, tones: [0.86, 0.96] }, inner); // prettier-ignore
    });
    if (pad !== null && piers)
      within(into, 'cloth', own, builder => {
        for (const { side, foot, head, broad, thick } of legsOf(own)) {
          const run = minus(head, foot),
            along = y => foot.map((value, k) => value + (run[k] * y) / head[1]),
            shift = side * (broad / 2 + PAD / 2);
          const [from, to] = padded.map(y => along(Math.min(y, head[1] - 0.1)).map((value, k) => value + (k ? 0 : shift)));
          timber(builder, from, to, { wide: PAD, thick: thick + 0.06, across: [1, 0, 0], ease: detail ? 0 : 0.02, step: Infinity, end: 0.9 }, C(pad)); // prettier-ignore
        }
      });
    if (front && cap !== null)
      within(into, 'wood', own, builder =>
        timber(
          builder,
          [-half - wall, lip + CAP.thick / 2, wall / 2],
          [half + wall, lip + CAP.thick / 2, wall / 2],
          { wide: wall + CAP.over * 2, thick: CAP.thick, ease: detail ? 0 : 0.004 + 0.004 * wear, step: 2 },
          C(cap),
        ),
      );
    if (rail !== null)
      within(into, 'iron', own, builder => {
        const { tube } = metalBench(builder, own, rail),
          many = Math.max(1, Math.round(long / POSTS));
        for (const side of [-1, 1]) {
          const x = side * (half + wall / 2),
            on = reach => [x, nose(reach) + cheeks, -reach],
            over = (reach, up) => on(reach).map((value, k) => value + (k === 1 ? up : 0));
          tube([over(0.12, 0), over(0.12, hand), over(long - 0.06, hand), over(long - 0.06, 0)], { thick: 0.045, bend: 0.08, sunk: true });
          if (detail < 2) tube([over(0.12, hand / 2), over(long - 0.06, hand / 2)], { thick: 0.028, sunk: true });
          for (let i = 1; i < many; i++) {
            const reach = 0.12 + ((long - 0.18) * i) / many;
            tube([over(reach, 0), over(reach, hand)], { thick: 0.03, sunk: true });
          }
        }
      });
    if (front) bars.push({ ...standAt(own, [0, 0, wall / 2]), hx: half + wall, hz: wall / 2, foot: 0, top: lip });
    const pieces = Math.max(1, Math.ceil(long));
    for (const side of [-1, 1])
      for (let i = 0; i < pieces; i++) {
        const reach = ((i + 0.5) * long) / pieces;
        bars.push({
          ...standAt(own, [side * (half + wall / 2), 0, -reach]),
          ...{ hx: wall / 2, hz: long / pieces / 2, foot: 0, top: nose(reach) + cheeks + (rail === null ? 0 : hand) },
        });
      }
    for (const { foot, head, broad, thick } of legsOf(own)) {
      const wideAt = Math.min(2.1, head[1]) / head[1], // as far as a head reaches
        x = foot[0] + ((head[0] - foot[0]) * wideAt) / 2;
      bars.push({ ...standAt(own, [x, 0, foot[2]]), hx: broad / 2 + Math.abs(x - foot[0]), hz: thick / 2, foot: 0, top: head[1] });
    }
    return { cap: standAt(own, [0, lip, wall / 2], wide, wall), under: standAt(own, [0, under(long), -long], wide), bars };
  },
);

// Where the slab comes down to the floor, or the front of the first row where it never does.
const shellFoot = ({ deep, rise, base, thick }) => (rise ? Math.max(0, ((thick + rise - base) * deep) / rise) : 0);

// The raking legs: each pair starts from one foot and opens upwards along the rows.
function legsOf({ wide, piers, back, spread, leg, ...told }) {
  const { under, long } = shellPlan({ wide, ...told }),
    thick = (leg * 2) / 3,
    reach = Math.min(long - thick / 2, long * back),
    high = under(reach) + ((told.rise / told.deep) * thick) / 2, // into the slab, whose face slopes
    legs = [];
  if (high < 1) return legs;
  for (let i = 0; i < Math.round(piers); i++) {
    const x = ((i + 0.5) / Math.round(piers) - 0.5) * wide;
    for (const side of [-1, 1])
      legs.push({
        ...{ side, broad: leg, thick },
        foot: [x + (side * leg) / 2, 0, -reach],
        head: [x + (side * (leg + spread)) / 2, high, -reach],
      });
  }
  return legs;
}
