/**
 * Where a figure rests on its side. A body turned over about the line it stands on would sink or float by whatever its lowest
 * point comes to: how far that lies below the figure's origin once it is rolled belongs to the body (a paw's reach to the side,
 * a flank's depth), so it is read from the figure's own points, as it stands, and kept for its mesh.
 * @module
 */

// Each mesh keeps the one roll it was read for and the lift that came of it, and goes with the mesh.
const lifts = new WeakMap();

/**
 * How far a figure's origin must rise for the figure to rest on its side on flat ground: the lowest of a mesh's points, as the
 * figure stands (the mesh's own points, in its group's space), once the whole figure is turned by `roll` about its forward
 * axis. Read once for a mesh and roll and kept, so a body is lifted by what it is and nothing is measured in a frame after the
 * first.
 * @param {THREE.Mesh} mesh - The figure's mesh, standing at its group's origin with no turn or offset of its own.
 * @param {number} roll - Radians the figure is turned about its forward (z) axis; a positive roll lays its side at negative x
 *   down.
 * @returns {number} The rise in the figure's own units (scaled by the group's, as the figure is); 0 for a mesh with no points,
 *   or one whose points all keep above the ground.
 */
function restOnSide(mesh, roll) {
  const kept = lifts.get(mesh);
  if (kept && kept.roll === roll) return kept.lift;
  const position = mesh.geometry?.attributes?.position;
  let lowest = 0;
  if (position) {
    const points = position.array,
      sin = Math.sin(roll),
      cos = Math.cos(roll);
    for (let i = 0; i < points.length; i += 3) {
      const y = points[i] * sin + points[i + 1] * cos;
      if (y < lowest) lowest = y;
    }
  }
  const lift = lowest < 0 ? -lowest : 0; // never a negative zero
  lifts.set(mesh, { roll, lift });
  return lift;
}

export { restOnSide };
