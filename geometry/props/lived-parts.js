/**
 * What makes a room somebody's own: what is kept on a shelf, a box with its lid, shoes put off, a rack where the washing dries, a line of small lights, prints
 * pinned up over a bed, a soft toy. Each stands upright at its joint, its front to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { keptThings } from 'roamwright/geometry/props/lived-parts.js';
 *
 * keptThings(new GeometryBuilder(), { wide: 0.45, deep: 0.27, high: 0.3, full: 1, seed: 4 }); // books, a box, clothes or a few small things
 * ```
 *
 * @level part
 * @need a shelf with somebody's things on it, a storage box, a pair of shoes, a rack to dry clothes on, fairy lights, prints pinned to a wall, a soft toy
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { bookRow } from './book-parts.js';
import { boot } from './boot-part.js';
import { clothSheet } from './cloth-sheet.js';
import { OVER, UNDER, standAt, within } from './craft.js';
import { drawnSheet } from './drawn-sheet.js';
import { foldedCloth } from './sacking.js';
import { metalBench, STEEL } from './sheet-metal.js';
import { turnedAt } from './turned.js';

const BOXES = [0xe6e4de, 0xb9bcbd, 0x8f8a80, 0xc9b28c, 0x55606b, 0xd8c9c0],
  CLOTHES = [0x2f3b4c, 0xb7babd, 0x7b2f33, 0xe4e0d6, 0x4d5a45, 0x9c8a6d, 0x5d6f86, 0x26282c],
  COVERS = [0x2b4a6b, 0xb23a2e, 0xe3ddcf, 0x2f6652, 0xd29a35, 0x22252b, 0x7b6c9a, 0xdfe5e8],
  TINS = [0xc4402f, 0x2f5a86, 0xe8e6e0, 0x3f7a4f, 0xd8a93c, 0x26282c],
  SHOES = [0xe9e7e1, 0x24262a, 0x6b4a34, 0x3d4b60, 0x8b8f92],
  PLUSH = [0xb08a5e, 0xd9cbb4, 0x6f8fae, 0x9a9da0, 0xc58f98],
  PAPER = 0xf0ece0,
  ANKLE = 0.28, // of a shoe's length, from its middle back to where the leg stands in it
  EDGE = 0.012; // metres a thing keeps from the edges of its shelf

/** A box with a lid that goes over it, for what is not needed now. Joint: `top`. */
export const storageBox = definePart(
  'storageBox',
  {
    wide: [0.38, 0.05, 2, 'm'],
    deep: [0.27, 0.05, 2, 'm'],
    high: [0.24, 0.03, 1.5, 'm'],
    lid: [0.045, 0, 0.3, 'm'], // how deep its lid goes down; 0 for none
    color: [BOXES[0]],
    label: [0xf4f2ea], // on its front; false for none
  },
  (into, own) => {
    const { wide, deep, high, lid, color, label, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      over = lid ? 0.004 : 0;
    within(into, 'cloth', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x + over, 0, -z + over], [x - over, high - lid, z - over], { against: lid ? [...UNDER, ...OVER] : UNDER });
      if (lid) casing([-x, high - lid, -z], [x, high, z], { tone: 1.06 });
      if (label && !detail) {
        const half = Math.min(0.045, wide * 0.2);
        metalBench(builder, own, label).casing([-half, high * 0.36, z - over], [half, high * 0.36 + half * 0.9, z - over + 0.001]);
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

// What one keeps on a board, each written into `[wide, deep, high]` metres of it.
const KEEPS = {
  books(into, own, [wide, deep, high], chance) {
    bookRow(into, { ...own, wide, deep, high: Math.min(high, 0.3), full: 0.45 + 0.5 * chance(), leathers: COVERS, paper: PAPER });
  },
  lying(into, own, [wide, deep, high], chance) {
    const many = 2 + Math.floor(chance() * 4);
    foldedCloth(into, {
      ...{
        ...own,
        wide: Math.min(0.25, wide),
        deep: Math.min(0.18, deep),
        high: Math.min(high * 0.8, many * 0.026),
        lengths: many,
        turned: 0.09,
      },
      colors: Array.from({ length: many }, () => pickR(chance, COVERS)),
    });
  },
  box(into, own, [wide, deep, high], chance) {
    storageBox(into, {
      ...own,
      wide: wide * (0.72 + 0.26 * chance()),
      deep: deep * 0.96,
      high: Math.min(0.26, high * 0.84),
      color: pickR(chance, BOXES),
    });
  },
  clothes(into, own, [wide, deep, high], chance) {
    const many = 2 + Math.floor(chance() * 3);
    foldedCloth(into, {
      ...{
        ...own,
        wide: Math.min(0.34, wide),
        deep: Math.min(0.26, deep),
        high: Math.min(high * 0.85, many * 0.05),
        lengths: many,
        turned: 0.05,
      },
      colors: Array.from({ length: many }, () => pickR(chance, CLOTHES)),
    });
  },
  small(into, own, [wide, deep, high], chance) {
    const many = Math.min(3, Math.floor(wide / 0.12));
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < many; i++) {
        const x = wide * ((i + 0.5) / many - 0.5),
          z = (chance() - 0.5) * deep * 0.4,
          tall = Math.min(high * 0.8, 0.09 + 0.12 * chance()),
          across = 0.028 + 0.016 * chance(),
          color = C(pickR(chance, TINS));
        if (chance() < 0.4) {
          const { casing } = metalBench(builder, own, pickR(chance, TINS)); // a packet, a box of tissues
          casing([x - across * 1.2, 0, z - 0.04], [x + across * 1.2, tall, z + 0.04], { against: UNDER });
        } else
          turnedAt(
            builder,
            new Matrix4().makeTranslation(x, 0, z),
            [[across, 0], [across, tall * 0.88], [across * 0.8, tall * 0.92], [across * 0.8, tall], [0, tall]], // prettier-ignore
            { sides: [14, 8, 5][own.detail] },
            color,
          );
      }
    });
  },
};

/** The names of what `keptThings` puts on a board. */
export const KEPT = Object.freeze(Object.keys(KEEPS));

/** What somebody keeps on one board of a shelf, by its seed: books upright or lying, a box, folded clothes, a few tins and packets; or nothing. No joints. */
export const keptThings = definePart(
  'keptThings',
  {
    wide: [null, 0.08, 6, 'm'],
    deep: [null, 0.08, 1, 'm'],
    high: [null, 0.06, 2, 'm'], // the room over the board
    full: [0.7, 0, 1], // in what share of the boards something is kept
    keeps: [KEPT], // of what it takes one by chance
  },
  (into, own) => {
    const { fits, full, keeps, seed, detail, bone } = own,
      chance = mulberry32(seed * 7331 + 5),
      wide = (own.wide ?? fits?.wide ?? 0.45) - EDGE * 2,
      deep = (own.deep ?? fits?.deep ?? 0.27) - EDGE,
      high = (own.high ?? fits?.high ?? 0.3) - 0.02;
    if (chance() >= full || (detail > 1 && high < 0.12)) return {};
    const kept = keeps[Math.floor(chance() * keeps.length)];
    if (!KEEPS[kept]) throw new Error(`A shelf keeps ${KEPT.join(', ')}, not "${kept}"`);
    KEEPS[kept](into, { at: standAt(own, [0, 0, 0]).at, bone, seed, detail }, [wide, deep, high], chance);
    return {};
  },
);

/** A pair of shoes as somebody stepped out of them, their toes to +z. No joints. */
export const shoePair = definePart(
  'shoePair',
  {
    long: [0.28, 0.12, 0.4, 'm'],
    high: [0.1, 0.05, 0.4, 'm'],
    apart: [0.115, 0.08, 0.6, 'm'], // from the middle of one to that of the other
    strewn: [0.3, 0, 1], // how carelessly they were put off
    leather: [SHOES], // or a list to choose from
    sole: [0xd8d5cc],
  },
  (into, own) => {
    const { long, high, apart, strewn, leather, sole, seed, detail, bone } = own,
      chance = mulberry32(seed * 197 + 3),
      color = pickR(chance, [leather].flat());
    for (const s of [-1, 1]) {
      const { at } = standAt(own, [(s * apart) / 2, 0, (chance() - 0.5) * 0.16 * strewn - ANKLE * long], 0, 0, {
        turn: s * strewn * 0.5 * chance(),
      });
      boot(into, { at, bone, detail, seed: seed + s, long, high, left: s < 0, cuff: 0, strap: false, slack: 0.1, leather: color, sole });
    }
    return {};
  },
);

/** A rack on two crossed pairs of legs, along x, with clothes hung over its bars to dry. Joints: `bars`, the middle of each. */
export const clothesHorse = definePart(
  'clothesHorse',
  {
    wide: [1.05, 0.3, 3, 'm'],
    deep: [0.52, 0.2, 1.5, 'm'],
    high: [0.95, 0.3, 2, 'm'],
    bars: [6, 2, 16],
    hung: [0.6, 0, 1], // in what share of its places something hangs
    cloths: [CLOTHES],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, bars, hung, cloths, color, seed, detail } = own,
      chance = mulberry32(seed * 389 + 11),
      [x, z] = [wide / 2, deep / 2],
      thick = 0.011,
      at = i => -z + (deep * i) / (bars - 1),
      places = 3;
    within(into, 'polished', own, builder => {
      const { tube } = metalBench(builder, own, color);
      for (const s of [-1, 1]) {
        for (const way of [-1, 1])
          tube([[s * (x - (way > 0 ? thick : 0)), 0, -way * z * 0.94], [s * (x - (way > 0 ? thick : 0)), high - thick, way * z]], { thick: 0.016 }); // prettier-ignore
        tube([[s * x, high - thick, -z], [s * x, high - thick, z]], { thick: 0.014 }); // prettier-ignore
      }
      for (let i = 0; i < bars; i++) tube([[-x, high - thick, at(i)], [x, high - thick, at(i)]], { thick: thick * 0.8 }); // prettier-ignore
    });
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < bars; i++)
        for (let j = 0; j < places; j++) {
          if (chance() >= hung * (i % 2 ? 0.75 : 1)) continue;
          const across = (wide / places) * (0.62 + 0.3 * chance()),
            middle = wide * ((j + 0.5) / places - 0.5),
            down = Math.min(high * 0.62, 0.22 + 0.36 * chance()),
            { casing } = metalBench(builder, { ...own, seed: seed + i * 7 + j }, pickR(chance, cloths)),
            top = high - thick * 0.2;
          // it lies over its bar: a fold on top, one side longer than the other
          casing([middle - across / 2, top - down, at(i) + thick * 0.6], [middle + across / 2, top, at(i) + thick * 0.6 + 0.007]);
          casing(
            [middle - across / 2, top - down * (0.6 + 0.3 * chance()), at(i) - thick * 0.6 - 0.007],
            [middle + across / 2, top, at(i) - thick * 0.6],
          );
          if (detail < 2)
            casing(
              [middle - across / 2, top, at(i) - thick * 0.6 - 0.007],
              [middle + across / 2, top + 0.006, at(i) + thick * 0.6 + 0.007],
            );
        }
    });
    return { bars: Array.from({ length: bars }, (_, i) => standAt(own, [0, high, at(i)], wide)) };
  },
);

/** A thin wire along a wall, slack between its pins, with small lights on it. It hangs down from its joint, which is on the wall. No joints. */
export const wallLights = definePart(
  'wallLights',
  {
    wide: [1.9, 0.3, 30, 'm'],
    sag: [0.09, 0, 2, 'm'], // between two pins
    held: [3, 1, 60], // how many such stretches
    every: [0.11, 0.03, 3, 'm'], // from one light to the next
    lit: [true],
    light: [0xffd79a],
    wire: [0xd9d6cc],
  },
  (into, own) => {
    const { wide, sag, held, every, lit, light, wire, detail } = own,
      many = Math.floor(wide / every / (detail > 1 ? 2 : 1)),
      place = share => [wide * (share - 0.5), -sag * Math.sin(((share * held) % 1) * Math.PI) - 0.004, 0.008],
      steps = held * [8, 4, 2][detail];
    within(into, 'cloth', own, builder =>
      metalBench(builder, own, wire).tube(
        Array.from({ length: steps + 1 }, (_, i) => place(i / steps)),
        { thick: 0.005 },
      ),
    );
    within(into, lit ? 'glow' : 'cloth', own, builder => {
      const { casing } = metalBench(builder, own, light);
      for (let i = 0; i < many; i++) {
        const [x, y, z] = place((i + 0.5) / many);
        casing([x - 0.005, y - 0.019, z - 0.005], [x + 0.005, y - 0.003, z + 0.005]);
      }
    });
    return {};
  },
);

/** Prints and photographs pinned to a wall in rows, none quite straight. The foot of the lowest row stands on the joint. No joints. */
export const pinnedPrints = definePart(
  'pinnedPrints',
  {
    wide: [0.8, 0.1, 6, 'm'],
    high: [0.5, 0.1, 3, 'm'],
    across: [4, 1, 20],
    down: [2, 1, 12],
    fewer: [0.2, 0, 1], // what share of the places is bare
    shows: [['land', 'sketch', 'poster']], // as `drawnSheet` takes it
  },
  (into, own) => {
    const { wide, high, across, down, fewer, shows, seed, detail, bone } = own,
      chance = mulberry32(seed * 571 + 9);
    for (let i = 0; i < across; i++)
      for (let j = 0; j < down; j++) {
        if (chance() < fewer) continue;
        const [w, h] = [(wide / across) * (0.72 + 0.16 * chance()), (high / down) * (0.76 + 0.14 * chance())],
          lean = new Matrix4().makeRotationZ((chance() - 0.5) * 0.09),
          { at } = standAt(own, [wide * ((i + 0.5) / across - 0.5), (high * (j + 0.05)) / down, 0]);
        drawnSheet(into, {
          at: at.multiply(lean),
          bone,
          detail: Math.max(1, detail),
          seed: seed + i * 13 + j * 101,
          wide: w,
          high: h,
          shows,
          curls: 0,
        });
      }
    return {};
  },
);

/** A blanket laid across the foot of a bed, creased where somebody sat, along x over the breadth of the bed. No joints. */
export const bedThrow = definePart(
  'bedThrow',
  {
    wide: [0.88, 0.2, 3, 'm'], // across the bed
    deep: [0.58, 0.15, 2.5, 'm'], // how much of its length it covers
    lifts: [0.03, 0.005, 0.2, 'm'], // how high it lies over the cover under it
    cloth: [COVERS[1]],
    stripes: [null], // colours of the bands at its two ends, from the edge inward; none if not said
  },
  (into, own) => {
    const { wide, deep, lifts, cloth, stripes, seed, detail } = own,
      chance = mulberry32(seed * 683 + 5),
      [first, second] = [chance() * 6, chance() * 6],
      skew = (chance() - 0.5) * 0.05,
      plain = C(cloth),
      bands = (stripes ?? []).map(one => C(one)),
      edge = share => Math.min(1, share * 14, (1 - share) * 14), // it comes down to the cover at its hems
      at = (u, v) => {
        const crease = Math.sin(u * 9 + first + v * 4) * Math.sin(v * 7 + second) + 0.5 * Math.sin(u * 21 + v * 9 + second);
        return [
          (u - 0.5) * wide + skew * (v - 0.5),
          Math.min(edge(u), edge(v)) * (lifts + crease * lifts * 0.22),
          (v - 0.5) * deep + 0.012 * Math.sin(u * 6 + first),
        ];
      },
      steps = (many, coarse) => Array.from({ length: [many, coarse, 3][detail] + 1 }, (_, i) => i / [many, coarse, 3][detail]),
      hem = [0.04, 0.96];
    within(into, 'cloth', own, builder =>
      clothSheet(builder, {
        across: [...new Set([...steps(16, 6), ...hem])].sort((a, b) => a - b),
        down: [...new Set([...steps(12, 5), ...hem])].sort((a, b) => a - b),
        at,
        color: (u, v) => bands[Math.floor(Math.min(v, 1 - v) * 12)] ?? plain,
        tone: (u, v) => 0.94 + 0.08 * Math.sin(u * 9 + first + v * 4),
      }),
    );
    return {};
  },
);

/** A bear or another beast of plush, sitting, its face to +z. No joints. */
export const softToy = definePart(
  'softToy',
  {
    high: [0.26, 0.06, 1.5, 'm'],
    color: [PLUSH], // or a list to choose from
  },
  (into, own) => {
    const { high, seed, detail } = own,
      plush = C(pickR(mulberry32(seed * 41 + 7), [own.color].flat())),
      steps = [7, 5, 4][detail],
      // a round of plush: its middle and its half sizes, as shares of the height
      round = (builder, [x, y, z], [across, up], tone = 1) =>
        turnedAt(
          builder,
          new Matrix4().makeTranslation(x * high, y * high, z * high),
          Array.from({ length: steps + 1 }, (_, i) => {
            const angle = (i / steps) * Math.PI;
            return [Math.sin(angle) * across * high, -Math.cos(angle) * up * high, tone];
          }),
          { sides: [12, 8, 5][detail] },
          plush,
        );
    within(into, 'cloth', own, builder => {
      round(builder, [0, 0.29, 0], [0.24, 0.29]);
      round(builder, [0, 0.72, 0.02], [0.2, 0.19]);
      if (detail > 1) return;
      for (const s of [-1, 1]) {
        round(builder, [s * 0.15, 0.92, 0], [0.075, 0.08], 0.9);
        round(builder, [s * 0.16, 0.1, 0.22], [0.1, 0.1], 1.05);
        round(builder, [s * 0.24, 0.4, 0.07], [0.08, 0.15], 0.95);
      }
      round(builder, [0, 0.67, 0.18], [0.085, 0.07], 1.15);
    });
    return {};
  },
);
