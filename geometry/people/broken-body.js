/**
 * A body broken in pieces: a statue thrown down, a straw man torn apart, a warrior of dry bone and hide that was struck to bits. The figure is modelled whole
 * and standing, cut by a rule of its own, and each piece laid on its back where it fell.
 *
 * ```js
 * import * as THREE from 'three';
 * import { GeometryBuilder } from 'roamwright';
 * import { cutBody, layPiece } from 'roamwright/geometry/people/broken-body.js';
 *
 * const body = new THREE.CapsuleGeometry(0.3, 1.2).translate(0, 0.9, 0), // or `posedFigureGeometry(figure, attitude)`
 *   { head, trunk } = cutBody(body, (x, y) => (y > 1.4 ? 'head' : 'trunk')),
 *   lying = new GeometryBuilder();
 * layPiece(lying, trunk, { yaw: 1.9, pivot: [0, 0.7, 0], crushed: { above: 0.9, to: 0.3 } });
 * layPiece(lying, head, { x: -2, yaw: 2.6, pivot: [0, 1.5, 0], torn: [{ at: [0, 1.4, 0] }] });
 * ```
 *
 * @level part
 * @need a statue, a scarecrow, a doll or a body broken in pieces on the ground
 * @module
 */
import { IcosahedronGeometry, Matrix4, Vector3 } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { writeShared } from '../props/shared-corners.js';

const SLICE = 0.1, // metres of its height: each slice of a piece is let down on the ground by itself
  KNOT = new IcosahedronGeometry(0.5, 2);

/**
 * A piece of a body as it stood: a triangle for every three corners.
 *
 * @typedef {object} BodyPiece
 * @property {number[]} position
 * @property {number[]} normal
 * @property {number[]} color Linear.
 */

/**
 * Cuts it.
 *
 * @param {import('three').BufferGeometry} geometry The body, standing, its front to +z; white if its corners have no colours.
 * @param {(x: number, y: number, z: number) => string} pieceAt The name of the piece that the triangle whose middle is there belongs to.
 * @returns {Record<string, BodyPiece>}
 */
export function cutBody(geometry, pieceAt) {
  const { position, normal, color } = geometry.attributes,
    index = geometry.index,
    count = index ? index.count : position.count,
    pieces = {},
    read = (attribute, i) => (attribute ? [attribute.getX(i), attribute.getY(i), attribute.getZ(i)] : [1, 1, 1]);
  for (let t = 0; t < count; t += 3) {
    const corners = [t, t + 1, t + 2].map(i => (index ? index.getX(i) : i)),
      at = corners.map(i => read(position, i)),
      piece = (pieces[pieceAt(...[0, 1, 2].map(axis => (at[0][axis] + at[1][axis] + at[2][axis]) / 3))] ??= {
        position: [],
        normal: [],
        color: [],
      });
    for (const [i, corner] of corners.entries()) {
      piece.position.push(...at[i]);
      piece.normal.push(...read(normal, corner));
      piece.color.push(...read(color, corner));
    }
  }
  return pieces;
}

/**
 * Lays a piece on its back, its front turned up. Each slice of its height comes down on the ground by itself, so that the legs lie on it as the back does and are
 * not held up by a cloak behind the shoulders.
 *
 * @param {import('../builder/builder.js').GB} builder
 * @param {BodyPiece} piece
 * @param {object} [lies]
 * @param {number} [lies.x=0] Where its pivot comes to lie; `y` is the ground's height there.
 * @param {number} [lies.y=0]
 * @param {number} [lies.z=0]
 * @param {number} [lies.yaw=0] How far it is turned: at 0 its head is to -z.
 * @param {[number, number, number]} [lies.pivot=[0, 0, 0]] The point of the standing body it is laid and turned by.
 * @param {number} [lies.scale=1]
 * @param {number} [lies.shade=1] How light it is beside the whole: under 1, dried or burnt.
 * @param {{ above: number, to: number }} [lies.crushed] What of it stood higher than `above` is pressed flat, `to` this share of its thickness, and spread.
 * @param {{ at: [number, number, number], wide?: number, high?: number, deep?: number }[]} [lies.torn] The ends it was torn off at, on the standing body, each
 *   closed with a knot: metres.
 * @param {number[]} [lies.knot=[0.07, 0.015, 0.008]] Linear: what the ends are closed with.
 */
export function layPiece(
  builder,
  { position, normal, color },
  {
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    pivot = [0, 0, 0],
    scale = 1,
    shade = 1,
    crushed = { above: Infinity, to: 1 },
    torn = [],
    knot = [0.07, 0.015, 0.008],
  } = {},
) {
  const backs = new Map(), // the back of each slice
    sliceOf = up => Math.floor(up / SLICE);
  for (let i = 0; i < position.length; i += 3) {
    const slice = sliceOf(position[i + 1]);
    backs.set(slice, Math.min(backs.get(slice) ?? Infinity, position[i + 2]));
  }
  const back = Math.min(...backs.values()),
    laid = new Matrix4()
      .makeTranslation(x, y - back * scale, z)
      .multiply(new Matrix4().makeRotationY(yaw))
      .multiply(new Matrix4().makeRotationX(-Math.PI / 2))
      .multiply(new Matrix4().makeScale(scale, scale, scale))
      .multiply(new Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2])),
    v = new Vector3(),
    corners = [];
  for (let i = 0; i < position.length; i += 3) {
    const up = position[i + 1],
      pressed = 1 - (1 - crushed.to) * sstep(crushed.above, crushed.above + 0.12, up),
      out = position[i + 2] - backs.get(sliceOf(up));
    v.set(position[i] * (1 + (1 - pressed) * 0.3), up, back + out * pressed).applyMatrix4(laid);
    const corner = [v.x, v.y, v.z];
    v.fromArray(normal, i).transformDirection(laid);
    corners.push([...corner, v.x, v.y, v.z, [color[i] * shade, color[i + 1] * shade, color[i + 2] * shade]]);
  }
  const all = Array.from(corners, (_, i) => i);
  writeShared(builder, corners, all, [1, 1, 1]);
  for (const { at, wide = 0.08, high = wide, deep = wide } of torn) {
    v.fromArray(at).applyMatrix4(laid);
    builder.add(KNOT, knot, new Matrix4().makeTranslation(v.x, v.y, v.z).scale(new Vector3(wide, high, deep)));
  }
}
