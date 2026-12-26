'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { eyeFamiliesWith, eyeFamily, measureFrameLayers } = require('./frame-layers.cjs');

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

test('a draw is told by its family, and the world`s own house materials by where the page holds them', () => {
  const of = key => ({ customProgramCacheKey: () => key }),
    mesh = (attributes = {}, name = '') => ({ name, geometry: { attributes } }),
    house = {},
    game = { quarters: [{ group: { traverse: visit => visit(house) } }] },
    family = eyeFamily(game);
  assert.equal(family(mesh({}, 'ground'), of('')), 'terrain and roads');
  assert.equal(family(mesh({ aBank: {} }), of('')), 'water');
  assert.equal(family(mesh({}, 'the crowd'), of('')), 'crowds and herds');
  assert.equal(family(mesh({ aLeaf: {} }), of('')), 'foliage and ground cover');
  assert.equal(family(house, of('')), 'buildings and street kit');
  assert.equal(family(mesh(), of('surf:wall:1')), 'buildings and street kit');
  assert.equal(family(mesh(), { ...of(''), isShaderMaterial: true }), 'sky and effects');
  const plaster = of('surf:tri');
  assert.equal(family(mesh(), plaster), 'other props and surfaces');
  const text = eyeFamiliesWith('MINE.materials'),
    ofPage = window => new Function('window', `return (${text})`)(window)({ quarters: [] });
  assert.equal(ofPage({ MINE: { materials: { plaster } } })(mesh(), plaster), 'buildings and street kit');
  assert.equal(ofPage({})(mesh(), plaster), 'other props and surfaces');
});
