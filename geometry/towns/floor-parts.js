/**
 * Floors with a pattern: eight-sided flags with small squares between them, plain or each cut with a figure, scored and torn up where something
 * has been across them; and square flags in bands of two stones about the middle, with what was dug through them left open. A floor of plain square flags is `flagFloor` (masonry-parts.js). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { bandedFloor, figuredFloor } from 'roamwright/geometry/towns/floor-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * figuredFloor(into, { wide: 10.4, eight: true, rise: 0.45, size: 1.3, stone: 0x9a8a74, between: 0x4a3e38, figured: 1, scored: 0.5 });
 * bandedFloor(into, { ahead: 14, wide: 9, eight: true, bed: 1.2, open: [[2, 1, 0.95, 2.1, 0.4]] }); // and one with a grave dug through it
 * ```
 *
 * @level part
 * @need a floor of patterned stone in a temple, a hall or a tomb, whole or damaged
 * @module
 */
import { CylinderGeometry } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

const JOINT = 0.03, // metres between two flags
  THICK = 0.09, // of a flag, as much as shows at the edge of a raised floor
  CUT = 0.42; // how bright a cut is beside its stone, filled with dust
let flag = null;
// An eight-sided flag, one across its flats, its foot at the origin.
const octagon = () =>
  (flag ??= new CylinderGeometry(0.5 / Math.cos(TAU / 16), 0.5 / Math.cos(TAU / 16), 1, 8).rotateY(TAU / 16).translate(0, 0.5, 0));

// A cut in a floor, seen from over it: from one point to another, `wide` in the middle and running out to nothing at its ends where it is a gouge.
function cut(builder, [x0, z0], [x1, z1], up, wide, color, gouged) {
  const long = Math.hypot(x1 - x0, z1 - z0) || 1,
    [sx, sz] = [((z1 - z0) / long) * (wide / 2), (-(x1 - x0) / long) * (wide / 2)],
    corner = (x, z) => builder.raw(x, up, z, 0, 1, 0, ...color),
    [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2],
    corners = gouged
      ? [[x0, z0], [mx - sx, mz - sz], [x1, z1], [mx + sx, mz + sz]] // prettier-ignore
      : [[x0 - sx, z0 - sz], [x1 - sx, z1 - sz], [x1 + sx, z1 + sz], [x0 + sx, z0 + sz]]; // prettier-ignore
  for (const i of [0, 1, 2, 0, 2, 3]) corner(...corners[i]);
}

/** Eight-sided flags with squares between them, their upper face `rise` over the joint, on a bed of darker stone. Joint: `top`. */
export const figuredFloor = placedPart(
  'figuredFloor',
  {
    wide: [6, 0.5, 200, 'm'],
    deep: [null, 0.5, 200, 'm'], // as deep as it is wide, if not said
    eight: [false], // whether the floor itself has its corners cut, as an eight-sided room has
    rise: [0, 0, 6, 'm'], // how high it stands over the ground round it
    size: [1.3, 0.2, 10, 'm'], // from one flag to the next
    figured: [0, 0, 1], // the share of the flags cut with a figure: a ring with strokes in it
    scored: [0, 0, 1], // the share of them scored with claws or tools, pale where the stone is freshly broken
    torn: [0, 0, 1], // the share of them prised up and left askew
    stone: [null],
    between: [0x4a3e38],
    fresh: [0xa09a8c],
    vary: [0.14, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, eight, rise, size, figured, scored, torn, vary } = own,
      deep = own.deep ?? wide,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      [between, fresh] = [paint(into, own.between), paint(into, own.fresh)],
      bed = dim(stone, 0.45),
      builder = into[own.stuff],
      lines = into.cloth, // what lies on the stone, in the plainest of the stuffs
      inside = (x, z, half) => {
        const [ax, az] = [Math.abs(x) + half, Math.abs(z) + half];
        return ax <= wide / 2 + 1e-6 && az <= deep / 2 + 1e-6 && (!eight || (Math.abs(x) + Math.abs(z)) * Math.SQRT1_2 + half <= Math.min(wide, deep) / 2 + 1e-6); // prettier-ignore
      },
      [across, along] = [wide, deep].map(length => Math.floor((length / size - 1) / 2 + 1e-6)),
      square = size * (Math.SQRT2 - 1); // the side of the gap that four flags leave between them
    inFrame(into, own, () => {
      const under = rise - THICK - 0.02;
      if (eight) builder.add(octagon(), bed, TRS(0, Math.min(-0.2, under - 0.2), 0, wide, Math.max(0.2, under + 0.2), deep));
      else builder.box(0, Math.min(-0.2, under - 0.2), 0, wide, Math.max(0.2, under + 0.2), deep, bed);
      for (let i = -across; i <= across; i++)
        for (let j = -along; j <= along; j++) {
          const [x, z] = [i * size, j * size],
            [isTorn, isFigured, isScored] = [chance() < torn, chance() < figured, chance() < scored],
            color = shaded(stone, vary, chance);
          if (!inside(x, z, size / 2)) continue;
          if (isTorn) {
            const [turn, tip, roll] = [chance() * TAU, 0.08 + chance() * 0.12, (chance() - 0.5) * 0.2];
            builder.add(octagon(), dim(color, 0.9), TRS(x + size * 0.15, rise + 0.02, z - size * 0.1, size - JOINT, THICK, size - JOINT, turn, tip, roll)); // prettier-ignore
            continue;
          }
          builder.add(octagon(), color, TRS(x, rise - THICK, z, size - JOINT, THICK, size - JOINT));
          const line = dim(color, CUT);
          if (isFigured) {
            const ring = size * 0.33,
              at = k => [x + Math.cos(((k + 0.5) * TAU) / 8) * ring, z + Math.sin(((k + 0.5) * TAU) / 8) * ring],
              strokes = 3 + Math.floor(chance() * 4);
            for (let k = 0; k < 8; k++) cut(lines, at(k), at(k + 1), rise + 0.003, size * 0.016, line);
            for (let k = 0; k < strokes; k++) {
              const [a, off, turn, half] = [chance() * TAU, chance() * size * 0.13, chance() * TAU, size * (0.09 + 0.07 * chance())],
                [mx, mz] = [x + Math.cos(a) * off, z + Math.sin(a) * off],
                [dx, dz] = [Math.cos(turn) * half, Math.sin(turn) * half];
              cut(lines, [mx - dx, mz - dz], [mx + dx, mz + dz], rise + 0.003, size * 0.018, line);
            }
          }
          if (isScored) {
            // three gouges or four side by side, as a paw is drawn across
            const [turn, long, claws] = [chance() * TAU, size * (0.4 + 0.4 * chance()), 3 + Math.floor(chance() * 1.4)],
              [dx, dz] = [Math.cos(turn), Math.sin(turn)],
              from = [x + (chance() - 0.5) * size * 0.3, z + (chance() - 0.5) * size * 0.3];
            for (let claw = 0; claw < claws; claw++) {
              const off = (claw - (claws - 1) / 2) * 0.09,
                half = (long / 2) * (0.75 + 0.25 * chance()),
                [mx, mz] = [from[0] - dz * off + dx * 0.05 * claw, from[1] + dx * off + dz * 0.05 * claw];
              cut(lines, [mx - dx * half, mz - dz * half], [mx + dx * half, mz + dz * half], rise + 0.005, 0.034, shaded(fresh, 0.1, chance), true); // prettier-ignore
            }
          }
        }
      for (let i = -across - 1; i <= across; i++)
        for (let j = -along - 1; j <= along; j++) {
          const [x, z] = [(i + 0.5) * size, (j + 0.5) * size],
            color = shaded(between, vary, chance);
          if (inside(x, z, square * 0.72))
            builder.box(x, rise - THICK, z, square - JOINT * 0.7, THICK - 0.004, square - JOINT * 0.7, color, TAU / 8);
        }
    });
    return { top: uprightJoint(own, [0, rise, 0], { wide, deep }) };
  },
);

/**
 * Square flags in bands of two stones or more about the middle, a floor laid for a round room or an eight-sided one, its upper face at the joint;
 * whole or left open where something was dug through it (`open`: a shaft, a grave), over a dark bed at the bottom of what was dug. Joint: `top`.
 */
export const bandedFloor = placedPart(
  'bandedFloor',
  {
    wide: [14, 0.5, 200, 'm'],
    deep: [null, 0.5, 200, 'm'], // as deep as it is wide, if not said
    eight: [false], // whether its corners are cut, as an eight-sided room's are
    size: [0.7, 0.1, 10, 'm'], // one flag
    thick: [0.3, 0.02, 4, 'm'],
    band: [1.4, 0.1, 40, 'm'], // how wide one of its bands is
    stones: [[0x8a7c68, 0x5a4a44]], // the colours of the bands, from the middle out and over again
    open: [[]], // what is left open: `[aside, ahead, wide, deep, turn]`, metres and radians
    bed: [null, 0, 60, 'm'], // how far under its face the bed lies: null, close under the flags
    vary: [0.12, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { wide, eight, size, thick, band, stones, open, vary } = own,
      deep = own.deep ?? wide,
      under = Math.max(own.bed ?? 0, thick),
      builder = into[own.stuff],
      chance = mulberry32(own.seed),
      colors = stones.map(stone => stoneOf(into, stone)),
      isOpen = (x, z) =>
        open.some(([aside, ahead, broad, long, turn = 0]) => {
          const [dx, dz] = [x - aside, z - ahead];
          return (
            Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) < (broad + size) / 2 - 0.05 &&
            Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) < (long + size) / 2 - 0.05
          );
        });
    inFrame(into, own, () => {
      builder.box(0, -under - 0.4, 0, wide + size, 0.4, deep + size, dim(colors[0], 0.35));
      for (let x = (size - wide) / 2; x < wide / 2; x += size)
        for (let z = (size - deep) / 2; z < deep / 2; z += size) {
          const color = shaded(colors[Math.floor(Math.hypot(x, z) / band) % colors.length], vary, chance);
          if (isOpen(x, z) || (eight && (Math.abs(x) + Math.abs(z)) * Math.SQRT1_2 > Math.min(wide, deep) / 2)) continue;
          builder.box(x, -thick, z, size - JOINT * 0.7, thick, size - JOINT * 0.7, color);
        }
    });
    return { top: uprightJoint(own, [0, 0, 0], { wide, deep }) };
  },
);
