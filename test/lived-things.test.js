/** What makes a room somebody's own: that each thing keeps to the room it takes, that curtains hang closed in their folds, and that no two rooms are alike. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { LIVED } from '../geometry/props/lived-kinds.js';
import { KEPT, keptThings } from '../geometry/props/lived-parts.js';
import { roomOf } from '../geometry/props/spread.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { belongings } from '../geometry/rooms/belongings.js';
import { bedroom, doorOfBedroom } from '../geometry/rooms/dwelling-uses.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';

const placesOf = write => {
    const into = new GB();
    write(into);
    const { position } = into.parts(false),
      places = Array.from({ length: position.length / 3 }, (_, i) => [...position.slice(i * 3, i * 3 + 3)]);
    assert.ok(places.flat().every(Number.isFinite));
    return { places, triangles: into.drawn / 3 };
  },
  spanOf = (places, axis) => [Math.min(...places.map(at => at[axis])), Math.max(...places.map(at => at[axis]))],
  reachOf = (places, axis) => {
    const [low, high] = spanOf(places, axis);
    return high - low;
  };

test('each thing of one who lives there keeps to the room it takes and is no dearer from afar', () => {
  for (const [name, kind] of Object.entries(LIVED))
    for (const seed of [1, 2, 3]) {
      const { places, triangles } = placesOf(into => buildThing(into, name, { seed })),
        far = placesOf(into => buildThing(into, name, { seed, detail: 2 })).triangles,
        { wide, deep, high } = roomOf(kind);
      assert.ok(reachOf(places, 0) < wide + 0.06, `${name} is ${reachOf(places, 0)} broad, not ${wide}`);
      assert.ok(reachOf(places, 2) < deep + 0.06, `${name} is ${reachOf(places, 2)} deep, not ${deep}`);
      assert.ok(reachOf(places, 1) < high + 0.06, `${name} is ${reachOf(places, 1)} high, not ${high}`);
      if (!kind.hangs) assert.ok(spanOf(places, 1)[0] > -0.03, `${name} goes ${spanOf(places, 1)[0]} into its floor`);
      assert.ok(far <= triangles && far < 900 && triangles < 9000, `${name}: ${triangles} near and ${far} far`);
    }
});

test('what is kept on a shelf stays within its board, and an empty one is empty', () => {
  for (const kept of KEPT)
    for (let seed = 1; seed < 8; seed++) {
      const { places } = placesOf(into => keptThings(into, { wide: 0.4, deep: 0.27, high: 0.3, full: 1, keeps: [kept], seed }));
      assert.ok(places.length, kept);
      assert.ok(spanOf(places, 0)[0] > -0.21 && spanOf(places, 0)[1] < 0.21, `${kept} ${seed}: ${spanOf(places, 0)}`);
      assert.ok(spanOf(places, 1)[1] < 0.31 && spanOf(places, 1)[0] > -0.01, `${kept} ${seed}: ${spanOf(places, 1)}`);
      assert.ok(spanOf(places, 2)[1] < 0.15 && spanOf(places, 2)[0] > -0.15, `${kept} ${seed}: ${spanOf(places, 2)}`);
    }
  const none = into => keptThings(into, { wide: 0.4, deep: 0.27, high: 0.3, full: 0 });
  assert.equal(none(new GB()).top, undefined);
  assert.equal((into => (none(into), into.drawn))(new GB()), 0);
  assert.throws(() => keptThings(new GB(), { full: 1, keeps: ['gold'] }), /A shelf keeps/);
});

test('a pair of curtains hangs in folds at the two sides, as broad at the sill as under its rod, with nothing across the middle', () => {
  const { places } = placesOf(into => buildThing(into, 'curtain', { wide: 1.8, long: 1.6 })),
    cloth = places.filter(([, y]) => y < -0.1);
  assert.ok(spanOf(cloth, 1)[0] < -1.55, 'it ends over the sill');
  assert.ok(
    cloth.every(([x]) => Math.abs(x) > 0.5 && Math.abs(x) < 0.95),
    'it hangs before the middle or beside the window',
  );
  const over = cloth.filter(([, y]) => y > -0.5),
    under = cloth.filter(([, y]) => y < -1.2);
  for (const s of [-1, 1]) {
    const [high, low] = [over, under].map(part =>
      reachOf(
        part.filter(([x]) => x * s > 0),
        0,
      ),
    );
    assert.ok(high > 0.2 && Math.abs(high - low) < 0.05, `${high} under the rod and ${low} at the sill`);
  }
  assert.ok(spanOf(places, 2)[0] > -0.001, `it goes ${spanOf(places, 2)[0]} into the wall`);
});

const furnished = (sleepers, wide, deep, seed, left = 2) =>
  furnishRoom(startRoom('room', { x: 0, z: 0 }), bedroom({ sleepers, seed, left, deep }), {
    ...{ wide, deep, seed },
    doors: [[doorOfBedroom(sleepers, wide), deep / 2]],
  });

test('no two of twenty rooms are lived in alike, and none for that lacks what it needs', () => {
  for (const [sleepers, wide, deep] of [
    [1, 2.8, 3.5],
    [2, 3.4, 4.65],
    [3, 4.35, 4.9],
  ]) {
    // prettier-ignore
    const rooms = Array.from({ length: 20 }, (_, i) => furnished(sleepers, wide, deep, i + 1)),
      told = rooms.map(({ placed }) => placed.map(({ thing }) => thing).join());
    for (const { missing } of rooms) assert.deepEqual(missing, []);
    assert.ok(new Set(told).size > 17, `${new Set(told).size} of 20 differ`);
    for (const thing of ['shoePair', 'armLamp', 'storageBox'])
      assert.ok(told.filter(list => list.includes(thing)).length > 5, `${thing} is in few of the rooms`);
  }
});

test('a place nobody has moved into has nothing of anybody', () => {
  assert.deepEqual(belongings({ left: 0 }), { full: 0, bed: {}, desk: [], wardrobe: [], walls: [], floor: [], rug: null });
  const names = furnished(1, 2.8, 3.5, 4, 0).placed.map(({ thing }) => thing);
  for (const thing of Object.keys(LIVED)) assert.ok(!names.includes(thing), thing);
});

test('washing dries in as many rooms as one says, and in none where it is not to be seen', () => {
  const racks = told =>
    Array.from({ length: 200 }, (_, seed) => bedroom({ ...told, seed })).filter(use => use.some(({ thing }) => thing === 'clothesHorse'))
      .length;
  assert.equal(racks({ dries: 0 }), 0);
  assert.ok(racks({}) > 0 && racks({ dries: 0.5 }) > racks({}));
});
