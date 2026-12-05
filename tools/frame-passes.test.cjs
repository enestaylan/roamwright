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
