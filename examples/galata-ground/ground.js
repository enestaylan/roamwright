/**
 * The land of Galata, one for every age of it: the hill with its square and its streets, the Golden Horn, the old city's ridge over the
 * water, the Bosphorus and the shore of Asia. A world takes `galataMap()` as map data for the engine's makers, or asks
 * `createGalataGround()` how high the ground is.
 *
 * ```js
 * const land = createGalataGround();
 * land.heightAt(0, -22); // about 42.7 m, on the square north of the tower
 * land.shoreAt(0, 500); // less than 0: out on the water
 * ```
 * @module
 */
import { mendMapData } from 'roamwright/geometry/maps/map-check.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createMapGround } from 'roamwright/geometry/maps/map-ground.js';
import { createRasterGround } from 'roamwright/geometry/maps/map-heights.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { FAR_HEIGHTS, FAR_SHORES, HILL, NORTH_SHORE, SOUTH_SHORE, SPOTS, STREETS } from './map.js';

/** The land that is told, metres: from the mosque of the Conqueror in the west to Asia in the east. */
export const EXTENT = Object.freeze({ x0: -2400, x1: 3700, z0: -1900, z1: 2700 });

const SPACING = 25, // metres between the heights of the whole
  EDGE = 90, // metres inside the measured hill over which it takes over from what is set by hand
  EDGE_STEP = 2; // every so many-th point of the hill's rim holds the land beyond to it

const line = readMapLine;

// The land past the measured hill: between the heights set by hand and the hill's own rim, the nearer the more.
function landBeyond() {
  const { columns, rows, x0, z0, spacing, values } = HILL,
    known = FAR_HEIGHTS.map(([x, z, height]) => [x, z, height]);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const rim = i === 0 || j === 0 || i === columns - 1 || j === rows - 1;
      if (rim && (i + j) % EDGE_STEP === 0) known.push([x0 + i * spacing[0], z0 + j * spacing[1], values[j * columns + i]]);
    }
  return (x, z) => {
    let sum = 0,
      weights = 0;
    for (const [atX, atZ, height] of known) {
      const away = (x - atX) ** 2 + (z - atZ) ** 2 + 3600,
        weight = 1 / (away * Math.sqrt(away));
      sum += weight * height;
      weights += weight;
    }
    return sum / weights;
  };
}

// One grid over the whole extent: the measured hill where there is one, and the land beyond it.
function wholeHeights() {
  const hill = createRasterGround(HILL, { noise: null, shape: { relief: 0 } }),
    beyond = landBeyond(),
    [east, south] = [HILL.x0 + (HILL.columns - 1) * HILL.spacing[0], HILL.z0 + (HILL.rows - 1) * HILL.spacing[1]],
    columns = Math.round((EXTENT.x1 - EXTENT.x0) / SPACING) + 1,
    rows = Math.round((EXTENT.z1 - EXTENT.z0) / SPACING) + 1,
    values = new Float32Array(columns * rows);
  for (let j = 0, k = 0; j < rows; j++)
    for (let i = 0; i < columns; i++, k++) {
      const x = EXTENT.x0 + i * SPACING,
        z = EXTENT.z0 + j * SPACING,
        within = Math.min(x - HILL.x0, east - x, z - HILL.z0, south - z),
        measured = sstep(0, EDGE, within);
      values[k] = (measured ? hill.plainAt(x, z) * measured : 0) + (measured < 1 ? beyond(x, z) * (1 - measured) : 0);
    }
  return { columns, rows, x0: EXTENT.x0, z0: EXTENT.z0, spacing: SPACING, values };
}

// The three lands about the water, each closed round its back, where nobody sees it.
function shores() {
  const { northWest, northEast, southEast, southWest, south, asia, maidensTower } = FAR_SHORES;
  return [
    [...line(northWest), ...line(NORTH_SHORE), ...line(northEast), [2900, -3200], [-2700, -3200]],
    [...line(southEast), ...line(SOUTH_SHORE), ...line(southWest), ...line(south)],
    [...line(asia), [4600, 3235], [4600, -2200]],
    line(maidensTower),
  ];
}

/**
 * The place as map data, for `createMapGround`, `openMapPlace` and whatever else reads such data.
 * @param {object} [options]
 * @param {(street: object) => boolean} [options.keeps] - Which streets of `STREETS` there are: an older town has fewer.
 * @returns {import('roamwright/geometry/maps/map-features.js').MapData} Heights, lands, streets with their names, quays along the harbour, and the spots that hold
 *   the square level. No houses: those are each world's own.
 */
export function galataMap({ keeps = () => true } = {}) {
  return {
    heights: wholeHeights(),
    coast: shores(),
    streets: STREETS.filter(keeps).map(street => ({ ...street, line: line(street.line) })),
    quays: [
      { line: line(NORTH_SHORE), height: 1.5 },
      { line: line(SOUTH_SHORE), height: 1.5 },
    ],
    spots: SPOTS.map(([x, z, height, reach]) => ({ x, z, height, reach })),
  };
}

/**
 * The ground itself.
 * @param {object} [options]
 * @param {(street: object) => boolean} [options.keeps] - Which streets there are ({@link galataMap}).
 * @param {number} [options.seed=0] - The small coves made up between the points of the shore.
 * @returns {import('roamwright/geometry/maps/map-ground.js').MapGround & { map: object, faults: object[] }} `heightAt(x, z)`, `shoreAt(x, z)`, `streets` as they
 *   were laid and the rest of a map's ground; `map`, the data it is made of, and what was mended in it.
 */
export function createGalataGround({ keeps, seed = 0 } = {}) {
  const { data: map, faults } = mendMapData(galataMap({ keeps })),
    ground = createMapGround({ data: map, noise: createNoise(seed), seed, spacing: SPACING / 10, shape: { relief: 0, streetVerge: 3 } });
  return { ...ground, map, faults };
}
