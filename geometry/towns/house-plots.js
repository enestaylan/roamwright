/**
 * The rule by which houses stand along roads that nobody planned: plots on both sides of each road, nearest the middle of the
 * place first, each house with its front to its road, a little out of line with the next, and clear of its neighbours, the
 * roads and the water. Villages are laid by it (`layVillage`), and so are the houses a map leaves out (`fillStreets`).
 * Worker-safe: it needs no Three.js.
 *
 * ```js
 * const houses = [],
 *   road = Array.from({ length: 60 }, (_, i) => [i * 3 - 90, 0]);
 * standHousesAlong({
 *   ...{ centre: { x: 0, z: 0, r: 80, houses: 9 }, roads: [{ fine: road, w: 4 }], random: mulberry32(3) },
 *   ...{ ground: () => 5, waterLevel: 0, roadDistance: (x, z) => Math.abs(z), riverDistance: () => Infinity },
 *   ...{ free: (x, z, r) => houses.every(one => Math.hypot(one.x - x, one.z - z) > one.r + r), build: house => houses.push(house) },
 * });
 * ```
 *
 * @level place
 * @need a village's houses along its roads, each with its front to the road
 * @module
 */

/**
 * A house's place on its plot.
 * @typedef {object} HousePlot
 * @property {number} x - World X of its middle.
 * @property {number} y - The ground's height there.
 * @property {number} z - World Z of its middle.
 * @property {number} w - Metres along its front.
 * @property {number} d - Metres from its front to its back.
 * @property {number} rot - Its turn about Y, radians.
 * @property {number} side - The side of the road it stands on, 1 or -1: its yard lies away from the road.
 * @property {number} off - Metres from the road's middle to its own.
 * @property {number} r - The radius of the circle kept clear round it.
 */

/**
 * Stand houses along roads. Every random draw comes from the stream given, in a fixed order; `build` may draw from it too.
 * @param {object} options
 * @param {{ x: number, z: number, r: number, houses: number }} options.centre - The place's middle, its radius in metres, and how many
 *   houses it has at the most.
 * @param {{ fine: number[][], w: number }[]} options.roads - The roads: each its fine line of `[x, z]` points and its width in metres.
 * @param {() => number} options.random - The stream of plots, sizes and turns.
 * @param {(x: number, z: number) => number} options.ground - The ground's height in metres.
 * @param {(x: number, z: number) => number} options.roadDistance - Metres from the nearest road's middle.
 * @param {(x: number, z: number) => number} options.riverDistance - Metres from the nearest river.
 * @param {(x: number, z: number) => number} [options.clear] - How clear a place is of what houses keep off.
 * @param {number} [options.clearAtLeast=1.08] - The least `clear` a house stands at.
 * @param {number} options.waterLevel - The water's height in metres: houses stand 1.4 m above it.
 * @param {number} [options.scale=1] - The size of the houses: 1 is a cottage of 6 m by 5 m.
 * @param {(x: number, z: number, r: number) => boolean} options.free - Whether nothing else stands within `r` metres of a place; the houses
 *   accepted so far are the caller's to remember.
 * @param {(house: HousePlot, index: number, shape: { height: number, lean: number }) => void} options.build - Given each house as it is accepted,
 *   with a height for its walls in metres and a lean in radians.
 * @returns {number} How many houses were stood.
 */
export function standHousesAlong({
  centre,
  roads,
  random,
  ground,
  roadDistance,
  riverDistance,
  clear = () => Infinity,
  clearAtLeast = 1.08,
  waterLevel,
  scale = 1,
  free,
  build,
}) {
  const plots = [];
  for (const { fine, w: roadWide } of roads)
    for (let i = 2, next = 0, run = 0; i < fine.length - 2; i++) {
      run += Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]);
      if (run < next) continue;
      next = run + 6.5 + random() * 3;
      const [px, pz] = fine[i],
        away = Math.hypot(px - centre.x, pz - centre.z);
      if (away > centre.r + 14) continue;
      const alongX = fine[i + 2][0] - fine[i - 2][0],
        alongZ = fine[i + 2][1] - fine[i - 2][1],
        length = Math.hypot(alongX, alongZ);
      for (const side of [-1, 1])
        plots.push({ px, pz, ux: alongX / length, uz: alongZ / length, side, half: roadWide / 2, order: away + random() * 10 });
    }
  plots.sort((a, b) => a.order - b.order);
  let stood = 0;
  for (const { px, pz, ux, uz, side, half } of plots) {
    if (stood >= centre.houses) break;
    const wide = (4.8 + random() * 2.6) * scale,
      deep = (4.4 + random() * 2) * scale,
      off = half + 2.6 + deep / 2 + random() * 2.5,
      x = px - uz * side * off,
      z = pz + ux * side * off;
    if (
      roadDistance(x, z) < half + deep / 2 + 1.2 ||
      riverDistance(x, z) < 10 ||
      clear(x, z) < clearAtLeast ||
      ground(x, z) < waterLevel + 1.4 ||
      !free(x, z, Math.hypot(wide, deep) / 2 + 0.8)
    )
      continue;
    const y = ground(x, z),
      height = 2.8 + random() * 1.8,
      rot = Math.atan2(-uz, ux) + (random() - 0.5) * 0.24,
      lean = (random() - 0.5) * 0.14;
    build({ x, y, z, w: wide, d: deep, rot, side, off, r: Math.hypot(wide, deep) / 2 + 3 }, stood++, { height, lean });
  }
  return stood;
}
