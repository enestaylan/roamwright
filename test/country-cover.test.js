/** The cover of a whole country: clumps of trees, rows on worked parcels, the copies they are drawn as, their pictures, and the view they are fitted to. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { COPSE, WATER_GROVES, plantCopse, waterGroves } from '../geometry/plants/plant-clumps.js';
import { FIELD_ORCHARD, STOOK_ROWS, createFieldOrchard, createFieldStooks } from '../geometry/plants/field-rows.js';
import { copiesInCells, createCoverCopies } from '../geometry/land/cover-copies.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';
import { cardRows, createTreeCards } from '../rendering/plants/tree-cards.js';
import { addTreeForms, raisePlantCover, treeFormOf } from '../rendering/plants/plant-cover.js';
import { gatherRowBands } from '../runtime/workers/grid-rows.js';

test('a copse keeps its trees within its reach, and takes other kinds and counts', () => {
  const plants = [],
    put = (kind, x, z, size) => plants.push({ kind, out: Math.hypot(x - 100, z + 40), size });
  plantCopse(put, { x: 100, z: -40, random: mulberry32(4) });
  const trees = plants.filter(({ kind }) => kind === COPSE.tree);
  assert.ok(trees.length >= COPSE.trees[0] && trees.length <= COPSE.trees[1]);
  assert.equal(plants.length, trees.length * 2);
  assert.ok(trees.every(({ out, size }) => out <= COPSE.reach / 2 && size >= COPSE.treeSize[0]));
  plants.length = 0;
  plantCopse(put, { x: 100, z: -40, random: mulberry32(4), shape: { trees: [3, 3], tree: 'pine', shrubs: 1 } });
  assert.deepEqual(plants.map(({ kind }) => kind), ['pine', 'pine', 'pine', 'bush', 'bush', 'bush']); // prettier-ignore
});

test('groves ring a water, and stand back where a bay of it reaches out', () => {
  const water = { x: 0, z: 0, rx: 60, rz: 40 },
    alone = { clump: [{ kind: 'palm', count: [1, 0], spread: 0, size: [1, 0] }] },
    reachOf = ([, x, z]) => Math.hypot(x / 60, z / 40),
    dry = waterGroves(water, { random: mulberry32(9), shape: alone }),
    bay = waterGroves(water, { random: mulberry32(9), shape: alone, shore: (x, z) => Math.hypot(x / 60, z / 40) / 1.5 });
  assert.ok(dry.length > 10 && dry.length <= WATER_GROVES.most);
  assert.ok(dry.every(plant => reachOf(plant) >= WATER_GROVES.from - 1e-9 && reachOf(plant) <= WATER_GROVES.to + 1e-9));
  assert.ok(
    bay.every(plant => reachOf(plant) >= WATER_GROVES.from * 1.5 - 1e-9),
    'none stands in the bay',
  );
});

// straight parcels of 40 by 90 m, their plan's axes the land's own
const parcelAt = (x, z) => {
  const id = Math.floor(x / 40),
    row = Math.floor(z / 90),
    across = x - id * 40,
    down = z - row * 90;
  return {
    ...{ seed: 1, id, row, k: 1, a: x, b: z, across, width: 40, axes: [1, 0, 0, 1], use: id % 2 ? 'grove' : 'corn' },
    ...{ edge: Math.min(across, 40 - across), end: Math.min(down, 90 - down) },
  };
};

test('stooks stand in the lanes of their parcel, which is laid once, each in one square of ground', () => {
  const plant = createFieldStooks({ parcelAt, length: 90 }),
    laid = square => {
      const stooks = [],
        seen = new Set(),
        random = mulberry32(2);
      for (let twice = 0; twice < 2; twice++) plant({ x: 20, z: 45 }, square, seen, random, (...stook) => stooks.push(stook));
      return stooks;
    },
    whole = laid([0, 40, 0, 90]);
  assert.equal(whole.length, Math.floor((40 - 2 * STOOK_ROWS.side) / STOOK_ROWS.across) * Math.floor(90 / STOOK_ROWS.along));
  assert.ok(
    whole.every(([kind, x, z]) => kind === 'stook' && x > STOOK_ROWS.side && x < 40 - STOOK_ROWS.side && z > STOOK_ROWS.end && z < 86),
  );
  assert.equal(laid([0, 40, 0, 40]).length + laid([0, 40, 40, 90]).length, whole.length);
  const unworked = [];
  createFieldStooks({ parcelAt, length: 90, worked: 2 })({ x: 20, z: 45 }, [0, 40, 0, 90], new Set(), mulberry32(2), () =>
    unworked.push(1),
  );
  assert.equal(unworked.length, 0);
});

test('an orchard has a tree to each square of its rows, on the parcels planted with one', () => {
  const fields = {
      palmSquares: () => [5, 10, 0, 11], // the squares of 8 m of the parcel from 40 to 80 m
      planToLand: (a, b) => [a, b],
    },
    trees = [];
  createFieldOrchard({ fields, parcelAt, isPlanted: ({ use }) => use === 'grove', pitch: 8, kind: 'olive' })(
    [0, 80, 0, 90],
    mulberry32(5),
    (...tree) => trees.push(tree),
  );
  assert.equal(trees.length, 55);
  assert.ok(trees.every(([kind, x]) => kind === 'olive' && x > 40 + 4 - FIELD_ORCHARD.shake - 1e-9 && x < 80));
});

test('copies share cells, lean with their slope and leave out what can lie nowhere, without moving the rest', () => {
  const places = [[10, 0, 10, 1, 0, 0], [300, 0, 10, 1, 0, 0], [20, 0, 20, 2, 0, 0]]; // prettier-ignore
  assert.deepEqual([...copiesInCells(places, 100)].map(cell => cell.length), [2, 1]); // prettier-ignore
  assert.deepEqual([...copiesInCells(places)], [places]);
  const make = createCoverCopies({ hash: createHash(3) }),
    look = { tones: [0x808080, 0xffffff], tall: [0.8, 1.2] },
    stone = seat => [40, 5, 40, 1, 0, 0, seat],
    flat = { slopeX: 0, slopeZ: 0 },
    all = make(look, [stone(flat), stone(flat)], mulberry32(1)),
    second = make(look, [stone(null), stone(flat)], mulberry32(1)),
    leant = make(look, [stone({ slopeX: 1, slopeZ: 0 })], mulberry32(1));
  assert.equal(second.matrices.length, 16);
  assert.deepEqual(second.matrices, all.matrices.slice(16));
  assert.deepEqual(second.colours, all.colours.slice(3));
  assert.ok(leant.matrices[4] < -0.5, 'its top leans down the slope');
  assert.deepEqual([...leant.matrices.slice(12, 15)], [40, 5, 40]);
});

test('an atlas is baked once for the same kinds, and anew with trees of its own', async () => {
  const baked = [],
    tree = name => ({ impostor: { name } }),
    trees = { palm: [tree('p0'), tree('p1')], cedar: [tree('c0')] },
    cardsOf = createTreeCards({ bake: async models => (baked.push(models.map(({ name }) => name)), {}) }),
    kinds = ['palm', 'cedar'];
  assert.deepEqual(cardRows(trees, kinds), { palm: 0, cedar: 2 });
  assert.equal(cardsOf(trees, kinds), cardsOf(trees, kinds));
  await cardsOf(trees, kinds, [{ models: [tree('x0')] }]);
  assert.deepEqual(baked, [['p0', 'p1', 'c0'], ['p0', 'p1', 'c0', 'x0']]); // prettier-ignore
});

test('a grown form is a kind of its own, after the kind it is like', () => {
  const arrays = { position: new Float32Array(9), normal: new Float32Array(9), index: new Uint16Array([0, 1, 2]) },
    form = { kind: 'pine', crownStart: 0.3, trunkRadius: 0.4, pad: 20 },
    grown = treeFormOf(form, [{ near: arrays, far: arrays }]),
    kinds = { fir: { models: [{}, {}], impostor: 4, range: 900 } };
  assert.equal(grown.models[0].impostor.geometry, grown.models[0].near);
  addTreeForms(kinds, [grown], { like: 'fir', nearTo: () => 95 });
  assert.deepEqual([kinds.pine.impostor, kinds.pine.range, kinds.pine.nearTo, kinds.pine.sight], [6, 900, 95, [0.3, 0.4]]);
});

test('a raised cover is fitted at once, and shows what is in range', async () => {
  const camera = new PerspectiveCamera(68),
    matrices = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -20, 1]),
    stone = { near: new BoxGeometry(), far: new BoxGeometry(), mat: new MeshBasicMaterial(), nearTo: 40, range: 200 },
    group = new Group(),
    reach = () => ({ mid: 500, high: 100, density: 1, scale: 1 }),
    cover = await raisePlantCover(group, [{ kind: 'stone', tile: 0, matrices, colours: new Float32Array(3) }], {
      ...{ kinds: { stone }, atlas: null, fitted: { camera, reach } },
    });
  const [mesh] = group.children;
  camera.updateMatrixWorld();
  cover.fit();
  assert.equal(mesh.visible, true);
  camera.position.x = 2000;
  camera.updateMatrixWorld();
  cover.fit();
  assert.equal(mesh.visible, false);
  const none = await raisePlantCover(new Group(), [], {
    kinds: {},
    atlas: null,
    fitted: { camera, reach: () => assert.fail('nothing to fit') },
  });
  none.fit();
  none.flush();
});

test('bands of rows are all asked for at once, and gathered in the order of the rows', async () => {
  const asked = [],
    answers = [],
    gathered = gatherRowBands(7, 3, (from, to) => {
      asked.push([from, to]);
      return new Promise(resolve => answers.push(() => resolve([from, to])));
    });
  assert.deepEqual(asked, [[0, 3], [3, 6], [6, 7]]); // prettier-ignore
  for (const answer of answers.reverse()) answer();
  assert.deepEqual(await gathered, [0, 3, 3, 6, 6, 7]);
  await assert.rejects(gatherRowBands(3, 0, () => []), RangeError); // prettier-ignore
});
