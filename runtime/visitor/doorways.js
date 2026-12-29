/**
 * Pure doorway exit-spot finder and proximity re-arm/entry trigger helpers for enterable
 * buildings. Worker-safe: imports nothing of Three.js or the DOM.
 *
 * ```js
 * const { x, z, yaw } = findClearExit(4, 2, () => false, groundAt);
 * ```
 *
 * @level place
 * @need a door that lets me in as I walk to it, and puts me outside again on clear ground
 * @module
 */

const DEFAULT_EXIT = Object.freeze({ step: 1.2, far: 3.6, behind: 1.5, body: 0.45, bearings: 16 });

/**
 * Finds a collision-free standing spot outside a doorway at `(x, z)`, preferring a bearing whose
 * opposite side backs into the building wall so a departing visitor faces away from the door.
 *
 * @param {number} x Doorway X in metres.
 * @param {number} z Doorway Z in metres.
 * @param {(x: number, z: number, radius: number) => boolean} collide Returns true when a disc hits a wall.
 * @param {(x: number, z: number) => number} groundAt Ground height in metres at `(x, z)`.
 * @param {object} [options]
 * @param {number} [options.eyeHeight=1.7] Standing eye height above ground in metres.
 * @param {number} [options.step=1.2] Clearance probe step in metres.
 * @param {number} [options.far=3.6] Maximum probe reach in metres.
 * @param {number} [options.behind=1.5] Distance behind the doorway tested for the building wall.
 * @param {number} [options.body=0.45] Visitor body collision radius in metres.
 * @param {number} [options.bearings=16] Number of evenly spaced compass bearings tested.
 * @returns {{ x: number, y: number, z: number, yaw: number }}
 */
export function findClearExit(
  x,
  z,
  collide,
  groundAt,
  {
    eyeHeight = 1.7,
    step = DEFAULT_EXIT.step,
    far = DEFAULT_EXIT.far,
    behind = DEFAULT_EXIT.behind,
    body = DEFAULT_EXIT.body,
    bearings = DEFAULT_EXIT.bearings,
  } = {},
) {
  let best = null;
  let score = -1;
  for (let i = 0; i < bearings; i++) {
    const a = (i / bearings) * Math.PI * 2;
    const sx = Math.sin(a);
    const sz = Math.cos(a);
    let clear = true;
    for (let r = step; r <= far + 1e-6; r += step) {
      if (collide(x + sx * r, z + sz * r, body)) clear = false;
    }
    if (!clear) continue;
    const backed = collide(x - sx * behind, z - sz * behind, body) ? 2 : 0;
    if (backed + 1 > score) {
      score = backed + 1;
      best = a;
    }
  }
  const a = best ?? 0;
  const ex = x + Math.sin(a) * step * 2;
  const ez = z + Math.cos(a) * step * 2;
  return { x: ex, y: groundAt(ex, ez) + eyeHeight, z: ez, yaw: a + Math.PI };
}

/**
 * Evaluates doorway arming and proximity entry for one doorway against the player's position.
 * Mutates `door.armed` so leaving a building requires stepping past `rearm` before re-entering.
 *
 * @param {{ x: number, y: number, z: number, armed: boolean }} door
 * @param {{ x: number, y: number, z: number }} player
 * @param {boolean} flying True while flying (wider reach and headroom).
 * @param {object} [options]
 * @param {number} [options.eyeHeight=1.7]
 * @param {number} [options.reach=1.8]
 * @param {number} [options.flyReach=3]
 * @param {number} [options.rearm=6]
 * @param {number} [options.headRoom=4]
 * @param {number} [options.flyRoom=6]
 * @returns {boolean} True when the visitor crossed into the doorway on this step.
 */
export function stepDoorwayTrigger(
  door,
  player,
  flying,
  { eyeHeight = 1.7, reach = 1.8, flyReach = 3, rearm = 6, headRoom = 4, flyRoom = 6 } = {},
) {
  const dx = player.x - door.x;
  const dz = player.z - door.z;
  const apart = dx * dx + dz * dz;
  if (apart > rearm * rearm) {
    door.armed = true;
    return false;
  }
  const r = flying ? flyReach : reach;
  if (door.armed && apart < r * r && Math.abs(player.y - eyeHeight - door.y) < (flying ? flyRoom : headRoom)) {
    door.armed = false;
    return true;
  }
  return false;
}
