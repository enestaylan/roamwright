'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { measureFrameLayers } = require('./frame-layers.cjs');

test('eye exclusions leave reflected objects and shadow casters in their own passes', async () => {
  const eye = {},
    reflection = {},
    flat = { isOrthographicCamera: true },
    scene = {},
    quad = {},
    mesh = {},
    stone = {};
  let cost = 0;
  const list = {
    push(object, geometry, material, order, z, group, lens) {
      cost += lens === eye ? 3 : 2;
    },
  };
  const renderer = {
    renderLists: { get: () => list },
    render(world, lens) {
      if (world === scene) list.push(mesh, null, stone, 0, 0, null, lens);
      else cost += 5;
    },
    shadowMap: {
      render() {
        cost += 7;
      },
    },
  };
  const game = {
    renderer,
    scene,
    camera: eye,
    mirror: { off: false },
    bench() {
      cost = 0;
      if (!this.mirror.off) renderer.render(scene, reflection);
      renderer.shadowMap.render();
      renderer.render(scene, eye);
      renderer.render(quad, flat);
      return { ms: cost };
    },
  };
  const original = [list.push, renderer.render, renderer.shadowMap.render];
  const prices = await measureFrameLayers(game, () => 'masonry');
  for (const [part, price] of Object.entries({ masonry: 3, 'whole eye list': 3, 'shadow maps': 7, post: 5, mirror: 2 })) {
    assert.deepEqual(
      prices[part],
      Array.from({ length: 3 }, () => [17, 17 - price]),
    );
  }
  const lengths = [];
  const moving = await measureFrameLayers(
    game,
    () => 'masonry',
    frames => {
      lengths.push(frames);
      return { ms: 2 * game.bench().ms };
    },
  );
  assert.deepEqual(moving.masonry, [
    [34, 28],
    [34, 28],
    [34, 28],
  ]);
  assert.deepEqual([...new Set(lengths)], [3, 18]);
  game.bench = () => {
    throw Error('lost context');
  };
  await assert.rejects(
    measureFrameLayers(game, () => 'masonry'),
    /lost context/,
  );
  assert.equal(game.mirror.off, false);
  assert.deepEqual([list.push, renderer.render, renderer.shadowMap.render], original);
});
