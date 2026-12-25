/**
 * Where a place written as data stands: at its own spot, or so far from an anchor; and where one who travels there is set down.
 *
 * ```js
 * placeSpot({ off: [4, -10], arrive: [4, 2] }, { x: 100, z: 200 }); // { x: 104, z: 190, ax: 104, az: 202, aup: undefined }
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level place
 * @need where a place of the data stands, and where one arrives at it
 * @module
 */

/**
 * @param {{ xz?: [number, number], off?: [number, number], arrive?: [number, number, number?] }} place `xz`: its own spot. `off` and `arrive`:
 *   metres from the anchor, and how high a flyer comes.
 * @param {{ x: number, z: number } | null} [anchor]
 * @returns {{ x: number, z: number, ax?: number, az?: number, aup?: number } | null} Metres; null without a spot or an anchor.
 */
export function placeSpot({ xz, off: [dx, dz] = [0, 0], arrive }, anchor = null) {
  if (xz) return { x: xz[0], z: xz[1] };
  if (!anchor) return null;
  const at = { x: anchor.x + dx, z: anchor.z + dz };
  return arrive ? { ...at, ax: anchor.x + arrive[0], az: anchor.z + arrive[1], aup: arrive[2] } : at;
}
