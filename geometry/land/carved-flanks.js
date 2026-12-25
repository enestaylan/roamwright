/**
 * Cuts a range's smooth flanks as water and frost do, once its heights lie in a grid: gullies that gather downhill, ridges between
 * them under a broken crest, strong beds left as ledges, broken rock heaped against the faces and washed out in fans at the foot. A
 * wall that stood sheer is first laid back to what its rock bears. The weather rounds the crests and tops, weak rock more than strong,
 * and no hollow is left without a way out for its water. `mask` keeps what must not move, a road or a town: nothing is changed where
 * it is 0. Every figure stands in `CARVED_FLANKS`, in metres for mountains some hundreds of metres high, and `shape` replaces any:
 * `weathers` says how sharp a crest may be, `springs` how far the gullies lie apart, `scree` what lies at the foot. Lower mountains
 * want them smaller by as much. Worker-safe. It asks for a grid of a few metres between points.
 *
 * ```js
 * import { carveFlanks } from 'roamwright/geometry/land/carved-flanks.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createHash } from 'roamwright/math/numbers/random.js';
 *
 * const width = 129; // points a side, 8 m apart: here a bare cone 400 m high, cut in place
 * const heights = Float32Array.from({ length: width * width }, (_, k) => {
 *   return Math.max(0, 400 - 0.9 * 8 * Math.hypot((k % width) - 64, Math.floor(k / width) - 64));
 * });
 * const mask = new Float32Array(width * width).fill(1); // 0 where a road or a house stands
 * const { vnoise } = createNoise(42);
 * carveFlanks(heights, width, mask, { spacing: 8, noise: vnoise, hash: createHash(42) });
 * ```
 *
 * @level place
 * @need mountains with gullies, broken crests and scree at their foot
 * @cost A sheet of 1025 by 1025 points takes a second or two: make it in a worker.
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';

/** The figures of {@link carveFlanks}: lengths in metres, slopes in metres to a metre. */
export const CARVED_FLANKS = Object.freeze({
  /** The mean slope over `about` metres from which ground is a mountain's flank, and is wholly one: flatter ground is left. */
  steep: Object.freeze([0.42, 0.8]),
  about: 130,
  /** Turns of cutting, and the metres all of them together cut where one cell's water runs down a slope of 1. */
  turns: 5,
  cut: 8,
  /** How the cut grows with the ground drained: its share of the power of the area. */
  gathers: 0.46,
  /** Cells whose water has to gather before it runs in a bed of its own and cuts: more make broader buttresses between the gullies. */
  springs: 30,
  /** The most a place is cut, metres, and as a share of how high it stands over the lowest ground within `foot` metres. */
  deepest: 420,
  share: 0.5,
  foot: 260,
  /** What slope weak rock and strong bear in a sheer wall, which is laid back to it from its foot, metres from one to
   * the other, and the most the water then cuts into it. */
  walls: Object.freeze({ weak: 0.9, strong: 2.2, across: 420, gullied: 120 }),
  /** The uneven ground the water first finds its way over: metres high, and across. */
  uneven: Object.freeze([30, 190]),
  /** The greater folds of a flank, which gather the gullies into valleys: metres deep, and from one to the next. */
  folds: Object.freeze([110, 440]),
  /** How far a vein of weak rock is broken down where it crosses a crest, metres. */
  notched: 45,
  /** How many times deeper than those figures the folds and notches of the highest flanks are. */
  grows: 2.6,
  /** Strong and weak rock: how many times faster the weakest is cut than the strongest, and metres from one to the next. */
  weak: 5,
  veins: 150,
  /** How steep a face may stand before it falls: weak rock and strong. */
  stands: Object.freeze([0.9, 2.2]),
  /** The scree under a face: the share of the face's height it reaches up, the most in metres, and how steep it lies; and the `fans` washed
   * out from it over the ground below: their height as a share of the scree's, the most in metres, and how steep they lie. */
  scree: Object.freeze({ reach: 0.42, most: 85, lies: 0.68, fans: Object.freeze([0.4, 34, 0.27]) }),
  /** What the cut leaves of the peaks, each the highest ground within `apart` metres: a peak loses the share `loses` of its height, and the
   * ground under it `deepens` metres more for each that it lies lower. Round a wall of a slope between `sheer`'s two and over, which would
   * so stand on as a tower, there stays what falls away from the peaks and from the ground that is not cut as `falls` says. The pairs: weak
   * rock and strong. */
  peaks: Object.freeze({
    apart: 260,
    loses: 0.05,
    deepens: Object.freeze([0.78, 0.1]),
    falls: Object.freeze([1.9, 1.05]),
    sheer: Object.freeze([2.4, 4]),
  }),
  /** How round frost and wind leave the crests and tops: metres away, and how far a point may stand over the mean of the ground that far
   * round it, in weak rock and in strong. A knife edge or a needle is worn down to that, weak rock to a round back and strong to a crag. */
  weathers: Object.freeze([
    [54, 24, 52],
    [30, 10.5, 25],
    [12, 3, 7.5],
  ]),
  /** How steep the floor of a hollow falls to where its water leaves it, metres to a metre: what was cut out below that, with no way out, is
   * filled again with what fell into it. 0 leaves the hollows. */
  drains: 0.12,
  /** The strong beds: metres from one to the next, how far a bed holds its face (0 to 1), its dip along +X and +Z, and its warp in metres. */
  beds: Object.freeze({ thick: 46, great: 96, hold: 0.8, dip: Object.freeze([0.13, -0.09]), warp: 40 }),
});

const DIAGONAL = Math.SQRT2;
const HEADINGS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
]; // the eight ways from a point, in steps along a row and of rows

const CHANCES = 127; // points a side, and one, of the square of chances by which the water chooses its way
const WEATHERINGS = 3; // turns of the weather at each of its reaches
const CLOSE = 0.1; // metres of height within which two points are cut in the order they lie in

// The points of `list` in the order of their heights, the lowest first: a counting sort, since they are sorted once a turn. Its steps
// are the same whatever else is on the sheet, so that a part of a land is cut as the whole of it is.
function byHeight(list, heights, order) {
  let low = Infinity,
    high = -Infinity;
  for (const k of list) {
    if (heights[k] < low) low = heights[k];
    if (heights[k] > high) high = heights[k];
  }
  const first = Math.floor(low / CLOSE),
    steps = new Uint32Array(Math.floor(high / CLOSE) - first + 2);
  for (const k of list) steps[1 + Math.floor(heights[k] / CLOSE) - first]++;
  for (let i = 1; i < steps.length; i++) steps[i] += steps[i - 1];
  for (const k of list) order[steps[Math.floor(heights[k] / CLOSE) - first]++] = k;
}

/**
 * Cut the flanks of a heightfield's mountains into gullies, ridges and ledges, in place.
 * @param {Float32Array | Float64Array} heights - Row-major elevations in metres, indexed by row × width + column.
 * @param {number} width - Vertices per side of the square grid.
 * @param {ArrayLike<number>} mask - One influence per vertex, 0 to 1: 0 keeps the vertex as it is.
 * @param {object} options - How they are cut.
 * @param {number} options.spacing - Metres between vertices.
 * @param {number[]} [options.origin] - World X and Z of the first vertex: the rock is the place's own, on any sheet that covers it.
 * @param {(x: number, y: number, seed: number) => number} options.noise - Seeded value noise, 0 to 1.
 * @param {(ix: number, iz: number, seed: number) => number} options.hash - Seeded hash, 0 to 1 (`createHash`): no two gullies choose alike.
 * @param {Partial<typeof CARVED_FLANKS>} [options.shape] - Replaces any of {@link CARVED_FLANKS}'s figures.
 * @returns {Float32Array} How far each vertex is a flank that was cut, 0 to 1.
 */
export function carveFlanks(heights, width, mask, { spacing, origin = [0, 0], noise, hash, shape: changes }) {
  const shape = { ...CARVED_FLANKS, ...changes },
    share = flankShare(heights, width, mask, spacing, shape),
    list = [];
  for (let k = 0; k < share.length; k++) if (share[k] > 0) list.push(k);
  if (!list.length) return share;
  const points = Uint32Array.from(list),
    low = lowestNear(heights, width, Math.round(shape.foot / spacing)),
    order = new Uint32Array(points.length),
    before = heights.slice(),
    below = new Int32Array(heights.length),
    area = new Float32Array(heights.length),
    weakness = new Float32Array(points.length),
    soft = new Float32Array(heights.length), // the rock under the peaks: 0 strong, 1 weak
    slotOf = new Uint32Array(heights.length),
    around = [1, width + 1, width, width - 1, -1, -width - 1, -width, -width + 1],
    firstX = Math.round(origin[0] / spacing),
    firstZ = Math.round(origin[1] / spacing),
    [high, across] = shape.uneven;
  points.forEach((k, slot) => {
    const x = origin[0] + (k % width) * spacing,
      z = origin[1] + Math.floor(k / width) * spacing,
      rough = noise(x / across, z / across, 1) + 0.5 * noise((x * 2.1) / across, (z * 2.1) / across, 2) - 0.75,
      fold = Math.abs(noise(x / shape.folds[1] + 0.6 * noise(x / 210, z / 210, 8), z / shape.folds[1], 9) * 2 - 1),
      vein = noise(x / shape.veins + 0.7 * noise(x / 90, z / 90, 5), z / shape.veins, 3) * 0.65 + 0.35 * noise(x / 47, z / 47, 4);
    const weak = sstep(0.25, 0.75, vein);
    const deep = Math.min(shape.grows, (shape.share * (before[k] - low[k])) / (shape.folds[0] + shape.notched + high)); // a low hill's folds are small
    heights[k] +=
      (rough * 2 * high * Math.min(1, deep) - deep * (shape.folds[0] * (1 - fold) ** 2 + shape.notched * sstep(0.55, 0.9, weak))) *
      share[k];
    weakness[slot] = shape.weak ** (weak - 0.5);
    slotOf[k] = slot;
    soft[k] = Math.max(weak, (1 - fold) ** 2);
  });
  const rock = { spacing, origin, noise },
    highest = highestNear(before, width, Math.round(shape.peaks.apart / spacing)),
    kept = keptUnder(width, points, share, before, low, highest, soft, shape, spacing);
  for (const k of points) heights[k] = Math.max(heights[k], Math.min(before[k], kept[k]));
  layWallsBack(heights, width, points, share, before, low, kept, shape, rock);
  const floors = floorsOf(heights, points, share, before, low, { kept, highest }, shape);
  const gathered = Float32Array.from({ length: 4096 }, (_, n) => Math.max(0.15, n - shape.springs) ** shape.gathers),
    rate = shape.cut / shape.turns,
    chance = chancesOf(hash);
  for (let turn = 0; turn < shape.turns; turn++) {
    byHeight(points, heights, order);
    for (const k of points) area[k] = 1;
    // from the highest down: each hands its water to one lower neighbour, mostly the lowest
    for (let i = order.length - 1; i >= 0; i--) {
      const k = order[i];
      let best = 0,
        to = -1;
      const own =
        (((firstZ + ((k / width) | 0) + turn * 37) & CHANCES) * (CHANCES + 1) + ((firstX + (k % width) + turn * 59) & CHANCES)) * 8;
      for (let n = 0; n < 8; n++) {
        const near = k + around[n],
          drop = heights[k] - heights[near];
        if (drop <= 0) continue;
        const fall = drop * (n & 1 ? 1 / DIAGONAL : 1) * chance[own + n];
        if (fall > best) {
          best = fall;
          to = near;
        }
      }
      below[k] = to;
      if (to >= 0) area[to] += area[k];
    }
    // from the lowest up: each is cut towards where its water goes, as far as that has already been cut
    for (let i = 0; i < order.length; i++) {
      const k = order[i],
        to = below[k];
      if (to < 0) continue;
      const slot = slotOf[k],
        diagonal = to - k === width + 1 || to - k === width - 1 || k - to === width + 1 || k - to === width - 1,
        run = diagonal ? spacing * DIAGONAL : spacing,
        drained = area[k] < 4096 ? gathered[area[k] | 0] : (area[k] - shape.springs) ** shape.gathers,
        power = (rate * weakness[slot] * drained * share[k]) / run,
        stands = shape.stands[1] + (shape.stands[0] - shape.stands[1]) * Math.min(1, weakness[slot] / 2);
      let height = (heights[k] + power * heights[to]) / (1 + power);
      const face = heights[to] + stands * run;
      if (height > face) height += (face - height) * 0.35 * share[k];
      heights[k] = Math.max(height, Math.min(floors[slot], heights[k]));
    }
  }
  for (const k of points)
    heights[k] += share[k] * 0.5 * ((heights[k - 1] + heights[k + 1] + heights[k - width] + heights[k + width]) / 4 - heights[k]);
  weather(heights, width, points, share, soft, shape.weathers, spacing);
  layBeds(heights, width, points, share, shape.beds, rock);
  takeNeedles(heights, width, points, share, spacing);
  if (shape.drains > 0) fillPits(heights, width, points, before, shape.drains, spacing);
  layScree(heights, width, points, share, low, mask, shape.scree, rock);
  return share;
}

// How much each of the eight ways from a point draws its water, about 1: a square of the ground's own chances, laid side by side, since
// one is asked for at every way from every point on every turn.
function chancesOf(hash) {
  const side = CHANCES + 1;
  return Float32Array.from(
    { length: side * side * 8 },
    (_, at) => 0.7 + 0.6 * hash((at >> 3) % side, Math.floor((at >> 3) / side), at & 7),
  );
}

// How low the water may cut each point: a share of how high it stood, or a gully's depth into a wall that was laid back further.
function floorsOf(heights, points, share, before, low, { kept, highest }, { deepest, share: part, walls }) {
  return Float32Array.from(points, k => {
    const stood = before[k] - low[k];
    return Math.max(
      kept[k] - Math.min(walls.gullied, 0.6 * Math.max(0, highest[k] - before[k])) * share[k],
      Math.min(before[k] - Math.min(deepest, part * stood) * share[k], heights[k] - Math.min(walls.gullied, 0.3 * stood) * share[k]),
    );
  });
}

// What stays of each point whatever is cut round it: a share of the ground under the peaks, and round a sheer wall the slopes that fall
// from the peaks and from the ground that is not cut.
function keptUnder(width, points, share, before, low, highest, soft, { deepest, share: part, peaks }, spacing) {
  const slopes = before.slice(),
    steepness = new Float32Array(before.length),
    falls = new Float32Array(before.length), // metres down from one point to the next that stay round a wall
    of = ([weak, strong], k) => strong + (weak - strong) * soft[k];
  for (const k of points) {
    const stood = before[k] - low[k];
    slopes[k] -= (before[k] >= highest[k] ? peaks.loses * stood : Math.min(1.6 * deepest, Math.max(part, 0.8) * stood)) * share[k];
    steepness[k] = Math.hypot(before[k + 1] - before[k - 1], before[k + width] - before[k - width]) / (2 * spacing);
    falls[k] = of(peaks.falls, k) * spacing;
  }
  const keep = (k, near, run) => {
    const height = slopes[near] - falls[k] * run;
    if (height > slopes[k]) slopes[k] = height;
  };
  for (let turn = 0; turn < 2; turn++) {
    for (let i = 0; i < points.length; i++) {
      const k = points[i];
      (keep(k, k - 1, 1), keep(k, k - width, 1), keep(k, k - width - 1, DIAGONAL), keep(k, k - width + 1, DIAGONAL));
    }
    for (let i = points.length - 1; i >= 0; i--) {
      const k = points[i];
      (keep(k, k + 1, 1), keep(k, k + width, 1), keep(k, k + width + 1, DIAGONAL), keep(k, k + width - 1, DIAGONAL));
    }
  }
  const walls = highestNear(steepness, width, Math.round((0.45 * peaks.apart) / spacing)),
    kept = before.slice();
  for (const k of points) {
    const wall = sstep(peaks.sheer[0], peaks.sheer[1], walls[k]),
      under = peaks.loses * (before[k] - low[k]) + of(peaks.deepens, k) * (highest[k] - before[k]);
    kept[k] += wall * Math.min(0, slopes[k] - before[k]) - (1 - wall) * under * share[k];
  }
  return kept;
}

// The highest height within `reach` points of each along the rows and the columns.
const highestNear = (heights, width, reach) => lowestNear(heights, width, reach, -1);

// Rounds the crests and the tops: what stands further over the mean of the ground round it than its rock holds is worn off, a part each turn,
// from the widest reach to the least. A hollow, an even slope and a broad back are left.
function weather(heights, width, points, share, soft, reaches, spacing) {
  const rows = heights.length / width,
    worn = new Float32Array(points.length);
  for (const [away, weak, strong] of reaches) {
    const straight = Math.max(1, Math.round(away / spacing)),
      slant = Math.max(1, Math.round(away / spacing / DIAGONAL)),
      round = HEADINGS.map(([i, j], n) => (n & 1 ? slant : straight) * (i + width * j));
    for (let turn = 0; turn < WEATHERINGS; turn++) {
      for (let slot = 0; slot < points.length; slot++) {
        const k = points[slot],
          i = k % width,
          j = (k / width) | 0;
        worn[slot] = 0;
        if (i < straight || j < straight || i >= width - straight || j >= rows - straight) continue;
        let sum = 0;
        for (let n = 0; n < 8; n++) sum += heights[k + round[n]];
        const over = heights[k] - sum / 8 - (strong + (weak - strong) * soft[k]);
        if (over > 0) worn[slot] = 0.6 * over * sstep(0.4, 1, share[k]); // near what is kept nothing is worn, or it would stand on as a stump
      }
      for (let slot = 0; slot < points.length; slot++) heights[points[slot]] -= worn[slot];
    }
  }
}

// Takes off what stands alone: a point is no higher than its third highest neighbour and a short step.
function takeNeedles(heights, width, points, share, spacing) {
  const around = [1, width + 1, width, width - 1, -1, -width - 1, -width, -width + 1];
  for (const k of points) {
    let first = -Infinity,
      second = -Infinity,
      third = -Infinity;
    for (const step of around) {
      const near = heights[k + step];
      if (near > first) [first, second, third] = [near, first, second];
      else if (near > second) [second, third] = [near, second];
      else if (near > third) third = near;
    }
    const over = heights[k] - third - 0.6 * spacing;
    if (over > 0) heights[k] -= over * share[k];
  }
}

// Fills the hollows that were cut with no way out for their water: from the ground round the mountains inwards, the lowest first, every
// point is as high as the one its water leaves by and a gentle rise, though no higher than it stood before the cut.
function fillPits(heights, width, points, before, rise, spacing) {
  const floor = new Float32Array(heights.length).fill(NaN), // how high the water stands, NaN where it has not come yet
    around = [1, width + 1, width, width - 1, -1, -width - 1, -width, -width + 1],
    levels = []; // the points the water has come to, by their height in metres; one reached again by a lower way is listed again
  let lowest = Infinity;
  for (const k of points) lowest = Math.min(lowest, heights[k]);
  for (const k of points) floor[k] = Infinity;
  const come = (k, height) => {
    floor[k] = height;
    const level = Math.max(0, Math.floor(height - lowest));
    (levels[level] ??= []).push(k);
  };
  for (const k of points) if (around.some(step => Number.isNaN(floor[k + step]))) come(k, heights[k]); // the rim, whose water runs off over the ground that is not cut
  for (let level = 0; level < levels.length; level++) {
    const list = levels[level];
    if (!list) continue;
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      for (let n = 0; n < 8; n++) {
        const near = k + around[n];
        const height = Math.fround(Math.max(heights[near], floor[k] + rise * spacing * (n & 1 ? DIAGONAL : 1)));
        if (height < floor[near]) come(near, height); // the lowest way out, so that a part of a land is filled as the whole is
      }
    }
    levels[level] = undefined;
  }
  for (const k of points) heights[k] = Math.max(heights[k], Math.min(before[k], floor[k]));
}

// Heaps the fallen rock against the faces: from as far up each as it reaches, at the slope loose rock lies at, down to the ground,
// and there on in low fans, so that the foot of a mountain runs out into the plain. More of it lies under a gully's mouth than under a
// buttress, since the gully is the lower and the heap goes on up into it.
function layScree(heights, width, points, share, low, mask, { reach, most, lies, fans }, { spacing, origin, noise }) {
  const [part, highest, gentle] = fans,
    heap = new Float32Array(heights.length).fill(-Infinity),
    fan = heap.slice();
  for (const k of points) {
    const x = origin[0] + (k % width) * spacing,
      z = origin[1] + Math.floor(k / width) * spacing,
      up = Math.min(most, reach * (heights[k] - low[k])) * share[k];
    heap[k] = low[k] + up * (0.08 + 1.1 * sstep(0.3, 0.8, noise(x / 130, z / 130, 21)));
    fan[k] = low[k] + Math.min(highest, part * up) * (0.1 + 0.9 * sstep(0.35, 0.7, noise(x / 240, z / 240, 22)));
  }
  layHeap(heap, width, low, most, lies * spacing);
  layHeap(fan, width, low, highest, gentle * spacing);
  for (let k = 0; k < heights.length; k++) {
    const over = Math.max(heap[k], fan[k]) - heights[k];
    if (over > 0 && mask[k] > 0) heights[k] += over * Math.min(1, mask[k]);
  }
}
// Spreads a heap to all it reaches: down by `across` metres from one point to the next, and never over `most` metres above the ground.
function layHeap(heap, width, low, most, across) {
  const corner = across * DIAGONAL,
    lay = (k, near, fall) => {
      const height = Math.min(heap[near] - fall, low[k] + most);
      if (height > heap[k]) heap[k] = height;
    };
  for (let j = 1; j < width - 1; j++)
    for (let k = j * width + 1; k < (j + 1) * width - 1; k++) {
      (lay(k, k - 1, across), lay(k, k - width, across), lay(k, k - width - 1, corner), lay(k, k - width + 1, corner));
    }
  for (let j = width - 2; j > 0; j--)
    for (let k = (j + 1) * width - 2; k > j * width; k--) {
      (lay(k, k + 1, across), lay(k, k + width, across), lay(k, k + width + 1, corner), lay(k, k + width - 1, corner));
    }
}

// How far each vertex lies on a mountain's flank: by the mean slope of the ground about it, so that a ledge or a crest counts with
// the flank it is on. The outermost two rows are never cut.
function flankShare(heights, width, mask, spacing, { steep, about }) {
  const slopes = new Float32Array(heights.length),
    share = new Float32Array(heights.length),
    reach = Math.max(1, Math.round(about / spacing / 2));
  for (let j = 1; j < width - 1; j++)
    for (let i = 1; i < width - 1; i++) {
      const k = j * width + i;
      const slope = Math.hypot(heights[k + 1] - heights[k - 1], heights[k + width] - heights[k - width]) / (2 * spacing);
      slopes[k] = Math.round(Math.min(2, slope) * 1024) / 1024; // so that their sums are exact, wherever the sheet begins
    }
  const once = new Float64Array(heights.length),
    sums = new Float64Array(heights.length);
  slide(slopes, once, width, 1, width, reach);
  slide(once, sums, width, width, 1, reach);
  for (let j = 2; j < width - 2; j++)
    for (let i = 2; i < width - 2; i++) {
      const k = j * width + i;
      if (mask[k] > 0) share[k] = Math.min(1, mask[k]) * sstep(steep[0], steep[1], sums[k] / (2 * reach + 1) ** 2);
    }
  return share;
}
// The lowest height within `reach` points of each along the rows and the columns, or with a `sign` of -1 the highest. Each of the two
// passes reads the rows and writes them as columns, so that memory is read in its own order.
function lowestNear(heights, width, reach, sign = 1) {
  const queue = new Int32Array(width); // the points of a row that may still be the lowest of a window, the lowest first
  let from = heights;
  for (let pass = 0; pass < 2; pass++) {
    const to = new Float32Array(heights.length);
    for (let row = 0; row < width; row++) {
      const first = row * width;
      let head = 0,
        tail = 0,
        next = 0;
      for (let i = 0; i < width; i++) {
        for (; next < width && next <= i + reach; next++) {
          const height = sign * from[first + next];
          while (tail > head && sign * from[first + queue[tail - 1]] >= height) tail--;
          queue[tail++] = next;
        }
        while (queue[head] < i - reach) head++;
        to[i * width + row] = from[first + queue[head]];
      }
    }
    from = to;
  }
  return from;
}
// The sum of `from` over 2 × reach + 1 points along each line of the grid, written to `to`.
function slide(from, to, width, step, line, reach) {
  for (let row = 0; row < width; row++) {
    const at = i => row * line + Math.min(width - 1, Math.max(0, i)) * step;
    let sum = 0;
    for (let i = -reach; i <= reach; i++) sum += from[at(i)];
    for (let i = 0; i < width; i++) {
      to[at(i)] = sum;
      sum += from[at(i + reach + 1)] - from[at(i - reach)];
    }
  }
}

// Steps the steep ground by its strong beds: a face where a bed stands out, a ledge over it.
function layBeds(heights, width, points, share, { thick, great, hold, dip, warp }, { spacing, origin, noise }) {
  const steepness = new Float32Array(points.length);
  points.forEach((k, slot) => {
    steepness[slot] = Math.hypot(heights[k + 1] - heights[k - 1], heights[k + width] - heights[k - width]) / (2 * spacing);
  });
  points.forEach((k, slot) => {
    const x = origin[0] + (k % width) * spacing,
      z = origin[1] + Math.floor(k / width) * spacing,
      among = noise(x / 110, z / 110, 11), // a bed runs out along a flank, and another begins
      tilt = dip[0] * x + dip[1] * z + warp * 2 * (noise(x / 310, z / 310, 6) - 0.5) + 9 * (noise(x / 41, z / 41, 10) - 0.5),
      steep = steepness[slot],
      // the lesser beds step a slope, the great ones a wall, where the lesser would lie closer than the grid's points
      step = (bedThick, seed, on) => {
        if (!(on > 0)) return 0;
        const bed = (heights[k] + tilt) / bedThick,
          up = bed - Math.floor(bed),
          strong =
            sstep(
              0.34,
              0.63,
              0.35 * noise(Math.floor(bed) * 7.31, 0.5, seed) + 0.65 * noise(x / 140 + Math.floor(bed) * 5.7, z / 140, seed + 20),
            ) *
            (0.4 + 0.6 * among); // no two beds as strong
        return (sstep(0.42, 0.95, up) - up) * bedThick * hold * strong * on;
      };
    heights[k] +=
      (step(thick, 7, sstep(0.7, 1.2, steep) * sstep(3, 1.8, steep)) + step(great, 12, sstep(1.4, 2.2, steep) * sstep(7, 4.5, steep))) *
      share[k];
  });
}

// Lays a wall back from its foot: no point stands over a neighbour by more than its rock bears, the weak rock less than the strong,
// so that a sheer wall goes back in buttresses and bays.
function layWallsBack(heights, width, points, share, before, low, kept, { walls, deepest }, { spacing, origin, noise }) {
  const bears = new Float32Array(heights.length),
    lowest = new Float32Array(heights.length),
    { weak, strong, across } = walls;
  for (const k of points) {
    const x = origin[0] + (k % width) * spacing,
      z = origin[1] + Math.floor(k / width) * spacing,
      n =
        0.6 * noise(x / across + 0.5 * noise(x / 130, z / 130, 31), z / across, 32) +
        0.4 * noise((x * 2.7) / across, (z * 2.7) / across, 33);
    const firm = sstep(0.3, 0.7, n);
    bears[k] = weak + (strong - weak) * firm;
    lowest[k] = Math.max(kept[k], before[k] - Math.min(deepest * (1.6 - 1.2 * firm), 0.8 * (before[k] - low[k])) * share[k]); // weak rock goes back the furthest
  }
  const lay = (k, near, run) => {
    const most = heights[near] + bears[k] * run;
    if (heights[k] > most) heights[k] = Math.max(most, lowest[k]);
  };
  const corner = spacing * DIAGONAL;
  for (let turn = 0; turn < 2; turn++) {
    for (let i = 0; i < points.length; i++) {
      const k = points[i];
      (lay(k, k - 1, spacing), lay(k, k - width, spacing), lay(k, k - width - 1, corner), lay(k, k - width + 1, corner));
    }
    for (let i = points.length - 1; i >= 0; i--) {
      const k = points[i];
      (lay(k, k + 1, spacing), lay(k, k + width, spacing), lay(k, k + width + 1, corner), lay(k, k + width - 1, corner));
    }
  }
}
