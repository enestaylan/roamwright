/**
 * Where a shop is left by: the counter with a belt that carries the goods to who sells them, the number over the lane, the arms and posts of the way in, and the basket on wheels. Each stands
 * at its joint, x along it.
 *
 * ```js
 * import { beltCounter, laneSign, trolleys } from 'roamwright/geometry/props/checkout-parts.js';
 *
 * const { mast, belt } = beltCounter(into, { wide: 3.4 }); // the buyers pass at its front, +z
 * laneSign(into, { at: mast.at, isOpen: true }); // its joints `faces` take the number: `letterRow`
 * trolleys(into, { count: 9 }); // one pushed into the other, the first at the joint
 * ```
 *
 * @level part
 * @need a checkout with a conveyor belt, a shopping trolley, baskets, the gate of a supermarket
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { FACES, OVER, standAt, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { turnedAt } from './turned.js';

/**
 * The counter of a till. From its left end: the belt, the place where the goods are read, the well they come to rest in. Who sells sits behind it, at -z. Joints: `belt`, `reader`, `well`, `till` (turned to who sells), `seat`, `mast`
 * (where a lane's sign stands), `head` (its left end, for a little shelf), `front`, `body` (what of it bars the way).
 */
export const beltCounter = definePart(
  'beltCounter',
  {
    wide: [3.4, 1.6, 8, 'm'],
    deep: [0.62, 0.4, 1.2, 'm'],
    high: [0.86, 0.6, 1.1, 'm'],
    belt: [0.5, 0.2, 0.75], // the share of its length that is belt
    rest: [0.3, 0.1, 0.6], // and that is well
    wing: [0.5, 0, 1.2, 'm'], // how far the desk of who sells goes back
    guard: [0.1, 0, 0.4, 'm'], // the edge towards who buys
    color: [0xd9dbd8],
    trim: [0xb3262b],
    top: [STEEL],
    glass: [0x16181a], // of the reader, and the red light under it
    beam: [0x5a1514],
  },
  (into, own) => {
    const { wide, deep, high, belt, rest, wing, guard, color, trim, top, glass, beam } = own,
      [x, z] = [wide / 2, deep / 2],
      beltTo = -x + wide * belt,
      wellFrom = x - wide * rest,
      middle = (beltTo + wellFrom) / 2,
      sunk = 0.14;
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x + 0.02, 0, -z + 0.04], [x - 0.02, 0.09, z - 0.04], { tone: 0.35, against: OVER });
      casing([-x, 0.09, -z], [wellFrom, high - 0.05, z], { against: OVER });
      casing([wellFrom, 0.09, -z], [x, high - sunk - 0.02, z], { against: OVER });
      for (const s of [-1, 1])
        casing([wellFrom, high - sunk - 0.02, Math.min(s * z, s * (z - 0.03))], [x, high, Math.max(s * z, s * (z - 0.03))], {});
      casing([x - 0.03, high - sunk - 0.02, -z + 0.03], [x, high, z - 0.03], { against: FACES });
      if (wing) casing([middle - 0.36, 0.09, -z - wing], [middle - 0.32, high - 0.05, -z], { against: FACES });
    });
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, { ...own, seed: own.seed + 1 }, trim);
      casing([-x - 0.004, high * 0.62, z - 0.01], [x + 0.004, high * 0.76, z + 0.004], { against: [[0, 0, -1]] });
      if (guard) casing([-x, high, z - 0.03], [wellFrom, high + guard, z], {});
    });
    within(into, 'polished', own, builder => {
      const { casing, tube } = metalBench(builder, own, top),
        [front, back] = [z - (guard ? 0.03 : 0), -z];
      casing([-x, high - 0.05, back], [-x + 0.05, high + 0.004, front], {});
      casing([-x + 0.05, high - 0.05, front - 0.06], [beltTo, high + 0.004, front], { against: [[1, 0, 0]] });
      casing([-x + 0.05, high - 0.05, back], [beltTo, high + 0.004, back + 0.06], { against: [[1, 0, 0]] });
      casing([beltTo, high - 0.05, back], [wellFrom, high + 0.004, front], {});
      casing([wellFrom, high - sunk - 0.02, -z + 0.03], [x - 0.03, high - sunk, z - 0.03], { tone: 0.95 });
      if (wing) casing([middle - 0.36, high - 0.05, -z - wing], [middle + 0.12, high - 0.02, -z], {});
      // the bar one lays between one's own goods and another's
      casing([-x + wide * belt * 0.42, high + 0.004, -z + 0.09], [-x + wide * belt * 0.42 + 0.035, high + 0.04, z - 0.12], { tone: 0.5 });
      if (guard) tube([[-x + 0.02, high + guard + 0.02, z - 0.015], [wellFrom - 0.02, high + guard + 0.02, z - 0.015]], { thick: 0.025 }); // prettier-ignore
    });
    within(into, 'cloth', own, builder =>
      builder.box(
        (-x + 0.05 + beltTo) / 2,
        high - 0.03,
        (guard ? -0.03 : 0) / 2,
        beltTo + x - 0.05,
        0.03,
        deep - 0.12 - (guard ? 0.03 : 0),
        C(RUBBER).map(value => value * 1.6),
      ),
    );
    within(into, 'polished', own, builder => {
      builder.box(middle, high + 0.004, 0, 0.32, 0.004, 0.36, C(glass));
      builder.box(middle, high + 0.008, 0, 0.16, 0.002, 0.16, C(beam));
    });
    return {
      belt: standAt(own, [(-x + 0.05 + beltTo) / 2, high, 0], beltTo + x - 0.12, deep - 0.2, { high: 0.35 }),
      reader: standAt(own, [middle, high + 0.01, 0], 0.32, 0.36),
      well: standAt(own, [(wellFrom + x) / 2, high - sunk, 0], x - wellFrom - 0.08, deep - 0.1, { high: 0.35 }),
      till: standAt(own, [middle + 0.05, high + 0.004, -z + 0.12], 0.4, 0.3, { turn: Math.PI }),
      seat: standAt(own, [middle + 0.05, 0, -z - Math.max(0.42, wing * 0.8)], 0.5, 0.5),
      mast: standAt(own, [wellFrom + 0.06, high, -z + 0.05]),
      head: standAt(own, [-x, 0, 0], deep, 0.3, { turn: -Math.PI / 2, high }),
      front: standAt(own, [0, 0, z], wide, deep, { high }),
      body: standAt(own, [0, 0, 0], wide, deep, { high }),
    };
  },
);

/** What stands or hangs over a lane: a lit box on a mast. Joints: `faces`, before and behind, for its number. */
export const laneSign = definePart(
  'laneSign',
  {
    wide: [0.34, 0.1, 2, 'm'],
    tall: [0.34, 0.1, 1, 'm'],
    mast: [1.35, 0, 4, 'm'], // from its joint up to the box
    isOpen: [true],
    color: [0xd8dcda], // of the box, where nobody sells
    lit: [0x4fc26a], // where somebody does
    frame: [0x34383a],
  },
  (into, own) => {
    const { wide, tall, mast, isOpen, color, lit, frame } = own;
    within(into, 'iron', own, builder => {
      const { casing, tube } = metalBench(builder, own, frame);
      if (mast) tube([[0, 0, 0], [0, mast + 0.02, 0]], { thick: 0.035 }); // prettier-ignore
      casing([-wide / 2, mast, -0.06], [wide / 2, mast + 0.02, 0.06]);
      casing([-wide / 2, mast + tall - 0.02, -0.06], [wide / 2, mast + tall, 0.06]);
      for (const s of [-1, 1])
        casing(
          [Math.min(s * wide, s * (wide - 0.04)) / 2, mast + 0.02, -0.06],
          [Math.max(s * wide, s * (wide - 0.04)) / 2, mast + tall - 0.02, 0.06],
        );
    });
    within(into, isOpen ? 'glow' : 'polished', own, builder =>
      builder.box(
        0,
        mast + 0.02,
        0,
        wide - 0.04,
        tall - 0.04,
        0.1,
        C(isOpen ? lit : color).map(value => value * (isOpen ? 0.45 : 1)),
      ),
    );
    return {
      faces: [0, Math.PI].map(turn =>
        standAt(own, [0, mast + tall * 0.21, Math.cos(turn) * 0.052], wide * 0.8, undefined, { turn, high: tall * 0.6 }),
      ),
    };
  },
);

const WHEEL = [[0, -0.013], [0.03, -0.013], [0.05, -0.012], [0.055, -0.006], [0.055, 0.006], [0.05, 0.012], [0.03, 0.013], [0, 0.013]]; // prettier-ignore

// One basket on wheels, its handle at the joint and its nose to +z, moved on by `on` metres.
function oneTrolley({ casing, plate, tube }, wheels, own, on, isLast) {
  const { long, wide, high, seat, detail } = own,
    [x, bars] = [wide / 2, detail ? 3 : 7],
    [low, top] = [high * 0.52, high * 0.93],
    thin = { ease: 0 },
    // it is narrower at its nose, so that one goes into the other
    side = z => x * (1 - 0.2 * (z / long)),
    floorAt = z => low + 0.05 * (z / long),
    topAt = z => top - 0.05 * (z / long),
    z0 = 0.1,
    z1 = long;
  for (const way of [-1, 1]) {
    plate([way * side(z0), topAt(z0), on + z0], [way * side(z1), topAt(z1), on + z1], 0.014, 0.014, thin);
    plate([way * side(z0) * 0.94, floorAt(z0), on + z0], [way * side(z1) * 0.94, floorAt(z1), on + z1], 0.012, 0.012, thin);
    if (detail < 2)
      for (let i = 0; i <= bars + 2; i++) {
        const z = z0 + ((z1 - z0) * i) / (bars + 2);
        plate([way * side(z) * 0.94, floorAt(z), on + z], [way * side(z), topAt(z), on + z], 0.005, 0.005, { ...thin, tone: 0.95 });
      }
    for (let i = 1; i < (detail ? 2 : 4); i++) {
      const up = i / (detail ? 2 : 4);
      plate(
        [way * side(z0) * (0.94 + 0.06 * up), floorAt(z0) + (topAt(z0) - floorAt(z0)) * up, on + z0],
        [way * side(z1) * (0.94 + 0.06 * up), floorAt(z1) + (topAt(z1) - floorAt(z1)) * up, on + z1],
        0.005,
        0.005,
        thin,
      );
    }
    // its frame: down from the handle, along the ground, up to the nose
    tube([[way * x, high, on], [way * x, high * 0.86, on + 0.03], [way * x * 0.98, 0.16, on + 0.08], [way * side(long) * 0.95, 0.13, on + long * 0.92]], { thick: 0.022, bend: detail ? 0 : 0.05 }); // prettier-ignore
    plate(
      [way * side(long * 0.8) * 0.95, 0.13, on + long * 0.8],
      [way * side(long * 0.8) * 0.94, floorAt(long * 0.8), on + long * 0.8],
      0.02,
      0.02,
      thin,
    );
    for (const z of [0.1, long * 0.86]) {
      // The fork straddles the tyre and meets the sloping bottom tube above its swivel.
      const centre = way * side(z) * 0.95,
        along = (z - 0.08) / (long * 0.92 - 0.08),
        frame = 0.16 - 0.03 * along;
      wheels([centre, 0.055, on + z], detail ? 8 : 16);
      for (const offset of [-0.017, 0.017]) plate([centre + offset, 0.052, on + z], [centre + offset, 0.12, on + z], 0.008, 0.022, thin);
      plate([centre, 0.115, on + z], [centre, frame, on + z], 0.043, 0.024, thin);
    }
  }
  for (let i = 0; i <= bars; i++) {
    const u = (i / bars) * 2 - 1;
    plate([u * side(z0) * 0.94, floorAt(z0), on + z0], [u * side(z1) * 0.94, floorAt(z1), on + z1], 0.005, 0.005, thin);
    if (detail < 2) plate([u * side(z1) * 0.94, floorAt(z1), on + z1], [u * side(z1), topAt(z1), on + z1], 0.005, 0.005, thin);
    if (seat && !isLast) continue;
    plate([u * side(z0) * 0.94, floorAt(z0), on + z0], [u * side(z0), topAt(z0), on + z0], 0.005, 0.005, thin);
  }
  for (const [z, y] of [[z1, topAt(z1)], [z1, floorAt(z1)], [z0, topAt(z0)], [z0, floorAt(z0)]]) casing([-side(z), y - 0.006, on + z - 0.006], [side(z), y + 0.006, on + z + 0.006], thin); // prettier-ignore
}

/**
 * Baskets on wheels, one, or a row of them pushed into each other. The handle of the last is at the joint, their noses to +z. Joints: `handle`, for two hands; `basket`, its floor; `rows`, where each of them stands.
 */
export const trolleys = definePart(
  'trolleys',
  {
    count: [1, 1, 40],
    every: [0.24, 0.1, 2, 'm'], // from one to the next
    long: [0.92, 0.4, 1.6, 'm'],
    wide: [0.56, 0.3, 1, 'm'],
    high: [1.02, 0.6, 1.3, 'm'],
    seat: [true],
    metal: [0xb9bfc1],
    grip: [0xb3262b],
  },
  (into, own) => {
    const { count, every, long, wide, high, metal, grip } = own;
    within(into, 'polished', own, builder => {
      const bench = metalBench(builder, own, metal),
        rubber = C(RUBBER),
        lying = new Matrix4().makeRotationZ(Math.PI / 2),
        // a castor's wheel, its axle across
        wheels = (middle, sides) => turnedAt(builder, new Matrix4().makeTranslation(...middle).multiply(lying), WHEEL, { sides }, rubber);
      for (let i = 0; i < count; i++)
        oneTrolley(bench, wheels, { ...own, detail: Math.max(own.detail, count > 3 && i ? 1 : 0) }, i * every, i === count - 1);
    });
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, grip);
      for (let i = 0; i < count; i++) tube([[-wide / 2, high, i * every], [wide / 2, high, i * every]], { thick: 0.032 }); // prettier-ignore
    });
    return {
      handle: standAt(own, [0, high, 0], wide),
      basket: standAt(own, [0, high * 0.52 + 0.01, 0.1 + long / 2], wide * 0.76, long - 0.16, { high: high * 0.36 }),
      rows: Array.from({ length: count }, (_, i) => standAt(own, [0, 0, i * every], wide, every)),
    };
  },
);

/** Baskets for the hand, one in the other. Joint: `top`. */
export const handBaskets = definePart(
  'handBaskets',
  {
    count: [6, 1, 30],
    wide: [0.46, 0.2, 0.8, 'm'],
    deep: [0.31, 0.15, 0.6, 'm'],
    high: [0.23, 0.1, 0.5, 'm'],
    color: [0xb3262b],
    handle: [0x34383a],
  },
  (into, own) => {
    const { count, wide, deep, high, color, handle, detail } = own,
      step = 0.05,
      wall = 0.006;
    within(into, 'polished', own, builder => {
      const { plate, casing } = metalBench(builder, own, color);
      for (let i = 0; i < count; i++) {
        const y = i * step,
          open = { ease: 0 };
        casing([-wide * 0.42, y, -deep * 0.42], [wide * 0.42, y + wall, deep * 0.42], open);
        // its sides, closed below and in bars above
        for (const turn of [0, 1, 2, 3]) {
          const [long, out] = turn % 2 ? [deep, wide / 2] : [wide, deep / 2],
            [c, s] = [Math.cos((turn * Math.PI) / 2), Math.sin((turn * Math.PI) / 2)],
            put = (u, v, h) => [u * c + v * s, y + h, -u * s + v * c],
            across = [c, 0, -s];
          if (i < count - 1 && i > 0) {
            plate(put(0, out * 0.97, high * 0.6), put(0, out, high), long, wall, { ...open, across });
            continue;
          }
          plate(put(0, out * 0.84, 0), put(0, out * 0.9, high * 0.4), long * 0.88, wall, { ...open, across });
          plate(put(0, out * 0.985, high * 0.88), put(0, out, high), long, wall * 2, { ...open, across });
          if (detail) {
            plate(put(0, out * 0.9, high * 0.4), put(0, out * 0.985, high * 0.9), long * 0.94, wall, { ...open, across }); // from afar its bars run together
            continue;
          }
          const bars = Math.round(long / 0.045);
          for (let k = 0; k <= bars; k++)
            plate(
              put((k / bars - 0.5) * long * 0.92, out * 0.9, high * 0.4),
              put((k / bars - 0.5) * long * 0.98, out * 0.985, high * 0.9),
              0.012,
              wall,
              { ...open, across },
            );
        }
      }
    });
    const top = (count - 1) * step + high;
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, handle);
      for (const s of [-1, 1]) tube([[-wide / 2, top - 0.01, s * 0.02], [-wide / 2 + 0.02, top + 0.01, s * deep * 0.3], [wide / 2 - 0.02, top + 0.01, s * deep * 0.3], [wide / 2, top - 0.01, s * 0.02]], { thick: 0.012 }); // prettier-ignore
    });
    return { top: standAt(own, [0, top, 0], wide, deep) };
  },
);

/** Two posts that watch a way out, and between them, if one likes, arms that give way to one side. Its way goes along z. Joints: `posts`. */
export const watchedWay = definePart(
  'watchedWay',
  {
    wide: [1.6, 0.6, 6, 'm'], // between the posts
    high: [1.55, 0.6, 2.4, 'm'],
    deep: [0.4, 0.05, 1.2, 'm'], // of a post, along the way
    thick: [0.035, 0.01, 0.3, 'm'],
    arms: [false],
    color: [0xd4d8d8],
    trim: [0x3b4044],
  },
  (into, own) => {
    const { wide, high, deep, thick, arms, color, trim } = own;
    within(into, 'polished', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      for (const s of [-1, 1]) {
        const [a, b] = [s * (wide / 2), s * (wide / 2 + thick)];
        casing([Math.min(a, b), 0.06, -deep / 2], [Math.max(a, b), high, -deep / 2 + 0.05]);
        casing([Math.min(a, b), 0.06, deep / 2 - 0.05], [Math.max(a, b), high, deep / 2]);
        casing([Math.min(a, b), high - 0.05, -deep / 2 + 0.05], [Math.max(a, b), high, deep / 2 - 0.05]);
        if (arms) for (const y of [0.55, 0.9]) tube([[a, y, 0], [a - s * (wide / 2 - 0.06), y, 0.1]], { thick: 0.03 }); // prettier-ignore
      }
    });
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, trim);
      for (const s of [-1, 1])
        casing([s * (wide / 2 + thick / 2) - 0.09, 0, -deep / 2 - 0.05], [s * (wide / 2 + thick / 2) + 0.09, 0.06, deep / 2 + 0.05]);
    });
    return { posts: [-1, 1].map(s => standAt(own, [s * (wide / 2 + thick / 2), 0, 0], thick + 0.1, deep, { high })) };
  },
);
