/**
 * A land laid out in areas with coarser country round it and pools in it: what `createLaidLand` draws, before anything is drawn. A page and its
 * workers each lay the same one from the same options, and share out its tiles. Worker-safe.
 *
 * ```js
 * const country = layCountry({ size: 192, heightAt: (x, z) => z * 0.02, round: { size: 768, cell: 16 } });
 * country.heightAt(300, 0);
 * country.tiles.forEach((tile, i) => country.buildTile(i)); // `CityFaces`, each when it is wanted
 * ```
 *
 * @level place
 * @need a laid-out land with country round it, its tiles built in any order or by several workers
 * @module
 */
import { basinArea } from './basin.js';
import { workedHeights } from './ground-heights.js';
import { layGround } from './laid-ground.js';

// The edge of a coarse square is straight between its corners. Put the finer nodes on that same line, including under a road.
function joinedHeight(heightAt, { x0, x1, z0, z1 }, cell = 16) {
  return (x, z) => {
    if (x === x0 || x === x1) {
      const from = Math.floor(z / cell) * cell,
        t = (z - from) / cell;
      return (1 - t) * heightAt(x, from) + t * heightAt(x, from + cell);
    }
    if (z === z0 || z === z1) {
      const from = Math.floor(x / cell) * cell,
        t = (x - from) / cell;
      return (1 - t) * heightAt(from, z) + t * heightAt(from + cell, z);
    }
    return heightAt(x, z);
  };
}

// The coarser country round a land; its own squares end where the land's begin.
function roundOf({ size, cell = 16, base, areas = [] }, heightAt, inner) {
  const half = Math.ceil(size / 2 / cell) * cell,
    rect = { x0: -half, z0: -half, x1: half, z1: half };
  for (const side of Object.values(inner))
    if (side % cell) throw new RangeError(`The land's side at ${side} m does not lie on the lines of the ${cell} m squares round it`);
  return { half, ground: layGround({ heightAt, rect, areas, base, cell, within: inner, tile: cell * 32 }) };
}

/**
 * @param {object} o What `createLaidLand` takes of the same names, and nothing of it is drawn.
 * @param {number} [o.size=384] The side of the land, metres, round the origin; brought to whole squares.
 * @param {{ x0: number, z0: number, x1: number, z1: number }} [o.rect] Where it lies, metres, for a land that is no square round the origin: an oblong from a hill to its shore; each side a
 *   whole number of `cell`, and of the squares of `round`. In place of `size`.
 * @param {(x: number, z: number) => number} [o.heightAt] The bare land, metres; a plain unless given.
 * @param {object[]} [o.grades=[]] @param {object[]} [o.areas=[]] @param {object} [o.base] @param {object[]} [o.flights=[]] @param {object[]} [o.holes=[]] @param {number} [o.cell=2]
 *   As `workedHeights` and `layGround` take them.
 * @param {object[]} [o.basins=[]] Pools, as `basinArea` takes them; they lie over all areas.
 * @param {{ size: number, cell?: number, base?: object, areas?: object[], hem?: number, isDrawn?: boolean }} [o.round] The country round it. The fine land meets the straight sides of its squares. Not drawn (`isDrawn: false`)
 *   where something else lies on it, as a city to the horizon does.
 * @returns {{ heightAt: Function, surfaceAt: Function, areaAt: Function, worked: Function, solids: object[], pools: object[], half: number, whole: number, tiles: object[],
 *   buildTile: (index: number) => import('../builder/city-surface.js').CityFaces }} `worked` is the bare land with what is graded, `half` and `whole` how far the land and
 *   the country go from the origin at most; `tiles` the squares they are built in, the land's own first and the nearest to the origin first of each.
 */
export function layCountry({
  size = 384,
  rect: told,
  heightAt = () => 0,
  grades = [],
  areas = [],
  base,
  flights = [],
  holes = [],
  cell = 2,
  basins = [],
  round = null,
}) {
  const side = Math.ceil(size / 2 / cell) * cell,
    pools = basins.map(basinArea),
    worked = grades.length ? workedHeights({ heightAt, grades }) : heightAt,
    rect = told ?? { x0: -side, z0: -side, x1: side, z1: side },
    half = Math.max(...Object.values(rect).map(Math.abs)),
    isInside = (x, z) => x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1,
    ground = layGround({
      ...{ base, flights, holes, cell, rect },
      heightAt: round ? joinedHeight(worked, rect, round.cell) : worked,
      areas: [...areas, ...pools.map(({ area }) => area)],
      skirt: round ? (round.hem ?? 2) : 0,
    }),
    coarse = round && roundOf({ base, ...round }, worked, rect),
    from = name => (coarse ? (x, z) => (isInside(x, z) ? ground : coarse.ground)[name](x, z) : ground[name]),
    away = ({ x0, z0, x1, z1 }) => Math.hypot(x0 + x1, z0 + z1),
    tilesOf = laid => (laid ? laid.boxes().map(box => ({ box, laid })) : []).sort((a, b) => away(a.box) - away(b.box)),
    all = [...tilesOf(ground), ...(round?.isDrawn === false ? [] : tilesOf(coarse?.ground))];
  return {
    ...{ heightAt: from('heightAt'), surfaceAt: from('surfaceAt'), areaAt: from('areaAt'), worked, solids: ground.solids },
    ...{ pools, half, whole: coarse?.half ?? half },
    tiles: all.map(({ box }) => box),
    buildTile: index => all[index].laid.buildBox(all[index].box),
  };
}

const TILES = 'land tiles',
  SHARES = 4; // jobs to a worker, so that one with easy tiles gets more of them

/**
 * The tiles of a land as work for a page's workers.
 *
 * @param {() => object} options Gives the same options as the page gives `createLaidLand`, in the worker; asked once, when the first tiles are wanted.
 * @returns {Record<string, Function>} The job by its name, for `attachWorker`.
 */
export function landJobs(options) {
  let country = null;
  return {
    [TILES]({ share, of }) {
      country ??= layCountry(options());
      const built = [];
      for (let i = share; i < country.tiles.length; i += of) {
        const faces = country.buildTile(i);
        if (faces.faces) built.push(faces.parts());
      }
      return built;
    },
  };
}

/**
 * Has workers begin to build all tiles of a land; `takeLandTiles` waits for them.
 *
 * @param {object} pool A `createPool` whose workers do {@link landJobs}.
 * @param {number} [workers=6] For how many workers the work is shared out.
 * @returns {Promise<object[] | null>[]} A share of the tiles each, null for one that no worker could build.
 */
export function beginLandTiles(pool, workers = 6) {
  const of = workers * SHARES;
  return Array.from({ length: of }, (_, share) => pool.run(TILES, { share, of }).catch(() => null));
}

/**
 * Takes the tiles as they come, and builds here what no worker could.
 *
 * @param {Promise<object[] | null>[]} shares What {@link beginLandTiles} gave.
 * @param {(faces: object) => void} take Given each tile, as `cityMesh` takes it.
 * @param {ReturnType<typeof layCountry>} country The page's own of the same options.
 * @returns {Promise<void>} When all have come.
 */
export async function takeLandTiles(shares, take, country) {
  await Promise.all(
    shares.map(async (work, share) => {
      const built = await work;
      if (built) return built.forEach(take);
      for (let i = share; i < country.tiles.length; i += shares.length) {
        const faces = country.buildTile(i);
        if (faces.faces) take(faces);
      }
    }),
  );
}
