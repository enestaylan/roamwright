/**
 * What people keep on a flat roof they live under: a line of washing between two posts, the sun's own boiler with its tank and panels, a table with chairs under a cloth, pots of plants, and the
 * patches where its covering was mended. Each stands round the origin of a frame on the roof; `buildRoofThing` (city-roof-things.js) takes them by name, and a style's `onRoof` says how often a
 * house has each. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildHouse } from 'roamwright/geometry/towns/city-building.js';
 * import { LEVEL } from 'roamwright/geometry/towns/city-window.js';
 * import { washingLine } from 'roamwright/geometry/towns/roof-life.js';
 *
 * const footprint = [[0, 0], [14, 0], [14, -16], [0, -16]],
 *   lived = { like: 'slab', onRoof: [['washing', 2], ['sunBoiler', 1], ['seats', 1], ['pots', 1]] },
 *   bare = { like: 'slab' };
 * const [full, empty] = [lived, bare].map(style => buildHouse({ footprint, height: 15, seed: 3, age: 50, style }));
 * console.log(full.walls.position.length > empty.walls.position.length); // true
 *
 * // or one by itself, in a yard
 * const walls = new CityFaces().place({ x: 0, y: 0, z: 5, ax: 1, az: 0, nx: 0, nz: 1 });
 * washingLine({ walls, dress: { seed: 1 }, level: LEVEL.near }, 0.6);
 * ```
 *
 * @level part
 * @need washing, a solar water heater, a table under a cloth and pots of plants on a flat roof
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { LEVEL } from './city-window.js';

// Linear colours.
const STEEL = [0.42, 0.43, 0.43],
  RUST = [0.16, 0.09, 0.055],
  DARK = [0.02, 0.03, 0.055],
  CLAY = [0.36, 0.15, 0.08],
  TINS = [[0.5, 0.46, 0.38], [0.06, 0.13, 0.22], CLAY, CLAY], // what plants stand in: oil tins and pots
  LEAVES = [[0.07, 0.15, 0.04], [0.12, 0.2, 0.06], [0.05, 0.11, 0.045]], // prettier-ignore
  BLOOMS = [[0.55, 0.03, 0.05], [0.62, 0.2, 0.3], [0.7, 0.62, 0.5]], // prettier-ignore
  LINENS = [[0.72, 0.71, 0.68], [0.68, 0.68, 0.7], [0.14, 0.22, 0.4], [0.5, 0.1, 0.09], [0.6, 0.48, 0.26], [0.09, 0.1, 0.12], [0.3, 0.42, 0.36]], // prettier-ignore
  CANVAS = [[0.52, 0.1, 0.07], [0.62, 0.58, 0.48], [0.08, 0.2, 0.3], [0.24, 0.3, 0.16]], // prettier-ignore
  PLASTIC = [[0.62, 0.62, 0.6], [0.32, 0.2, 0.11], [0.1, 0.22, 0.36]]; // prettier-ignore

const some = (list, pick, k) => list[Math.floor(((pick * 97.3 + k * 0.618) % 1) * list.length)],
  share = (pick, k) => (pick * 53.7 + k * 0.7548) % 1;

/**
 * A line of washing: sheets, towels and shirts between two posts.
 *
 * @param {import('./city-window.js').HouseWork} work The house: its `walls` with the frame set, its `dress`, whose `seed` picks the wear, and its `level`.
 * @param {number} pick 0 to 1: how long, and what hangs there.
 */
export function washingLine(work, pick) {
  const { walls, dress, level } = work,
    half = 1.6 + pick * 1.3,
    high = 1.95,
    sag = u => high - 0.1 * (1 - (u / half) ** 2),
    lines = pick > 0.45 ? [-0.32, 0.32] : [0];
  walls.use(SURFACE.metal, RUST, 0.8, dress.seed);
  for (const u of [-half, half]) {
    walls.bar([u, 0, 0], [u, high + 0.05, 0], 0.028);
    if (lines.length > 1) walls.bar([u, high, -0.4], [u, high, 0.4], 0.02);
  }
  for (const [row, out] of lines.entries()) {
    if (level === LEVEL.near) {
      walls.use(SURFACE.metal, STEEL, 0.4, dress.seed);
      for (let i = 0; i < 4; i++) {
        const [a, b] = [i, i + 1].map(k => -half + (half * k) / 2);
        walls.bar([a, sag(a), out], [b, sag(b), out], 0.006);
      }
    }
    for (let u = -half + 0.2, k = row * 11; u < half - 0.4; k++) {
      const wide = 0.42 + 0.95 * share(pick, k) ** 2,
        long = 0.5 + 0.75 * share(pick, k + 5),
        to = Math.min(half - 0.12, u + wide),
        away = (share(pick, k + 9) - 0.5) * 0.24; // the wind has it
      walls.use(SURFACE.cloth, some(LINENS, pick, k), 0.15, dress.seed);
      const corners = [[u, sag(u) - long, out + away], [to, sag(to) - long, out + away], [u, sag(u), out], [to, sag(to), out]]; // prettier-ignore
      walls.face(corners);
      walls.face([1, 0, 3, 2].map(i => corners[i]));
      u = to + 0.06 + 0.3 * share(pick, k + 3);
    }
  }
}

/**
 * The sun's own boiler: a tank lying on a frame over two dark panels that lean to the south, or to wherever its frame looks.
 *
 * @param {import('./city-window.js').HouseWork} work The house, with its `walls`, `dress` and `level`.
 * @param {number} pick 0 to 1: how many panels it has, and whether its tank is of steel or of plastic.
 */
export function sunBoiler(work, pick) {
  const { walls, dress, level } = work,
    panels = pick > 0.6 ? 3 : 2,
    half = panels * 0.52,
    high = 1.75;
  walls.use(SURFACE.metal, RUST, 0.7, dress.seed);
  for (const u of [-half + 0.1, half - 0.1]) {
    walls.bar([u, 0, -0.55], [u, high, -0.55], 0.03);
    walls.bar([u, 0.2, 0.95], [u, high - 0.25, -0.5], 0.03);
  }
  // the panels
  const [low, top] = [[0.24, 1], [high - 0.22, -0.42]]; // prettier-ignore
  for (let i = 0; i < panels; i++) {
    const [a, b] = [-half + i * 1.04 + 0.03, -half + (i + 1) * 1.04 - 0.03],
      corners = [[a, low[0], low[1]], [b, low[0], low[1]], [a, top[0], top[1]], [b, top[0], top[1]]]; // prettier-ignore
    walls.use(SURFACE.metal, DARK, 0.1, dress.seed);
    walls.face(corners);
    walls.use(SURFACE.metal, STEEL, 0.5, dress.seed);
    walls.face([1, 0, 3, 2].map(k => corners[k]));
  }
  // the tank, a drum lying down
  const radius = 0.28,
    sides = level === LEVEL.far ? 6 : 12,
    at = angle => [high + 0.22 + Math.sin(angle) * radius, -0.6 + Math.cos(angle) * radius];
  walls.use(pick < 0.5 ? SURFACE.metal : SURFACE.paint, pick < 0.5 ? STEEL : PLASTIC[0], 0.4, dress.seed);
  for (let i = 0; i < sides; i++) {
    const [[v0, o0], [v1, o1]] = [i, i + 1].map(k => at((-k / sides) * 2 * Math.PI)),
      middle = [high + 0.22, -0.6];
    walls.face([[-half, v1, o1], [half, v1, o1], [-half, v0, o0], [half, v0, o0]]); // prettier-ignore
    for (const [end, one, two] of [[half, [v0, o0], [v1, o1]], [-half, [v1, o1], [v0, o0]]]) // prettier-ignore
      walls.face([[end, ...two], [end, ...one], [end, ...middle], [end, ...middle]]); // prettier-ignore
  }
}

/**
 * A table with chairs round it, on most roofs under a cloth on four posts.
 *
 * @param {import('./city-window.js').HouseWork} work The house, with its `walls`, `dress` and `level`.
 * @param {number} pick 0 to 1: whether it has its cloth, and the colours.
 */
export function roofSeats(work, pick) {
  const { walls, dress, level } = work,
    chairs = 2 + Math.floor(pick * 2.99),
    plastic = some(PLASTIC, pick, 1);
  if (pick > 0.3) {
    walls.use(SURFACE.metal, RUST, 0.6, dress.seed);
    for (const u of [-1.5, 1.5]) for (const out of [-1.2, 1.2]) walls.bar([u, 0, out], [u, out < 0 ? 2.45 : 2.15, out], 0.03);
    walls.use(SURFACE.cloth, some(CANVAS, pick, 2), 0.5, dress.seed);
    const corners = [[-1.62, 2.14, 1.32], [1.62, 2.14, 1.32], [-1.62, 2.46, -1.32], [1.62, 2.46, -1.32]]; // prettier-ignore
    walls.face(corners);
    walls.face([1, 0, 3, 2].map(i => corners[i]));
  }
  if (level === LEVEL.far) return;
  walls.use(SURFACE.paint, plastic, 0.4, dress.seed);
  walls.slab([-0.55, 0.55], [0.7, 0.74], [-0.4, 0.4], SIDE.all);
  for (const u of [-0.48, 0.48]) for (const out of [-0.33, 0.33]) walls.bar([u, 0, out], [u, 0.7, out], 0.02);
  for (let i = 0; i < chairs; i++) {
    const [u, out] = [[-0.95, 0], [0.95, 0.1], [0.1, 0.85], [-0.2, -0.85]][i], // prettier-ignore
      back = Math.abs(u) > 0.5 ? [Math.sign(u) * 0.2, 0] : [0, Math.sign(out) * 0.2];
    walls.slab([u - 0.21, u + 0.21], [0.42, 0.45], [out - 0.21, out + 0.21], SIDE.all);
    if (level === LEVEL.near)
      for (const a of [-0.18, 0.18]) for (const b of [-0.18, 0.18]) walls.bar([u + a, 0, out + b], [u + a, 0.42, out + b], 0.014);
    const [halfWide, halfDeep] = back[0] ? [0.015, 0.2] : [0.2, 0.015];
    walls.slab(
      [u + back[0] - halfWide, u + back[0] + halfWide],
      [0.45, 0.86],
      [out + back[1] - halfDeep, out + back[1] + halfDeep],
      SIDE.all,
    );
  }
}

/**
 * Pots and old tins with plants in them, in a loose row.
 *
 * @param {import('./city-window.js').HouseWork} work The house, with its `walls`, `dress` and `level`.
 * @param {number} pick 0 to 1: how many, and which.
 */
export function roofPots(work, pick) {
  const { walls, dress, level } = work,
    count = 3 + Math.floor(pick * 5),
    sides = level === LEVEL.far ? 5 : 8;
  for (let i = 0; i < count; i++) {
    const size = 0.13 + 0.13 * share(pick, i),
      u = (i - (count - 1) / 2) * 0.52,
      out = (share(pick, i + 7) - 0.5) * 0.4,
      tall = size * (1.6 + 2.6 * share(pick, i + 3));
    walls.use(SURFACE.paint, some(TINS, pick, i), 0.6, dress.seed);
    walls.drum([u, 0, out], size * 1.7, [size * 0.8, size], { sides });
    walls.use(SURFACE.grass, some(LEAVES, pick, i), 0.2, dress.seed);
    walls.drum([u, size * 1.6, out], tall * 0.5, [size * 0.7, size * 1.7], { sides, capped: false });
    if (share(pick, i + 13) < 0.4) walls.use(SURFACE.grass, some(BLOOMS, pick, i), 0.1, dress.seed);
    walls.drum([u, size * 1.6 + tall * 0.5, out], tall * 0.5, [size * 1.7, size * 0.5], { sides });
  }
}

/**
 * Sheets of new felt over a leak, and the darker ones of years before.
 *
 * @param {import('./city-window.js').HouseWork} work The house, with its `walls`, `dress` and `level`.
 * @param {number} pick 0 to 1: how large, and how many.
 */
export function mendedFelt(work, pick) {
  const { walls, dress } = work,
    count = 2 + Math.floor(pick * 3);
  for (let i = 0; i < count; i++) {
    const [half, broad] = [0.5 + 1.1 * share(pick, i), 0.35 + 0.7 * share(pick, i + 4)],
      [u, out] = [(share(pick, i + 1) - 0.5) * 2, (share(pick, i + 2) - 0.5) * 2],
      by = share(pick, i + 6) < 0.55 ? 0.45 : 2.1;
    walls.use(
      SURFACE.felt,
      dress.roof.colour.map(n => Math.min(0.5, n * by)),
      0.6,
      dress.seed + i,
    );
    walls.slab([u - half, u + half], [0, 0.02 + i * 0.004], [out - broad, out + broad], SIDE.top);
  }
}
