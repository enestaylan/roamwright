/**
 * Small plants standing about the walker: grass and what grows in it, or a field's crop. The ground is a grid of cells, ring
 * within ring (`SWARD_RINGS`), in each of which the caller's `place` stands a plant or none. The cells are filled and culled a
 * tile at a time, so that what is behind the eye costs nothing, and all the tiles of a patch are one draw (`plant-batch.js`).
 *
 * ```js
 * const { tuftPatch } = createTuftPatch({
 *   camera,
 *   scene,
 *   currentSpace: () => 'land',
 *   density: () => 42,
 *   plants: ['grass'],
 *   plantGeometry: () => geometry,
 *   batchMaterial: () => material,
 *   hash: createHash(3),
 * });
 * const meadow = tuftPatch(() => 'land', groundAt, () => true); // a plant in every cell; the third says what stands where
 * meadow.update(); // each frame
 * ```
 *
 * @level place
 * @need grass and small plants, or a crop, thick about the walker
 * @module
 */
import { SCATTER_TILES, createScatterTiles } from '../../geometry/land/scatter-tiles.js';
import { TUFT_SHAPE } from '../../geometry/plants/plant-tuft.js';
import { SWARD_RINGS } from '../../geometry/plants/sward.js';
import { TAU } from '../../math/numbers/scalar.js';
import { createPlantBatch, mergePlantModels } from './plant-batch.js';

const FULL = 42, // what `density` says where nothing is spared
  PLACED_FOR = 1.3, // metres across the cell a caller's widths are given for when it names no rings of its own ...
  OVERLAP = 2.4, // ... and how much broader than its smaller cell's share a tuft then is, so neighbours close up into a sward
  LEANS = TUFT_SHAPE.spread + 0.2, // metres from its middle to which a tuft one metre wide covers the ground, its leaves leaning out past its feet
  SEEDS = [301, 302], // of the two numbers every cell has: where in the cell its plant stands, and what it is like
  HELD = SCATTER_TILES.lead + SCATTER_TILES.keep,
  // the most tiles of a ring that can be held at once: all that a disc of its reach, and what is kept beyond, can touch
  tilesOf = ({ cell, side, reach }) => Math.ceil(Math.PI * ((reach + HELD) / (cell * side) + Math.SQRT2) ** 2);

/**
 * The patches of one world, bound to its camera, scene, spaces, quality and plants.
 * @param {object} options
 * @param {THREE.Camera} options.camera - The camera the patch follows.
 * @param {THREE.Object3D} options.scene - Where the patch's meshes are added (on layer 1).
 * @param {() => unknown} options.currentSpace - The space the camera is in, compared with each patch's `home()`.
 * @param {() => number} options.density - How far the quality lets the plants stand: 42 the whole way, 0 not at all.
 * @param {readonly number[]} [options.reach=[1]] - How many times as far as it says each ring stands, from the inmost; the last holds for those after it.
 * @param {number} [options.overGround=45] - Metres over the ground above which nothing is drawn: from the air the ground's own colour stands for it.
 * @param {(name: string, detail: number) => THREE.BufferGeometry | null} options.plantGeometry - The geometry of the plant called `name` for the
 *   ring `detail`, in the layout of `geometry/plants/plant-parts.js`, or null where it is not seen so far off.
 * @param {string[]} options.plants - The names of all that may stand in a patch: with the first patch each is grown once, for the visit.
 * @param {(uniforms: object) => THREE.Material} options.batchMaterial - The material of a patch
 *   (`createSmallPlants`, rendering/plants/plant-material.js).
 * @param {((x: number, z: number) => boolean) | null} [options.clearAt=null] - Where grass may lie: a tuft as broad as its cell, metres across far off,
 *   that would hang over other ground, a road or a floor, is drawn in beside it. All of it may lie anywhere unless given.
 * @param {(col: number, row: number, seed: number) => number} options.hash - A seeded integer hash (`createHash`), which gives each cell
 *   its two numbers.
 * @param {ReturnType<typeof import('../land/laid-floors.js').createLaidFloors> | null} [options.floors=null] - The floors laid over the land: no
 *   plant grows through one while it is there.
 * @returns {{ tuftPatch: Function }} `tuftPatch(home, ground, place, rings)`, which returns a patch.
 */
export function createTuftPatch({
  camera,
  scene,
  currentSpace,
  density,
  reach: stretch = [1],
  overGround = 45,
  plants,
  plantGeometry,
  batchMaterial,
  clearAt = null,
  hash,
  floors = null,
}) {
  const kindOf = new Map(plants.map((name, i) => [name, i])),
    grown = new Map(); // all the plants for so many rings in one geometry, shared by every patch of as many
  const modelsFor = levels => {
    if (!grown.has(levels))
      grown.set(
        levels,
        mergePlantModels(Array.from({ length: levels }, (_, level) => plants.map(name => plantGeometry(name, level))).flat()),
      );
    return grown.get(levels);
  };
  // What `place` says of the plant of the cell it was asked about; set back to a common tuft of grass before each asking.
  const tuft = {
    x: 0, // where it stands: the cell's own spot, unless `place` moves it
    z: 0,
    y: 0, // the height of its foot
    turn: 0, // how it is turned round the upright, radians: any way, unless `place` sets it in a row
    wide: 1, // its width and its height, times the plant's own
    tall: 1,
    r: 1, // what its place tints it, linear
    g: 1,
    b: 1,
    plant: 'grass',
    whole: false, // whether it has a size of its own, and is not a tuft as broad as its cell
    dry: 0.12, // the share of its leaves dried to straw
    stalks: 0.25, // the share of its flowering stalks that have risen
    broad: 1, // its blades' breadth, times their own
    among: null, // a flower or weed standing in the same cell among its leaves, by its name, or null
  };

  // how far a tuft's leaves may lie one way: all of `far`, or short of what is not grass
  const roomTo = (dx, dz, far) =>
    !clearAt(tuft.x + (dx * far) / 2, tuft.z + (dz * far) / 2) ? far / 4 : clearAt(tuft.x + dx * far, tuft.z + dz * far) ? far : far / 2;
  function drawIn(ground) {
    const far = tuft.wide * LEANS,
      [east, west, south, north] = [roomTo(1, 0, far), roomTo(-1, 0, far), roomTo(0, 1, far), roomTo(0, -1, far)];
    if (east + west + south + north === 4 * far) return;
    const y = ground(tuft.x, tuft.z);
    tuft.x += (east - west) / 2;
    tuft.z += (south - north) / 2;
    tuft.y += ground(tuft.x, tuft.z) - y;
    tuft.wide = Math.min(east + west, south + north) / 2 / LEANS;
  }

  /**
   * A patch of plants in the space `home()`, whose ground is `ground(x, z)`.
   * `place(x, z, stood, like, ix, iz, tuft, cell)` says whether a plant stands in cell (ix, iz) at (x, z), and writes what it is like
   * into `tuft`; `stood` and `like` are the cell's two numbers, 0 to 1, and `cell` its width in metres. With no `rings` given they are the
   * sward's, and a tuft's `wide` is its width in a cell of 1.3 metres, of which each ring takes its share.
   * Returns `update`, to be called every frame; `refresh(x0, z0, x1, z1)`, which has a box of ground (or all) asked about again,
   * for when the caller's rule changes; `release`, which takes the patch out of the scene for good; `meshes`, the one it is drawn by; and `batch`,
   * which tells what stands (`plant-batch.js`).
   */
  function tuftPatch(home, ground, place, asked = SWARD_RINGS) {
    const rings = asked.map((ring, k) => ({ ...ring, reach: ring.reach * (stretch[k] ?? stretch.at(-1)) })),
      models = modelsFor(rings.length),
      batch = createPlantBatch({
        models,
        levels: rings.map(ring => ({ slots: tilesOf(ring), most: 2 * ring.side ** 2 })),
        material: batchMaterial,
      }),
      { mesh } = batch,
      held = new Map(); // the slot of each filled tile
    mesh.name = 'plants about the walker';
    mesh.layers.set(1);
    scene.add(mesh);
    // the place in the models of a plant called `name` in ring `level`, or -1 where it is not seen so far off
    const kindIn = (name, level) => {
      if (!kindOf.has(name)) throw new Error(`no plant called ${name} was named to the patches`);
      const kind = level * plants.length + kindOf.get(name);
      return models.counts[kind] ? kind : -1;
    };

    function fill(tile) {
      const { cell, side } = rings[tile.level],
        spread = asked === SWARD_RINGS ? (OVERLAP * cell) / PLACED_FOR : 1;
      for (let row = tile.row * side; row < (tile.row + 1) * side; row++)
        for (let col = tile.col * side; col < (tile.col + 1) * side; col++) {
          const stood = hash(col, row, SEEDS[0]),
            like = hash(col, row, SEEDS[1]);
          tuft.x = (col + stood) * cell;
          tuft.z = (row + like) * cell;
          tuft.wide = tuft.tall = tuft.r = tuft.g = tuft.b = 1;
          tuft.plant = 'grass';
          tuft.whole = false;
          tuft.dry = 0.12;
          tuft.stalks = 0.25;
          tuft.broad = 1;
          tuft.among = null;
          tuft.turn = like * TAU;
          if (!place(tuft.x, tuft.z, stood, like, col, row, tuft, cell) || floors?.covers(tuft.x, tuft.z, stood)) continue;
          if (!tuft.whole) {
            tuft.wide *= spread;
            if (clearAt) drawIn(ground);
          }
          batch.note(kindIn(tuft.plant, tile.level), tuft);
          if (!tuft.among) continue;
          // the flower among them has a size and a colour of its own, a little its neighbours' unlike
          tuft.turn = stood * TAU;
          tuft.wide = 0.84 + stood * 0.32;
          tuft.tall = tuft.wide * (0.86 + ((stood * 7.7) % 1) * 0.28);
          tuft.r = tuft.g = tuft.b = 0.85 + ((stood * 13.3) % 1) * 0.3;
          tuft.dry *= 0.6;
          tuft.stalks = tuft.broad = 1;
          batch.note(kindIn(tuft.among, tile.level), tuft);
        }
      const slot = held.get(tile) ?? batch.take(tile.level);
      held.set(tile, slot);
      batch.lay(slot);
    }
    function empty(tile) {
      if (!held.has(tile)) return;
      batch.give(held.get(tile));
      held.delete(tile);
    }

    const tiles = createScatterTiles({ rings, fill, empty, show: (tile, seen) => batch.show(held.get(tile), seen) });
    let reached = -1;
    function update() {
      const share = Math.min(1, density() / FULL),
        { x, y, z } = camera.position,
        height = y - ground(x, z);
      mesh.visible = share > 0 && currentSpace() === home() && height < overGround;
      if (!mesh.visible) return;
      floors?.sync();
      if (share !== reached) {
        reached = share;
        rings.forEach(({ reach }, level) => batch.span(level, level ? rings[level - 1].reach * share : 0, reach * share, true));
      }
      tiles.update(x, z, share, Math.max(0, height));
    }
    const refresh = (x0, z0, x1, z1) => tiles.invalidate(x0, z0, x1, z1),
      unwatch = floors?.watch(refresh);
    function release() {
      unwatch?.();
      tiles.clear();
      scene.remove(mesh);
      batch.dispose(); // the plants' own geometry stays for the other patches
    }
    return { update, refresh, release, meshes: [mesh], batch };
  }
  return { tuftPatch };
}
