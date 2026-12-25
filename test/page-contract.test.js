import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPageContract, sceneInGroup } from '../runtime/pages/page-contract.js';

const scenes = [
  { id: 'arrival', space: 'valley', duration: 24, label: 'Arrival at dawn', group: 'opening:1', cast: ['guide'] },
  { id: 'crossing', space: 'coast', duration: 32, label: 'The crossing', group: 'opening:2', set: 'ferry' },
  { id: 'market', space: 'town', duration: 28, label: 'Market day', group: 'later:1' },
];

test('the page contract normalizes catalogs and retains shared handles by reference', () => {
  const renderer = { render() {} };
  const frameStats = { fps: 60 };
  let played = null;
  let mode = 'play';
  const page = createPageContract({
    scenes,
    places: [{ id: 'square', at: { x: 4, z: 7 }, label: 'Town square' }],
    renderer,
    frameStats,
    get mode() {
      return mode;
    },
    startScene(scene) {
      played = scene;
      return scene.id;
    },
  });
  assert.equal(page.renderer, renderer);
  assert.equal(page.frameStats, frameStats);
  assert.equal(page.mode, 'play');
  mode = 'inspect';
  assert.equal(page.mode, 'inspect');
  assert.equal(page.scenes[0].order, 1);
  assert.equal(page.scenes[0].duration, 24);
  assert.equal(page.scenes[0].label, 'Arrival at dawn');
  assert.equal(page.scenes[0].group, 'opening:1');
  assert.deepEqual(page.scenes[0].cast, ['guide']);
  assert.equal(page.scenes[1].set, 'ferry');
  assert.equal('set' in page.scenes[0], false);
  assert.equal(page.findScene('arrival'), page.scenes[0]);
  assert.equal(page.findScene('The crossing'), page.scenes[1]);
  assert.equal(page.findScene('cross'), page.scenes[1]);
  assert.equal(page.findScene('missing'), undefined);
  assert.equal(page.startScene('arrival'), 'arrival');
  assert.equal(played, page.scenes[0]);
  assert.throws(() => page.startScene('missing'), /No scene called missing/);
  const custom = { id: 'custom', steps: [] };
  assert.equal(page.startScene(custom), 'custom');
  assert.equal(played, custom);
  assert.deepEqual(page.places, [{ id: 'square', at: { x: 4, z: 7 }, label: 'Town square' }]);
  assert.equal(page.findPlace('square').label, 'Town square');
  assert.equal(page.findPlace('missing'), undefined);
});

test('place and lazy-script readers stay live after contract creation', () => {
  const anchors = [{ id: 'square', at: { x: 4, z: 7 } }];
  const loaded = [];
  const page = createPageContract({
    scenes,
    places: () => anchors,
    loadedSceneIds: () => loaded,
    startScene() {},
  });
  assert.equal(page.findPlace('square').label, 'square');
  anchors.push({ id: 'harbour', at: { x: 20, z: -3 }, label: 'Harbour' });
  loaded.push('crossing');
  assert.equal(page.places.length, 2);
  assert.equal(page.findPlace('harbour').at.x, 20);
  assert.equal(page.loadedSceneIds(), loaded);
});

test('group matching selects a whole group or one subgroup', () => {
  assert.equal(sceneInGroup(scenes[0], ''), true);
  assert.equal(sceneInGroup(scenes[0], 0), true);
  assert.equal(sceneInGroup(scenes[0], 'opening'), true);
  assert.equal(sceneInGroup(scenes[1], 'opening'), true);
  assert.equal(sceneInGroup(scenes[1], 'opening:2'), true);
  assert.equal(sceneInGroup(scenes[1], 'opening:1'), false);
  assert.equal(sceneInGroup(scenes[2], 'opening'), false);
});
