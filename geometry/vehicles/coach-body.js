/**
 * The body of a coach, a carriage or a caravan: a box of posts and rails with a floor, panels, shutters or curtains between the posts, and
 * its roof. Worker-safe.
 *
 * ```js
 * const yard = new GeometryBuilder();
 * const { top } = coachBody(yard, { long: 2.2, wide: 1.4, high: 1.4, bays: 2, tuck: 0.12 });
 * coachRoof(yard, { at: top.at, fits: top, rise: 0.2, round: true });
 * ```
 *
 * @level part
 * @need a coach body with panels, windows and a roof, to make a carriage or a caravan of my own
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { acrossAt, alongAt, beam, jointOn, sideJoint, within, woodOf } from './part-stuffs.js';

const FLOOR = 0.05, // metres: the planks one stands on
  PANEL = 0.03, // how thick a panel is
  BACKWARD = new Matrix4().makeRotationY(Math.PI),
  UPRIGHT = [0, 0, 1];

// What is between two posts and two rails, `run` its foot and its head: each draws itself with the bay's breadth `wide`.
const FILLS = {
  // a painted panel, with a gilt lozenge on it
  panel({ paint, gilt, run, wide, face, gold, out, own }) {
    beam(paint, run, [wide, PANEL], face, { side: UPRIGHT });
    const { lozenge, detail } = own;
    if (!lozenge || detail > 1) return;
    const [x, y, z] = out(0.5, PANEL * 0.7),
      half = lozenge * Math.SQRT1_2 * 0.5; // of its side, laid on the slant
    beam(
      gilt,
      [
        [x, y - half, z - half],
        [x, y + half, z + half],
      ],
      [PANEL * 0.7, lozenge],
      gold,
      { side: [1, 0, 0] },
    );
  },
  // slats across, held by a batten at each side
  shutters({ paint, run, wide, dark, face, out, own }) {
    if (own.detail > 1) return void beam(paint, run, [wide, PANEL], dark, { side: UPRIGHT });
    const slats = 6;
    for (let i = 0; i < slats; i++) {
      const [x, y, z] = out((i + 0.5) / slats, 0),
        high = (run[1][1] - run[0][1]) / slats;
      beam(paint, alongAt(x, y, wide / 2).map(moved(z)), [PANEL * 1.6, high * 0.92], i % 2 ? dark : dim(dark, 0.86));
    }
    for (const side of [-1, 1])
      beam(paint, [out(0, PANEL, side * wide * 0.4), out(1, PANEL, side * wide * 0.4)], [0.04, PANEL], face, { side: UPRIGHT });
  },
  // a dark pane in a narrow frame
  glass({ paint, gilt, run, wide, gold, out, own }) {
    beam(paint, run, [wide, PANEL * 0.6], C(own.glass), { side: UPRIGHT });
    if (own.detail > 1) return;
    for (const side of [-1, 1])
      beam(gilt, [out(0, PANEL * 0.4, side * (wide / 2 - 0.02)), out(1, PANEL * 0.4, side * (wide / 2 - 0.02))], [0.04, PANEL], gold, {
        side: UPRIGHT,
      });
  },
  // cloth or leather, drawn half aside
  curtain({ cloth, wide, out, own }) {
    const folds = own.detail ? 2 : 5,
      hide = C(own.curtain);
    for (let i = 0; i < folds; i++) {
      const z = ((i + 0.5) / folds - 1) * wide * 0.5;
      beam(
        cloth,
        [out(0.04, -PANEL * (i % 2), z), out(1, -PANEL * (i % 2), z)],
        [(wide * 0.5) / folds, 0.012],
        dim(hide, i % 2 ? 0.78 : 1),
        {
          side: UPRIGHT,
        },
      );
    }
  },
  open() {},
};
const moved =
  z =>
  ([x, y, ahead]) => [x, y, ahead + z];

/**
 * A coach's body, on the frame under it or by itself on the ground. Its sides have `bays` between their posts, and `fill` says what is in
 * them, a row for each from the floor up: `'panel'`, `'shutters'`, `'glass'`, `'curtain'` or `'open'`. The first row is `sill` of its height,
 * and the others share the rest. `tuck` draws the foot of its sides in, as a coach has it and a caravan has not; `boards` is how many
 * boards its two ends are of. `panels` are the colours of its panels in turn, where they are not that of the `paint`. Joints: `top`, on
 * which a roof lies; `floor`; `front` and `back`, at the height of the floor, looking away; `sides`, `left` and `right`, for doors, steps
 * and windows, as `wide` as it is long and as `deep` as it is high; `lamps`, high on its sides near the front.
 */
export const coachBody = definePart(
  'coachBody',
  {
    long: [null, 0.6, 14, 'm'],
    wide: [null, 0.4, 5, 'm'],
    high: [1.45, 0.4, 4, 'm'],
    bays: [3, 1, 12],
    fill: [['panel', 'shutters']],
    sill: [0.42, 0.1, 1],
    tuck: [0, 0, 0.6, 'm'],
    lozenge: [0, 0, 1, 'm'],
    post: [0.09, 0.02, 0.4, 'm'],
    gilded: [false],
    boards: [7, 1, 24],
    wood: [0x5a4632],
    paint: [0x6a2f26],
    panels: [null],
    gilt: [0xb88c50],
    glass: [0x101418],
    curtain: [0x4a3426],
  },
  (into, own) => {
    const { fits, high, bays, fill, tuck, post, detail } = own,
      long = own.long ?? fits?.deep ?? 2.6,
      wide = own.wide ?? fits?.wide ?? 1.44,
      sill = fill.length > 1 ? own.sill : 1,
      rows = fill.map((_, i) => (i ? sill + ((i - 1) / (fill.length - 1)) * (1 - sill) : 0)),
      levels = [...rows, 1].map(share => share * high),
      half = y => wide / 2 - tuck * Math.max(0, 1 - y / (sill * high)) ** 1.6,
      tone = woodOf(own.wood, own.seed),
      paintOf = woodOf(own.paint, own.seed + 1),
      gold = C(own.gilt),
      dark = dim(C(own.wood), 0.72),
      bay = (long - post) / bays;
    for (const name of fill) if (!FILLS[name]) throw new Error(`coachBody: no fill "${name}"; there are ${Object.keys(FILLS).join(', ')}`);
    within(into, own, ['wood', 'paint', 'gilt', 'cloth'], (timber, paint, gilt, cloth) => {
      beam(timber, alongAt(0, FLOOR / 2, long / 2), [2 * half(0), FLOOR], dim(tone(), 0.8));
      for (const side of [-1, 1]) {
        // the posts, bent in at the foot where the body is
        for (let i = 0; i <= bays; i++) {
          const z = i * bay - (long - post) / 2,
            color = own.gilded ? gold : dim(tone(), 0.8),
            builder = own.gilded ? gilt : timber,
            bends = tuck ? [0, sill * high * 0.45, sill * high, high] : [0, high];
          for (let k = 1; k < bends.length; k++)
            beam(
              builder,
              bends.slice(k - 1, k + 1).map(y => [side * half(y), y, z]),
              [post, post * 0.7],
              color,
              { side: UPRIGHT },
            );
        }
        for (const y of levels)
          beam(gilt, alongAt(side * (half(y) + PANEL), Math.max(0.03, y - 0.03), long / 2), [PANEL * 1.2, 0.06], gold);
        fill.forEach((name, row) => {
          for (let i = 0; i < bays; i++) {
            const z = (i + 0.5) * bay - (long - post) / 2,
              foot = levels[row],
              head = levels[row + 1],
              out = (share, proud, along = 0) => {
                const y = foot + share * (head - foot);
                return [side * (half(y) + proud), y, z + along];
              },
              ownPaint = own.panels ? C(own.panels[(i + row) % own.panels.length]) : paintOf();
            FILLS[name]({
              paint,
              gilt,
              cloth,
              own,
              out,
              dark,
              gold,
              run: [out(0, 0), out(1, 0)],
              wide: bay - post,
              face: ownPaint,
            });
          }
        });
      }
      // its two ends, of boards from side to side
      const boards = detail > 1 ? 1 : own.boards,
        each = (wide - 0.02) / boards;
      for (const end of [-1, 1]) {
        for (let i = 0; i < boards; i++) {
          const x = (i + 0.5) * each - (wide - 0.02) / 2,
            foot = tuck ? (Math.max(0, Math.abs(x) - half(0)) / tuck) * sill * high * 0.6 : 0;
          beam(
            paint,
            [
              [x, foot, end * (long / 2 - PANEL)],
              [x, high, end * (long / 2 - PANEL)],
            ],
            [each, i % 2 ? PANEL * 0.7 : PANEL], // every other one lies a little back
            paintOf(),
          );
        }
        if (detail < 2) beam(gilt, acrossAt(wide / 2, high - 0.03, end * long * 0.5), [PANEL, 0.06], gold);
      }
    });
    const sides = [1, -1].map(side => sideJoint(own, side, [side * wide * 0.5, 0, 0], long, high));
    return {
      top: jointOn(own, [0, high, 0], wide, long),
      floor: jointOn(own, [0, FLOOR, 0], 2 * half(0), long),
      front: jointOn(own, [0, 0, long / 2], wide, high),
      back: jointOn(own, [0, 0, -long / 2], wide, high, BACKWARD),
      sides,
      left: sides[0],
      right: sides[1],
      lamps: [1, -1].map(side => sideJoint(own, side, [side * (wide / 2 + PANEL), high * 0.72, long / 2 - post], 0.2, 0.3)),
    };
  },
);

/**
 * A roof over a body, as wide and as long as that and `over` it all round. It is flat, or has a `rise` to a ridge, or to a crown if it is
 * `round`. It is of planks, or with `cloth` (a colour) of canvas or leather. Joint: `top`, the middle of it, for a rail or a load.
 */
export const coachRoof = definePart(
  'coachRoof',
  {
    long: [null, 0.6, 14, 'm'],
    wide: [null, 0.4, 5, 'm'],
    rise: [0, 0, 2, 'm'],
    round: [false],
    over: [0.09, 0, 1, 'm'],
    thick: [0.06, 0.01, 0.4, 'm'],
    cloth: [null],
    wood: [0x5a4632],
    paint: [0x6a2f26],
    gilt: [0xb88c50],
  },
  (into, own) => {
    const { fits, rise, over, thick, detail } = own,
      long = own.long ?? fits?.deep ?? 2.6,
      wide = own.wide ?? fits?.wide ?? 1.44,
      half = wide / 2 + over,
      pieces = rise ? (own.round ? (detail ? 4 : 8) : 2) : 1,
      // a round roof is an arc; a ridge is the same with its ends and its crown alone
      at = i => {
        const x = (i / pieces) * 2 - 1;
        return [x * half, rise * (1 - x * x)];
      },
      tone = own.cloth === null ? woodOf(own.wood, own.seed) : woodOf(own.cloth, own.seed);
    within(into, own, [own.cloth === null ? 'wood' : 'cloth', 'paint', 'gilt'], (cover, paint, gilt) => {
      const color = dim(tone(), 1.1);
      for (let i = 0; i < pieces; i++) {
        const [x0, y0] = at(i),
          [x1, y1] = at(i + 1),
          run = Math.hypot(x1 - x0, y1 - y0);
        beam(
          cover,
          alongAt((x0 + x1) / 2, (y0 + y1) / 2 + thick / 2, long / 2 + over),
          [run + thick * 0.3, thick],
          own.cloth === null ? color : tone(),
          {
            side: [(x1 - x0) / run, (y1 - y0) / run, 0],
          },
        );
      }
      if (!rise) return;
      const wall = C(own.paint),
        // the gable's outline up to the roof, over a wall that ends within it
        under = x => rise * (1 - (own.round ? (x / half) ** 2 : Math.abs(x) / half)),
        outline = [[-wide / 2, 0]];
      for (let i = 0; i <= pieces; i++) {
        const x = ((i / pieces) * 2 - 1) * (wide / 2);
        outline.push([x, under(x)]);
      }
      outline.push([wide / 2, 0]);
      for (const end of [-1, 1]) {
        const z = end * (long / 2 - PANEL / 2);
        for (let i = 1; i < outline.length; i++) {
          const corners = [[0, 0], outline[i], outline[i - 1]];
          if (end < 0) corners.reverse();
          for (const [x, y] of corners) paint.raw(x, y, z, 0, 0, end, ...wall);
        }
        if (detail) continue;
        for (let i = 0; i < pieces; i++) {
          const edge = [at(i), at(i + 1)].map(([x, y]) => [x, y, end * (long / 2 + over)]);
          beam(gilt, edge, [0.03, 0.06], C(own.gilt), { ends: false });
        }
      }
    });
    return { top: jointOn(own, [0, rise + thick, 0], wide, long) };
  },
);
