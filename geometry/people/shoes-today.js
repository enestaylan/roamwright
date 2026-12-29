/**
 * Shoes of today: an upper drawn over the foot from toe to heel, a sole with a wall and a tread that stand on the ground, and for a boot
 * the shaft up the ankle. Built by a few numbers for each kind, so that nobody walks in a sock of leather.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { SHIN_L, SHIN_R } from '../bodies/figure-bones.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { addSheet } from './laid-sheet.js';
import { PART } from './sewn-lines.js';

const HEEL = -0.082, // metres behind the leg's middle that a foot ends, and before it
  TOE = 0.212,
  TURN = 0.045, // how far a foot's toes point outward, as a share of its length
  UNDER = 0.0035, // how much further out the sole goes than the upper
  FREE = 32000;

/**
 * The kinds of shoe, by name. `sole` how thick it is at the ball and `heel` at the heel, `top` how high the upper goes behind, `instep` over the
 * foot, `toe` how high its cap is, `broad` how many times a foot's breadth it is, `point` how pointed (2 round), `laced` whether laces are drawn on it, `laces` how
 * many crossed ones lie over it as cords of their own (in `laceColour`, linear), `shaft` how high a boot goes. Metres.
 */
export const SHOES_TODAY = Object.freeze({
  sneaker: { sole: 0.024, heel: 0.03, top: 0.088, instep: 0.088, toe: 0.05, broad: 1.06, point: 2.5, laced: 1, pale: true, cloth: 'linen' },
  runner: {
    sole: 0.02,
    heel: 0.031,
    top: 0.084,
    instep: 0.093,
    toe: 0.045,
    broad: 0.98,
    point: 2.25,
    laced: 0,
    laces: 5,
    pale: true,
    cloth: 'linen',
  },
  oxford: { sole: 0.009, heel: 0.024, top: 0.078, instep: 0.08, toe: 0.043, broad: 0.98, point: 2, laced: 1, cloth: 'leather' },
  loafer: { sole: 0.009, heel: 0.018, top: 0.07, instep: 0.068, toe: 0.041, broad: 0.98, point: 2.1, laced: 0, cloth: 'leather' },
  boot: { sole: 0.016, heel: 0.03, top: 0.1, instep: 0.096, toe: 0.054, broad: 1.06, point: 2.5, laced: 1, shaft: 0.165, cloth: 'leather' },
  flat: { sole: 0.006, heel: 0.012, top: 0.066, instep: 0.07, toe: 0.05, broad: 0.93, point: 2.1, laced: 0, cloth: 'leather' },
});

// Half a foot's breadth on each side of its line at a share of its length from heel to toe: outer, inner.
function halves(t) {
  const ball = Math.exp(-(((t - 0.68) / 0.24) ** 2)),
    waist = Math.exp(-(((t - 0.42) / 0.14) ** 2));
  return [0.034 + 0.014 * ball - 0.002 * waist, 0.033 + 0.0125 * ball - 0.006 * waist];
}
// How much of its breadth is left near either end, which are round.
const ends = (t, point) => Math.min(1 - clamp(1 - t / 0.16, 0, 1) ** 2.4, 1 - clamp((t - 0.76) / 0.24, 0, 1) ** point) ** (1 / point);

const LACE = { from: 0.4, to: 0.66, reach: 0.62, half: 0.0021, high: 0.0024, across: 10, colour: [0.05, 0.05, 0.055] }; // between which shares of a foot's length
//   the laces run, how far to either side of the instep's middle (radians), half a cord's breadth and how far it stands out (metres), the pieces one is drawn in

// Lays crossed laces over an upper: each runs from an eyelet of the one side to the next one up of the other, and a pair of them crosses on the tongue.
function laceUp({ body, build, follows, tag }, upperAt, { laces, laceColour = LACE.colour }) {
  const step = (LACE.to - LACE.from) / laces;
  for (let n = 0; n < laces; n++)
    for (const way of [-1, 1]) {
      const rows = Array.from({ length: LACE.across + 1 }, (_, i) => {
        const v = i / LACE.across,
          t = LACE.to - (n + v * 0.9) * step,
          a = Math.PI / 2 + way * lerp(-LACE.reach, LACE.reach, v),
          lifted = Math.sin(Math.PI * v) ** 0.5 * LACE.high + (way > 0 ? 0.0009 : 0);
        return [-1, -0.5, 0.5, 1].map(k => {
          const [x, y, z] = upperAt(t, a);
          return [x, y + (Math.abs(k) < 1 ? lifted : -0.0008), z + k * LACE.half * 1.25];
        });
      });
      if (way < 0) rows.reverse();
      addSheet(body, build, {
        rows,
        follows,
        colour: () => laceColour,
        tag,
        lines: () => [FREE, FREE, FREE, FREE],
        cut: [0, PART.shoe, 0, 0],
      });
    }
}

/**
 * Puts a pair of shoes on someone.
 *
 * @param {object} on What a pattern's `lay` is given (person-dress.js).
 * @param {import('../builder/builder.js').GB} on.body The figure's builder.
 * @param {object} on.build The wearer's build.
 * @param {object} on.clothing What the look says of them: `kind` (`SHOES_TODAY`), and any of the kind's numbers to have otherwise.
 * @param {boolean} on.far Whether they are seen from afar only.
 * @param {number[]} on.colour Their linear colour.
 */
export function addShoes({ body, build, clothing, far, colour }) {
  const kind = { ...SHOES_TODAY[clothing.kind ?? 'sneaker'], ...clothing },
    soleColour = clothing.soleColour ?? (kind.pale ? [0.74, 0.73, 0.69] : colour.map(c => c * 0.4)),
    long = far ? 7 : 18,
    round = far ? 5 : 13,
    tag = garmentTag(0.2, KIND[kind.cloth]);
  for (const side of [-1, 1]) {
    const bone = side < 0 ? SHIN_L : SHIN_R,
      follows = () => [bone, 1],
      middle = t => side * (build.lx + TURN * (t - 0.25) * (TOE - HEEL)),
      ground = t => lerp(kind.heel, kind.sole, sstep(0.3, 0.5, t)) + 0.012 * sstep(0.8, 1, t), // the sole under it, and the toes' spring
      place = t => lerp(HEEL, TOE, t),
      // to either side of the foot's line: the outer half on the side away from the other foot
      half = (t, across) => halves(t)[across * side > 0 ? 0 : 1] * kind.broad * Math.max(0.02, ends(t, kind.point)),
      high = t => {
        const back = lerp(kind.top * 0.96, kind.top, sstep(0, 0.12, t)),
          over = lerp(back, kind.instep, sstep(0.2, 0.42, t));
        return lerp(over, kind.toe, sstep(0.42, 0.8, t)) * Math.max(0.06, 1 - clamp((t - 0.84) / 0.16, 0, 1) ** 2.6) + ground(t) - 0.02;
      };
    // a place of the upper: along the foot, and round it from the one side over the instep to the other
    const upperAt = (t, a) => {
      const low = ground(t) - 0.002,
        up = Math.max(0.004, high(t) - low),
        [c, s] = [Math.cos(a), Math.sin(a)],
        square = lerp(0.8, 0.62, sstep(0.75, 0.4, t));
      return [middle(t) + Math.sign(c) * Math.abs(c) ** square * half(t, c), low + up * Math.max(0, s) ** 0.86, place(t)];
    };
    const rows = [];
    // closer together toward the ends, where it is round
    for (let i = 0; i <= long; i++)
      rows.push(Array.from({ length: round + 1 }, (_, j) => upperAt(0.5 + 0.5 * Math.cos((Math.PI * i) / long), (Math.PI * j) / round)));
    if (kind.laces && !far) laceUp({ body, build, follows, tag }, upperAt, kind);
    addSheet(body, build, {
      rows,
      follows,
      colour: (_i, j) => colour.map(c => c * lerp(0.72, 1, Math.max(0, Math.sin((Math.PI * j) / round)) ** 0.5)),
      tag,
      lines: (i, j) => {
        const [x, y, z] = rows[i][j];
        return [(y - rows[i][0][1]) * 1000, FREE, (x - middle((z - HEEL) / (TOE - HEEL))) * 1000, z * 1000].map(Math.round);
      },
      cut: [kind.laced, PART.shoe, 0, 0],
    });
    // the sole's wall, round the foot's outline
    const outline = [],
      count = far ? 10 : 30;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2,
        t = 0.5 + 0.5 * Math.cos(a),
        s = Math.sin(a),
        x = middle(t) + Math.sign(s) * half(t, s) * Math.min(1, Math.abs(s) * 9);
      outline.push({ x, z: place(t), t, way: [s, Math.cos(a)] });
    }
    const wall = outline.map(({ x, z, t, way }) => {
      const bottom =
          0.0005 + 0.011 * sstep(0.84, 1, t) + (kind.heel - kind.sole > 0.008 ? 0.004 * sstep(0.3, 0.34, t) * sstep(0.62, 0.5, t) : 0),
        upper = ground(t) + 0.001;
      return [
        [-0.003, bottom],
        [UNDER, bottom + 0.002],
        [UNDER, upper],
        [-0.002, upper + 0.0025],
      ].map(([out, y]) => [x + way[0] * out, y, z + way[1] * out]);
    });
    addSheet(body, build, {
      rows: wall,
      round: true,
      follows,
      colour: (_i, j) => soleColour.map(c => c * (j ? 1 : 0.5)),
      tag: garmentTag(0.2, KIND.leather),
      lines: (i, j) => [Math.round(wall[i][j][1] * 1000), FREE, FREE, Math.round(wall[i][j][2] * 1000)],
      cut: [0, PART.sole, 0, 0],
    });
    if (!kind.shaft) continue;
    const turns = far ? 8 : 18,
      shaft = Array.from({ length: turns }, (_, k) => {
        const a = (k / turns) * Math.PI * 2;
        return Array.from({ length: far ? 3 : 7 }, (_v, j) => {
          const v = j / (far ? 2 : 6),
            r = lerp(0.05, 0.047, v) + 0.0015 * Math.sin(v * 13 + 2 * Math.cos(a));
          return [side * build.lx + Math.sin(a) * r * 0.92, lerp(0.055, kind.shaft, v), -0.012 + Math.cos(a) * r * 1.12 + 0.012 * (1 - v)];
        });
      });
    addSheet(body, build, {
      rows: shaft,
      round: true,
      follows,
      colour: () => colour,
      tag,
      lines: (i, j) => [
        Math.round((kind.shaft - shaft[i][j][1]) * 1000),
        FREE,
        Math.round((shaft[i][j][0] - side * build.lx) * 1000),
        Math.round(shaft[i][j][2] * 1000),
      ],
      cut: [0, PART.shoe, 0, 0],
    });
  }
}
