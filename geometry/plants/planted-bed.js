/**
 * What grows in a planted bed of any outline: which plant stands where, in as many layers as its gardener set. A layer fills the bed or a belt of it by its distance from the
 * edge, closed or in clumps, or follows the edge as a row; nothing is planted where something stands. It says only what stands where, as `createPlantBeds` takes it
 * (its `standRows`, `rendering/plants/plant-beds.js`). Worker-safe.
 *
 * ```js
 * const outline = [[0, 0], [8, 0], [8, 5], [0, 5]],
 *   beds = plantBed(outline, { layers: PLANTINGS.garden, heightAt: () => 0, keepOff: [{ x: 4, z: 2, radius: 0.6 }] });
 * plantBeds([{ points: outline, layers: PLANTINGS.garden }], { seed: 5 }); // batch all layers with the same plants
 * climbingRows([[2, 5, 3]], { yaw: 0 }); // ivy three metres up the wall
 * plantBed(outline, { layers: PLANTINGS.border }); // flowers behind a clipped edge
 * plantBed(outline, { layers: [{ names: ['reed', 'rush'], every: 0.4, to: 1.2 }] }); // reeds round a pond's rim
 * ```
 *
 * @level place
 * @need a planted bed: a garden's shrubs and flowers, a border behind a hedge, growth round the rim of anything
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { segmentDistance } from '../ground/path-field.js';

/**
 * @typedef {object} PlantLayer
 * @property {readonly string[]} names The kinds that grow mixed (`PLANT_NAMES`), the commonest named more than once.
 * @property {number} every Metres from one to the next, about.
 * @property {[number, number]} [size=[0.8, 1.2]] The least and the most of its plants, 1 as grown.
 * @property {number} [from=0.15] Metres from the edge where it begins, and `to` where it ends; everywhere if not given. @property {number} [to]
 * @property {number} [share=1] How much of its ground it covers, in clumps; 1 for all of it. @property {number} [clump=1.6] Metres across a clump.
 * @property {readonly number[]} [leaf] The sRGB colours of its leaves or flowers, for kinds whose place gives them theirs (`bush`, `clipped`, `blossom`).
 * @property {boolean} [row=false] Whether it is a row along the edge, `from` metres within it.
 */

const BOX = [0x44602f, 0x4d6a33, 0x3d582c], // sRGB
  LAUREL = [0x3a5a2c, 0x4a6a34, 0x5d7440, 0x35502e];

/** Three plantings to begin from: a town garden under trees, a border of flowers, a rough corner nobody weeds. @type {Readonly<Record<string, readonly PlantLayer[]>>} */
export const PLANTINGS = Object.freeze({
  garden: [
    { names: ['clipped'], every: 0.85, size: [0.5, 0.62], from: 0.55, row: true, leaf: BOX },
    { names: ['bush'], every: 1.5, size: [0.6, 1.25], from: 1.3, share: 0.35, clump: 3.2, leaf: LAUREL },
    { names: ['shieldFern', 'shieldFern', 'foxglove'], every: 0.6, size: [0.7, 1.1], from: 1.1, share: 0.3, clump: 2.1 },
    { names: ['clover', 'clover', 'daisy', 'dandelion', 'plantain', 'buttercup'], every: 0.34, from: 0.2, share: 0.65, clump: 1.2 },
  ],
  border: [
    { names: ['clipped'], every: 0.7, size: [0.32, 0.4], from: 0.35, row: true, leaf: BOX },
    { names: ['daisy', 'poppy', 'cornflower', 'yarrow', 'harebell'], every: 0.26, from: 0.6 },
    { names: ['foxglove', 'willowherb'], every: 0.7, from: 1.4, share: 0.5 },
  ],
  rough: [
    { names: ['bramble', 'thicket'], every: 1.7, size: [0.5, 1], share: 0.3, clump: 4 },
    { names: ['nettle', 'thistle', 'cowParsley'], every: 0.5, share: 0.5, clump: 2.4 },
    { names: ['bunchGrass', 'bunchGrass', 'plantain', 'dandelion'], every: 0.4, share: 0.8 },
  ],
});

/**
 * Plants it.
 *
 * @param {readonly number[][]} outline The bed, `[x, z]`, of any shape.
 * @param {object} o
 * @param {readonly PlantLayer[]} o.layers What grows in it.
 * @param {(x: number, z: number) => number} [o.heightAt] The ground's height; 0 if not given.
 * @param {readonly { x: number, z: number, radius: number }[]} [o.keepOff=[]] Where something else stands.
 * @param {number} [o.seed=0]
 * @returns {{ names: readonly string[], rows: number[][] }[]} One for each layer: its plants, `[x, y, z, size, turn, shade]`, `shade` a linear colour where the layer has a `leaf`.
 */
export function plantBed(outline, { layers, heightAt = () => 0, keepOff = [], seed = 0 }) {
  const sides = outline
      .map((point, i) => [point, outline[(i + 1) % outline.length]])
      .filter(([[ax, az], [bx, bz]]) => ax !== bx || az !== bz),
    edgeAt = (x, z) => Math.min(...sides.map(([a, b]) => segmentDistance(x, z, a, b))),
    isFree = (x, z) => insidePolygon(outline, x, z) && !keepOff.some(taken => Math.hypot(x - taken.x, z - taken.z) < taken.radius);
  return layers.map(
    ({ names, every, size = [0.8, 1.2], from = 0.15, to = Infinity, share = 1, clump = 1.6, row = false, leaf = null }, layer) => {
      const chance = createHash(seed + layer * 97),
        { vnoise } = createNoise(seed + layer * 31 + 7),
        leaves = leaf?.map(colour => C(colour)),
        rows = [],
        put = (x, z, i, j) => {
          const pick = n => chance(i, j, n);
          rows.push([
            x,
            heightAt(x, z),
            z,
            lerp(...size, pick(3)),
            pick(4) * TAU,
            leaf ? dim(leaves[Math.floor(pick(6) * leaves.length)], 0.8 + 0.4 * pick(5)) : 0.82 + 0.3 * pick(5),
          ]);
        };
      if (row) {
        sides.forEach(([[ax, az], [bx, bz]], i) => {
          const long = Math.hypot(bx - ax, bz - az),
            count = Math.round(long / every),
            [nx, nz] = [-(bz - az) / long, (bx - ax) / long],
            way = insidePolygon(outline, (ax + bx) / 2 + nx * 0.01, (az + bz) / 2 + nz * 0.01) ? from : -from;
          for (let j = 0; j < count; j++) {
            const t = (j + 0.5) / count,
              [x, z] = [ax + (bx - ax) * t + nx * way, az + (bz - az) * t + nz * way];
            if (edgeAt(x, z) > from * 0.85 && isFree(x, z)) put(x, z, i, j);
          }
        });
        return { names, rows };
      }
      const [xs, zs] = [0, 1].map(k => outline.map(point => point[k])),
        [x0, z0] = [Math.min(...xs), Math.min(...zs)],
        [columns, lines] = [Math.max(...xs) - x0, Math.max(...zs) - z0].map(metres => Math.ceil(metres / every));
      const spots = [];
      for (let i = 0; i < columns; i++)
        for (let j = 0; j < lines; j++) {
          const x = x0 + (i + 0.5 + (chance(i, j, 1) - 0.5) * 0.85) * every,
            z = z0 + (j + 0.5 + (chance(i, j, 2) - 0.5) * 0.85) * every,
            away = edgeAt(x, z);
          if (away >= from && away <= to && isFree(x, z)) spots.push([vnoise(x / clump, z / clump), x, z, i, j]);
        }
      // smooth noise makes the clumps: its lowest places, as many as the share asks
      if (share < 1) spots.sort(([a], [b]) => a - b).length = Math.round(spots.length * share);
      for (const [, ...spot] of spots) put(...spot);
      return { names, rows };
    },
  );
}

/**
 * Plant several beds together, keeping one list of positions for each mixture of plants.
 * @param {{points:number[][],layers:readonly PlantLayer[]}[]} beds The outlines and the layers planted in each.
 * @param {object} [o]
 * @param {(x:number,z:number)=>number} [o.heightAt] The ground's height.
 * @param {{x:number,z:number,radius:number}[]} [o.keepOff] Places to leave clear.
 * @param {number} [o.seed=0] First bed's seed. @param {number} [o.step=13] How far apart the seeds lie.
 * @returns {{ names: readonly string[], rows: number[][] }[]} As `plantBed` gives them, grouped for `standRows`.
 */
export function plantBeds(beds, { heightAt, keepOff, seed = 0, step = 13 } = {}) {
  const groups = new Map();
  beds.forEach(({ points, layers }, i) => {
    for (const bed of plantBed(points, { layers, heightAt, keepOff, seed: seed + i * step })) {
      const key = bed.names.join();
      if (!groups.has(key)) groups.set(key, bed);
      else {
        const rows = groups.get(key).rows;
        for (const row of bed.rows) rows.push(row);
      }
    }
  });
  return [...groups.values()];
}

/**
 * Climbers spread sideways along the wall, thinning towards the tips.
 * @param {number[][]} roots Each plant's [x, z, height], metres.
 * @param {object} [o]
 * @param {(x:number,z:number)=>number} [o.heightAt] The ground's height.
 * @param {number[]} [o.sample] Offset [x, z] in metres to read the ground outside a wall.
 * @param {number} [o.yaw=0] Wall normal in radians from +z.
 * @param {number} [o.every=0.95] Metres between shoots.
 * @param {number} [o.spread=0.34] Metres to either side.
 * @param {number} [o.size=1.15] Size at the foot. @param {number} [o.taper=0.08] How much each shoot loses in size.
 * @returns {number[][]} Positions for a climbing plant in `standRows`.
 */
export function climbingRows(
  roots,
  { heightAt = () => 0, sample = [0, 0], yaw = 0, every = 0.95, spread = 0.34, size = 1.15, taper = 0.08 } = {},
) {
  if (!(every > 0)) throw new RangeError('The distance between shoots must be positive');
  return roots.flatMap(([x, z, high], k) => {
    const base = heightAt(x + sample[0], z + sample[1]);
    return Array.from({ length: Math.ceil(high / every) }, (_, i) => {
      const aside = i ? spread * Math.sin(k * 7 + i * 2.4) : 0;
      return [x + Math.cos(yaw) * aside, base + i * every, z - Math.sin(yaw) * aside, Math.max(0.1, size - taper * i), yaw];
    });
  });
}

/**
 * What hangs over the top of a wall, side by side along its edge, now long, now short, with gaps where none has come over.
 * @param {number[][]} edge The wall's top edge, `[x, y, z]` from point to point: what hangs falls on the right of whoever walks along it.
 * @param {object} [o]
 * @param {number} [o.every=0.9] Metres between two plants. @param {number} [o.share=0.75] How many of these places are taken, 0 to 1.
 * @param {[number, number]} [o.size=[0.45, 1.1]] The least and the most of them, 1 as grown. @param {number} [o.seed=0]
 * @returns {number[][]} Positions for a hanging plant (`hangingIvy`, `trailer`) in `standRows`.
 *
 * @example
 * import { hangingRows } from 'roamwright/geometry/plants/planted-bed.js';
 *
 * hangingRows([[0, 2.4, 0], [6, 2.4, 0]], { every: 0.8 }); // down the southern face of a wall 2.4 m high
 */
export function hangingRows(edge, { every = 0.9, share = 0.75, size: [least, most] = [0.45, 1.1], seed = 0 } = {}) {
  if (!(every > 0)) throw new RangeError('The distance between two plants must be positive');
  const chance = createHash(seed),
    rows = [];
  let left = every / 2,
    place = 0;
  for (let i = 0; i + 1 < edge.length; i++) {
    const [[ax, ay, az], [bx, by, bz]] = [edge[i], edge[i + 1]],
      long = Math.hypot(bx - ax, bz - az);
    for (; left < long; left += every) {
      const t = left / long;
      if (chance(++place, 0, 17) < share)
        rows.push([
          lerp(ax, bx, t),
          lerp(ay, by, t),
          lerp(az, bz, t),
          lerp(least, most, chance(place, 1, 17)),
          Math.atan2(az - bz, bx - ax),
        ]);
    }
    left -= long;
  }
  return rows;
}
