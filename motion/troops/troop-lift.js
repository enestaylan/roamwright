/**
 * Worker-safe heights of a troop's members above the ground: a troop raised whole (on a roof or a wall's walk) or heaped
 * into a mound. Zero Three.js dependencies and zero allocations.
 *
 * ```js
 * const height = troopMemberLift({ lift: 6 }, 0.2, 0.5, 0.4); // six metres up
 * ```
 *
 * @level place
 * @need soldiers on a wall's walk, or bodies in a heap
 * @module
 */

/** How unevenly a heaped troop's members lie: each is raised between the first and the first plus the second share of its place in the mound. */
const HEAP_UNEVEN = [0.7, 0.6];

/**
 * How far above the ground a troop's member stands, in metres. A troop's `lift` raises it whole (archers on a roof, a
 * garrison on a wall's walk); its `heap` piles it into a mound, highest at the troop's middle and falling to nothing at its
 * edges and front and rear ranks (the dead heaped on one another before a gate), each member a little higher or lower than
 * its neighbours so that the pile is not a smooth dome.
 *
 * @param {{ lift?: number, heap?: number }} spec Troop specification.
 * @param {number} rankNorm The member's rank, 0 at the front to 1 at the rear (`musterTroop`'s `rankNorms`).
 * @param {number} edgeNorm The member's file, 0 at the middle to 1 at either edge (`musterTroop`'s `edgeNorms`).
 * @param {number} vary The member's own random share in `[0, 1)` (`vary`).
 * @returns {number} Metres above the ground under the member.
 */
export function troopMemberLift(spec, rankNorm, edgeNorm, vary) {
  const raised = spec.lift ?? 0;
  if (!spec.heap) return raised;
  const depth = 2 * rankNorm - 1,
    dome = Math.max(0, 1 - depth * depth - edgeNorm * edgeNorm);
  return raised + spec.heap * dome * (HEAP_UNEVEN[0] + HEAP_UNEVEN[1] * vary);
}
