/**
 * A part of what a person wears or carries, laid on a bone: shapes, rods and tubes in a frame of its own on the body.
 *
 * ```js
 * const pole = part(into, HAND_R, new THREE.Matrix4()); // into the figure's builder
 * pole.rod([[0, 0.015, 0.015, [0.14, 0.07, 0.03]], [1.8, 0.012, 0.012, [0.14, 0.07, 0.03]]]); // rings along z: where, how thick, how broad, its colour
 * ```
 *
 * @level part
 * @need a thing of my own on a figure's bone: a standard, a strap, a trophy
 * @module
 */
import { Matrix4 } from 'three';
import { loft } from './figure-sculpt.js';

/** Turns a loft's rings along y into rings along z. */
export const HORIZ = new Matrix4().makeRotationX(Math.PI / 2);

/**
 * A part on a bone, in `frame`: add puts a shape in it, rod a tube of rings along z ([z, half thickness, half width, colour]), col a
 * tube of rings along y starting at z.
 * @param {object} body - The figure's GB builder.
 * @param {number} bone - The bone it is skinned to.
 * @param {import('three').Matrix4} frame - Its frame in the body.
 * @returns {{add: Function, rod: Function, col: Function}} The part, each method returning it again.
 */
export function part(body, bone, frame) {
  const along = frame.clone().multiply(HORIZ),
    parts = {
      add(geo, col, m) {
        body.bone = bone;
        body.M = frame;
        body.add(geo, col, m);
        body.bone = 0;
        body.M = null;
        return parts;
      },
      rod(rings, seg = 6) {
        body.M = along;
        loft(
          body,
          0,
          0,
          0,
          rings.map(r => [r[0], r[1], r[2], 0, 0, r[3], bone]),
          seg,
        );
        body.M = null;
        return parts;
      },
      col(z, rings, seg = 4) {
        body.M = frame;
        loft(
          body,
          0,
          0,
          z,
          rings.map(r => [r[0], r[1], r[2], 0, 0, r[3], bone]),
          seg,
        );
        body.M = null;
        return parts;
      },
    };
  return parts;
}
