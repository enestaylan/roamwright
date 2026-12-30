import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createOldHouses } from '../geometry/maps/map-old-houses.js';
import { openMapPlace } from '../geometry/maps/map-place.js';
import { riverSurface } from '../geometry/maps/map-works.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { drawPlaceGround } from '../rendering/land/place-ground.js';
import { standPlaceTown } from '../rendering/towns/place-town.js';
import { standPlaceTrees } from '../rendering/plants/place-trees.js';
import { createSimpleWater } from '../rendering/water/water-simple.js';
import { createFrameBudget } from '../runtime/frames/frame-budget.js';

// A batch that keeps what it is handed and sends it at once.
class Batch extends THREE.Object3D {
  constructor(material) {
    super();
    this.material = material;
    this.pieces = new Map();
    this.next = 0;
  }
  add(geometry, start, count) {
    this.pieces.set(this.next, { geometry, start, count });
    return this.next++;
  }
  remove(id) {
    this.pieces.delete(id);
  }
  upload(geometry) {
    return { id: -1, geometry };
  }
  stepUpload(ticket) {
    ticket.id = this.add(ticket.geometry);
    return 1;
  }
  materialView(material) {
    return new THREE.Mesh(undefined, material);
  }
  needsPack() {
    return false;
  }
  tend() {}
  show() {}
  setView() {}
  pack() {}
  empty() {}
}

// A plain by the sea, 1.6 km a side, with a hamlet at its west end and another at its east end.
const lane = x => ({
    line: [
      [x, -120],
      [x + 10, 120],
    ],
    kind: 'lane',
  }),
  place = await openMapPlace({
    seed: 2,
    spacing: 20,
    quarters: [-600, 600].map(x => ({ x, z: 0, r: 130, houses: 12 })),
    data: {
      heights: { values: Array.from({ length: 1681 }, () => 12), columns: 41, rows: 41, x0: -800, z0: -800, spacing: 40 },
      streets: [lane(-600), lane(600)],
      shores: [
        [
          [-800, 760],
          [0, 750],
          [800, 760],
        ],
      ],
    },
  }),
  camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 8000),
  look = (x, y, z, towardsX) => {
    camera.position.set(x, y, z);
    camera.lookAt(towardsX, 10, 0);
    camera.updateMatrixWorld();
  };

test('houses stand tile by tile, the hamlet far off as one mesh, and near ones are built a block at a time', async () => {
  look(-600, 16, 60, -600);
  const parent = new THREE.Group(),
    shapes = createUnitShapes(),
    houseKit = createHouseKit({ shapes, styles: { house: { material: 'wall', storey: 2.9 }, hall: { material: 'stone', storey: 4 } } }),
    material = new THREE.MeshBasicMaterial();
  let clock = 0;
  const town = standPlaceTown(place, {
    parent,
    camera,
    shapes,
    houseKit,
    materials: Object.fromEntries(houseKit.HOUSE_KEYS.map(kind => [kind, material])),
    makers: { old: createOldHouses() },
    makerOf: () => 'old',
    reach: { plain: 300 },
    stream: {
      arriving: { value: 1 },
      PieceBatch: Batch,
      handOver: { anyFrameDrawn: () => true, countHanded: () => {}, frameFull: () => false, shareLeft: () => 1e9 },
      budget: createFrameBudget({ now: () => (clock += 1) }), // every look at the clock costs a millisecond
      now: () => clock,
    },
  });
  assert.equal(await town.ready, place.counts.madeUp);
  assert.ok(place.counts.madeUp > 12);
  const near = () => parent.children.filter(child => child.isGroup && child.visible).length,
    afar = () => parent.children.filter(child => child.isMesh && !child.isInstancedMesh && child.visible).length,
    withHouses = place.tiles.filter(tile => tile.houses).length,
    built = () => {
      let pieces = 0;
      parent.traverse(o => (pieces += o.pieces?.size ?? 0));
      return pieces;
    };
  town.update();
  const first = built();
  assert.equal(near() + afar(), withHouses);
  assert.ok(near() > 0 && afar() > 0, 'the far hamlet is one mesh, the near one its houses');
  for (let i = 0; i < 400; i++) town.update();
  assert.ok(built() > first, 'detail comes over the frames, not in one');
});

test('a river keeps the ground under it fine from far off, or its bed would be stepped over', () => {
  const river = { width: 14, line: Array.from({ length: 41 }, (_, i) => [0, i * 20 - 400]), n: 41, mouthT: 1, dies: true, level: () => 9 },
    strip = riverSurface(river, () => Infinity, { x0: -800, z0: -800, wide: 1600, high: 1600 }),
    chunksOf = rivers => {
      const parent = new THREE.Group();
      look(-780, 1500, 780, 0);
      drawPlaceGround(
        { ...place, rivers, streets: [] },
        { parent, camera, PieceBatch: Batch, ground: new THREE.MeshBasicMaterial(), distances: [1, 2, 3] },
      );
      return [...parent.children.find(child => child instanceof Batch).pieces.values()].map(({ geometry }) => geometry.index.count);
    },
    bare = chunksOf([]),
    wet = chunksOf([strip]);
  assert.equal(wet.length, bare.length);
  assert.ok(
    wet.some((count, i) => count > 3 * bare[i]),
    'finer under the river',
  );
  assert.ok(wet.filter((count, i) => count === bare[i]).length > wet.length / 3, 'and nowhere else');
});

test('a tree is whole near by, light farther out and a picture beyond, and is drawn once', async () => {
  const parent = new THREE.Group(),
    cone = segments => new THREE.ConeGeometry(2, 8, segments).toNonIndexed().translate(0, 4, 0),
    kinds = [
      { near: cone(12), far: cone(5) },
      () => ({ near: cone(14), far: cone(6) }), // grown when it is wanted
    ];
  for (const kind of kinds)
    for (const geometry of Object.values(kind))
      geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(0.4), 3));
  const trees = standPlaceTrees(place, { parent, camera, kinds, material: new THREE.MeshBasicMaterial() }),
    count = await trees.ready;
  let asked = 0;
  for (const { index } of place.tiles) asked += (await place.treesOf(index)).length / 5;
  assert.ok(count > 200 && count <= asked, `${count} of ${asked} trees stand`);
  look(0, 700, 0, 10);
  trees.update();
  const drawn = parent.children.filter(child => child.isInstancedMesh && child.visible && !child.castShadow && child.count).length;
  assert.ok(drawn >= 1);
  // from so high over them that on the usual levels each is a picture; what holds nothing back draws them in their light form
  const corners = () => {
    trees.update();
    return parent.children
      .filter(child => child.isInstancedMesh && child.visible && !child.castShadow)
      .reduce((sum, { geometry, count: many }) => sum + many * geometry.attributes.position.count, 0);
  };
  const usual = corners();
  trees.setReach(0.45);
  assert.equal(corners(), usual, 'a lower level brought them nearer');
  trees.setReach(Infinity);
  assert.ok(corners() > usual, `${corners()} corners, ${usual} as usual`);
});

test('trees for which nobody waits are asked for when the others stand, and drawn with them', async () => {
  const parent = new THREE.Group(),
    cone = new THREE.ConeGeometry(2, 8, 5).toNonIndexed();
  cone.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cone.attributes.position.count * 3).fill(0.4), 3));
  let stood = 0;
  const later = async () => (assert.equal(stood, 1, 'asked too early'), [Float32Array.of(30, 0, 40, 1, 0, 60, 0, 40, 1, 0)]),
    here = { heightAt: () => 0, trees: [{ x: 5, z: 5 }], tiles: [], later },
    trees = standPlaceTrees(here, { parent, camera, kinds: [{ near: cone, far: cone }], material: new THREE.MeshBasicMaterial() });
  stood = await trees.ready;
  const before = parent.children.length;
  assert.equal(await trees.farther, 2);
  assert.ok(parent.children.length > before);
  trees.update();
});

test('in a thick wood a tree is whole less far off, one that stands alone as far as ever, and on Ultra all of them', async () => {
  const kind = { near: new THREE.ConeGeometry(2, 8, 40, 12), far: new THREE.ConeGeometry(2, 8, 5) };
  for (const geometry of Object.values(kind))
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(0.4), 3));
  // a wood about the middle, a tree every four metres, and one tree alone far from it
  const wood = Array.from({ length: 1600 }, (_, i) => [(i % 40) * 4 - 80, 0, Math.floor(i / 40) * 4 - 80, 1, 0]),
    parent = new THREE.Group(),
    sun = Object.assign(new THREE.DirectionalLight(), { castShadow: true });
  let shines = null;
  const trees = standPlaceTrees(
    { heightAt: () => 0, trees: [], tiles: [{ index: 0 }], treesOf: async () => Float32Array.from([...wood, [600, 0, 0, 1, 0]].flat()) },
    {
      parent,
      camera,
      kinds: [kind],
      material: new THREE.MeshBasicMaterial(),
      reach: { whole: 60, light: 150, most: 1.5e5 },
      sun: () => shines,
    },
  );
  await trees.ready;
  const wholeFrom = x => {
    look(x, 2, 0, x - 30);
    trees.update();
    return parent.children
      .filter(
        ({ isInstancedMesh, visible, castShadow, geometry }) =>
          isInstancedMesh && visible && !castShadow && geometry.attributes.position.count === kind.near.attributes.position.count,
      )
      .reduce((sum, { count }) => sum + count, 0);
  };
  const usual = wholeFrom(60);
  assert.equal(wholeFrom(630), 1, 'the lone tree thirty metres off is whole');
  // a sun whose shadows reach forty metres: only the trees that stand in its map are drawn into it
  const cast = () => parent.children.filter(({ castShadow }) => castShadow).reduce((sum, { count }) => sum + count, 0),
    whileUnlit = (wholeFrom(60), cast());
  sun.position.set(30, 100, 0);
  Object.assign(sun.shadow.camera, { right: 40 });
  shines = sun;
  wholeFrom(60);
  assert.ok(cast() > 0 && cast() < whileUnlit * 0.6, `${cast()} cast under the sun, ${whileUnlit} with none told`);
  sun.castShadow = false;
  wholeFrom(60);
  assert.equal(cast(), 0);
  trees.setReach(Infinity);
  assert.ok(usual > 0 && wholeFrom(60) > usual * 2, `${usual} whole in the wood as usual, ${wholeFrom(60)} on Ultra`);
});

test('the ground, the country, the sea and the streets are drawn, the streets over the frames', async () => {
  look(-600, 40, 200, -600);
  const parent = new THREE.Group(),
    ground = drawPlaceGround(place, { parent, camera, PieceBatch: Batch, ground: new THREE.MeshBasicMaterial() }),
    before = parent.children.length;
  await ground.ready;
  assert.equal(parent.children.length - before, 2, 'a strip to each street, none of them in the first frame');
  ground.update(3);
  const chunks = parent.children.find(child => child instanceof Batch);
  assert.equal(chunks.pieces.size, ((place.sheet.stride - 1) / place.sheet.cells) ** 2);
});

test('a wide water draws its grid together where its shores are, and still reaches its edges', () => {
  const xs = options => {
      const { array } = createSimpleWater({ width: 1000, depth: 1000, segs: 20, ...options }).mesh.geometry.attributes.position;
      return [...new Set(Array.from(array).filter((_, i) => i % 3 === 0))].sort((a, b) => a - b);
    },
    even = xs({}),
    packed = xs({ middle: 200 });
  assert.equal(even[1] - even[0], 50);
  assert.deepEqual([packed[0], packed.at(-1), packed.length], [-500, 500, 21]);
  assert.equal(packed.filter(x => Math.abs(x) <= 100.001).length, 17);
  assert.ok(packed.every((x, i) => i === 0 || x > packed[i - 1]));
});
