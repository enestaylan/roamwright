/**
 * A rod of rings along a part's own way out: a haft, a hilt, a blade, a pipe's stem.
 *
 * ```js
 * const into = new GeometryBuilder();
 * rod(into, {}, [[0, 0.02, 0.02, [0.4, 0.3, 0.2]], [0.6, 0.012, 0.012, [0.4, 0.3, 0.2]]]);
 * ```
 *
 * @level part
 * @need a rod: a haft, a pipe, a stem, round or flat, thick or thin along its length
 * @module
 */
import { Matrix4 } from 'three';
import { createSculptor } from './sculpt.js';

// a sculptor of its own, so that how finely it cuts is told by each call and by nothing made before it
const { loft, setCoarseness } = createSculptor({ vertexTag: (into, ring, _angle, _options, tag) => into.tags?.get(ring[5]) ?? tag }),
  OUTWARD = new Matrix4().makeRotationX(Math.PI / 2), // turns rings along y into rings along z
  POINT = 0.004, // metres
  _frame = new Matrix4();

/**
 * Lofts a rod.
 *
 * @param {import('../builder/builder.js').GB} into The builder.
 * @param {{ at?: Matrix4 | null, bone?: number, detail?: number }} own What its part was told: the frame it stands in, the bone it follows, and
 *   how finely it is made; 1 has half its sides and 2 a third.
 * @param {Array<[number, number, number, number[], number?]>} rings From one end to the other: metres along z, half its breadth in x and in y,
 *   the linear colour, and how far its middle is moved along -y (0).
 * @param {number} [sides=6] Round it.
 */
export function rod(into, { at = null, bone = 0, detail = 0 }, rings, sides = 6) {
  const before = into.M,
    // an end that is broader than a point is closed, so that it is not looked into
    end = i => {
      const [along, thick, broad, color, aside] = rings.at(i);
      return !detail && Math.max(thick, broad) > POINT ? [[along, POINT / 8, POINT / 8, color, aside]] : [];
    };
  into.M = at ? _frame.multiplyMatrices(at, OUTWARD) : OUTWARD;
  setCoarseness(sides > 5 ? detail : 0); // fewer than five make no round thing, and more than its own no coarser one
  loft(
    into,
    0,
    0,
    0,
    [...end(0), ...rings, ...end(-1)].map(([along, thick, broad, color, aside = 0]) => [along, thick, broad, 0, aside, color, bone]),
    sides,
  );
  into.M = before;
}
