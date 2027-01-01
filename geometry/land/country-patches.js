/**
 * What an open country is to the eye round a place that stands in it: ground in patches of a few kinds, long the way they are ploughed, young wood planted on some, trees along the
 * roads and here and there one alone. The patches are areas for `layGround` or for `round` of `createLaidLand`; or, where one ground passes softly into the next, rows of `areas` for
 * `createNaturalCover`, each with its `soft`.
 *
 * Each planting, the roadside rows and the lone trees have independent random streams. Reserve lone trees with the same seed, reach and count. Omit plots and set `lined: Infinity` to keep the road clearances without planting rows.
 *
 * ```js
 * const inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 400,
 *   grounds = [{ surface: 'grass', colour: 0xa3966a }, { surface: 'soil', colour: 0x8f7859 }, { surface: 'grass', colour: 0x5f6a42 }],
 *   patches = countryPatches({ seed: 61, count: 40, near: 460, far: 1400, grounds });
 * const margin = countryBelt({ x0: -400, x1: 400, z0: -400, z1: 400 }, 60, { sides: [2, 1, 1, 1] });
 * const planted = patches.filter((_, i) => i % 3 === 2).map(({ points }) => ({ points, apart: 8, gaps: 40 }));
 * countryTrees({ seed: 17, reach: 1600, inside, planted, heightAt: (x, z) => 0.12 * x + 0.07 * z }); // [{ x, z, isPlanted, size }, ...]
 * ```
 *
 * @level part
 * @need fields, plots of young wood and lone trees in open country round a place
 * @module
 */
import { onWays, PointBuckets } from '../ground/point-buckets.js';
import { outlineDistance, outlineEdges } from '../ground/shore-grid.js';
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';

const CORNERS = 22, // points of a patch's edge
  ROW = 15, // metres from tree to tree in a planted plot,
  STRAY = 0.2, // the share of that by which one stands off its row,
  KEPT = 0.8, // the share of them that came up,
  FAILED = 0.44, // and in a plot with gaps, how much of it lies in them
  YOUNG = [0.4, 0.8], // how tall they are, least and most, as shares of a grown one
  AGE_SPAN = 110, // metres across a planting whose trees came up in the same years
  CLUMPS = 0.5, // how much those that came up keep together, 0 to 1
  EDGE = 2, // times `apart`: how far in from its outline a plot is thinner
  { fbm, vnoise } = createNoise(0),
  RAGGED = 0.7, // how far a margin's tongues and bays reach, as a share of its width
  TONGUE = 220, // metres along its edge from one tongue to the next
  AVENUE = 17, // and along a road
  CLEAR = 2, // metres kept free beside a road
  VERGE = 4; // metres from a road's edge to its trees

/**
 * What the patches of a dry country may lie under, each as `createNaturalCover` takes it in a row of `areas`: cured `straw`, thin `green` after rain, bare `clay`, `stubble`, `stones`, and the
 * ground under young `pines`.
 */
export const DRY_COVERS = Object.freeze({
  straw: Object.freeze({ dry: 0.95, damp: 0, worn: 0.3 }),
  green: Object.freeze({ dry: 0.42, damp: 0.1, worn: 0.1 }),
  clay: Object.freeze({ dry: 1, damp: 0, worn: 0.62, stony: 0.12 }),
  stubble: Object.freeze({ dry: 1, damp: 0, worn: 0.12, tones: { straw: 0xaa9b6c } }),
  stones: Object.freeze({ dry: 0.9, damp: 0, worn: 0.56, stony: 0.7 }),
  pines: Object.freeze({ dry: 0.5, damp: 0.1, worn: 0.24, tones: { grass: 0x68714a } }),
});

/**
 * An uneven margin of grass, sand or scrub round a rectangle of worked land: it bends every `every` metres and reaches out in long tongues and bays, as watered ground gives way to dry,
 * so that from the air no straight side shows.
 * @param {{x0:number, x1:number, z0:number, z1:number}} land Its bounds, metres.
 * @param {number} out How many metres the margin extends on average.
 * @param {object} [o]
 * @param {number} [o.every=16] Metres between bends.
 * @param {number[]} [o.sides] Four multipliers for that distance, from the edge at least z towards the one at greatest x.
 * @param {number} [o.ragged=0.7] How far the tongues and bays reach, as a share of the distance, 0 for an even margin.
 * @param {number} [o.tongue=220] Metres along the edge from one tongue to the next, on average.
 * @param {number} [o.seed=0] Which tongues; two margins of one seed bend alike.
 * @returns {number[][]} The outer outline, for a ground area's `points`.
 */
export function countryBelt(
  { x0, x1, z0, z1 },
  out,
  { every = 16, sides = [1, 1, 1, 1], ragged = RAGGED, tongue = TONGUE, seed = 0 } = {},
) {
  if (!(every > 0)) throw new RangeError('The distance between bends must be positive');
  const edges = [[x0, z0, x1, z0, 0, -1], [x1, z0, x1, z1, 1, 0], [x1, z1, x0, z1, 0, 1], [x0, z1, x0, z0, -1, 0]], // prettier-ignore
    round = 2 * (x1 - x0 + z1 - z0),
    // the noise is read round a circle, so that the margin closes on itself without a step
    reach = round / TAU / tongue,
    bent = along => {
      const a = (along / round) * TAU;
      return 1 + ragged * 2 * (fbm(reach * Math.cos(a), reach * Math.sin(a), 3, seed) - 0.5);
    };
  let along = 0;
  return edges.flatMap(([ax, az, bx, bz, nx, nz], side) => {
    const long = Math.hypot(bx - ax, bz - az),
      count = Math.max(1, Math.round(long / every)),
      from = along;
    along += long;
    return Array.from({ length: count }, (_, i) => {
      const t = i / count,
        away = out * sides[side] * Math.max(0.15, bent(from + long * t));
      return [ax + (bx - ax) * t + nx * away, az + (bz - az) * t + nz * away];
    });
  });
}

// An outline long one way, its edge bent as a plough or the land would have it.
function patchAt(random, near, far) {
  const turn = random() * TAU,
    off = near + random() * (far - near),
    [x, z] = [Math.sin(turn) * off * 1.15, Math.cos(turn) * off * 1.15],
    [long, wide] = [70 + 130 * random(), 45 + 70 * random()],
    lies = random() * Math.PI,
    waves = random() * TAU,
    squared = n => Math.sign(n) * Math.abs(n) ** 0.7;
  return Array.from({ length: CORNERS }, (_, k) => {
    const a = (k / CORNERS) * TAU,
      r = 1 + 0.16 * Math.sin(a * 3 + waves) + 0.1 * Math.sin(a * 5 - waves * 2),
      [u, v] = [squared(Math.cos(a)) * long * r, squared(Math.sin(a)) * wide * r];
    return [x + u * Math.cos(lies) - v * Math.sin(lies), z + u * Math.sin(lies) + v * Math.cos(lies)];
  });
}

/**
 * @param {object} o
 * @param {number} o.seed @param {number} o.count How many patches.
 * @param {number} o.near Metres from the origin to the middle of the nearest, @param {number} o.far and of the farthest.
 * @param {object[]} o.grounds What they are of, in turn: `surface`, `colour`, `wear` and whatever else an area has.
 * @returns {object[]} Areas with their `points`; the later lie over the earlier.
 */
export function countryPatches({ seed, count, near, far, grounds }) {
  const random = mulberry32(seed);
  return Array.from({ length: count }, (_, i) => ({ seed: 4, ...grounds[i % grounds.length], points: patchAt(random, near, far) }));
}

// Mean direction and mean steepness need the same samples. Opposite slopes cancel only in the direction.
function plotSlope(points, heightAt, spin) {
  if (!heightAt) return { rows: spin, slope: 0 };
  const [xs, zs] = [points.map(p => p[0]), points.map(p => p[1])],
    [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  let gx = 0,
    gz = 0,
    sum = 0,
    count = 0;
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const [x, z] = [lerp(x0, x1, (i + 0.5) / 5), lerp(z0, z1, (j + 0.5) / 5)];
      if (!insidePolygon(points, x, z)) continue;
      const dx = heightAt(x + 4, z) - heightAt(x - 4, z),
        dz = heightAt(x, z + 4) - heightAt(x, z - 4);
      gx += dx;
      gz += dz;
      sum += Math.hypot(dx, dz);
      count++;
    }
  return { rows: Math.hypot(gx, gz) > 1e-6 ? Math.atan2(gz, gx) + Math.PI / 2 : spin, slope: count ? sum / (8 * count) : 0 };
}

// Moves a point up or down the slope onto the nearest line of one height, `step` metres over the next; where the ground is flat, or the line lies far, it stays.
function onContour(x, z, step, apart, heightAt) {
  const [gx, gz] = [(heightAt(x + 2, z) - heightAt(x - 2, z)) / 4, (heightAt(x, z + 2) - heightAt(x, z - 2)) / 4],
    slopeSquared = gx * gx + gz * gz;
  if (slopeSquared < 4e-4) return [x, z];
  const height = heightAt(x, z),
    up = Math.round(height / step) * step - height;
  // One small rise can be many rows away on a terrace. Keep the original position beyond half a spacing.
  return up * up > 0.25 * apart * apart * slopeSquared ? [x, z] : [x + (gx * up) / slopeSquared, z + (gz * up) / slopeSquared];
}

/**
 * @param {object} o
 * @param {number} o.seed @param {number} o.reach Metres from the origin, east and west, north and south, within which they stand.
 * @param {(x: number, z: number) => boolean} o.inside What is the place itself, where none of these stand.
 * @param {{ points: number[][], apart?: number, sizes?: number[], stray?: number, kept?: number, gaps?: number, ageSpan?: number, clumps?: number, edge?: number, rows?: number }[]} [o.planted=[]]
 *   Patches that are planted with young trees in rows: `apart` metres from one to the next (15), of `sizes` from the least to the most, shares of a grown one. Their rows run along the slope of
 *   `heightAt` and follow contours within half a spacing. Give `rows` in radians from x towards z for straight rows instead. On flat ground the angle is chosen by seed. Those of a planting of `ageSpan` metres across came up in the same
 *   years and are of a size (110, 0 for each its own); those that came up keep together by `clumps` (0.5, 0 to 1), and a plot thins out over its outer `edge` metres (twice `apart`). Where many died
 *   the rows are hard to tell: `stray`, the share of `apart` by which one stands off its row (0.2), `kept`, the share that came up (0.8), and `gaps`, about how many metres from one bare place
 *   among them to the next (0: none), which also breaks each row in stretches.
 * @param {(x: number, z: number) => number} [o.heightAt] The ground, metres: rows then follow its slope.
 * @param {{ line: number[][], width: number }[]} [o.roads=[]] No tree stands on these; `[x, z]` points. @param {number} [o.lined=7] The width from which on a road has a row of trees, metres.
 * @param {number} [o.alone=260] How many stand by themselves.
 * @returns {{ x: number, z: number, isPlanted: boolean, size: number }[]} `size` as a share of a grown one.
 */
export function countryTrees({ seed, reach, inside, planted = [], roads = [], heightAt, lined = 7, alone = 260 }) {
  const trees = [],
    stems = new PointBuckets(trees, ROW),
    isOnRoad = onWays(roads, CLEAR, 40);
  planted.forEach((plot, number) => {
    const own = seed + number * 31,
      random = mulberry32(own),
      { points, apart = ROW, sizes: [least, most] = YOUNG, stray = STRAY, kept = KEPT, gaps = 0 } = plot,
      { ageSpan = AGE_SPAN, clumps = CLUMPS, edge = EDGE * apart } = plot,
      { rows, slope } = plot.rows === undefined ? plotSlope(points, heightAt, random() * Math.PI) : { rows: plot.rows, slope: 0 },
      outline = outlineEdges(points),
      [cos, sin] = [Math.cos(rows), Math.sin(rows)],
      us = points.map(([x, z]) => x * cos + z * sin),
      vs = points.map(([x, z]) => z * cos - x * sin),
      // the rise from one row to the next, so that each keeps to one height: the plot's own mean slope across its rows
      step = apart * slope,
      lastRow = Math.max(...vs) / apart,
      first = Math.floor(Math.min(...us) / apart),
      last = Math.max(...us) / apart,
      room = apart * 0.25; // two bent rows may meet, even after their strays
    if (!(apart > 0)) throw new RangeError('Tree spacing must be positive');
    for (let j = Math.floor(Math.min(...vs) / apart); j <= lastRow; j++)
      for (let i = first; i <= last; i++) {
        // Draw before filtering so that a gap does not move the rest of the row.
        const [aside, along, take, grown] = [random(), random(), random(), random()],
          [u, v] = [i * apart, j * apart];
        let [x, z] = [u * cos - v * sin, v * cos + u * sin];
        if (step > 0.05) [x, z] = onContour(x, z, step, apart, heightAt);
        x += (aside - 0.5) * 2 * stray * apart;
        z += (along - 0.5) * 2 * stray * apart;
        const inset = outlineDistance(outline, x, z, edge);
        if (inset < 1e-6 || (gaps && (vnoise(x / gaps, z / gaps, seed) < FAILED || vnoise(u / gaps + j * 5.3, j * 0.7, own) < FAILED / 2)))
          continue;
        const together = 1 + clumps * (2 * sstep(0.2, 0.8, vnoise(x / (apart * 3), z / (apart * 3), own + 1)) - 1),
          rim = edge > 0 ? sstep(0, edge, inset) : 1;
        if (take >= kept * together * (0.25 + 0.75 * rim)) continue;
        if (stems.some(x, z, room, tree => (tree.x - x) ** 2 + (tree.z - z) ** 2 < room * room)) continue;
        const age = ageSpan > 0 ? 0.3 * grown + 0.7 * sstep(0.15, 0.85, vnoise(x / ageSpan, z / ageSpan, own + 2)) : grown;
        trees.push({ x, z, isPlanted: true, size: lerp(least, most, age) });
      }
  });
  const avenue = mulberry32(seed + 1);
  for (const { line, width } of roads)
    for (let i = 1; width >= lined && i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
        long = Math.hypot(bx - ax, bz - az),
        [ux, uz] = [(bx - ax) / long, (bz - az) / long];
      for (let s = 8; s < long; s += AVENUE)
        if (avenue() < 0.75)
          trees.push({
            x: ax + ux * s - uz * (width / 2 + VERGE),
            z: az + uz * s + ux * (width / 2 + VERGE),
            isPlanted: false,
            size: 0.5 + 0.3 * avenue(),
          });
    }
  const single = mulberry32(seed + 2);
  for (let i = 0; i < alone; i++) {
    const [x, z] = [(single() * 2 - 1) * reach, (single() * 2 - 1) * reach];
    trees.push({ x, z, isPlanted: single() < 0.4, size: 0.35 + 0.4 * single() });
  }
  return trees.filter(({ x, z }) => Math.max(Math.abs(x), Math.abs(z)) < reach && !inside(x, z) && !isOnRoad(x, z));
}
