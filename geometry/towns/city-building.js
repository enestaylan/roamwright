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
 * // one of several masses: a broad foot with shops, a slab of glass on it that ends in a lower and a higher part
 * const [slab, crown] = [[[1, -2], [9, -2], [9, -12], [1, -12]], [[1, -2], [5, -2], [5, -12], [1, -12]]];
 * buildHouse({ footprint, height: 12, style: 'ribbon', tiers: [{ top: 12 }, { outline: slab, top: 60, style: 'glass' }, { outline: crown, top: 74, style: 'glass' }] });
 * ```
 *
 * @level whole
 * @need a house, a shop, an office or a tower of today from its footprint
 * @module
 */

import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { insetPolygon, insidePolygon, polygonCentre, polygonDepth } from '../../math/plane/polygon.js';
import { CityFaces, OPEN_SKY, wallFrame } from '../builder/city-surface.js';
import { buildFront, divideFront } from './city-facade.js';
import { buildGroundFloor } from './city-ground-floor.js';
import { buildRoof } from './city-roof.js';
import { CITY_STYLES, dressHouse, pickStyle } from './city-styles.js';
import { LEVEL } from './city-window.js';
import { massesOf } from './tower-masses.js';

/**
 * One part of a house that is given and not drawn by rule.
 * @typedef {object} HouseTier
 * @property {number} top The height it ends at over the house's foot, metres.
 * @property {number} [foot] The height it begins at; that of the first part under its middle, or 0, if not given.
 * @property {number[][]} [outline] Its own outline, `[x, z]`, counter-clockwise seen from above; the house's if not given.
 * @property {HouseSpec['sides']} [sides] What its sides look at; all a street if not given.
 * @property {HouseSpec['style']} [style] How it is built; as the house if not given.
 * @property {boolean} [bare] True for a part whose roof carries no plant.
 */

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
 * @property {HouseTier[]} [tiers] The parts it is made of, in place of those drawn by rule: a podium with a slab on it, a crown that steps
 *   back at heights of its own, two towers on one foot.
 * @property {Array<'street' | 'party' | 'court' | 'blind'>} [sides] What each side looks at, `blind` a street from a wall without windows over its lowest storey, for a board or a screen; all a street if not given.
 * @property {Array<{ gap: number, rise: number }>} [views] What stands opposite each side: how far, and how high, metres.
 * @property {Array<number[] | null>} [falls] How high the ground lies along each side over the foot, evenly spread from the side's left end to
 *   its right: `[0, -1.6]` where the street falls by 1.6 m. The foot stands where the highest of its streets passes, so before a street none
 *   is over 0. Level if not given.
 * @property {import('./city-shops.js').ShopDeals} [trades] What its shops sell and what their signs say; trades of its own if not given.
 * @property {readonly import('./shop-trades.js').ShopTrade[]} [painted] The trades whose words an old painted sign on a bare wall of it may show.
 */

// The parts of a house one over another, each stepped back from the one below: [{ outline, foot, top, roles }].
function tiersOf({ footprint, height, sides, tiers: given }, style, dress) {
  if (given) return givenTiers({ footprint, sides, given });
  if (style.masses) return massesOf({ footprint, height, sides }, style.masses, dress.seed);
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
    if (!outline || polygonDepth(outline) < LEAST_TIER) break;
    const share = glass ? (i === 0 ? 0.16 : 0.62) : 0.5 + (i * 0.42) / wanted,
      foot = below.foot + (height - below.foot) * share;
    if (foot - below.foot < 12 || height - foot < 9) break;
    below.top = foot;
    tiers.push({ outline, foot, top: height, roles: below.roles });
  }
  return tiers;
}

function givenTiers({ footprint, sides, given }) {
  const tiers = [];
  for (const { outline = footprint, top, foot, sides: own, style, bare } of given) {
    const [x, z] = polygonCentre(outline),
      under = tiers.filter(tier => tier.outline !== outline && tier.top < top && insidePolygon(tier.outline, x, z)),
      begins = foot ?? Math.max(0, ...under.map(tier => tier.top - 0.4)); // a little into the roof it stands on
    tiers.push({ outline, foot: begins, top, style, bare, roles: own ?? (outline === footprint ? sides : outline.map(() => 'street')) });
  }
  return tiers;
}

// A way of building where nobody hangs washing out: neither on its balconies, nor under its windows, nor on its roof.
const withoutWashing = ({ balconies, marks, onRoof, ...row }) => ({
  ...row,
  ...(balconies && { balconies: { ...balconies, things: { ...balconies.things, washing: 0 } } }),
  ...(marks && { marks: { ...marks, washing: 0 } }),
  ...(onRoof && { onRoof: onRoof.filter(([name]) => name !== 'washing') }),
});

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
    found = style?.like && styles[name] ? { ...styles[name], ...style } : styles[name],
    row = found?.washing === false ? withoutWashing(found) : found;
  if (!row) throw new RangeError(`Unknown way of building "${name}". Expected one of: ${Object.keys(styles).join(', ')}`);
  return { name, style: row, dress: dressHouse(row, age, random) };
}

/**
 * The parts of a house one over another, without building it.
 *
 * @param {HouseSpec} spec The house.
 * @returns {{ outline: number[][], foot: number, top: number }[]} Of each its outline, the height it begins at and that it ends at, over the house's foot.
 */
export function housePartsOf(spec) {
  const { style, dress } = houseLook(spec);
  return tiersOf({ ...spec, sides: spec.sides ?? spec.footprint.map(() => 'street') }, style, dress);
}

/**
 * What of some houses stands in the way of whoever walks or flies, and what a map draws of them: each part by its outline and its height.
 *
 * @param {HouseSpec[]} houses The houses.
 * @returns {{ x: number, z: number, y: number, h: number, outline: number[][] }[]} As the `homes` of a `createWorld`: a middle, the height of its foot and
 *   how far it rises over that, metres.
 */
export const homesOf = houses =>
  houses.flatMap(house => housePartsOf(house).map(({ outline, top }) => ({ x: house.x, z: house.z, y: house.y ?? 0, h: top, outline })));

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
  const { y = 0 } = spec,
    { name, work, tiers, workOf } = houseWork(spec, { level, styles });
  tiers.forEach((given, tier) => {
    const { outline, foot, top, roles } = given,
      own = workOf(given);
    outline.forEach((from, side) => {
      const { frame, length } = wallFrame(from, outline[(side + 1) % outline.length], y),
        wall = { frame, length, foot, top, role: roles[side], side: side + tier * 8, view: spec.views?.[side] ?? OPEN_SKY };
      if (tier === 0 && spec.falls?.[side]) wall.falls = spec.falls[side];
      if (length < 0.5) return;
      if (foot === 0 && wall.role !== 'party') buildGroundFloor(own, wall, divideFront(own, wall).floors[0]);
      buildFront(own, wall);
    });
    if (!given.joined) roofTier(own, given, { house: spec, isLast: tier === tiers.length - 1 });
  });
  return { walls: work.walls.parts(), glass: work.glass.parts(), style: name };
}

/**
 * Roofs one part of a house.
 *
 * @param {import('./city-window.js').HouseWork & { age: number }} work The part's own work.
 * @param {object} tier The part, one of the `tiers` that {@link houseWork} gives: its `outline`, the `roles` of its sides and the `top` of its walls.
 * @param {{ house: HouseSpec, isLast: boolean }} of The house, and whether no part stands on this one.
 */
export function roofTier(work, tier, { house, isLast }) {
  const { outline, roles, top } = tier;
  buildRoof(work, { outline, roles, y: house.y ?? 0, top, highest: house.tiers ? !tier.bare : isLast });
}

/**
 * What a house is built from: its look, its parts one over another and what each of them is made with.
 *
 * @param {HouseSpec} spec The house.
 * @param {object} [options] As {@link buildHouse} takes them.
 * @param {number} [options.level=0] How finely. @param {Object<string, import('./city-styles.js').CityStyle>} [options.styles] The ways of building.
 * @param {CityFaces} [options.walls] What takes its faces. @param {CityFaces} [options.glass] What takes its panes.
 * @returns {{ name: string, work: object, tiers: object[], workOf: (tier: object) => object }} The name of its row, its `HouseWork`, its parts, and the work of one of them.
 */
export function houseWork(
  spec,
  { level = LEVEL.near, styles = CITY_STYLES, walls = new CityFaces(), glass = new CityFaces({ panes: true }) } = {},
) {
  const { age = 60, seed = 0 } = spec,
    whole = { ...spec, sides: spec.sides ?? spec.footprint.map(() => 'street') },
    { name, style, dress } = houseLook(spec, styles),
    hash = createHash(seed),
    work = {
      walls,
      glass,
      dress,
      style,
      level,
      age,
      height: spec.height,
      trades: spec.trades,
      painted: spec.painted,
      chance: (storey, bay, salt) => hash(storey, bay, salt),
    },
    tiers = tiersOf(whole, style, dress),
    workOf = tier => {
      if (tier.front || tier.joined)
        return { ...work, style: { ...style, front: tier.front ?? style.front, ...(tier.joined && { top: 'flush' }) } };
      if (!tier.style) return work;
      const own = houseLook({ ...spec, style: tier.style }, styles);
      return { ...work, style: own.style, dress: own.dress };
    };
  return { name, work, tiers, workOf };
}
