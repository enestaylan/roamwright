/**
 * Map data looked over before anything is built of it. Every place has its faults: a river drawn uphill, a house in the water, a
 * wall that crosses itself. {@link mendMapData} puts right what can be put right without guessing, leaves out what cannot, and
 * tells both, so that the data's keeper can mend it at the source.
 *
 * What counts as safe: nothing is moved by more than a few metres, and nothing is made up where the data says something else.
 *
 * ```js
 * const heights = { x0: 0, z0: 0, spacing: 30, columns: 4, rows: 4, values: new Float32Array(16).fill(3) },
 *   streets = [{ line: [[10, 10], [70, 60]], width: 6 }];
 * const { data, faults } = mendMapData({ heights, streets });
 * console.log(data.streets.length, 'streets,', faults.length, 'faults');
 * ```
 *
 * @level place
 * @need the faults of a real place's map data found and put right
 * @module
 */

import { spacedCurve } from '../../math/plane/curve.js';
import { MAP_PARTS } from './map-features.js';
import { createRasterGround, mendHeights } from './map-heights.js';
import { polygonArea, stretchCrossing } from '../../math/plane/polygon.js';
import { cleanLine, closeShore, joinLines, uncrossRing } from './map-outlines.js';
import { ringContains, segmentDistance } from '../ground/path-field.js';
import { outlineDistance, outlineEdges } from '../ground/shore-grid.js';

/** What is taken for a fault, and how far it is mended. Metres unless said. */
export const MAP_CHECK = {
  /** The most of an outline that may be cut off where it crosses itself, as a share: past it nobody can say what was meant. */
  loopLost: 0.12,
  /** The least ground a building stands on, square metres. */
  leastHouse: 4,
  /** How far a house that stands with a foot in the water is moved out of it; one deeper in is left out. */
  houseMoved: 6,
  /** Dry ground kept between a moved house and the water. */
  houseDry: 1,
  /** How much higher a river's end must lie than its beginning for it to have been drawn the wrong way round. */
  riverRise: 1,
  /** How far short of the sea or a lake a river may end and still be led on to it. */
  riverGap: 90,
  /** Within which a shore's pieces are joined. */
  shoreGap: 2,
};

const DRY = -1e6; // metres from the nearest water where there is none

/**
 * How far a place lies inside the water of a map.
 * @param {import('./map-features.js').MapData} data - The data, mended.
 * @returns {{ seaAt: (x: number, z: number) => number, lakeAt: (x: number, z: number) => number, riverAt: (x: number, z: number) => number, wetAt: (x: number, z: number) => number }}
 *   Metres inside the sea, a lake, a river's banks, and whichever of them is nearest; less than 0 on dry ground.
 */
function mapWater({ coast = [], lakes = [], rivers = [] }) {
  const lands = coast.map(outlineEdges),
    basins = lakes.map(({ outline }) => outlineEdges(outline)),
    greatest = (edges, x, z) => edges.reduce((most, one) => Math.max(most, outlineDistance(one, x, z)), -Infinity);
  const seaAt = (x, z) => (lands.length ? -greatest(lands, x, z) : DRY),
    lakeAt = (x, z) => Math.max(DRY, greatest(basins, x, z));
  function riverAt(x, z) {
    let most = DRY;
    for (const { line, width } of rivers)
      for (let i = 1; i < line.length; i++) most = Math.max(most, width / 2 - segmentDistance(x, z, line[i - 1], line[i]));
    return most;
  }
  return { seaAt, lakeAt, riverAt, wetAt: (x, z) => Math.max(seaAt(x, z), lakeAt(x, z), riverAt(x, z)) };
}

const WALK = 3, // metres between the places at which a street is asked for the houses on it
  CELL = 32; // metres to a cell of the index of those places

// Which street runs through a ring, if any does: the streets' middles, walked and kept by the cell they pass.
function streetsWalked(streets) {
  const cells = new Map();
  streets.forEach((street, index) => {
    for (const [x, z] of spacedCurve(street.line, WALK)) {
      const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push([x, z, index]);
    }
  });
  return ring => {
    const [xs, zs] = [0, 1].map(axis => ring.map(point => Math.floor(point[axis] / CELL)));
    for (let j = Math.min(...zs); j <= Math.max(...zs); j++)
      for (let i = Math.min(...xs); i <= Math.max(...xs); i++)
        for (const [x, z, index] of cells.get(`${i},${j}`) ?? []) if (ringContains(ring, x, z)) return { x, z, index };
    return null;
  };
}

const metres = value => `${Math.round(value * 10) / 10} m`;
const middleOf = ring => [0, 1].map(axis => ring.reduce((sum, point) => sum + point[axis], 0) / ring.length);

/**
 * Look over the data of a place and put right what is safe to.
 * @param {import('./map-features.js').MapData} given - The data; it is not changed.
 * @param {Partial<typeof MAP_CHECK>} [limits] - Changes to {@link MAP_CHECK}.
 * @returns {{ data: import('./map-features.js').MapData, faults: import('./map-heights.js').MapFault[] }} The data to build from
 *   (every list there, every outline closed and free of crossings, `shores` turned into `coast`, each river with its width and
 *   its line running down to its mouth), and each fault in the order it was found. An empty list means sound data.
 * @throws {RangeError} If the heights cannot be read at all (`mendHeights`).
 */
export function mendMapData(given, limits = {}) {
  const rule = { ...MAP_CHECK, ...limits },
    { raster, faults } = mendHeights(given.heights),
    data = {
      ...Object.fromEntries(MAP_PARTS.map(part => [part, []])),
      heights: raster,
      spots: (given.spots ?? []).filter(({ x, z, height }) => [x, z, height].every(Number.isFinite)),
    },
    plainAt = createRasterGround(raster, { noise: null, shape: { relief: 0 } }).plainAt,
    [spacingX, spacingZ] = raster.spacing,
    area = {
      x0: raster.x0,
      z0: raster.z0,
      x1: raster.x0 + (raster.columns - 1) * spacingX,
      z1: raster.z0 + (raster.rows - 1) * spacingZ,
    };
  const tell = (part, index, { kind, at = null, mended, text }) => faults.push({ kind, part, index, at, mended, text });

  // An outline ready to build on, or null when it is none.
  function soundRing(part, index, points, name) {
    const { points: ring, strays } = cleanLine(points, true);
    if (strays)
      tell(part, index, {
        kind: 'stray-points',
        at: ring[0],
        mended: true,
        text: `${name} has ${strays} points that are no place; they were left out.`,
      });
    const { ring: whole, lost, at } = uncrossRing(ring);
    if (whole.length < 3 || lost > rule.loopLost || Math.abs(polygonArea(whole)) < 1e-6) {
      const why = lost > rule.loopLost ? 'crosses itself so that nobody can say which part was meant' : 'has no ground inside its outline';
      tell(part, index, {
        kind: lost > rule.loopLost ? 'outline-crosses' : 'outline-empty',
        at: at ?? ring[0] ?? null,
        mended: false,
        text: `${name} ${why}; it was left out.`,
      });
      return null;
    }
    if (at)
      tell(part, index, {
        kind: 'outline-crosses',
        at,
        mended: true,
        text: `${name} crosses itself; the small loop past the crossing was cut off.`,
      });
    return whole;
  }
  // A line ready to build on, or null when it has no length.
  function soundLine(part, index, points, name) {
    const { points: line, strays } = cleanLine(points);
    if (strays)
      tell(part, index, {
        kind: 'stray-points',
        at: line[0] ?? null,
        mended: line.length > 1,
        text: `${name} has ${strays} points that are no place; they were left out.`,
      });
    if (line.length > 1) return line;
    tell(part, index, {
      kind: 'line-empty',
      at: line[0] ?? null,
      mended: false,
      text: `${name} has no two points apart; it was left out.`,
    });
    return null;
  }

  // ── The sea and the lakes ──
  const shores = (given.shores ?? []).map((line, i) => soundLine('shores', i, line, `Shore ${i}`)).filter(Boolean),
    joined = joinLines(shores, rule.shoreGap);
  joined.forEach((line, i) => {
    const ends = [line[0], line[line.length - 1]];
    if (Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]) <= rule.shoreGap) {
      if (polygonArea(line) < 0) {
        joined[i] = line.slice().reverse();
        tell('shores', i, {
          kind: 'shore-turned',
          at: ends[0],
          mended: true,
          text: 'An island’s shore has the sea on its left; it was turned round.',
        });
      }
      return;
    }
    for (const [x, z] of ends) {
      const inside = Math.min(x - area.x0, area.x1 - x, z - area.z0, area.z1 - z);
      if (inside > Math.max(spacingX, spacingZ))
        tell('shores', i, {
          kind: 'shore-ends',
          at: [x, z],
          mended: true,
          text: `A shore ends ${metres(inside)} inside the map; it was carried straight on to its edge.`,
        });
    }
  });
  const outlines = [...(given.coast ?? []), ...closeShore(joined, area)];
  outlines.forEach((ring, i) => {
    const sound = soundRing('coast', i, ring, `Land ${i}`);
    if (sound) data.coast.push(sound);
  });
  (given.lakes ?? []).forEach((lake, i) => {
    const outline = soundRing('lakes', i, lake.outline, lake.name ?? `Lake ${i}`);
    if (!outline) return;
    const lowest = outline.reduce((least, [x, z]) => Math.min(least, plainAt(x, z)), Infinity);
    data.lakes.push({ depth: 3, level: lowest - 0.3, ...lake, outline });
  });

  // ── Rivers ──
  const still = mapWater(data),
    stillAt = (x, z) => Math.max(still.seaAt(x, z), still.lakeAt(x, z)),
    atEdge = ([x, z]) => Math.min(x - area.x0, area.x1 - x, z - area.z0, area.z1 - z) < 1.5 * Math.max(spacingX, spacingZ);
  (given.rivers ?? []).forEach((river, i) => {
    const name = river.name ?? `River ${i}`;
    let line = soundLine('rivers', i, river.line, name);
    if (!line) return;
    const heightOf = ([x, z]) => (stillAt(x, z) > 0 ? -1e3 : plainAt(x, z)),
      [head, foot] = [line[0], line[line.length - 1]];
    if (heightOf(foot) > heightOf(head) + rule.riverRise) {
      line = line.slice().reverse();
      tell('rivers', i, {
        kind: 'river-uphill',
        at: foot,
        mended: true,
        text: `${name} is drawn from its mouth to its source; it was turned round.`,
      });
    }
    // it ends where it meets the still water, a few metres out
    const met = line.findIndex((point, k) => k > 0 && stillAt(...point) > 0);
    let into = null;
    if (met > 0) {
      line = line.slice(0, met + 1);
      into = still.seaAt(...line[met]) > 0 ? 'sea' : 'lake';
    } else {
      const end = line[line.length - 1],
        short = -stillAt(...end);
      if (short < rule.riverGap) {
        // led on down the steepest way to the water
        const reach = 4;
        let [x, z] = end;
        for (let step = 0; step < 60 && stillAt(x, z) <= 1; step++) {
          const east = stillAt(x + 1, z) - stillAt(x - 1, z),
            south = stillAt(x, z + 1) - stillAt(x, z - 1),
            steep = Math.hypot(east, south) || 1;
          x += (east / steep) * reach;
          z += (south / steep) * reach;
        }
        line = [...line, [x, z]];
        into = still.seaAt(x, z) > 0 ? 'sea' : 'lake';
        tell('rivers', i, {
          kind: 'river-ends-short',
          at: end,
          mended: true,
          text: `${name} ends ${metres(short)} short of the water; it was led on to it.`,
        });
      } else if (!atEdge(end))
        tell('rivers', i, {
          kind: 'river-ends',
          at: end,
          mended: false,
          text: `${name} ends on dry land, ${stillAt(...end) <= DRY ? 'with no water to run into' : `${metres(short)} from the nearest water`}; it runs out there.`,
        });
    }
    const width = river.width > 0 ? river.width : 8;
    data.rivers.push({ depth: Math.min(5, Math.max(0.8, width / 6)), ...river, width, line, into });
  });

  // ── Streets, quays ──
  (given.streets ?? []).forEach((street, i) => {
    const line = soundLine('streets', i, street.line, street.name ?? `Street ${i}`);
    if (line) data.streets.push({ ...street, line });
  });
  (given.quays ?? []).forEach((quay, i) => {
    const line = soundLine('quays', i, quay.line, `Quay ${i}`);
    if (line) data.quays.push({ height: 1.8, ...quay, line });
  });

  // ── Houses ──
  const water = mapWater(data),
    streetThrough = streetsWalked(data.streets),
    seen = new Map(); // houses by the metre their middle stands on, to find the same one twice
  // Whether a river's line runs through a ring, which its corners alone do not show.
  const riverThrough = ring =>
    data.rivers.some(({ line }) =>
      line.some((point, i) => i > 0 && ring.some((corner, k) => stretchCrossing(line[i - 1], point, corner, ring[(k + 1) % ring.length]))),
    );
  (given.footprints ?? []).forEach((house, i) => {
    const name = house.name ?? `House ${i}`,
      leaveOut = (kind, at, why) => tell('footprints', i, { kind, at, mended: false, text: `${name} ${why}; it was left out.` });
    let outline = soundRing('footprints', i, house.outline, name);
    if (!outline) return;
    const [x, z] = middleOf(outline),
      ground = Math.abs(polygonArea(outline));
    if (x < area.x0 || x > area.x1 || z < area.z0 || z > area.z1)
      return leaveOut('house-outside', [x, z], 'stands outside the measured heights');
    if (ground < rule.leastHouse) return leaveOut('house-tiny', [x, z], `covers only ${Math.round(ground * 10) / 10} square metres`);
    const key = `${Math.round(x)},${Math.round(z)},${Math.round(ground)}`;
    if (seen.has(key)) return leaveOut('house-twice', [x, z], `is the same as house ${seen.get(key)}`);
    seen.set(key, i);
    const deepest = Math.max(...outline.map(corner => water.wetAt(...corner)));
    if (deepest > 0.3 || riverThrough(outline)) {
      const away = [water.wetAt(x - 1, z) - water.wetAt(x + 1, z), water.wetAt(x, z - 1) - water.wetAt(x, z + 1)],
        steep = Math.hypot(...away) || 1,
        far = deepest + rule.houseDry,
        moved = outline.map(corner => corner.map((value, axis) => value + (away[axis] / steep) * far));
      if (water.wetAt(x, z) > 0 || far > rule.houseMoved || moved.some(corner => water.wetAt(...corner) > 0) || riverThrough(moved))
        return leaveOut('house-in-water', [x, z], 'stands in the water');
      tell('footprints', i, {
        kind: 'house-in-water',
        at: [x, z],
        mended: true,
        text: `${name} stands ${metres(deepest)} in the water; it was moved ${metres(far)} back.`,
      });
      outline = moved;
    }
    const crossed = streetThrough(outline);
    if (crossed)
      tell('footprints', i, {
        kind: 'house-on-street',
        at: [crossed.x, crossed.z],
        mended: false,
        text: `${name} stands on ${data.streets[crossed.index].name ?? 'a street'}; both were kept, for some streets do run through a gate.`,
      });
    const holes = (house.holes ?? []).map(hole => cleanLine(hole, true).points).filter(hole => hole.length > 2);
    data.footprints.push({ ...house, outline, holes });
  });

  // ── Trees ──
  const drowned = [];
  let lost = 0;
  (given.trees ?? []).forEach((tree, i) => {
    if (!Number.isFinite(tree.x) || !Number.isFinite(tree.z)) lost++;
    else if (
      water.wetAt(tree.x, tree.z) > 0.5 ||
      data.footprints.some(
        ({ outline, holes = [] }) => ringContains(outline, tree.x, tree.z) && !holes.some(hole => ringContains(hole, tree.x, tree.z)),
      )
    )
      drowned.push(i);
    else data.trees.push(tree);
  });
  if (lost) tell('trees', 0, { kind: 'stray-points', mended: true, text: `${lost} trees have no place; they were left out.` });
  if (drowned.length) {
    const { x, z } = given.trees[drowned[0]];
    tell('trees', drowned[0], {
      kind: 'tree-misplaced',
      at: [x, z],
      mended: true,
      text: `${drowned.length} trees stand in water or in a house; they were left out.`,
    });
  }
  return { data, faults };
}
