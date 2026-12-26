/**
 * Finding a spot by walking over the ground from another: which way it falls, where a wall of the land begins, where one ends at its foot. For what is
 * built against a cliff or cut into it, on a land whose heights only are known. Plain arithmetic, for a page, a worker or Node.
 *
 * ```js
 * import { fallOfGround, footOfWall, marchTo } from 'roamwright/geometry/land/ground-march.js';
 *
 * const mesa = (x, z) => Math.max(0, Math.min(20, (60 - Math.hypot(x, z)) * 4));
 * fallOfGround(mesa, 57, 0); // [1, 0]: down, away from the mesa's middle
 * footOfWall(mesa, { x: 0, z: 0 }, [1, 0]); // { x: 63, z: 0, far: 63 }
 * marchTo({ x: 100, z: 0 }, [-1, 0], ({ x, z }) => mesa(x, z) > 2); // the first spot on the way in that is 2 m up
 * ```
 *
 * @level part
 * @need the foot of a cliff, the way a slope falls, the first spot on a way that is as I want it
 * @module
 */

/** @typedef {{ x: number, z: number, far: number }} Spot A place on the ground and how many metres on the way it lies. */

/**
 * Which way the ground falls.
 *
 * @param {(x: number, z: number) => number} groundAt Its height, metres.
 * @param {number} x Metres.
 * @param {number} z
 * @param {number} [span=3] How far to either side it is looked at: a few metres for the slope one stands on, more for the hill's.
 * @returns {[number, number]} A unit vector down it; none of any length where it is level.
 */
export function fallOfGround(groundAt, x, z, span = 3) {
  const across = groundAt(x - span, z) - groundAt(x + span, z),
    along = groundAt(x, z - span) - groundAt(x, z + span),
    steep = Math.hypot(across, along);
  return steep ? [across / steep, along / steep] : [0, 0];
}

/**
 * The first spot on a way at which something holds.
 *
 * @param {{ x: number, z: number }} from Metres.
 * @param {[number, number]} way A unit vector.
 * @param {(spot: Spot, next: Spot) => boolean} holds Told each spot and the one after it.
 * @param {object} [o]
 * @param {number} [o.step=2] Metres from one spot to the next.
 * @param {number} [o.reach=400] How far it is looked for.
 * @returns {Spot | null} None, where it holds nowhere within reach.
 */
export function marchTo({ x, z }, way, holds, { step = 2, reach = 400 } = {}) {
  const [dx, dz] = way,
    spot = far => ({ x: x + dx * far, z: z + dz * far, far });
  for (let far = 0; far < reach; far += step) if (holds(spot(far), spot(far + step))) return spot(far);
  return null;
}

/**
 * The foot of a wall of the land, coming from its top: where the ground has fallen steeply and lies level again.
 *
 * @param {(x: number, z: number) => number} groundAt The ground's height, metres.
 * @param {{ x: number, z: number }} from A spot over it, metres.
 * @param {[number, number]} way The way down, a unit vector.
 * @param {object} [o]
 * @param {number} [o.step=3] Metres from one spot looked at to the next.
 * @param {number} [o.reach=400] How far it is looked for.
 * @param {number} [o.steep=1.2] Metres it falls to the metre where it is a wall.
 * @param {number} [o.level=0.3] And where it is one no more.
 * @returns {Spot | null} None, where there is no wall within reach or its foot is not.
 */
export function footOfWall(groundAt, from, way, { step = 3, reach = 400, steep = 1.2, level = 0.3 } = {}) {
  let wall = false;
  const foot = marchTo(
    from,
    way,
    (here, next) => {
      const falls = (groundAt(here.x, here.z) - groundAt(next.x, next.z)) / step;
      if (falls > steep) wall = true;
      return wall && falls < level;
    },
    { step, reach },
  );
  return foot && { x: foot.x + way[0] * step, z: foot.z + way[1] * step, far: foot.far + step };
}
