/**
 * Pack-crawler motion solver: moves a group of ground crawlers together with a parent anchor, tracking heading
 * and speed (ignoring teleport jumps), loosely wandering each member around its pack slot, turning smoothly into the
 * heading, and clamping each body to the terrain below it (its steps come of the way it goes, rendering/animals/walker-crowd.js). Beside the pack,
 * {@link createWallCrawlerMotion} drives crawlers that dash a little way along a vertical wall and wait. Worker-safe
 * arithmetic only (no Three.js dependency) and zero per-frame allocations.
 *
 * ```js
 * const pack = createCrawlerPackMotion();
 * const lizards = createWallCrawlerMotion({ count: 6, height: 3 });
 * ```
 *
 * @level place
 * @need rats or ants that run along with somebody, or lizards that dash up a wall
 * @module
 */

import { wrapRadians } from '../../math/numbers/periodic.js';
import { mulberry32 } from '../../math/numbers/random.js';

/**
 * Default crawler-pack motion parameters (metres, seconds, radians) and a seven-member formation `[side, ahead, scale]`.
 */
export const CRAWLER_PACK_DEFAULTS = Object.freeze({
  stride: 0.9,
  mill: 0.45,
  turn: 6,
  jump: 3,
  moveThreshold: 0.3,
  wander: 0.25,
  phaseStep: 0.37,
  places: Object.freeze([
    Object.freeze([0, 1.2, 1.05]),
    Object.freeze([-2.1, 0.2, 0.95]),
    Object.freeze([2.0, 0.5, 1]),
    Object.freeze([-0.9, -1.9, 0.9]),
    Object.freeze([1.3, -2.2, 1.1]),
    Object.freeze([-2.9, -2.6, 0.85]),
    Object.freeze([3.1, -1.6, 0.92]),
  ]),
});

/**
 * Creates a zero-allocation per-frame motion controller for a pack of ground crawlers sharing a moving origin.
 *
 * @param {object} [options]
 * @param {Array<[number, number, number]>} [options.places=CRAWLER_PACK_DEFAULTS.places] Per-member `[side, ahead, scale]` slots in pack frame (metres).
 * @param {number} [options.stride=0.9] Metres travelled per gait cycle at scale 1.
 * @param {number} [options.mill=0.45] Base gait cycles per second while the pack stands still.
 * @param {number} [options.turn=6] Heading turn rate in inverse seconds.
 * @param {number} [options.jump=3] Frame displacement in metres beyond which the pack is treated as teleported rather than running.
 * @param {number} [options.moveThreshold=0.3] Minimum pack speed in metres per second to update heading and run instead of milling.
 * @param {number} [options.wander=0.25] Loose lateral/longitudinal slot-wander amplitude in metres.
 * @param {number} [options.phaseStep=0.37] Initial gait phase stagger between successive pack members.
 * @returns {{
 *   members: Array<{ x: number, z: number, scale: number, phase: number, localX: number, localY: number, localZ: number, yaw: number }>,
 *   step: (dt: number, packX: number, packY: number, packZ: number, ground: (x: number, z: number) => number) => void,
 * }}
 */
export function createCrawlerPackMotion({
  places = CRAWLER_PACK_DEFAULTS.places,
  stride = CRAWLER_PACK_DEFAULTS.stride,
  mill = CRAWLER_PACK_DEFAULTS.mill,
  turn = CRAWLER_PACK_DEFAULTS.turn,
  jump = CRAWLER_PACK_DEFAULTS.jump,
  moveThreshold = CRAWLER_PACK_DEFAULTS.moveThreshold,
  wander = CRAWLER_PACK_DEFAULTS.wander,
  phaseStep = CRAWLER_PACK_DEFAULTS.phaseStep,
} = {}) {
  const members = places.map(([x, z, scale], i) => ({
    x,
    z,
    scale,
    phase: i * phaseStep,
    localX: x,
    localY: 0,
    localZ: z,
    yaw: 0,
  }));
  let lastX = 0,
    lastZ = 0,
    heading = 0,
    started = false;

  function step(dt, packX, packY, packZ, ground) {
    const dx = packX - lastX,
      dz = packZ - lastZ,
      moved = Math.hypot(dx, dz),
      speed = started && dt > 0 && moved < jump ? moved / dt : 0; // a jump is the pack set down somewhere, not a run
    lastX = packX;
    lastZ = packZ;
    started = true;
    if (speed > moveThreshold) heading = Math.atan2(dx, dz);
    const sin = Math.sin(heading),
      cos = Math.cos(heading),
      k = 1 - Math.exp(-turn * dt);
    for (let i = 0; i < members.length; i++) {
      const member = members[i],
        w = wander * Math.sin(member.phase * 1.3 + i),
        lx = member.x + w,
        lz = member.z + 0.6 * w,
        rx = lx * cos + lz * sin,
        rz = -lx * sin + lz * cos,
        wx = packX + lx * cos + lz * sin,
        wz = packZ - lx * sin + lz * cos;
      member.phase += dt * (speed > moveThreshold ? speed / (stride * member.scale) : mill * (0.7 + 0.1 * i));
      member.localX = rx;
      member.localY = ground(wx, wz) - packY;
      member.localZ = rz;
      member.yaw += wrapRadians(heading - member.yaw) * k;
    }
  }

  return { members, step };
}

/**
 * Default wall-dashing crawler parameters (metres, seconds) for {@link createWallCrawlerMotion}: each crawler dashes
 * across its wall face for the first share of each leg, then pauses until the next leg begins.
 */
export const WALL_CRAWLER_DEFAULTS = Object.freeze({
  /** Number of crawlers placed along the opposing walls. */
  count: 16,
  /** Uniform scale applied to the crawler geometry (e.g. a hand-sized spider). */
  size: 0.55,
  /** Horizontal inset kept clear of each passage end in metres. */
  marginX: 0.8,
  /** Vertical inset kept clear of floor and ceiling in metres. */
  marginY: 0.6,
  /** Small offset inward from the wall plane so legs sit on stone without z-fighting, in metres. */
  wallOffset: 0.008,
  /** Minimum horizontal dash amplitude in metres. */
  reachMin: 0.5,
  /** Random span added to horizontal dash amplitude in metres. */
  reachSpan: 1.1,
  /** Minimum leg cadence in legs per second. */
  paceMin: 0.25,
  /** Random span added to leg cadence in legs per second. */
  paceSpan: 0.4,
  /** Initial phase spread in legs. */
  phaseSpan: 30,
  /** Inverse share of each leg spent dashing (`2.2` dashes for ~45% of each leg, then waits). */
  dashRate: 2.2,
  /** Vertical dash amplitude in metres. */
  verticalReach: 0.45,
});

/**
 * Creates a zero-allocation motion controller for crawlers dashing and pausing along vertical passage walls.
 * Each crawler alternates dashes and waits along its wall plane (`z = origin.z ± (halfWidth - wallOffset)`),
 * computing its world position and wall-aligned pitch/roll (`rx`, `rz`) with belly to the stone and head along travel.
 *
 * @param {object} [options]
 * @param {number} [options.count=WALL_CRAWLER_DEFAULTS.count] Number of wall crawlers.
 * @param {{ x: number, z: number }} [options.origin] Local-to-world horizontal origin in metres (defaults to `{ x: 0, z: 0 }`).
 * @param {number} [options.x0=-10] Minimum local X extent along the wall in metres.
 * @param {number} [options.x1=0] Maximum local X extent along the wall in metres.
 * @param {number} [options.y0=0] Floor elevation at the base of the wall in metres.
 * @param {number} [options.height=3.1] Wall height above `y0` in metres.
 * @param {number} [options.halfWidth=1.3] Half-width between opposing walls in metres.
 * @param {number[] | null} [options.sides=null] Optional wall-side signs (`+1` or `-1`) cycled per crawler; omit to alternate `-1, +1`.
 * @param {() => number} [options.random] Repeatable PRNG stream (5 draws per crawler).
 * @param {number} [options.marginX=WALL_CRAWLER_DEFAULTS.marginX] End-of-wall horizontal inset in metres.
 * @param {number} [options.marginY=WALL_CRAWLER_DEFAULTS.marginY] Floor/ceiling vertical inset in metres.
 * @param {number} [options.wallOffset=WALL_CRAWLER_DEFAULTS.wallOffset] Inward clearance from wall plane in metres.
 * @param {number} [options.reachMin=WALL_CRAWLER_DEFAULTS.reachMin] Minimum horizontal dash reach in metres.
 * @param {number} [options.reachSpan=WALL_CRAWLER_DEFAULTS.reachSpan] Random horizontal reach span in metres.
 * @param {number} [options.paceMin=WALL_CRAWLER_DEFAULTS.paceMin] Minimum leg cadence in legs/s.
 * @param {number} [options.paceSpan=WALL_CRAWLER_DEFAULTS.paceSpan] Random cadence span in legs/s.
 * @param {number} [options.phaseSpan=WALL_CRAWLER_DEFAULTS.phaseSpan] Initial leg phase spread.
 * @param {number} [options.dashRate=WALL_CRAWLER_DEFAULTS.dashRate] Speed factor for the active dash share of each leg.
 * @param {number} [options.verticalReach=WALL_CRAWLER_DEFAULTS.verticalReach] Vertical dash amplitude in metres.
 * @returns {{
 *   runs: Array<{ x: number, y: number, sg: number, reach: number, pace: number, phase: number, leg: number, startX: number, startY: number, dx: number, dy: number, roll: number, posX: number, posY: number, posZ: number, rx: number, rz: number }>,
 *   step: (t: number) => void,
 * }}
 */
export function createWallCrawlerMotion({
  count = WALL_CRAWLER_DEFAULTS.count,
  origin = { x: 0, z: 0 },
  x0 = -10,
  x1 = 0,
  y0 = 0,
  height = 3.1,
  halfWidth = 1.3,
  sides = null,
  random = mulberry32(31),
  marginX = WALL_CRAWLER_DEFAULTS.marginX,
  marginY = WALL_CRAWLER_DEFAULTS.marginY,
  wallOffset = WALL_CRAWLER_DEFAULTS.wallOffset,
  reachMin = WALL_CRAWLER_DEFAULTS.reachMin,
  reachSpan = WALL_CRAWLER_DEFAULTS.reachSpan,
  paceMin = WALL_CRAWLER_DEFAULTS.paceMin,
  paceSpan = WALL_CRAWLER_DEFAULTS.paceSpan,
  phaseSpan = WALL_CRAWLER_DEFAULTS.phaseSpan,
  dashRate = WALL_CRAWLER_DEFAULTS.dashRate,
  verticalReach = WALL_CRAWLER_DEFAULTS.verticalReach,
} = {}) {
  const ox = origin.x,
    oz = origin.z,
    wallZ = halfWidth - wallOffset,
    runs = Array.from({ length: count }, (_, i) => {
      const side = sides ? sides[i % sides.length] : i % 2 ? 1 : -1;
      return {
        x: x0 + marginX + random() * (x1 - x0 - marginX * 2),
        y: y0 + marginY + random() * (height - marginY * 2),
        sg: side,
        reach: reachMin + random() * reachSpan,
        pace: paceMin + random() * paceSpan,
        phase: random() * phaseSpan,
        leg: -1,
        startX: 0,
        startY: 0,
        dx: 0,
        dy: 0,
        roll: 0,
        posX: 0,
        posY: 0,
        posZ: oz + side * wallZ,
        rx: (side * Math.PI) / 2,
        rz: 0,
      };
    });

  function step(t) {
    for (let i = 0; i < runs.length; i++) {
      const run = runs[i],
        u = t * run.pace + run.phase,
        leg = Math.floor(u),
        f = Math.min(1, (u - leg) * dashRate), // runs for the first part of each leg, then waits
        eased = f * f * (3 - 2 * f);
      // Endpoints and wall-plane bearing stay fixed until the next dash begins.
      if (run.leg !== leg) {
        run.leg = leg;
        run.startX = Math.sin(leg * 2.4 + i) * run.reach;
        run.startY = Math.cos(leg * 1.7 + i * 2) * verticalReach;
        run.dx = Math.sin((leg + 1) * 2.4 + i) * run.reach - run.startX;
        run.dy = Math.cos((leg + 1) * 1.7 + i * 2) * verticalReach - run.startY;
        run.roll = run.sg * (Math.atan2(run.dy, run.dx) - Math.PI / 2);
      }
      run.posX = ox + run.x + run.startX + run.dx * eased;
      run.posY = run.y + run.startY + run.dy * eased;
      run.posZ = oz + run.sg * wallZ;
      run.rz = run.roll;
    }
  }

  return { runs, step };
}
