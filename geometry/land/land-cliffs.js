/**
 * The cliffs of a land's benches, and of the mesas in its dry basin, as rock: which walls are too steep for the points of its sheet, and
 * where each of them is given a face (`cliff-faces.js`). What people cut or built keeps its ground: no rim is worked where a road climbs
 * the wall or a river falls over it, a wall's foot is left where a road runs along it, and so is every wall the land names.
 *
 * ```js
 * import { createLandCliffs } from 'roamwright/geometry/land/land-cliffs.js';
 * import { createHash } from 'roamwright/math/numbers/random.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const cliffs = createLandCliffs({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
 * cliffs.has({ benches: [{ lip: 4 }] }); // true: a wall 8 m through is steeper than a sheet can show
 * ```
 *
 * `layFaces(sheet, land, worn)` then lays them over a baked sheet, on the page or in a worker, and `faces` reads them.
 *
 * @level place
 * @need rock faces on the steep walls of a land's mesas, with its roads and rivers left as they run
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { outlineDistance, outlineEdges } from '../ground/shore-grid.js';
import { createCliffFaces } from './cliff-faces.js';

/** The figures of {@link createLandCliffs}: metres, unless they say otherwise. */
export const LAND_CLIFFS = Object.freeze({
  /** From a wall's middle to its rim: one wider is shaped in the land's own sheet. */
  steepest: 12,
  /** To a cell of the ground kept clear about roads and rivers. */
  cell: 8,
  /** Either side of their edges where no rim is worked, for they go over it there; within which a wall's foot is left as the land has it, for they run along it; and so many metres up. */
  ways: Object.freeze({ clear: 5, foot: 16, kept: 4 }),
  /** How wide a road and a river are that do not say. */
  wide: Object.freeze({ road: 6, river: 12 }),
  /** Past a place whose walls keep the land's own ground, over which a face comes in. */
  letGo: 20,
  /** Sides to the outline of a mesa in the basin, and how high one is from which it is worn as wholly as a great cliff. */
  mesa: Object.freeze({ sides: 48, whole: 46 }),
});

/**
 * Makes the cliffs of the land laid out.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.vnoise - Seeded value noise, 0 to 1.
 * @param {(ix: number, iz: number, seed: number) => number} options.hash2 - Seeded coordinate hash.
 * @param {ReturnType<import('./land-dry-basin.js').createDryBasin>} [options.basin] - The dry basin of a land that has one, whose mesas get faces.
 * @param {object} [options.rock] - Changes to the rock itself (the `shape` of `createCliffFaces`).
 * @param {Partial<typeof LAND_CLIFFS>} [options.shape] - Changes to {@link LAND_CLIFFS}.
 * @returns {{ faces: ReturnType<typeof createCliffFaces>, has: (land: object) => boolean,
 *   layFaces: (sheet: object, land: object, worn: (x: number, z: number) => number) => object[],
 *   laying: (adopted: Promise<void>) => void, standOn: (lists: Float32Array[]) => Promise<void> }}
 *   `has` says whether a land (its `benches`, and a `desert`) has cliffs that are given faces. `layFaces` lays them over its baked sheet:
 *   `land` its data (`benches`, `roads`, `rivers`, and `keptWalls`, the places whose walls keep the land's own ground, each [x, z, metres
 *   round it, metres over the wall's foot, or none for the whole of it]), `worn` the metres weather has worn the rims (`land-benches.js`);
 *   the faces survive structured cloning. `laying` notes that a land's faces are being laid, `adopted` settling once they are, and
 *   `standOn` then stands copies of models (`matrices`, sixteen numbers each) on them.
 */
export function createLandCliffs({ vnoise, hash2, basin = null, rock = {}, shape = {} }) {
  const { steepest, cell, ways, wide, letGo, mesa: MESA } = { ...LAND_CLIFFS, ...shape },
    clearCells = new Set(),
    footCells = new Set(),
    cellOf = (x, z) => Math.floor(x / cell) * 65536 + Math.floor(z / cell);
  let kept = [],
    settled = Promise.resolve();
  function keepClear(cells, line, metres) {
    const reach = Math.ceil(metres / cell);
    for (const [x, z] of line)
      for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) cells.add(cellOf(x + i * cell, z + j * cell));
  }
  // How far a place is one of those kept, 0 to 1.
  const heldBy = ([keptX, keptZ, reach], x, z) => sstep(reach + letGo, reach, Math.hypot(x - keptX, z - keptZ)),
    freeAt = (x, z) => kept.reduce((least, place) => (place.length > 3 ? least : Math.min(least, 1 - heldBy(place, x, z))), 1),
    // Metres of a wall that are kept at a place of its rim, `least` of them all round.
    keptUp = (x, z, least) =>
      kept.reduce(
        (most, place) => (place.length > 3 ? Math.max(most, place[3] * heldBy(place, x, z)) : most),
        footCells.has(cellOf(x, z)) ? Math.max(least, ways.kept) : least,
      ),
    faces = createCliffFaces({ vnoise, hash2, free: (x, z) => (clearCells.has(cellOf(x, z)) ? 0 : freeAt(x, z)), shape: rock });

  // The cliff of a mesa that stands out of the basin: its rim runs where its ragged outline is half-way up the wall.
  function basinCliff(mesa) {
    const rim = (basin.cliffFoot + basin.cliffBrow) / 2,
      reach = angle => basin.mesaEdge(mesa, angle, rim),
      outline = Array.from({ length: MESA.sides }, (_, side) => {
        const angle = (side / MESA.sides) * 2 * Math.PI;
        return [mesa.x + reach(angle) * Math.cos(angle), mesa.z + reach(angle) * Math.sin(angle)];
      });
    return {
      outline,
      distance: (x, z) => reach(Math.atan2(z - mesa.z, x - mesa.x)) - Math.hypot(x - mesa.x, z - mesa.z),
      whole: MESA.whole,
    };
  }
  // The cliffs of a bench, one to an outline.
  function benchCliffs({ outlines, outline, bare = 0 }, worn) {
    const all = outlines ?? [outline],
      edges = all.map(outlineEdges),
      distance = (x, z) => edges.reduce((inside, edge) => Math.max(inside, outlineDistance(edge, x, z)), -Infinity) + worn(x, z);
    return all.map(one => ({ outline: one, distance, bare: (x, z) => keptUp(x, z, bare) }));
  }

  function layFaces(sheet, { benches = [], roads = [], rivers = [], keptWalls = [], benchWander, desert }, worn) {
    clearCells.clear();
    footCells.clear();
    kept = [...keptWalls, ...(benchWander?.spots ?? [])];
    for (const { line, clear } of benchWander?.lines ?? []) keepClear(clearCells, line, clear); // a rim that does not wander stands as drawn
    for (const [lines, width] of [
      [roads, wide.road],
      [rivers, wide.river],
    ])
      for (const { fine, w = width } of lines) {
        keepClear(clearCells, fine, w / 2 + ways.clear);
        keepClear(footCells, fine, w / 2 + ways.foot);
      }
    const cliffs = benches.filter(bench => bench.lip < steepest).flatMap(bench => benchCliffs(bench, worn));
    if (desert && basin) cliffs.push(...basin.mapMesas.map(basinCliff));
    return cliffs.length ? faces.layFaces(cliffs, sheet) : [];
  }

  return {
    faces,
    has: ({ benches = [], desert }) => Boolean(desert && basin) || benches.some(bench => bench.lip < steepest),
    layFaces,
    laying: adopted => {
      settled = adopted;
    },
    standOn: lists =>
      settled.then(() => {
        for (const matrices of lists)
          for (let i = 12; i < matrices.length; i += 16) {
            const height = faces.heightAt(matrices[i], matrices[i + 2]);
            if (height > -Infinity) matrices[i + 1] = height;
          }
      }),
  };
}
