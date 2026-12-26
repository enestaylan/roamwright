/**
 * Where a figure rests on its side. A body turned over about the line it stands on would sink or float by whatever its lowest
 * point comes to: how far that lies below the figure's origin once it is rolled belongs to the body (a paw's reach to the side,
 * a flank's depth), so it is read from the figure's own points, as it stands, and kept for its geometry.
 *
 * ```js
 * import * as THREE from 'three';
 * import { layOnSide } from 'roamwright/motion/people/figure-rest.js';
 *
 * const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.3)),
 *   group = new THREE.Group().add(body);
 * layOnSide({ seed: 0.7, yaw: 0, hi: body }, { lean: 0, size: 1 }, group, 1); // over on its side, its lowest point on the ground
 * ```
 *
 * @level part
 * @need a dead beast that lies on the ground, neither sunk in it nor over it
 * @module
 */

// Each geometry keeps the last roll it was read for and the lift that came of it.
const lifts = new WeakMap();

/**
 * How far a figure's origin must rise for the figure to rest on its side on flat ground: the lowest of a mesh's points, as the
 * figure stands (the mesh's own points, in its group's space), once the whole figure is turned by `roll` about its forward
 * axis. The lift is cached for the geometry and roll, so a figure holding that roll needs no further vertex reads.
 * @param {THREE.Mesh} mesh - The figure's mesh, standing at its group's origin with no turn or offset of its own.
 * @param {number} roll - Radians the figure is turned about its forward (z) axis; a positive roll lays its side at negative x
 *   down.
 * @returns {number} The rise in the figure's own units (scaled by the group's, as the figure is); 0 for a mesh with no points,
 *   one whose points all keep above the ground, or one whose positions have been released before measurement.
 */
function restOnSide(mesh, roll) {
  const geometry = mesh.geometry;
  if (!geometry) return 0;
  const kept = lifts.get(geometry);
  if (kept && kept.roll === roll) return kept.lift;
  const position = geometry.attributes.position;
  if (!position?.array) return 0;
  const sin = Math.sin(roll),
    cos = Math.cos(roll);
  let lowest = 0;
  for (let i = 0; i < position.count; i++) {
    const y = position.getX(i) * sin + position.getY(i) * cos;
    if (y < lowest) lowest = y;
  }
  const lift = lowest < 0 ? -lowest : 0;
  lifts.set(geometry, { roll, lift });
  return lift;
}

/** How far a beast rolls over when it is laid on its side, radians: a little short of a quarter turn, since its flank is round. */
const ON_SIDE = 1.47;

/**
 * Rolls one of a cast over on its side, as far as it has fallen, raised by what its own body needs for its lowest point to rest on the ground. That is read once from its near mesh,
 * or from its far one where the near is let go: a lift guessed for a whole kind leaves some of them in the air.
 *
 * @param {object} actor Which: its `seed` chooses the side; `hi` and `lo` are its near and far mesh.
 * @param {{ lean: number, size: number }} work Its bearing in this frame (figure-pose.js).
 * @param {THREE.Object3D} group What is turned.
 * @param {number} lie How far it has fallen, 0 to 1.
 * @param {{ roll?: number, mesh?: THREE.Mesh }} [options] `roll`: radians it goes over. `mesh`: the one whose points are read.
 */
function layOnSide(
  actor,
  work,
  group,
  lie,
  { roll = ON_SIDE, mesh = actor.hi.geometry?.attributes?.position?.count ? actor.hi : actor.lo } = {},
) {
  const over = roll * (actor.seed > 0.5 ? 1 : -1);
  group.rotation.set(work.lean, actor.yaw, lie * over, 'YXZ');
  if (lie) group.position.y += lie * restOnSide(mesh, over) * work.size;
}

export { layOnSide, restOnSide };
