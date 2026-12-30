/**
 * Beds of reeds in shallow, still water.
 *
 * ```js
 * const rows = bankReeds({ box: [-40, 40, 10, 24], ground: heightAt, wet: (x, z, y) => (y < 1.2 ? 0.8 : 0), random: mulberry32(4) });
 * ```
 *
 * @level place
 * @need a bed of reeds along a pond, a river or a quiet shore
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';

/**
 * Reed beds along a shore, in metres: where the ground may lie for reeds round the water's level, the steepest slope they
 * stand on, how sheltered and shallow the shore must be, the clumps' sizes and shades, and the like along a slow reach's line.
 */
export const SHORE_REEDS = Object.freeze({
  /** How far under and over the water's level the ground may lie for reeds. */
  depth: [-0.82, 0.94],
  /** The steepest slope (rise over run) reeds stand on. */
  slope: 0.62,
  /** Metres from a road within which no reeds stand. */
  road: 6,
  /** How sheltered and shallow (0..1) a shore must be before reeds take it. */
  shallow: [0.15, 0.78],
  /** How far under the water's level the ground must lie for them. */
  low: [-0.82, -0.31],
  /** A clump's size as a share of its model, the least and the most. */
  size: [0.7, 1.48],
  /** A clump's shade, and how much it may gain. */
  shade: [0.77, 0.35],
  /** Beds are gathered into cells of 2^`cellShift` lattice points to a side (16 by default). */
  cellShift: 4,
  /** Along a slow reach's line: metres either side of it searched for reed ground, the spacing across it, the share planted in a
   *  bed, how far under and over the water's level the ground may lie, the steepest slope, how far a noise reading makes a bed,
   *  and that noise's span in metres and its seed. */
  reach: { metres: 40, step: 1.1, dense: 0.95, depth: [-0.7, 0.45], slope: 0.45, beds: [0.28, 0.48], noise: { span: [17, 15], seed: 377 } },
});

/**
 * Plan reed beds wherever a shore is shallow and gentle: a lattice of candidate places over the shore, and along a slow reach's
 * line, on the shelves at its edge and wherever its bank meets the water gently, in beds with open water between. Pure
 * arithmetic, for the page or a worker; the beds are left for a reed kit to mesh.
 *
 * @param {object} options
 * @param {{ from: [number, number], to: [number, number], step: number }} options.lattice - The candidate places over the shore:
 *   lattice points `i` and `j` from `from` to `to` (both inclusive) at `step` metres, a place at `(i, j) * step`.
 * @param {number} options.waterLevel - The water's level in metres.
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, in metres.
 * @param {(x: number, z: number) => number} options.slope - The ground's slope at a place (rise over run).
 * @param {(x: number, z: number) => number} options.road - Metres from a place to the nearest road.
 * @param {(x: number, z: number) => boolean} options.clear - Whether reeds may stand at a place at all: the caller keeps them out
 *   of its towns and off the far side of its waters.
 * @param {(x: number, z: number, slope: number, out: number[]) => number[]} options.shore - Writes a place's shore profile into
 *   `out`; its second value is how sheltered and shallow the shore is there (0..1).
 * @param {{ line: number[][] }} options.reach - The slow reach's line as `[x, z]` points in metres, searched either side.
 * @param {(x: number, z: number, seed: number) => number} options.noise - Seeded value noise, which breaks the reach's reeds into beds.
 * @param {Function} [options.random=Math.random] - A repeatable stream.
 * @param {Partial<typeof SHORE_REEDS>} [options.shape] - Changes to {@link SHORE_REEDS}.
 * @returns {Map<string, number[]>} By cell (`'i:j'`, its place in cells of the lattice), each a list of clumps
 *   `[x, y, z, size, turn, shade]`: where a clump stands in metres, its size as a share of its model, its turn in radians and its shade.
 */
export function planShoreReeds({ lattice, waterLevel, ground, slope, road, clear, shore, reach, noise, random = Math.random, shape = {} }) {
  const {
    depth,
    slope: steepest,
    road: roadClear,
    shallow,
    low,
    size,
    shade,
    cellShift,
    reach: { metres, step, dense, depth: reachDepth, slope: reachSlope, beds, noise: bedNoise },
  } = { ...SHORE_REEDS, ...shape, reach: { ...SHORE_REEDS.reach, ...shape.reach } };
  const rng = random,
    bedsOut = new Map();
  const [fromColumn, fromRow] = lattice.from,
    [toColumn, toRow] = lattice.to,
    step0 = lattice.step;
  // A clump at (x, h, z) into its cell's bed.
  const clump = (x, h, z, key) => {
    let bed = bedsOut.get(key);
    if (!bed) bedsOut.set(key, (bed = []));
    bed.push([x, h - 0.05, z, lerp(size[0], size[1], rng()), rng() * TAU, shade[0] + rng() * shade[1]]);
  };
  const profile = [0, 0, 0];
  for (let j = fromRow; j <= toRow; j++)
    for (let i = fromColumn; i <= toColumn; i++) {
      const x = (i + rng()) * step0,
        z = (j + rng()) * step0,
        h = ground(x, z),
        steep = slope(x, z);
      if (h < waterLevel + depth[0] || h > waterLevel + depth[1] || steep > steepest || road(x, z) < roadClear || !clear(x, z)) continue;
      shore(x, z, steep, profile);
      if (rng() > sstep(shallow[0], shallow[1], profile[1]) * sstep(low[0], low[1], h - waterLevel)) continue;
      clump(x, h, z, (i >> cellShift) + ':' + (j >> cellShift));
    }
  // and along the slow reach, on the shelves at its edge and wherever its bank meets the water gently
  const line = reach.line;
  for (let p = 2; p < line.length - 2; p += 2) {
    const [px, pz] = line[p],
      dx = line[p + 1][0] - line[p - 1][0],
      dz = line[p + 1][1] - line[p - 1][1],
      len = Math.hypot(dx, dz) || 1;
    for (let across = -metres; across <= metres; across += step) {
      const x = px - (dz / len) * across + (rng() - 0.5) * step0,
        z = pz + (dx / len) * across + (rng() - 0.5) * step0,
        h = ground(x, z);
      if (h < waterLevel + reachDepth[0] || h > waterLevel + reachDepth[1] || slope(x, z) > reachSlope || road(x, z) < roadClear) continue;
      if (rng() > sstep(beds[0], beds[1], noise(x / bedNoise.span[0], z / bedNoise.span[1], bedNoise.seed)) * dense) continue;
      clump(x, h, z, (Math.floor(x / step0) >> cellShift) + ':' + (Math.floor(z / step0) >> cellShift));
    }
  }
  return bedsOut;
}

/**
 * Clumps rooted in the wet earth of a bank, each at its own place in a cell of a grid, as many as the ground is wet: with openings where it dries out.
 *
 * ```js
 * const rows = bankReeds({ box: [-40, 40, 10, 24], ground: heightAt, wet: (x, z, y) => (y < 1.2 ? 0.8 : 0), random: mulberry32(4) });
 * ```
 *
 * @param {object} options
 * @param {[number, number, number, number]} options.box - Where they are looked for: from x to x and from z to z, metres.
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, in metres.
 * @param {(x: number, z: number, y: number) => number} options.wet - The chance, 0 to 1, that a clump stands at a place `y` metres high.
 * @param {() => number} options.random - A repeatable stream.
 * @param {number} [options.step=1.8] - Metres from one cell of the grid to the next.
 * @param {number} [options.sunk=0.06] - How far a clump is rooted under the ground, metres.
 * @param {[number, number]} [options.size=[0.78, 1.31]] - The smallest and the largest, as shares of its model.
 * @param {[number, number]} [options.shade=[0.8, 1.06]] - And the darkest and the palest.
 * @returns {number[][]} Clumps `[x, y, z, size, turn, shade]`, as {@link marshBeds} takes them.
 */
export function bankReeds({ box, ground, wet, random, step = 1.8, sunk = 0.06, size = [0.78, 1.31], shade = [0.8, 1.06] }) {
  const [fromX, toX, fromZ, toZ] = box,
    rows = [];
  for (let z = fromZ; z < toZ; z += step)
    for (let x = fromX; x < toX; x += step) {
      const atX = x + random() * step,
        atZ = z + random() * step,
        y = ground(atX, atZ);
      if (random() >= wet(atX, atZ, y)) continue;
      rows.push([atX, y - sunk, atZ, lerp(size[0], size[1], random()), random() * TAU, lerp(shade[0], shade[1], random())]);
    }
  return rows;
}

/** The beds of reeds either side of a quay, for {@link quayReeds}: metres, unless told otherwise. */
export const QUAY_REEDS = Object.freeze({
  /** From one place to the next, and how far a clump stands off its own. */
  step: 2,
  shake: 1.6,
  /** The side of a cell of the shore, which has reeds or not; the share of the cells that have them; and the seed they are told by. */
  bed: 12,
  share: 0.7,
  seed: 613,
  /** How far inland of the quay's line they are looked for. */
  inland: 6,
  /** How far under the water a clump still stands, and how far over it on the wet shore. */
  deep: 2.4,
  dry: 0.3,
  /** Stems to a place, and how far from its middle they stand. */
  stems: 3,
  spread: 0.7,
  /** The kinds, one of them to a place, drawn evenly. */
  kinds: Object.freeze(['reed', 'reed', 'reed', 'reedmace']),
  /** How far a stem reaches over the water: the least, and how much more; and how tall its model stands (`marsh-kinds.js`). */
  over: Object.freeze([2, 1.2]),
  tall: 2.05,
  /** How far it is rooted under the ground. */
  sunk: 0.1,
  /** Its shade: the darkest, and how much paler it may be. */
  shade: Object.freeze([0.8, 0.3]),
});

// The stems of one place of a quay's beds, about (x, y, z).
function quayClump(plant, random, { stems, spread, sunk }, { kind, shade, tall, x, y, z }) {
  for (let i = 0; i < stems; i++) {
    const a = random() * 6.28,
      r = random() * spread;
    plant(kind, [shade, shade, shade], TRS(x + Math.cos(a) * r, y - sunk, z + Math.sin(a) * r, 1, tall, 1, random() * 6.28));
  }
}

/**
 * Reeds in the shallows either side of a quay, in beds with open water between, each stem as tall as the water over its root asks.
 *
 * ```js
 * const plant = createPlantList({ hash });
 * quayReeds({ f: { water: 0, world: (u, v) => [u, -v] }, Y: (u, v) => v * 0.1 }, { from: 40, reach: 80, out: 16 }, { plant, hash, random });
 * const orders = plant.orders();
 * ```
 *
 * @need reeds standing in the shallows beside a town's quay
 * @param {object} kit - The town's: `f`, its frame (`world(u, v)` gives a place's x and z, `water` is its water's level), and `Y(u, v)`,
 *   the ground's height; u runs along the quay from its middle and v inland from its edge, metres.
 * @param {{ from: number, reach: number, out: number, share?: number }} beds - From how far along the shore, for how far, and how far out
 *   from the quay's line, metres; and the share of the shore's cells that have reeds ({@link QUAY_REEDS}`.share`).
 * @param {object} by
 * @param {(kind: string, colour: number[], matrix: object) => void} by.plant - Stands a plant (`createPlantList`).
 * @param {(i: number, j: number, seed: number) => number} by.hash - A cell's own number, 0 to 1.
 * @param {() => number} by.random - A repeatable stream.
 * @param {Partial<typeof QUAY_REEDS>} [by.shape] - Changes to {@link QUAY_REEDS}.
 * @returns {void}
 */
export function quayReeds(kit, { from, reach, out, share }, { plant, hash, random, shape = {} }) {
  const own = { ...QUAY_REEDS, ...shape },
    { step, shake, bed, seed, inland, deep, dry, kinds, over, tall } = own,
    { water } = kit.f,
    most = share ?? own.share;
  for (const side of [-1, 1])
    for (let a = from; a < from + reach; a += step)
      for (let v = -out; v < inland; v += step) {
        const u = side * a + (random() - 0.5) * shake,
          w = v + (random() - 0.5) * shake,
          y = kit.Y(u, w),
          k = random();
        if (hash(Math.floor(u / bed), Math.floor(w / bed), seed) > most) continue;
        if (y < water - deep || y > water + dry) continue;
        const [x, z] = kit.f.world(u, w);
        quayClump(plant, random, own, {
          kind: kinds[Math.floor(random() * kinds.length)],
          shade: own.shade[0] + random() * own.shade[1],
          tall: (over[0] + k * over[1] + (water - y)) / tall, // what stands over the water, on what stands in it
          x,
          y,
          z,
        });
      }
}

/** Which marsh plant grows how deep, metres of water over its root (below zero: of wet ground over the water), for {@link marshBeds}. */
export const MARSH_DEPTHS = Object.freeze({
  /** On ground drier than this stand rushes and sedge, by patches; from here to `reeds`, sedge and reedmace; deeper, reed. */
  wet: -0.04,
  reeds: 0.3,
  /** The least depth and the most of a lily, and the share of the places between them it takes. */
  lily: Object.freeze([0.35, 1.6]),
  lilies: 0.13,
  /** The span of the noise that parts the patches, metres, and its seed. */
  patch: Object.freeze([11, 541]),
});

/**
 * Tells the plants of a marsh apart by the depth they stand in and the patch they grow in: a place keeps where it is, its size and
 * its turn, and a lily's is lifted onto the water.
 * @param {number[][]} rows - The places, `[x, y, z, size, turn, shade]`, `y` the ground's.
 * @param {object} options
 * @param {number} options.waterLevel - The water's level in metres.
 * @param {(x: number, z: number, seed: number) => number} options.noise - Seeded value noise.
 * @param {Partial<typeof MARSH_DEPTHS>} [options.shape]
 * @returns {{ names: string[], rows: number[][] }[]} Beds of `MARSH_PLANTS`' kinds, as `createPlantBeds` stands them.
 */
export function marshBeds(rows, { waterLevel, noise, shape = {} }) {
  const { wet, reeds, lily, lilies, patch } = { ...MARSH_DEPTHS, ...shape },
    beds = {
      reed: { names: ['reed', 'reed', 'reed'], rows: [] },
      reedmace: { names: ['reedmace', 'reedmace'], rows: [] },
      rush: { names: ['rush', 'rush'], rows: [] },
      sedge: { names: ['sedge', 'sedge'], rows: [] },
      lily: { names: ['lily', 'lily'], rows: [] },
    };
  for (const row of rows) {
    const [x, y, z, size, turn, shade] = row,
      depth = waterLevel - y,
      among = noise(x / patch[0], z / patch[0], patch[1]),
      own = (turn * 7.31) % 1; // its turn is as good as a number of its own
    if (depth > lily[0] && depth < lily[1] && own < lilies) beds.lily.rows.push([x, waterLevel, z, Math.min(1, size), turn, shade]);
    else if (depth > reeds) beds[among > 0.66 ? 'reedmace' : 'reed'].rows.push(row);
    else if (depth > wet) beds[among > 0.58 ? 'reedmace' : among > 0.36 ? 'reed' : 'sedge'].rows.push(row);
    else beds[among > 0.5 ? 'rush' : 'sedge'].rows.push(row);
  }
  return Object.values(beds).filter(bed => bed.rows.length);
}

/**
 * Patchy beds following a mapped waterline, thinning towards both ends.
 * @example
 * ```js
 * import { mappedReeds } from 'roamwright/geometry/plants/shore-reeds.js';
 * const reeds = mappedReeds([[0, 0], [40, 0], [40, 20], [0, 20]], [{ x: 10, z: 0, radius: 8 }]);
 * ```
 * @param {number[][]} shore Water polygon, in metres.
 * @param {{x:number,z:number,radius:number,every?:number}[]} beds Each bed's centre, radius and spacing along the shore.
 * @param {object} [options]
 * @param {number} [options.seed=0] Seed for jitter, size and shade.
 * @param {number} [options.wet=-0.3] Root height in the water.
 * @param {Function} [options.heightAt] Bank height on dry ground.
 * @param {number} [options.rows=5] Rows across the shore.
 * @param {number} [options.spacing=0.9] Metres between rows.
 * @returns {number[][]} Clumps as [x,y,z,size,turn,shade].
 */
export function mappedReeds(shore, beds, { seed = 0, wet = -0.3, heightAt = () => 0, rows = 5, spacing = 0.9 } = {}) {
  const chance = createHash(seed),
    clumps = [];
  for (const { x: cx, z: cz, radius, every = 1.5 } of beds) {
    if (!(every > 0 && radius > 0)) throw new RangeError('A reed bed needs positive spacing and radius');
    for (let i = 0; i < shore.length; i++) {
      const [ax, az] = shore[i],
        [bx, bz] = shore[(i + 1) % shore.length],
        long = Math.hypot(bx - ax, bz - az);
      if (!long) continue;
      const [nx, nz] = [-(bz - az) / long, (bx - ax) / long];
      for (let along = 0; along < long; along += every)
        for (let row = 0; row < rows; row++) {
          const n = i * 97 + along,
            t = (along + chance(n, row, 1) * every) / long,
            out = (row - (rows - 2) / 2) * spacing + chance(n, row, 2) * 0.8,
            [x, z] = [ax + (bx - ax) * t + nx * out, az + (bz - az) * t + nz * out],
            away = Math.hypot(x - cx, z - cz) / radius;
          if (away > 0.55 + 0.45 * chance(n, row, 3)) continue;
          const y = insidePolygon(shore, x, z) ? wet : heightAt(x, z) - 0.05;
          clumps.push([x, y, z, 1 + 0.5 * chance(n, row, 4), chance(n, row, 5) * 6.28, 0.8 + 0.25 * chance(n, row, 6)]);
        }
    }
  }
  return clumps;
}
