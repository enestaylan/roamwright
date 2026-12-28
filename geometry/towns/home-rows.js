/**
 * The houses of a small place from as little as its author cares to say: a number of them along the roads, or rows of data in which only the
 * place is needed. What a row leaves out is drawn from the seed, and a house that is given no turn faces the nearest road. The rows made are what
 * `createHouseKit` builds from. Worker-safe: it needs no Three.js.
 *
 * ```js
 * const roads = [{ name: 'The street', line: [[-50, 0], [50, 0]], width: 6 }];
 * planHomes({ houses: 10, roads, ground, seed: 7 }); // ten along the street
 * planHomes({ houses: [{ x: 4, z: 12 }, { x: 20, z: 12, storeys: 3, style: 'stone', roof: 0x5c686a }], roads, ground, seed: 7 });
 * ```
 *
 * @level place
 * @module
 */
import { SRGB2LIN } from '../../math/numbers/color.js';
import { spacedCurve } from '../../math/plane/curve.js';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { kindsOf } from '../../runtime/kinds/kinds.js';
import { standHousesAlong } from './house-plots.js';

/** Two ways of building, as `createHouseKit` takes its styles: render over timber, and stone. */
export const HOME_STYLES = Object.freeze({
  plaster: { material: 'wall', storey: 2.9, timber: 0.5, shutters: 0.6, shops: 0.4, door: 0x35241a, frame: 0x4a3524, trim: 0xb9ae98 },
  stone: { material: 'stone', storey: 3.1, shutters: 0.4, balconies: 0.3, door: 0x3a2618, frame: 0xd9d2c0, trim: 0xcfc6b0 },
});
/** The colours walls are given in turn. */
export const HOME_WALLS = Object.freeze([0xdac9a8, 0xcab58f, 0xe4d9c0]);
/** The colours of tiles and slates, given in turn likewise. */
export const HOME_ROOFS = Object.freeze([0x8c4c38, 0x674b3d, 0x5c686a]);
/** The engine's forms a house may have; a world's own kinds of house (`defineKind('house', ...)`) stand beside them. */
export const HOME_FORMS = Object.freeze(['gable', 'hip', 'flat', 'dome', 'tower', 'round', 'courtyard']);
/** What a row may hold: `x` and `z`, and any of these. */
export const HOME_FIELDS = Object.freeze({
  x: 'number', // where its middle stands, metres
  z: 'number', // north is -z
  'w?': 'number', // metres along the front: 9 to 12 unless given, a tower's 6.5
  'd?': 'number', // from front to back: 8 unless given
  'h?': 'number', // of the walls: by its storeys unless given
  'storeys?': 'number', // 2 unless given, a tower's 5
  'rise?': 'number', // metres of the roof over the walls: 2.8 unless given
  'rot?': 'number', // about the upright, radians: 0 faces towards +z; to the nearest road unless given
  'wall?': 'number', // the walls' color, `0xrrggbb`
  'roof?': 'number', // the roof's
  'seed?': 'number', // decides what the row leaves out
  'form?': HOME_FORMS, // its shape, or a kind of house of your own by its name: `gable` or `hip` unless given
  'style?': 'text', // how it is built: `plaster` or `stone`, or one of the world's own `styles`
  'kit?': 'object', // more for the house kit's own spec: `party`, `shop`, `noBal`, `extra` ...
});
/**
 * Checks houses' rows before anything is made of them.
 *
 * @param {string} call The function they were given to.
 * @param {object[]} rows Rows of {@link HOME_FIELDS}.
 * @param {{ styles?: string[], kinds?: import('../../runtime/kinds/kinds.js').KindList }} [known] The names of the styles there are, and the world's own
 *   list of kinds, where a page has more than one world.
 * @returns {object[]} The rows, all right.
 * @throws {TypeError} In one line.
 */
export const checkHomes = (call, rows, { styles = Object.keys(HOME_STYLES), kinds } = {}) =>
  checkWholeRows(call, 'houses', rows, {
    ...HOME_FIELDS,
    'style?': styles,
    'form?': [...new Set([...HOME_FORMS, ...Object.keys(kindsOf('house', { list: kinds }))])],
  });

const USUAL = { tower: { storeys: 5, w: 6.5, d: 6.5 }, round: { storeys: 4, w: 7, d: 7 } }, // the measures of a form that is no house, where a row leaves them out
  BRICK = 0xa27658,
  FACES_WITHIN = 60, // metres to a road that a house still turns to
  COURT = [0.38, 0.36], // of a courtyard house's width and depth, open to the sky
  LEAST_COURT = 8, // metres of the narrower side
  STREET_SCALE = 1.45; // of `standHousesAlong`: a house of 7 to 11 metres

// The engine's form that a kind of house is laid out as in the end, by its row's `form`; none for one built by a function of its own.
function laidAs(form, own) {
  for (let hops = 0; hops < 8 && own[form]; hops++) form = own[form].form ?? 'gable';
  return form;
}

const linear = hex => [hex >> 16, (hex >> 8) & 255, hex & 255].map(part => SRGB2LIN[part]);

/**
 * The point of the roads nearest to a place.
 *
 * @param {{ line: number[][] }[]} roads
 * @param {number} x Metres.
 * @param {number} z
 * @returns {{ x: number, z: number, away: number }} The point and how far away it is, metres: Infinity where there is no road.
 */
export function nearestOnRoads(roads, x, z) {
  const near = { x, z, away: Infinity };
  for (const { line } of roads)
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1],
        dx = line[i][0] - ax,
        dz = line[i][1] - az,
        share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
        nx = ax + dx * share,
        nz = az + dz * share,
        away = Math.hypot(x - nx, z - nz);
      if (away < near.away) Object.assign(near, { x: nx, z: nz, away });
    }
  return near;
}

// So many along the roads, those nearest the middle of them first.
function alongRoads(count, { roads, ground, random, waterLevel }) {
  const homes = [],
    points = roads.flatMap(({ line }) => line),
    middle = axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length,
    [x, z] = [middle(0), middle(1)];
  standHousesAlong({
    centre: { x, z, r: Math.max(...points.map(point => Math.hypot(point[0] - x, point[1] - z))), houses: count },
    roads: roads.map(({ line, width = 5 }) => ({ fine: spacedCurve(line, 1), w: width })),
    random,
    ground,
    roadDistance: (px, pz) => nearestOnRoads(roads, px, pz).away,
    riverDistance: () => Infinity,
    waterLevel,
    scale: STREET_SCALE,
    free: (px, pz, r) => homes.every(home => Math.hypot(home.x - px, home.z - pz) > home.clear + r),
    build: ({ x: hx, z: hz, w, d, rot, side }) =>
      homes.push({ x: hx, z: hz, w, d, rot: rot + (side > 0 ? Math.PI : 0), clear: Math.hypot(w, d) / 2 }),
  });
  return homes.map(({ clear, ...home }) => home);
}

/**
 * Plans the houses.
 *
 * @param {object} options
 * @param {number | object[]} options.houses How many along the roads, or rows of {@link HOME_FIELDS}.
 * @param {{ line: number[][], width?: number }[]} [options.roads=[]]
 * @param {(x: number, z: number) => number} options.ground The ground's height, metres.
 * @param {string[]} [options.styles] The names of the styles there are, taken in turn; those of {@link HOME_STYLES} if not given.
 * @param {number[]} [options.walls=HOME_WALLS] What the walls are given in turn, sRGB hex.
 * @param {number[]} [options.roofs=HOME_ROOFS] What the roofs are given in turn, sRGB hex.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @param {number} [options.waterLevel=-Infinity] Houses that are only counted stand above it.
 * @param {number} [options.seed=0] Decides what the rows leave out.
 * @returns {object[]} Specs for `housesFromSpecs` of the house kit.
 * @throws {TypeError} In one line, for a row that is wrong and for a number of houses without a road.
 */
export function planHomes({
  houses,
  roads = [],
  ground,
  styles = Object.keys(HOME_STYLES),
  kinds,
  walls = HOME_WALLS,
  roofs = HOME_ROOFS,
  waterLevel = -Infinity,
  seed = 0,
}) {
  if (typeof houses === 'number' && houses > 0 && !roads.length)
    throw new TypeError('planHomes: a number of houses stands along roads, and there are none: give roads, or each house its x and z');
  const rows =
      typeof houses === 'number'
        ? alongRoads(houses, { roads, ground, waterLevel, random: mulberry32(seed * 31 + 5) })
        : checkHomes('planHomes', houses, { styles, kinds }),
    own = kindsOf('house', { list: kinds });
  return rows.map((row, i) => {
    const random = mulberry32(row.seed ?? seed * 1009 + i * 17 + 3),
      laid = laidAs(row.form, own),
      usual = USUAL[laid] ?? {},
      { x, z, storeys = usual.storeys ?? 2, w: wide = usual.w ?? 9 + random() * 3, d: deep = usual.d ?? 8, rise = 2.8 } = row,
      road = nearestOnRoads(roads, x, z),
      rot = row.rot ?? (road.away < FACES_WITHIN ? Math.atan2(road.x - x, road.z - z) : 0),
      [sin, cos] = [Math.sin(rot), Math.cos(rot)],
      heightAt = (across, out) => ground(x + across * cos + out * sin, z - across * sin + out * cos),
      door = heightAt(0, deep / 2),
      lowest = Math.min(...[-1, 1].flatMap(across => [-1, 1].map(out => heightAt((across * wide) / 2, (out * deep) / 2))));
    return {
      x,
      z,
      y: door - 0.15,
      w: wide,
      d: deep,
      h: row.h ?? storeys * 2.8 + random() * 1.2,
      n: storeys,
      rise,
      rot,
      form: row.form ?? (random() < 0.5 ? 'gable' : 'hip'),
      ...(laid === 'courtyard' && Math.min(wide, deep) >= LEAST_COURT && { court: [wide * COURT[0], deep * COURT[1]] }),
      style: row.style ?? pickR(random, styles),
      col: linear(row.wall ?? pickR(random, walls)),
      rc: linear(row.roof ?? pickR(random, roofs)),
      brick: linear(BRICK),
      found: Math.max(0, door - lowest),
      seed: row.seed ?? seed * 1009 + i,
      streetLit: true,
      ...row.kit,
    };
  });
}

/**
 * The outlines of planned houses, for `addHouses` (motion/solids/house-solids.js) and a map.
 *
 * @param {object[]} homes What `planHomes` gave, or houses with an `outline` of their own, `[x, z]` points, their foot `y` and their height `h`.
 * @returns {{ points: number[][], y0: number, y1: number }[]} The corners of each, and the heights of its foot and its ridge.
 */
export const homeOutlines = homes =>
  homes.map(({ x, z, y = 0, w, d, h: walls, rise = 0, rot = 0, outline }) => {
    if (outline) return { points: outline, y0: y, y1: y + walls + rise };
    const [sin, cos] = [Math.sin(rot), Math.cos(rot)];
    return {
      points: [
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
        [w / 2, d / 2],
        [-w / 2, d / 2],
      ].map(([across, out]) => [x + across * cos + out * sin, z - across * sin + out * cos]),
      y0: y,
      y1: y + walls + rise,
    };
  });
