/**
 * Where people stand before a thing and what they do there: before a shelf to choose, before a counter to be served and behind it to serve, in a line along a till's belt. A kind of thing says it
 * by its sides (`stands`, beside its `recipe`), and it is worked out for each thing from how large that one is.
 *
 * ```js
 * const bulk = { low: { x: -3, z: -0.45 }, high: { x: 3, z: 0.45 } }; // of shelves of six metres
 * const spots = standsOf([{ side: 'front', does: { choose: 1 } }], { thing: 'longShelves', bulk, joints: {}, at: new Matrix4() });
 * spots.length; // 7, each `{ thing, x, y, z, yaw, does, side }`, looking at the shelves
 * ```
 *
 * @level whole
 * @need where shoppers stand before shelves, where a seller stands behind a counter, where a line forms at a till
 * @module
 */
import { Vector3 } from 'three';

const OFF = 0.5, // metres from a thing's face to the middle of whoever stands before it
  APART = 0.85, // from one to the next
  EDGE = 0.25; // from the end of a thing to who stands last

/**
 * @typedef {object} StandRow What a kind of thing says of one side of it.
 * @property {'front' | 'back'} side At its front, +z, or behind it.
 * @property {number} [off=0.5] Metres from its face to the middle of whoever stands there.
 * @property {number} [apart=0.85] From one to the next. @property {string} [by] The joint of a part, `part.joint`, before which the only one stands.
 * @property {Record<string, number>} [does] What they do there, each with how often (`PASTIMES`, motion/people/pastimes.js); `rest` for nothing.
 * @property {string} [staff] The look of whoever works there (`STAFF_LOOKS`), where it is no place for those who come.
 * @property {{ towards: number, long: number, through: number }} [line] Where one waits one's turn there: how many metres the line is `long`, `towards` -x or +x, and how far beyond the thing's other end one goes
 *   `through` when served.
 */

/**
 * @param {readonly StandRow[]} rows
 * @param {object} o
 * @param {string} o.thing Its name.
 * @param {{ low: { x: number, z: number }, high: { x: number, z: number } }} o.bulk How far it goes in its own frame, metres.
 * @param {object} o.joints The joints of its parts, where a row names one.
 * @param {import('three').Matrix4} o.at Where it stands.
 * @returns {object[]} `{ thing, x, y, z, yaw, side, does, staff, line, through }`: `yaw` the way they look, `line` and `through` as `[x, z]` points, the first of a line where one is served.
 * @throws {Error} Where a row names a joint the thing has not.
 */
export function standsOf(rows, { thing, bulk: { low, high }, joints, at }) {
  const home = at.clone().invert(),
    turned = Math.atan2(at.elements[8], at.elements[10]),
    point = new Vector3(),
    put = (x, z) => {
      point.set(x, 0, z).applyMatrix4(at);
      return [point.x, point.z];
    };
  return rows.flatMap(({ side, off = OFF, apart = APART, by, does, staff, line }) => {
    const isFront = side === 'front',
      z = isFront ? high.z + off : low.z - off,
      room = high.x - low.x - 2 * EDGE,
      many = Math.max(1, Math.floor(room / apart + 1e-6) + 1);
    let places = Array.from({ length: many }, (_, i) => (low.x + high.x) / 2 + (i - (many - 1) / 2) * apart);
    if (by) {
      const [part, name] = by.split('.'),
        joint = [[joints[part]].flat()[0]?.[name]].flat()[0];
      if (!joint) throw new Error(`standsOf: "${thing}" has no joint "${by}" to stand before`);
      places = [point.setFromMatrixPosition(joint.at).applyMatrix4(home).x];
    }
    return places.map(x => {
      const [px, pz] = put(x, z),
        end = line && (line.towards > 0 ? low.x - line.through : high.x + line.through);
      return {
        ...{ thing, x: px, y: at.elements[13], z: pz, yaw: turned + (isFront ? Math.PI : 0), side, does },
        ...(staff && { staff }),
        ...(line && { line: [[px, pz], put(x + Math.sign(line.towards) * line.long, z)], through: [put(end, z)] }), // prettier-ignore
      };
    });
  });
}
