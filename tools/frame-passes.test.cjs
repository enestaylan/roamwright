'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const { createPassCapture } = require('./frame-passes.cjs');

test('capture counts the measured frame, shadow draws and batched after-render work once', async () => {
  const counts = { calls: 0, triangles: 0 },
    eye = {},
    mirror = {},
    part = { type: 'Mesh', name: 'bank' },
    material = { type: 'Surface' },
    geometry = {};
  const renderer = {
    info: {
      render: counts,
      reset() {
        counts.calls = counts.triangles = 0;
      },
    },
    getRenderTarget() {
      return null;
    },
    renderBufferDirect() {
      counts.calls++;
      counts.triangles += 3;
    },
    shadowMap: {
      render(lens) {
        renderer.renderBufferDirect(lens, null, geometry, material, part);
      },
    },
    render(scene, lens) {
      if (lens === eye) renderer.shadowMap.render(lens);
      renderer.renderBufferDirect(lens, scene, geometry, material, part);
      counts.calls++;
      counts.triangles += 24;
    },
  };
  const game = {
    renderer,
    camera: eye,
    bench() {
      for (let i = 0; i < 2; i++) {
        renderer.info.reset();
        renderer.render(null, mirror);
        renderer.render(null, eye);
      }
    },
  };
  const original = [renderer.info.reset, renderer.render, renderer.renderBufferDirect, renderer.shadowMap.render];
  global.window = { world: game };
  try {
    const capture = createPassCapture('world'),
      { passFrames, drawers } = await capture();
    assert.equal(passFrames.length, 4);
    for (const frame of passFrames)
      assert.deepEqual(
        frame.map(p => [p.calls, p.tris]),
        [
          [2, 27],
          [1, 3],
          [2, 27],
        ],
      );
    assert.deepEqual(drawers['screen, other lens']['bank | Mesh | Surface'], [2, 27]);
    assert.deepEqual(drawers['screen, eye lens']['bank | Mesh | Surface'], [2, 27]);
    assert.deepEqual(drawers['shadow maps']['bank | Mesh | Surface'], [1, 3]);
    game.bench = () => {
      throw Error('draw failed');
    };
    await assert.rejects(capture, /draw failed/);
    assert.deepEqual([renderer.info.reset, renderer.render, renderer.renderBufferDirect, renderer.shadowMap.render], original);
  } finally {
    delete global.window;
  }
});

test('instanced draws are told apart by shape, and the far cascade by its lens', async () => {
  const counts = { calls: 0, triangles: 0 },
    eye = {},
    wood = [600, 60].map(count => ({ isInstancedMesh: true, name: 'wood', geometry: { index: { count } } })),
    named = { isInstancedMesh: true, name: 'wood', geometry: { name: 'pine near', index: { count: 90 } } },
    material = { type: 'Surface' };
  const renderer = {
    info: { render: counts, reset() {} },
    getRenderTarget: () => null,
    renderBufferDirect(lens, scene, geometry) {
      counts.calls++;
      counts.triangles += geometry.index.count / 3;
    },
    shadowMap: {
      render() {
        renderer.renderBufferDirect({ userData: {} }, null, wood[1].geometry, material, wood[1]);
        renderer.renderBufferDirect({ userData: { farShadow: true } }, null, wood[1].geometry, material, wood[1]);
      },
    },
    render(scene, lens) {
      renderer.shadowMap.render();
      for (const mesh of [...wood, named]) renderer.renderBufferDirect(lens, scene, mesh.geometry, material, mesh);
    },
  };
  global.window = { world: { renderer, camera: eye, bench: () => renderer.render(null, eye) } };
  try {
    const { drawers } = await createPassCapture('world')();
    assert.deepEqual(drawers['shadow maps'], { 'wood | instanced | 20 triangles a copy | Surface': [1, 20] });
    assert.deepEqual(drawers['far shadow map'], { 'wood | instanced | 20 triangles a copy | Surface': [1, 20] });
    assert.deepEqual(drawers['screen, eye lens'], {
      'wood | instanced | 200 triangles a copy | Surface': [1, 200],
      'wood | instanced | 20 triangles a copy | Surface': [1, 20],
      'wood | instanced | pine near | Surface': [1, 30],
    });
  } finally {
    delete global.window;
  }
});
