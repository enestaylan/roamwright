/**
 * What is drawn after in a school of art, cast in plaster: a head on its neck and block as an old sculptor cuts one, a hand that stands up from its wrist, and the plain solids every
 * beginner draws first, a cube, a ball, a cone, a cylinder and a prism. Cast from a living head and hand they are in `geometry/people/life-casts.js`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { plasterCast } from 'roamwright/geometry/props/plaster-parts.js';
 *
 * const into = new GeometryBuilder();
 * plasterCast(into, { shows: 'head' });
 * plasterCast(into, { shows: 'solids', seed: 3 }); // set out for a class
 * ```
 *
 * @level part
 * @need a plaster bust, a cast hand or drawing solids for a studio, a museum or a study
 * @module
 */
import { Matrix4 } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { createSculptor } from '../shapes/sculpt.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned, turnedAt } from './turned.js';

const shapes = plainUnitShapes(),
  { sculptMesh } = createSculptor(),
  WORN = 0.004, // metres its edges are rubbed round by
  FINE = [13, 7, 3], // how finely a head is cut, near, across a room and far
  bell = value => Math.exp(-value * value);

/**
 * Plaster as dark as the dust on it makes it.
 *
 * @param {number[]} color Linear, as `C` gives it.
 * @param {number} share How much of its light is left, 0 to 1.
 * @returns {number[]}
 */
export const dusty = (color, share) => color.map(value => value * share);

/**
 * The block a cast stands on, its edges worn.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} builder
 * @param {number} y Its foot.
 * @param {number[]} size `[wide, high, deep]`, metres.
 * @param {number[]} paint
 */
export function castBlock(builder, y, [wide, high, deep], paint) {
  const eased = [[0, 0, 0.8], [1, 0, 0.8], [1, high - WORN], [1 - WORN / wide, high], [0, high]].map(([r, up, tone]) => [(r * wide) / 2, y + up, tone ?? 1]); // prettier-ignore
  // four-sided, its corners on the diagonals
  turned(builder, eased.map(([r, up, tone]) => [r, up, tone]), { sides: 24, flat: deep / wide, drawn: angle => 1 / Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle))) ** 0.9 }, paint); // prettier-ignore
}

// Whom one draws after: how far a jaw narrows, how far a nose stands out, how thick the hair lies.
const MODELS = [{ jaw: 0.27, nose: 0.027, hair: 0.007 }, { jaw: 0.34, nose: 0.021, hair: 0.014 }, { jaw: 0.2, nose: 0.03, hair: 0.002 }, { jaw: 0.3, nose: 0.024, hair: 0.01 }]; // prettier-ignore

// A head by the direction from its middle: an egg, narrower at the jaw, and what stands out of its front and lies back in it.
const cutHead = model => (direction, point) => {
  const { x, y, z } = direction,
    round = Math.atan2(x, z),
    side = Math.abs(round),
    jaw = 1 - model.jaw * sstep(0.05, 0.95, -y),
    nose = model.nose * bell(round / 0.13) * sstep(-0.22, 0.17, -y) * (1 - sstep(0.17, 0.27, -y)),
    brow = 0.006 * bell(round / 0.6) * bell((y - 0.22) / 0.07),
    sockets = 0.012 * bell((side - 0.36) / 0.16) * bell((y - 0.09) / 0.09),
    lids = 0.007 * bell((side - 0.36) / 0.1) * bell((y - 0.085) / 0.045),
    cheeks = 0.006 * bell((side - 0.55) / 0.25) * bell((y + 0.16) / 0.18),
    lips = 0.007 * bell(round / 0.24) * (bell((y + 0.36) / 0.045) + bell((y + 0.46) / 0.05)),
    chin = 0.012 * bell(round / 0.3) * bell((y + 0.7) / 0.14),
    locks = y > 0.32 - 0.5 * z - 0.1 * side ? model.hair + 0.0022 * Math.sin(26 * round + 9 * y) * Math.cos(17 * y) : 0; // its hair, in locks
  const out = nose + brow - sockets + lids + cheeks + lips + chin;
  point.set(x * (0.077 * jaw + locks), y * (0.122 + locks), z * ((z > 0 ? 0.093 : 0.1) + locks) + out);
};

function castHead(into, own, paint) {
  const { size, seed, detail } = own,
    which = seed % MODELS.length,
    middle = 0.3;
  within(into, 'cloth', own, builder => {
    castBlock(builder, 0, [0.16 * size, 0.09 * size, 0.16 * size], dusty(paint, 0.92));
    turned(builder, [[0.085, 0.09, 0.8], [0.083, 0.104], [0.066, 0.13], [0.058, 0.17], [0.06, 0.24]].map(([r, y, tone]) => [r * size, y * size, tone]), { sides: sidesFor(0.08, detail), flat: 0.94, at: [0, 0, -0.012 * size] }, paint); // prettier-ignore
  });
  within(into, 'cloth', { ...own, at: standAt(own, [0, middle * size, 0]).at.scale({ x: size, y: size, z: size }) }, builder => {
    builder.sculpt(sculptMesh(`cut-head-${which}-${detail}`, FINE[detail], cutHead(MODELS[which])), paint, paint);
    if (detail < 2) for (const side of [-1, 1]) builder.add(shapes.sph, dusty(paint, 0.95), TRS(side * 0.077, 0.004, -0.008, 0.018, 0.056, 0.034, side * 0.3)); // prettier-ignore
  });
  return { top: standAt(own, [0, (middle + 0.12) * size, 0]) };
}

function castHand(into, own, paint) {
  const { size, seed, detail, color } = own,
    base = 0.05 * size,
    curl = [0.012, 0.03, 0.05][seed % 3]; // metres the ends of its fingers bend forward
  within(into, 'cloth', own, builder => {
    const { tube } = metalBench(builder, own, color),
      at = (x, y, z) => [x * size, base + y * size, z * size];
    castBlock(builder, 0, [0.12 * size, base, 0.12 * size], dusty(paint, 0.92));
    turned(builder, [[0.036, 0, 0.85], [0.031, 0.02], [0.027, 0.05], [0.032, 0.09]].map(([r, y, tone]) => [r * size, base + y * size, tone]), { sides: sidesFor(0.035, detail), flat: 0.72 }, paint); // prettier-ignore
    builder.add(shapes.sph, paint, TRS(0, base + 0.115 * size, 0, 0.09 * size, 0.115 * size, 0.036 * size));
    for (const [x, long] of [[-0.031, 0.062], [-0.01, 0.079], [0.011, 0.074], [0.031, 0.055]]) // prettier-ignore
      tube([at(x, 0.135, 0), at(x * 1.15, 0.155 + long * 0.45, curl * 0.3), at(x * 1.2, 0.155 + long, curl)], { thick: 0.0085 * size, bend: 0.02 * size }); // prettier-ignore
    tube([at(0.03, 0.085, 0.004), at(0.055, 0.115, 0.018), at(0.062, 0.145, 0.026)], { thick: 0.0095 * size, bend: 0.02 * size });
  });
  return { top: standAt(own, [0, base + 0.22 * size, 0]) };
}

// Each solid: how far it reaches round, and how it is made there.
const SOLIDS = {
  cube: { reach: 0.1, lay: (builder, place, s, paint) => { const [x, y, z, yaw] = place; builder.box(x, y, z, 0.13 * s, 0.13 * s, 0.13 * s, paint, yaw); } },
  ball: { reach: 0.08, lay: (builder, [x, y, z], s, paint) => turned(builder, Array.from({ length: 15 }, (_, i) => [Math.sin((i / 14) * Math.PI) * 0.075 * s, (1 - Math.cos((i / 14) * Math.PI)) * 0.075 * s, 0.8 + 0.2 * Math.min(1, i / 7)]), { sides: 28, at: [x, y, z] }, paint) },
  cone: { reach: 0.085, lay: (builder, [x, y, z], s, paint) => turned(builder, [[0.078 * s, 0, 0.85], [0.079 * s, 0.004], [0.003, 0.21 * s], [0, 0.213 * s]], { sides: 28, at: [x, y, z] }, paint) },
  cylinder: { reach: 0.065, lay: (builder, [x, y, z], s, paint) => turned(builder, [[0.057 * s, 0, 0.85], [0.059 * s, 0.003], [0.059 * s, 0.176 * s], [0.056 * s, 0.18 * s], [0, 0.18 * s]], { sides: 28, at: [x, y, z] }, paint) },
  prism: { reach: 0.1, lay: (builder, [x, y, z, yaw], s, paint) => turnedAt(builder, new Matrix4().makeRotationY(yaw).setPosition(x, y, z), [[0.07 * s, 0, 0.85], [0.07 * s, 0.2 * s], [0, 0.2 * s]], { sides: 6 }, paint) },
}; // prettier-ignore

function castSolids(into, own, paint) {
  const { wide, size, seed } = own,
    random = mulberry32(seed * 101 + 13),
    names = Object.keys(SOLIDS).sort(() => random() - 0.5),
    set = [];
  within(into, 'cloth', own, builder => {
    for (const name of names) {
      const { reach, lay } = SOLIDS[name];
      for (let i = 0; i < 24; i++) {
        const [x, z] = [(random() - 0.5) * (wide - reach * 2 * size), (random() - 0.5) * 0.3 * size];
        if (set.some(other => Math.hypot(other.x - x, other.z - z) < (other.reach + reach) * size)) continue;
        set.push({ x, z, reach });
        lay(builder, [x, 0, z, random() * 3], size, dusty(paint, 0.93 + 0.07 * random()));
        break;
      }
    }
  });
  return { top: standAt(own, [0, 0.2 * size, 0], wide, 0.3) };
}

const SHOWS = { head: castHead, hand: castHand, solids: castSolids };

/** A cast in plaster on what it stands on. Joint: `top`. */
export const plasterCast = definePart(
  'plasterCast',
  {
    shows: ['head'], // or 'hand', 'solids'; a list, and its seed picks
    size: [1, 0.3, 6],
    wide: [0.62, 0.3, 3, 'm'], // of the solids: the room they are set out over
    color: [0xe9e5da],
  },
  (into, own) => {
    const list = [own.shows].flat(),
      shows = list[own.seed % list.length];
    if (!SHOWS[shows]) throw new Error(`A plaster cast shows ${Object.keys(SHOWS).join(', ')}, not "${shows}"`);
    return SHOWS[shows](into, own, C(own.color));
  },
);
