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
import { sharedCorners } from '../builder/shared-corners.js';
import { basinArea } from './basin.js';
import { workedHeights } from './ground-heights.js';
import { layGround } from './laid-ground.js';
import { partsWithin } from '../../math/plane/polygon-cut.js';

// The edge of a coarse square is straight between its corners. Put the finer nodes on that same line, including under a road.
function joinedHeight(heightAt, { x0, x1, z0, z1 }, { cell = 16, fine }, has) {
  return (x, z) => {
    if (x === x0 || x === x1) {
      const step = has?.(x + (x === x0 ? -1 : 1), z) ? fine : cell,
        from = Math.floor(z / step) * step,
        t = (z - from) / step;
      return (1 - t) * heightAt(x, from) + t * heightAt(x, from + step);
    }
    if (z === z0 || z === z1) {
      const step = has?.(x, z + (z === z0 ? -1 : 1)) ? fine : cell,
        from = Math.floor(x / step) * step,
        t = (x - from) / step;
      return (1 - t) * heightAt(from, z) + t * heightAt(from + step, z);
    }
    return heightAt(x, z);
  };
}

const VERGE = 6; // metres beside a road of the country that are laid as finely as it is

// The squares of the country a road runs through, asked by any place in them.
function squaresUnder(ways, kerbs, shores, cell) {
  const squares = new Set(),
    keyOf = (x, z) => Math.floor(x / cell) * 65536 + Math.floor(z / cell);
  const kept = partsWithin(
    kerbs.filter(({ closed = true }) => closed).map(({ line }) => line),
    cell,
  );
  // of a long island only what it covers, not the whole oblong round it
  const covered = ways.filter(way => way.points).flatMap(way => partsWithin([way.points], cell));
  for (const points of [...covered, ...kept])
    if (points.length) {
      const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis]));
      for (let x = Math.min(...xs) - VERGE; x < Math.max(...xs) + VERGE + cell; x += cell)
        for (let z = Math.min(...zs) - VERGE; z < Math.max(...zs) + VERGE + cell; z += cell) squares.add(keyOf(x, z));
    }
  for (const { line, width } of [...ways, ...shores])
    for (let i = 0; i + 1 < (line?.length ?? 0); i++) {
      const [[ax, az], [bx, bz]] = [line[i], line[i + 1]],
        long = Math.hypot(bx - ax, bz - az) || 1,
        out = width / 2 + VERGE,
        steps = Math.ceil(long / 4);
      for (let k = 0; k <= steps; k++)
        for (let off = -out; off <= out + 1e-6; off += out / 2)
          squares.add(
            keyOf(ax + ((bx - ax) * k) / steps - ((bz - az) / long) * off, az + ((bz - az) * k) / steps + ((bx - ax) / long) * off),
          );
    }
  return { squares, has: (x, z) => squares.has(keyOf(x, z)) };
}

// The side of a coarse square is one straight line from corner to corner. What is laid finer beside it follows that line there, or its own points between the corners would stand over it, a dark
// sliver as long as the square.
function alongSquares(heightAt, cell, isFiner) {
  const isOn = value => Math.abs(value / cell - Math.round(value / cell)) < 1e-9,
    between = (from, to, share) => from * (1 - share) + to * share;
  return (x, z) => {
    const [onX, onZ] = [isOn(x), isOn(z)];
    if (onX === onZ) return heightAt(x, z); // a corner, or within a square
    const at = onX ? z : x,
      from = Math.floor(at / cell) * cell,
      share = (at - from) / cell,
      middle = from + cell / 2,
      isSeam = onX
        ? !isFiner(x - cell / 2, middle) || !isFiner(x + cell / 2, middle)
        : !isFiner(middle, z - cell / 2) || !isFiner(middle, z + cell / 2);
    if (!isSeam) return heightAt(x, z);
    return onX ? between(heightAt(x, from), heightAt(x, from + cell), share) : between(heightAt(from, z), heightAt(from + cell, z), share);
  };
}

// The coarser country round a land; its own squares end where the land's begin, and where its roads run.
function roundOf(
  { size = 0, rect: told, cell = 16, fine, base, areas = [], ways = [], kerbs = [], flights = [], holes = [], hem = 2, cover = null },
  pools,
  heightAt,
  inner,
) {
  const half = Math.ceil(size / 2 / cell) * cell,
    rect = told ?? { x0: -half, z0: -half, x1: half, z1: half },
    most = Math.max(...Object.values(rect).map(Math.abs));
  for (const side of [...Object.values(inner), ...Object.values(rect)])
    if (side % cell)
      throw new RangeError(
        `A side at ${side} m, of the land or of its country, does not lie on the lines of the ${cell} m squares round it`,
      );
  const runs = flights.map(({ from, to, width, widthTo = width, cheeks }) => ({
      line: [from, to],
      width: Math.max(width, widthTo) + 2 * (cheeks?.width ?? 0),
    })),
    // a shore is as crooked as a road, and the land beside it as steep
    shores = pools.map(({ points }) => ({ line: [...points, points[0]], width: VERGE })),
    { squares, has } = squaresUnder([...ways, ...holes, ...runs], kerbs, shores, cell),
    isInner = (x, z) => x >= inner.x0 && x < inner.x1 && z >= inner.z0 && z < inner.z1,
    laid = { heightAt, rect, base, cover, holes, skirt: hem },
    ground = layGround({ ...laid, areas: [...areas, ...pools], cell, within: (x, z) => isInner(x, z) || has(x, z), tile: cell * 32 });
  if (!squares.size) return { half: most, ground };
  const side = cell * 8,
    roads = layGround({
      ...laid,
      heightAt: alongSquares(heightAt, cell, (x, z) => has(x, z) || isInner(x, z)),
      areas: [...areas, ...ways, ...pools],
      kerbs,
      flights,
      cell: fine,
      within: (x, z) => isInner(x, z) || !has(x, z),
      tile: side,
    }),
    crossed = new Set(
      [...squares].map(key => {
        const j = ((key + 32768) & 65535) - 32768, // both may be under 0
          i = (key - j) / 65536;
        return `${Math.floor((i * cell - rect.x0) / side)},${Math.floor((j * cell - rect.z0) / side)}`;
      }),
    );
  let plain = null;
  return {
    half: most,
    ground,
    roads,
    // the same squares with their roads and yards in their own colours, and without kerbs, stones and steps: what lies there until it is laid finely
    plain: () =>
      (plain ??= layGround({
        ...laid,
        areas: [...[...areas, ...ways].map(area => ({ ...area, edge: null })), ...pools], // (no stones, but the step between two levels: else one sees the sky there)
        cell,
        within: (x, z) => isInner(x, z) || !has(x, z),
        tile: side,
      })),
    letGoPlain: () => (plain = null),
    has,
    isCrossed: ({ x0, z0 }) => crossed.has(`${Math.floor((x0 - rect.x0) / side)},${Math.floor((z0 - rect.z0) / side)}`),
  };
}

/**
 * @param {object} o What `createLaidLand` takes of the same names, and nothing of it is drawn.
 * @param {number} [o.size=384] The side of the land, metres, round the origin; brought to whole squares.
 * @param {{ x0: number, z0: number, x1: number, z1: number }} [o.rect] Where it lies, metres, for a land that is no square round the origin: an oblong from a hill to its shore; each side a
 *   whole number of `cell`, and of the squares of `round`. In place of `size`.
 * @param {(x: number, z: number) => number} [o.heightAt] The bare land, metres; a plain unless given.
 * @param {object[]} [o.grades=[]] @param {object[]} [o.areas=[]] @param {object} [o.base] @param {object[]} [o.flights=[]] @param {object[]} [o.holes=[]] @param {object[]} [o.kerbs=[]] @param {number} [o.cell=2]
 *   As `workedHeights` and `layGround` take them; `flights` out in the country are laid there, as finely as its roads.
 * @param {object} [o.cover] How the grass is worn, as `layGround` takes it. @param {number} [o.tile=48] The side of the land's own tiles, metres, as `layGround` takes it.
 * @param {object[]} [o.basins=[]] Pools, as `basinArea` takes them; they lie over all areas. One that lies wholly in the country is cut into its squares, those along its shore as fine as a road's.
 * @param {{ size?: number, rect?: object, cell?: number, base?: object, areas?: object[], ways?: object[], fine?: number, hem?: number, isDrawn?: boolean, later?: number, cover?: object }} [o.round] The country round it, `size` metres across or in a `rect` as the land itself, `cover` how its own grass is worn or coloured, `ways` the
 *   areas of its roads (`line`, `width`) and of its yards and courts (`points`), which are laid in squares of `fine` metres, as finely as the land itself unless given; not drawn (`isDrawn: false`)
 *   where something else lies on it, as a city to the horizon does. Its roads that lie wholly farther than `later` metres from the origin are laid finely when somebody comes near (`tiles` past the `first`), and until then plainly (`buildPlain`).
 * @returns {{ heightAt: Function, bareAt: Function, surfaceAt: Function, growsAt: Function, edgesAhead: (x: number, z: number) => boolean, areaAt: Function, laidAt: Function, worked: Function, solids: object[], pools: object[], half: number, whole: number, tiles: object[],
 *   first: number, buildTile: (index: number) => import('../builder/city-surface.js').CityFaces,
 *   buildPlain: (index: number) => import('../builder/city-surface.js').CityFaces, letGoPlain: () => void }} `growsAt(x, z, spread)` checks grass clearance as in `layGround`;
 *   `bareAt` omits raised rims, `worked` has only grades, `half` and `whole` how far the land and
 *   the country go from the origin at most; `tiles` the squares they are built in, the land's own first and the nearest to the origin first of each; the `first` of
 *   them are all but those `round.later` puts off, in whose place `buildPlain` lays the same roads in broad squares, without kerbs, stones and steps, from a ground of its own that `letGoPlain` lets go of.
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
  kerbs = [],
  cell = 2,
  basins = [],
  round = null,
  cover = null,
  tile,
}) {
  const side = Math.ceil(size / 2 / cell) * cell,
    pools = basins.map(basinArea),
    worked = grades.length ? workedHeights({ heightAt, grades, cell }) : heightAt,
    rect = told ?? { x0: -side, z0: -side, x1: side, z1: side },
    half = Math.max(...Object.values(rect).map(Math.abs)),
    isInside = (x, z) => x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1,
    isFar = ({ area }) => !!round && !area.points.some(([x, z]) => isInside(x, z)), // a lake out in the country
    // Steps and ramps of a house that stands out in the country lie among its roads. One that crosses the seam cuts both surfaces, and its middle decides which of them builds it.
    lies = ({ from, to, turnFrom, turnTo, width, widthTo = width, cheeks }) => {
      const out = Math.max(width, widthTo) / 2 + (cheeks?.width ?? 0),
        ends = [from, to, turnFrom, turnTo].filter(Boolean),
        [xs, zs] = [0, 1].map(axis => ends.map(end => end[axis]));
      return { x0: Math.min(...xs) - out, x1: Math.max(...xs) + out, z0: Math.min(...zs) - out, z1: Math.max(...zs) + out };
    },
    near = flights.filter(flight => {
      const { x0, x1, z0, z1 } = lies(flight);
      return !round || (x1 > rect.x0 && x0 < rect.x1 && z1 > rect.z0 && z0 < rect.z1);
    }),
    far = flights.filter(flight => {
      const { x0, x1, z0, z1 } = lies(flight);
      return !!round && !(isInside(x0, z0) && isInside(x1, z1));
    }),
    coarse =
      round &&
      roundOf(
        { base, kerbs, fine: cell, flights: far, holes: holes.filter(({ points }) => !points.every(([x, z]) => isInside(x, z))), ...round },
        pools.filter(isFar).map(({ area }) => area),
        worked,
        rect,
      ),
    ground = layGround({
      ...{ base, flights: near, holes, kerbs, cell, rect, cover, tile },
      heightAt: round ? joinedHeight(worked, rect, { fine: cell, ...round }, coarse.has) : worked,
      areas: [...areas, ...pools.filter(pool => !isFar(pool)).map(({ area }) => area)],
      skirt: round ? (round.hem ?? 2) : 0,
    }),
    from = name =>
      coarse
        ? (x, z, spread) => (isInside(x, z) ? ground : coarse.has?.(x, z) ? coarse.roads : coarse.ground)[name](x, z, spread)
        : ground[name],
    away = ({ x0, z0, x1, z1 }) => Math.hypot(x0 + x1, z0 + z1),
    tilesOf = (laid, isOne = () => true) =>
      (laid
        ? laid
            .boxes()
            .filter(isOne)
            .map(box => ({ box, laid }))
        : []
      ).sort((a, b) => away(a.box) - away(b.box)),
    last = round?.later ?? Infinity,
    isNear = ({ box: { x0, z0, x1, z1 } }) => Math.hypot(Math.max(x0, -x1, 0), Math.max(z0, -z1, 0)) <= last,
    listed = [
      ...tilesOf(ground),
      ...(round?.isDrawn === false ? [] : [...tilesOf(coarse?.ground), ...tilesOf(coarse?.roads, coarse?.isCrossed)]),
    ],
    isLate = tile => tile.laid === coarse?.roads && !isNear(tile),
    late = last < Infinity ? listed.filter(isLate) : [],
    all = late.length ? [...listed.filter(tile => !isLate(tile)), ...late] : listed;
  return {
    ...{
      heightAt: from('heightAt'),
      bareAt: from('bareAt'),
      surfaceAt: from('surfaceAt'),
      growsAt: from('growsAt'),
      edgesAhead: from('edgesAhead'),
      areaAt: from('areaAt'),
      laidAt: from('laidAt'),
      worked,
      solids: [...ground.solids, ...(coarse?.roads?.solids ?? [])],
    },
    ...{ pools, half, whole: coarse?.half ?? half },
    tiles: all.map(({ box }) => box),
    first: all.length - late.length,
    buildTile: index => all[index].laid.buildBox(all[index].box),
    buildPlain: index => coarse.plain().buildBox(all[index].box),
    letGoPlain: () => coarse?.letGoPlain?.(),
  };
}

const TILES = 'land tiles',
  ONE = 'land tile',
  LAID = 'land laid', // what each of these needs of a worker, and any job of a world's own that asks the same land
  LAYING = 3, // how many shares of tiles the laying of a whole land costs a worker
  LAYERS = 4, // workers that lay it at most: each more has it ready hardly sooner and lays all of it for a few tiles
  HELD = 10000, // milliseconds after the last job that asked for it, for which a worker holds the land it laid
  SHARES = 6, // jobs to a worker, so that one with easy tiles gets more of them
  IN_HAND = 3, //   and so many it is given at once: a page that is opening hears late that a worker is done, which would stand idle until then
  PLAIN_SHARES = 3; // and into so many the plain tiles are parted, for each worker of them lays their ground as well

// The tiles of one share, with their numbers: of those laid finely at once, or the plain ones that lie in the place of the others until somebody comes near.
function* tilesOf(country, { share, of, isPlain }) {
  const { tiles, first } = country;
  for (let i = (isPlain ? first : 0) + share; i < (isPlain ? tiles.length : first); i += of) {
    const faces = isPlain ? country.buildPlain(i) : country.buildTile(i);
    if (faces.faces) yield [faces, i];
  }
}

/**
 * The tiles of a land as work for a page's workers. Each arrives with shared corners and a triangle index for `cityMesh`.
 *
 * @param {() => object} options Gives the same options as the page gives `createLaidLand`, in the worker; asked once, when the first tiles are wanted.
 * @param {(land: () => ReturnType<typeof layCountry>) => Record<string, Function>} [others] A world's own jobs that ask the same land, which is laid once in a worker and takes a second of a
 *   large one: where its trees stand, how high its walls. They are given `land`, to be called when a job runs.
 * @returns {Record<string, Function>} The jobs by their names, for `attachWorker`. A worker lets the land go when none of them has asked for it for a while.
 */
export function landJobs(options, others = () => ({})) {
  let country = null,
    letGo = null;
  const land = () => (country ??= layCountry(options()));
  // from the end of a job, not its beginning: on a slow device one takes longer than the land is held
  function holdOn() {
    clearTimeout(letGo);
    letGo = setTimeout(() => (country = null), HELD);
    letGo.unref?.(); // (outside a browser it keeps nothing awake)
  }
  const jobs = {
    ...others(land),
    [TILES]: asked => Array.from(tilesOf(land(), asked), ([faces, tile]) => ({ ...sharedCorners(faces.parts(), { isOwn: true }), tile })),
    [LAID]: () => void land(),
    [ONE]({ tile }) {
      const faces = land().buildTile(tile);
      return faces.faces ? sharedCorners(faces.parts(), { isOwn: true }) : null;
    },
  };
  return Object.fromEntries(
    Object.entries(jobs).map(([name, job]) => [
      name,
      (...given) => {
        clearTimeout(letGo);
        try {
          return job(...given);
        } finally {
          if (country) holdOn();
        }
      },
    ]),
  );
}

/**
 * Has the jobs of a land go to workers that have laid it already.
 *
 * @param {object} pool A `createPool` whose workers do {@link landJobs}.
 * @returns {?string} What a job that asks the same land names as its `needs`.
 */
export function readyForLand(pool) {
  if (!pool.prepareOnce) return null; // (one of a world's own that only runs jobs)
  pool.prepareOnce(LAID, () => null, LAYING);
  return LAID;
}

/**
 * Has workers begin to build all tiles of a land; `takeLandTiles` waits for them. A worker has a few shares in hand and is given another when it has built one, so that it neither stands idle nor waits behind another's work.
 *
 * @param {object} pool A `createPool` whose workers do {@link landJobs}.
 * @param {number} [workers] For how many workers the work is shared out; all but one of the pool's, and no more than a few, unless given.
 * @param {boolean} [isPlain=false] Whether the plain tiles are meant that lie in the place of those `round.later` puts off, and not the fine ones that are laid at once: they are few and quickly built,
 *   and go to a few workers, which alone lay the ground they are cut from.
 * @returns {{ of: number, isPlain: boolean, first: object[], ask: () => object | null, takeLast: () => number | null }} The first orders, a way to order
 *   another, and a way for the page to take an unclaimed share from the other end: null where the workers will have begun on all that is left before it is done.
 */
export function beginLandTiles(pool, workers = Math.min(LAYERS, Math.max(1, (pool.mostWorkers?.() ?? 7) - 1)), isPlain = false) {
  // The plain ones are few orders, all given at once: one after another, a long job would come between them while all wait for the last.
  const atOnce = isPlain ? Math.min(PLAIN_SHARES, workers) : workers,
    of = isPlain ? atOnce : workers * SHARES;
  const needs = readyForLand(pool);
  let next = 0,
    end = of;
  function ask() {
    if (next >= end) return null;
    const share = next++,
      order = () => pool.run(TILES, { share, of, isPlain }, [], needs).catch(() => null);
    return { share, tiles: pool.hurry ? pool.hurry(order) : order() }; // (nothing of the place is shown before its ground lies: no share waits behind what comes later)
  }
  return {
    of,
    isPlain,
    first: Array.from({ length: isPlain ? atOnce : atOnce * IN_HAND }, ask),
    ask,
    takeLast: () => (next < end && end - next >= atOnce ? --end : null),
  };
}

// A page that was busy hears of many shares at once. Who ordered the next at the first of them would give all to that one worker, for the others still seem to be at theirs.
const repliesHeard = () => new Promise(resolve => setTimeout(resolve, 0));

/**
 * Takes the tiles as they come, and builds here what no worker could, and meanwhile what none has begun.
 *
 * @param {ReturnType<typeof beginLandTiles>} work
 * @param {(faces: object, tile: number) => void} take Given each tile, as `cityMesh` takes it, and its number.
 * @param {ReturnType<typeof layCountry>} country The page's own of the same options.
 * @param {() => Promise<void>} [breathe] Waited for between two tiles that are built here.
 * @param {() => boolean} [isIdle] Asked before each share the page would take: whether it has nothing better to do. Where it had, `help` has it begin again.
 * @returns {{ done: Promise<void>, help: () => Promise<void> }} `done` when all have come.
 */
export function takeLandTiles(work, take, country, breathe = async () => {}, isIdle = () => true) {
  const { of, isPlain } = work;
  async function buildHere(share) {
    for (const [faces, tile] of tilesOf(country, { share, of, isPlain })) {
      take(faces, tile);
      await breathe();
    }
  }
  // Keep each delivery in the promise we await. An error while accepting a tile must reject the load too.
  async function accept(order) {
    while (order) {
      const { share, tiles } = order,
        built = await tiles;
      await repliesHeard();
      order = work.ask();
      if (built) for (const { tile, ...faces } of built) take(faces, tile);
      else await buildHere(share);
    }
  }
  const helping = []; // each time the page went at it
  async function helpOn() {
    if (isPlain) return; // the page would have to lay that ground as well
    for (let share; isIdle() && (share = work.takeLast()) !== null; ) await buildHere(share);
  }
  function help() {
    const shares = helpOn();
    helping.push(shares);
    return shares;
  }
  // The workers may have built the last of theirs while the page is still at a share it took since: all have come only with that one.
  async function takeAll() {
    void help();
    await Promise.all(work.first.map(accept));
    for (const shares of helping) await shares;
  }
  return { done: takeAll(), help };
}

/**
 * One tile of a land, built by a worker that has laid the land already, where there is one that is not too busy.
 *
 * @param {object} pool A `createPool` whose workers do {@link landJobs}.
 * @param {number} tile Its number in `layCountry`'s `tiles`.
 * @returns {Promise<object | null>} As `cityMesh` takes it; null of one with nothing in it. It fails where no worker could.
 */
export function askLandTile(pool, tile) {
  return pool.run(ONE, { tile }, [], readyForLand(pool));
}
