/**
 * What stands about a study, a council's chamber and a tavern besides the furniture: a ladder leant on the shelves, a globe of the heavens in its ring, a
 * speaker's lectern, a wall's panel of carved wood, the slate where debts are kept, a keg's tap, a fire's poker and tongs, and a plate stood on its
 * edge.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { lectern, tallySlate } from 'roamwright/geometry/props/chamber-parts.js';
 *
 * const { top } = lectern(new GeometryBuilder(), { high: 1.1 }); // a book lies on it at `top`
 * tallySlate(new GeometryBuilder(), { wide: 0.7, high: 0.5, seed: 3 }); // on the wall behind it
 * ```
 *
 * @level part
 * @need a ladder to lean, a globe, a lectern, a wooden panel for a wall, a slate of debts, a keg's tap, a poker and tongs, or a plate on its edge
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { box, C, TRS } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const BRASS = 0x9b7a3c;

/** A ladder leaning back on what is behind it, its feet at the joint. */
export const leaningLadder = definePart(
  'leaningLadder',
  {
    long: [2.9, 0.4, 30, 'm'],
    wide: [0.46, 0.15, 3, 'm'],
    leans: [0.19, 0, 1.5, 'rad'], // from the upright
    rungs: [9, 2, 90],
    thick: [0.05, 0.015, 0.3, 'm'],
    ...WOODEN,
  },
  (into, own) => {
    const { long, wide, leans, rungs, thick, wood } = own,
      at = (x, up) => [x, up * Math.cos(leans), -up * Math.sin(leans)];
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (const x of [-wide / 2, wide / 2]) board(at(x, 0), at(x, long), thick, thick);
      for (let i = 1; i <= rungs; i++) {
        const up = (long * i) / (rungs + 1);
        board(at(-wide / 2, up), at(wide / 2, up), thick * 0.7, thick * 0.7, { tone: 1.08 });
      }
    });
    return {};
  },
);

/** A globe that turns in a ring of metal on a turned foot. Joint: `middle`. */
export const standingGlobe = definePart(
  'standingGlobe',
  {
    wide: [0.24, 0.03, 6, 'm'], // the ball's
    high: [0.36, 0.05, 9, 'm'], // to the ball's crown
    tips: [0.41, 0, 1.57, 'rad'], // its axis from the upright
    ball: [BRASS],
    metal: [0x6b532a], // its ring and its foot
    of: ['iron'], // the ball's stuff
  },
  (into, own) => {
    const { wide, high, tips, ball, metal, of, detail } = own,
      radius = wide / 2,
      middle = high - radius,
      wire = Math.max(0.004, wide * 0.022),
      sides = sidesFor(radius, detail),
      steps = detail ? 6 : 12,
      dome = Array.from({ length: steps + 1 }, (_, i) => {
        const angle = (i / steps) * Math.PI;
        return [Math.sin(angle) * radius, middle - Math.cos(angle) * radius];
      });
    within(into, of, own, builder => turned(builder, dome, { sides }, C(ball)));
    within(into, 'iron', own, builder => {
      const color = C(metal),
        stand = [[wide * 0.34, 0], [wide * 0.34, high * 0.03], [wide * 0.12, high * 0.09], [wide * 0.07, middle - radius - wire], [0, middle - radius]]; // prettier-ignore
      turned(builder, stand, { sides: Math.max(6, sides - 4) }, color);
      const { board } = joinersBench(builder, { seed: 1, detail, wear: 0 }, metal),
        around = detail ? 10 : 20,
        point = i => {
          const angle = tips + (i / around) * TAU;
          return [Math.sin(angle) * (radius + wire * 2), middle + Math.cos(angle) * (radius + wire * 2), 0];
        };
      for (let i = 0; i < around; i++) board(point(i), point(i + 1), wire * 2.4, wire);
    });
    return { middle: standAt(own, [0, middle, 0]) };
  },
);

/** A speaker's desk: a panelled body on a plinth under a top that slopes towards whoever stands behind it, at -z. Joint: `top`, along its slope. */
export const lectern = definePart(
  'lectern',
  {
    wide: [0.6, 0.2, 4, 'm'],
    deep: [0.5, 0.15, 4, 'm'],
    high: [1.08, 0.3, 6, 'm'], // to the top's higher edge, at the front
    slope: [0.25, 0, 1, 'rad'],
    ...WOODEN,
  },
  (into, own) => {
    const { wide, deep, high, slope, wood } = own,
      drop = Math.tan(slope) * deep,
      body = high - drop - 0.05,
      [half, back] = [wide * 0.42, deep * 0.4];
    within(into, 'wood', own, builder => {
      const { board, flat } = joinersBench(builder, own, wood),
        oblong = (x, z) => [[-x, -z], [-x, z], [x, z], [x, -z]]; // prettier-ignore
      flat(oblong(half + 0.05, back + 0.05), 0, 0.09, { tone: 0.8 });
      flat(oblong(half - 0.02, back - 0.02), 0.09, body, { tone: 0.82 });
      for (const x of [-half, half]) for (const z of [-back, back]) board([x, 0.09, z], [x, body, z], 0.07, 0.07); // prettier-ignore
      for (const y of [0.16, body - 0.05]) for (const z of [-back, back]) board([-half, y, z], [half, y, z], 0.09, 0.05, { tone: 1.05 });
      for (const x of [-half, 0, half]) board([x, body, back], [x, high - 0.05, back], 0.05, 0.04);
      const [low, up] = [[0, high - drop - 0.02, -deep / 2], [0, high - 0.02, deep / 2]]; // prettier-ignore
      board(low, up, wide, 0.04, { across: [1, 0, 0], tone: 1.12 });
      board([-wide / 2, low[1] + 0.03, low[2]], [wide / 2, low[1] + 0.03, low[2]], 0.04, 0.03, { tone: 1.1 }); // the lip a book rests on
    });
    const top = standAt(own, [0, high - drop / 2, 0], wide, deep);
    top.at.multiply(new Matrix4().makeRotationX(-slope));
    return { top };
  },
);

/** A panel of joined wood on the wall behind it: stiles and rails round fields that stand a little proud, under a moulded head. */
export const wallPanel = definePart(
  'wallPanel',
  {
    wide: [3, 0.3, 40, 'm'],
    high: [2.4, 0.3, 30, 'm'],
    fields: [[null, null]], // how many beside and over one another; by its size, where it is not said
    ...WOODEN,
  },
  (into, own) => {
    const { wide, high, fields, wood } = own,
      [across, up] = [fields[0] ?? Math.max(1, Math.round(wide / 0.9)), fields[1] ?? Math.max(1, Math.round(high / 1.2))],
      rail = 0.12,
      [stepX, stepY] = [(wide - rail) / across, (high - rail) / up];
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      board([0, 0, 0.02], [0, high, 0.02], wide, 0.04, { tone: 0.8 });
      for (let i = 0; i <= across; i++) board([-wide / 2 + rail / 2 + i * stepX, 0, 0.055], [-wide / 2 + rail / 2 + i * stepX, high, 0.055], rail, 0.035); // prettier-ignore
      for (let j = 0; j <= up; j++) board([-wide / 2, rail / 2 + j * stepY, 0.062], [wide / 2, rail / 2 + j * stepY, 0.062], rail, 0.035, { tone: 1.08 }); // prettier-ignore
      for (let i = 0; i < across; i++)
        for (let j = 0; j < up; j++) {
          const [x, y] = [-wide / 2 + rail / 2 + (i + 0.5) * stepX, rail / 2 + j * stepY];
          board([x, y + rail * 1.1, 0.05], [x, y + stepY - rail * 1.1, 0.05], stepX - rail * 2.2, 0.025, { tone: 1.02 });
        }
      board([-wide / 2 - 0.04, high + 0.03, 0.07], [wide / 2 + 0.04, high + 0.03, 0.07], 0.09, 0.14, { tone: 1.15 });
    });
    return { top: standAt(own, [0, high + 0.075, 0.07], wide, 0.14) };
  },
);

/** A slate in a wooden frame, on the wall behind it or leaning there, with tallies chalked on it in fives. */
export const tallySlate = definePart(
  'tallySlate',
  {
    wide: [0.76, 0.1, 6, 'm'],
    high: [0.56, 0.1, 6, 'm'],
    rows: [4, 0, 30], // of tallies
    slate: [0x3a3c3e],
    chalk: [0xb9b8b0],
    ...WOODEN,
  },
  (into, own) => {
    const { wide, high, rows, slate, chalk, wood, detail, seed } = own,
      chance = mulberry32(seed),
      frame = Math.min(wide, high) * 0.06,
      inner = wide / 2 - frame * 1.5;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (const y of [frame / 2, high - frame / 2]) board([-wide / 2, y, 0.015], [wide / 2, y, 0.015], frame, 0.03);
      for (const x of [-1, 1]) board([x * (wide - frame) * 0.5, frame, 0.015], [x * (wide - frame) * 0.5, high - frame, 0.015], frame, 0.03); // prettier-ignore
    });
    within(into, 'cloth', own, builder => {
      builder.box(0, frame, 0.008, wide - 2 * frame, high - 2 * frame, 0.014, C(slate));
      if (detail > 1) return;
      const white = C(chalk),
        tall = ((high - 2 * frame) / Math.max(1, rows)) * 0.6,
        pen = 0.005,
        stroke = (x, y, turn = 0) => builder.add(box, white, TRS(x, y, 0.0155, pen, tall, 0.002, 0, 0, turn));
      for (let row = 0; row < rows; row++) {
        const y = high - frame - ((row + 0.72) * (high - 2 * frame)) / rows;
        for (let k = 0, x = -inner * (0.95 - 0.1 * chance()), owed = 3 + Math.floor(chance() * 14); k < owed && x < inner; k++) {
          if (k % 5 === 4) stroke(x - 0.012, y + tall * 0.1, 1.05);
          else stroke(x, y, (chance() - 0.5) * 0.16);
          x += k % 5 === 4 ? 0.035 : 0.026;
        }
      }
    });
    return {};
  },
);

/** The tap in a cask's head: out of what it is driven into along the joint's own upright, its spout to the front. For one that lies that is down. */
export const kegTap = definePart(
  'kegTap',
  {
    long: [0.13, 0.03, 1, 'm'],
    aside: [0.1, -2, 2, 'm'], // how far from the middle of the head, towards its spout
    color: [BRASS],
    wood: [0x5a4028], // its key
  },
  (into, own) => {
    const { long, aside, color, wood } = own;
    within(into, 'iron', own, builder => {
      const { board } = joinersBench(builder, { ...own, wear: 0.4 }, color);
      board([0, -0.02, aside], [0, long, aside], 0.026, 0.026);
      board([0, long - 0.016, aside - 0.012], [0, long - 0.012, aside + 0.055], 0.022, 0.022);
    });
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, { ...own, wear: 0.4 }, wood);
      board([0, long * 0.62, aside], [0, long * 0.62, aside - 0.055], 0.016, 0.016);
      board([-0.03, long * 0.62, aside - 0.058], [0.03, long * 0.62, aside - 0.058], 0.016, 0.016);
    });
    return {};
  },
);

/** A poker and a pair of tongs leaning side by side on what is behind them. */
export const fireIrons = definePart(
  'fireIrons',
  { long: [0.85, 0.2, 4, 'm'], leans: [0.09, 0, 1, 'rad'], apart: [0.09, 0.02, 1, 'm'], thick: [0.014, 0.004, 0.1, 'm'], iron: [0x3a3633] },
  (into, own) => {
    const { long, leans, apart, thick, iron } = own,
      at = (x, up, out = 0) => [x, up * Math.cos(leans), out - up * Math.sin(leans)];
    within(into, 'iron', own, builder => {
      const { board } = joinersBench(builder, { ...own, wear: 0.3 }, iron);
      board(at(-apart / 2, 0), at(-apart / 2, long), thick, thick);
      board(at(-apart / 2, 0.05), at(-apart / 2 - 0.05, 0.085), thick, thick); // the poker's hook,
      board(at(-apart / 2 - 0.025, long), at(-apart / 2 + 0.025, long), thick * 1.6, thick * 1.6); // and its grip
      for (const side of [-1, 1]) {
        board(at(apart / 2 + side * 0.012, 0), at(apart / 2 + side * 0.028, long * 0.6), thick * 0.8, thick * 0.8);
        board(at(apart / 2 + side * 0.028, long * 0.6), at(apart / 2, long * 0.92), thick * 0.8, thick * 0.8);
      }
    });
    return {};
  },
);

/** A plate stood on its edge against what is behind it, its face to the front. */
export const proppedPlate = definePart(
  'proppedPlate',
  {
    wide: [0.3, 0.05, 3, 'm'],
    leans: [0.2, 0, 1.5, 'rad'], // back from the upright
    of: ['iron'],
    color: [0x9a9894],
  },
  (into, own) => {
    const { wide, leans, of, color, detail } = own,
      radius = wide / 2,
      face = [[0, 0.004], [radius * 0.62, 0.004], [radius * 0.7, 0.014], [radius, 0.02], [radius, 0.024], [radius * 0.68, 0.018], [radius * 0.6, 0.009], [0, 0.009]], // prettier-ignore
      up = new Matrix4().makeRotationX(Math.PI / 2 - leans).setPosition(0, radius * Math.cos(leans), -radius * Math.sin(leans)),
      at = own.at ? own.at.clone().multiply(up) : up;
    within(into, of, { ...own, at }, builder => turned(builder, face, { sides: sidesFor(radius, detail) }, C(color)));
    return {};
  },
);
