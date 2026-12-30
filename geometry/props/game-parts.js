/**
 * What games are played with, on a table, a doorstep or the ground beside a fire: a board with rows of cups, in which seeds or stones are
 * counted round, the round counters that are won and lost, and cards of wood or paper with a picture on them.
 *
 * ```js
 * const into = new GeometryBuilder();
 * const { cups, beside } = pitBoard(into, { wide: 0.7, cups: 6, sown: [4, 0, 3, 5, 1, 0] });
 * counters(into, { at: beside.at, count: 6 }); // what one has won
 * card(into, { at: beside.at, border: 0.08, face: 0x4b4d50, lines: [[[-0.6, 0.9], [-0.6, -0.4], [0.6, -0.4], [0.6, 0.9]]], ink: 0xd8d2c0 }); // a gate on it
 * console.log(cups.length); // 12: where each cup is, for a hand to reach into
 * ```
 *
 * @level part
 * @need a board game with cups and stones, a pile of counters or coins, or a playing card with a picture on it
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { joinersBench, standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { flatPiece } from './timber.js';
import { WOODEN } from './plank-top.js';
import { hollow, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

// A seed or a pebble a metre across, flat beneath.
const PEBBLE = [[0.3, 0, 0.6], [0.5, 0.24], [0.34, 0.56], [0, 0.64]]; // prettier-ignore

/**
 * A board with rows of cups on it and a rim at its two long sides, the players on either side. Joints: `top`, the middle of its upper face;
 * `cups`, the floor of each, row by row from the left, the front row first; `beside`, the ground before its right end.
 */
export const pitBoard = definePart(
  'pitBoard',
  {
    wide: [0.7, 0.05, 6, 'm'],
    deep: [null, 0.03, 4, 'm'], // as its rows ask for, if not said
    thick: [0.035, 0.005, 0.5, 'm'],
    rows: [2, 1, 8],
    cups: [6, 1, 30], // in a row
    cup: [null, 0.01, 1, 'm'], // across one of them
    tall: [null, 0.003, 0.5, 'm'], // how high its wall stands over the board
    rim: [0.3, 0, 2], // how high the board's own is, times its thickness
    sown: [[4, 3, 0, 5]], // how many pieces lie in each cup, by turns
    sizes: [0.3, 0.02, 0.9], // a piece, times the breadth of a cup
    piece: [0x28241c],
    cupWood: [null], // the board's, paler, if not said
    ...WOODEN,
  },
  (into, own) => {
    const { wide, rows, cups: many, thick, rim, sown, sizes, piece, wood, detail, seed } = own,
      each = (wide * 0.96) / many,
      across = own.cup ?? each * 0.82,
      deep = own.deep ?? rows * across * 1.35 + thick,
      tall = own.tall ?? across * 0.24,
      apart = (deep - thick) / rows,
      cups = []; // where each stands on the board
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < many; i++) cups.push([(i - (many - 1) / 2) * each, ((rows - 1) / 2 - row) * apart]);
    const color = C(own.cupWood ?? wood).map(value => value * (own.cupWood === null ? 1.5 : 1)), // the ends of the wood, worn pale by hands
      wall = across * 0.08,
      floor = thick + wall,
      stones = cups.map((_, i) => sown[i % sown.length]);
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      board([-wide / 2, thick / 2, 0], [wide / 2, thick / 2, 0], deep, thick);
      if (rim && !detail)
        for (const side of [-1, 1]) {
          const [y, z] = [thick * (1 + rim / 2), side * (deep / 2 - thick * 0.25)];
          board([-wide / 2, y, z], [wide / 2, y, z], thick * 0.5, thick * rim, { against: [[0, -1, 0]] });
        }
    });
    const chance = mulberry32(seed),
      joints = cups.map(([x, z]) => standAt(own, [x, floor, z], across - 2 * wall, across - 2 * wall));
    if (detail < 2)
      for (const [i, [x, z]] of cups.entries()) {
        const half = across / 2,
          outside = [[half * 0.93, 0, 0.7], [half, tall * 0.6], [half * 0.96, tall]]; // prettier-ignore
        within(into, 'wood', standAt(own, [x, thick, z]), builder =>
          turned(
            builder,
            hollow(outside, wall, detail),
            { sides: detail ? 10 : 14 },
            color.map(value => value * (0.9 + 0.2 * chance())),
          ),
        );
        for (let k = 0; k < stones[i]; k++) {
          const size = across * sizes * (0.85 + 0.3 * chance()),
            // one alone lies in the middle, a few side by side, and what is more than a ring of them on those
            angle = k * 2.4 + i,
            out = stones[i] > 1 ? Math.min(half - wall - size / 2, size * (k < 5 ? 0.62 : 0.3)) : 0,
            at = [x + Math.sin(angle) * out, floor + (k < 5 ? 0 : size * 0.5), z + Math.cos(angle) * out];
          pebble(into, standAt(own, at, size, size, { turn: chance() * TAU }), size, C(piece, 0.2, chance), detail);
        }
      }
    return {
      top: standAt(own, [0, thick, 0], wide, deep),
      cups: joints,
      beside: standAt(own, [wide * 0.3, 0, deep / 2 + Math.max(0.06, deep * 0.22)], wide * 0.3, deep * 0.4),
    };
  },
);

function pebble(into, stands, size, color, detail) {
  within(into, 'stone', stands, builder =>
    turned(
      builder,
      PEBBLE.map(([radius, y, bright = 1]) => [radius * size, y * size, bright]),
      { sides: detail ? 5 : 7, flat: 0.86 },
      color,
    ),
  );
}

/** Round counters or coins one on another, in a pile that was set down by hand, or in several. Joint: `top`, the last one's upper face. */
export const counters = definePart(
  'counters',
  {
    count: [6, 1, 200],
    piles: [1, 1, 20], // side by side along x, each as high as the next but for what is left over
    wide: [0.04, 0.004, 1, 'm'], // across one of them
    thick: [null, 0.0005, 0.5, 'm'], // 0.2 of that, if not said
    askew: [0.12, 0, 1, 'times'], // how far one lies out over the one under it
    color: [0xa96947],
    of: ['clay'], // the stuff: 'wood', 'iron' or 'stone' likewise
  },
  (into, own) => {
    const { count, piles, wide, askew, color, of, seed, detail } = own,
      thick = own.thick ?? wide * 0.2,
      chance = mulberry32(seed),
      high = Math.ceil(count / piles);
    let top = [0, 0, 0];
    for (let i = 0; i < count; i++) {
      const pile = Math.floor(i / high),
        up = (i % high) * thick,
        x = (pile - (piles - 1) / 2) * wide * 1.35 + (chance() - 0.5) * wide * askew,
        z = (chance() - 0.5) * wide * askew,
        half = (wide / 2) * (0.95 + 0.1 * chance()),
        soft = thick * 0.2;
      within(into, of, standAt(own, [x, up, z]), builder =>
        turned(
          builder,
          detail
            ? [[half, 0, 0.75], [half, thick], [half, thick], [0, thick]] // prettier-ignore
            : [[half - soft, 0, 0.7], [half, soft], [half, thick - soft], [half - soft, thick], [half - soft, thick], [0, thick]], // prettier-ignore
          { sides: sidesFor(half, detail) },
          C(color, 0.16, chance),
        ),
      );
      top = [x, up + thick, z];
    }
    return { top: standAt(own, top, wide, wide) };
  },
);

/**
 * A card or a small painted board, lying: a face in its border, and on it a picture in `lines`, each a row of points, `[across, along]` from -1 to
 * 1 within the border. It has rounded corners and lies along z, its top edge to -z. Joint: `top`.
 */
export const card = definePart(
  'card',
  {
    wide: [0.068, 0.01, 3, 'm'],
    deep: [0.108, 0.01, 4, 'm'],
    thick: [0.005, 0.0003, 0.3, 'm'],
    border: [0, 0, 0.45], // how broad, a share of its breadth
    face: [null], // within the border; as the card, if not said
    lines: [[]],
    line: [0.05, 0.003, 0.6], // how broad each is, a share of the card's breadth
    ink: [0x4a3826],
    worn: [0.12, 0, 0.6], // how far one card's tone may be from another's
    color: [0xc9b088],
  },
  (into, own) => {
    const { wide, deep, thick, border, face, lines, line, ink, worn, detail, seed } = own,
      tone = 1 + (mulberry32(seed)() - 0.5) * 2 * worn,
      [hx, hz] = [wide / 2, deep / 2],
      edge = border * wide,
      OVER = Math.min(0.0004, thick * 0.1), // each layer lies so far over the one under it
      corner = wide * 0.09,
      rounded = inner => {
        const [x, z] = [hx - inner, hz - inner];
        if (detail) return [[x, z], [x, -z], [-x, -z], [-x, z]]; // prettier-ignore
        const cut = corner;
        return [[x - cut, z], [x, z - cut], [x, cut - z], [x - cut, -z], [cut - x, -z], [-x, cut - z], [-x, z - cut], [cut - x, z]]; // prettier-ignore
      };
    within(into, 'wood', own, builder => {
      const flat = (outline, up, color) => {
        const middle = [0, 1].map(k => outline.reduce((sum, corner) => sum + corner[k], 0) / outline.length),
          corners = [middle, ...outline].map(([x, z]) => [x, up, z, 0, 1, 0, 1]);
        writeShared(builder, corners, outline.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % outline.length)]), color); // prettier-ignore
      };
      flatPiece(
        builder,
        rounded(0),
        { low: 0, high: thick, ease: detail ? 0 : thick * 0.3 },
        C(own.color).map(value => value * tone),
      );
      if (face !== null) flat(rounded(edge), thick + OVER, C(face));
      if (detail > 1) return;
      const half = (line * wide) / 2,
        color = C(ink),
        [ax, az] = [hx - edge, hz - edge];
      for (const points of lines)
        for (let i = 0; i + 1 < points.length; i++) {
          // each stroke goes on by half its breadth, so that two meet in a corner
          const [x0, z0, x1, z1] = [points[i][0] * ax, points[i][1] * az, points[i + 1][0] * ax, points[i + 1][1] * az],
            long = Math.hypot(x1 - x0, z1 - z0) || 1,
            [dx, dz] = [((x1 - x0) / long) * half, ((z1 - z0) / long) * half];
          flat([[x1 + dx - dz, z1 + dz + dx], [x1 + dx + dz, z1 + dz - dx], [x0 - dx + dz, z0 - dz - dx], [x0 - dx - dz, z0 - dz + dx]], thick + 2 * OVER, color); // prettier-ignore
        }
    });
    return { top: standAt(own, [0, thick, 0], wide, deep) };
  },
);

/**
 * Cards that have slid out of a bag or a hand over the ground, thick where they fell and thinner outward, one lying on another. They go out towards
 * +z from the origin. Joint: `thick`, where they lie deepest.
 */
export const cardSpill = definePart(
  'cardSpill',
  {
    count: [40, 1, 600],
    reach: [1.1, 0.05, 20, 'm'], // how far the farthest slid
    fan: [2, 0, 6.3, 'radians'], // how wide they went
    heaped: [0.03, 0, 1, 'm'], // how high they lie where they fell
    wide: [0.068, 0.01, 3, 'm'], // of one; `deep` and `thick` likewise
    deep: [0.108, 0.01, 4, 'm'],
    thick: [0.005, 0.0003, 0.3, 'm'],
    marked: [0.12, 0, 1, 'share'], // of them that lie face up, with `lines` on them
    lines: [[[[-0.6, -0.5], [0.1, 0.6], [0.6, -0.3]], [[-0.4, 0.2], [0.5, 0.35]]]], // prettier-ignore
    ink: [0x4a3826],
    colors: [[0xc9b088, 0xb99c70, 0xd4bf9a, 0xac8d62]],
  },
  (into, own) => {
    const { count, reach, fan, heaped, wide, deep, thick, marked, lines, ink, colors, detail, seed } = own,
      chance = mulberry32(seed);
    within(into, 'wood', own, builder => {
      for (let i = 0; i < count; i++) {
        const far = chance() ** 1.4,
          way = (chance() - 0.5) * fan,
          lies = Math.floor(chance() * 1e6),
          tips = () => (chance() - 0.5) * 0.16,
          up = thick * 0.5 + heaped * (1 - far) + (i / count) * thick * 5;
        card(builder, {
          at: TRS(Math.sin(way) * far * reach, up, Math.cos(way) * far * reach, 1, 1, 1, chance() * TAU, tips(), tips()).clone(),
          ...{ wide, deep, thick, detail, seed: lies, ink, color: colors[i % colors.length], lines: chance() < marked ? lines : [] },
        });
      }
    });
    return { thick: standAt(own, [0, heaped + thick * 5, 0], reach * 0.3) };
  },
);

/** A knucklebone, thrown as a die: a waisted bone with a knob at each corner, lying along x, its foot at the joint. */
export const knucklebone = definePart('knucklebone', { long: [0.061, 0.005, 1, 'm'], bone: [0xb3a686], pits: [0x5a4c38] }, (into, own) => {
  const { long, bone, pits, detail, seed } = own,
    chance = mulberry32(seed),
    unit = long / 0.061,
    high = 0.0155 * unit,
    ivory = C(bone, 0.06, chance),
    [round, along] = [[18, 14], [12, 8], [8, 5]][detail], // prettier-ignore
    // its half breadth and half height from end to end: broad at the knobs, drawn in at the waist
    form = share => [0.0125 + 0.005 * Math.abs(2 * share - 1) ** 1.6, 0.0105 + 0.0045 * Math.abs(2 * share - 1) ** 1.8];
  within(into, 'clay', own, builder => {
    sampleSurface(
      builder,
      round,
      along,
      (u, v) => {
        const angle = u * TAU,
          x = (0.5 - 0.5 * Math.cos(v * Math.PI)) * 2 - 1,
          [half, tall] = form((x + 1) / 2),
          shut = Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 7)),
          // two knobs at either end, a groove between them above and below
          groove = 1 - 0.3 * Math.abs(x) ** 1.5 * Math.exp(-((Math.sin(angle) / 0.35) ** 2)),
          [across, up] = [Math.sin(angle), Math.cos(angle)];
        return [
          x * 0.0305 * unit,
          high + Math.sign(up) * Math.abs(up) ** 0.75 * tall * groove * shut * unit,
          -Math.sign(across) * Math.abs(across) ** 0.8 * half * shut * unit,
        ];
      },
      (u, v) => ivory.map(value => value * (0.9 + 0.1 * Math.sin(u * 30) * Math.sin(v * 17))),
      { blend: true },
    );
    if (detail < 2)
        for (const side of [-1, 1]) builder.add(plainUnitShapes().sph, C(pits), TRS(side * 0.0135 * unit, high * 1.72, 0, 0.007 * unit, 0.0035 * unit, 0.007 * unit)); // prettier-ignore
  });
  return {};
});
