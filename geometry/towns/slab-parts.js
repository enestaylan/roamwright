/**
 * One slab of stone that stands on edge, its head cut to a shape and its rim bevelled: a headstone, a boundary stone, the high back of a stone throne, a
 * tablet on a wall. A slab with a square head and no more is a `wallMass` (stonework-parts.js).
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { standingSlab } from 'roamwright/geometry/towns/slab-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * standingSlab(into, { wide: 0.7, high: 1.1, thick: 0.14, lean: 0.06 }); // an old headstone, leaning back
 * standingSlab(into, { aside: 4, wide: 1.2, high: 1.7, head: 'shouldered', thick: 0.16 }); // the back of a throne
 * ```
 *
 * @level part
 * @need a headstone, a tablet or the back of a stone throne with a round, pointed or shouldered head
 * @module
 */
import { ExtrudeGeometry, Shape } from 'three';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';

// Each head from the slab's right edge over its top to the left one: `half` its breadth above, `from` where the head begins, `high` its top.
const HEADS = {
  round: (shape, half, from, high) =>
    shape.bezierCurveTo(half, from + (high - from) * 1.32, -half, from + (high - from) * 1.32, -half, from),
  pointed: (shape, half, from, high) =>
    shape
      .quadraticCurveTo(half * 0.86, from + (high - from) * 0.62, 0, high)
      .quadraticCurveTo(-half * 0.86, from + (high - from) * 0.62, -half, from),
  shouldered: (shape, half, from, high) =>
    shape
      .quadraticCurveTo(half * 0.88, from + (high - from) * 0.78, 0, high)
      .quadraticCurveTo(-half * 0.88, from + (high - from) * 0.78, -half, from),
};

/** The names of the heads a slab may have, besides `square`. */
export const SLAB_HEADS = Object.freeze(Object.keys(HEADS));

/** The slab, the middle of its foot at the joint, its broad face forward. Joints: `top`, and `face` on the middle of its front. */
export const standingSlab = placedPart(
  'standingSlab',
  {
    wide: [0.7, 0.02, 40, 'm'],
    high: [1.1, 0.02, 60, 'm'], // to the top of its head
    thick: [0.14, 0.005, 10, 'm'],
    head: ['round'], // or 'pointed', 'shouldered', 'square'
    rise: [null, 0, 40, 'm'], // of the head over its shoulders; as its head asks, if not said
    narrows: [0, 0, 0.8], // how much narrower it is at its shoulders than at its foot, a share
    bevel: [0.02, 0, 1, 'm'],
    lean: [0, -1, 1, 'rad'], // back
    sunk: [0.05, 0, 10, 'm'],
    stone: [null],
    stuff: ['stone'],
    solid: [false],
  },
  (into, own) => {
    const { wide, high, thick, head, lean, sunk } = own,
      half = wide / 2,
      upper = half * (1 - own.narrows),
      rise = head === 'square' ? 0 : Math.min(high, own.rise ?? half * (head === 'round' ? 1 : 0.7)),
      bevel = Math.min(own.bevel, thick * 0.45),
      shape = new Shape()
        .moveTo(-half, -sunk)
        .lineTo(half, -sunk)
        .lineTo(upper, high - rise);
    if (head === 'square') shape.lineTo(-upper, high);
    else if (HEADS[head]) HEADS[head](shape, upper, high - rise, high);
    else throw new RangeError(`standingSlab: no head "${head}"; there are ${SLAB_HEADS.join(', ')} and square`);
    shape.closePath();
    const slab = new ExtrudeGeometry(shape, {
      depth: thick - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
      curveSegments: into.detail ? 4 : 8,
    });
    slab.translate(0, 0, bevel - thick / 2);
    inFrame(into, own, () =>
      into[own.stuff].add(slab, paint(into, own.stone ?? into.colors?.stone ?? 0x8a857c), TRS(0, 0, 0, 1, 1, 1, 0, -lean)),
    );
    slab.dispose();
    const back = Math.sin(lean),
      up = Math.cos(lean);
    return {
      top: uprightJoint(own, [0, high * up, -high * back], { wide: upper * 2, deep: thick }),
      face: uprightJoint(own, [0, (high / 2) * up + (thick / 2) * back, (thick / 2) * up - (high / 2) * back], { wide, deep: 0 }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep: thick })] : [],
    };
  },
);
