/**
 * A quarter of a town of today on its real map: every house on its own outline and its own piece of falling street. What each side of a
 * house looks at, how the ground lies along it, what stands opposite and what its shops sell is worked out from the outlines, the
 * streets and the ground; whatever the map tells of a house (its height, storeys, age, use, way of building) holds, the rest is drawn from
 * a seed. The sister of `planQuarter` for a place that exists; the same view draws both. Worker-safe.
 *
 * ```js
 * import { planMappedQuarter, buildMappedQuarter } from 'roamwright/geometry/towns/mapped-quarter.js';
 *
 * const quarter = planMappedQuarter({
 *   houses: [
 *     { outline: [[0, 0], [12, 0], [12, -14], [0, -14]], storeys: 5, style: 'apartment' },
 *     { outline: [[12, 0], [20, 0], [20, -14], [12, -14]] },
 *   ],
 *   streets: [{ line: [[-20, 5], [40, 5]], width: 8 }],
 *   heightAt: (x, z) => -0.06 * x,
 * });
 * quarter.houses[0].falls[0]; // how the street falls along its front, metres over its foot
 *
 * // streets are known, houses are not: rows round a yard, and one hall that fills its block
 * planMappedQuarter({
 *   blocks: [
 *     { outline: [[0, 0], [60, 0], [60, 44], [0, 44]] },
 *     { outline: [[70, 0], [100, 0], [100, 44], [70, 44]], whole: true, kinds: [{ use: 'office', style: 'bank', storeys: [4, 4] }] },
 *   ],
 *   streets: [{ line: [[-10, -5], [110, -5]], width: 10 }, { line: [[65, -10], [65, 50]], width: 9 }],
 * });
 * const reply = buildMappedQuarter({ houses: [{ outline: [[0,0],[18,0],[18,10],[0,10]] }] }, { allFronts: true });
 * ```
 *
 * @level place
 * @need a quarter of a town of today on its real map, on a slope
 * @module
 */

import { LEVEL } from './city-window.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { insidePolygon, polygonArea, polygonCentre, polygonSides } from '../../math/plane/polygon.js';
import { buildHouse, houseLook } from './city-building.js';
import { CROWN_HEIGHT } from './city-facade.js';
import { divideBlock } from './city-lots.js';
import { CITY_STYLES } from './city-styles.js';
import { alike, dealShops } from './quarter-houses.js';
import { doorsteps, placeThings, wallLanterns } from './quarter-things.js';
import { strewUnderfoot } from './underfoot-things.js';

const STEP = 1; // metres between the places at which a side is asked what stands before it
const TOUCH = 0.7; // metres before a side at which a neighbour is one that it stands against
const LEAST_PART = 1.4; // metres: a side is not parted for less
const FALL_STEP = 2.5; // metres between two heights along a side, at most
const VERGE = 5; // metres beside a street within which a house still stands on it
const SEES = 60; // metres over which a side looks for what stands opposite
const OUTSIDE = 0.35; // metres before a side at which the ground is asked for

/**
 * What a map knows of a house. Everything but its outline may be left out.
 * @typedef {object} MappedHouse
 * @property {number[][]} outline `[x, z]`, metres, whichever way it runs, hollow or not.
 * @property {number} [height] Metres to the top of its walls, over the highest street it stands on.
 * @property {number} [storeys] How many storeys it has, the lowest among them, for one whose height is not known.
 * @property {number} [age] Years. @property {string} [use] `home`, `office`, `shop` or `works`.
 * @property {import('./city-building.js').HouseSpec['style']} [style] Its way of building: a name, or one with some of its fields changed.
 * @property {number} [seed] What decides the rest of it.
 * @property {import('./city-shops.js').ShopDeals} [trades] What its shops sell, for each of its sides as they come out.
 * @property {string} [name] Its own name, kept.
 */

/**
 * What is drawn for the houses of which the map tells nothing.
 * @typedef {object} MappedDefaults
 * @property {Array<{ weight?: number, use?: string, style?: import('./city-building.js').HouseSpec['style'], ages?: number[], storeys?: number[] }>} kinds
 *   Kinds of house, each with how often it comes, its use and way of building, and the least and most of its age and its storeys.
 */

/**
 * A block between streets of which the map knows no house: it is divided into plots along its sides (`divideBlock`).
 * @typedef {object} MappedBlock
 * @property {number[][]} outline `[x, z]`, metres, at the pavements' back edge, whichever way it runs, bulging outward everywhere.
 * @property {number[]} [widths=[8, 15]] The least and the most breadth of a front, metres. @property {number} [depth=14] How deep its houses are, metres.
 * @property {boolean} [whole=false] Whether one house stands on all of it. @property {number} [margin=0.2] How far that keeps from its edge, metres.
 * @property {MappedDefaults['kinds']} [kinds] What its houses are, where they differ from the quarter's.
 */

const DEFAULTS = Object.freeze({
  kinds: [
    { weight: 5, use: 'home', style: 'apartment', ages: [95, 140], storeys: [4, 6] },
    { weight: 1, use: 'home', style: 'infill', ages: [5, 25], storeys: [4, 6] },
    { weight: 1, use: 'home', style: 'slab', ages: [40, 60], storeys: [4, 7] },
  ],
});

const boundsOf = outline => {
  const xs = outline.map(([x]) => x),
    zs = outline.map(([, z]) => z);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
};

// A grid over boxes `[x0, z0, x1, z1]`: which of them may hold a point, in their order, so that a quarter of hundreds is asked quickly.
function boxesAt(boxes, cell = 16) {
  const cells = new Map(),
    keyOf = (i, j) => i + ',' + j,
    of = metres => Math.floor(metres / cell);
  boxes.forEach(([x0, z0, x1, z1], index) => {
    for (let i = of(x0); i <= of(x1); i++)
      for (let j = of(z0); j <= of(z1); j++) {
        const key = keyOf(i, j);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(index);
      }
  });
  return (x, z) => cells.get(keyOf(of(x), of(z))) ?? [];
}

// Finds the house or the square, if any, that covers a point.
function houseFinder(outlines) {
  const bounds = outlines.map(boundsOf),
    maybe = boxesAt(bounds);
  return (x, z, but = -1) => {
    for (const index of maybe(x, z)) {
      if (index === but) continue;
      const [x0, z0, x1, z1] = bounds[index];
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && insidePolygon(outlines[index], x, z)) return index;
    }
    return -1;
  };
}

// Finds the nearest way to a point, if one has its edge within `reach` metres of it: the point on its middle line.
function wayFinder(ways, reach) {
  const parts = ways.flatMap(({ line, width }) => line.slice(1).map((b, i) => ({ a: line[i], b, half: width / 2 }))),
    maybe = boxesAt(
      parts.map(({ a, b, half }) => {
        const [x0, z0, x1, z1] = boundsOf([a, b]),
          out = half + reach;
        return [x0 - out, z0 - out, x1 + out, z1 + out];
      }),
    );
  return (x, z) => {
    let nearest = reach,
      at = null;
    for (const index of maybe(x, z)) {
      const { a, b, half } = parts[index],
        [dx, dz] = [b[0] - a[0], b[1] - a[1]],
        t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))),
        on = [a[0] + dx * t, a[1] + dz * t],
        away = Math.hypot(x - on[0], z - on[1]) - half;
      if (at ? away < nearest : away <= nearest) [nearest, at] = [away, on];
    }
    return at;
  };
}

// What a place before a side is: against a neighbour, on a street or a square, or in a yard.
function roleAt([x, z], out, own, { houseAt, wayBy, squareAt }) {
  if (houseAt(x + out[0] * TOUCH, z + out[1] * TOUCH, own) >= 0) return 'party';
  const [px, pz] = [x + out[0] * 1.5, z + out[1] * 1.5];
  // a square lies before it at once, or beyond a verge as broad as a street's may be
  for (const away of [1.5, VERGE * 0.6, VERGE]) {
    const [sx, sz] = [x + out[0] * away, z + out[1] * away];
    if (houseAt(sx, sz, own) >= 0) break;
    if (squareAt(sx, sz) >= 0) return 'street';
  }
  const at = wayBy(px, pz);
  if (!at) return 'court';
  // a street behind another house is none of this side's, nor one that lies behind its own back
  if ((at[0] - x) * out[0] + (at[1] - z) * out[1] < 0) return 'court';
  for (const share of [0.3, 0.6]) if (houseAt(px + (at[0] - px) * share, pz + (at[1] - pz) * share) >= 0) return 'court';
  return 'street';
}

// The outline with a corner more wherever a side stops standing against a neighbour, and what each of its sides looks at.
function partSides(outline, own, place) {
  const footprint = [],
    sides = [];
  for (const { from, way, out, length } of polygonSides(outline)) {
    const count = Math.max(1, Math.round(length / STEP)),
      runs = [];
    for (let i = 0; i < count; i++) {
      const u = (length * (i + 0.5)) / count,
        role = roleAt([from[0] + way[0] * u, from[1] + way[1] * u], out, own, place);
      if (runs.at(-1)?.role === role) runs.at(-1).to = (length * (i + 1)) / count;
      else runs.push({ role, from: (length * i) / count, to: (length * (i + 1)) / count });
    }
    // what is too short for a side of its own goes with its longer neighbour
    while (runs.length > 1) {
      const short = runs.reduce((best, run, i) => (run.to - run.from < runs[best].to - runs[best].from ? i : best), 0);
      if (runs[short].to - runs[short].from >= LEAST_PART) break;
      const long = i => (runs[i] ? runs[i].to - runs[i].from : -1),
        with_ = long(short - 1) >= long(short + 1) ? short - 1 : short + 1;
      runs[with_] = {
        role: runs[with_].role,
        from: Math.min(runs[with_].from, runs[short].from),
        to: Math.max(runs[with_].to, runs[short].to),
      };
      runs.splice(short, 1);
    }
    runs
      .filter((run, i) => !i || run.role !== runs[i - 1].role)
      .forEach(run => {
        footprint.push([from[0] + way[0] * run.from, from[1] + way[1] * run.from]);
        sides.push(run.role);
      });
  }
  return { footprint, sides };
}

// The longest side on a street comes first: it is the front.
function turnToFront({ footprint, sides }) {
  const lengths = polygonSides(footprint).map(({ length }, i) => length * (sides[i] === 'street' ? 1 : sides[i] === 'court' ? 0.01 : 0)),
    first = lengths.indexOf(Math.max(...lengths)),
    turned = list => [...list.slice(first), ...list.slice(0, first)];
  return { footprint: turned(footprint), sides: turned(sides) };
}

// How the ground lies along every side, over the foot of the house, which stands where its highest street passes.
function layFeet({ footprint, sides }, heightAt) {
  const grounds = polygonSides(footprint).map(({ from, way, out, length }) => {
      const count = Math.max(1, Math.ceil(length / FALL_STEP));
      return Array.from({ length: count + 1 }, (_, i) => {
        const u = Math.max(0.05, Math.min(length - 0.05, (length * i) / count));
        return heightAt(from[0] + way[0] * u + out[0] * OUTSIDE, from[1] + way[1] * u + out[1] * OUTSIDE);
      });
    }),
    onStreets = grounds.filter((_, i) => sides[i] === 'street'),
    y = Math.max(...(onStreets.length ? onStreets : grounds).flat());
  return { y, falls: grounds.map(line => line.map(height => Math.round((height - y) * 100) / 100)) };
}

const between = (random, [least, most]) => least + (most - least) * random();

function drawnKind(random, kinds) {
  let left = random() * kinds.reduce((sum, { weight = 1 }) => sum + weight, 0);
  for (const kind of kinds) if ((left -= kind.weight ?? 1) <= 0) return kind;
  return kinds.at(-1);
}

// A house with all that the map leaves open drawn for it, unlike those it stands beside.
function drawHouse(told, plot, { random, kinds, styles, neighbours }) {
  for (let tried = 0; ; tried++) {
    const kind = drawnKind(random, kinds),
      style = told.style ?? (told.use || told.age ? undefined : kind.style),
      use = told.use ?? kind.use ?? 'home',
      age = told.age ?? Math.round(between(random, kind.ages ?? [60, 120])),
      seed = told.seed ?? Math.floor(random() * 2 ** 31),
      storeys = told.storeys ?? Math.round(between(random, kind.storeys ?? [3, 6])),
      guess = { use, age, seed, style, height: told.height ?? storeys * 3.4 },
      { style: row } = houseLook(guess, styles),
      // the same storeys come out a little higher here than there
      height = told.height ?? row.ground + (storeys - 1) * row.storey * (0.96 + 0.1 * random()) + CROWN_HEIGHT[row.top],
      spec = { ...plot, use, age, seed, height, style: style ?? houseLook(guess, styles).name },
      look = houseLook(spec, styles),
      house = { ...spec, look, ...(told.trades && { trades: told.trades }), ...(told.name && { name: told.name }) };
    if (tried > 7 || told.seed !== undefined || !neighbours.some(other => alike(house, other))) return house;
  }
}

// The houses of a block, each on its plot.
function housesOf({ outline, widths, depth, whole = false, margin = 0.2, kinds }, random) {
  const turned = polygonArea(outline) < 0 ? [...outline].reverse() : outline,
    { lots } = divideBlock({ outline: turned, legs: turned.map(() => -1), outer: false }, { random, widths, depth, whole, margin });
  return lots.map(({ footprint }) => ({ outline: footprint, kinds }));
}

// What stands opposite every side: how far off, and how high it rises over this house's foot.
function setViews(houses, houseAt) {
  houses.forEach((house, own) => {
    house.views = polygonSides(house.footprint).map(({ from, way, out, length }, side) => {
      if (house.sides[side] === 'party') return { gap: SEES, rise: 0 };
      const [x, z] = [from[0] + (way[0] * length) / 2, from[1] + (way[1] * length) / 2];
      for (let away = 1.5; away < SEES; away += 1.5) {
        const other = houseAt(x + out[0] * away, z + out[1] * away, own);
        if (other >= 0) return { gap: away, rise: houses[other].y + houses[other].height - house.y };
      }
      return { gap: SEES, rise: 0 };
    });
  });
}

/**
 * Plans the houses of a quarter from its map.
 *
 * @param {object} options
 * @param {readonly MappedHouse[]} [options.houses=[]] The houses, their outlines as the map has them.
 * @param {readonly MappedBlock[]} [options.blocks=[]] Blocks of which no house is known; theirs come after `houses`.
 * @param {readonly { line: number[][], width: number }[]} [options.streets=[]] The middle lines of the ways and how broad they are, metres.
 * @param {readonly number[][][]} [options.squares=[]] Open grounds that houses front, as outlines.
 * @param {(x: number, z: number) => number} [options.heightAt] The ground's height, metres; 0 everywhere if not given.
 * @param {number} [options.seed=0] The same seed draws the same houses.
 * @param {Partial<MappedDefaults>} [options.defaults] What the houses are of which the map tells nothing.
 * @param {Object<string, import('./city-styles.js').CityStyle>} [options.styles] The ways of building to choose from.
 * @param {Parameters<typeof dealShops>[2]} [options.trade] What shops sell here and what their signs say (`dealTrades`, shop-trades.js).
 * @param {readonly object[]} [options.landmarks=[]] What of the world's own stands among them, each in its place: `make`, `footprint`, `x`,
 *   `y`, `z`, `height`.
 * @param {object[]} [options.things=[]] What stands in its streets: `{ kind, x, z, yaw }` and more, kinds of `buildFitting` (street-fittings.js).
 * @param {{ every?: number, up?: number } | null} [options.lanterns=null] Lanterns on its walls: how many metres from one to the next, and how high.
 * @param {{ every?: number, kinds?: object[], others?: object[], passage?: number } | null} [options.small=null] The small things people leave before their doors, as `doorsteps`
 *   (quarter-things.js) takes them; `{}` for its own, none if not given.
 * @param {{ lids?: number, gullies?: number, litter?: number } | null} [options.underfoot=null] What lies in its ways and squares, as `strewUnderfoot` (underfoot-things.js) takes it; `{}` for
 *   the usual, none if not given.
 * @param {object[]} [options.trees=[]] Its trees, `{ x, z }`, for `createStreetTrees`.
 * @returns {{ houses: object[], landmarks: object[], pieces: object[], fittings: { items: object[], trees: object[] }, heightAt: Function,
 *   seed: number, houseAt: (x: number, z: number) => number }} As `planQuarter` gives it, without streets of its own: the ground is the world's. `houses`: descriptions for
 *   `buildHouse` with their middle `x`, `z`, in the order given; `houseAt` is the number of the one that stands at a place, -1 for none.
 */
export function planMappedQuarter({
  houses: known = [],
  blocks = [],
  streets = [],
  squares = [],
  heightAt = () => 0,
  seed = 0,
  defaults = {},
  styles = CITY_STYLES,
  trade,
  landmarks = [],
  things = [],
  lanterns = null,
  small = null,
  underfoot = null,
  trees = [],
}) {
  const random = mulberry32(seed + 31),
    { kinds } = { ...DEFAULTS, ...defaults },
    divided = mulberry32(seed + 409),
    houses = [...known, ...blocks.flatMap(block => housesOf(block, divided))],
    outlines = houses.map(({ outline }) => cleanOutline(outline)),
    houseAt = houseFinder(outlines),
    squareAt = houseFinder(squares),
    wayBy = wayFinder(streets, VERGE),
    planned = [];
  houses.forEach((told, own) => {
    const parted = turnToFront(partSides(outlines[own], own, { houseAt, wayBy, squareAt })),
      [x, z] = polygonCentre(parted.footprint),
      plot = { ...parted, ...layFeet(parted, heightAt), x, z },
      beside = planned.filter(other => Math.hypot(other.x - x, other.z - z) < 24);
    planned.push(drawHouse(told, plot, { random, kinds: told.kinds ?? kinds, styles, neighbours: beside }));
  });
  setViews(planned, houseAt);
  dealShops(planned, mulberry32(seed + 977), trade);
  const lit = lanterns ? wallLanterns(planned, { ...lanterns, heightAt }) : [],
    strewn = small
      ? doorsteps(planned, {
          isFree: (x, z) => houseAt(x, z) < 0,
          random: mulberry32(seed + 211),
          ...small,
          others: [...things, ...trees, ...(small.others ?? [])],
        })
      : [],
    isFree = (x, z) => houseAt(x, z) < 0,
    lying = underfoot ? strewUnderfoot({ ways: streets, squares, heightAt, isFree, ...underfoot, seed: seed + 613 }) : [],
    large = placeThings([...things, ...lit], { heightAt, random: mulberry32(seed + 53) }),
    little = placeThings([...strewn, ...lying], {
      heightAt,
      random: mulberry32(seed + 59),
      kind: 'small',
      tile: 24,
      first: large.pieces.length,
    }),
    [items, pieces] = ['items', 'pieces'].map(part => [...large[part], ...little[part]]);
  return {
    ...{ houses: planned, landmarks: [...landmarks], pieces, heightAt, seed, houseAt },
    fittings: { items, trees: trees.map(({ x, z, ...tree }, i) => ({ x, y: heightAt(x, z), z, pick: (i * 0.618) % 1, ...tree })) },
  };
}

/**
 * Build a mapped quarter on a worker, leaving the ground sampler and lookup functions there.
 * @param {Parameters<typeof planMappedQuarter>[0]} plan Houses, streets, ground and furnishings.
 * @param {object} [options]
 * @param {boolean} [options.allFronts=false] Give every exposed side the same treatment as a street front.
 * @param {(house:object)=>object[]|undefined} [options.shops] Supply the shops on each house after its fronts have been chosen.
 * @returns {{ houses:object[], pieces:object[], fittings:object, plain:object[] }} The planned houses, fittings and distant forms for createCityQuarterView.
 */
export function buildMappedQuarter(plan, { allFronts = false, shops } = {}) {
  const { houses, pieces, fittings } = planMappedQuarter(plan);
  for (const house of houses) {
    if (allFronts) house.sides = house.sides.map(side => (side === 'party' ? side : 'street'));
    if (shops) house.trades = shops(house);
  }
  return { houses, pieces, fittings, plain: houses.map(house => buildHouse(house, { level: LEVEL.far, styles: plan.styles })) };
}
