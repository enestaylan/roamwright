/**
 * What a cook who sells in the open has: an open roof of posts to stretch canvas over, a hearth built up of masonry with coals in it, and
 * food on a spit to lay across them.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { skewer } from 'roamwright/geometry/props/cookshop-parts.js';
 *
 * skewer(new GeometryBuilder(), { long: 0.6, pieces: 5, fruit: null, of: 'wood' });
 * ```
 *
 * @level part
 * @need a cook who sells in the open: a frame for his canvas, a built hearth, food on a skewer
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { IRON } from './fire-parts.js';
import { WOODEN } from './plank-top.js';
import { bentRod, turned } from './turned.js';

const UNDER_CANVAS = 0.13, // metres from the head of a post to the pole between two, clear of the canvas that sags there
  OVER_POSTS = 0.045, // metres the canvas lies over the heads of the posts
  COURSE = 0.17; // metres: about how high one course of a hearth's stones is

/**
 * Poles for a roof of two slopes, open on every side: three in a row at each end, the middle one higher, with poles along the ridge and both
 * eaves. Its ridge runs along z. Joints: `slopes`, one for the canvas to each side, `right` and `left` the same by name, and `floor`.
 */
export const ridgeFrame = definePart(
  'ridgeFrame',
  {
    wide: [6, 0.6, 30, 'm'], // from eave to eave
    deep: [3.6, 0.4, 40, 'm'], // along its ridge
    high: [2.4, 0.5, 8, 'm'], // its eaves
    rise: [0.65, 0, 5, 'm'], // how much higher its ridge is
    post: [0.11, 0.02, 0.5, 'm'],
    sunk: [0.2, 0, 2, 'm'], // how far the posts go into the ground: as much as it falls under the roof
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, high, rise, post, sunk, wood, detail, seed } = own,
      [x, z] = [wide / 2, deep / 2],
      sides = detail ? 5 : 8,
      chance = mulberry32(seed);
    within(into, 'wood', own, builder => {
      const pole = (from, to, thick) => {
        const tone = 0.85 + 0.3 * chance();
        bentRod(
          builder,
          [from, to],
          { thick, sides, across: [1, 0, 0] },
          C(wood).map(part => part * tone),
        );
      };
      for (const side of [-1, 0, 1]) {
        const head = high + (side ? 0 : rise);
        for (const end of [-1, 1]) pole([side * x, -sunk, end * z], [side * x, head, end * z], post);
        pole([side * x, head - UNDER_CANVAS, -z], [side * x, head - UNDER_CANVAS, z], post * 0.7);
      }
    });
    const slope = side => ({ ...standAt(own, [(side * x) / 2, high + OVER_POSTS, 0], deep, x, { turn: (side * Math.PI) / 2 }), rise });
    return { right: slope(1), left: slope(-1), slopes: [slope(1), slope(-1)], floor: standAt(own, [0, 0, 0], wide, deep, { high }) };
  },
);

/** A hearth built up of dressed stone to the height one works at, hollow at the top for a fire. Joints: `inside`, its bed, and `rim`. */
export const builtHearth = definePart(
  'builtHearth',
  {
    wide: [1.6, 0.3, 12, 'm'],
    deep: [0.75, 0.3, 6, 'm'],
    high: [0.7, 0.15, 3, 'm'],
    wall: [0.11, 0.02, 0.8, 'm'], // how thick it is about the fire
    bed: [0.15, 0.02, 2, 'm'], // how far down the fire lies
    sunk: [0.1, 0, 2, 'm'],
    stone: [0xa68b73],
    soot: [0x3a2c26], // the bed under the fire
    wear: WOODEN.wear,
  },
  (into, own) => {
    const { wide, deep, high, wall, bed, sunk, stone, soot, detail } = own,
      floor = high - bed,
      courses = detail > 1 ? 1 : Math.max(1, Math.round((floor + sunk) / COURSE)),
      each = (floor + sunk) / courses,
      box = (x, z) => [
        [-x, z],
        [x, z],
        [x, -z],
        [-x, -z],
      ];
    within(into, 'stone', own, builder => {
      const { board, flat, chance } = joinersBench(builder, own, stone);
      for (let i = 0; i < courses; i++) {
        const loose = detail ? 0 : chance() * 0.012;
        flat(box(wide / 2 - loose, deep / 2 - loose), each * i - sunk, each * (i + 1) - sunk, { ease: detail ? 0 : 0.009 });
      }
      for (const side of [-1, 1]) {
        const [x, z] = [(side * (wide - wall)) / 2, (side * (deep - wall)) / 2],
          y = floor + bed / 2;
        board([-wide / 2, y, z], [wide / 2, y, z], bed, wall, { across: [0, 1, 0] });
        board([x, y, -deep / 2 + wall], [x, y, deep / 2 - wall], bed, wall, { across: [0, 1, 0] });
      }
    });
    within(into, 'cloth', own, builder =>
      joinersBench(builder, own, soot).flat(box(wide / 2 - wall, deep / 2 - wall), floor, floor + 0.006, { ease: 0 }),
    );
    const [across, along] = [wide - wall * 2, deep - wall * 2];
    return {
      inside: standAt(own, [0, floor + 0.006, 0], across, along, { high: bed }),
      rim: standAt(own, [0, high, 0], across, deep),
    };
  },
);

/** Pieces of meat, and of fruit between them, on a long skewer that lies from back to front over its joint. Joint: `grip`, its
 * near end. */
export const skewer = definePart(
  'skewer',
  {
    wide: [0.075, 0.01, 1, 'm'], // the largest piece on it
    long: [0.95, 0.1, 6, 'm'],
    thick: [0.01, 0.002, 0.2, 'm'],
    pieces: [6, 0, 60],
    along: [0.5, 0, 1], // the share of its length that has food on it
    fruit: [0xc98b35], // every other piece; null for meat alone
    meat: [0x6f3a22],
    over: [false], // it lies across a fire, its rod on its joint and the food hanging below; else it lies on its food
    of: ['iron'], // the skewer itself, or 'wood'
    color: [IRON],
  },
  (into, own) => {
    const { wide, long, thick, pieces, along, fruit, meat, over, of, color, detail, seed } = own,
      chance = mulberry32(seed),
      lies = over ? thick / 2 : wide / 2,
      lying = new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, lies, 0), // what is turned upright, laid towards +z
      placed = { ...own, at: own.at ? own.at.clone().multiply(lying) : lying };
    within(
      into,
      of,
      placed,
      builder =>
      bentRod(builder, [[0, -long / 2, 0], [0, long / 2, 0]], { thick, sides: detail ? 3 : 5, across: [1, 0, 0] }, C(color)), // prettier-ignore
    );
    within(into, 'cloth', placed, builder => {
      const each = (long * along) / Math.max(1, pieces);
      for (let i = 0; i < pieces; i++) {
        const round = fruit !== null && i % 2 === 1,
          half = (wide / 2) * (round ? 0.86 : 0.8 + 0.2 * chance()),
          from = (i - pieces / 2) * each,
          to = from + each * 0.94,
          tone = 0.75 + 0.5 * chance(),
          rim = round ? 0.72 : 0.9,
          middle = detail ? [] : [[half, (from + to) / 2]];
        turned(
          builder,
          [[0, from], [half * (detail ? 1 : rim), from + each * 0.12], ...middle, [half * rim, to - each * 0.12], [0, to]],
          { sides: (round ? 8 : 5) - (detail ? 1 : 0), flat: round ? 1 : 0.85 },
          C(round ? fruit : meat).map(part => part * tone),
        );
      }
    });
    return { grip: standAt(own, [0, lies, long / 2]) };
  },
);
