/**
 * What natural ground is covered with at every point: how dry it lies, how damp, how stony, and how worn by feet. A country to begin from, areas
 * by outline or by a middle and a radius, and trodden ways, as rows of data; they meet softly and raggedly, as ground does. Its colour is told too, so that
 * grass takes the tone of the soil it grows from. Worker-safe.
 *
 * ```js
 * import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';
 *
 * const cover = createNaturalCover({
 *   country: 'steppe',
 *   areas: [{ x: 20, z: 0, radius: 9, soft: 5, damp: 1, dry: 0 }], // a wet hollow, green all summer
 *   ways: [{ line: [[-40, 6], [0, 2], [40, 9]], width: 1.2 }],
 * });
 * cover.at(0, 2, []); // [dry, damp, stony, worn], each 0 to 1: here it is trodden bare
 * ```
 *
 * `createNaturalGround` (`rendering/land/natural-ground.js`) draws it and `growGrass` (`rendering/plants/grass-about.js`) plants it.
 *
 * @level matter
 * @need ground that is damp in one place, stony in another and worn where people walk
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { checkRows } from '../../runtime/kinds/check-rows.js';
import { segmentDistance } from '../ground/path-field.js';

/**
 * Countries to begin from: `dry`, `damp`, `stony` and `worn`, shares of 1; `wander`, how far these stray from place to place; `grass`, its sward
 * (`OPEN_GRASS`); and the `tones` of its soil, sRGB hex: `grass`, `straw`, `earth`, `stones`, `rock` and the `sand` of a shore.
 */
export const COUNTRIES = Object.freeze({
  meadow: country([0.24, 0.3, 0.05, 0], 0.45, 'meadow', [0x67723f, 0x978c5c, 0x7b6b52, 0x8a8374, 0x7c7970, 0xb5a47e]),
  steppe: country([0.82, 0.04, 0.3, 0.06], 0.4, 'bunches', [0x787a4a, 0xa0906a, 0x8f7c5f, 0x978d7c, 0x857d6f, 0xbba983]),
  lawn: country([0.05, 0.3, 0, 0], 0.12, 'lawn', [0x60733c, 0x8a8653, 0x75674c, 0x8a8374, 0x7c7970, 0xb5a47e]),
  heath: country([0.55, 0.25, 0.35, 0.05], 0.6, 'bunches', [0x5d6138, 0x857448, 0x584b3a, 0x7d7a70, 0x6e6c66, 0xa89a7c]),
  waste: country([1, 0, 0.6, 0.75], 0.5, 'bunches', [0x84805a, 0xa39369, 0x9a8260, 0x9c9180, 0x8b8273, 0xbfae8a]),
});
function country([dry, damp, stony, worn], wander, grass, tones) {
  const [turf, straw, earth, stones, rock, sand] = tones;
  return Object.freeze({ dry, damp, stony, worn, wander, grass, tones: Object.freeze({ grass: turf, straw, earth, stones, rock, sand }) });
}

/** What a row of `areas` may hold: an outline (`points`), or a middle and a `radius`; what it does not say stays as the country has it. */
export const AREA_FIELDS = Object.freeze({
  'name?': 'text', // for whoever reads the data
  'points?': 'points', // its outline, metres
  'x?': 'number', // or its middle, to the east
  'z?': 'number', // and to the south
  'radius?': 'number', // and how far it reaches from there, metres
  'soft?': 'number', // metres over which it passes into what lies round it: 3 unless given
  'strays?': 'number', // metres its border wanders to either side in long bays, so that a line told by few points is no straight edge: 0 unless given
  'dry?': 'number', // 0 to 1: green, or cured to straw
  'damp?': 'number', // 0 to 1: rank and dark
  'stony?': 'number', // 0 to 1: its soil is stones
  'worn?': 'number', // 0 to 1: trodden until the earth lies bare
  'tones?': 'object', // of its own soil, sRGB hex, over the country's: needles under pines as its `straw`, a dug plot's `earth`
});
/** What a row of `ways` may hold: a path that feet have made, not a road that was laid. */
export const WAY_FIELDS = Object.freeze({
  'name?': 'text', // for whoever reads the data
  line: 'line', // its points in order, metres
  'width?': 'number', // metres: 1.1 unless given
  'soft?': 'number', // metres over which the grass comes back beside it: 0.9 unless given
  'worn?': 'number', // 0 to 1: 1 unless given
  'tones?': 'object', // of what feet have laid bare on it, sRGB hex, as an area's: its `earth`
});

/** What a row of `unmown` may hold: a strip of grass that nobody cuts, along a road, a fence, a wall or a stream. */
export const UNMOWN_FIELDS = Object.freeze({
  'name?': 'text', // for whoever reads the data
  line: 'line', // its middle, points in order, metres
  'width?': 'number', // metres: 1.1 unless given
  'soft?': 'number', // metres over which it gets shorter to either side: 0.9 unless given
  'tall?': 'number', // 0 to 1: 1 unless given
});

const SHARES = ['dry', 'damp', 'stony', 'worn'],
  TONES = ['grass', 'straw', 'earth', 'stones'], // those a colour is mixed of, in the order they are held in
  AREA_SOFT = 3,
  WAY = { width: 1.1, soft: 0.9, worn: 1 },
  CELL = 24, // metres a side of the squares the rows are looked up by
  STRAY = 0.55, // of its soft edge, how far a border strays to either side
  BAY = 4.5, // of what a border strays, how long its bays are
  HELD_SOFT = 1.4; // of the way between two points it is held at, the least a soft edge may be

const bytesOf = hex => [hex >> 16, (hex >> 8) & 255, hex & 255];
// A row as the sampler reads it: the stretches of its border or of its line, how far it reaches from them, the box beyond which it says nothing, and what
// it says. `isIn` tells whether a point is within its outline, if it has one.
function laid(row, { soft, stretches, reach = 0, isIn = null }) {
  const [xs, zs] = [0, 1].map(axis => stretches.flat().map(point => point[axis])),
    { strays = 0 } = row,
    out = reach + soft * (1 + STRAY) + strays;
  return {
    ...{ soft, stretches, reach, isIn, out, strays },
    says: SHARES.map(share => row[share] ?? null),
    tints: row.tones ? TONES.map(name => (row.tones[name] === undefined ? null : bytesOf(row.tones[name]))) : null,
    ...{ x0: Math.min(...xs) - out, x1: Math.max(...xs) + out, z0: Math.min(...zs) - out, z1: Math.max(...zs) + out },
  };
}
function areaOf(row, i) {
  const { points, x, z, radius, soft = AREA_SOFT } = row;
  if (points)
    return laid(row, {
      soft,
      stretches: points.map((point, k) => [point, points[(k + 1) % points.length]]),
      isIn: (px, pz) => insidePolygon(points, px, pz),
    });
  if (![x, z, radius].every(Number.isFinite)) throw new TypeError(`createNaturalCover: areas[${i}] has neither points nor x, z and radius`);
  return laid(row, { soft, stretches: [[[x, z], [x, z]]], reach: radius }); // prettier-ignore
}
function wayOf({ line, ...given }) {
  const { width, soft, worn, tones } = { ...WAY, ...given };
  return laid({ worn, tones }, { soft, stretches: line.slice(1).map((to, k) => [line[k], to]), reach: width / 2 });
}
const toNearest = (stretches, x, z) => stretches.reduce((least, [a, b]) => Math.min(least, segmentDistance(x, z, a, b)), Infinity);
// How far outside a row a point lies, metres; less than nought within it.
function outside({ stretches, reach, isIn }, x, z) {
  const away = toNearest(stretches, x, z);
  return isIn ? (isIn(x, z) ? -away : away) : away - reach;
}
// A row as it is within one square: only the stretches that are near enough to matter there; whole, with none left, where all of the square lies deep in it.
function inSquare(row, x0, z0) {
  const [x, z] = [x0 + CELL / 2, z0 + CELL / 2],
    stretches = row.stretches.filter(([a, b]) => segmentDistance(x, z, a, b) < row.out + CELL * Math.SQRT1_2);
  if (stretches.length) return [{ ...row, stretches }];
  return row.isIn?.(x, z) ? [{ ...row, isWhole: true }] : [];
}

// Rows by the squares they say something in, each square's found as it is first asked for.
function bySquares(rows) {
  const cells = new Map();
  let cell = null;
  return (x, z) => {
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    if (cell?.cx === cx && cell.cz === cz) return cell.rows;
    const key = `${cx},${cz}`;
    if (!cells.has(key)) {
      const [x0, z0] = [cx * CELL, cz * CELL];
      cells.set(key, {
        cx,
        cz,
        rows: rows
          .filter(row => row.x1 >= x0 && row.x0 <= x0 + CELL && row.z1 >= z0 && row.z0 <= z0 + CELL)
          .flatMap(row => inSquare(row, x0, z0)),
      });
    }
    cell = cells.get(key);
    return cell.rows;
  };
}

/**
 * @param {object} [options] All of it plain data, so that a worker can be handed the same.
 * @param {keyof typeof COUNTRIES} [options.country='meadow'] What lies where no row says otherwise.
 * @param {object[]} [options.areas=[]] Rows of {@link AREA_FIELDS}, each over those before it.
 * @param {object[]} [options.ways=[]] Rows of {@link WAY_FIELDS}, over all areas.
 * @param {object[]} [options.unmown=[]] Rows of {@link UNMOWN_FIELDS}: where a lawn is left to grow, as `growGrass` does.
 * @param {Partial<typeof COUNTRIES.meadow.tones>} [options.tones] Over the country's, sRGB hex.
 * @param {number} [options.seed=0] Another seed strays another way.
 * @param {number} [options.held=0] Metres between the points at which it will be held, as the corners of a land's squares: borders are then no finer than that, or they would show the squares
 *   as teeth. What draws them may roughen them again.
 * @returns {{ at: (x: number, z: number, out: number[]) => number[], colorAt: (x: number, z: number, out: number[]) => number[], unmownAt: (x: number, z: number) => number, tones: object, grass: string }}
 *   `at` writes `[dry, damp, stony, worn]`; `unmownAt` says how far the grass is left to grow there, 0 to 1; `colorAt` the ground's tone there, sRGB, 0 to 255, with the `tones` of its areas; `grass`, the sward that grows there.
 * @throws {TypeError} In one line, for a row that is wrong or a country there is not.
 */
export function createNaturalCover({
  country: named = 'meadow',
  areas = [],
  ways = [],
  unmown = [],
  tones = {},
  seed = 0,
  held: apart = 0,
} = {}) {
  if (!Object.hasOwn(COUNTRIES, named))
    throw new TypeError(`createNaturalCover: there is no country "${named}", only: ${Object.keys(COUNTRIES).join(', ')}`);
  checkRows('createNaturalCover', 'areas', areas, AREA_FIELDS);
  checkRows('createNaturalCover', 'ways', ways, WAY_FIELDS);
  checkRows('createNaturalCover', 'unmown', unmown, UNMOWN_FIELDS);
  const land = COUNTRIES[named],
    usual = SHARES.map(share => land[share]),
    softer = row => ({ ...row, soft: Math.max(row.soft ?? 0, apart * HELD_SOFT) }),
    rows = [
      ...areas.map((row, i) => areaOf(apart ? softer({ soft: AREA_SOFT, ...row }) : row, i)),
      ...ways.map(row => wayOf(apart ? softer({ soft: WAY.soft, ...row }) : row)),
    ],
    { vnoise } = createNoise(seed + 53),
    colours = { ...land.tones, ...tones },
    usualTints = TONES.flatMap(name => bytesOf(colours[name])),
    tints = [...usualTints], // the tones of the place that is asked for
    held = [0, 0, 0, 0],
    rowsAt = bySquares(rows),
    leftAt = bySquares(unmown.map(({ tall = 1, ...row }) => wayOf({ ...row, worn: tall })));

  // -1 to 1, in bays of about `long` metres with smaller ones in them
  const bayAt = (x, z, long) =>
    clamp((vnoise(x / long, z / long, 6) + 0.45 * vnoise((x / long) * 2.7, (z / long) * 2.7, 7) - 0.725) * 1.9, -1, 1);
  const at = (x, z, out) => sample(x, z, out, null);
  // the shares there, and into `tinted`, where it is given, the tones they are of
  function sample(x, z, out, tinted) {
    const broad = vnoise(x / 47, z / 47, 1) - 0.5,
      small = vnoise(x / 11, z / 11, 2) - 0.5,
      stray = land.wander * (broad * 1.1 + small * 0.6);
    out[0] = clamp(usual[0] + stray, 0, 1);
    out[1] = clamp(usual[1] - stray * 0.8, 0, 1);
    out[2] = clamp(usual[2] + land.wander * (small * 0.9 - broad * 0.3) * (0.3 + usual[2]), 0, 1);
    out[3] = usual[3] ? clamp(usual[3] + small * 0.8, 0, 1) : 0;
    if (!rows.length) return out;
    const near = apart ? 0 : vnoise(x / 2.3, z / 2.3, 3) + 0.5 * vnoise(x / 0.9, z / 0.9, 4) - 0.75; // about -0.75 to 0.75
    for (const row of rowsAt(x, z)) {
      if (x < row.x0 || x > row.x1 || z < row.z0 || z > row.z1) continue;
      const { soft, says, isWhole, strays, tints: own } = row,
        share = isWhole
          ? 1
          : 1 - sstep(-soft * 0.35, soft, outside(row, x, z) + near * soft * STRAY + (strays && strays * bayAt(x, z, strays * BAY)));
      if (share <= 0) continue;
      for (let i = 0; i < 4; i++) if (says[i] !== null) out[i] = lerp(out[i], says[i], share);
      if (tinted && own) for (let i = 0; i < 12; i++) if (own[(i / 3) | 0]) tinted[i] = lerp(tinted[i], own[(i / 3) | 0][i % 3], share);
    }
    return out;
  }
  // as far as the strip that says most
  function unmownAt(x, z) {
    let most = 0;
    if (!unmown.length) return most;
    const near = (vnoise(x / 1.7, z / 1.7, 5) - 0.5) * STRAY;
    for (const { soft, says, isWhole, ...row } of leftAt(x, z))
      most = Math.max(most, says[3] * (isWhole ? 1 : 1 - sstep(-soft * 0.35, soft, outside(row, x, z) + near * soft)));
    return most;
  }
  function colorAt(x, z, out) {
    for (let i = 0; i < 12; i++) tints[i] = usualTints[i];
    const [dry, damp, stony, worn] = sample(x, z, held, tints),
      straw = sstep(0.2, 0.8, dry - 0.4 * damp),
      stones = sstep(0.35, 0.75, stony),
      bare = sstep(0.36, 0.62, worn);
    for (let i = 0; i < 3; i++)
      out[i] = Math.round(lerp(lerp(tints[i], tints[i + 3], straw), lerp(tints[i + 6], tints[i + 9], stones), bare)); // tables are read by it
    return out;
  }
  return { at, colorAt, unmownAt, tones: colours, grass: land.grass };
}

/**
 * A cover painted as a map, four bytes a texel (dry, damp, stony, worn), for a shader or a chart: what a worker does.
 * @param {object} options
 * @param {object} options.cover What {@link createNaturalCover} takes.
 * @param {number} options.span Metres along a side of the square it holds.
 * @param {number[]} [options.middle=[0, 0]] Its middle, `[x, z]`.
 * @param {number} [options.texels=1024] Texels along a side.
 * @param {[number, number]} [options.rows] The rows of texels to paint, from one to before another, where several workers share the map; all unless given.
 * @returns {Uint8Array} Row by row, z growing.
 */
export function paintNaturalCover({ cover, span, middle: [mx, mz] = [0, 0], texels = 1024, rows: [from, to] = [0, texels] }) {
  const { at } = createNaturalCover(cover),
    map = new Uint8Array((to - from) * texels * 4),
    shares = [0, 0, 0, 0],
    step = span / texels;
  for (let row = from, k = 0; row < to; row++)
    for (let col = 0; col < texels; col++) {
      at(mx - span / 2 + (col + 0.5) * step, mz - span / 2 + (row + 0.5) * step, shares);
      for (const share of shares) map[k++] = Math.round(share * 255);
    }
  return map;
}
