/**
 * What age and war have left on the face of a great wall: its wash faded in patches and streaked by the rain, and the wounds where heavy stones struck it.
 * Each lies on a wall's face (`wallMass`, `boxWall`, `stand`), its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { fadedWash, stoneWound } from 'roamwright/geometry/towns/aged-parts.js';
 * import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { front } = wallMass(into, { wide: 46, deep: 40, high: 30, wall: 0xa06e60 });
 * fadedWash(into, { at: front.at, wide: 46, high: 30, wash: 0xa06e60, faded: 0xa8806f });
 * stoneWound(into, { at: front.at, up: 18, aside: -8 });
 * ```
 *
 * @level part
 * @need an old painted wall whose wash has faded and run; a wall that a catapult's stones have struck
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { shaded, stoneOf } from './stonework-parts.js';

/** Old wash on a face: paler where it has faded in broad patches, and dark in streaks from the wall's head, where the rain runs. */
export const fadedWash = placedPart(
  'fadedWash',
  {
    wide: [20, 0.5, 400, 'm'], // the face
    high: [12, 0.5, 400, 'm'],
    patches: [4, 0, 400],
    patch: [[3, 8]], // how wide one is, least and most
    tall: [[4, 10]], // and how high
    streaks: [6, 0, 400],
    streak: [[0.5, 1.4]], // how wide one is
    long: [[6, 18]], // and how far down it runs
    out: [0.03, 0, 1, 'm'], // how far they lie off the face
    wash: [null], // null, the wall's
    faded: [null], // null, the wash paler
    vary: [0.12, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, high, vary, out } = own,
      chance = mulberry32(own.seed),
      wash = stoneOf(into, own.wash),
      faded = own.faded === null ? dim(wash, 1.25) : paint(into, own.faded),
      between = ([least, most]) => least + chance() * (most - least),
      lay = (i, across, tall, up, color) =>
        // each a hair before the last, so that no two share a plane
        into[own.stuff].box((chance() - 0.5) * (wide - across), up, out / 2 + i * 0.004, across, tall, out, color);
    inFrame(into, own, () => {
      for (let i = 0; i < own.patches; i++) {
        const across = Math.min(wide, between(own.patch)),
          tall = Math.min(high * 0.8, between(own.tall));
        lay(i, across, tall, chance() * (high - tall), shaded(faded, vary, chance));
      }
      for (let i = 0; i < own.streaks; i++) {
        const tall = Math.min(high, between(own.long));
        lay(own.patches + i, between(own.streak), tall, high - tall, dim(wash, 0.62 + chance() * 0.1));
      }
    });
    return {};
  },
);

/**
 * The wound of a heavy stone in a wall's face, its middle at the joint: a shallow crater of broken stone, darker than the wall and pitted, and thin seams
 * that run out from it through the masonry, along its courses and down its joints.
 */
export const stoneWound = placedPart(
  'stoneWound',
  {
    wide: [3.2, 0.2, 60, 'm'], // the crater
    pieces: [9, 1, 200],
    piece: [[0.5, 1.6]], // how large one is, least and most
    seams: [5, 0, 60],
    reach: [9, 0, 200, 'm'], // how far a seam runs
    course: [0.5, 0.05, 10, 'm'], // how high the wall's courses are
    stretch: [[0.4, 1.7]], // how far a seam goes along one course, least and most
    seam: [0.1, 0.005, 2, 'm'], // how wide it is
    out: [0.08, 0, 2, 'm'],
    wall: [null],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, reach, course, seam, out } = own,
      chance = mulberry32(own.seed),
      wall = stoneOf(into, own.wall),
      dark = dim(wall, 0.38),
      builder = into[own.stuff],
      between = ([least, most]) => least + chance() * (most - least);
    inFrame(into, own, () => {
      for (let i = 0; i < own.pieces; i++) {
        const around = chance() * Math.PI * 2,
          off = (Math.sqrt(chance()) * wide) / 2,
          size = between(own.piece),
          tall = size * (0.7 + chance() * 0.5);
        builder.box(
          Math.cos(around) * off,
          Math.sin(around) * off - tall / 2,
          chance() * out * 0.5,
          size,
          tall,
          out,
          dim(wall, 0.42 + chance() * 0.2),
          0,
          0,
          chance() * 0.6,
        );
      }
      for (let i = 0; i < own.seams; i++) {
        const around = (i / own.seams) * Math.PI * 2 + chance() * 0.8,
          [toSide, toTop] = [Math.cos(around), Math.sin(around)],
          // the way it goes, or either way where it hardly goes there at all
          way = (toward, enough) => (toward < 0 ? -1 : 1) * (Math.abs(toward) > enough || chance() < 0.5 ? 1 : -1);
        let [x, y, run] = [(toSide * wide) / 2, (toTop * wide) / 2.6, 0];
        while (run < reach) {
          const along = between(own.stretch) * way(toSide, 0.3),
            rise = course * way(toTop, 0.25);
          builder.box(x + along / 2, y - seam / 2, out * 0.4, Math.abs(along) + seam, seam, out * 0.75, dark);
          x += along;
          builder.box(x, y + Math.min(0, rise), out * 0.4, seam, Math.abs(rise), out * 0.75, dark);
          y += rise;
          run += Math.abs(along) + Math.abs(rise);
        }
      }
    });
    return {};
  },
);
