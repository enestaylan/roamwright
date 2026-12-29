/**
 * What is drawn after in a school of art, cast in plaster: a head on its neck and block, sculpted as a living one is, a hand that stands up from its wrist, and the plain solids every beginner
 * draws first, a cube, a ball, a cone, a cylinder and a prism.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { plasterCast } from 'roamwright/geometry/people/plaster-cast.js';
 *
 * const into = new GeometryBuilder();
 * plasterCast(into, { shows: 'head', of: 'woman' });
 * plasterCast(into, { shows: 'solids', seed: 3 }); // set out for a class
 * ```
 *
 * @level part
 * @need a plaster bust, a cast hand or drawing solids for a studio, a museum or a study
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { standAt, within } from '../props/craft.js';
import { sidesFor, turned, turnedAt } from '../props/turned.js';
import { capFn, sculptMesh } from './figure-sculpt.js';
import { hand } from './hand-part.js';
import { HEAD_PRESETS } from './head-presets.js';
import { headFn } from './head-shape.js';

const shapes = plainUnitShapes(),
  WORN = 0.004, // metres its edges are rubbed round by
  FINE = [12, 7, 3], // how finely a head is sculpted, near, across a room and far
  CHIN = 0.13, // metres from a head's middle down to its neck
  KINDS = ['man', 'woman', 'heavy', 'child'],
  dusty = (color, share) => color.map(value => value * share); // plaster is dark where dust lies

function block(builder, y, [wide, high, deep], paint) {
  const eased = [[0, 0, 0.8], [1, 0, 0.8], [1, high - WORN], [1 - WORN / wide, high], [0, high]].map(([r, up, tone]) => [(r * wide) / 2, y + up, tone ?? 1]); // prettier-ignore
  // four-sided, its corners on the diagonals
  turned(builder, eased.map(([r, up, tone]) => [r, up, tone]), { sides: 24, flat: deep / wide, drawn: angle => 1 / Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle))) ** 0.9 }, paint); // prettier-ignore
}

function castHead(into, own, paint) {
  const { of, size, seed, detail } = own,
    preset = of ?? KINDS[seed % KINDS.length],
    face = headFn({ ...HEAD_PRESETS[preset], eye: 0.98, age: 0.15 }, true),
    { eye } = face,
    base = 0.09,
    middle = base + 0.07 + CHIN,
    at = standAt(own, [0, middle * size, 0]).at.scale(new Vector3(size, size, size));
  within(into, 'cloth', own, builder => {
    block(builder, 0, [0.16 * size, base * size, 0.16 * size], dusty(paint, 0.92));
    // the neck, spreading to the cut of the breast
    turned(builder, [[0.085, base, 0.8], [0.083, base + 0.014], [0.068, base + 0.04], [0.06, base + 0.08], [0.06, base + 0.14]].map(([r, y, tone]) => [r * size, y * size, tone]), { sides: sidesFor(0.08, detail), flat: 0.94, at: [0, 0, -0.012 * size] }, paint); // prettier-ignore
  });
  within(into, 'cloth', { ...own, at }, builder => {
    builder.sculpt(sculptMesh(`cast-${preset}-${detail}`, FINE[detail], face), paint, paint);
    if (detail > 1) return;
    for (const side of [-1, 1]) builder.add(shapes.sph, paint, TRS(side * eye.x, eye.y, eye.z, eye.r * 2, eye.r * 2, eye.r * 2));
    // hair, as a sculptor lays it: a cap in locks
    const hairline = (x, y, z) => y - 0.13 - 0.5 * z + 0.05 * Math.cos(18 * x),
      cap = capFn(1.05, 1.05, 1.07, { noise: 0.35, ahead: -0.002, lower: 0.08, margin: hairline, strands: { skull: face.skull } });
    builder.sculpt(sculptMesh(`cast-hair-${preset}-${detail}`, detail ? 4 : 7, cap), dusty(paint, 0.94), dusty(paint, 0.94), (x, y, z) => hairline(x, y, z) < 0); // prettier-ignore
  });
  return { top: standAt(own, [0, (middle + 0.12) * size, 0]) };
}

function castHand(into, own, paint) {
  const { size, seed, detail, color } = own,
    base = 0.05 * size;
  within(into, 'cloth', own, builder => block(builder, 0, [0.12 * size, base, 0.12 * size], dusty(paint, 0.92)));
  const up = standAt(own, [0, base, 0], 0, 0, { turn: seed % 6 }).at.multiply(new Matrix4().makeRotationX(-Math.PI / 2));
  const { fingers } = hand(into, {
    at: up,
    bone: own.bone,
    skin: color,
    nail: color,
    grip: ['slack', 'open', 'cradle'][seed % 3],
    size: 1.15 * size,
    seed,
    detail,
  });
  return { top: fingers[1] };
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
    of: [null], // of a head, whose: 'man', 'woman', 'heavy' or 'child'; its seed picks if not said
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
