/**
 * What a shop or a café of today is fitted with beside its counter and its shelves (goods-shelves.js): a board over the counter with what there
 * is, rails to queue between, a round table on one foot, a chair like a tub, bins in a row by what goes into them.
 *
 * ```js
 * import { footTable, menuBoard, sortingBins, tubChair } from 'roamwright/geometry/props/shop-parts.js';
 *
 * tubChair(into, { cloth: 0x3f5a4a });
 * menuBoard(into, { panels: 3 }); // its joint is under its lower edge, on a wall
 * footTable(into, { wide: 0.7 });
 * sortingBins(into, { colors: [0x2f5f9a, 0x3f7a4a, 0xc79a2f] });
 * ```
 *
 * @level part
 * @need a shop or a coffee house: a menu board, a queue, tables, tub chairs and bins
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { paintedLine } from './painted-line.js';
import { writeShared } from './shared-corners.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { timber } from './timber.js';
import { sidesFor, turned } from './turned.js';

const PLAIN = { ease: 0, step: Infinity, end: 1 };

/** A board over a counter with what there is and what it costs: painted, chalked or lit from within. On a wall. Joints: `panels`. */
export const menuBoard = definePart(
  'menuBoard',
  {
    panels: [3, 1, 20],
    each: [0.85, 0.2, 4, 'm'], // the breadth of one
    high: [0.6, 0.15, 3, 'm'],
    lit: [false],
    face: [0x23262a],
    ink: [0xf0ece0],
    head: [0xe0b04a], // of the titles, and of the prices
    frame: [0x3c3f42],
    pictures: [0.35, 0, 1], // the share of them with a picture in place of half the lines
    dishes: [[0xb5642f, 0x7a9a4a, 0xd9b36a, 0x8a3f2a]],
  },
  (into, own) => {
    const { panels, each, high, lit, face, ink, head, frame, pictures, dishes, detail, seed } = own,
      wide = panels * each,
      chance = mulberry32(seed),
      joints = [];
    within(into, 'iron', own, builder =>
      metalBench(builder, own, frame).casing([-wide / 2 - 0.015, 0, 0], [wide / 2 + 0.015, high, 0.035]),
    );
    within(into, lit ? 'glow' : 'polished', own, builder => {
      for (let i = 0; i < panels; i++) builder.box(-wide / 2 + (i + 0.5) * each, 0.015, 0.037, each - 0.02, high - 0.03, 0.006, C(face));
    });
    within(into, 'cloth', own, builder => {
      const over = 0.0415,
        stroke = (x, y, long, thick, color) =>
          paintedLine(
            builder,
            [
              [x, y],
              [x + long, y],
            ],
            { wide: thick, over },
            color,
          ),
        [white, gold] = [C(ink), C(head)];
      for (let i = 0; i < panels; i++) {
        const left = -wide / 2 + i * each + 0.06,
          broad = each - 0.12;
        joints.push(standAt(own, [left + broad / 2, high / 2, 0.04], broad, undefined, { high }));
        if (detail > 1) continue;
        stroke(left, high - 0.08, broad * (0.35 + 0.25 * chance()), 0.034, gold);
        const shown = chance() < pictures,
          lines = Math.max(1, Math.floor((high * (shown ? 0.5 : 1) - 0.18) / 0.055));
        if (shown) {
          const [y, r] = [high * 0.24, Math.min(high * 0.17, broad * 0.2)];
          for (const [k, radius] of [r, r * 0.72].entries())
            paintedLine(
              builder,
              Array.from({ length: 14 }, (_, n) => [
                left + broad / 2 + Math.cos((n / 14) * Math.PI * 2) * radius * 0.5,
                y + Math.sin((n / 14) * Math.PI * 2) * radius * 0.5,
              ]),
              { wide: radius * 0.97, closed: true, over: over + k * 0.001 },
              k ? C(dishes[Math.floor(chance() * dishes.length)]) : white,
            );
        }
        for (let line = 0; line < lines; line++) {
          const y = high - 0.15 - line * 0.055;
          let x = left;
          const end = left + broad * (0.4 + 0.3 * chance());
          while (x < end) {
            const word = 0.03 + 0.06 * chance();
            stroke(x, y, word, 0.016, white);
            x += word + 0.014;
          }
          stroke(left + broad - 0.055, y, 0.055, 0.018, gold);
        }
      }
    });
    return { panels: joints };
  },
);

/** Posts with a band or a rope between them, along a line told in points. Joints: `posts`. */
export const queueRail = definePart(
  'queueRail',
  {
    line: [
      [
        [-1.4, 0],
        [0, 0],
        [1.4, 0],
      ],
    ], // `[x, z]` of each post, metres
    high: [0.96, 0.2, 2, 'm'],
    band: [0.05, 0.005, 0.5, 'm'],
    sag: [0, 0, 0.6, 'm'], // 0 for a band drawn tight; more for a rope
    foot: [0.17, 0.03, 0.6, 'm'],
    metal: [0x2a2c2e],
    color: [0x9a2f2c],
  },
  (into, own) => {
    const { line, high, band, sag, foot, metal, color, detail } = own,
      y = high - 0.07;
    within(into, 'iron', own, builder => {
      const sides = sidesFor(foot, detail);
      for (const [x, z] of line)
        turned(
          builder,
          [
            [foot, 0, 0.8],
            [foot, 0.018],
            [0.03, 0.045],
            [0.03, 0.045],
            [0.03, high - 0.12],
            [0.036, high - 0.12],
            [0.036, high],
            [0, high],
          ],
          { sides, at: [x, 0, z] },
          C(metal),
        );
    });
    within(into, 'cloth', own, builder => {
      const steps = sag ? (detail ? 4 : 9) : 1;
      for (const [i, [bx, bz]] of line.entries()) {
        if (!i) continue;
        const [ax, az] = line[i - 1],
          at = k => {
            const s = k / steps;
            return [ax + (bx - ax) * s, y - sag * 4 * s * (1 - s), az + (bz - az) * s];
          };
        for (let k = 0; k < steps; k++)
          timber(builder, at(k), at(k + 1), { wide: band, thick: sag ? band : 0.004, across: [0, 1, 0], ...PLAIN }, C(color));
      }
    });
    return { posts: line.map(([x, z]) => standAt(own, [x, high, z])) };
  },
);

/** A table on one foot, round or square. Joint: `top`. */
export const footTable = definePart(
  'footTable',
  {
    wide: [0.7, 0.2, 3, 'm'],
    high: [0.74, 0.2, 1.3, 'm'], // 1.1 to stand at
    round: [true],
    thick: [0.026, 0.005, 0.2, 'm'],
    foot: [0.23, 0.05, 1, 'm'], // the radius of its plate
    of: ['wood'], // the top's stuff; 'polished', 'stone'
    top: [0xa9835a],
    metal: [0x232527],
  },
  (into, own) => {
    const { wide, high, round, thick, foot, of, top, metal, detail } = own,
      half = wide / 2;
    within(into, of, own, builder => {
      if (round)
        turned(
          builder,
          [
            [0, high - thick, 0.5],
            [half - 0.004, high - thick, 0.6],
            [half, high - thick + 0.004],
            [half, high - 0.004],
            [half - 0.004, high],
            [0, high],
          ],
          { sides: sidesFor(half, detail) },
          C(top),
        );
      else
        timber(
          builder,
          [-half, high - thick / 2, 0],
          [half, high - thick / 2, 0],
          { wide, thick, ease: detail ? 0 : 0.004, step: Infinity, end: 1 },
          C(top),
        );
    });
    within(into, 'iron', own, builder =>
      turned(
        builder,
        [
          [foot, 0, 0.8],
          [foot, 0.012],
          [0.035, 0.03],
          [0.035, 0.03],
          [0.035, high - thick - 0.02],
          [half * 0.4, high - thick - 0.004],
        ],
        { sides: sidesFor(foot, detail) },
        C(metal),
      ),
    );
    return { top: standAt(own, [0, high, 0], wide, wide) };
  },
);

/** A low chair whose back and arms are one curve round whoever sits in it. Its front is +z. Joint: `seat`. */
export const tubChair = definePart(
  'tubChair',
  {
    wide: [0.68, 0.3, 2.4, 'm'],
    deep: [0.64, 0.3, 2, 'm'],
    high: [0.43, 0.2, 0.8, 'm'], // of the seat
    back: [0.33, 0.05, 1.4, 'm'], // the rim over the seat, behind
    arms: [0.6, 0, 1], // as a share of that, at the front
    thick: [0.09, 0.02, 0.4, 'm'],
    legs: [0.13, 0, 0.6, 'm'], // 0 for one that stands on its shell
    cloth: [0x8a5a3c],
    pad: [null], // the seat's color; null, as the rest
    metal: [0x2b241e],
  },
  (into, own) => {
    const { wide, deep, high, back, arms, thick, legs, cloth, pad, metal, detail } = own,
      steps = detail ? 8 : 18,
      sweep = Math.PI * 0.78, // to either side from straight behind
      ringAt = (inset, i) => {
        const angle = -sweep + (2 * sweep * i) / steps,
          [rx, rz] = [wide / 2 - inset, deep / 2 - inset];
        return {
          x: Math.sin(angle) * rx,
          z: -Math.cos(angle) * rz,
          n: [Math.sin(angle), -Math.cos(angle)],
          share: Math.abs(angle) / sweep,
        };
      },
      rim = share => high + back * (1 - (1 - arms) * share ** 1.5),
      soft = thick * 0.35;
    within(into, 'cloth', own, builder => {
      const corners = [],
        triangles = [],
        // the section of the shell from its outer foot over the rim to the seat
        section = i => {
          const [out, mid, inn] = [ringAt(0, i), ringAt(thick / 2, i), ringAt(thick, i)],
            top = rim(out.share),
            [nx, nz] = out.n;
          return [
            [out.x * 0.93, legs, out.z * 0.93, nx, 0, nz, 0.72],
            [out.x, high * 0.8, out.z, nx, 0, nz, 0.92],
            [out.x, top - soft, out.z, nx, 0.2, nz, 1],
            [mid.x, top, mid.z, 0, 1, 0, 1.08],
            [inn.x, top - soft, inn.z, -nx, 0.2, -nz, 1],
            [inn.x, high - 0.04, inn.z, -nx, 0, -nz, 0.78],
          ];
        },
        rows = 6;
      for (let i = 0; i <= steps; i++) corners.push(...section(i));
      for (let i = 0; i < steps; i++)
        for (let k = 0; k < rows - 1; k++) {
          const a = i * rows + k,
            b = a + rows;
          triangles.push(a, a + 1, b, b, a + 1, b + 1);
        }
      // the front ends of the arms
      for (const [i, sign] of [
        [0, 1],
        [steps, -1],
      ]) {
        const at = corners.length,
          face = section(i);
        for (const [x, y, z] of face) corners.push([x, y, z, 0, 0, 1, 0.95]);
        for (let k = 1; k < rows - 1; k++) triangles.push(...(sign > 0 ? [at, at + k + 1, at + k] : [at, at + k, at + k + 1]));
      }
      writeShared(builder, corners, triangles, C(cloth));
      const seat = steps * 2,
        inner = wide / 2 - thick * 0.9;
      turned(
        builder,
        [
          [inner * 0.94, legs, 0.7],
          [inner, high - 0.12, 0.9],
          [inner, high - 0.03],
          [inner * 0.93, high, 1.05],
          [0, high + 0.012, 1.02],
        ],
        { sides: Math.min(28, seat), flat: (deep / 2 - thick * 0.55) / inner },
        C(pad ?? cloth),
      );
    });
    if (legs)
      within(into, 'iron', own, builder => {
        const { tube } = metalBench(builder, own, metal);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            tube(
              [
                [a * wide * 0.36, 0, b * deep * 0.36],
                [a * wide * 0.3, legs + 0.02, b * deep * 0.3],
              ],
              { thick: 0.028 },
            );
      });
    return { seat: standAt(own, [0, high, 0.02], wide - thick * 2, deep - thick) };
  },
);

/** Bins side by side, each of its own color for what goes into it. Joint: `top`. */
export const sortingBins = definePart(
  'sortingBins',
  {
    colors: [[0x2f5f9a, 0xc79a2f, 0x3f7a4a, 0x3b3e41]], // one bin each
    each: [0.38, 0.1, 2, 'm'],
    high: [0.9, 0.2, 2, 'm'],
    deep: [0.36, 0.1, 2, 'm'],
    mouth: ['slot'], // or 'round', a hole in the lid; 'open', none
    metal: [STEEL],
    dark: [0x1a1b1c],
    label: [0xf0eee6],
  },
  (into, own) => {
    const { colors, each, high, deep, mouth, metal, dark, label, detail } = own,
      list = [colors].flat(),
      wide = list.length * each;
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, metal),
        black = metalBench(builder, own, dark),
        white = metalBench(builder, own, label);
      for (const [i, color] of list.entries()) {
        const x = -wide / 2 + (i + 0.5) * each,
          half = each / 2 - 0.012;
        casing([x - half, 0.03, -deep / 2], [x + half, high * 0.78, deep / 2], { ease: detail ? 0 : 0.006 });
        black.casing([x - half + 0.02, 0, -deep / 2 + 0.03], [x + half - 0.02, 0.03, deep / 2 - 0.03]);
        const lid = metalBench(builder, own, color);
        lid.casing([x - half, high * 0.78 + 0.004, -deep / 2], [x + half, high, deep / 2], { ease: detail ? 0 : 0.01 });
        if (mouth === 'slot')
          black.plate([x - half * 0.7, high * 0.9, deep / 2 + 0.001], [x + half * 0.7, high * 0.9, deep / 2 + 0.001], high * 0.1, 0.004, {
            across: [0, 1, 0],
          });
        else
          black.tube(
            [
              [x, high - 0.002, 0],
              [x, high + 0.003, 0],
            ],
            { thick: (mouth === 'open' ? 0.86 : 0.5) * Math.min(each, deep) },
          );
        if (detail < 2)
          white.plate([x - half * 0.4, high * 0.6, deep / 2 + 0.001], [x + half * 0.4, high * 0.6, deep / 2 + 0.001], high * 0.12, 0.003, {
            across: [0, 1, 0],
          });
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A machine for coffee on a counter: its body with a warm top for cups, its groups with their handles, a pipe for steam at each side. Joint: `top`. */
export const coffeeMachine = definePart(
  'coffeeMachine',
  {
    groups: [2, 1, 4],
    wide: [null, 0.2, 2, 'm'], // null, by its groups
    high: [0.5, 0.2, 1, 'm'],
    deep: [0.52, 0.2, 1, 'm'],
    cups: [0.8, 0, 1], // the share of its top with cups on
    metal: [STEEL],
    side: [0x9a2f2c],
    dark: [0x202122],
    china: [0xeae7de],
  },
  (into, own) => {
    const { groups, high, deep, cups, metal, side, dark, china, detail } = own,
      wide = own.wide ?? 0.3 + groups * 0.24,
      [x, z] = [wide / 2, deep / 2],
      foot = 0.05,
      ease = { ease: detail ? 0 : 0.01 },
      crowd = mulberry32(own.seed);
    within(into, 'iron', own, builder => {
      const { casing, tube, plate } = metalBench(builder, own, metal),
        black = metalBench(builder, own, dark),
        painted = metalBench(builder, own, side);
      for (const a of [-1, 1]) {
        painted.casing([a > 0 ? x - 0.03 : -x, foot, -z], [a > 0 ? x : -x + 0.03, high, z - 0.06], ease);
        for (const b of [-1, 1])
          black.tube(
            [
              [a * (x - 0.06), 0, b * (z - 0.1)],
              [a * (x - 0.06), foot, b * (z - 0.1)],
            ],
            { thick: 0.04 },
          );
        tube(
          [
            [a * (x - 0.09), high * 0.78, z - 0.12],
            [a * (x - 0.09), high * 0.74, z - 0.02],
            [a * (x - 0.09), high * 0.34, z],
          ],
          { thick: 0.011, bend: 0.03 },
        );
      }
      casing([-x + 0.03, foot, -z], [x - 0.03, high, z - 0.24], ease);
      casing([-x + 0.03, high * 0.66, z - 0.24], [x - 0.03, high, z - 0.08], ease);
      casing([-x + 0.03, foot, z - 0.24], [x - 0.03, foot + 0.05, z - 0.02], ease); // the tray it drips into
      if (detail < 2) black.casing([-x + 0.05, foot + 0.05, z - 0.22], [x - 0.05, foot + 0.054, z - 0.04]);
      plate([-x + 0.02, high + 0.045, z - 0.1], [x - 0.02, high + 0.045, z - 0.1], 0.012, 0.012); // the rail that keeps the cups
      for (let i = 0; i < groups; i++) {
        const at = (i - (groups - 1) / 2) * 0.24;
        tube(
          [
            [at, high * 0.68, z - 0.14],
            [at, high * 0.55, z - 0.14],
          ],
          { thick: 0.075 },
        );
        black.tube(
          [
            [at, high * 0.57, z - 0.12],
            [at, high * 0.54, z + 0.06],
          ],
          { thick: 0.028 },
        );
      }
    });
    if (detail < 2)
      within(into, 'polished', own, builder => {
        const across = Math.floor((wide - 0.1) / 0.085),
          down = Math.floor((deep - 0.16) / 0.085);
        for (let i = 0; i < across; i++)
          for (let row = 0; row < down; row++)
            if (crowd() < cups)
              turned(
                builder,
                [
                  [0.026, 0, 0.8],
                  [0.036, 0.055],
                  [0.03, 0.055, 0.8],
                  [0.02, 0.012, 0.6],
                  [0, 0.012, 0.6],
                ],
                { sides: detail ? 5 : 9, at: [(i - (across - 1) / 2) * 0.085, high, -z + 0.06 + row * 0.085] },
                C(china),
              );
      });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** Where one pays: a screen on its foot towards whoever sells, a small one towards whoever buys, at +z, and a reader for cards. Joint: `reader`. */
export const payPoint = definePart(
  'payPoint',
  {
    wide: [0.34, 0.1, 1, 'm'],
    high: [0.34, 0.1, 1, 'm'],
    drawer: [true], // the money's, under it
    metal: [0x2b2d2f],
    shown: [0x9fc3cf], // what the screens show; null for off
    dark: [0x15181a],
  },
  (into, own) => {
    const { wide, high, drawer, metal, shown, dark, detail } = own,
      low = drawer ? 0.1 : 0,
      tall = high * 0.72;
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, metal),
        ease = { ease: detail ? 0 : 0.006 };
      if (drawer) casing([-wide / 2 - 0.03, 0, -0.2], [wide / 2 + 0.03, low, 0.18], ease);
      casing([-0.1, low, -0.09], [0.1, low + 0.02, 0.09], ease);
      tube(
        [
          [0, low + 0.02, 0],
          [0, low + high - tall * 0.5, 0],
        ],
        { thick: 0.04 },
      );
      casing([-wide / 2, low + high - tall, -0.03], [wide / 2, low + high, 0], ease);
      casing([-wide * 0.3, low + high - tall * 0.52, 0], [wide * 0.3, low + high - 0.02, 0.025], ease);
      casing([wide / 2 + 0.08, 0, 0.02], [wide / 2 + 0.16, 0.035, 0.19], ease);
    });
    within(into, shown === null ? 'polished' : 'glow', own, builder => {
      const color = C(shown ?? dark);
      builder.box(0, low + high - tall + 0.015, -0.0315, wide - 0.03, tall - 0.03, 0.003, color);
      builder.box(0, low + high - tall * 0.52 + 0.012, 0.0265, wide * 0.6 - 0.024, tall * 0.52 - 0.044, 0.003, color);
      builder.box(wide / 2 + 0.12, 0.035, 0.065, 0.06, 0.002, 0.06, color);
    });
    return { reader: standAt(own, [wide / 2 + 0.12, 0.037, 0.1]) };
  },
);
