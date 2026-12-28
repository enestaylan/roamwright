/**
 * A round tower laid block by block, for one that is seen from near: courses of dressed stone on a dark core, drawing in as they rise, some of
 * them weathered back; string courses, slits winding up it, corbels under its head, a parapet, and a low dome inside that. Told `broken` it is a ruin: hollow, open to
 * the sky, one side of it come down. `roundTower` (masonry-parts.js) is the same from afar, smooth and far lighter. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { coursedTower } from 'roamwright/geometry/towns/coursed-tower.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { top } = coursedTower(into, { wide: 6.6, high: 27, strings: [0.33, 0.67], slits: 7, dome: 2.4, stone: 0xcfc3a4 });
 * coursedTower(into, { aside: 14, wide: 10, high: 8, course: 0.9, blocks: 14, deep: 1.3, broken: 0.8, brokenTo: 0.6 }); // of rough blocks, long fallen in
 * ```
 *
 * @level part
 * @need a round tower of stone that is seen from close by, or climbed past, whole or fallen in
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, angleDiff, lerp, sstep } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

const JOINT = 0.02; // metres between two stones

/**
 * The whole tower, its foot on the joint. Joints: `top`, on the walk behind its parapet; `slits`, the foot of each, looking out; and `solids`.
 */
export const coursedTower = placedPart(
  'coursedTower',
  {
    wide: [6, 1.5, 60, 'm'], // across, half way up
    high: [18, 2, 200, 'm'], // to the head
    batter: [0.04, 0, 0.5], // how much narrower it is at the head than at the foot
    course: [0.6, 0.15, 3, 'm'],
    blocks: [18, 6, 80], // in one course
    deep: [0.62, 0.05, 20, 'm'], // how far a stone reaches in
    broken: [0, 0, 1], // how much of its height is gone where it has come down the furthest; over 0 it has no head and no core
    brokenTo: [0, -20, 20, 'radians'], // the side of that, from +x towards +z
    breach: [4, 0.1, 6.3, 'radians'], // and how far round it the breach reaches
    ragged: [0.22, 0, 1], // how uneven its broken edge is, a share of its height
    weathered: [0.07, 0, 1], // the share of its stones that have worn back
    strings: [[]], // courses that stand proud, as shares of its height
    out: [0.1, 0, 1, 'm'], // and how far
    slits: [0, 0, 60], // windows, winding up it
    slitFrom: [4, 0, 200, 'm'], // the lowest over the foot, and where round it that is, radians from +x towards +z
    slitTurn: [0.9, -20, 20, 'radians'],
    slitStep: [1.15, -7, 7, 'radians'], // from one to the next
    slitHigh: [1.2, 0.2, 5, 'm'],
    corbels: [true],
    merlon: [1.25, 0, 5, 'm'], // the parapet's merlons and, between them, its `crenel`
    crenel: [0.55, 0, 5, 'm'],
    dome: [0, 0, 20, 'm'], // how high the dome within the parapet is, 0 for a flat walk
    streaks: [0, 0, 60], // where rain has run down from its parapet
    stone: [null],
    core: [0x3d382e],
    dark: [0x1c1a17], // within a slit
    streak: [0x4a4235],
    vary: [0.12, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high, batter, course, blocks, weathered, strings, out, slits, corbels, merlon, crenel, dome, streaks, vary, broken } =
        own,
      chance = mulberry32(own.seed),
      builder = into[own.stuff],
      stone = stoneOf(into, own.stone),
      [core, dark, streak] = [own.core, own.dark, own.streak].map(color => paint(into, color)),
      rows = Math.max(2, Math.round(high / course)),
      each = high / rows,
      radius = up => (wide / 2) * (1 + batter * (0.5 - up / high)),
      proud = new Set(strings.map(share => Math.round(share * rows))),
      ring = (count, put) => {
        for (let k = 0; k < count; k++) put((k / count) * TAU, k);
      },
      // a block of so many metres in, up and round, its outer face so far from the middle
      block = (angle, up, reach, [deep, tall, broad], color) =>
        builder.box(Math.cos(angle) * (reach - deep / 2), up, Math.sin(angle) * (reach - deep / 2), deep, tall, broad, color, -angle),
      // how much of the wall still stands there, a share of its height: whole across from the breach
      gone = broken ? Array.from({ length: blocks }, () => chance() * own.ragged) : [],
      stands = angle => {
        const at = ((angle / TAU) * blocks + blocks) % blocks,
          uneven = Math.max(gone[Math.floor(at)], gone[Math.ceil(at) % blocks]);
        return 1 - broken * sstep(own.breach / 2, 0, Math.abs(angleDiff(angle, own.brokenTo))) - uneven;
      },
      head = radius(high),
      made = [];
    inFrame(into, own, () => {
      if (!broken) builder.add(into.shapes.cyl16, core, TRS(0, 0, 0, radius(high) * 2 - 0.5, high, radius(high) * 2 - 0.5));
      let below = null; // which stones of the course under this one stand: none is laid over a gap
      for (let row = 0; row < rows; row++) {
        const laid = new Set(),
          up = row * each,
          reach = radius(up),
          isString = proud.has(row),
          foot = up < high * 0.12 ? 0.9 : 1; // damp and dust at the foot
        for (let k = 0; k < blocks; k++) {
          const angle = ((k + (row % 2) / 2) / blocks) * TAU;
          if (broken && row && (row + 0.5) / rows > stands(angle)) continue;
          // the course under it lies half a stone over: of a whole one to its right, of a half one to its left
          if (broken && row && !below.has(k) && !below.has((k + (row % 2 ? 1 : blocks - 1)) % blocks)) continue;
          laid.add(k);
          const worn = chance(),
            set = isString ? out : worn < weathered ? -0.12 : (chance() - 0.5) * 0.05,
            tone = shaded(dim(stone, isString ? 1.08 : foot * (0.9 + 0.2 * worn)), vary, chance);
          block(angle, up, reach + set, [own.deep, each - (isString ? each * 0.33 : JOINT), (TAU * reach) / blocks - JOINT], tone); // prettier-ignore
        }
        below = laid;
      }
      if (broken) return;
      for (let k = 0; k < slits; k++) {
        const angle = own.slitTurn + k * own.slitStep,
          up = own.slitFrom + (slits > 1 ? (k / (slits - 1)) * (high * 0.86 - own.slitFrom - own.slitHigh) : 0),
          reach = radius(up) + 0.05;
        block(angle, up, reach + 0.02, [0.2, own.slitHigh, 0.2], dark);
        for (const side of [-1, 1]) block(angle + (side * 0.19) / reach, up, reach + 0.05, [0.24, own.slitHigh, 0.17], shaded(stone, vary, chance)); // prettier-ignore
        block(angle, up + own.slitHigh, reach + 0.08, [0.3, 0.2, 0.62], dim(stone, 1.05));
        block(angle, up - 0.13, reach + 0.1, [0.32, 0.13, 0.62], dim(stone, 1.02));
        made.push(uprightJoint(own, [Math.cos(angle) * reach, up, Math.sin(angle) * reach], { wide: 0.2, high: own.slitHigh }, TAU / 4 - angle)); // prettier-ignore
      }
      if (corbels) ring(blocks * 2, angle => block(angle, high - 0.5, head + 0.3, [0.5, 0.5, 0.3], shaded(dim(stone, 0.94), vary, chance)));
      builder.add(into.shapes.cyl16, stone, TRS(0, high, 0, head * 2 + 0.7, 0.3, head * 2 + 0.7));
      if (merlon)
        ring(blocks, (angle, k) => {
          const tall = k % 2 ? crenel : merlon;
          if (tall) block(angle, high + 0.3, head + 0.31, [0.42, tall, (TAU * head) / blocks], shaded(stone, vary, chance));
        });
      if (dome) {
        const across = head * 2 - 0.9;
        builder.add(into.shapes.dome16 ?? into.shapes.dome, dim(stone, 0.92), TRS(0, high + 0.3, 0, across, dome, across));
        builder.add(into.shapes.cone6, dim(stone, 0.8), TRS(0, high + 0.2 + dome, 0, 0.3, 0.9, 0.3));
      }
      for (let k = 0; k < streaks; k++) {
        const angle = chance() * TAU,
          long = Math.min(high * 0.3, 2 + chance() * 5);
        // it keeps to the face as that leans back
        builder.box(Math.cos(angle) * (radius(high - 0.6) + 0.02), high - 0.6 - long, Math.sin(angle) * (radius(high - 0.6) + 0.02), 0.05, long, lerp(0.2, 0.5, chance()), streak, -angle); // prettier-ignore
      }
    });
    return {
      top: uprightJoint(own, [0, high + 0.3, 0], { wide: head * 2, deep: head * 2 }),
      slits: made,
      solids: own.solid
        ? [{ ...uprightJoint(own, [0, 0, 0], { wide: wide * (1 + batter / 2), deep: wide * (1 + batter / 2) }), round: true }]
        : [],
    };
  },
);
