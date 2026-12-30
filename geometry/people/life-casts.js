/**
 * Casts in plaster taken from life, for a school of art, a museum or a sculptor's yard: a head on its neck and block, with the face the people of the world have, and a hand that stands up
 * from its wrist. `castsFromLife` makes the engine's plaster kinds so: a world with people hands them to `defineKind`, and every room that has a cast has one from life.
 *
 * ```js
 * import { castsFromLife, lifeCast } from 'roamwright/geometry/people/life-casts.js';
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * lifeCast(new GeometryBuilder(), { shows: 'head', of: 'woman' });
 * for (const [name, row] of Object.entries(castsFromLife(THINGS))) defineKind('thing', name, row, { replace: true });
 * ```
 *
 * @level part
 * @need a bust or a cast hand as true as a living one
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { standAt, within } from '../props/craft.js';
import { castBlock, dusty } from '../props/plaster-parts.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned } from '../props/turned.js';
import { capFn, sculptMesh } from './figure-sculpt.js';
import { hand } from './hand-part.js';
import { HEAD_PRESETS } from './head-presets.js';
import { headFn } from './head-shape.js';

const shapes = plainUnitShapes(),
  FINE = [12, 7, 3], // how finely a head is sculpted, near, across a room and far
  CHIN = 0.13, // metres from a head's middle down to its neck
  KINDS = ['man', 'woman', 'heavy', 'child'];

function headFromLife(into, own, paint) {
  const { of, size, seed, detail } = own,
    preset = of ?? KINDS[seed % KINDS.length],
    face = headFn({ ...HEAD_PRESETS[preset], eye: 0.98, age: 0.15 }, true),
    { eye } = face,
    base = 0.09,
    middle = base + 0.07 + CHIN,
    at = standAt(own, [0, middle * size, 0]).at.scale(new Vector3(size, size, size));
  within(into, 'cloth', own, builder => {
    castBlock(builder, 0, [0.16 * size, base * size, 0.16 * size], dusty(paint, 0.92));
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

function handFromLife(into, own, paint) {
  const { size, seed, detail, color } = own,
    base = 0.05 * size;
  within(into, 'cloth', own, builder => castBlock(builder, 0, [0.12 * size, base, 0.12 * size], dusty(paint, 0.92)));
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

const SHOWS = { head: headFromLife, hand: handFromLife };

/** A cast from life on its block. Joint: `top`. */
export const lifeCast = definePart(
  'lifeCast',
  {
    shows: ['head'], // or 'hand'; a list, and its seed picks
    of: [null], // of a head, whose: 'man', 'woman', 'heavy' or 'child'; its seed picks if not said
    size: [1, 0.3, 6],
    color: [0xe9e5da],
  },
  (into, own) => {
    const list = [own.shows].flat();
    return SHOWS[list[own.seed % list.length]](into, own, C(own.color));
  },
);

/**
 * The engine's kinds of casts, taken from life.
 *
 * @param {Record<string, { recipe: object }>} kinds The rows they are made of, as `THINGS` holds them.
 * @returns {Record<string, object>} `plasterHead`, `plasterHand` and `castOnPlinth`, for `defineKind`.
 */
export const castsFromLife = kinds =>
  Object.fromEntries(
    ['plasterHead', 'plasterHand', 'castOnPlinth'].map(name => {
      const { recipe, ...row } = kinds[name];
      return [name, { ...row, recipe: { ...recipe, cast: { ...recipe.cast, part: lifeCast } } }];
    }),
  );
