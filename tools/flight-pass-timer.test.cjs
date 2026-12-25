'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createFlightPassTimer } = require('./flight-pass-timer.cjs');

test('rotates GPU samples through real draw boundaries, including omitted reflections and disjoint results', async t => {
  const eye = { position: { x: 25 } },
    mirror = { cam: {} },
    scene = {};
  let ticks = 0,
    current = null,
    disjoint = false,
    deleted = 0;
  const timer = { TIME_ELAPSED_EXT: 1, QUERY_COUNTER_BITS_EXT: 2, GPU_DISJOINT_EXT: 3 };
  const gl = {
    CURRENT_QUERY: 4,
    QUERY_RESULT_AVAILABLE: 5,
    QUERY_RESULT: 6,
    getExtension: () => timer,
    getParameter: () => disjoint,
    getQuery: (_, name) => (name === gl.CURRENT_QUERY ? current : 64),
    createQuery: () => ({}),
    beginQuery(target, query) {
      assert.equal(current, null);
      current = query;
      query.start = ticks;
    },
    endQuery() {
      current.ns = (ticks - current.start) * 1e6;
      current = null;
    },
    getQueryParameter: (query, name) => name === gl.QUERY_RESULT_AVAILABLE || query.ns,
    deleteQuery: () => deleted++,
  };
  const renderer = {
    getContext: () => gl,
    info: { reset() {} },
    shadowMap: {
      render() {
        ticks += 2;
      },
    },
    render(world, lens) {
      if (lens === eye) {
        renderer.shadowMap.render();
        ticks += 7;
      } else ticks += 3;
    },
  };
  const composer = {
    render() {
      renderer.render(scene, eye);
      ticks += 4;
    },
  };
  const original = { render: renderer.render, reset: renderer.info.reset, shadows: renderer.shadowMap.render, compose: composer.render };
  const previous = global.window;
  t.after(() => {
    if (previous === undefined) delete global.window;
    else global.window = previous;
  });
  global.window = { demo: { renderer, camera: eye, mirror, scene, post: { on: true, composer } } };
  const capture = createFlightPassTimer('demo');
  const frames = capture.begin();
  for (let i = 0; i < 12; i++) {
    renderer.info.reset();
    if (i < 6) renderer.render(scene, mirror.cam);
    composer.render();
  }
  capture.end();
  disjoint = true;
  await capture.finish();
  assert.deepEqual(
    frames.slice(0, 6).map(f => [f.part, f.ms]),
    [
      ['whole', 16],
      ['eye with shadows', 9],
      ['shadows', 2],
      ['mirror', 3],
      ['post', 4],
      ['empty', 0],
    ],
  );
  assert.deepEqual(
    frames.filter(f => f.part === 'mirror').map(f => f.ms),
    [3, 0],
  );
  assert.equal(frames.at(-1).ms, null);
  assert.equal(frames.at(-1).issue, 'disjoint');
  assert.equal(deleted, 11);
  assert.equal(renderer.info.reset, original.reset);
  assert.equal(renderer.render, original.render);
  assert.equal(renderer.shadowMap.render, original.shadows);
  assert.equal(composer.render, original.compose);
});
