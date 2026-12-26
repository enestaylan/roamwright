/**
 * Pure cartographic relief generation and terrain-sheet pixel shading: coastline fractalisation,
 * mountain-range peak placement, forest/dune scatter, route midpoints, and hillshaded or parchment
 * terrain-grid colours. Worker-safe: imports nothing of Three.js or the DOM.
 *
 * ```js
 * const marks = buildAtlasMarks({
 *   lands: [{ poly: [[40, 40], [300, 60], [260, 240], [60, 200]] }],
 *   relief: [{ kind: 'range', pts: [[90, 90], [200, 120]], w: 20 }],
 * });
 * console.log(Object.keys(marks), routeLength([[0, 0], [30, 40]])); // 50
 * ```
 *
 * @level page
 * @need coasts, ranges and woods of a drawn map as plain points, for a worker or a test
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { crestOf } from '../../math/land/mountain-ranges-shape.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const DEFAULT_PEAK_SIZE = 4.6;
const DEFAULT_TREE_GAP = 4.4;
const DEFAULT_DUNE_GAP = 9;
const DEFAULT_PARCHMENT = Object.freeze([206, 192, 154]);
const DEFAULT_WATER = Object.freeze([46, 92, 122]);
const DEFAULT_WATER_PLAIN = Object.freeze([96, 138, 160]);
const _normal = [0, 0, 0];

/**
 * Breaks each straight run of a land polygon into wavy bays and headlands using `random`.
 *
 * @param {{ poly: ReadonlyArray<[number, number]> }} land Polygon specification.
 * @param {() => number} random Deterministic PRNG in `[0, 1)`.
 * @returns {Array<[number, number]>} Subdivided coastline points in sheet units.
 */
export function brokenCoast(land, random) {
  const out = [];
  const big = land.poly.length > 12;
  for (let i = 0; i < land.poly.length; i++) {
    const a = land.poly[i];
    const b = land.poly[(i + 1) % land.poly.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const n = Math.max(1, Math.round(len / 9));
    const amp = Math.min(len * 0.16, big ? 9 : 4);
    const phase = random() * 9;
    const waves = 1 + random() * 2;
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const o = (Math.sin(t * Math.PI * waves * 2 + phase) * 0.6 + (random() - 0.5) * 0.9) * amp * Math.sin(Math.PI * t);
      out.push([a[0] + dx * t - (dy / len) * o, a[1] + dy * t + (dx / len) * o]);
    }
  }
  return out;
}

/**
 * Distributes mountain peaks in rows along a range polyline, tapering slightly toward its edges.
 *
 * @param {() => number} random Deterministic PRNG in `[0, 1)`.
 * @param {{ pts: ReadonlyArray<[number, number]>, w: number, size?: number }} range Range definition.
 * @param {Array<{ x: number, y: number, s: number }>} out Output array appended in place.
 */
export function rangePeaks(random, { pts, w: width, size = DEFAULT_PEAK_SIZE }, out) {
  const rows = Math.max(1, Math.round(width / (size * 0.75)));
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / (size * 1.25)));
    for (let j = 0; j < n; j++) {
      for (let r = 0; r < rows; r++) {
        const t = (j + random()) / n;
        const off = (((r + 0.2 + 0.6 * random()) / rows) * 2 - 1) * width;
        out.push({
          x: ax + (bx - ax) * t - ((by - ay) / len) * off,
          y: ay + (by - ay) * t + ((bx - ax) / len) * off,
          s: size * (0.65 + 0.6 * random()) * (1 - (0.35 * Math.abs(off)) / width),
        });
      }
    }
  }
}

/**
 * Scatters cartographic marks (trees, dunes) on a jittered grid inside a rotated ellipse.
 *
 * @param {() => number} random Deterministic PRNG in `[0, 1)`.
 * @param {{ at: [number, number], r: [number, number], turn?: number }} patch Ellipse patch.
 * @param {number} gap Nominal grid spacing in sheet units.
 * @param {number} size Base mark size in sheet units.
 * @param {Array<{ x: number, y: number, s: number }>} out Output array appended in place.
 */
export function scatterReliefMarks(random, { at, r: radii, turn = 0 }, gap, size, out) {
  const cosTurn = Math.cos(turn);
  const sinTurn = Math.sin(turn);
  for (let v = -radii[1]; v <= radii[1]; v += gap) {
    for (let q = -radii[0]; q <= radii[0]; q += gap) {
      const px = q + (random() - 0.5) * gap;
      const py = v + (random() - 0.5) * gap;
      if ((px / radii[0]) ** 2 + (py / radii[1]) ** 2 < 1) {
        out.push({
          x: at[0] + px * cosTurn - py * sinTurn,
          y: at[1] + px * sinTurn + py * cosTurn,
          s: size * (0.75 + 0.5 * random()),
        });
      }
    }
  }
}

/**
 * Computes the midpoint of a voyage route curve where its ship icon sits.
 *
 * @param {ReadonlyArray<[number, number]>} pts Route control points.
 * @returns {[number, number]} Midpoint `[x, y]` in sheet units.
 */
export function routeMidpoint(pts) {
  const j = (pts.length - 1) >> 1;
  const a = pts[j - 1] ?? pts[j];
  const b = pts[j];
  const c = pts[j + 1];
  return pts.length === 3 ? [a[0] / 4 + b[0] / 2 + c[0] / 4, a[1] / 4 + b[1] / 2 + c[1] / 4] : [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
}

/**
 * Total straight-segment length of a polyline in sheet units.
 *
 * @param {ReadonlyArray<[number, number]>} pts
 * @returns {number}
 */
export function routeLength(pts) {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) sum += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return sum;
}

/**
 * The relief of a land that stands in the world, as the sheet of the whole world draws it (`buildAtlasMarks`): from the land's own data, so
 * that the two never part.
 *
 * @param {{ uplands?: object[], forests?: object[], deserts?: object[], lakes?: object[] }} land Its ranges as `createMountainRanges` takes
 *   them, with their height `h`, and `{ x, z, rx, rz }` of what lies flat, all in metres.
 * @param {{ toAtlas: (x: number, z: number) => [number, number], unit: number }} on Where a point of the land is on the sheet, and how many
 *   metres make a unit of it.
 * @returns {object[]} Entries for `relief`.
 */
export function reliefOfLand({ uplands = [], forests = [], deserts = [], lakes = [] }, { toAtlas, unit }) {
  const patches = (k, list) => list.map(({ x, z, rx, rz }) => ({ k, at: toAtlas(x, z), r: [rx / unit, rz / unit] })),
    ranges = uplands.map(upland => {
      const { line, wide } = crestOf(upland);
      return { k: 'range', pts: line.map(([x, z]) => toAtlas(x, z)), w: (wide / unit) * 0.6, size: 2 + upland.h / 60 };
    });
  return [...ranges, ...patches('forest', forests), ...patches('desert', deserts), ...patches('water', lakes)];
}

/**
 * Generates all deterministic cartographic atlas marks (broken coasts, land mottle, mountain peaks,
 * forest trees, desert dunes, and route midpoints/lengths) without touching Canvas or Path2D.
 *
 * @param {object} options
 * @param {ReadonlyArray<{ poly: ReadonlyArray<[number, number]>, fade?: number[] }>} options.lands Continent/island polygons.
 * @param {ReadonlyArray<object>} [options.relief=[]] Relief entries (`range`, `forest`, `desert`, `plateau`, `water`).
 * @param {ReadonlyArray<ReadonlyArray<[number, number]>>} [options.rivers=[]] River polylines in sheet units.
 * @param {ReadonlyArray<{ pts: ReadonlyArray<[number, number]> }>} [options.routes=[]] Sea/trade routes.
 * @param {number} [options.seed=4411] PRNG seed used when `random` is omitted.
 * @param {() => number} [options.random] Optional seeded PRNG function.
 * @param {number} [options.treeGap=4.4] Tree scatter spacing in sheet units.
 * @param {number} [options.duneGap=9] Dune scatter spacing in sheet units.
 * @returns {{ coasts: Array<{ fine: Array<[number, number]>, fade?: number[] }>, relief: Array<object>,
 *   peaks: Array<{ x: number, y: number, s: number }>, trees: Array<{ x: number, y: number, s: number }>,
 *   dunes: Array<{ x: number, y: number, s: number }>, mottle: Array<{ x: number, y: number, r: number, turn: number, dark: boolean }>,
 *   rivers: Array<ReadonlyArray<[number, number]>>, routes: Array<object> }}
 */
export function buildAtlasMarks({
  lands,
  relief = [],
  rivers = [],
  routes = [],
  seed = 4411,
  random = mulberry32(seed),
  treeGap = DEFAULT_TREE_GAP,
  duneGap = DEFAULT_DUNE_GAP,
}) {
  const coasts = lands.map(land => ({ fine: brokenCoast(land, random), fade: land.fade }));
  const marks = {
    coasts,
    relief: [...relief],
    peaks: [],
    trees: [],
    dunes: [],
    mottle: [],
    rivers: [...rivers],
    routes: [],
  };
  for (let c = 0; c < coasts.length; c++) {
    const fine = coasts[c].fine;
    for (let i = 0; i < fine.length / 2; i++) {
      const point = fine[(random() * fine.length) | 0];
      marks.mottle.push({
        x: point[0] + (random() - 0.5) * 420,
        y: point[1] + (random() - 0.5) * 420,
        r: 8 + random() * 30,
        turn: random() * 3,
        dark: random() < 0.5,
      });
    }
  }
  for (let i = 0; i < marks.relief.length; i++) {
    const mark = marks.relief[i];
    if (mark.k === 'range') rangePeaks(random, mark, marks.peaks);
    else if (mark.k === 'forest') scatterReliefMarks(random, mark, treeGap, 2, marks.trees);
    else if (mark.k === 'desert') scatterReliefMarks(random, mark, duneGap, 3.4, marks.dunes);
  }
  marks.peaks.sort((p, q) => p.y - q.y);
  marks.trees.sort((p, q) => p.y - q.y);
  marks.routes = routes.map(route => ({
    ...route,
    mid: routeMidpoint(route.pts),
    len: routeLength(route.pts),
  }));
  return marks;
}

/**
 * Computes one pixel's RGB colour on a land's baked terrain map sheet: either hillshaded from the
 * land's terrain colours and surface normals, or flat parchment tinted with value noise, blended
 * with water wherever `land.depth(index) > 0`.
 *
 * @param {{ colors: ArrayLike<number>, stride: number, normal: (index: number, out: number[]) => number[], depth: (index: number) => number }} land
 * @param {number} index Flat grid cell index (`j * stride + i`).
 * @param {boolean} shaded True for hillshaded terrain colours, false for parchment mode.
 * @param {number[]} out 3-element output RGB array (0..255) written in place.
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.noise] 2D value noise in `[0, 1]` for parchment mottling.
 * @param {ReadonlyArray<number>} [options.parchment=[206, 192, 154]] Base parchment RGB.
 * @param {ReadonlyArray<number>} [options.water=[46, 92, 122]] Water RGB on shaded sheets.
 * @param {ReadonlyArray<number>} [options.waterPlain=[96, 138, 160]] Water RGB on parchment sheets.
 * @returns {number[]} The `out` RGB array.
 */
export function shadeTerrainPixel(
  land,
  index,
  shaded,
  out,
  { noise = () => 0.5, parchment = DEFAULT_PARCHMENT, water = DEFAULT_WATER, waterPlain = DEFAULT_WATER_PLAIN } = {},
) {
  const colors = land.colors;
  const stride = land.stride;
  if (shaded) {
    const N = land.normal(index, _normal);
    const shade = clamp(0.5 + 0.85 * (N[0] * -0.5 + N[1] * 0.68 + N[2] * -0.5), 0.35, 1.25);
    for (let c = 0; c < 3; c++) out[c] = colors[index * 3 + c] * shade;
  } else {
    const tone = 0.94 + 0.06 * noise((index % stride) / 9, ((index / stride) | 0) / 9, 88);
    for (let c = 0; c < 3; c++) out[c] = parchment[c] * tone;
  }
  const deep = land.depth(index);
  if (deep > 0) {
    const t = 0.55 + 0.4 * sstep(0, 3, deep);
    const tint = shaded ? water : waterPlain;
    for (let c = 0; c < 3; c++) out[c] = lerp(out[c], tint[c], t);
  }
  return out;
}
