/** Whom the search is asked for and how they were met, and where one who comes by chance stands. */
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { findsTold, placesToTry, sideOf } = require('./search-finds.cjs');
const { TOOLS } = require('./tool-table.cjs');
const { drawStands } = require('./visitor.cjs');

/** Gives a page's own object to what runs in the page. */
function inPage(t, world) {
  globalThis.window = { WORLD: world };
  t.after(() => delete globalThis.window);
}

test('the same seed gives the same stands, spread over the lands, the hours and the wing', () => {
  const stands = drawStands(['coast', 'hills'], { seed: 3, each: 4 });
  assert.deepEqual(stands, drawStands(['coast', 'hills'], { seed: 3, each: 4 }));
  assert.notDeepEqual(stands, drawStands(['coast', 'hills'], { seed: 4, each: 4 }));
  assert.deepEqual(
    stands.map(stand => stand.land),
    [...Array(4).fill('coast'), ...Array(4).fill('hills')],
  );
  assert.equal(new Set(stands.map(stand => stand.up)).size, 2);
  assert.ok(new Set(stands.map(stand => stand.hour)).size > 2);
  assert.ok(stands.every(({ pitch, up }) => pitch < 0 && up > 1));
});

test('a name is sought at one place, or at as many as are asked for, and one of a scene alone only when asked', async t => {
  const spot = (space, place, target, ref) => ({ space, place, target, ref }),
    entries = [
      {
        name: 'Guard',
        spots: [spot('coast', 'the gate', 'crowd'), spot('coast', 'the gate', 'crowd'), spot('coast', 'the quay', 'crowd')],
      },
      { name: 'Mara', spots: [spot('mill', 'the loft', 'actor', 'mara')] },
      { name: 'Ghost', spots: [spot('coast', 'the well', 'scene', 'ghost')] },
    ],
    wanted = { debug: 'WORLD', home: 'hills', targets: ['actor', 'crowd'], spaces: null, each: 1, scene: false, who: [], take: 9, seed: 1 };
  inPage(t, { worldSearchPanel: async () => ({ entries: () => entries, landOf: space => (space === 'mill' ? undefined : space) }) });
  const names = async more => (await placesToTry({ ...wanted, ...more })).map(({ name, land }) => `${name} ${land}`);
  assert.deepEqual(await names(), ['Guard coast', 'Mara hills']);
  assert.deepEqual(await names({ each: 5, spaces: ['coast'] }), ['Guard coast', 'Guard coast']);
  assert.deepEqual(await names({ scene: true }), ['Ghost coast']);
  assert.deepEqual(await names({ who: ['mara'] }), ['Mara hills']);
});

test('one is met from before or from behind', t => {
  const mara = { id: 'mara', active: true, x: 0, z: 0, yaw: 0 },
    player = { x: 0, z: 2 };
  inPage(t, { actorList: [mara], player });
  assert.equal(sideOf(['WORLD', 'mara']), 0);
  player.z = -2;
  assert.equal(sideOf(['WORLD', 'mara']), 180);
  assert.equal(sideOf(['WORLD', 'bram']), undefined);
  assert.deepEqual(findsTold(3, [{}], [0, 180, 90]), ['3 tried, 1 missed', 'of 3 people met, 1 from before, 1 from behind']);
  assert.deepEqual(findsTold(3, [], []), ['3 tried, 0 missed']);
});

test('a second build is taken beside this one only where the environment names it', () => {
  const env = name => (name === 'BASE2' ? 'http://there/' : undefined);
  assert.deepEqual(TOOLS.visitor.take(['--each=1'], { env }), { argv: ['--each=1'], base2: 'http://there/' });
});
