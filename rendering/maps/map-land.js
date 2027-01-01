/**
 * Makes the land a map draws (`rendering/maps/world-map.js`) from what a world has: a height function, the level of its water, its roads,
 * rivers, houses and places. The sheet is painted here, shaded by the light on its slopes, in colours of the country unless the world
 * gives its own.
 * @level page
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createNoise } from '../../math/numbers/noise.js';
import { spaceFlightExtent } from '../../motion/solids/spaces.js';
import { checkRows } from '../../runtime/kinds/check-rows.js';
import { atOnce, inBreaths } from '../../runtime/frames/in-steps.js';
import { spaceSheetWork } from './map-relief.js';

const BESIDE = 30; // metres of country drawn round the ground a visitor can reach
const METRES_A_POINT = 2; // of the sheet, within its fewest and most points a side
const FEWEST_POINTS = 256; // a shore stays a line where a small map stands close to it
const MOST_POINTS = 512;

/** The colours of a sheet, sRGB 0 to 255: its ground from the shore up and where it is steep, its water, and its houses without a colour of their own. */
export const MAP_LAND_COLOURS = Object.freeze({
  shore: [201, 187, 146],
  low: [128, 141, 94],
  high: [150, 140, 104],
  steep: [128, 121, 110],
  water: [46, 92, 122],
  house: [156, 118, 86],
});

/**
 * Colours a sheet by height and steepness: sand along the water, green lowland, browner hills, bare rock where it is steep.
 *
 * @param {(x: number, z: number) => number} ground
 * @param {number} [waterLevel] Metres; no shore is drawn where there is none.
 * @param {object} [options]
 * @param {Partial<typeof MAP_LAND_COLOURS>} [options.colours] Over {@link MAP_LAND_COLOURS}.
 * @param {number} [options.hills=60] Metres over the water at which the land is all hill.
 * @returns {(x: number, z: number, height: number) => number[]} The colour of a point; the array is used again for the next.
 */
export function landTint(ground, waterLevel = NaN, { colours: changes = {}, hills = 60 } = {}) {
  const colours = { ...MAP_LAND_COLOURS, ...changes },
    out = [0, 0, 0],
    level = Number.isFinite(waterLevel) ? waterLevel : 0;
  return (x, z, height) => {
    const over = height - level,
      slope = Math.hypot(ground(x + 1, z) - height, ground(x, z + 1) - height),
      hill = sstep(0.1, 1, over / hills),
      sand = Number.isFinite(waterLevel) ? 1 - sstep(0.5, 3, over) : 0,
      rock = sstep(0.55, 1.1, slope);
    for (let c = 0; c < 3; c++)
      out[c] = lerp(lerp(lerp(colours.low[c], colours.high[c], hill), colours.shore[c], sand), colours.steep[c], rock);
    return out;
  };
}

// A road or river as the sheet strokes it, every second point of `fine`: a line given by its corners gets its middles too.
function fineLine(line) {
  if (line.fine) return line;
  const points = line.line ?? line.points,
    fine = [];
  points.forEach(([x, z], i) => {
    const next = points[i + 1];
    fine.push([x, z]);
    if (next) fine.push([(x + next[0]) / 2, (z + next[1]) / 2]);
  });
  return { ...line, fine, w: line.w ?? line.width ?? 4 };
}

/**
 * @param {object} land What a world says of its land. One that has its painted sheet already (`base`, `locations`) is taken as it is.
 * @param {string} [land.name='The land']
 * @param {string} [land.id='world']
 * @param {string} [land.sub] A line about it, under the map's heading.
 * @param {(x: number, z: number) => number} [land.ground] Its height, metres; that of `spaces` unless given.
 * @param {number} [land.waterLevel] Metres; ground below it is drawn as water.
 * @param {number} [land.x0] Its square's west edge, metres; with `z0` and `size`. Left out, it is the ground of `spaces`.
 * @param {number} [land.z0] Its north edge.
 * @param {number} [land.size] Its side.
 * @param {{ x: number, z: number }} [land.middle] The middle of what is built there: the map opens on it while the visitor is near.
 * @param {number} [land.reach] How far the small map shows of it, metres from the middle to the rim; by its own width unless given.
 * @param {(x: number, z: number, height: number) => ArrayLike<number>} [land.tint] Its colour, sRGB 0 to 255; {@link landTint} unless given.
 * @param {{ line: number[][], name?: string, width?: number }[]} [land.roads=[]] `line` its corners `[x, z]`, metres.
 * @param {{ line: number[][], width: number }[]} [land.streets] A town's streets, drawn as they lie at their own width, metres.
 * @param {{ line: number[][], name?: string, width?: number }[]} [land.rivers=[]]
 * @param {object[]} [land.houses=[]] Each `{ outline }`, its corners, or `{ x, z, w, d, rot }`; `colour` any CSS colour.
 * @param {object} options
 * @param {object[]} options.places The world's places, each `{ name, x, z, kind }`.
 * @param {object} [options.spaces] The world's `createSpaces`, for its ground and its bounds.
 * @param {Partial<typeof MAP_LAND_COLOURS>} [options.colours] Over {@link MAP_LAND_COLOURS}; a land with a `tint` has its ground from that.
 * @param {object} [options.host=globalThis]
 * @returns {object} The land as `createMapPanel` and `paintLandSheet` read it, its sheet painted when it is first asked for, or by `paintAhead`.
 */
export function makeMapLand(land, { places, spaces = null, colours = {}, host = globalThis }) {
  if (land.base) return Object.assign(land, { locations: land.locations ?? places, plots: land.plots ?? [] });
  const space = spaces?.space ?? null,
    ground = land.ground ?? space?.ground,
    {
      id = space?.id ?? 'world',
      name = 'The land',
      roads = [],
      streets = [],
      rivers = [],
      houses = [],
      waterLevel = space?.waterLevel,
    } = land;
  if (typeof ground !== 'function')
    throw new TypeError('createWorldMap: land.ground is missing: give the height of the ground, (x, z) => metres, or `spaces`');
  let { x0, z0, size } = land;
  if (size === undefined) {
    const extent = space && spaceFlightExtent(space, BESIDE),
      half = extent ? Math.max(extent.bx, extent.bz) : Infinity;
    if (!Number.isFinite(half))
      throw new TypeError('createWorldMap: land.size is missing: give the square of ground it shows, { x0, z0, size } in metres');
    x0 = extent.cx - half;
    z0 = extent.cz - half;
    size = half * 2;
  }
  for (const [option, lines] of Object.entries({ 'land.roads': roads, 'land.streets': streets, 'land.rivers': rivers }))
    checkRows(
      'createWorldMap',
      option,
      checkRows('createWorldMap', option, lines, {}).map(row => ({ name: row.name, line: row.line ?? row.points ?? row.fine })),
      { line: 'line' },
    );
  const stride = Math.round(clamp(size / METRES_A_POINT, FEWEST_POINTS, MOST_POINTS)),
    chart = { ground, waterLevel, mapTint: land.tint ?? landTint(ground, waterLevel, { colours }) },
    { water, house } = { ...MAP_LAND_COLOURS, ...colours },
    sheet = shaded => spaceSheetWork(chart, shaded, { x0, z0, size, stride, water, noise: createNoise(1).vnoise, host });
  const work = sheet(true);
  let [base, flat] = [null, null];
  return {
    id,
    name,
    title: land.title ?? name,
    sub: land.sub ?? '',
    x0,
    z0,
    size,
    reach: land.reach,
    middle: land.middle,
    stride,
    /** Its sheet: painted now, or what is left of it, where nobody let it be painted ahead. */
    get base() {
      return (base ??= atOnce(work));
    },
    /** Paints it a step at a time, `breathe` waited for between two. */
    async paintAhead(breathe) {
      const painted = await inBreaths(work, breathe);
      base ??= painted;
    },
    /** The sheet without the light on its slopes, painted when it is first asked for. */
    plain: () => (flat ??= atOnce(sheet(false))),
    roads: roads.map(fineLine),
    streets: streets.length ? streets.map(fineLine) : null,
    rivers: rivers.map(fineLine),
    plots: houses.map(({ outline, x, z, w, d, rot = 0, round = false, colour = `rgb(${house})` }) =>
      outline ? { outline, f: colour } : { x, z, w, d, r: rot, c: round, f: colour },
    ),
    locations: places,
  };
}
