/**
 * Where each moving part of a whole is at a moment, by what the whole does: the parts of `splitMoving` (geometry/builder/moving-parts.js), each moved
 * as its kind says and carried by the one it stands on, and the ropes between them. What draws them only copies the frames. It makes nothing
 * new in a frame. Worker-safe.
 *
 * ```js
 * const moves = { fore: 'steers', wheels: 'rolls' };
 * const posed = poseParts(splitMoving(() => new GeometryBuilder(), CARTS.wagon.recipe, moves));
 * posed.pose({ travel: 3, steer: 0.2 });
 * posed.parts[1].frames[0]; // where its fore axle is now
 * ```
 *
 * @level part
 * @need to know where the hook, the leaf or the wheel of a machine is now
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { movementOf } from './part-moves.js';

const HERE = new Matrix4(),
  from = new Matrix4(),
  across = new Vector3(),
  up = new Vector3(),
  way = new Vector3(),
  start = new Vector3();

/**
 * @param {import('../../geometry/builder/moving-parts.js').MovingPart[]} parts As `splitMoving` gives them.
 * @returns {{ parts: Array<{ places: object[], locals: Matrix4[], frames: Matrix4[] }>, lift: number, pose: (state: object, body?: Matrix4) =>
 *   void }} `pose` works out for each part and each of its places `locals`, its frame on the part it stands on, and `frames`, the same in the
 *   world if `body`, where the whole stands, is given, else in the whole's own. Of a rope between two parts both are the latter. `lift`: the
 *   metres that the part which goes up highest can go, by the joint it hangs on.
 */
export function poseParts(parts) {
  const posed = parts.map(({ how, places }) => ({
    places,
    move: how ? movementOf(how).move : null,
    isThere: how ? movementOf(how).isThere : null,
    locals: places.map(({ at }) => at.clone()),
    frames: places.map(() => new Matrix4()),
  }));

  // From one joint to the other: its length by how far they are apart, its breadth as built.
  function tie(place, frame, local) {
    const { on, nth, to, at, high } = place;
    start.setFromMatrixPosition(from.multiplyMatrices(posed[on].frames[nth], at));
    way.setFromMatrixPosition(from.multiplyMatrices(posed[to.on].frames[to.nth], to.at)).sub(start);
    const long = way.length() || 1e-6;
    way.divideScalar(long);
    // its own breadth stays level
    if (Math.hypot(way.x, way.z) > 1e-4) across.set(way.z, 0, -way.x).normalize();
    else across.set(1, 0, 0);
    up.crossVectors(way, across);
    frame.makeBasis(across, up, way.multiplyScalar(long / high)).setPosition(start);
    local.copy(frame);
  }

  function pose(state, body = HERE) {
    for (let i = 0; i < posed.length; i++) {
      const { places, move, isThere, locals, frames } = posed[i];
      for (let j = 0; j < places.length; j++) {
        const place = places[j];
        if (place.to) {
          if (isThere && !isThere(state)) frames[j].copy(locals[j].makeScale(0, 0, 0));
          else tie(place, frames[j], locals[j]);
          continue;
        }
        const local = locals[j].copy(place.at);
        if (move) local.multiply(move(place, state));
        frames[j].multiplyMatrices(place.on < 0 ? body : posed[place.on].frames[place.nth], local);
      }
    }
  }
  const lift = Math.max(
    0,
    ...parts.flatMap(({ how, places }) => {
      const share = how ? (movementOf(how).lifts ?? 0) : 0;
      return share > 0 ? places.map(({ high }) => high / share) : [];
    }),
  );
  return { parts: posed, lift, pose };
}
