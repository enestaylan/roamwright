import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createStrataField } from '../geometry/land/strata-field.js';
import { createStrataTiles } from '../geometry/land/strata-tiles.js';
import { createStrataCliffs, strataVertexGLSL } from '../rendering/land/strata-cliffs.js';
import { planTalusStones } from '../geometry/land/strata-talus.js';
import { meshTalusStones, TALUS_STONE } from '../rendering/land/strata-talus.js';
import { creasedSheet, rockSheet } from '../geometry/shapes/creased-sheet.js';
import { GB } from '../geometry/builder/builder.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { SRGB2LIN } from '../math/numbers/color.js';
import { mulberry32 } from '../math/numbers/random.js';

// A land of `cells` cells of `spacing` metres: a ridge along z whose east face is steep enough to be rock.
function rockLand(cells = 64, spacing = 2) {
  const size = cells * spacing,
    half = size / 2,
    stride = cells + 1,
    count = stride * stride,
    heights = new Float32Array(count),
    normals = new Float32Array(count * 3),
    colours = new Uint8Array(count * 3);
  for (let j = 0; j < stride; j++)
    for (let i = 0; i < stride; i++) {
      const k = j * stride + i,
        x = i * spacing - half;
      heights[k] = x < 0 ? 0 : x < 20 ? x * 3 : 60;
      normals.set(x < 0 || x >= 20 ? [0, 1, 0] : [-3 / Math.sqrt(10), 1 / Math.sqrt(10), 0], k * 3);
      colours.set([120, 110, 100], k * 3);
    }
  const terrain = (x, z) => {
    const i = Math.min(cells, Math.max(0, (x + half) / spacing)),
      j = Math.min(cells, Math.max(0, (z + half) / spacing));
    return heights[Math.round(j) * stride + Math.round(i)];
  };
  const field = createStrataField({ seed: 11, cells, spacing });
  const tiles = createStrataTiles({ size, ...field });
  return { cells, spacing, size, half, heights, normals, colours, terrain, field, tiles };
}

function cliffsOver(land, options = {}) {
  const camera = new THREE.PerspectiveCamera(),
    parent = new THREE.Group(),
    materials = [];
  const cliffs = createStrataCliffs({
    tiles: land.tiles,
    field: land.field,
    half: land.half,
    heights: { data: land.heights, side: land.cells, spacing: land.spacing },
    terrain: land.terrain,
    camera,
    parent,
    material: ({ level, uniforms, vertex }) => {
      materials.push(level);
      return { material: new THREE.MeshStandardMaterial({ name: 'rock' + level }), depth: new THREE.MeshDepthMaterial() };
    },
    planHere: () => {
      land.field.planCliffShape({
        heights: land.heights,
        colours: land.colours,
        normals: land.normals,
        exposure: k => (land.normals[k * 3 + 1] < 0.5 ? 3 : 0),
      }); // the steep face only
      land.tiles.planRegion();
    },
    ...options,
  });
  return { cliffs, camera, parent, materials };
}

// The meshes of one level under the parent, visible or all.
const level = (parent, lv) => parent.children.filter(m => m.material.name === 'rock' + lv);

test('the vertex stage carries the land it is made for', () => {
  const text = strataVertexGLSL({ half: 1000, heightSide: 512, heightSpacing: 2000 / 512, chunkMetres: (2000 / 512) * 64, tilesSide: 32 });
  assert.ok(text.startsWith('/* glsl */\nattribute vec3 aParam; attribute vec4 aRock; attribute float aYY;'));
  assert.match(text, /ivec2\(512\)/);
  assert.match(text, /p \+ 1000\.0\) \/ \(3\.906250 \* float\(s\)\)/);
  assert.match(text, /float ch = 250\.0000;/);
  assert.match(text, /t % 32, t \/ 32/);
  assert.match(text, /if \(uLevel == 0\) \{/);
  assert.match(text, /else if \(uLevel == 1\) \{/);
  assert.match(text, /cHide = abs\(texelFetch\(uShown/);
  assert.match(text, /dl < uLodD\.x \? 1 : dl < uLodD\.y \? 2 : dl < uLodD\.z \? 4 : 8/);
});

test('rock tiles choose their level by the eye, build the finer ones on the page, and let them go far off', async () => {
  const land = rockLand(256, 2), // half a kilometre across, so its far corner is out of reach of the rock
    { cliffs, camera, parent, materials } = cliffsOver(land, { releaseAfterUpload: true });
  assert.equal(cliffs.busy(), false);
  cliffs.begin();
  await cliffs.planned();
  await Promise.all([cliffs.build(), cliffs.build()]);
  const firstPlan = cliffs.planned();
  cliffs.begin();
  assert.equal(cliffs.planned(), firstPlan);
  for (const mesh of parent.children) {
    for (const attr of [...Object.values(mesh.geometry.attributes), mesh.geometry.index]) {
      attr.onUploadCallback();
      assert.equal(attr.array, null);
    }
  }
  assert.deepEqual(materials, [0, 1, 2], 'a material for each level');
  const coarse = level(parent, 2);
  assert.ok(coarse.length >= 1 && coarse.length <= 4, 'the coarse level stands in its 512 m boxes');
  assert.ok(
    coarse.every(m => !m.visible),
    'nothing is shown before the first frame',
  );
  const tile = land.tiles.tiles[0];
  camera.position.set(tile.x0 + 1, land.terrain(tile.x0 + 1, tile.z0 + 1) + 1.7, tile.z0 + 1);
  for (let frame = 0; frame < 40; frame++) cliffs.update();
  assert.equal(cliffs.busy(), false);
  assert.ok(
    level(parent, 0).some(m => m.visible),
    'the finest level is built and shown under the eye',
  );
  assert.ok(cliffs.uniforms.uShown.value.image.data.some(v => v === 0));
  assert.ok(
    parent.children.every(m => m.layers.mask === 2 && m.castShadow && m.renderOrder === -1 && m.customDepthMaterial),
    'drawn before the terrain, casting, off a mirror',
  );
  // the rock stands proud of the terrain: the ground over it is at least the terrain's height
  let proud = 0;
  for (let x = -10; x < 20; x += 0.7) for (let z = -30; z < 30; z += 1.3) if (cliffs.ground(x, z) > land.terrain(x, z) + 0.01) proud++;
  assert.ok(proud > 0, 'the ground follows the rock face');
  assert.equal(cliffs.ground(-100, 0), land.terrain(-100, 0), 'and is the terrain away from the rock');
  // far off, the fine meshes are let go and every tile shows the coarse level
  const fine = level(parent, 0).length;
  camera.position.set(land.half - 2, 2, land.half - 2);
  for (let frame = 0; frame < 40; frame++) cliffs.update();
  assert.equal(level(parent, 0).length, 0, 'the finest boxes, kept only within 165 m, are let go');
  assert.ok(level(parent, 1).length >= 1, 'the middle boxes are kept within their longer reach, though none is shown');
  assert.ok(level(parent, 1).every(m => !m.visible));
  assert.ok(fine > 0);
  assert.ok(cliffs.uniforms.uShown.value.image.data.every(v => v === 2 || v === 3));
});

test('the level-of-detail scale stretches every rock and terrain distance together', async () => {
  const land = rockLand(32, 2);
  let scale = 1;
  const { cliffs } = cliffsOver(land, { lodScale: () => scale });
  cliffs.begin();
  await cliffs.planned();
  await cliffs.build();
  for (const value of [0.5, 1, 2]) {
    scale = value;
    cliffs.update();
    assert.deepEqual(cliffs.uniforms.uR.value.toArray(), [45 * value, 160 * value]);
    assert.deepEqual(cliffs.uniforms.uLodD.value.toArray(), [330 * value, 680 * value, 1250 * value]);
  }
});

test('a worker pool is asked for the plan and the boxes, and the page takes its plan', async () => {
  const land = rockLand(32, 2),
    asked = [];
  let plannedOnPage = 0;
  const field = land.field,
    tiles = land.tiles;
  const pool = {
    pooled: () => true,
    size: () => 4,
    prepare: (name, input, cost) => asked.push(['prepare', name, input.relief, cost]),
    run: (job, input) => {
      asked.push(['run', job, input]);
      // as a worker answers: its plan, or a box built from the ground it was given
      return Promise.resolve(job === 'the plan' ? { ...field.cliffShapePlan(), ...tiles.regionPlan() } : tiles.boxNow(input.lv, input.key));
    },
    spread: (name, count) => asked.push(['spread', name, count]),
  };
  // the worker's share: the ground as prepared, then the plan
  const { cliffs, parent } = cliffsOver(land, {
    pool,
    jobs: { preparation: 'the ground', plan: 'the plan', box: 'a box' },
    preparation: () => ({ relief: 7 }),
    preparationCost: 3,
    planHere: () => plannedOnPage++,
    takePlan: plan => {
      field.takeCliffShape(plan, { heights: land.heights, colours: land.colours });
      tiles.takeRegion(plan);
    },
  });
  field.planCliffShape({
    heights: land.heights,
    colours: land.colours,
    normals: land.normals,
    exposure: k => (land.normals[k * 3 + 1] < 0.5 ? 3 : 0),
  });
  tiles.planRegion(); // as the worker would have, from the ground it was given
  cliffs.begin();
  await cliffs.planned();
  await cliffs.build();
  assert.equal(plannedOnPage, 0, "the plan is the worker's");
  assert.deepEqual(asked[0], ['prepare', 'the ground', 7, 3]);
  assert.deepEqual(asked[1], ['run', 'the plan', null]);
  assert.deepEqual(asked[2], ['spread', 'the ground', 2]);
  assert.ok(asked[3][0] === 'run' && asked[3][1] === 'a box' && asked[3][2].lv === 2, 'the coarse box is asked of the pool');
  assert.ok(asked.slice(3).every(a => a[0] === 'run' && a[1] === 'a box' && a[2].lv === 2));
  assert.ok(level(parent, 2).length >= 1, 'the coarse boxes the pool built are meshed');
  assert.equal(cliffs.preparation, 'the ground');
});

test('a pool that cannot build a box leaves the page to build it', async () => {
  const land = rockLand(32, 2);
  const pool = {
    pooled: () => true,
    size: () => 1,
    prepare() {},
    run: job => (job === 'the plan' ? Promise.reject(new Error('no worker')) : Promise.reject(new Error('no worker'))),
    spread() {},
  };
  const { cliffs, parent } = cliffsOver(land, { pool, jobs: { preparation: 'g', plan: 'the plan', box: 'a box' } });
  cliffs.begin();
  await cliffs.planned();
  await cliffs.build();
  assert.ok(level(parent, 2).length >= 1);
});

test('talus stones lie only where a fan is marked and the caller keeps them, gathered in cells by kind', () => {
  const size = 200,
    cells = 50,
    stride = cells + 1,
    spacing = size / cells,
    grid = { x0: -size / 2, z0: -size / 2, spacing, stride },
    cover = new Uint8Array(stride * stride);
  for (let j = 0; j < stride; j++) for (let i = 0; i < stride; i++) cover[j * stride + i] = Math.hypot(i - 25, j - 25) < 10 ? 200 : 3;
  const plan = planTalusStones({ size, grid, cover, ground: (x, z) => x + z, clear: (x, z) => x < 0, random: mulberry32(5) });
  assert.ok(plan.size > 0);
  let stones = 0,
    blocks = 0;
  for (const [key, rows] of plan) {
    assert.match(key, /^-?\d+:-?\d+:(stone|block)$/);
    for (const [x, y, z, s, turn, tiltX, tiltZ, shade, cell] of rows) {
      stones++;
      if (s >= 1.1) blocks++;
      assert.ok(x < 0, 'kept off the east half');
      assert.ok(Math.hypot(x, z) < 42, 'within the fan and a step of its edge');
      assert.ok(s >= 0.14 && s <= 2.6);
      assert.ok(y <= x + z && y >= x + z - 2.6 * 0.18 - 1e-9);
      assert.ok(turn >= 0 && turn < Math.PI * 2 && Math.abs(tiltX) <= 0.4 && Math.abs(tiltZ) <= 0.4);
      assert.ok(shade >= 0.85 && shade <= 1.15);
      const i = cell % stride,
        j = Math.floor(cell / stride);
      assert.ok(Math.abs(i * spacing - size / 2 - x) <= spacing / 2 && Math.abs(j * spacing - size / 2 - z) <= spacing / 2);
    }
  }
  assert.ok(blocks > 0 && blocks < stones * 0.1, 'a few blocks among the stones');
  const again = planTalusStones({ size, grid, cover, ground: (x, z) => x + z, clear: x => x < 0, random: mulberry32(5) });
  assert.deepEqual([...again], [...plan], 'the same stream plans the same stones');
  const thinned = planTalusStones({ size, grid, cover, ground: () => 0, clear: () => true, random: mulberry32(5), shape: { least: 250 } });
  assert.equal(thinned.size, 0);
});

test('the talus stones are drawn near and far from one set of places, tinted with the ground under them', () => {
  const stone = new THREE.IcosahedronGeometry(0.5, 1),
    far = new THREE.IcosahedronGeometry(0.5, 0),
    parent = new THREE.Group(),
    cells = [],
    material = new THREE.MeshStandardMaterial(),
    ground = new Uint8Array([100, 50, 25]);
  const plan = new Map([
    [
      '-1:0:stone',
      [
        [1, 0.5, 2, 0.4, 0.3, 0.1, -0.1, 0.9, 0],
        [-2, 0.2, 3, 0.6, 2, -0.2, 0.2, 1.1, 0],
      ],
    ],
    ['0:0:block', [[4, 0.1, -3, 1.5, 1, 0, 0, 1, 2]]],
  ]);
  meshTalusStones({
    plan,
    shapes: { stone: [stone, far], block: [stone, far] },
    material,
    parent,
    cells,
    groundTint: (cell, out) => out.splice(0, 3, ground[cell * 3], ground[cell * 3 + 1], ground[cell * 3 + 2]),
  });
  assert.equal(parent.children.length, 4);
  assert.equal(cells.length, 2);
  const [near, lo] = parent.children;
  assert.equal(near.count, 2);
  assert.equal(lo.instanceMatrix, near.instanceMatrix, "the far copy shares the near one's places");
  assert.equal(lo.instanceColor, near.instanceColor);
  assert.equal(lo.boundingSphere, near.boundingSphere);
  assert.ok(!lo.visible && near.visible && near.castShadow && lo.receiveShadow);
  assert.deepEqual(
    cells.map(c => [c.full, c.until, c.r]),
    [
      [2, 320, near.boundingSphere.radius],
      [1, 320, parent.children[2].boundingSphere.radius],
    ],
  );
  const first = [near.instanceColor.array[0], near.instanceColor.array[1], near.instanceColor.array[2]];
  // a copy's colour is kept as a 32-bit float
  assert.deepEqual(
    first,
    [0, 1, 2].map(v => Math.fround((0.75 * TALUS_STONE[v] + 0.25 * SRGB2LIN[ground[v]]) * 0.9)),
  );
});

test('a rock sheet is a creased sheet with a hard edge and dust on its ledges', () => {
  const rows = Array.from({ length: 4 }, (_, j) => Array.from({ length: 6 }, (_, i) => [i, j * 0.5 + (i > 2 ? 2 : 0), Math.sin(i)]));
  const tones = rows.map(row => row.map(([x, y]) => [0.2 + x * 0.05, 0.25 + y * 0.1, 0.3]));
  const build = (sheet, options) => {
    const values = [],
      builder = { raw: (...v) => values.push(v) };
    sheet(builder, rows, tones, options);
    return values;
  };
  const dust = [0.4, 0.38, 0.3];
  assert.deepEqual(build(rockSheet, { dust }), build(creasedSheet, { crease: 0.55, tint: dust, slopeFrom: 0.6, slopeTo: 0.86 }));
  assert.deepEqual(
    build(rockSheet, { wrap: true, inside: true }),
    build(creasedSheet, { crease: 0.55, slopeFrom: 0.6, slopeTo: 0.86, wrap: true, inside: true }),
  );
  const b = new GB();
  rockSheet(b, rows, tones, { dust, columns: [1, 4] });
  assert.ok(geometryOf(b.parts(true)).attributes.position.count > 0);
});
