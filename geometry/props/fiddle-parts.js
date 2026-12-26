/**
 * What is played with a bow: a fiddle, its back and belly arched, its waist cut in for the bow, its neck, its strings; and the bow itself. Told of
 * another length, waist or number of strings it is a viol, a child's fiddle or a rebec.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { fiddle, fiddleBow } from 'roamwright/geometry/props/fiddle-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { grip, bridge } = fiddle(into, { wood: 0x7c4a26 }); // its foot, where a chin rests, at the joint, its neck along +z
 * fiddleBow(into, { at: grip.at }); // lying along its neck
 * ```
 *
 * @level part
 * @need a fiddle, a viol or the bow either is played with
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { curveThrough } from './forged-blade.js';
import { writeShared } from './shared-corners.js';
import { timber } from './timber.js';
import { bentRod } from './turned.js';

// Half its breadth along the body, by the share of its length from the foot: the lower bout, the waist with its two points, the upper bout. The breadth
// is a share of the whole; what stands at the waist (`w`) is drawn in as far as the maker is told.
const OUTLINE = [
    [0, 0],
    [0.012, 0.4],
    [0.05, 0.72],
    [0.13, 0.95],
    [0.22, 1],
    [0.31, 0.93],
    [0.365, 0.83],
    [0.385, 0.8, 1],
    [0.42, 0.6, 1],
    [0.5, 0.53, 1],
    [0.58, 0.56, 1],
    [0.625, 0.7, 1],
    [0.645, 0.72],
    [0.7, 0.79],
    [0.79, 0.81],
    [0.88, 0.72],
    [0.95, 0.48],
    [0.99, 0.2],
    [1, 0.1],
  ],
  ACROSS = [-1, -0.94, -0.62, -0.25, 0.25, 0.62, 0.94, 1], // where the arched boards are cut, as shares of the breadth there
  DARK = 0x1d130d,
  STRING = 0xd8cfb8;

/** An arched board over the outline: highest along its middle, flat at its rim. `up` 1 for the belly, -1 for the back. */
function archedBoard(builder, rows, { y, arch, up }, color) {
  const corners = [],
    triangles = [],
    wide = ACROSS.length;
  for (const [i, [z, half]] of rows.entries()) {
    const end = Math.min(1, half / (rows.widest * 0.62)); // the arch runs out towards the two ends as well
    for (const share of ACROSS) {
      const rim = Math.max(0, 1 - Math.abs(share) / 0.94),
        high = arch * end * Math.sin((rim * TAU) / 4) ** 1.2,
        lean = Math.abs(share) > 0.93 ? 0 : (Math.sign(share) * end * arch * 2.2) / Math.max(half, 0.01),
        long = Math.hypot(lean, 1);
      corners.push([share * half, y + up * high, z, lean / long, up / long, 0, 0.92 + 0.14 * rim + 0.05 * Math.sin(i * 1.7 + share * 9)]);
    }
  }
  for (let i = 0; i + 1 < rows.length; i++)
    for (let k = 0; k + 1 < wide; k++) {
      const a = i * wide + k,
        [b, c, d] = [a + 1, a + wide, a + wide + 1];
      if (up > 0) triangles.push(a, c, b, b, c, d);
      else triangles.push(a, b, c, b, d, c);
    }
  writeShared(builder, corners, triangles, color);
}

/** The ribs between them, one band all the way round. */
function ribs(builder, rows, low, high, color) {
  const round = [...rows.map(([z, half]) => [half, z]), ...rows.map(([z, half]) => [-half, z]).reverse()],
    corners = [],
    triangles = [],
    n = round.length;
  for (const [i, [x, z]] of round.entries()) {
    const [bx, bz] = round[(i + n - 1) % n],
      [ax, az] = round[(i + 1) % n],
      [nx, nz] = [az - bz, bx - ax],
      long = Math.hypot(nx, nz) || 1;
    for (const y of [low, high]) corners.push([x, y, z, nx / long, 0, nz / long, 0.86]);
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = [i * 2, ((i + 1) % n) * 2];
    triangles.push(a, b + 1, a + 1, a, b, b + 1);
  }
  writeShared(builder, corners, triangles, color);
}

/**
 * A fiddle: its foot at the joint, or its neck there (`by`), its neck along +z, its strings up. Joints: `foot`, where a chin rests on it; `grip`, the middle of its neck, where the
 * left hand closes; `bridge`, where the bow crosses the strings, x along the bow; `head`, the end of its scroll.
 */
export const fiddle = definePart(
  'fiddle',
  {
    long: [0.355, 0.08, 1.4, 'm'], // its body
    wide: [0.208, 0.05, 0.9, 'm'],
    deep: [0.032, 0.008, 0.4, 'm'], // its ribs
    arch: [0.013, 0, 0.15, 'm'], // how far its belly and its back stand out over them
    waist: [1, 0, 1], // how far its middle is drawn in; at 0 its sides run straight there
    neck: [0.13, 0.03, 0.8, 'm'], // from the body to the nut
    strings: [4, 1, 8],
    slack: [false], // its strings hang loose, as on one laid by for years
    by: ['foot'], // what of it stands at the joint; or 'neck', the place the hand closes on
    wood: [0x7c4a26],
    board: [0x2c1c12], // the black wood of its fingerboard, its tailpiece and its pegs
    bridge: [0xb99a68],
  },
  (into, told) => {
    const { long, wide, deep, arch, waist, neck, strings, slack, detail } = told,
      held = [0, 0, -long - neck * 0.55],
      own = told.by === 'neck' ? { ...told, at: standAt(told, held).at } : told,
      wood = C(own.wood),
      black = C(own.board),
      size = long / 0.355,
      half = wide / 2,
      top = 0,
      rows = curveThrough(
        OUTLINE.map(([share, breadth, cut]) => [share * long, (cut ? lerp(0.86, breadth, waist) : breadth) * half]),
        detail ? 1 : 2,
      ).map(([z, breadth]) => [z, Math.max(0, breadth)]),
      nut = long + neck,
      board = top + arch + 0.006 * size, // the fingerboard's upper face at the body
      bridgeZ = long * 0.47,
      bridgeY = top + arch + 0.03 * size,
      nutY = board + 0.004 * size,
      spread = 0.034 * size;
    rows.widest = half;
    within(into, 'wood', own, builder => {
      archedBoard(builder, rows, { y: top, arch, up: 1 }, C(own.wood).map(v => v * 1.12)); // prettier-ignore
      archedBoard(builder, rows, { y: top - deep, arch, up: -1 }, wood);
      ribs(builder, rows, top - deep, top, wood);
      // the neck, round under the hand, and the scroll it ends in
      bentRod(
        builder,
        [[0, top - deep * 0.55, long - 0.012 * size], [0, top - deep * 0.2, long + 0.02 * size], [0, top + 0.001, nut], [0, top - 0.006 * size, nut + 0.03 * size]], // prettier-ignore
        { thick: 0.021 * size, wide: 0.024 * size, sides: detail ? 5 : 8 },
        wood,
      );
      const turns = detail ? 6 : 13;
      bentRod(
        builder,
        Array.from({ length: turns }, (_, i) => {
          const angle = (i / (turns - 1)) * TAU * 1.25,
            r = 0.017 * size * (1 - (0.62 * i) / turns);
          return [0, top - 0.012 * size + r * Math.cos(angle) - 0.002 * size, nut + 0.075 * size + r * Math.sin(angle)];
        }),
        { thick: 0.0125 * size, wide: 0.021 * size, sides: 6 },
        wood,
      );
      timber(builder, [0, top - 0.004 * size, nut + 0.018 * size], [0, top - 0.006 * size, nut + 0.075 * size], { wide: 0.022 * size, thick: 0.02 * size, ease: 0.003 * size, step: Infinity }, wood); // prettier-ignore
      // the fingerboard runs on over the belly; the tailpiece holds the strings at the foot
      timber(
        builder,
        [0, board, long * 0.66],
        [0, board + 0.002 * size, nut],
        { wide: 0.03 * size, thick: 0.007 * size, ease: 0.002 * size },
        black,
      );
      timber(builder, [0, top + arch * 0.75 + 0.005 * size, long * 0.02], [0, top + arch + 0.013 * size, long * 0.3], { wide: 0.032 * size, thick: 0.006 * size, ease: 0.002 * size }, black); // prettier-ignore
      timber(builder, [0, top + arch - 0.002, bridgeZ], [0, bridgeY - 0.001, bridgeZ], { wide: 0.042 * size, thick: 0.006 * size, ease: 0.002 * size, across: [1, 0, 0] }, C(own.bridge)); // prettier-ignore
      for (let i = 0; i < strings; i++) {
        const off = strings > 1 ? i / (strings - 1) - 0.5 : 0,
          side = i % 2 ? 1 : -1,
          at = nut + (0.025 + 0.013 * i) * size,
          crown = Math.cos(off * 2.2) * 0.004 * size,
          sag = slack ? 0.012 * size : 0;
        // each peg is turned in from the side its string comes to it
        bentRod(builder, [[-side * 0.014 * size, top - 0.004 * size, at], [side * 0.03 * size, top - 0.004 * size, at]], { thick: 0.0065 * size, sides: 5, across: [0, 1, 0] }, black); // prettier-ignore
        timber(builder, [side * 0.03 * size, top - 0.004 * size, at], [side * 0.046 * size, top - 0.004 * size, at], { wide: 0.013 * size, thick: 0.004 * size, ease: 0.001, step: Infinity }, black); // prettier-ignore
        const line = [
          [off * spread * 0.5, top + arch + 0.017 * size, long * 0.29],
          [off * spread, bridgeY + crown, bridgeZ],
          [off * spread * 0.86, (bridgeY + nutY) / 2 + crown * 0.5 - sag, (bridgeZ + nut) / 2],
          [off * spread * 0.5, nutY, nut],
          [off * spread * 0.3, top + 0.004 * size, at],
        ];
        bentRod(builder, line, { thick: (0.0017 - 0.0002 * i) * size, sides: 3 }, C(STRING));
      }
      if (!detail)
        for (const side of [-1, 1]) {
          // the two sound holes, long and thin, bent like an f
          const hole = [[0.13, 0.375], [0.165, 0.4], [0.2, 0.46], [0.235, 0.52], [0.27, 0.545]], // prettier-ignore
            lie = ([x, z]) => {
              const rim = 1 - (x * wide) / (0.94 * half * 0.6);
              return [side * x * wide, top + arch * Math.sin((Math.max(0, rim) * TAU) / 4) ** 1.2 + 0.0006, z * long];
            };
          bentRod(builder, hole.map(lie), { thick: 0.0022 * size, wide: 0.0052 * size, sides: 4 }, C(DARK));
        }
    });
    return {
      foot: standAt(own, [0, top + arch, 0], wide, long),
      grip: standAt(own, [0, top - 0.004 * size, long + neck * 0.55]),
      bridge: standAt(own, [0, bridgeY + 0.004 * size, bridgeZ - 0.02 * size]),
      head: standAt(own, [0, top, nut + 0.095 * size]),
    };
  },
);

/** The bow of a fiddle: held at its frog, the joint, its stick over its hair and along +z. Joint: `tip`. */
export const fiddleBow = definePart(
  'fiddleBow',
  {
    long: [0.72, 0.2, 1.4, 'm'],
    thick: [0.0085, 0.003, 0.03, 'm'],
    slack: [false], // its hair let down, as one lies in its case
    wood: [0x5a3720],
    frog: [0x2c1c12],
    hair: [0xe6dfcd],
    frayed: [0, 0, 40], // so many hairs have broken and hang off it
  },
  (into, own) => {
    const { long, thick, slack, frayed, detail, seed } = own,
      wood = C(own.wood),
      hair = C(own.hair),
      chance = mulberry32(seed),
      deep = 0.022,
      dip = slack ? 0.002 : 0.009,
      stickAt = share => [0, deep / 2 - dip * Math.sin(share * Math.PI) - 0.001 * share, -0.04 + share * long],
      steps = detail ? 4 : 9,
      tip = stickAt(1);
    within(into, 'wood', own, builder => {
      bentRod(builder, Array.from({ length: steps + 1 }, (_, i) => stickAt(i / steps)), { thick, sides: detail ? 4 : 7 }, wood); // prettier-ignore
      timber(builder, [0, -0.002, -0.025], [0, -0.001, 0.028], { wide: 0.011, thick: deep, ease: 0.003 }, C(own.frog));
      timber(builder, [0, tip[1] + 0.003, tip[2] - 0.006], [0, -deep * 0.5, tip[2] + 0.006], { wide: 0.009, thick: 0.013, across: [1, 0, 0], ease: 0.002, step: Infinity }, wood); // prettier-ignore
      const low = -deep * 0.46,
        sag = slack ? 0.012 : 0;
      timber(builder, [0, low, 0.026], [0, low - sag, long * 0.48], { wide: 0.009, thick: 0.0014, ease: 0, step: Infinity }, hair);
      timber(builder, [0, low - sag, long * 0.48], [0, low, tip[2]], { wide: 0.009, thick: 0.0014, ease: 0, step: Infinity }, hair);
      for (let i = 0; i < frayed; i++) {
        const z = chance() * long * 0.8,
          drop = 0.03 + 0.09 * chance(),
          out = (chance() - 0.5) * 0.06;
        bentRod(builder, [[0, low, z], [out * 0.4, low - drop * 0.6, z + out], [out, low - drop, z + out * 2]], { thick: 0.0006, sides: 3 }, hair); // prettier-ignore
      }
    });
    return { tip: standAt(own, tip) };
  },
);
