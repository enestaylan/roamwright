/**
 * Builds a house of a town of today by rule, from its footprint, its height, its use and its age: a terrace, a walk-up, an apartment
 * block, a shop with flats over it, an office or a tower that steps back as it rises. The same description gives the same house, at
 * three levels of detail that agree. Worker-safe.
 *
 * ```js
 * import { buildHouse } from 'roamwright/geometry/towns/city-building.js';
 *
 * const footprint = [[0, 0], [12, 0], [12, -14], [0, -14]], // counter-clockwise seen from above; the first side is the front
 *   sides = ['street', 'party', 'court', 'party'];
 * const house = buildHouse({ footprint, sides, height: 21, use: 'home', age: 110, seed: 7 });
 * house.walls.position; // arrays for rendering/towns/city-material.js, house.glass for rendering/towns/city-glass.js
 *
 * // a way of building by its name, with what is to be otherwise: closed bays three windows wide, arched windows, a tiled roof
 * const flats = { like: 'apartment', roof: 'hip', walling: { arch: 1, over: ['surround'], quoins: 0.5 }, extras: { oriels: 1 } };
 * buildHouse({ footprint, sides, height: 20, style: { ...flats, bays: { windows: [3], at: 'middle', depth: 0.9, foot: 'brackets' } } });
 * // narrow bays of boards at both ends of a lower house
 * buildHouse({ footprint, sides, height: 13, style: { ...flats, bays: { windows: [1], at: 'ends', timber: true } } });
 * // on a street that falls by 1.2 m along the front and on round the corner
 * buildHouse({ footprint, sides, height: 18, style: 'apartment', falls: [[0, -0.5, -1.2], [-1.2, -1.6], [-1.6, 0], [0, 0]] });
 * ```
 *
 * @level whole
 * @need a house, a shop, an office or a tower of today from its footprint
 * @module
 */

import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { insetPolygon } from '../../math/plane/polygon.js';
import { CityFaces, OPEN_SKY, wallFrame } from '../builder/city-surface.js';
import { buildFront, divideFront } from './city-facade.js';
import { buildGroundFloor } from './city-ground-floor.js';
import { blockDepth } from './city-lots.js';
import { buildRoof } from './city-roof.js';
import { CITY_STYLES, dressHouse, pickStyle } from './city-styles.js';
import { LEVEL } from './city-window.js';

const LEAST_TIER = 6; // metres from the edge to the middle of a part that steps back, at least

/**
 * A house as a world describes it.
 * @typedef {object} HouseSpec
 * @property {number[][]} footprint Its outline, `[x, z]` in metres, counter-clockwise seen from above, hollow or not; the first side
 *   is the front.
 * @property {number} height Metres to the top of its walls.
 * @property {number} [y] The height of its foot in the world; 0 if not given.
 * @property {string} [use] `home`, `office`, `shop` or `works`; `home` if not given.
 * @property {number} [age] Years; 60 if not given.
 * @property {number} [seed] The same seed gives the same house; 0 if not given.
 * @property {string | (Partial<import('./city-styles.js').CityStyle> & { like: string })} [style] The name of its row in the styles, or that
 *   row (`like`) with some of its fields changed; found from use, age and height if not given.
 * @property {Array<'street' | 'party' | 'court'>} [sides] What each side looks at; all a street if not given.
 * @property {Array<{ gap: number, rise: number }>} [views] What stands opposite each side: how far, and how high, metres.
 * @property {Array<number[] | null>} [falls] How high the ground lies along each side over the foot, evenly spread from the side's left end to
 *   its right: `[0, -1.6]` where the street falls by 1.6 m. The foot stands where the highest of its streets passes, so before a street none
 *   is over 0. Level if not given.
 * @property {import('./city-shops.js').ShopDeals} [trades] What its shops sell and what their signs say; trades of its own if not given.
 * @property {readonly import('./shop-trades.js').ShopTrade[]} [painted] The trades whose words an old painted sign on a bare wall of it may show.
 */

// The parts of a house one over another, each stepped back from the one below: [{ outline, foot, top, roles }].
function tiersOf({ footprint, height, sides }, style, dress) {
  const tiers = [{ outline: footprint, foot: 0, top: height, roles: sides }],
    most = style.setbacks ?? 0,
    glass = style.front === 'curtain',
    wanted = height > 30 ? Math.min(most, glass ? 1 + (dress.seed % 2) : 1 + (dress.seed % most || 0)) : 0;
  for (let i = 0; i < wanted; i++) {
    const below = tiers.at(-1),
      step = glass && i === 0 ? 3.5 + (dress.seed % 5) * 0.8 : 1.8 + (dress.seed % 4) * 0.5,
      outline = insetPolygon(
        below.outline,
        below.roles.map(role => (role === 'party' ? 0 : step)),
      );
    if (!outline || blockDepth(outline) < LEAST_TIER) break;
    const share = glass ? (i === 0 ? 0.16 : 0.62) : 0.5 + (i * 0.42) / wanted,
      foot = below.foot + (height - below.foot) * share;
    if (foot - below.foot < 12 || height - foot < 9) break;
    below.top = foot;
    tiers.push({ outline, foot, top: height, roles: below.roles });
  }
  return tiers;
}

/**
 * What a house will look like, without building it: for telling whether two neighbours are alike.
 *
 * @param {HouseSpec} spec The house.
 * @param {Object<string, import('./city-styles.js').CityStyle>} [styles] The ways of building to choose from.
 * @returns {{ name: string, style: import('./city-styles.js').CityStyle, dress: ReturnType<typeof dressHouse> }} The name of its row, the
 *   row, and its own colours and habits.
 */
export function houseLook({ use = 'home', age = 60, seed = 0, height, style }, styles = CITY_STYLES) {
  const random = mulberry32(seed),
    picked = pickStyle({ use, age, height }, random, styles),
    name = style?.like ?? style ?? picked,
    row = style?.like && styles[name] ? { ...styles[name], ...style } : styles[name];
  if (!row) throw new RangeError(`Unknown way of building "${name}". Expected one of: ${Object.keys(styles).join(', ')}`);
  return { name, style: row, dress: dressHouse(row, age, random) };
}

/**
 * Builds one house.
 *
 * @param {HouseSpec} spec The house.
 * @param {object} [options]
 * @param {number} [options.level=0] How finely: a number of `LEVEL` (city-window.js), 0 near, 1 middle, 2 far.
 * @param {Object<string, import('./city-styles.js').CityStyle>} [options.styles] The ways of building to choose from.
 * @returns {{ walls: ReturnType<CityFaces['parts']>, glass: ReturnType<CityFaces['parts']>, style: string }} Its faces as arrays, the
 *   panes apart from all else, and the name of its row.
 */
export function buildHouse(spec, { level = LEVEL.near, styles = CITY_STYLES } = {}) {
  const { age = 60, seed = 0, y = 0 } = spec,
    whole = { ...spec, sides: spec.sides ?? spec.footprint.map(() => 'street') },
    { name, style, dress } = houseLook(spec, styles),
    hash = createHash(seed),
    work = {
      walls: new CityFaces(),
      glass: new CityFaces(),
      dress,
      style,
      level,
      age,
      trades: spec.trades,
      painted: spec.painted,
      chance: (storey, bay, salt) => hash(storey, bay, salt),
    },
    tiers = tiersOf(whole, style, dress);
  tiers.forEach(({ outline, foot, top, roles }, tier) => {
    outline.forEach((from, side) => {
      const { frame, length } = wallFrame(from, outline[(side + 1) % outline.length], y),
        wall = { frame, length, foot, top, role: roles[side], side: side + tier * 8, view: spec.views?.[side] ?? OPEN_SKY };
      if (tier === 0 && spec.falls?.[side]) wall.falls = spec.falls[side];
      if (length < 0.5) return;
      if (tier === 0 && wall.role !== 'party') buildGroundFloor(work, wall, divideFront(work, wall).floors[0]);
      buildFront(work, wall);
    });
    buildRoof(work, { outline, roles, y, top, highest: tier === tiers.length - 1 });
  });
  return { walls: work.walls.parts(), glass: work.glass.parts(), style: name };
}
