import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Scene, Object3D, Vector3 } from 'three';
import { createShoreGrid, outlineDistance, outlineEdges } from '../geometry/ground/shore-grid.js';
import { springEye, streamGeometry } from '../geometry/land/stream.js';
import { terrainChunks } from '../geometry/land/terrain-chunks.js';
import { buildFineChunkArrays } from '../geometry/land/terrain-chunk-arrays.js';
import { createWakes } from '../rendering/water/wakes.js';
import { createWaterMaterials } from '../rendering/water/water-material.js';

test('each shoreline has independent bake and sampling state', () => {
  const outline = [
    [-1, -1],
    [1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  assert.equal(outlineDistance(outlineEdges(outline), 0, 0), 1);
  const a = createShoreGrid(),
    b = createShoreGrid();
  a.layOutShore(-2, -2, 1, 5);
  b.layOutShore(-4, -4, 2, 5);
  a.bakeShore([outline]);
  b.bakeShore([outline.map(([x, z]) => [2 * x, 2 * z])]);
  assert.equal(a.shoreDistance(0, 0), 1);
  assert.equal(b.shoreDistance(0, 0), 2);
  assert.equal(a.shoreDistance(-1.5, 0), -0.5);
});

test('stream banks clip disconnected wet ground on the far side of a bank', () => {
  const g = streamGeometry(
    [
      [0, 0],
      [0, 8],
      [0, 16],
    ],
    4,
    () => 2,
    [1.2, 1, 0],
    {
      banks: {
        reach: 6,
        ground: x => (Math.abs(x) > 1 && Math.abs(x) < 6 ? 5 : 0),
      },
    },
  );
  assert.equal(g.index.count, 96);
  const bank = g.getAttribute('aBank');
  assert.ok(bank.getX(9) < 0 && bank.getX(17) < 0 && bank.getX(13) > 0);
  assert.ok([...g.getAttribute('position').array].every(Number.isFinite));

  // Custom murk and spring profile
  const clear = streamGeometry(
    [
      [0, 0],
      [0, 8],
      [0, 16],
    ],
    4,
    () => 2,
    [1.2, 1, 0],
    { banks: { reach: 6, ground: () => 1 }, murk: 2, spring: { eye: 0.6 } },
  );
  const murky = streamGeometry(
    [
      [0, 0],
      [0, 8],
      [0, 16],
    ],
    4,
    () => 2,
    [1.2, 1, 0],
    { banks: { reach: 6, ground: () => 1 }, murk: 6, spring: { eye: 0.6 } },
  );
  assert.ok(Math.abs(murky.getAttribute('aBank').getX(13) / clear.getAttribute('aBank').getX(13) - 3) < 1e-6);
  assert.equal(springEye(10, { eye: 0.6 }), 6);

  // Custom waterLook colours appear in compiled shader source
  const { waterMat } = createWaterMaterials({
    depthRect: { clone: () => ({}) },
    level: 1,
    seaParameters: '',
    wakes: { WAKE_GLSL: '', WAKE_PARS: '', wakeUniforms: {} },
    waterLook: { absorption: [0.5, 0.3, 0.2], foam: [0.9, 0.85, 0.8] },
  });
  assert.match(waterMat.fragmentShader, /vec3\(0\.5, 0\.3, 0\.2\)/);
  assert.match(waterMat.fragmentShader, /vec3\(0\.9, 0\.85, 0\.8\)/);
});

test('a river laps only at its banks and its glints break softly, never in a regular band across its water', () => {
  const { waterMat } = createWaterMaterials({
      depthRect: { clone: () => ({}) },
      level: 1,
      seaParameters: '',
      wakes: { WAKE_GLSL: '', WAKE_PARS: '', wakeUniforms: {} },
    }),
    shader = waterMat.fragmentShader;
  // a stream's fragments (flow along its line) take the shore's lap only towards its banks (|aFlow.x| from 0.55 of its
  // half-width) and broken along its run; a lake or the sea (no flow) laps as before
  assert.match(shader, /bankLap = flow > 0\.01 \? smoothstep\(0\.55, 0\.92, abs\(vFlow\.x\)\)/);
  assert.match(shader, /foam = [^;]*\* bankLap;/);
  // and the sun's glints off its current are broken (its waves come and go in packets) and soft (a wider core lobe on
  // running water)
  assert.match(shader, /g = mix\(downstream \* motion\.y \+ transverse \* motion\.x, g, 0\.22\);/);
  assert.match(shader, /broadDetail \* \(0\.38 \+ 0\.62 \* packet\)/);
  assert.match(shader, /float coreVar = [^;]*\+ 0\.0035 \* flow;/);
  assert.match(shader, /float sunCore = [^;]*\(1\.0 - 0\.5 \* flow\);/);
  assert.match(shader, /mix\(10\.0, 2\.2, max\(unresolved, 0\.6 \* flow\)\)/);
});

test('a stream surveyed at different intervals keeps the same grade at the spring, middle and mouth', () => {
  function grades(step) {
    const points = Array.from({ length: 9 }, (_, i) => [0, step * i]);
    const bed = points.map(([, z]) => 35 - 0.14 * z);
    const ribbon = streamGeometry(points, 5, t => 35 - 0.14 * step * 8 * t, bed);
    return [0, 4, 8].map(i => ribbon.getAttribute('aFlow').getZ(i * 9));
  }
  assert.deepEqual(grades(2), grades(8));
  assert.ok(grades(8)[1] > 0 && grades(8)[1] < 1);
});

test('wake slots follow the nearest visible moving hull and clear on removal', () => {
  const scene = new Scene(),
    nearer = new Object3D(),
    farther = new Object3D();
  scene.add(nearer, farther);
  farther.position.z = 15;
  scene.updateMatrixWorld();
  const w = createWakes({ slots: 1 });
  const stop = w.followWake(nearer, 5, 2);
  w.followWake(farther, 10, 3);
  const eye = new Vector3();
  w.updateWakes(1, eye);
  assert.equal(w.wakeUniforms.uWakeS.value[0].w, 0);
  nearer.position.x = 1;
  farther.position.x = 1;
  scene.updateMatrixWorld();
  w.updateWakes(1, eye);
  assert.equal(w.wakeUniforms.uWakeS.value[0].x, 5);
  stop();
  stop();
  farther.position.x = 2;
  scene.updateMatrixWorld();
  w.updateWakes(1, eye);
  assert.equal(w.wakeUniforms.uWakeS.value[0].x, 10);
  farther.visible = false;
  w.updateWakes(1, eye);
  assert.equal(w.wakeUniforms.uWakeS.value[0].w, 0);
});

test('terrain switches a chunk between coarse and fine geometry while preserving its skirt and material partition', () => {
  const cells = 8,
    stride = cells + 1,
    n = stride * stride;
  const colors = new Uint8Array(n * 3).fill(200),
    normals = new Float32Array(n * 3),
    heights = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    normals[3 * i + 1] = 1;
    heights[i] = i % stride;
  }
  const group = new Group(),
    camera = { position: new Vector3(10000, 10000, 10000) };
  const live = new Map();
  const createBatch = material => {
    const batch = new Object3D();
    batch.add = (geometry, start, count) => {
      const id = Symbol();
      live.set(id, { material, geometry, start, count });
      return id;
    };
    batch.remove = id => live.delete(id);
    return batch;
  };
  const update = terrainChunks(
    group,
    { cells, stride, spacing: 1, x0: 0, z0: 0, heights, colors, normals, bedY: 3, relief: () => 0.2, groundAt: () => 4 },
    ['ground', 'bed'],
    { camera, createBatch },
  );
  const first = [...live.values()][0].geometry;
  assert.equal(first.attributes.position.count, 16);
  camera.position.set(4, 8, 4);
  update(true);
  const parts = [...live.values()],
    fine = parts[0].geometry;
  assert.equal(fine.attributes.position.count, 27 ** 2, 'each cell split in 3 by default, and a skirt round the chunk');
  assert.deepEqual(
    parts.map(p => p.material),
    ['ground', 'bed'],
  );
  assert.equal(
    parts.reduce((sum, p) => sum + p.count, 0),
    fine.index.count,
  );
  assert.ok(fine.boundingBox.min.y < 0 && fine.boundingBox.max.y > 8);
});

test('the finest level splits a cell as asked, and the texture spans as many metres as asked', () => {
  const cells = 4,
    stride = cells + 1,
    n = stride * stride;
  const land = {
    cells,
    stride,
    spacing: 2,
    x0: 0,
    z0: 0,
    bedY: -10,
    heights: new Float32Array(n),
    colors: new Uint8Array(n * 3).fill(90),
    normals: Float32Array.from({ length: n * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)),
    relief: () => 0,
    groundAt: () => 0,
  };
  const live = new Map();
  const createBatch = () => {
    const batch = new Object3D();
    batch.add = geometry => {
      const id = Symbol();
      live.set(id, geometry);
      return id;
    };
    batch.remove = id => live.delete(id);
    return batch;
  };
  const camera = { position: new Vector3(4, 5, 4) };
  terrainChunks(new Group(), land, ['ground', 'bed'], {
    camera,
    createBatch,
    fineParts: 5,
    textureMetres: 4,
    initialPosition: camera.position,
  });
  const [fine] = live.values();
  assert.equal(fine.attributes.position.count, (cells * 5 + 3) ** 2);
  const { position, uv } = fine.attributes;
  const inner = (cells * 5 + 3) * 2 + 3; // a point off the skirt
  assert.ok(Math.abs(uv.getX(inner) - position.getX(inner) / 4) < 1e-6);
  assert.ok(Math.abs(uv.getY(inner) - position.getZ(inner) / 4) < 1e-6);
});

test('starting terrain at a known view builds each piece once and keeps later camera and held-region updates', () => {
  const cells = 8,
    stride = cells * 3 + 1,
    points = stride * stride;
  const land = {
    cells,
    stride,
    spacing: 1,
    x0: 0,
    z0: 0,
    bedY: 2,
    heights: Float32Array.from({ length: points }, (_, i) => (i % stride) * 0.25),
    colors: new Uint8Array(points * 3).fill(130),
    normalAt: (i, out) => {
      out[0] = 0;
      out[1] = 1;
      out[2] = 0;
    },
    relief: () => 0.25,
    groundAt: () => 3,
  };
  const camera = { position: new Vector3() };
  function build(initialPosition) {
    const pieces = new Map();
    const held = [{ box: [16, 16, 24, 24], range: 30, level: 1 }];
    let additions = 0;
    function createBatch(material) {
      const batch = new Object3D();
      batch.add = (geometry, start, count) => {
        const id = ++additions;
        pieces.set(id, { material, geometry, start, count });
        return id;
      };
      batch.remove = id => pieces.delete(id);
      return batch;
    }
    const update = terrainChunks(new Group(), land, ['ground', 'bed'], {
      camera,
      createBatch,
      held,
      initialPosition,
      distances: [4, 8, 12],
      fineRange: 2,
    });
    function snapshot() {
      return [...pieces.values()]
        .map(({ material, geometry: g, start, count }) => ({
          key: [g.boundingBox.min.x, g.boundingBox.min.z, material].join('/'),
          attributes: Object.values(g.attributes).map(a => a.array),
          index: g.index.array,
          start,
          count,
        }))
        .sort((a, b) => a.key.localeCompare(b.key));
    }
    return { update, held, pieces, snapshot, additions: () => additions };
  }
  for (const eye of [new Vector3(2, 4, 2), new Vector3(2, 400, 2)]) {
    camera.position.set(-100, 700, -100);
    const direct = build(eye),
      coarse = build();
    camera.position.copy(eye);
    coarse.update(true);
    assert.deepEqual(direct.snapshot(), coarse.snapshot());
    assert.equal(direct.held[0].fine, true);
    assert.equal(direct.additions(), direct.pieces.size);
    assert.ok(coarse.additions() > direct.additions());
    direct.update(true);
    assert.equal(direct.additions(), direct.pieces.size);

    camera.position.set(20, 300, 20);
    for (const terrain of [direct, coarse]) {
      terrain.held.push({ box: [8, 8, 16, 16], range: 20, level: 0 });
      terrain.update(true);
      assert.ok(terrain.held[1].fine);
    }
    assert.deepEqual(direct.snapshot(), coarse.snapshot());
  }
});

test('worker-built fine terrain keeps old ground and ignores stale answers', async () => {
  const cells = 8,
    stride = cells + 1,
    points = stride * stride;
  const land = {
    cells,
    stride,
    spacing: 1,
    x0: 0,
    z0: 0,
    bedY: -10,
    heights: new Float32Array(points),
    colors: new Uint8Array(points * 3).fill(100),
    normals: Float32Array.from({ length: points * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)),
    relief: () => 0.2,
    groundAt: () => 0,
  };
  const camera = { position: new Vector3(4, 1.7, 4) };
  const live = new Map();
  const pending = [];
  function createBatch() {
    const batch = new Object3D();
    batch.add = geometry => {
      const id = Symbol();
      live.set(id, geometry);
      return id;
    };
    batch.remove = id => live.delete(id);
    return batch;
  }
  const update = terrainChunks(new Group(), land, ['ground', 'bed'], {
    camera,
    createBatch,
    initialPosition: camera.position,
    fineJob: 'test fine',
    runFine(job, input, fallback) {
      const request = { job, input, fallback };
      pending.push(request);
      return new Promise(resolve => (request.resolve = resolve));
    },
  });
  assert.equal(pending.length, 1);
  assert.deepEqual(pending[0].input, { ci: 0, cj: 0, parts: 3, textureMetres: 9, bedY: -10 });
  assert.equal(pending[0].job, 'test fine');
  assert.equal([...live.values()][0].attributes.position.count, 11 ** 2, 'the nearest coarse ground is already visible');

  pending[0].resolve(pending[0].fallback());
  await Promise.resolve();
  await Promise.resolve();
  assert.equal([...live.values()][0].attributes.position.count, 27 ** 2, 'the finished fine ground replaces it');

  camera.position.set(10000, 10000, 10000);
  update(true);
  assert.equal([...live.values()][0].attributes.position.count, 16);
  camera.position.set(4, 1.7, 4);
  update(true);
  update(true);
  assert.equal(pending.length, 2, 'repeated updates do not duplicate an outstanding build');
  camera.position.set(10000, 10000, 10000);
  update(true);
  pending[1].resolve(pending[1].fallback());
  await Promise.resolve();
  await Promise.resolve();
  assert.equal([...live.values()][0].attributes.position.count, 16, 'a stale fine answer does not replace the coarse ground');
});

test('every chunk of a first view has ground while one fine build is outstanding', () => {
  const cells = 8,
    stride = cells * 2 + 1,
    points = stride * stride;
  const land = {
    cells,
    stride,
    spacing: 1,
    x0: 0,
    z0: 0,
    bedY: -10,
    heights: new Float32Array(points),
    colors: new Uint8Array(points * 3).fill(100),
    normals: Float32Array.from({ length: points * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)),
    relief: () => 0.2,
    groundAt: () => 0,
  };
  const camera = { position: new Vector3(8, 1.7, 8) };
  const live = new Map();
  let requests = 0;
  function createBatch() {
    const batch = new Object3D();
    batch.add = geometry => {
      const id = Symbol();
      live.set(id, geometry);
      return id;
    };
    batch.remove = id => live.delete(id);
    return batch;
  }
  terrainChunks(new Group(), land, ['ground', 'bed'], {
    camera,
    createBatch,
    initialPosition: camera.position,
    runFine() {
      requests++;
      return new Promise(() => {});
    },
  });
  assert.equal(requests, 1, 'one fine build at a time');
  assert.equal(live.size, 4, 'the four chunks round the eye all stand on coarse ground meanwhile');
  for (const geometry of live.values()) assert.equal(geometry.attributes.position.count, 11 ** 2);
});

test('a failed fine worker request builds and installs the same arrays on the page', async () => {
  const cells = 8,
    stride = cells + 1,
    points = stride * stride;
  const land = {
    cells,
    stride,
    spacing: 1,
    x0: 0,
    z0: 0,
    bedY: -10,
    heights: new Float32Array(points),
    colors: new Uint8Array(points * 3).fill(100),
    normals: Float32Array.from({ length: points * 3 }, (_, i) => (i % 3 === 1 ? 1 : 0)),
    relief: () => 0.2,
    groundAt: () => 0,
  };
  const camera = { position: new Vector3(4, 1.7, 4) };
  const live = new Map();
  function createBatch() {
    const batch = new Object3D();
    batch.add = geometry => {
      const id = Symbol();
      live.set(id, geometry);
      return id;
    };
    batch.remove = id => live.delete(id);
    return batch;
  }
  const update = terrainChunks(new Group(), land, ['ground', 'bed'], {
    camera,
    createBatch,
    runFine: () => Promise.reject(new Error('no worker')),
  });
  update(true);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal([...live.values()][0].attributes.position.count, 27 ** 2);
  assert.deepEqual([...live.values()][0].attributes.position.array, buildFineChunkArrays(land, 0, 0, 3, 9).positions);
});
