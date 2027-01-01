/**
 * The land of a world laid out in areas (`layGround`): a square, a campus, a park or a town's streets, with its levels, its steps and its basins, in place of
 * the green valley a world has of itself.
 *
 * ```js
 * import { createWorld } from 'roamwright/rendering/world/world.js';
 * import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
 *
 * await createWorld({
 *   name: 'The square',
 *   land: given =>
 *     createLaidLand({
 *       ...given,
 *       size: 192,
 *       heightAt: (x, z) => z * 0.02,
 *       areas: [{ points: [[-20, -20], [-20, 20], [20, 20], [20, -20]], y: 0, surface: 'setts', colour: 0x9a948a, edge: { width: 0.3 } }],
 *     }),
 * });
 * ```
 *
 * @level place
 * @need a world whose ground is a square, a campus, a park or streets, with levels, steps and pools
 * @module
 */
import * as THREE from 'three';
import { sharedCorners } from '../../geometry/builder/shared-corners.js';
import { TUFT_SHAPE } from '../../geometry/plants/plant-tuft.js';
import { beginLandTiles, layCountry, takeLandTiles } from '../../geometry/ground/laid-country.js';
import { createLaidCover } from '../../geometry/ground/laid-cover.js';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { createBreather } from '../../runtime/loading/lazy-sets.js';
import { createPieceBatch, TIGHT } from '../batches/piece-batch.js';
import { cityUniforms, coverUnderSky, createCityMaterial } from '../towns/city-material.js';
import { cityMesh } from '../towns/city-mesh.js';
import { createBasinWater } from '../water/basin-water.js';
import { createSimpleWater } from '../water/water-simple.js';
import { createEdgesAhead } from './edges-ahead.js';
import { createLandNearby } from './land-nearby.js';

const BOUND = 0.445, // of the side: how far from the middle one gets
  TILE_NAME = 'laid land';

// The tiles laid at once, and the plain ones far off after them: whoever has laid the land by then cuts those, for each worker more would lay all of it beside them.
function landOrders(builders, hasLater) {
  if (!builders?.pooled()) return { plainly: null, started: null };
  const started = beginLandTiles(builders);
  return { plainly: hasLater ? started.first[0].tiles.then(() => beginLandTiles(builders, undefined, true)) : null, started };
}

/**
 * Has the workers begin with a land before the page itself knows it: for a world whose ground takes a second to work out, which every worker does anew. The page works it out
 * meanwhile, and `createLaidLand` takes this as `begun`.
 *
 * @param {object} builders As `createLaidLand` takes them.
 * @param {{ hasLater?: boolean }} [o] Whether some of it is laid only as one comes near (`round.later`).
 * @returns {Promise<object>} Kept when the page may go on with long work of its own (`handedOver` of the pool).
 */
export async function beginLand(builders, { hasLater = false } = {}) {
  const begun = landOrders(builders, hasLater);
  await builders?.handedOver?.();
  return begun;
}

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent What the meshes join.
 * @param {number} [o.size=384] The side of the land, metres, round the origin; brought to whole squares.
 * @param {{ x0: number, z0: number, x1: number, z1: number }} [o.rect] Where the land lies, metres, in the place of `size`, if it is no square round the origin (`layCountry`): a valley, an
 *   oblong from a hill to its shore.
 * @param {(x: number, z: number) => number} [o.heightAt] The bare land, metres; a plain unless given.
 * @param {object[]} [o.grades=[]] Where it is worked level or to a slope, as `workedHeights` takes them.
 * @param {object[]} [o.areas=[]] @param {object} [o.base] @param {object[]} [o.flights=[]] @param {object[]} [o.holes=[]] @param {object[]} [o.kerbs=[]] @param {number} [o.cell=2] As `layGround` takes them.
 * @param {number} [o.tile=48] The side of the squares it is drawn in, metres: larger ones are fewer draws and a little more beside the picture.
 * @param {object[]} [o.basins=[]] Pools, as `basinArea` takes them; they lie over all areas.
 * @param {ReturnType<import('../../geometry/land/natural-cover.js').createNaturalCover>} [o.cover] What its grass is like, from place to place: blades then stand about the visitor on what is
 *   laid as grass clear of paving and edging by a tuft’s spread (`growsAt(x, z)`), and its earth lies bare on `ways` and along paving that feet cut the corners of. Without it the areas supply their own turf.
 * @param {number} [o.bound] How far from the middle the visitor gets, metres; not quite to the edge of the finer land if not given.
 * @param {ReturnType<import('../../motion/visitor/soft-border.js').borderBeside>} [o.border] In the place of `bound`, a border that follows the ways and places one may visit.
 * @param {number} [o.softBorder=0] Metres before either over which whoever goes on out grows slower, so that they stand without a wall (`slackenAtBorder`).
 * @param {object[]} [o.roads=[]] The world's roads, for its map; they are drawn only where an area is laid for them.
 * @param {{ size?: number, rect?: object, cell?: number, base?: object, areas?: object[], ways?: object[], hem?: number, later?: number, cover?: object }} [o.round] The country round it, `cover` how its grass is worn or coloured, laid in the same way but coarser: `size` metres
 *   across, or in a `rect` as the land itself, in squares of `cell` (16); `areas` its own, `ways` its roads, laid as finely as the land itself, `hem` how far its finer middle hangs down at the seam (2), `later` how
 *   far from the origin a road lies wholly, metres, that is laid finely only when the visitor comes as near as that: until then it lies there plainly, in its own colours, without kerbs.
 * @param {number | null} [o.seaLevel=null] The height of a sea, metres. @param {object | null} [o.sea] Draws it (`createSimpleWater`), over all the land there is; if
 *   not given, the water at `seaLevel` is another's to draw.
 * @param {number} [o.rim=size/2] How far from the middle the haze closes over the land's end, metres; farther where a country is drawn beyond it (`createFarCountry`).
 * @param {ReturnType<typeof cityUniforms>} [o.uniforms] The light its stuffs share with the houses': night, wet. @param {THREE.Material} [o.material] What the ground is drawn with.
 * @param {object[]} [o.fans] How to lay the `setts` whose seed is 4 to 8: a row for each of them (`SETT_FANS`, city-material.js).
 * @param {object} [o.water] Changes to the pools' water (`createBasinWater`).
 * @param {object | false} [o.turf] Changes to `LAID_TURF`, how the grass of its areas of `grass` stands (`createLaidCover`), which a world with a sky grows about the visitor; false for none.
 * @param {number} [o.seed=0] Other patches in it; the world's own unless given.
 * @param {object | null} [o.builders] A pool whose workers do `landJobs` of these same options: a large land then stands in a share of the time. The page builds the tiles itself unless given.
 * @param {THREE.WebGLRenderer} [o.renderer] What draws it, seen by `camera`: its tiles are then one draw, each of them still left out where it is out of sight. `createWorld` gives both.
 * @param {THREE.Camera} [o.camera]
 * @param {boolean} [o.whole=false] Whether the page was opened on a level that holds nothing back: all is laid finely then, the nearest first.
 * @param {object | null} [o.begun] What `beginLand` gave, where the workers began before these options were known to the page.
 * @param {() => Promise<void>} [o.breathe] Waited for between two tiles of the ground, so that the page goes on.
 * @param {(() => boolean) | null} [o.isIdle=null] Whether the page has nothing else to do just now, asked again and again. Given, the land is handed over as soon as its heights can be asked, while the workers
 *   still build its tiles, and the page helps them only then: whoever draws it waits for `stands()` first. `createWorld` gives it.
 * @returns {Promise<{ mesh: THREE.Group, groundAt: Function, bareAt: Function, map: object, surfaceAt: Function, areaAt: Function, cover?: () => object, growsAt?: Function, solids: object[], strikes: object[], seaLevel: number | null,
 *   size: number, bound: number, roads: object[], uniforms: object, water: object, pools: object[], farther: Promise<void>, follow: (level: { reach?: number }) => void, laidBefore: (at: { x: number, z: number }) => Promise<void> | null, foresee: (at: { x: number, z: number }) => void, update: (elapsed: number, air?: object, eye?: object, seconds?: number) => void, dispose: () => void }>} What `createWorldLand` gives, and
 *   `solids`, the steps' rails for `spaces.addSolids`; `strikes`, where the fountains fall, for their sound; `pools`, its basins as `basinArea` gives them, for `createBasinMirror`;
 *   `bareAt` and `map.ground` sample the surface without raised rims for the relief and plants; `farther`: when what of `round.later` was near the visitor at first lies finely;
 *   `laidBefore`: lays it finely round a place before somebody is set down there, null where it lies so already; `foresee` has the workers begin with a place somebody may go to in a moment; `update` needs their `eye` and the `seconds` since the last frame for it.
 */
export async function createLaidLand({
  parent,
  size = 384,
  rect,
  heightAt = () => 0,
  grades = [],
  areas = [],
  base,
  flights = [],
  holes = [],
  kerbs = [],
  cell = 2,
  tile,
  basins = [],
  cover = null,
  bound,
  border,
  softBorder = 0,
  roads = [],
  round = null,
  rim,
  seaLevel = null,
  sea = null,
  fans,
  uniforms = cityUniforms({ fans }),
  material = createCityMaterial(uniforms),
  water: look = {},
  turf = {},
  seed = 0,
  builders = null,
  begun = null,
  whole: isWhole = false,
  breathe = createBreather(),
  isIdle = null,
  renderer = null,
  camera = null,
}) {
  const mesh = new THREE.Group(),
    plain = new Map(), // what lies where a road is far away, by the number of its tile: hidden while it lies finely
    fine = new Map();
  let isGone = false,
    batch = null; // of all tiles that stay
  function lay(faces) {
    const tile = Object.assign(
      cityMesh(typeof faces.parts === 'function' ? sharedCorners(faces.parts(), { isOwn: true }) : faces, material),
      {
        name: TILE_NAME,
      },
    );
    cardOnly(tile.geometry, { isOwn: true }); // whoever asks for a height asks `laid`
    tile.matrixAutoUpdate = false;
    mesh.add(tile);
    return tile;
  }
  function layFinely(faces, tile) {
    if (faces) fine.set(tile, lay(faces));
    if (plain.has(tile)) plain.get(tile).visible = false;
  }
  function layPlainly(tile) {
    if (plain.has(tile)) plain.get(tile).visible = true;
    fine.get(tile)?.removeFromParent();
    fine.get(tile)?.geometry.dispose();
    fine.delete(tile);
  }
  // workers begin before the page lays its own, for that takes a second of a large land
  const { plainly, started } = begun ?? landOrders(builders, round?.later < Infinity),
    laid = layCountry({ size, rect, heightAt, grades, areas, base, flights, holes, kerbs, cell, tile, basins, round, cover });
  async function layHere(from, to, build, take) {
    for (let i = from; i < to; i++) {
      const faces = build(i);
      if (faces.faces) take(faces, i);
      await breathe();
    }
  }
  const isPutOff = laid.first < laid.tiles.length;
  let tended = []; // what is done to each tile before it is drawn, with all it holds for that; null once all lie
  function layFirst(faces) {
    if (isGone) return null;
    const tile = lay(faces);
    for (const tend of tended) tend(tile);
    return tile;
  }
  function layPlain(faces, number) {
    const tile = layFirst(faces);
    if (!tile) return;
    plain.set(number, tile);
    tile.visible = !fine.has(number); // (somebody may stand there already)
  }
  const taken = started && [
    takeLandTiles(started, layFirst, laid, breathe, isIdle ?? undefined),
    ...(plainly ? [{ done: plainly.then(work => takeLandTiles(work, layPlain, laid, breathe).done) }] : []),
  ];
  async function layAll() {
    if (taken) await Promise.all(taken.map(({ done }) => done));
    else {
      await layHere(0, laid.first, laid.buildTile, layFirst);
      await layHere(laid.first, laid.tiles.length, laid.buildPlain, layPlain);
    }
    laid.letGoPlain();
    tended = null;
  }
  const lies = layAll();
  lies.catch(() => {}); // (told to whoever waits for it)
  if (!isIdle || !taken) await lies;
  // A frame goes through a third of the meshes it did when all tiles are one. Those laid finely as somebody comes stay by themselves, for they come and go.
  async function gather() {
    if (!renderer || batch || isGone) return;
    const apart = new Set(fine.values()),
      tiles = mesh.children.filter(tile => tile.name === TILE_NAME && !apart.has(tile) && tile.geometry.attributes.position.array.length),
      count = of => tiles.reduce((sum, { geometry }) => sum + of(geometry), 0),
      numbers = new Map(Array.from(plain, ([number, tile]) => [tile, number])),
      Batch = createPieceBatch({ renderer, camera });
    if (!tiles.length) return;
    batch = new Batch(
      material,
      count(({ attributes }) => attributes.position.count),
      count(({ index }) => index.count),
      TIGHT,
    );
    Object.assign(batch, { name: TILE_NAME, castShadow: true, receiveShadow: true });
    mesh.add(batch);
    for (const tile of tiles) {
      const piece = batch.add(tile.geometry),
        show = isShown => batch.show(piece, isShown);
      show(tile.visible);
      mesh.remove(tile);
      tile.geometry.dispose();
      if (numbers.has(tile)) plain.set(numbers.get(tile), { set visible(isShown) { show(isShown); } }); // prettier-ignore
      await breathe();
      if (isGone) return;
    }
  }
  const nearby = isPutOff
    ? createLandNearby({
        country: laid,
        show: layFinely,
        take: layPlainly,
        builders: started ? builders : null,
        reach: isWhole ? Infinity : round.later,
        breathe,
      })
    : null;
  const { half, whole, worked, pools } = laid;
  const waves =
    sea && seaLevel !== null
      ? createSimpleWater({
          ...{ width: whole * 2, depth: whole * 2, segs: 300, middle: Math.min(whole * 2, half * 4), level: seaLevel },
          depthAt: (x, z) => Math.max(0, seaLevel - worked(x, z)),
          ...sea,
        })
      : null;
  if (waves) mesh.add(waves.mesh);
  const clock = { value: 0 },
    water = createBasinWater({ ...look, parent: mesh, basins: pools, time: clock });
  parent.add(mesh);
  const edges = createEdgesAhead(laid);
  const grass = turf && (cover ?? createLaidCover({ laidAt: laid.laidAt, turf, seed }));
  return {
    ...{ mesh, water, pools, uniforms, roads, seaLevel },
    farther: nearby?.settled ?? Promise.resolve(),
    /** Waits until all of it lies that the first view may show; the page helps to build what no worker has begun. */
    async stands() {
      for (const { help } of taken || []) await help?.();
      await lies;
      await gather();
    },
    /** Does something to each of those tiles while its numbers are still the page's: to all that lie there, and to the others as they come. */
    eachTile(tend) {
      tended?.push(tend);
      mesh.children.filter(tile => tile.name === TILE_NAME && tile !== batch).forEach(tend);
    },
    laidBefore: at => nearby?.laidBefore(at) ?? null,
    foresee: at => nearby?.foresee(at),
    follow: ({ reach = 1 }) => nearby?.setReach(reach === Infinity ? Infinity : round.later),
    // the grass a world grows on it by itself: only where grass is laid
    ...(grass && { cover: () => grass, growsAt: (x, z) => laid.growsAt(x, z, TUFT_SHAPE.spread) }),
    map: { ground: laid.bareAt }, // a relief of a kilometre shows no kerb
    ...{
      bareAt: laid.bareAt,
      groundAt: laid.heightAt,
      surfaceAt: laid.surfaceAt,
      areaAt: laid.areaAt,
      solids: laid.solids,
      strikes: water.strikes,
    },
    ...{ size: whole * 2, bound: bound ?? Math.round(half * 2 * BOUND), border, softBorder, rim },
    // the hour and the weather, where the world has a sky
    update(elapsed, air, eye, seconds = 0) {
      clock.value = elapsed;
      if (eye) {
        nearby?.follow(seconds, eye);
        edges.follow(seconds, eye);
      }
      waves?.update(elapsed);
      if (!air) return;
      uniforms.uNight.value = 1 - Math.min(1, Math.max(0, air.day));
      uniforms.uWet.value = air.wet ?? 0;
      if (air.sunDir) uniforms.uShadeSun.value.copy(air.sunDir);
      if (air.groundLoss && air.sunDir) uniforms.uGroundLoss.value.copy(air.groundLoss);
      else uniforms.uGroundLoss.value.setRGB(0, 0, 0);
      if (air.zenith) coverUnderSky(uniforms, air.zenith);
    },
    dispose() {
      isGone = true;
      nearby?.dispose();
      water.dispose();
      waves?.dispose();
      batch?.free();
      for (const tile of mesh.children) tile.geometry?.dispose();
      mesh.removeFromParent();
    },
  };
}
