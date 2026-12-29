/**
 * Where things stand along a harbour's front, as numbers alone: the edge of its quay, its cranes, its bollards, the rings in its wall and
 * the deck one walks on. Worker-safe.
 *
 * ```js
 * const bollards = bollardsAlong(90), // along a quay of 180 m
 *   crane = craneX(22, 90); // the nearest place to 22 that no bollard is in the way of
 * ```
 *
 * @level part
 * @need where cranes, bollards and moored boats go along a quay
 * @module
 */
import * as THREE from 'three';

/**
 * Default waterfront dimensions and colours (metres and sRGB hex / linear RGB) shared by `quayside`, `quayDeck`,
 * `pier` and `harbourGear`.
 */
export const HARBOUR_WATERFRONT = Object.freeze({
  apron: 54,
  bollardStep: 8,
  bollardFrom: 10,
  craneEdge: 1.3,
  pierWidth: 4.2,
  pileStep: 4.5,
  timberColor: 0x5a4632,
  plankColor: 0x6e5a44,
  ringColor: [0.05, 0.045, 0.04],
});

/**
 * Default offset in metres forward from the quay edge (`z = 0`) where a harbour crane stands so its jib clears the wall.
 */
export const CRANE_EDGE = HARBOUR_WATERFRONT.craneEdge;

let defaultRing = null;

/**
 * Shared iron mooring ring for waterfront builders.
 *
 * @returns {THREE.TorusGeometry} The ring, metres; shared, so do not change it.
 */
export function mooringRing() {
  return (defaultRing ??= new THREE.TorusGeometry(0.16, 0.025, 4, 10));
}

/**
 * Snaps a crane's along-quay coordinate `x` to the midpoint between two bollards so it stands clear of bollards and windlasses.
 * @param {number} x - Desired along-quay coordinate in metres.
 * @param {number} half - Quay half-length in metres.
 * @param {number} [bollardFrom=10] - Distance from each quay end to the first bollard in metres.
 * @param {number} [bollardStep=8] - Spacing between bollards in metres.
 * @returns {number} Snapped along-quay coordinate in metres.
 */
export function craneX(x, half, bollardFrom = HARBOUR_WATERFRONT.bollardFrom, bollardStep = HARBOUR_WATERFRONT.bollardStep) {
  return -half + bollardFrom + bollardStep * (Math.round((x + half - bollardFrom) / bollardStep - 0.5) + 0.5);
}

/**
 * Where the quay's bollards stand along it, as `quayside` lays them (before any opening is left clear of them).
 * @param {number} half - Quay half-length in metres.
 * @param {number} [bollardFrom=10] - Distance from each quay end to the first bollard in metres.
 * @param {number} [bollardStep=8] - Spacing between bollards in metres.
 * @returns {number[]} Along-quay coordinates in metres.
 */
export function bollardsAlong(half, bollardFrom = HARBOUR_WATERFRONT.bollardFrom, bollardStep = HARBOUR_WATERFRONT.bollardStep) {
  const along = [];
  for (let x = -half + bollardFrom; x <= half - bollardFrom; x += bollardStep) along.push(x);
  return along;
}

/**
 * Computes the walkable stone floor record for a quay apron in a harbour frame (`u` along quay, `v` inland).
 * @param {{ yaw: number, world: (u: number, v: number) => [number, number] }} frame - Port local-to-world frame.
 * @param {number} half - Quay half-length in metres.
 * @param {number} top - Quay apron surface elevation in metres.
 * @param {number} [apron=54] - Paved apron depth inland from the quay edge in metres.
 * @param {[number, number]} [at] - The middle of the quay's edge in the frame, which is its origin unless told, for a quay that runs along only part of a
 *   waterfront or stands forward of or back from its line (`quayside`'s `at`).
 * @returns {{ surface: string, x: number, z: number, hx: number, hz: number, c: number, s: number, y: number }}
 */
export function quayDeck(frame, half, top, apron = HARBOUR_WATERFRONT.apron, at = null) {
  const [x, z] = at ? frame.world(at[0], at[1] + apron / 2 - 1.1) : frame.world(0, apron / 2 - 1.1);
  return { surface: 'stone', x, z, hx: half, hz: apron / 2 + 1.1, c: Math.cos(frame.yaw), s: Math.sin(frame.yaw), y: top };
}

/**
 * Calls `moor` at staggered berths down alternate sides of a pier. Boats face out to sea.
 *
 * ```js
 * const boats = [];
 * pierBerths({ world: (u, v) => [u, -v], water: 2, yaw: 0 }, { u: 8, craft: 4 }, (...at) => boats.push(at));
 * ```
 *
 * @need moor a file of small boats beside a pier
 * @param {{ world: Function, water: number, yaw: number }} frame The port's world(along, inland), water height in metres and heading in radians.
 * @param {object} pier
 * @param {number} pier.u Metres along the quay.
 * @param {number} [pier.v=0] Metres inland to its edge.
 * @param {number} [pier.craft=3] Number of boats.
 * @param {(x: number, y: number, z: number, yaw: number) => void} moor Receives each berth in world coordinates.
 * @param {object} [spacing]
 * @param {number} [spacing.first=9] Metres out to the first berth.
 * @param {number} [spacing.gap=14] Metres between berths on the same side.
 * @param {number} [spacing.off=3.3] Metres off the centre line.
 */
export function pierBerths(frame, { u, v = 0, craft = 3 }, moor, { first = 9, gap = 14, off = 3.3 } = {}) {
  for (let i = 0; i < craft; i++) {
    const side = i % 2 ? -1 : 1,
      out = first + Math.floor(i / 2) * gap + (i % 2) * gap * 0.5,
      [x, z] = frame.world(u + side * off, v - out);
    moor(x, frame.water, z, frame.yaw);
  }
}
