/**
 * Where a polished floor mirrors the lamps of its ceiling: for each lamp its place, its size and how high it hangs over which floor, and how smooth that is, as `gleamMaterial`
 * (rendering/premises/gleam-material.js) draws them. Worker-safe.
 *
 * ```js
 * import { floorGleams, sheenOf } from 'roamwright/geometry/premises/floor-gleams.js';
 *
 * const sheen = sheenOf({ surface: 'marble', wear: 0.1 }); // 0.011: how far the light spreads, radians
 * floorGleams([{ x: 2, z: 3, up: 3.2, long: 0.2, wide: 0.2, isRound: true, y: 0, sheen, room: [0, 0, 6, 8] }]);
 * ```
 *
 * @level part
 * @need lamps mirrored in a floor of polished marble or terrazzo
 * @module
 */
const SMOOTH = Object.freeze({ marble: 0.005, terrazzo: 0.012, honedTravertine: 0.07 }), // radians the light spreads by that a new floor of it gives back
  DULLED = 0.06, // more, on a floor worn through its polish
  DULL = 0.3; // from here on nothing of a lamp is made out

/**
 * How far a floor spreads what it mirrors.
 *
 * @param {{ surface?: string, wear?: number, sheen?: number | null }} floor Its own word `sheen`, radians, goes before what its stuff has by itself: waxed vinyl has about 0.2.
 * @returns {number | null} Radians, or null for a dull one.
 */
export function sheenOf({ surface, wear = 0, sheen }) {
  const spread = sheen === undefined ? (SMOOTH[surface] ?? Infinity) + DULLED * wear : sheen;
  return spread !== null && spread < DULL ? spread : null;
}

/**
 * One flat piece for each lamp. Its corners are laid out on the card, where the look meets the floor.
 *
 * @param {{ x: number, y: number, z: number, up: number, long: number, wide: number, isRound: boolean, sheen: number, room: number[] }[]} lamps `y` is the floor's height and `up` how far over it the
 *   lamp's glass is, metres; `long` along x and `wide` along z; `room` is `[x0, z0, x1, z1]`, past which nothing is mirrored.
 * @returns {{ position: Float32Array, lamp: Float32Array, size: Float32Array, room: Float32Array, index: Uint16Array | Uint32Array } | null} `position` has only which corner it is, -1 to 1.
 */
export function floorGleams(lamps) {
  if (!lamps.length) return null;
  const many = lamps.length * 4,
    made = {
      position: new Float32Array(many * 3),
      lamp: new Float32Array(many * 4),
      size: new Float32Array(many * 4),
      room: new Float32Array(many * 4),
    },
    index = new (many > 65535 ? Uint32Array : Uint16Array)(lamps.length * 6);
  lamps.forEach(({ x, y, z, up, long, wide, isRound, sheen, room }, i) => {
    const round = isRound ? 0.886 : 1; // a square as large as the disc
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, w], k) => {
      const at = i * 4 + k;
      made.position.set([u, 0, w], at * 3);
      made.lamp.set([x, y, z, up], at * 4);
      made.size.set([(long / 2) * round, (wide / 2) * round, sheen, 0], at * 4);
      made.room.set(room, at * 4);
    }); // prettier-ignore
    index.set([0, 2, 1, 0, 3, 2].map(k => i * 4 + k), i * 6); // prettier-ignore
  });
  return { ...made, index };
}
