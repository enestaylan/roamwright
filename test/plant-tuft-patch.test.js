import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash } from '../math/numbers/random.js';
import { SWARD_RINGS } from '../geometry/plants/sward.js';
import { createSmallPlants } from '../rendering/plants/plant-material.js';
import { PLANT_FADE } from '../rendering/plants/plant-batch.js';
import { createTuftPatch } from '../rendering/plants/plant-tuft-patch.js';

const PLANTS = ['grass', 'poppy', 'daisy'],
  triangle = () => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 1, 1, 0], 3));

// A patch over flat ground, with what stands in it read back from what its one mesh draws for a camera that sees everything.
function makePatch({ rings, place, clearAt, density = () => 42, plantGeometry = triangle, hash = createHash(7), here = 'land' } = {}) {
  const camera = new THREE.PerspectiveCamera(),
    scene = new THREE.Scene(),
    all = new THREE.OrthographicCamera(-1e3, 1e3, 1e3, -1e3, -1e3, 1e3);
  camera.position.set(0, 1.7, 0);
  let asked = 0;
  const { tuftPatch } = createTuftPatch({
      camera,
      scene,
      currentSpace: () => here,
      density,
      plants: PLANTS,
      plantGeometry,
      batchMaterial: () => new THREE.MeshBasicMaterial(),
      hash,
      clearAt,
    }),
    patch = tuftPatch(
      () => 'land',
      () => 0,
      (...args) => {
        asked++;
        return place ? place(...args) : true;
      },
      rings,
    ),
    { batch } = patch,
    mesh = patch.meshes[0],
    drawn = (viewer = all) => {
      all.position.copy(camera.position);
      all.updateMatrixWorld();
      batch.choose(viewer);
      return batch.chosen();
    },
    standing = () =>
      drawn()
        .map(({ kind, at }) => [PLANTS[kind % 3], ...batch.plantAt(at)].join())
        .sort(),
    settle = () => {
      for (let i = 0; i < 400; i++) patch.update();
    };
  return { camera, scene, mesh, patch, drawn, standing, settle, asked: () => asked };
}
const ONE = [{ cell: 1, side: 4, reach: 9 }];

test('a patch shows in its own space only, and a released one leaves the scene and what other patches draw', () => {
  const here = makePatch(),
    away = makePatch({ here: 'market' });
  here.patch.update();
  away.patch.update();
  assert.equal(here.mesh.visible, true);
  assert.equal(away.mesh.visible, false);
  assert.ok(here.drawn().length > 10);
  const gone = [];
  here.mesh.material.addEventListener('dispose', () => gone.push('material'));
  here.mesh.geometry.addEventListener('dispose', () => gone.push('geometry'));
  here.patch.release();
  assert.equal(here.scene.children.length, 0);
  assert.deepEqual(gone, ['material']);
});

test('what stands about the walker is the same however he came there', () => {
  const place = (x, z, h1, h2, ix, iz, tuft) => {
      if ((ix + iz) % 3 === 0) return false;
      tuft.tall = 0.5 + h1;
      tuft.dry = h2;
      if (h1 > 0.7) tuft.plant = 'poppy';
      else if (h1 < 0.2) tuft.among = 'daisy';
      return true;
    },
    straight = makePatch({ rings: ONE, place }),
    wandering = makePatch({ rings: ONE, place });
  straight.camera.position.set(30, 1.7, 12);
  straight.settle();
  for (const [x, z] of [
    [0, 0],
    [14, -9],
    [40, 30],
    [30, 12],
  ]) {
    wandering.camera.position.set(x, 1.7, z);
    wandering.settle();
  }
  const near = list => list.filter(entry => Math.hypot(+entry.split(',')[1] - 30, +entry.split(',')[3] - 12) < 9);
  assert.ok(near(straight.standing()).length > 100);
  assert.deepEqual(near(wandering.standing()), near(straight.standing()));
});

test('a flower stands among the grass of its cell, and a kind not seen so far off is left out', () => {
  const asked = [],
    plants = makePatch({
      rings: [
        { cell: 1, side: 4, reach: 9 },
        { cell: 2, side: 4, reach: 30 },
      ],
      place: (x, z, h1, h2, ix, iz, tuft) => {
        tuft.among = 'daisy';
        return true;
      },
      plantGeometry: (name, detail) => {
        asked.push(`${name}:${detail}`);
        return name === 'daisy' && detail ? null : triangle();
      },
    });
  plants.settle();
  assert.deepEqual(asked.sort(), ['daisy:0', 'daisy:1', 'grass:0', 'grass:1', 'poppy:0', 'poppy:1'], 'each is grown once');
  const names = plants.drawn().map(({ kind, level }) => `${PLANTS[kind % 3]}:${level}`);
  assert.ok(names.includes('daisy:0') && names.includes('grass:0') && names.includes('grass:1') && !names.includes('daisy:1'));
});

test('a camera is given the plants it sees and no others, nearest first', () => {
  const plants = makePatch({ rings: SWARD_RINGS }),
    { camera } = plants;
  plants.settle();
  camera.lookAt(20, 1, 0);
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    ),
    placeOf = ({ at }) => new THREE.Vector3(...plants.patch.batch.plantAt(at)),
    ahead = plants.drawn(camera),
    seen = new Set(ahead.map(({ at }) => at)),
    everyone = plants.drawn(),
    about = new THREE.Sphere(new THREE.Vector3(), 3.8); // all that the widest of these reaches from its foot
  assert.ok(everyone.length > 2500 && seen.size < everyone.length / 2, 'what is behind the eye is left out');
  for (const plant of everyone) {
    about.center.copy(placeOf(plant));
    if (view.containsPoint(about.center)) assert.ok(seen.has(plant.at));
    if (!view.intersectsSphere(about)) assert.ok(!seen.has(plant.at));
  }
  // and none that its ring draws at no size
  for (const plant of everyone) {
    const away = placeOf(plant).sub(camera.position).multiply({ x: 1, y: PLANT_FADE.lift, z: 1 }).length(),
      { level } = plant;
    assert.ok(away < SWARD_RINGS[level].reach && (!level || away >= SWARD_RINGS[level - 1].reach * PLANT_FADE.from));
  }
  const far = ahead.map(plant => placeOf(plant).x);
  assert.ok(far[0] < 6 && far.at(-1) > 30);
});

test('all the runs go to the card in one draw, and one by one where it knows no multi-draw', () => {
  const plants = makePatch(),
    asked = [],
    info = { render: { calls: 0, triangles: 0 } },
    renderer = multi => ({
      info,
      getContext: () => ({ TRIANGLES: 4, UNSIGNED_SHORT: 5123, drawElementsInstanced: (...args) => asked.push(args) }),
      extensions: {
        has: () => multi,
        get: () => ({ multiDrawElementsInstancedWEBGL: (...args) => asked.push(args) }),
      },
      properties: { get: () => ({ currentProgram: { getUniforms: () => ({ setValue() {} }) } }) },
    }),
    { mesh } = plants;
  plants.settle();
  const { length: count } = plants.standing(),
    runs = new Set(plants.drawn().map(({ kind }) => kind)).size;
  mesh.onAfterRender(renderer(true), null, null, null, mesh.material);
  assert.equal(asked.length, 1);
  assert.deepEqual([info.render.calls, info.render.triangles], [1, count]);
  mesh.onAfterRender(renderer(false), null, null, null, mesh.material);
  assert.equal(asked.length, 1 + runs);
  mesh.onAfterRender(renderer(true), null, null, null, new THREE.MeshBasicMaterial());
  assert.equal(asked.length, 1 + runs, 'a material that does not read the runs draws nothing');
});

test('a tuft as broad as its cell is drawn in beside a road, and one well away from it is not', () => {
  const clearAt = x => x < 20 || x > 26, // a road six metres wide
    place = x => clearAt(x),
    settled = options => {
      const plants = makePatch({ rings: SWARD_RINGS, place, ...options }),
        { batch } = plants.patch;
      plants.settle();
      // A root drawn back from the road may cross a ring's cutoff. Count every root in the same tiles,
      // and check the ordinary view against the new positions before comparing the two plantings.
      const visible = new Set(plants.drawn().map(({ at }) => at));
      SWARD_RINGS.forEach((_, level) => batch.span(level, 0, Infinity, false));
      const roots = new Map();
      for (const { at, level } of plants.drawn()) {
        const [x, y, z] = batch.plantAt(at),
          distance = Math.hypot(x, (y - plants.camera.position.y) * PLANT_FADE.lift, z),
          near = level ? SWARD_RINGS[level - 1].reach * PLANT_FADE.from : 0;
        assert.equal(visible.delete(at), distance >= near && distance < SWARD_RINGS[level].reach);
        roots.set(at, { x, level });
      }
      assert.equal(visible.size, 0);
      return roots;
    },
    before = settled(),
    after = settled({ clearAt }),
    [free, drawn] = [before, after].map(roots => [...roots.values()]),
    // how many stand nearer than so many metres to the road
    by = (list, off, ring = null) =>
      list.filter(({ x, level }) => (ring ?? level) === level && Math.min(Math.abs(x - 20), Math.abs(x - 26)) < off).length;
  assert.deepEqual(new Set(after.keys()), new Set(before.keys()), 'none is left out');
  assert.ok(
    drawn.every(({ x }) => clearAt(x)),
    'none is pushed onto it',
  );
  assert.ok(by(free, 0.3) > 40);
  assert.equal(by(drawn, 0.3), 0, 'none has its feet at the very edge, from where its leaves would hang over');
  assert.ok(by(free, 0.6, 2) > 40);
  assert.equal(by(drawn, 0.6, 2), 0, 'and the broad ones of the far ring keep off as far as they are wide');
  const away = list =>
    list
      .map(({ x }) => x)
      .filter(x => x < 12)
      .sort((a, b) => a - b);
  assert.deepEqual(away(drawn), away(free));
});

test('ground asked about again when a clearing comes and goes, and not where it is not named', () => {
  let cleared = false;
  const plants = makePatch({ rings: ONE, place: (x, z) => !(cleared && x >= 0 && z >= 0 && x < 4 && z < 4) });
  plants.settle();
  const before = plants.standing(),
    asked = plants.asked();
  cleared = true;
  plants.patch.refresh(50, 50, 60, 60);
  plants.settle();
  assert.equal(plants.asked(), asked);
  plants.patch.refresh(0, 0, 3.9, 3.9);
  plants.settle();
  assert.equal(plants.standing().length, before.length - 16);
  cleared = false;
  plants.patch.refresh(0, 0, 3.9, 3.9);
  plants.settle();
  assert.deepEqual(plants.standing(), before);
});

test('quality draws the rings in, and at none nothing is shown', () => {
  let density = 42;
  const plants = makePatch({ density: () => density });
  plants.settle();
  const full = plants.standing().length;
  density = 21;
  plants.settle();
  assert.ok(plants.standing().length < full * 0.5);
  density = 0;
  plants.patch.update();
  assert.equal(plants.mesh.visible, false);
  density = 42;
  plants.camera.position.y = 80;
  plants.patch.update();
  assert.equal(plants.mesh.visible, false, 'nor from high in the air');
});

test("a bush's shadow is bowed by the wind that bows its leaves", () => {
  const wind = { uTime: { value: 3 }, uWind: { value: new THREE.Vector3(0.4, 0.2, 1) }, uWindAxis: { value: new THREE.Vector2(0, 1) } },
    { castMaterial, shrubBatchMaterial } = createSmallPlants(wind),
    batch = { uPlants: { value: 1 } },
    compile = (made, vertexShader, fragmentShader) => {
      const shader = { uniforms: {}, vertexShader, fragmentShader };
      made.onBeforeCompile(shader);
      return shader;
    },
    shadow = compile(castMaterial(batch), '#include <common>\nvoid main() {\n#include <begin_vertex>\n}', ''),
    leaves = compile(shrubBatchMaterial(batch), '#include <common>\n#include <color_vertex>\n#include <begin_vertex>', ''),
    bow = shader => shader.vertexShader.match(/float yields[\s\S]*?windSway\([^\n]*/)[0];
  assert.equal(bow(shadow), bow(leaves), 'in the same words');
  for (const name of Object.keys(wind)) assert.equal(shadow.uniforms[name], leaves.uniforms[name], `${name} is the same clock and wind`);
  assert.equal(shadow.uniforms.uPlants, batch.uPlants);
});

test('all small plants are drawn by one program, whose sway is what it is asked to be', () => {
  const { material, batchMaterial, shrubBatchMaterial } = createSmallPlants(),
    compile = made => {
      const shader = {
        uniforms: {},
        vertexShader:
          '#include <common>\nvoid main() {\n#include <beginnormal_vertex>\n#include <color_vertex>\n#include <begin_vertex>\n}',
        fragmentShader:
          '#include <common>\nvoid main() {\n#include <map_fragment>\n#include <normal_fragment_begin>\n#include <opaque_fragment>\n}',
      };
      made.onBeforeCompile(shader);
      return shader;
    },
    still = createSmallPlants({ shader: { wave: 0 } }).material;
  assert.equal(material.customProgramCacheKey(), createSmallPlants().material.customProgramCacheKey());
  assert.notEqual(material.customProgramCacheKey(), still.customProgramCacheKey());
  const { vertexShader, uniforms } = compile(material);
  assert.ok(vertexShader.includes('attribute vec4 aPlant') && vertexShader.includes('windSway('));
  assert.ok('uPressedCount' in uniforms, 'what a scene presses bends them');
  assert.notEqual(vertexShader, compile(still).vertexShader);
  const batched = compile(batchMaterial({ uPlants: { value: 1 } }));
  assert.ok(!batched.vertexShader.includes('attribute vec4 aGrow') && batched.vertexShader.includes('readPlant();'));
  assert.equal(batched.uniforms.uPlants.value, 1);
  for (const { vertexShader } of [batched, compile(shrubBatchMaterial({}))])
    for (const line of vertexShader.split('\n'))
      assert.ok(line.lastIndexOf('#') <= line.search(/\S/), `a directive stands on a line of its own: ${line}`);
});
