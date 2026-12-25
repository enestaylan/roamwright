/**
 * Closes the open end of a limb made by itself: an arm at its shoulder, a neck or a foot at the end that lies hidden in whatever body it stands on.
 * @level part
 * @module
 */
import { Vector3 } from 'three';

const _a = new Vector3(),
  _b = new Vector3();

/**
 * Closes an open end by a fan, a little rounded out.
 *
 * @param {object} into The builder.
 * @param {ArrayLike<number>} at The points of the limb, three numbers each.
 * @param {number[]} rim The points round its end, as `openEdges` (cloth-cut.js) gives them.
 * @param {object} o
 * @param {(point: number, facing: number[]) => void} o.put Writes a point of the limb again, facing out of its end.
 * @param {(place: Vector3, facing: number[]) => void} o.middle Writes the point between them.
 * @param {number} o.rounded How far that stands out, in the measure of `at`.
 */
export function closeRim(into, at, rim, { put, middle, rounded }) {
  const place = i => _a.fromArray(at, i * 3),
    centre = new Vector3(),
    facing = new Vector3();
  for (const i of rim) centre.addScaledVector(place(i), 1 / rim.length);
  rim.forEach((i, k) => {
    const from = _b.copy(place(i)).sub(centre);
    facing.add(
      place(rim[(k + 1) % rim.length])
        .sub(centre)
        .cross(from),
    );
  });
  facing.normalize();
  const from = into.count / 3,
    out = facing.toArray();
  for (const i of rim) put(i, out);
  middle(centre.addScaledVector(facing, rounded), out);
  into.triangles(from, Uint32Array.from(rim.flatMap((_, k) => [(k + 1) % rim.length, k, rim.length])));
}
