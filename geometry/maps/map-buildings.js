/**
 * The buildings of a map, made ready for whatever builds them. A map knows a building as an outline and, with luck, a height;
 * a building maker needs to know which way it faces, what blocks it is made of, where its floor lies on a slope, and which of
 * its walls a neighbour covers. {@link planMapBuildings} works that out of the plans, the streets and the ground, and makes up from
 * a seed what the data leaves out. {@link raiseMapBuildings} hands each building to the maker the world chooses for it.
 *
 * A maker is a function `(building, place) => made`: what it gives is its own affair (specs for the house kit, arrays, a job for
 * a worker). An old town's is `createOldHouses` (geometry/maps/map-old-houses.js); a world adds its own beside it under its own name.
 *
 * ```js
 * const heights = { values: new Float32Array(256).fill(4), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 },
 *   footprints = [{ outline: [[0, 0], [12, 0], [12, 9], [0, 9]], height: 8 }];
 * const { data } = mendMapData({ heights, footprints, streets: [{ kind: 'main', line: [[-60, -6], [60, -6]] }] });
 * const place = createMapGround({ data, noise: createNoise(2) });
 * const [house] = planMapBuildings({ footprints: data.footprints, place }); // its front, its storeys and its blocks
 * ```
 *
 * @level place
 * @need every building of a real town's map with its height, its front and the blocks it is made of
 * @module
 */

import { hashNumber, mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { polygonArea } from '../../math/plane/polygon.js';
import { ringContains } from '../ground/path-field.js';

/**
 * A rectangle of a building's plan. Its front is the side towards +Z before the turn, so it looks along `(sin rot, cos rot)`.
 * @typedef {object} BuildingBlock
 * @property {number} x - World X of its middle.
 * @property {number} z - World Z of its middle.
 * @property {number} w - Metres along its front.
 * @property {number} d - Metres from its front to its back.
 * @property {number} rot - Its turn about Y, radians.
 * @property {number} share - The share of the building's ground it covers.
 * @property {[number, number, number]} party - How high neighbours cover its back, its +X and its -X side, metres from its floor; 0 where they are free.
 */

/**
 * A building ready to be built.
 * @typedef {object} MapBuilding
 * @property {number} index - Its place in the data's `footprints`; -1 for one made up along a street.
 * @property {[number, number][]} outline - Its outer wall.
 * @property {[number, number][][]} holes - Its courts.
 * @property {number} area - Its ground, square metres, without the courts.
 * @property {string | undefined} kind - What it is, in the data's word.
 * @property {number} storeys - Its storeys: the data's, or made up.
 * @property {number} height - Metres from its floor to its eaves: the data's, or its storeys'.
 * @property {boolean} measured - Whether the height or the storeys came from the data.
 * @property {number} floor - Height of its ground floor, metres over the sea: level with the ground at its front, or higher up a slope.
 * @property {number} found - Metres of foundation from its floor down to the lowest ground about it, and a little into it.
 * @property {BuildingBlock[]} blocks - The rectangles its plan is made of, the greatest first.
 * @property {number} toStreet - Metres from its front to the nearest street's edge; Infinity where none is near.
 * @property {number} seed - Its own whole number for chance.
 */

/** How plans are read and what is made up. Metres unless said. */
export const MAP_BUILDING_SHAPE = {
  /** A plan that fills this share of the rectangle about it is built as that rectangle. */
  filled: 0.82,
  /** The most rectangles a plan is made of, */
  blocks: 5,
  /** the shortest side one may have, */
  leastSide: 2.8,
  /** and the least share of the plan it covers. */
  leastShare: 0.07,
  /** From floor to floor, where the data has storeys and no height or the other way round. */
  storey: 2.9,
  /** Within which the measured heights of other houses tell of one that has none. */
  neighbours: 70,
  /** How much higher than the ground at its front a floor may stand on a slope before the slope is let up its back wall. */
  raised: 1.4,
};

// The least rectangle about a ring that lies along one of its sides: its middle, its turn, and its two sides, `along` that turn.
function leastRectangle(ring) {
  let best = null;
  ring.forEach((point, i) => {
    const next = ring[(i + 1) % ring.length],
      length = Math.hypot(next[0] - point[0], next[1] - point[1]);
    if (length < 0.5) return;
    const ux = (next[0] - point[0]) / length,
      uz = (next[1] - point[1]) / length;
    let [least, most, left, right] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, z] of ring) {
      const along = x * ux + z * uz,
        across = z * ux - x * uz;
      least = Math.min(least, along);
      most = Math.max(most, along);
      left = Math.min(left, across);
      right = Math.max(right, across);
    }
    const area = (most - least) * (right - left);
    if (best && best.area <= area * 1.0001) return;
    const along = (least + most) / 2,
      across = (left + right) / 2;
    best = { area, ux, uz, x: along * ux - across * uz, z: along * uz + across * ux, along: most - least, across: right - left };
  });
  return best;
}

// The rectangles a plan is made of, in the frame of the least rectangle about it: `u` and `v` its middle from that one's, `along` and `across` its sides.
function rectanglesOf(ring, holes, frame, rule) {
  const inside = (u, v) => {
    const x = frame.x + u * frame.ux - v * frame.uz,
      z = frame.z + u * frame.uz + v * frame.ux;
    return ringContains(ring, x, z) && !holes.some(hole => ringContains(hole, x, z));
  };
  const columns = Math.min(48, Math.max(4, Math.round(frame.along))),
    rows = Math.min(48, Math.max(4, Math.round(frame.across))),
    stepU = frame.along / columns,
    stepV = frame.across / rows,
    open = Array.from({ length: rows }, (_, j) =>
      Array.from({ length: columns }, (_, i) => inside((i + 0.5) * stepU - frame.along / 2, (j + 0.5) * stepV - frame.across / 2)),
    ),
    cells = open.reduce((sum, row) => sum + row.filter(Boolean).length, 0),
    found = [];
  while (found.length < rule.blocks) {
    // the greatest rectangle of open cells: for each row, how far up each column is open, and the widest run under each height
    let best = null;
    const heights = new Array(columns).fill(0);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) heights[i] = open[j][i] ? heights[i] + 1 : 0;
      for (let i = 0; i < columns; i++) {
        let low = Infinity;
        for (let k = i; k < columns && heights[k] > 0; k++) {
          low = Math.min(low, heights[k]);
          const count = low * (k - i + 1);
          if (!best || count > best.count) best = { count, i0: i, i1: k + 1, j0: j + 1 - low, j1: j + 1 };
        }
      }
    }
    if (!best) break;
    const along = (best.i1 - best.i0) * stepU,
      across = (best.j1 - best.j0) * stepV;
    if (found.length && (best.count < cells * rule.leastShare || Math.min(along, across) < rule.leastSide)) break;
    for (let j = best.j0; j < best.j1; j++) for (let i = best.i0; i < best.i1; i++) open[j][i] = false;
    found.push({
      u: ((best.i0 + best.i1) / 2) * stepU - frame.along / 2,
      v: ((best.j0 + best.j1) / 2) * stepV - frame.across / 2,
      along,
      across,
      share: best.count / cells,
    });
  }
  return found;
}

// A rectangle turned so that its front is the side nearest a street; without one in reach, the lower long side.
function facing({ x, z, along, across, ux, uz, share }, place) {
  const sides = [
    { outX: -uz, outZ: ux, w: along, d: across },
    { outX: uz, outZ: -ux, w: along, d: across },
    { outX: ux, outZ: uz, w: across, d: along },
    { outX: -ux, outZ: -uz, w: across, d: along },
  ];
  let best = null;
  for (const side of sides) {
    const frontX = x + side.outX * (side.d / 2 + 0.5),
      frontZ = z + side.outZ * (side.d / 2 + 0.5),
      street = place.streetDistance(frontX, frontZ),
      cost = Number.isFinite(street) ? street : 1000 + place.heightAt(frontX, frontZ) + (side.w < side.d ? 5 : 0);
    if (!best || cost < best.cost - 0.05) best = { ...side, cost, street };
  }
  return {
    block: { x, z, w: best.w, d: best.d, rot: Math.atan2(best.outX, best.outZ), share, party: [0, 0, 0] },
    toStreet: best.street,
  };
}

/**
 * Work out of a map's footprints what a building maker needs.
 * @param {object} options
 * @param {import('./map-features.js').MapFootprint[]} options.footprints - The plans, mended (`mendMapData`).
 * @param {import('./map-ground.js').MapGround} options.place - The ground they stand on.
 * @param {number} [options.seed=0] - What is made up: other values, other storeys.
 * @param {Partial<typeof MAP_BUILDING_SHAPE>} [options.shape] - Changes to {@link MAP_BUILDING_SHAPE}.
 * @returns {MapBuilding[]} One for each footprint, in their order.
 */
export function planMapBuildings({ footprints, place, seed = 0, shape = {} }) {
  const rule = { ...MAP_BUILDING_SHAPE, ...shape };
  const planned = footprints.map((footprint, order) => {
    const { outline, holes = [], kind, height, storeys, madeUp = false } = footprint,
      frame = leastRectangle(outline),
      area = Math.abs(polygonArea(outline)) - holes.reduce((sum, hole) => sum + Math.abs(polygonArea(hole)), 0),
      whole = { u: 0, v: 0, along: frame.along, across: frame.across, share: 1 },
      parts = !holes.length && area >= rule.filled * frame.area ? [whole] : rectanglesOf(outline, holes, frame, rule),
      turned = parts.map(({ u, v, ...part }) =>
        facing(
          { ...part, ux: frame.ux, uz: frame.uz, x: frame.x + u * frame.ux - v * frame.uz, z: frame.z + u * frame.uz + v * frame.ux },
          place,
        ),
      );
    return {
      index: madeUp ? -1 : order,
      outline,
      holes,
      area,
      kind,
      storeys: storeys > 0 ? Math.max(1, Math.round(storeys)) : height > 0 ? Math.max(1, Math.round(height / rule.storey)) : 0,
      height: height > 0 ? height : storeys > 0 ? storeys * rule.storey : 0,
      measured: height > 0 || storeys > 0,
      floor: 0,
      found: 0,
      blocks: turned.map(({ block }) => block),
      toStreet: turned[0].toStreet,
      // by its place, so that a house more or less in the data changes no other
      seed: Math.floor(hashNumber(Math.round(frame.x * 4) * 7919 + Math.round(frame.z * 4), seed + 17) * 2 ** 30),
    };
  });

  // Buildings by the square of ground they stand in, to ask of their neighbours.
  const cell = rule.neighbours,
    squares = new Map(),
    keyOf = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  for (const building of planned) {
    const key = keyOf(building.blocks[0].x, building.blocks[0].z);
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(building);
  }
  const around = ({ x, z }) => {
    const near = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) near.push(...(squares.get(keyOf(x + i * cell, z + j * cell)) ?? []));
    return near;
  };

  for (const building of planned) {
    if (building.measured) continue;
    // by its size, drawn towards what its measured neighbours are
    const random = mulberry32(building.seed),
      [main] = building.blocks;
    let own = building.area < 34 ? 1 : 1.4 + sstep(40, 160, building.area) * 0.9 + (building.toStreet < 4 ? 0.35 : 0),
      sum = 0,
      weight = 0;
    for (const other of around(main)) {
      if (!other.measured) continue;
      const far = Math.hypot(other.blocks[0].x - main.x, other.blocks[0].z - main.z),
        near = sstep(rule.neighbours, 5, far) * sstep(6, 1.5, Math.max(other.area, building.area) / Math.min(other.area, building.area));
      sum += near * other.storeys;
      weight += near;
    }
    if (weight > 0) own += (sum / weight - own) * Math.min(0.75, weight);
    building.storeys = Math.max(1, Math.round(own + (random() - 0.5) * 1.1));
    building.height = building.storeys * rule.storey * (0.94 + 0.14 * random());
  }

  for (const building of planned) {
    const corners = building.outline.map(([x, z]) => place.heightAt(x, z)),
      [main] = building.blocks,
      frontX = main.x + Math.sin(main.rot) * (main.d / 2),
      frontZ = main.z + Math.cos(main.rot) * (main.d / 2),
      front = [-0.5, 0, 0.5].map(share =>
        place.heightAt(frontX + Math.cos(main.rot) * main.w * share, frontZ - Math.sin(main.rot) * main.w * share),
      ),
      highest = Math.max(...corners),
      step = Math.max(...front) + 0.12;
    building.floor = Math.max(step, Math.min(highest, step + rule.raised));
    building.found = building.floor - Math.min(...corners, ...front) + 0.5;
  }

  // Which walls a neighbour covers: asked half a metre and more out of the middle and near both ends of each.
  for (const building of planned) {
    const near = around(building.blocks[0]);
    for (const block of building.blocks) {
      const sine = Math.sin(block.rot),
        cosine = Math.cos(block.rot),
        covered = (u, v) => {
          const x = block.x + u * cosine + v * sine,
            z = block.z - u * sine + v * cosine;
          let top = 0;
          for (const other of near)
            if (ringContains(other.outline, x, z) && !other.holes.some(hole => ringContains(hole, x, z)))
              top = Math.max(top, other.floor + other.height - building.floor);
          return top;
        },
        side = (u, v, alongU, alongV) => Math.min(...[-0.36, 0, 0.36].map(share => covered(u + alongU * share, v + alongV * share)));
      block.party = [
        side(0, -block.d / 2 - 0.7, block.w, 0),
        side(block.w / 2 + 0.7, 0, 0, block.d),
        side(-block.w / 2 - 0.7, 0, 0, block.d),
      ].map(top => Math.max(0, top));
    }
  }
  return planned;
}

/**
 * Hand each building to its maker.
 * @param {object} options
 * @param {MapBuilding[]} options.buildings - The buildings ({@link planMapBuildings}).
 * @param {import('./map-ground.js').MapGround} options.place - The ground they stand on, passed on to the makers.
 * @param {Record<string, (building: MapBuilding, place: import('./map-ground.js').MapGround) => unknown>} options.makers - The makers by name.
 * @param {(building: MapBuilding) => string | null} options.makerOf - Which maker builds a building, by its name; null leaves it out
 *   (one the world stands there by hand).
 * @returns {Map<string, { building: MapBuilding, made: unknown }[]>} What each maker made, by its name: every maker is there, with an
 *   empty list where it had nothing to build.
 * @throws {Error} If `makerOf` names a maker that is not there.
 */
export function raiseMapBuildings({ buildings, place, makers, makerOf }) {
  const raised = new Map(Object.keys(makers).map(name => [name, []]));
  for (const building of buildings) {
    const name = makerOf(building);
    if (name === null) continue;
    if (!raised.has(name)) throw new Error(`raiseMapBuildings: no maker is called "${name}"`);
    raised.get(name).push({ building, made: makers[name](building, place) });
  }
  return raised;
}
