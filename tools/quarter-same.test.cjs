'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { fakeDriver } = require('./fake-driver.cjs');
const { parseRuns, runQuarterSame } = require('./quarter-same.cjs');

test('a run is told in one word', () => {
  assert.deepEqual(parseRuns('17,5x4w1'), [
    { tag: '17', cores: 17, throttle: 1, wait: 3 },
    { tag: '5x4w1', cores: 5, throttle: 4, wait: 1 },
  ]);
  assert.equal(parseRuns().length, 3);
});

// A town of one quarter with two blocks, one of them built; `kinds` are the triangles of the built one's pieces.
function town(kinds) {
  const vector = { x: 0, y: 0, z: 0, fromArray() {}, toArray: () => [0, 0, 0] };
  const built = {
      x: 1,
      z: 0,
      specs: [{ w: 1.00001 }],
      pieces: kinds.map(n => [0, 0, 'wall', n, 0]),
      bytes: 8,
      held: 3,
      lean: false,
      d: 12.4,
    },
    bare = { x: 0, z: 0, specs: [{ w: 2 }], pieces: [] };
  return {
    quarters: [
      {
        cells: new Map([
          ['b', built],
          ['a', bare],
        ]),
        job: null,
      },
    ],
    state: { quality: 'low' },
    env: {},
    frameStats: { fps: 60 },
    camera: { position: vector, quaternion: vector },
    holdQuality() {},
  };
}

test('runs that build the same blocks are the same, and one that builds others is named with its block', async t => {
  const said = [];
  t.mock.method(console, 'log', (...words) => said.push(words.join(' ')));
  const options = { name: 'mill', address: 'location/mill', runs: parseRuns('17,5x4') };
  const driver = fakeDriver(town([10, 20]));
  assert.equal(await runQuarterSame(driver, options), true);
  assert.equal(said.at(-1), 'all runs the same');
  assert.equal(driver.did.filter(([deed]) => deed === 'devtools').length, 1, 'only the slowed run is slowed');
  assert.deepEqual(
    driver.did.filter(([deed]) => deed === 'still').map(([, file]) => file),
    ['out/mill-17.jpg', 'out/mill-5x4.jpg'],
  );
  // the second run's page builds one more piece
  const world = town([10, 20]),
    changing = fakeDriver(world, {
      onWait: () => {
        if (changing.did.filter(([deed]) => deed === 'open').length === 2) Object.assign(world, { quarters: town([10, 20, 30]).quarters });
      },
    });
  assert.equal(await runQuarterSame(changing, options), false);
  assert.ok(said.some(line => /^5x4 quality low -> low DIFFERS /.test(line)));
  assert.equal(said.at(-1), 'runs differ');
});
