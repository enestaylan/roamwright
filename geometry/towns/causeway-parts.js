/**
 * A way of great stones over nothing: a bridge or a causeway of slabs that climbs and falls as its profile says, on masses of masonry that go down
 * out of sight or on a bank that stands on the ground under it, with no parapet unless one is told; and a gate of two piers that lean together under one lintel. Both are parts of a recipe.
 * Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { easedProfile, leaningGate, slabWay } from 'roamwright/geometry/towns/causeway-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const points = [[0, 14], [-110, 20.5], [-210, 8.5]]; // so high, so far along it
 * slabWay(into, { points, wide: 7.7, piers: 24 });
 * slabWay(into, { points: [[0, 0], [60, 3]], banked: true, facing: 0.6, walked: true }); // and one on a bank, that carries a visitor
 * leaningGate(into, { ahead: -210, up: 8.5, wide: 9, high: 7.8 });
 * console.log(easedProfile(points)(-55)); // the height underfoot, for whoever walks on it
 * ```
 *
 * @level part
 * @need a long bridge or causeway of stone that climbs over an abyss or runs raised over a plain, and a gate of two leaning piers under a lintel
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';
import { LAP, SUNK } from './fort-parts.js';

/**
 * The height of a way whose crowns and hollows are given: level at each of them, and eased from one to the next.
 *
 * @param {number[][]} points `[along, high]`, metres, in the order they lie, either way along. Before the first and past the last it runs on level.
 * @returns {(along: number) => number} How high it is there.
 */
export function easedProfile(points) {
  return along => {
    const back = points.at(-1)[0] < points[0][0],
      next = points.findIndex(([at]) => (back ? along >= at : along <= at));
    if (next <= 0) return points[next < 0 ? points.length - 1 : 0][1];
    const [[from, low], [to, high]] = [points[next - 1], points[next]];
    return lerp(low, high, sstep(from, to, along));
  };
}

/** The way, along z. Its top is as high as `points` say. No joints. */
export const slabWay = placedPart(
  'slabWay',
  {
    points: [
      [
        [0, 0],
        [24, 0],
      ],
    ], // `[ahead, up]` of its crowns and hollows, eased between (easedProfile)
    wide: [7.7, 0.5, 100, 'm'],
    thick: [1.15, 0.1, 30, 'm'], // the mass under its slabs
    slab: [3, 0.3, 40, 'm'], // how long each course of slabs is, along it
    across: [3, 1, 12], // how many lie side by side
    joint: [0.03, 0, 0.5, 'm'],
    rough: [0.012, 0, 0.5, 'm'], // how much higher one may lie than the next
    kerb: [0.44, 0, 5, 'm'], // how broad the stones along its edges are, 0 for none
    kerbHigh: [0, 0, 5, 'm'], // how far they stand over it
    piers: [0, 0, 400, 'm'], // from one to the next, 0 for none
    pier: [4.2, 0.2, 60, 'm'], // how long one is, along the way
    deep: [27, 0, 400, 'm'], // how far it goes down
    banked: [false], // one mass all along in place of piers, down to the ground under it: a causeway over a marsh or a dry bed
    facing: [0, 0, 20, 'm'], // how high each course of the blocks its flanks are faced with is, where it is banked; 0 for plain ones
    walked: [false], // whether it carries a visitor
    slabStone: [null], // the colour of its slabs; as its stone, if not said
    stone: [null],
    kerbStone: [null],
    vary: [0.12, 0, 1],
    stuff: ['wall'],
  },
  (into, own) => {
    const { points, wide, thick, slab, across, joint, rough, kerb, kerbHigh, piers, pier, deep, banked, facing, vary, stuff } = own,
      chance = mulberry32(own.seed),
      high = easedProfile(points),
      stone = stoneOf(into, own.stone),
      slabs = own.slabStone === null ? stone : paint(into, own.slabStone),
      edge = own.kerbStone === null ? stone : paint(into, own.kerbStone),
      from = Math.min(points[0][0], points.at(-1)[0]),
      long = Math.abs(points.at(-1)[0] - points[0][0]),
      many = Math.max(1, Math.round(long / slab)),
      step = long / many,
      paved = wide - 2 * kerb,
      lies = 0.3, // metres of a slab
      treads = [],
      half = wide * 0.4925, // of the mass under its slabs
      bank = (z, top) => {
        const under = side => into.groundAt?.(side * (wide / 2 + 0.75), z) ?? -deep,
          foot = Math.min(under(-1), under(1), top - lies) - 1;
        into[stuff].box(0, foot, z, half * 2, top - lies * 0.6 - foot, step + LAP, shaded(stone, vary, chance));
        if (!facing) return;
        for (let up = foot, course = 0; up < top - lies * 1.2; up += facing, course++)
          for (const side of [-1, 1])
            into[stuff].box(
              ...[side * half, up, z + (course % 2 ? step * 0.12 : 0)],
              ...[0.16 + (course % 2) * 0.03, Math.min(facing - 0.06, top - lies * 0.7 - up), step - 0.05],
              shaded(edge, vary, chance),
            );
      };
    inFrame(into, own, () => {
      const laid = (x, z, sx, sy, sz, top, pitch, color) => into[stuff].box(x, top - sy, z, sx, sy, sz, color, 0, pitch);
      for (let i = 0; i < many; i++) {
        const z = from + (i + 0.5) * step,
          [near, far] = [high(z - step / 2), high(z + step / 2)],
          top = (near + far) / 2,
          pitch = -Math.atan2(far - near, step),
          run = Math.hypot(step, far - near);
        if (own.walked) treads.push(uprightJoint(own, [0, top, z], { wide, deep: step, slope: (far - near) / step }));
        if (banked) bank(z, Math.min(near, far));
        const mass = banked ? Math.max(thick, Math.abs(far - near) + lies) : thick; // on a slope, down to the bank's level top
        // where it bends the lengths go into each other: every other one is a little narrower
        laid(
          0,
          z,
          wide * 0.985 - (i % 2) * 0.02,
          mass,
          run + mass * Math.abs(pitch) + LAP,
          top - lies * 0.6,
          pitch,
          shaded(stone, vary, chance),
        );
        let left = -paved / 2;
        const shares = Array.from({ length: across }, () => 0.75 + 0.5 * chance()),
          sum = shares.reduce((a, b) => a + b, 0);
        for (const share of shares) {
          const broad = (paved * share) / sum;
          laid(left + broad / 2, z, broad - joint, lies, run - joint, top - rough * chance(), pitch, shaded(slabs, vary, chance));
          left += broad;
        }
        if (kerb)
          for (const side of [-1, 1])
            laid(side * (wide - kerb) * 0.5, z, kerb, lies + kerbHigh, run - joint, top + kerbHigh, pitch, shaded(edge, vary, chance));
      }
      if (piers && !banked)
        for (let z = from + piers / 2; z < from + long; z += piers) {
          const top = high(z) - lies - thick * 0.6;
          into[stuff].box(0, top - deep, z, wide * 0.87, deep - SUNK, pier, shaded(stone, vary, chance));
          // the course it carries the way on stands out over it, and its foot is broader
          into[stuff].box(0, top - 1.4, z, wide * 0.95, 1.4, pier * 1.35, shaded(stone, vary, chance));
          into[stuff].box(0, top - deep, z, wide * 1.02, deep * 0.4, pier * 1.25, shaded(stone, vary, chance));
        }
    });
    return { treads };
  },
);

/** Two piers of great blocks, thick at the foot, that lean in to take one lintel; the way through is along z. Its joint: `top`, the lintel's. */
export const leaningGate = placedPart(
  'leaningGate',
  {
    wide: [9, 0.5, 100, 'm'], // from the middle of one foot to the middle of the other
    high: [7.8, 0.5, 100, 'm'], // under its lintel
    thick: [2.3, 0.1, 30, 'm'], // a pier's foot
    narrows: [0.56, 0.1, 1], // how thick its head is, a share of that
    leans: [1, -10, 30, 'm'], // how far its head comes in
    courses: [7, 1, 60],
    lintel: [[10.6, 1.7, 2.6]], // how long, high and deep
    sunk: [0.5, 0, 30, 'm'],
    stone: [null],
    vary: [0.16, 0, 1],
    stuff: ['wall'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high, thick, narrows, leans, courses, lintel, sunk, vary, stuff } = own,
      [long, tall, deep] = lintel,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      each = (high + sunk) / courses;
    inFrame(into, own, () => {
      for (const side of [-1, 1])
        for (let i = 0; i < courses; i++) {
          const share = courses > 1 ? i / (courses - 1) : 0,
            across = thick * lerp(1, narrows, share);
          into[stuff].box(
            side * (wide / 2 - leans * share) + (chance() - 0.5) * thick * 0.04,
            each * i - sunk,
            (chance() - 0.5) * thick * 0.05,
            across,
            each - 0.015,
            across + thick * 0.13,
            shaded(stone, vary, chance),
            (chance() - 0.5) * 0.05,
          );
        }
      into[stuff].box(0, high, 0, long, tall, deep, shaded(stone, vary, chance));
    });
    const solids = own.solid
      ? [-1, 1].map(side => uprightJoint(own, [(side * wide) / 2 - (side * leans) / 3, 0, 0], { wide: thick * 0.87, deep: thick * 1.04 }))
      : [];
    return { top: uprightJoint(own, [0, high + tall, 0], { wide: long, deep }), solids };
  },
);
