/**
 * A whole quarter of a town of today from a seed: its streets with a quay along a river, which houses stand on which plots, and what
 * stands on the pavements. A world may give its own street lines instead. This module decides and lists; the faces are made one piece
 * at a time by {@link buildQuarterPiece} and `buildHouse`, on a worker or over frames. Worker-safe.
 *
 * ```js
 * import { planQuarter, buildQuarterPiece } from 'roamwright/geometry/towns/city-quarter.js';
 *
 * const quarter = planQuarter({ seed: 7 });
 * quarter.houses.length; // each a description for `buildHouse`
 * buildQuarterPiece(quarter, quarter.pieces[0]); // the faces of one street, crossroads, yard or row of lamps
 * ```
 *
 * @level place
 * @need a whole quarter of a town of today
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon, polygonArea, polygonCentre, polygonSides } from '../../math/plane/polygon.js';
import { houseLook } from './city-building.js';
import { divideBlock } from './city-lots.js';
import { shopsOf } from './city-shops.js';
import { CITY_STYLES } from './city-styles.js';
import { CityFaces, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { dealTrades } from './shop-trades.js';
import { layCrossroads, layStreet, streetHeights } from './street-build.js';
import { buildFitting, planFittings } from './street-fittings.js';
import { STREET_KINDS, STREET_LEVELS } from './street-kinds.js';
import { markStreet } from './street-markings.js';
import { planStreets } from './street-plan.js';

const YARDS = [
  [SURFACE.concrete, C(0x8a857b)],
  [SURFACE.flags, C(0x99917f)],
  [SURFACE.asphalt, C(0x55534f)],
  [SURFACE.grass, C(0x55632f)],
];

/**
 * How a block is built up: which houses stand on it. `rows`: houses along its streets, `widths` and `depth` theirs in metres; else one
 * house has the block to itself. `houses`: `[use, [least, most] age, [least, most] height, how often]`.
 */
export const QUARTER_BLOCKS = Object.freeze({
  old: {
    rows: true,
    widths: [6.5, 12.5],
    depth: 13,
    houses: [
      ['home', [95, 170], [11, 14.5], 2],
      ['shop', [85, 145], [15, 22], 4],
      ['home', [85, 145], [16, 26], 3],
      ['office', [25, 60], [22, 38], 0.6],
      ['home', [2, 25], [17, 27], 0.7],
    ],
  },
  trade: {
    rows: true,
    widths: [11, 21],
    depth: 17,
    houses: [
      ['office', [80, 130], [22, 44], 3],
      ['shop', [90, 140], [17, 26], 2],
      ['home', [70, 110], [30, 55], 2],
      ['office', [35, 65], [28, 60], 2],
      ['works', [80, 130], [16, 26], 1],
      ['home', [3, 25], [22, 32], 0.8],
    ],
  },
  towers: {
    rows: true,
    widths: [25, 40],
    depth: 27,
    houses: [
      ['office', [5, 30], [70, 150], 3],
      ['office', [75, 105], [60, 120], 2],
      ['office', [40, 65], [45, 85], 1.5],
      ['home', [35, 60], [45, 70], 1],
    ],
  },
  tower: { rows: false, houses: [['office', [5, 35], [95, 170], 1]] },
});

/**
 * Draws the street lines of a quarter: a grid a little out of true, a broad avenue each way, a lane through some blocks, and a quay
 * along the river, which lies at `z` over 0.
 *
 * @param {object} [options]
 * @param {number} [options.seed=0] The same seed draws the same streets.
 * @param {number} [options.across=6] How many blocks lie side by side along the river.
 * @param {number} [options.deep=4] How many lie behind each other.
 * @returns {Array<{ points: number[][], kind: string }>} The lines, for `planStreets`.
 */
export function drawQuarterLines({ seed = 0, across = 6, deep = 4 } = {}) {
  const random = mulberry32(seed + 101),
    steps = (count, least, most) => {
      const at = [0];
      for (let i = 0; i < count; i++) at.push(at[i] + least + (most - least) * random());
      return at;
    },
    wide = steps(across, 74, 104),
    back = steps(deep, 60, 82),
    middle = wide.at(-1) / 2,
    broadAcross = Math.round(across / 2),
    broadBack = Math.min(deep - 1, 2),
    skew = (random() - 0.5) * 0.12,
    node = back.map((z, j) =>
      wide.map((x, i) => {
        const loose = j === 0 || i === 0 || i === across || j === deep ? 0 : 5;
        return [
          x - middle + z * skew + (random() - 0.5) * loose,
          -z + (random() - 0.5) * loose * 0.8 + (j ? Math.sin(i * 0.9 + seed) * 3 : 0),
        ];
      }),
    ),
    lines = [];
  node.forEach((row, j) => lines.push({ points: row, kind: j === 0 ? 'quay' : j === broadBack ? 'avenue' : 'street' }));
  for (let i = 0; i <= across; i++) lines.push({ points: node.map(row => row[i]), kind: i === broadAcross ? 'avenue' : 'street' });
  const halfway = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let i = 0; i < across; i++) {
    const j = Math.floor(random() * deep);
    if (random() < 0.6 || wide[i + 1] - wide[i] < 84) continue;
    lines.push({ points: [halfway(node[j][i], node[j][i + 1]), halfway(node[j + 1][i], node[j + 1][i + 1])], kind: 'lane' });
  }
  return lines;
}

const between = (random, [least, most]) => least + (most - least) * random();

function drawn(random, rows) {
  let left = random() * rows.reduce((sum, row) => sum + row[3], 0);
  for (const row of rows) if ((left -= row[3]) <= 0) return row;
  return rows.at(-1);
}

// What a block is built up with: towers by the crossing of the avenues, trade round them, old houses elsewhere.
function characterOf(block, centre, reach, random) {
  if (block.outer) return 'old';
  const [x, z] = polygonCentre(block.outline),
    near = Math.hypot(x - centre[0], (z - centre[1]) * 1.2) / reach + (random() - 0.5) * 0.45,
    size = Math.abs(polygonArea(block.outline));
  if (near < 0.34) return size < 3200 && random() < 0.5 ? 'tower' : 'towers';
  return near < 0.68 ? 'trade' : 'old';
}

// Whether two neighbours would look like one another: the same way of building in nearly the same colour, or the same height.
function alike(one, other) {
  if (!one || !other) return false;
  const [a, b] = [one.look, other.look],
    apart = a.dress.wall.colour.reduce((sum, n, i) => sum + Math.abs(n - b.dress.wall.colour[i]), 0);
  return (a.name === b.name && apart < 0.16) || Math.abs(one.height - other.height) < 0.7;
}

function houseOn(lot, character, before, random) {
  for (let tried = 0; ; tried++) {
    const [use, ages, heights] = drawn(random, character.houses),
      front = Math.hypot(lot.footprint[1][0] - lot.footprint[0][0], lot.footprint[1][1] - lot.footprint[0][1]),
      slender = Math.max(front * 4.6, 12),
      height = Math.min(slender, between(random, heights)),
      spec = { ...lot, use, age: Math.round(between(random, ages)), height, seed: Math.floor(random() * 2 ** 31) },
      look = houseLook(spec),
      [least, most] = CITY_STYLES[look.name].heights,
      house = { ...spec, height: Math.max(least, Math.min(most, height)), style: look.name, look };
    if (tried > 7 || !alike(house, before)) return house;
  }
}

// What stands opposite every side: over a street the mean of the houses there, in a yard those round it.
function setViews(houses, plan) {
  const heights = new Map();
  for (const house of houses)
    house.legs.forEach((leg, side) => {
      if (house.sides[side] !== 'street' || leg < 0) return;
      const key = leg + ':' + house.block,
        met = heights.get(key) ?? { sum: 0, count: 0 };
      met.sum += house.height;
      met.count++;
      heights.set(key, met);
    });
  const across = (leg, block) => {
    let sum = 0,
      count = 0;
    for (const [key, met] of heights) {
      const [of, by] = key.split(':').map(Number);
      if (of !== leg || by === block) continue;
      sum += met.sum;
      count += met.count;
    }
    return count ? sum / count : 0;
  };
  for (const house of houses) {
    house.views = house.sides.map((role, side) => {
      const leg = plan.legs[house.legs[side]];
      if (role !== 'street' || !leg) return { gap: 16, rise: house.height * 0.85 };
      const [near, far] = leg.walks;
      return { gap: leg.half * 2 + near + far, rise: across(house.legs[side], house.block) };
    });
  }
}

// Gives every shop of the quarter its trade: its neighbours round the corner and over the way sell something else.
function dealShops(houses, random, options) {
  const units = houses.flatMap(house =>
    shopsOf(house).flatMap(({ side, frame, units }) => {
      const deals = ((house.trades ??= house.footprint.map(() => []))[side] = []);
      return units.map(({ u0, u1 }) => ({ x: frame.x + (frame.ax * (u0 + u1)) / 2, z: frame.z + (frame.az * (u0 + u1)) / 2, deals }));
    }),
  );
  dealTrades(units, random, options).forEach((deal, i) => units[i].deals.push(deal));
}

/**
 * A building or a bridge of a world's own that stands among the houses of a quarter.
 * @typedef {object} Landmark
 * @property {(spec: Landmark, options: { level: number }) => { walls: object, glass: object }} make Builds it, as `buildHouse` builds a
 *   house, at a level of detail: `buildDomedHall`, `buildSteppedTower`, `buildSuspensionBridge` or a maker of the world's own.
 * @property {number[]} size `[along, across]`, metres.
 * @property {number} height Metres.
 * @property {number[]} [near] `[x, z]`: it takes the block nearest to there that has room for it, in the place of its houses, and looks
 *   on that block's longest street.
 * @property {number[]} [at] `[x, z]` of its middle, for one that takes no block; `yaw` with it.
 * @property {number} [yaw] The way along it, radians: 0 along +x, a quarter turn along +z. Its front looks to the right of that way.
 * @property {number} [x] Its middle, found by `planQuarter`; `y` and `z` with it.
 * @property {number[][]} [footprint] Its outline, found by `planQuarter`.
 */

// The outline of something `[along, across]` metres large about a middle, turned by `yaw`.
function outlineAbout([x, z], yaw, [along, across]) {
  const [ax, az] = [Math.cos(yaw), Math.sin(yaw)],
    corner = (u, out) => [x + ax * u - az * out, z + az * u + ax * out],
    [u, out] = [along / 2, across / 2];
  return [corner(-u, out), corner(u, out), corner(u, -out), corner(-u, -out)];
}

// Finds a landmark's place: where it says, or in the middle of the nearest block that has room, which is then taken.
function placeLandmark(landmark, { plan, taken, heightAt }) {
  const { near, size } = landmark;
  let place = landmark.at && { at: landmark.at, yaw: landmark.yaw ?? 0, footprint: outlineAbout(landmark.at, landmark.yaw ?? 0, size) };
  if (!place) {
    const free = plan.blocks.flatMap(({ outline, outer }, block) => {
      if (outer || taken.has(block)) return [];
      const at = polygonCentre(outline),
        { way } = polygonSides(outline).reduce((best, side) => (side.length > best.length ? side : best)),
        yaw = Math.atan2(way[1], way[0]),
        footprint = outlineAbout(at, yaw, size);
      return footprint.every(([x, z]) => insidePolygon(outline, x, z)) ? [{ block, at, yaw, footprint }] : [];
    });
    if (!free.length) throw new RangeError(`No block of the quarter has room for a landmark of ${size.join(' by ')} m`);
    const away = ({ at }) => Math.hypot(at[0] - near[0], at[1] - near[1]);
    place = free.reduce((best, other) => (away(other) < away(best) ? other : best));
    taken.add(place.block);
  }
  const [x, z] = place.at;
  return { ...landmark, x, y: heightAt(x, z) + STREET_LEVELS.houses, z, yaw: place.yaw, footprint: place.footprint };
}

/**
 * One piece of a quarter's ground, which {@link buildQuarterPiece} makes.
 * @typedef {object} QuarterPiece
 * @property {'street' | 'marks' | 'crossroads' | 'yard' | 'fittings'} kind What it is.
 * @property {number} of The number of its street, junction or block.
 * @property {number} x Its middle, metres; `z` with it.
 */

/**
 * Plans a quarter.
 *
 * @param {object} [options]
 * @param {number} [options.seed=0] The same seed gives the same quarter.
 * @param {Array<{ points: number[][], kind?: string }>} [options.lines] The streets' middle lines; {@link drawQuarterLines} if not given.
 * @param {(x: number, z: number) => number} [options.heightAt] The ground's height, metres; 0 everywhere if not given.
 * @param {Object<string, object>} [options.kinds] Kinds of street (`STREET_KINDS`).
 * @param {(block: object, random: () => number) => string} [options.character] The name of a row of {@link QUARTER_BLOCKS} for a block of
 *   the plan; by its distance from the middle if not given.
 * @param {Parameters<typeof dealTrades>[2]} [options.trade] What its shops sell and what their signs say, as `dealTrades`
 *   (shop-trades.js) takes it: a town where another tongue is spoken gives its own words.
 * @param {readonly Landmark[] | ((plan: object) => Landmark[])} [options.landmarks=[]] What of the world's own stands among the houses, or
 *   a function that says so once it is told the streets.
 * @returns {{ plan: object, bases: number[][], houses: object[], landmarks: Landmark[], fittings: object, pieces: QuarterPiece[],
 *   heightAt: Function, seed: number }} `houses`: descriptions for `buildHouse`, each with its middle `x` and `z`; `landmarks`: each in
 *   its place; `fittings`: `{ items, trees }`
 *   (`planFittings`); `pieces`: everything else to be built.
 */
export function planQuarter({
  seed = 0,
  lines = drawQuarterLines({ seed }),
  heightAt = () => 0,
  kinds = STREET_KINDS,
  character,
  trade,
  landmarks = [],
} = {}) {
  const random = mulberry32(seed + 7),
    plan = planStreets({ lines, kinds }),
    bases = streetHeights(plan, heightAt),
    inner = plan.blocks.filter(block => !block.outer),
    centres = inner.map(block => polygonCentre(block.outline)),
    centre = [0, 1].map(axis => centres.reduce((sum, at) => sum + at[axis], 0) / Math.max(1, centres.length)),
    reach = Math.max(1, ...centres.map(at => Math.hypot(at[0] - centre[0], at[1] - centre[1]))),
    houses = [],
    yards = [],
    taken = new Set(), // the blocks that landmarks stand on
    placed = (typeof landmarks === 'function' ? landmarks(plan) : landmarks).map(landmark =>
      placeLandmark(landmark, { plan, taken, heightAt }),
    );
  plan.blocks.forEach((block, index) => {
    const name = character ? character(block, random) : characterOf(block, centre, reach, random),
      made = QUARTER_BLOCKS[name];
    if (!made)
      throw new RangeError(`Unknown way to build up a block "${name}". Expected one of: ${Object.keys(QUARTER_BLOCKS).join(', ')}`);
    const { lots, yard } = divideBlock(block, { random, widths: made.widths, depth: made.depth, whole: !made.rows, margin: 4 });
    yards.push({ yard: taken.has(index) ? null : yard, name });
    let before = null;
    for (const lot of lots) {
      if (block.outer && plan.legs[lot.legs[0]]?.kind === 'quay') continue; // the river
      const [x, z] = polygonCentre(lot.footprint),
        house = houseOn(lot, made, before, random);
      before = house;
      // a block with a landmark is dealt its houses all the same: the rest of the town stays as it is without one
      if (!taken.has(index)) houses.push(Object.assign(house, { x, z, y: heightAt(x, z) + STREET_LEVELS.houses, block: index }));
    }
  });
  setViews(houses, plan);
  dealShops(houses, mulberry32(seed + 977), trade);
  const fittings = planFittings(plan, { heightAt, seed }),
    middleOf = leg => {
      const { x, z } = leg.sections[Math.floor(leg.sections.length / 2)];
      return { x, z };
    },
    pieces = [
      ...plan.legs.flatMap((leg, of) => ['street', 'marks', 'fittings'].map(kind => ({ kind, of, ...middleOf(leg) }))),
      ...plan.nodes.map(({ x, z }, of) => ({ kind: 'crossroads', of, x, z })),
      ...plan.blocks.flatMap((block, of) => {
        if (block.outer) return [];
        const [x, z] = polygonCentre(block.outline);
        return [{ kind: 'yard', of, x, z }];
      }),
    ];
  return { plan, bases, houses, landmarks: placed, yards, fittings, pieces, heightAt, seed };
}

// A block's own ground: paved to the houses' feet, and the yard behind them with something else laid in it.
function layYard(faces, { plan, yards, heightAt, seed }, index) {
  const { outline } = plan.blocks[index],
    { yard } = yards[index],
    fill = (points, lift) => {
      const [cx, cz] = polygonCentre(points),
        at = (x, z) => [x, heightAt(x, z) + STREET_LEVELS.houses + lift, z];
      points.forEach((from, i) => {
        const to = points[(i + 1) % points.length],
          middle = at(cx, cz),
          corners = [at(...from), at(...to), middle, middle];
        faces.ground(
          corners,
          corners.map(([x, , z]) => [x, z]),
          0.45,
        );
      });
    };
  faces.use(SURFACE.flags, C(0x8f8a80), 0.5, 1);
  fill(outline, -0.004);
  if (!yard) return;
  const [surface, colour] = YARDS[(index + seed) % YARDS.length];
  faces.use(surface, colour, 0.6, surface === SURFACE.asphalt ? 0 : 1);
  fill(yard, 0.03);
}

/**
 * Makes the faces of one piece of a quarter's ground.
 *
 * @param {ReturnType<typeof planQuarter>} quarter The quarter.
 * @param {QuarterPiece} piece One of its `pieces`. Those of kind `marks` lie on the road and want a material drawn over it
 *   (`createCityMaterial` with `over`).
 * @returns {ReturnType<CityFaces['parts']>} The faces.
 */
export function buildQuarterPiece(quarter, { kind, of }) {
  const { plan, bases, fittings, heightAt, seed } = quarter,
    faces = new CityFaces();
  if (kind === 'street') layStreet(faces, plan.legs[of], bases[of]);
  else if (kind === 'crossroads') layCrossroads(faces, plan, of, bases);
  else if (kind === 'marks') markStreet(faces, plan.legs[of], { heightAt, seed: seed + of });
  else if (kind === 'yard') layYard(faces, quarter, of);
  else for (const item of fittings.items) if (item.leg === of) buildFitting(faces, item);
  return faces.parts();
}
