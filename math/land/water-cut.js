/**
 * The gullies and spurs that water cuts into a slope: they run straight down it wherever it turns, and join as they go.
 *
 * ```js
 * const height = cutByWater((x, z) => Math.max(0, 80 - Math.hypot(x, z) * 0.4), { apart: 40, seed: 2 });
 * const top = height(60, 10);
 * ```
 *
 * @level matter
 * @need mountains and hills with gullies and spurs, as rain cuts them
 * @module
 */

const AROUND = [-1, 0, 1];

function lot(column, row, salt) {
  const n = Math.sin(column * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * How a slope stands between two gullies: waves whose crests run down the slope. Each patch of the ground has waves of its own,
 * laid by the slope at the place asked for, and they are blended by their phase, so that where neighbours do not meet a spur ends or a
 * gully forks, and the depth of a cut is the same everywhere.
 *
 * @param {number} x - The place, in metres.
 * @param {number} z
 * @param {number[]} down - The way down the slope there, east and south, of any length but nought.
 * @param {object} options
 * @param {number} options.apart - Metres from one gully to the next.
 * @param {number} [options.seed=0]
 * @returns {number} From -1 in the bed of a gully to 1 on the back of a spur.
 */
export function waterCut(x, z, [downX, downZ], { apart, seed = 0 }) {
  const patch = apart * 1.45,
    u = x / patch,
    v = z / patch,
    column = Math.floor(u),
    row = Math.floor(v),
    turn = (2 * Math.PI) / apart / Math.hypot(downX, downZ),
    acrossX = -downZ * turn,
    acrossZ = downX * turn;
  let along = 0,
    beside = 0;
  for (const i of AROUND)
    for (const k of AROUND) {
      const px = column + i + lot(column + i, row + k, seed),
        pz = row + k + lot(column + i, row + k, seed + 1.7),
        off = (u - px) ** 2 + (v - pz) ** 2;
      if (off >= 1) continue; // a patch never reaches past the cells asked for
      const weight = (1 - off) ** 3,
        phase = ((u - px) * acrossX + (v - pz) * acrossZ) * patch;
      along += weight * Math.cos(phase);
      beside += weight * Math.sin(phase);
    }
  const depth = Math.hypot(along, beside);
  return depth > 1e-6 ? along / (depth + 0.04) : 0;
}

const GENTLE = 0.05, // rise for a metre under which water spreads out and cuts nothing
  STEEP = 0.3; // and from which it cuts as deep as it may

/**
 * A ground with its slopes cut by water: great gullies, and smaller ones that run slantwise down into them.
 *
 * @param {(x: number, z: number) => number} heightAt - The ground's height in metres, as it is before.
 * @param {object} options
 * @param {number} options.apart - Metres from one great gully to the next.
 * @param {number} [options.share=0.06] - How far a cut goes up and down from the slope, as a share of `apart`.
 * @param {number} [options.seed=0]
 * @param {(x: number, z: number) => number} [options.keep] - From 0, where the ground stays as it is (a road, a place something
 *   stands), to 1. By default all of it is cut.
 * @returns {(x: number, z: number) => number} The height with the cuts.
 */
export function cutByWater(heightAt, { apart, share = 0.06, seed = 0, keep = () => 1 }) {
  const span = apart * 0.35; // the slope the water sees is the hill's, not that of each hump on it
  return (x, z) => {
    const height = heightAt(x, z),
      open = keep(x, z);
    if (open <= 0) return height;
    const downX = (heightAt(x - span, z) - heightAt(x + span, z)) / (2 * span),
      downZ = (heightAt(x, z - span) - heightAt(x, z + span)) / (2 * span),
      bites = Math.min(1, Math.max(0, (Math.hypot(downX, downZ) - GENTLE) / (STEEP - GENTLE)));
    if (bites <= 0) return height;
    const great = waterCut(x, z, [downX, downZ], { apart, seed }),
      side = great < 0 ? -0.5 : 0.5,
      small = waterCut(x, z, [downX - downZ * side, downZ + downX * side], { apart: apart * 0.4, seed: seed + 3 });
    return height + open * bites * share * apart * (great + 0.22 * small * Math.min(1, 4 * Math.abs(great))); // none where the way of the small ones turns over
  };
}
