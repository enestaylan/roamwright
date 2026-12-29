/**
 * The country round a square of ground that lies at a shore: a place of its own, whose ground is a formula, seen from the air.
 *
 * Rings of ever larger squares ({@link geometry/land/terrain-extension!terrainExtension | terrainExtension}) are enough for a plain that runs on
 * into the haze, but not for a coast: read at points a hundred metres apart a shore turns into saw teeth, and the formula that drew it
 * carries it dead straight to the horizon. {@link createShoreOutland} bends the ground past the square as nature bends a coast
 * ({@link geometry/land/coast-wander!createShoreBend | createShoreBend}), nothing at the square's edge and wholly a few hundred metres out, and
 * lays it on squares that are fine wherever the waterline runs and coarse elsewhere ({@link geometry/land/land-edge!landEdgeGrid | landEdgeGrid}).
 * Hills narrower than the squares they are read on are smoothed over them, or they would stand as shards.
 *
 * Plain arithmetic, for a worker or a page; the first points are the square's own edge, so the two meshes meet point for point.
 *
 * ```js
 * const country = createShoreOutland({
 *   ...{ centerX: 0, centerZ: 0, size: 400, segments: 20, reach: 2000, sea: 0, noise: createNoise(3), seed: 3 },
 *   ...{ heightAt: (x, z) => z * 0.05, tint: () => [120, 112, 80] },
 * });
 * ```
 *
 * @level place
 * @need the coast and country round a harbour or a beach, seen from the air
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { createShoreBend } from './coast-wander.js';
import { landEdgeArrays, landEdgeGrid } from './land-edge.js';

/** The shape of the country round a square at a shore, in metres unless said. */
export const SHORE_OUTLAND = {
  /** From how far past the square its shore begins to wander, and from where on wholly. */
  free: [0, 900],
  /** The largest squares, up to so many metres past the square's edge. */
  open: [
    [600, 48],
    [1700, 96],
    [4200, 192],
  ],
  /** The largest the waterline is followed with. */
  shore: [
    [900, 16],
    [2600, 32],
    [9000, 64],
  ],
  /** The side of the squares the country is laid out in before any is halved. */
  far: 500,
  /** Between the square's own edge and the country lie rings whose points draw apart, until they stand this far from each other. */
  joint: 14,
  /** Over how many metres above the water the ground goes from its exact height, which draws the shore, to a smoothed one. */
  smooth: [1, 10],
  /** How wide it is smoothed: metres either way at the square's edge, and metres more for each metre past it, about as the squares widen. */
  spread: [30, 0.03],
};

const DETAIL_WITHIN = 2600, // metres past the square within which its coves are drawn: further out they are narrower than the squares
  WIDER = 0.7, // each ring of the joint has this share of the last one's cells,
  FEWEST = 8, //  and no fewer to a side
  AROUND = Array.from({ length: 7 }, (_, i) => [Math.cos((i * 2 * Math.PI) / 7 + 0.3), Math.sin((i * 2 * Math.PI) / 7 + 0.3)]), // the ways the ground is read round a point to smooth it
  ON_EDGE = 0.05; // metres a point may seem to lie off the outline it is on, once rounded

/**
 * The points of a square outline in order, from its north-west corner east, south, west and north again.
 *
 * @param {number} half - Half its side, in metres.
 * @param {number} cells - Points to a side.
 * @returns {{ around: number[], x: number[], z: number[] }} Of each point, how far round it lies (0 to 4, a side for each whole) and
 * where, from the middle.
 */
function squareOutline(half, cells) {
  const around = [],
    xs = [],
    zs = [];
  for (let i = 0; i < 4 * cells; i++) {
    const side = Math.floor(i / cells),
      along = -half + (2 * half * (i % cells)) / cells;
    around.push(i / cells);
    xs.push([along, half, -along, -half][side]);
    zs.push([-half, along, half, -along][side]);
  }
  return { around, x: xs, z: zs };
}

// Joins two outlines one round the other with triangles facing up. Each is a list of [how far round, point], in order.
function joinOutlines(inner, outer, put) {
  const roundOf = (ring, i) => (i < ring.length ? ring[i][0] : 4);
  let i = 0,
    j = 0;
  while (i < inner.length || j < outer.length) {
    const from = inner[i % inner.length][1],
      to = outer[j % outer.length][1];
    if (j >= outer.length || (i < inner.length && roundOf(inner, i + 1) <= roundOf(outer, j + 1))) {
      i++;
      put(from, inner[i % inner.length][1], to);
    } else {
      j++;
      put(from, outer[j % outer.length][1], to);
    }
  }
}

/**
 * The country round a square of ground at a shore.
 *
 * @param {object} options
 * @param {number} options.centerX - The square's middle, X in metres.
 * @param {number} options.centerZ - Its middle, Z in metres.
 * @param {number} options.size - Metres a side.
 * @param {number} options.segments - Cells a side.
 * @param {number} options.reach - Metres from the middle the country runs out to, at the least.
 * @param {(x: number, z: number) => number} options.heightAt - The ground's height, within the square and past it.
 * @param {(x: number, z: number, height: number) => number[]} options.tint - Its sRGB colour, 0 to 255.
 * @param {number} options.sea - The water's level.
 * @param {{ vnoise: Function, fbm: Function }} options.noise - Smooth noise, 0 to 1 (`createNoise`).
 * @param {number} [options.hard=0.45] - How hard the coast's rock is, 0 (a sandy shore) to 1 (cliffs).
 * @param {number} [options.seed=0] - Another coast.
 * @param {Partial<typeof SHORE_OUTLAND>} [options.shape] - Changes to {@link SHORE_OUTLAND}.
 * @returns {{ positions: Float32Array, indices: Uint16Array | Uint32Array, boundary: Uint32Array, heightAt: (x: number, z: number) => number, tint: (x: number, z: number, height: number) => number[] }}
 * The mesh laid out flat, its first points on the square's edge; `boundary`, the square's vertex under each of those (row by row from the
 * north-west); and the height and colour to shape it by, which on the square's edge are the square's own.
 */
export function createShoreOutland({
  centerX,
  centerZ,
  size,
  segments,
  reach,
  heightAt,
  tint,
  sea,
  noise,
  hard = 0.45,
  seed = 0,
  shape = {},
}) {
  const measures = { ...SHORE_OUTLAND, ...shape },
    half = size / 2,
    pastOf = (x, z) => Math.max(Math.abs(x - centerX), Math.abs(z - centerZ)) - half,
    freeAt = (x, z) => sstep(measures.free[0], measures.free[1], pastOf(x, z)),
    near = createShoreBend({ noise, freeAt, hard, seed }),
    away = createShoreBend({ noise, freeAt, hard, seed, finest: Infinity }),
    bent = [0, 0],
    bend = (x, z) => (pastOf(x, z) < DETAIL_WITHIN ? near : away)(x, z, bent);

  // The ground at a place, bent as the coast is; well clear of the water it is smoothed over the square it stands for.
  function groundAt(x, z) {
    const past = pastOf(x, z),
      [askX, askZ] = bend(x, z),
      exact = heightAt(askX, askZ);
    if (past <= 0 || exact <= sea + measures.smooth[0]) return exact;
    const spread = (measures.spread[0] + measures.spread[1] * past) * sstep(0, 160, past);
    let mean = exact;
    for (const [east, south] of AROUND) mean += heightAt(askX + spread * east, askZ + spread * south);
    mean /= AROUND.length + 1;
    return lerp(exact, Math.max(mean, sea + measures.smooth[0]), sstep(sea + measures.smooth[0], sea + measures.smooth[1], exact));
  }

  // the joint: rings from the square's edge outward, each with fewer points than the last
  const rings = [squareOutline(half, segments)];
  let outer = half,
    cells = segments;
  do {
    outer += (4 * outer) / cells;
    cells = Math.max(FEWEST, Math.ceil(cells * WIDER));
    rings.push(squareOutline(outer, cells));
  } while ((2 * outer) / cells < measures.joint && cells > FEWEST);
  outer += (4 * outer) / cells;

  // past it, the country on squares as fine as what lies on them
  const sheet = { x0: centerX - outer, z0: centerZ - outer, size: 2 * outer },
    grid = landEdgeGrid({
      sheet,
      groundAt,
      sea,
      reach: Math.ceil((reach - outer) / sheet.size),
      shape: {
        far: Math.max(1, Math.round(sheet.size / measures.far)),
        open: measures.open,
        shore: measures.shore,
        relief: [Infinity, 0],
        under: 0,
        sunk: 1,
      },
    }),
    country = landEdgeArrays(grid, () => 0, false);

  const places = [],
    indices = [],
    put = (a, b, c) => indices.push(a, b, c);
  let last = null;
  for (const { around, x, z } of rings) {
    const ring = around.map((round, i) => {
      places.push(centerX + x[i], 0, centerZ + z[i]);
      return [round, places.length / 3 - 1];
    });
    if (last) joinOutlines(last, ring, put);
    last = ring;
  }
  // the points of the country that are drawn, and among them those on its inner edge, in order round it
  const kept = new Map(),
    inner = [],
    pointOf = k => {
      let id = kept.get(k);
      if (id !== undefined) return id;
      const x = country.position[3 * k],
        z = country.position[3 * k + 2],
        across = x - centerX,
        along = z - centerZ,
        rim = outer - ON_EDGE;
      kept.set(k, (id = places.length / 3));
      places.push(x, 0, z);
      if (Math.max(Math.abs(across), Math.abs(along)) < outer + ON_EDGE) {
        const share = metres => (metres / outer + 1) / 2; // of a side, from its beginning
        let round;
        if (along < -rim && across < rim) round = share(across);
        else if (across > rim && along < rim) round = 1 + share(along);
        else if (along > rim && across > -rim) round = 2 + share(-across);
        else round = 3 + share(-along);
        inner.push([Math.max(0, round), id]);
      }
      return id;
    };
  for (let i = 0; i < country.index.length; i += 3)
    put(pointOf(country.index[i]), pointOf(country.index[i + 1]), pointOf(country.index[i + 2]));
  joinOutlines(
    last,
    inner.sort((a, b) => a[0] - b[0]),
    put,
  );

  const boundary = Uint32Array.from(rings[0].around, round => {
    const side = Math.floor(round),
      along = Math.round((round - side) * segments),
      column = [along, segments, segments - along, 0][side],
      row = [0, along, segments, segments - along][side];
    return row * (segments + 1) + column;
  });
  return {
    positions: Float32Array.from(places),
    indices: places.length / 3 > 65535 ? Uint32Array.from(indices) : Uint16Array.from(indices),
    boundary,
    heightAt: groundAt,
    tint: (x, z, height) => {
      const [askX, askZ] = bend(x, z);
      return tint(askX, askZ, height);
    },
  };
}
