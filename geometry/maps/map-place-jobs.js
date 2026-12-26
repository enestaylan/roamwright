/**
 * The long work of a place made from map data, as jobs for a worker. Each worker is given the data once (`map place`) and lays the
 * place out for itself, since functions cannot be sent; after that it answers with plain arrays, a band of rows, a chunk of ground
 * or a tile of houses at a time. The other half is `openMapPlace` (geometry/maps/map-place.js), which asks for them.
 *
 * ```js
 * // the worker
 * import { mapPlaceJobs } from 'roamwright/geometry/maps/map-place-jobs.js';
 * import { attachWorker } from 'roamwright/runtime/workers/worker.js';
 *
 * attachWorker({ port: self, jobs: mapPlaceJobs() });
 * ```
 *
 * Nothing here or below it imports Three.js, so the worker of a page without a bundler loads it by its path.
 *
 * @level place
 * @module
 */

import { createNoise } from '../../math/numbers/noise.js';
import { SRGB2LIN } from '../../math/numbers/color.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { cutRows } from '../../runtime/workers/grid-rows.js';
import { landEdgeArrays, landEdgeGrid, landEdgeSeam } from '../land/land-edge.js';
import { planMapBuildings } from './map-buildings.js';
import { mendMapData } from './map-check.js';
import { fillStreets } from './map-infill.js';
import { createMapLand, openGround } from './map-land.js';
import { mapBridges, streetStretches } from './map-streets.js';
import { mapTrees, woodAt } from './map-woods.js';
import { riverSurface } from './map-works.js';

/**
 * What a place is made of: plain data, the same for every worker.
 * @typedef {object} MapPlaceInput
 * @property {import('./map-features.js').MapData} data - The place as its data came; it is looked over and mended here.
 * @property {number} [seed=0] - What is made up.
 * @property {number} [spacing=5] - Metres between the points of the ground's sheet.
 * @property {{ x: number, z: number, r: number, houses: number }[]} [quarters] - Where houses are made up along bare streets (`fillStreets`).
 * @property {number} [tile=320] - The side of a tile of houses and trees, metres.
 * @property {number} [around=1] - How many times the place's size the country past it runs out each way.
 * @property {object} [tones] - Changes to the ground's colours (`MAP_LAND_TONES`).
 * @property {object} [shape] - Changes to how the lines are laid into the heights (`MAP_GROUND_SHAPE`).
 * @property {object | null} [woods] - Changes to how trees stand (`MAP_WOODS_SHAPE`); null for none.
 */

/**
 * A square of the place with what stands in it.
 * @typedef {object} MapTile
 * @property {number} index - Its number.
 * @property {number} x - The middle of its square, or of its houses where it has some.
 * @property {number} z
 * @property {number} r - The radius of the circle its houses stand in; 0 without any.
 * @property {number} houses - How many buildings stand in it.
 */

const PAST_WOODS = 2, // tiles past the mapped ground in which trees still stand, fewer and fewer
  WOOD_TONE = [58, 82, 36], // of the woods past those, which are a tone on the ground and no trees
  WOOD_COVER = 0.6; // how far that tone hides the ground's own in a full wood

// The sheet's own height between its points, without the sheet: from the corners of the triangle a place lies in.
function sheetHeights({ x0, z0 }, spacing, heightAt) {
  return (x, z) => {
    const u = (x - x0) / spacing,
      v = (z - z0) / spacing,
      [i, j] = [Math.floor(u + 1e-6), Math.floor(v + 1e-6)],
      [across, down] = [Math.max(0, u - i), Math.max(0, v - j)],
      at = (di, dj) => heightAt(x0 + (i + di) * spacing, z0 + (j + dj) * spacing);
    if (across < 1e-5 && down < 1e-5) return at(0, 0);
    return across + down <= 1
      ? at(0, 0) + across * (at(1, 0) - at(0, 0)) + down * (at(0, 1) - at(0, 0))
      : at(1, 1) + (1 - across) * (at(0, 1) - at(1, 1)) + (1 - down) * (at(1, 0) - at(1, 1));
  };
}

// The place laid out, and the parts of it worked out when first asked for.
function layPlace({ data: given, seed = 0, spacing = 5, quarters = [], tile = 320, around = 1, tones, shape, woods = {} }) {
  const { data, faults } = mendMapData(given),
    land = createMapLand({ data, seed, spacing, tones, shape }),
    { place } = land,
    { area } = place;
  land.layOut({ normals: false });
  let stood = null,
    isOpen = null;
  const noise = createNoise(seed),
    // 1 on the mapped ground, and less and less past it, to 0 where the last trees stand
    mapped = (x, z) => {
      const past = Math.max(area.x0 - x, x - area.x0 - area.size, area.z0 - z, z - area.z0 - area.size, 0);
      return sstep(PAST_WOODS * tile, 0, past);
    };

  // Every building, and the tiles they stand in.
  function buildings() {
    if (stood) return stood;
    const footprints = [...data.footprints, ...(quarters.length ? fillStreets({ data, place, quarters, seed }) : [])],
      side = Math.max(1, Math.ceil(area.size / tile)) + 2 * PAST_WOODS,
      tiles = Array.from({ length: side * side }, () => []);
    for (const building of planMapBuildings({ footprints, place, seed })) {
      const { x, z } = building.blocks[0],
        i = Math.floor((x - area.x0) / tile) + PAST_WOODS,
        j = Math.floor((z - area.z0) / tile) + PAST_WOODS;
      tiles[j * side + i].push(building);
    }
    return (stood = { footprints, side, tiles });
  }
  const squareOf = index => {
    const { side } = buildings();
    return { x0: area.x0 + ((index % side) - PAST_WOODS) * tile, z0: area.z0 + (Math.floor(index / side) - PAST_WOODS) * tile, size: tile };
  };
  function tileOf(houses, index) {
    const { x0, z0 } = squareOf(index);
    if (!houses.length) return { index, x: x0 + tile / 2, z: z0 + tile / 2, r: 0, houses: 0 };
    const [xs, zs] = ['x', 'z'].map(axis => houses.map(({ blocks }) => blocks[0][axis])),
      x = (Math.min(...xs) + Math.max(...xs)) / 2,
      z = (Math.min(...zs) + Math.max(...zs)) / 2;
    return { index, x, z, r: Math.max(...houses.map((_, k) => Math.hypot(xs[k] - x, zs[k] - z))), houses: houses.length };
  }

  return {
    rows({ j0, j1 }) {
      land.bakeRows(land.sheet, j0, j1);
      return cutRows(land.rowArrays(land.sheet), land.sheet.rows, j0, j1);
    },
    fineGround: chunk => land.fineChunk(chunk),
    // What lies along the lines of the map, and the tiles there are to ask for.
    works() {
      const { tiles, footprints } = buildings(),
        bridges = mapBridges(place.streets, place.channels, place.heightAt);
      return {
        area,
        sea: Boolean(place.coast),
        faults,
        rivers: place.channels.map(river => riverSurface(river, place.shoreAt, area)),
        lakes: place.lakes.map(({ water, level }) => ({ water, level })),
        streets: place.streets.map(street => ({
          kind: street.kind,
          w: street.w,
          foot: street.foot,
          pts: street.pts,
          stretches: streetStretches(street, bridges),
        })),
        bridges: bridges.map(({ street, ...frame }) => ({ ...frame, kind: street.kind })),
        quays: data.quays,
        trees: data.trees,
        tiles: tiles.map(tileOf),
        counts: { streets: data.streets.length, footprints: data.footprints.length, madeUp: footprints.length - data.footprints.length },
      };
    },
    // The country past the sheet's edge: its grid, to ask heights of, and its mesh.
    surroundings() {
      const { sheet } = land,
        heightAt = sheetHeights(sheet, spacing, place.heightAt),
        grid = landEdgeSeam(
          landEdgeGrid({
            sheet,
            groundAt: place.heightAt,
            sea: 0,
            shoreAt: place.coast ? place.shoreAt : null,
            riverAt: place.channels.length ? place.riverDistance : null,
            reach: around,
          }),
          { heightAt, groundAt: place.heightAt },
        ),
        { position, index } = landEdgeArrays(grid, k => grid.height[k] || 0, false),
        color = new Float32Array(position.length);
      for (let i = 0; i < color.length; i += 3) {
        const [x, y, z] = position.subarray(i, i + 3),
          wood = woods && y > 2 ? WOOD_COVER * (1 - mapped(x, z)) * woodAt(x, z, { noise, seed, shape: woods }) : 0;
        land.colourAt(x, z).forEach((value, c) => void (color[i + c] = SRGB2LIN[Math.round(lerp(value, WOOD_TONE[c], wood))]));
      }
      return { grid, mesh: { position: position.slice(), index, color } };
    },
    houses: ({ tile: index }) => buildings().tiles[index],
    trees({ tile: index }) {
      if (!woods) return new Float32Array(0);
      isOpen ??= openGround({ ...data, footprints: buildings().footprints }, place);
      return mapTrees({ square: squareOf(index), noise, isOpen, heightAt: place.heightAt, seed, shape: woods, share: mapped });
    },
  };
}

/**
 * The jobs, bound to a worker's one place.
 * @returns {Record<string, (input: object) => unknown>} By name: `map place` takes the {@link MapPlaceInput} and keeps the place; `map rows`,
 *   `map fine ground`, `map works`, `map surroundings`, `map houses` and `map trees` answer of it. For `attachWorker`, beside a world's own jobs.
 */
export function mapPlaceJobs() {
  let held = null;
  return {
    'map place': input => {
      held = layPlace(input);
      return null;
    },
    'map rows': input => held.rows(input),
    'map fine ground': input => held.fineGround(input),
    'map works': () => held.works(),
    'map surroundings': () => held.surroundings(),
    'map houses': input => held.houses(input),
    'map trees': input => held.trees(input),
  };
}
