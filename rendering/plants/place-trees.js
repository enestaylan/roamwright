/**
 * The trees of a place made from map data (`openMapPlace`), each drawn by how far off it stands: whole near by, in a lighter form
 * farther out, and beyond as a picture of itself. Tens of thousands over a district are a handful of draws.
 *
 * ```js
 * const heights = { values: new Float32Array(256).fill(4), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
 * const place = await openMapPlace({ data: { heights, streets: [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }] }, seed: 7 });
 * const trees = standPlaceTrees(place, { parent: scene, camera, material, kinds: [{ near: new THREE.ConeGeometry(2, 7), far: new THREE.ConeGeometry(2, 7, 5) }] });
 * trees.update(); // each frame
 * ```
 *
 * @level place
 * @need the trees of a real city, along its streets and in its parks
 * @module
 */

import * as THREE from 'three';
import { TRS } from '../../geometry/builder/primitives.js';
import { geometryOfParts, partsGeometry } from '../../geometry/plants/foliage.js';
import { growKind } from '../../geometry/plants/plant-trees.js';
import { TREE_NUMBERS } from '../../geometry/maps/map-woods.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { createCellLod } from '../batches/cell-lod.js';
import { meshTreeBins } from './plant-cells.js';
import { letGo } from '../../math/numbers/array-room.js';
import { allCardOnly } from '../../geometry/rooms/card-only.js';
import { treeImpostorAtlasOn } from '../batches/tree-impostor-atlas.js';
import { bakeTreeImpostorRow } from '../batches/tree-impostor-row.js';

/** How far a place's trees are seen how, in metres. */
export const PLACE_TREE_REACH = {
  /** Within the first a tree is whole, within the second in its lighter form, and to the last a picture. */
  whole: 130,
  light: 240,
  seen: 9000,
  /** How far round the viewer trees behind them still cast their shade into view, where no `sun` is given to tell it. */
  shade: 260,
  /** Past this none is whole on any level: in the largest picture that is drawn a leaf is under a pixel there. */
  leaves: 780,
  /** The most triangles the whole trees round the viewer may have together: where they stand so thick that it is more, each hides the next and they are whole less far. */
  most: 2.2e6,
};

const SINK = 0.15, // metres a tree's foot stands in the ground
  SQUARE = 20, // metres of the squares the thickness of a wood is told by
  SHADE_ROOM = 20, // past the sun's shadows, whose box follows the viewer by steps: a crown's own breadth and what one goes meanwhile
  LEAST = 0.35, // the share of its distance a tree is whole within in the thickest
  AT_ONCE = 200, // trees of a tile made at a step
  ASKING = 8; // milliseconds for which kinds are asked for one after the other before the page has a frame back

const trianglesOf = ({ index, attributes: { position } }) => (index ?? position).count / 3;

// For each tree of the cells the share of `whole` within which it is drawn whole, by how many triangles stand on a square metre round it.
function shareByThickness(cells, { whole, most }) {
  const squares = new Map(),
    keyOf = (i, j) => i * 65536 + j,
    placesOf = ({ mesh }) => mesh.instanceMatrix.array,
    squareAt = metres => Math.floor(metres / SQUARE);
  for (const cell of cells) {
    const each = trianglesOf(cell.mesh.geometry),
      places = placesOf(cell);
    for (let i = 12; i < places.length; i += 16) {
      const key = keyOf(squareAt(places[i]), squareAt(places[i + 2]));
      squares.set(key, (squares.get(key) ?? 0) + each);
    }
  }
  const shares = new Map();
  const shareOf = (i, j) => {
    const key = keyOf(i, j);
    if (!shares.has(key)) {
      let sum = 0;
      for (let k = 0; k < 9; k++) sum += squares.get(keyOf(i - 1 + (k % 3), j - 1 + Math.floor(k / 3))) ?? 0;
      const metres = Math.sqrt((most * (3 * SQUARE) ** 2) / (Math.PI * sum));
      shares.set(key, Math.max(LEAST, Math.min(1, metres / whole)));
    }
    return shares.get(key);
  };
  for (const cell of cells) {
    const places = placesOf(cell),
      share = new Float32Array(places.length / 16);
    for (let k = 0; k < share.length; k++) share[k] = shareOf(squareAt(places[k * 16 + 12]), squareAt(places[k * 16 + 14]));
    if (share.some(one => one < 1)) cell.nearShare = share;
  }
}

const onPage = far =>
  overFrames(
    (function* () {
      return bakeTreeImpostorRow(far);
    })(),
  );

// Send only the attributes the distant picture reads. The full geometry stays with the renderer.
const picturesOn = workers => far => {
  const { position, normal, color, aLeaf } = far.attributes,
    geometry = Object.fromEntries(
      Object.entries({ position, normal, color, aLeaf }).flatMap(([name, held]) => (held ? [[name, held.array]] : [])),
    );
  return workers.run('tree picture', { geometry: { ...geometry, index: far.index?.array ?? null } });
};

/**
 * A kind of tree: whole, and in a lighter form.
 * @typedef {{ near: THREE.BufferGeometry, far: THREE.BufferGeometry, row?: object }} TreeKind With its picture (`row`), if that was taken where it was grown.
 */

/**
 * A kind of tree that a world's workers grow (`worldJobs`), with its picture: the page has nothing long to do.
 *
 * @param {{ pooled: () => boolean, run: (job: string, input: object) => Promise<object> } | null} workers The world's; without any, or where the page has none, the page grows it.
 * @param {string} name As `growKind` takes it. @param {{ form?: number, seed?: number, greens?: number[], wood?: number, whorls?: object }} [told] As in `growKind`, including the shape of the tiers of a conifer.
 * @returns {() => TreeKind | Promise<TreeKind>} One of the `kinds` of {@link standPlaceTrees}.
 */
export const grownTreeKind = (workers, name, told) =>
  workers?.pooled()
    ? async () => {
        const { near, far, row } = await workers.run('grown tree', { name, ...told });
        return { near: geometryOfParts(near), far: geometryOfParts(far), row };
      }
    : () => {
        const { near, far } = growKind(name, told);
        return { near: partsGeometry(near), far: partsGeometry(far) };
      };

/**
 * Stand a place's trees: those that were measured, and the woods made up on its open ground.
 * @param {import('../../geometry/maps/map-place.js').MapPlace & { later?: () => Promise<Float32Array[]> }} place - The place. `later` gives trees that are asked for when the others stand, as `treesOf` tells
 *   them: a wood far off, for which nobody waits at the door.
 * @param {object} options
 * @param {THREE.Object3D} options.parent - Where the meshes are added.
 * @param {THREE.PerspectiveCamera} options.camera - The viewer.
 * @param {(rows: Float32Array[]) => void} [options.onTrees] Receives the measured rows followed by the generated tiles once, before they stand. For shade on the things among them.
 * @param {(TreeKind | (() => TreeKind | Promise<TreeKind>))[]} options.kinds - The trees of the country, or functions that grow them, called a frame apart, or have a worker do it (`grownTreeKind`).
 *   A wood is mostly of one kind, those that stand beside each other in this list mixing most; a measured tree is of the first.
 * @param {THREE.Material} options.material - What they are drawn with.
 * @param {number} [options.seed=0] - Their turns and shades.
 * @param {Partial<typeof PLACE_TREE_REACH>} [options.reach] - Changes to {@link PLACE_TREE_REACH}.
 * @param {() => (THREE.DirectionalLight | null | undefined)} [options.sun] - The light whose shadows they cast (`world.sky.sun`): only what stands in its map is drawn into it, a few hundred
 *   trees in a thick wood and not thousands.
 * @param {object | null} [options.workers=null] Workers with `worldJobs` to take the trees' pictures. Without a pool the page takes them between frames.
 * @param {(far: THREE.BufferGeometry) => Promise<object>} [options.bakeRow] - Takes a tree's picture (`bakeTreeImpostorRow`), some 60 ms for
 *   each kind: a world whose workers can load Three.js has them do it.
 * @returns {{ update: () => void, setReach: (times: number) => void, grown: Promise<void>, ready: Promise<number>, farther: Promise<number> }} `update`, for each frame; `setReach`, how many times as far they
 *   keep their finer forms, for a level that holds nothing back (`reach` of `QUALITY_LEVELS`), in the thickest wood too, never nearer than usual; `grown`, when the kinds are grown and
 *   their pictures taken, after which no step is long; `ready`, when all trees stand, with how many; `farther`, the same of those that come `later`.
 */
export function standPlaceTrees(
  place,
  {
    parent,
    camera,
    kinds,
    onTrees,
    material,
    seed = 0,
    reach = {},
    sun = () => null,
    workers = null,
    bakeRow = workers?.pooled() ? picturesOn(workers) : onPage,
  },
) {
  const { whole, light, seen, shade, leaves, most } = { ...PLACE_TREE_REACH, ...reach };
  const stands = []; // the cells of all that were stood at once, and what draws them by distance
  let near = whole,
    growers = kinds; // until they have grown: what grows them may hold the arrays of all of them
  const many = kinds.length;
  kinds = null;

  // The trees of one tile as a mesh to each kind, a few at a step: asking how high the ground lies takes longest. What is past the country's edge has no ground to stand on.
  function* binsOf(numbers, tile, grown) {
    const random = mulberry32(seed * 613 + tile),
      bins = Array.from({ length: many }, (_, kind) => ({ kind, matrices: [], colours: [] }));
    for (let i = 0; i < numbers.length; i += TREE_NUMBERS) {
      if (i && i % (AT_ONCE * TREE_NUMBERS) === 0) yield;
      const [x, , z, size, pick] = numbers.subarray(i, i + TREE_NUMBERS),
        y = place.heightAt(x, z);
      if (Number.isNaN(y)) continue;
      const { matrices, colours } = bins[Math.min(many - 1, Math.floor(pick * many))],
        tone = 0.82 + 0.3 * random(),
        wide = size * (0.92 + 0.16 * random());
      matrices.push(...TRS(x, y - SINK, z, wide, size, wide, random() * TAU).elements);
      colours.push(tone * (0.94 + 0.12 * random()), tone, tone * 0.94);
    }
    return bins
      .filter(({ matrices }) => matrices.length)
      .map(({ kind, matrices, colours }) => ({ kind, matrices: Float32Array.from(matrices), colours: Float32Array.from(colours) }));
  }
  function* grow() {
    const grown = [];
    for (const kind of growers) {
      grown.push(typeof kind === 'function' ? kind() : kind);
      yield;
    }
    growers = null;
    return grown;
  }
  // The kinds and their pictures: the only long steps there are, each in a frame of its own. Kinds that workers grow are only asked for: all of them at once, for they come last
  // of all that a world waits for.
  async function grownKinds() {
    const work = grow(),
      began = performance.now();
    let step = work.next();
    while (!step.done && performance.now() - began < ASKING) step = work.next();
    const forms = await Promise.all(step.done ? step.value : await overFrames(work));
    // seen from so far off that the lighter form is as good a sitter
    return { forms, rows: await Promise.all(forms.map(({ far, row }) => row ?? bakeRow(far))) };
  }
  function* stand({ forms: grown, rows }, asked) {
    const impostorAtlas = yield* treeImpostorAtlasOn(workers, rows);
    const group = new THREE.Group(), // the meshes of the cells, which the level of detail takes out again
      stood = [],
      forms = { near: grown.map(({ near }) => near), far: grown.map(({ far }) => far), impostor: grown.map((_, kind) => kind) };
    yield;
    for (const [tile, numbers] of asked.entries()) {
      stood.push(...meshTreeBins(yield* binsOf(numbers, tile, grown), forms, { material, group }));
      yield;
    }
    shareByThickness(stood, { whole, most });
    const made = createCellLod({ compact: true, instanceJitter: 0.15, impostorAtlas });
    made.batch(stood, parent);
    allCardOnly([...forms.near, ...forms.far]);
    stands.push({ cells: stood, lod: made });
    return stood.reduce((sum, { full }) => sum + full, 0);
  }
  let growing = grownKinds();
  const areGrown = growing.then(() => {});
  async function standAll() {
    const measured = Float32Array.from(place.trees.flatMap(({ x, z }) => [x, 0, z, 1.1, 0])),
      asked = await Promise.all(place.tiles.map(({ index }) => place.treesOf(index)));
    const rows = [measured, ...asked];
    onTrees?.(rows);
    return overFrames(stand(await growing, rows));
  }
  const ready = standAll();
  async function standFarther() {
    await ready;
    const all = await growing;
    growing = null;
    const many = place.later ? await overFrames(stand(all, await place.later())) : 0;
    for (const { rgba } of all.rows) letGo(rgba); // the pictures are in the atlas
    return many;
  }
  const looks = { camera, farDistance: light, impostorDistance: seen, shadowRange: shade, lightDirection: null, shadowMiddle: null },
    toSun = new THREE.Vector3();
  function aimShade(light) {
    if (!light) return;
    looks.shadowRange = light.castShadow ? light.shadow.camera.right + SHADE_ROOM : 0;
    looks.lightDirection = toSun.copy(light.position).sub(light.target.position).normalize();
    looks.shadowMiddle = light.target.position;
  }
  return {
    grown: areGrown,
    ready,
    farther: standFarther(),
    setReach(times) {
      const farther = Math.max(1, times);
      looks.sharesNear = farther === 1;
      near = Math.max(whole, Math.min(leaves, whole * farther));
      looks.farDistance = Math.max(light, Math.min(seen, light * farther));
    },
    update() {
      const { x, y, z } = camera.position;
      aimShade(sun());
      for (let i = 0; i < stands.length; i++) stands[i].lod.update(stands[i].cells, x, z, seen, near, 1, y, 1, looks);
    },
  };
}
