/**
 * A creeper that has grown over a fence: a green curtain from the ground to over the top rail on either side of it, thick here and thin there, following the land. It says where each patch
 * hangs, as `createPlantBeds` takes it; the fence itself is whatever stands on the line (`buildMeshFence`, `buildIronFence`). Worker-safe.
 *
 * ```js
 * import { coverFence } from 'roamwright/geometry/plants/covered-fence.js';
 *
 * const line = [[0, 0], [9, 0], [9, 4]],
 *   beds = coverFence({ line, high: 1.2, heightAt: () => 0 });
 * createPlantBeds({ material: createSmallPlants().shrubBatchMaterial }).standRows(scene, beds);
 * coverFence({ line, high: 1.8, heightAt: () => 0, plant: 'ivy', full: 0.5, sides: [1, 0] }); // half of it, on the left hand of the line only
 * ```
 *
 * @level part
 * @need a fence or a low railing grown over by ivy or Virginia creeper
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';

const STEP = [0.62, 0.5], // metres from one patch to the next, along the fence and up it
  FOOT = 0.32, // metres over the land of the middle of the lowest
  SIZE = [0.62, 0.86], // of a patch 1.6 m broad
  THIN = 0.62, // from how much of it on a patch is thick
  CREST = 0.62; // the size of those along the top, which hang over it to both sides

/**
 * @param {object} o
 * @param {number[][]} o.line The fence's line, `[x, z]` metres. @param {number} [o.high=1.2] Its height over the land, metres; the leaves stand a little over it.
 * @param {(x: number, z: number) => number} o.heightAt The height of the land, metres.
 * @param {'ivy' | 'creeper'} [o.plant='creeper'] Dark and evergreen, or light. @param {number} [o.full=1] How much of the fence it covers, 0 to 1.
 * @param {[number, number]} [o.sides=[1, 1]] How much of that on the left and on the right hand of who walks along the line: 0 where a side is kept bare.
 * @param {number} [o.off=0.05] Metres from the line to the leaves' stems, half as thick as the fence is.
 * @param {number[]} [o.colour=[1, 1, 1]] What its greens are multiplied by, linear. @param {number} [o.seed=1]
 * @returns {{ names: string[], rows: number[][] }[]} Beds for `createPlantBeds`, patches of `WALL_COVERS` by kind: each row `[x, y, z, size, turn, red, green, blue]`.
 */
export function coverFence(o) {
  const { line, high = 1.2, heightAt, plant = 'creeper', full = 1, sides = [1, 1], off = 0.05, colour = [1, 1, 1], seed = 1 } = o,
    chance = createHash(seed + 211),
    { vnoise } = createNoise(seed + 17),
    beds = { Thick: [], Thin: [] };
  let passed = 0; // metres along the whole line, so that it runs on round a corner
  line.slice(1).forEach((to, leg) => {
    const from = line[leg],
      long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (long < 1e-6) return;
    const [ax, az] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long],
      columns = Math.max(1, Math.round(long / STEP[0])),
      rows = Math.max(1, Math.round((high - FOOT) / STEP[1]) + 1);
    for (let i = 0; i < columns; i++)
      for (const [k, share] of sides.entries())
        for (let j = 0; j <= rows; j++) {
          const own = n => chance(leg * 4096 + i, j * 2 + k, n),
            isCrest = j === rows,
            along = ((i + 0.5 + (own(1) - 0.5) * 0.5 + (j % 2 ? 0.25 : -0.25)) * long) / columns,
            at = Math.min(long, Math.max(0, along)),
            grown = vnoise((passed + at) / 1.7, j * 0.6 + k * 9),
            thick = full * share + (grown - 0.5) * 0.7;
          if (grown < 1 - full * share) continue; // it grows in patches, and they run together as there is more of it
          const side = k ? 1 : -1, // left of the way is towards [az, -ax]
            [nx, nz] = [-az * side, ax * side],
            [x, z] = [from[0] + ax * at, from[1] + az * at],
            up = isCrest ? high - 0.12 + own(2) * 0.14 : FOOT + (j * (high - FOOT)) / rows + (own(2) - 0.5) * 0.14,
            out = isCrest ? -0.06 : off,
            shade = lerp(0.84, 1.12, own(3)) * (isCrest ? 1.08 : 1);
          beds[thick > THIN ? 'Thick' : 'Thin'].push([
            ...[x + nx * out, heightAt(x, z) + up, z + nz * out],
            isCrest ? CREST * lerp(0.85, 1.15, own(4)) : lerp(...SIZE, own(4)),
            Math.atan2(nx, nz) + (own(5) - 0.5) * 0.3,
            ...colour.map(v => v * shade),
          ]);
        }
    passed += long;
  });
  return Object.entries(beds)
    .filter(([, rows]) => rows.length)
    .map(([kind, rows]) => ({ names: [`${plant}${kind}`, `${plant}${kind}`], rows }));
}
