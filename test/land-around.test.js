import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createGroundAlbedo } from '../geometry/land/ground-albedo.js';
import { createLandPastEdge } from '../geometry/land/land-past-edge.js';
import { levelGround } from '../geometry/land/level-ground.js';
import { createShoreSediment } from '../geometry/land/shore-sediment.js';
import { SRGB2LIN } from '../math/numbers/color.js';
import { createNoise } from '../math/numbers/noise.js';
import { groundBatches } from '../rendering/batches/ground-batch.js';
import { raiseNearAndFar } from '../rendering/batches/near-and-far.js';
import { riverRibbon } from '../rendering/water/still-water.js';
import { bakeLandInOrder } from '../runtime/workers/land-shaping.js';

test('the country past a land meets its finished sheet, and lies under the further sheet drawn over it', () => {
  let laid = 0;
  const groundAt = (x, z) => 20 + 6 * Math.sin(x / 500) * Math.cos(z / 700),
    sheet = { id: 'home', x0: 0, z0: 0, size: 1024, spacing: 16, beyond: { x0: -512, z0: 256, size: 512 } },
    make = () =>
      createLandPastEdge({
        sheet,
        sea: () => 0,
        groundAt,
        shoreAt: () => 900,
        sheetHeightAt: (x, z) => groundAt(x, z) + 3, // the finished sheet stands higher than the land's function says
        toneAt: here => Object.assign(here, { colors: [1, 2, 3], cover: [4, 5, 6] }),
        beyondFloor: () => 5,
        ready: () => laid++,
        shape: { rim: 60 },
      }),
    past = make();
  assert.ok(Number.isNaN(past.heightAt(500, 500)));
  assert.ok(Math.abs(past.heightAt(500, -1) - (groundAt(500, -1) + 3)) < 0.5, 'joined at the edge');
  assert.ok(Math.abs(past.heightAt(500, -900) - groundAt(500, -900)) < 0.5, 'and its own ground further out');
  assert.ok(past.heightAt(-256, 512) < 5);
  past.heightAt(500, -900);
  assert.equal(laid, 1, 'laid out once');
  const page = make();
  page.take('home', structuredClone(make().layOut()));
  assert.equal(page.heightAt(500, -40), past.heightAt(500, -40), "a worker's grid does as well");
});

test('level ground is told from a ravine cut through it', () => {
  const stride = 41,
    heights = Float32Array.from({ length: stride * stride }, (_, k) => (Math.abs((k % stride) - 20) < 3 ? -12 : 0)),
    level = levelGround({ heights, stride, spacing: 6 }, { left: 10, top: 10, width: 21, height: 21 });
  assert.equal(level[10], 0);
  assert.equal(level[0], 1);
});

test('a shore is shingle, mud or bank by its reach and its slope', () => {
  const sedimentAt = createShoreSediment({ noise: createNoise(7) }),
    all = Array.from({ length: 200 }, (_, k) => sedimentAt(k * 13, k * 7, 0.05, []));
  assert.ok(all.some(([shingle]) => shingle > 0.8) && all.some(([, mud]) => mud > 0.4));
  assert.ok(
    all.every(([shingle, mud]) => Math.min(shingle, mud) < 0.4),
    'waves leave no mud',
  );
  assert.ok(sedimentAt(40, 40, 0.9, [])[2] > 0.9);
});

test('dust takes the colour of the land the visitor stands on, else a loose tone', () => {
  let here = 'a';
  const land = (id, tone) => ({ here: () => here === id, colourAt: (x, z, out) => out.splice(0, 3, ...tone) }),
    albedo = createGroundAlbedo({ lands: [land('a', [10, 20, 30]), land('b', [40, 50, 60])], loose: () => [255, 0, 0] });
  assert.deepEqual(albedo(0, 0, []), [SRGB2LIN[10], SRGB2LIN[20], SRGB2LIN[30]]);
  here = 'b';
  assert.equal(albedo(0, 0, [])[0], SRGB2LIN[40]);
  here = 'indoors';
  assert.deepEqual(albedo(0, 0, []), [1, 0, 0]);
});

test("a ground's batch has its place in the frame and casts and takes shadows", () => {
  class Batch {
    constructor(material) {
      this.material = material;
    }
  }
  const batch = groundBatches(Batch, { renderOrder: 4, pointShadow: false })('earth');
  assert.deepEqual(
    { ...batch },
    { material: 'earth', name: 'ground', renderOrder: 4, castShadow: true, receiveShadow: true, pointShadow: false },
  );
  assert.ok(!('pointShadow' in groundBatches(Batch)('earth')));
});

test('a piece is drawn fine near the eye, coarse beyond, and both across the band', () => {
  const camera = new THREE.PerspectiveCamera(),
    parent = new THREE.Group(),
    box = () => new THREE.BoxGeometry(2, 2, 2),
    show = raiseNearAndFar({
      ...{ parent, camera, pieces: [{ near: box(), far: box() }], material: new THREE.MeshBasicMaterial() },
      ...{ mesh: (geometry, material) => new THREE.Mesh(geometry, material), reach: 50, band: 10 },
    }),
    seenFrom = x => {
      camera.position.set(x, 0, 0);
      show();
      return parent.children.map(({ visible }) => visible);
    };
  assert.deepEqual(seenFrom(10), [true, false]);
  assert.deepEqual(seenFrom(50), [true, true]);
  assert.deepEqual(seenFrom(90), [false, true]);
});

test("a river's ribbon ends in its lake, at the sea or on dry land", () => {
  const fine = Array.from({ length: 101 }, (_, k) => [k * 10, 0]),
    level = t => 10 - 8 * t,
    options = {
      lakes: [{ id: 'mere', level: 1, x: 1200, z: 0, rx: 150, rz: 150 }],
      shoreOf: lake => (x, z) => Math.hypot(x - lake.x, z - lake.z) / lake.rx,
      ground: x => (x > 900 ? -1 : 12),
      sea: 0,
    },
    channel = { fine, level, width: 8 },
    lake = riverRibbon({ ...channel, into: 'mere' }, options),
    sea = riverRibbon(channel, options),
    dying = riverRibbon({ ...channel, dies: true }, { ...options, dyingFade: 200 });
  assert.ok(lake.points.length > fine.length && lake.fadeAt(1200, 0) === 0);
  assert.equal(sea.fadeAt(100, 0), 1);
  assert.ok(sea.fadeAt(...sea.points.at(-1)) === 0);
  assert.equal(dying.fadeAt(1000, 0), 0);
  assert.equal(dying.fadeAt(500, 0), 1);
});

// A bake whose stages note when they are begun, over grids that say what was put into them.
async function order(pooled) {
  const said = [],
    grids = { wear: new Uint8Array(1), horizon: new Uint8Array(1), woods: new Uint8Array(1) },
    stage = (name, into = grids[name]) => ({
      ...{ job: name, input: {}, into },
      here() {
        said.push(`${name} here`);
        grids[name][0] = 1;
        return into;
      },
    }),
    runner = {
      rowsOnPool: async job => (said.push(`${job} asked`), pooled),
      rowsOnPage: async (rows, bake) => bake(0, rows),
      stage: async (job, input, here) => (said.push(`${job} begun`), pooled ? (job === 'woods' ? { trees: [2] } : [2]) : here()),
    };
  await bakeLandInOrder(runner, {
    rows: ['near', 'far'].map(job => ({ job, input: {}, rows: 2, grids: [], bake: () => said.push(`${job} here`) })),
    afterRows: () => said.push('after rows'),
    wear: stage('wear'),
    afterWear: () => said.push(`worn ${grids.wear[0]}`),
    release: () => (said.push('let go'), Promise.resolve()),
    stages: [stage('horizon'), stage('woods', { trees: grids.woods })],
    normals: () => said.push(`normals over woods ${grids.woods[0]}`),
    finish: () => said.push(`finish with horizon ${grids.horizon[0]}`),
  });
  return said;
}

test('a land is baked in one order, on workers or here', async () => {
  assert.deepEqual(await order(true), [
    ...['near asked', 'far asked', 'after rows', 'wear begun', 'let go', 'worn 2', 'horizon begun', 'woods begun'],
    ...['normals over woods 2', 'finish with horizon 2'],
  ]);
  const here = await order(false);
  assert.deepEqual(here.slice(0, 5), ['near asked', 'far asked', 'near here', 'far here', 'after rows']);
  assert.ok(here.includes('normals over woods 1'));
});
