// What was picked on a map: a place of a land, a mark of the world's sheet, a bare spot; whether there is a way there, and what it is called.
import assert from 'node:assert/strict';
import test from 'node:test';
import { atlasMark } from '../rendering/maps/map-world-sheet.js';
import { leadsThere, pickOfMark, pickOfPlace, wayWords, zoomOn } from '../runtime/maps/map-picks.js';

const MILL = { name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, ax: 44, az: -12, desc: 'It grinds.' };

test('a place of a land leads there where it says where one arrives, or never stands still', () => {
  const picked = pickOfPlace(MILL, 'haven', 'Landmark');
  assert.deepEqual(picked, { ...MILL, kind: 'Landmark', ref: MILL, land: 'haven' });
  assert.ok(leadsThere(picked));
  const cloud = pickOfPlace({ name: 'The cloud', x: 0, z: 0, kind: 'cloud' }, 'haven', 'Cloud');
  assert.ok(!leadsThere(cloud));
  assert.ok(leadsThere(cloud, { moves: ({ ref }) => ref.kind === 'cloud' }));
  assert.equal(pickOfPlace({ ...MILL, ref: 'the data' }, 'haven', 'Mill').ref, 'the data');
});

test("a mark of the world's sheet leads to its place or its space; one that leads nowhere takes the ground it stands on", () => {
  const spotAt = (x, y) => ({ spot: { x, y } }),
    told = row => pickOfMark(atlasMark({ x: 310, y: 120, ...row }, { name: 'The Far Isle', kind: 'Island' }, {}).at, spotAt);
  assert.ok(leadsThere(told({ go: 'farIsle' })));
  assert.equal(told({ go: 'farIsle' }).spot, undefined);
  assert.ok(leadsThere(told({ vision: 'cave' })));
  assert.ok(!leadsThere(told({ vision: 'cave' }), { here: 'cave' }), 'the visitor is there');
  assert.ok(!leadsThere(told({ chart: { id: 'coast' } })), 'a survey by itself is no way');
  const bare = told({});
  assert.deepEqual([bare.x, bare.z, bare.world, bare.spot], [310, 120, true, { x: 310, y: 120 }]);
  assert.ok(leadsThere(bare));
});

test('the button says how one comes there, and the sheet opens as near as such a place is looked at', () => {
  assert.equal(wayWords(pickOfPlace(MILL, 'haven', 'Mill')), 'Travel here');
  assert.equal(wayWords(pickOfPlace({ ...MILL, fly: true }, 'haven', 'Mill')), 'Fly here');
  assert.equal(wayWords({ world: true, scene: true, chart: 'coast' }), 'Go to this scene');
  assert.deepEqual([zoomOn('region'), zoomOn('city'), zoomOn('landmark'), zoomOn()], [2, 3, 5, 5]);
});
