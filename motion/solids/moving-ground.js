/**
 * Ground that drifts and turns: what a visitor walks on and is stopped by on a flying rock, a great raft or a beast's back. The ground is known in the
 * thing's own frame; here it is asked in the world's.
 *
 * ```js
 * import { createMovingGround } from 'roamwright/motion/solids/moving-ground.js';
 *
 * const raft = { position: { x: 100, y: 2, z: 0 }, rotation: { y: 0.4 } }, // a mesh or a group
 *   ground = createMovingGround(raft, { reach: 10, below: -1, above: 6, on: () => ({ heightAt: () => 0.3, blocked: () => false }) });
 * ground.at(101, 0, Infinity); // 2.3
 * ```
 *
 * @level part
 * @need a visitor or people standing on something that moves and turns under them
 * @module
 */

/**
 * Binds the ground to what moves.
 *
 * @param {{ position: { x: number, y: number, z: number }, rotation: { y: number } }} body What moves; it turns about its height only.
 * @param {object} told
 * @param {number} told.reach Metres from its middle past which it has no ground, along x and along z.
 * @param {number} told.below Its lowest and highest places, metres from its middle.
 * @param {number} told.above
 * @param {() => { heightAt?: Function, blocked?: Function } | null} told.on Its own ground, or nothing while it has none: `heightAt(x, z, ceiling)` and
 *   `blocked(x, y, z, toX, toZ)`, as `createTriangleHeightField` has them (`at` and `blocked`).
 * @returns {{ at: Function, wallBetween: Function, point: Function }} `at(x, z, ceiling)`, the height of its ground under a ceiling, or -Infinity;
 *   `wallBetween(x, z, toX, toZ, feet)`; and `point([x, z])`, a place of its own in the world.
 */
export function createMovingGround({ position, rotation }, { reach, below, above, on }) {
  const near = (dx, dz) => Math.abs(dx) <= reach && Math.abs(dz) <= reach,
    inOwn = (dx, dz) => {
      const [c, s] = [Math.cos(rotation.y), Math.sin(rotation.y)];
      return [c * dx - s * dz, s * dx + c * dz];
    };
  return {
    at(x, z, ceiling) {
      const own = on(),
        [dx, dz] = [x - position.x, z - position.z];
      if (!own?.heightAt || !near(dx, dz) || ceiling - position.y < below) return -Infinity;
      return position.y + own.heightAt(...inOwn(dx, dz), ceiling - position.y);
    },
    wallBetween(x, z, toX, toZ, feet) {
      const own = on(),
        [dx, dz, y] = [x - position.x, z - position.z, feet - position.y];
      if (!own?.blocked || !near(dx, dz) || y < below || y > above) return false;
      const [ownX, ownZ] = inOwn(dx, dz);
      return own.blocked(ownX, y, ownZ, ...inOwn(toX - position.x, toZ - position.z));
    },
    point([u, v]) {
      const [c, s] = [Math.cos(rotation.y), Math.sin(rotation.y)];
      return [position.x + c * u + s * v, position.z - s * u + c * v];
    },
  };
}
