import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { shrubGeometry } from '../geometry/plants/plant-shrub.js';
import { TRS } from '../geometry/builder/primitives.js';
import { SHRUBS } from '../geometry/plants/shrub-kinds.js';
import { createCellLod } from '../rendering/batches/cell-lod.js';
import { createSmallPlants } from '../rendering/plants/plant-material.js';
import { createPlantBeds } from '../rendering/plants/plant-beds.js';
import { PLANT_STAND, standPlants } from '../rendering/plants/plant-stand.js';

const COUNT = 60,
  models = ['sage', 'thicket'].map(kind => ({ near: shrubGeometry(SHRUBS[kind]), far: shrubGeometry(SHRUBS[kind], { far: true }) }));
function makeStand(options) {
  const copies = { matrices: new Float32Array(COUNT * 16), colours: new Float32Array(COUNT * 3).fill(1) },
    group = new THREE.Group(),
    camera = new THREE.OrthographicCamera(-1e3, 1e3, 1e3, -1e3, -1e3, 1e3);
  for (let i = 0; i < COUNT; i++)
    TRS((i % 10) * 9, i * 0.1, Math.floor(i / 10) * 11, 0.8, 1.2, 0.8, i, 0.17, -0.1).toArray(copies.matrices, i * 16);
  const batch = standPlants([{ ...copies, models }], { material: () => new THREE.MeshBasicMaterial(), group, ...options });
  camera.position.set(20, 1.7, 20);
  camera.updateMatrixWorld();
  return { copies, group, camera, batch };
}

test('planted shrubs stand where they were put, one draw for all, each near or far by its own distance', () => {
  const { copies, group, camera, batch } = makeStand();
  assert.equal(group.children.length, 1);
  batch.choose(camera);
  const seen = batch.chosen(),
    at = new THREE.Vector3(),
    placeOf = plant => batch.plantAt(plant.at).slice(0, 3);
  assert.equal(seen.length, COUNT);
  for (const plant of seen) {
    const away = at.fromArray(placeOf(plant)).sub(camera.position).multiply({ x: 1, y: 1.48, z: 1 }).length();
    assert.equal(plant.kind < models.length, away < PLANT_STAND.nearTo);
  }
  const key = place => place.map(v => v.toFixed(2)).join();
  assert.deepEqual(
    seen.map(plant => key(placeOf(plant))).sort(),
    Array.from({ length: COUNT }, (_, i) => key([...copies.matrices.slice(i * 16 + 12, i * 16 + 15)])).sort(),
  );
});

test('its textures are there for the card before any plant shows', () => {
  const { batch } = makeStand(),
    away = new THREE.PerspectiveCamera();
  away.position.set(0, 1, 1e4);
  away.lookAt(0, 1, 2e4);
  away.updateMatrixWorld();
  let uniforms = null;
  standPlants([{ matrices: new Float32Array(new THREE.Matrix4().elements), colours: new Float32Array(3), models }], {
    material: given => ((uniforms = given), new THREE.MeshBasicMaterial()),
    group: new THREE.Group(),
  }).choose(away);
  assert.ok(uniforms.uPlants.value.version && uniforms.uList.value.version);
  batch.dispose();
});

test('far off a plant takes its distant form, and a long lens keeps the far one longer', () => {
  const { copies, group } = makeStand(),
    three = models.map((pair, i) => ({ ...pair, distant: shrubGeometry(SHRUBS[['sage', 'thicket'][i]], { distant: true }) })),
    batch = standPlants([{ ...copies, models: three }], { material: () => new THREE.MeshBasicMaterial(), group }),
    kindsFrom = fov => {
      const camera = new THREE.PerspectiveCamera(fov, 1.6, 0.1, 1000);
      camera.position.set(40, 3, 180);
      camera.updateMatrixWorld();
      batch.choose(camera);
      return batch.chosen().map(({ kind }) => Math.floor(kind / models.length));
    };
  for (const [i, { far, distant }] of three.entries())
    assert.ok(distant.index.count < far.index.count / 2, `${i}: a distant shrub is under half its far form`);
  const wide = kindsFrom(68);
  assert.ok(wide.length === COUNT && wide.every(form => form === 2));
  assert.ok(kindsFrom(20).every(form => form === 1));
});

test('a plant leans as it was put', () => {
  const { copies, camera, batch } = makeStand(),
    up = new THREE.Vector3(),
    side = new THREE.Vector3(),
    matrix = new THREE.Matrix4();
  batch.choose(camera);
  for (const { at } of batch.chosen()) {
    const [x, y, z, turn, wide, tall, , , , , leanX, leanZ] = batch.plantAt(at),
      from = Array.from({ length: COUNT }, (_, i) => i).find(
        i => Math.hypot(copies.matrices[i * 16 + 12] - x, copies.matrices[i * 16 + 14] - z) < 0.1,
      );
    // as the shader builds it (PLANT_BATCH_GLSL)
    up.set(leanX, Math.sqrt(1 - leanX ** 2 - leanZ ** 2), leanZ);
    side.set(Math.cos(turn), 0, -Math.sin(turn));
    side.y = -side.dot(up) / up.y;
    side.normalize();
    matrix.makeBasis(side.clone().multiplyScalar(wide), up.clone().multiplyScalar(tall), side.clone().cross(up).multiplyScalar(wide));
    matrix.setPosition(x, y, z);
    matrix.elements.forEach((v, k) =>
      assert.ok(Math.abs(v - copies.matrices[from * 16 + k]) < 2e-3, `${k}: ${v} for ${copies.matrices[from * 16 + k]}`),
    );
  }
});

test('only near plants cast, told near from the eye and not from the light', () => {
  const { camera, batch } = makeStand({ casts: createSmallPlants().castMaterial }),
    light = new THREE.OrthographicCamera(-1e3, 1e3, 1e3, -1e3, -1e3, 1e3);
  light.position.set(500, 300, 0);
  light.updateMatrixWorld();
  batch.mesh.onBeforeShadow(null, null, camera, light);
  const cast = batch.chosen();
  batch.choose(camera);
  assert.deepEqual(
    cast.map(({ at }) => at).sort(),
    batch
      .chosen()
      .filter(({ kind }) => kind < models.length)
      .map(({ at }) => at)
      .sort(),
  );
  assert.ok(cast.length && batch.mesh.customDepthMaterial);
  assert.equal(makeStand().batch.mesh.castShadow, false);
});

test('a level of detail gives a stand its distances: near, far, thinned beyond, and none past its reach', () => {
  const { camera, batch } = makeStand(),
    lod = createCellLod(),
    cells = [{ mesh: batch.mesh, stand: batch, near: 30, nearLeast: 16, until: 60, full: true }],
    seen = (detail, density) => {
      lod.update(cells, 20, 20, 100, detail, density, 1.7, 1);
      batch.choose(camera);
      return batch.chosen().map(plant => {
        const [x, y, z] = batch.plantAt(plant.at);
        return { near: plant.kind < models.length, away: Math.hypot(x - 20, (y - 1.7) * 1.48, z - 20) };
      });
    },
    whole = seen(75, 1);
  assert.ok(whole.length && whole.every(({ near, away }) => near === away < 30 && away < 60));
  assert.ok(
    seen(-1e9, 1).every(({ near, away }) => near === away < 16),
    'the least detail keeps what is close',
  );
  const inside = list => list.filter(({ away }) => away < 45).length;
  assert.equal(
    inside(whole),
    inside(
      Array.from({ length: COUNT }, (_, i) => ({
        away: Math.hypot((i % 10) * 9 - 20, (i * 0.1 - 1.7) * 1.48, Math.floor(i / 10) * 11 - 20),
      })),
    ),
  );
  assert.ok(inside(seen(75, 0.5)) < inside(whole) * 0.75, 'thinned by the density');
});

test("a camera's line of sight is told every plant once, by the model it is drawn as", () => {
  const told = [];
  makeStand({ sight: mesh => told.push(mesh) });
  assert.equal(
    told.reduce((sum, mesh) => sum + mesh.count, 0),
    COUNT,
  );
  assert.ok(told.every(mesh => models.some(({ near }) => near === mesh.geometry)));
});

test('its list is made and sent before the picture is begun, and not again in it', () => {
  const { group, camera, batch } = makeStand(),
    scene = new THREE.Scene().add(group),
    sent = [],
    renderer = { initTexture: texture => sent.push(texture) },
    draw = () => {
      scene.onBeforeRender(renderer, scene, camera, null);
      const [, list] = sent.splice(0),
        { version } = list ?? {};
      batch.mesh.onBeforeRender(renderer, scene, camera);
      assert.equal(list?.version, version, 'nothing is changed once the picture is begun');
      return Boolean(list);
    };
  assert.equal(draw(), false, 'the first picture tells it which scene it stands in');
  camera.position.x += 5;
  camera.updateMatrixWorld();
  assert.equal(draw(), true);
  group.visible = false;
  assert.equal(draw(), false, 'nothing is sent for a stand that is hidden');
  batch.dispose();
  group.visible = true;
  scene.onBeforeRender(renderer, scene, camera, null);
  assert.equal(sent.length, 0);
});

test('a few squares that changed are sent each for itself, thousands as one', () => {
  const { group, camera, batch } = makeStand(),
    scene = new THREE.Scene().add(group),
    left = [], // the ranges each picture sends the plants in
    renderer = { initTexture: ({ updateRanges }) => left.push(updateRanges.length) };
  batch.mesh.onBeforeRender(renderer, scene, camera);
  const sentWith = many => {
    let texture = null;
    scene.onBeforeRender({ initTexture: one => (texture ??= one) }, scene, camera, null);
    texture.clearUpdateRanges();
    for (let i = 0; i < many; i++) texture.addUpdateRange(i * 8, 8);
    left.length = 0;
    scene.onBeforeRender(renderer, scene, camera, null);
    return left[0];
  };
  assert.equal(sentWith(3), 3);
  assert.equal(sentWith(4000), 0, 'no range: the whole of it');
  batch.dispose();
});

test('a bed told in one array, as a worker sends it, is the same as in rows', () => {
  const beds = createPlantBeds({ material: () => new THREE.MeshBasicMaterial() }),
    rows = [[1, 0.5, 2, 1.1, 0.4, [0.1, 0.2, 0.05]], [9, 0.7, 3, 0.9, 2, [0.2, 0.1, 0.1]]], // prettier-ignore
    flat = Float32Array.from(rows.flat(2)),
    [told, sent] = [rows, flat].map(given => beds.standRows(new THREE.Group(), [{ names: ['bush'], rows: given }]));
  for (const plant of [0, 1]) sent.plantAt(plant).forEach((value, i) => assert.ok(Math.abs(value - told.plantAt(plant)[i]) < 1e-6));
});

test('beds that come while somebody looks about are the same as those stood at once, and are there only when they are whole', async () => {
  const beds = [{ names: ['bush', 'bush'], rows: Array.from({ length: 90 }, (_, i) => [i * 3, 0, i % 7, 1, i]) }, { names: ['reed'], rows: [[4, 0, 9, 1, 0]] }], // prettier-ignore
    [now, soon] = [0, 1].map(() => createPlantBeds({ material: () => new THREE.MeshBasicMaterial() })),
    [there, coming] = [new THREE.Group(), new THREE.Group()],
    told = now.standRows(there, beds),
    waited = soon.standSoon(coming, beds);
  assert.equal(coming.children.length, 0);
  const batch = await waited;
  assert.equal(coming.children.length, 1);
  assert.deepEqual(batch.mesh.geometry.getAttribute('position').array, told.mesh.geometry.getAttribute('position').array);
  for (const plant of [0, 45, 90]) assert.deepEqual([...batch.plantAt(plant)], [...told.plantAt(plant)]);
});
