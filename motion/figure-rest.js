/**
 * Where a figure rests on its side. A body turned over about the line it stands on would sink or float by whatever its lowest
 * point comes to: how far that lies below the figure's origin once it is rolled belongs to the body (a paw's reach to the side,
 * a flank's depth), so it is read from the figure's own points, as it stands, and kept for its geometry.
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

export { restOnSide };
