/** The parts of a washroom, what is told to seats alone, and the padded chair. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { basinRow, closet, cubicles } from '../geometry/props/restroom-parts.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';

const STUFFS = ['iron', 'polished', 'stone', 'wood', 'cloth'];
const build = (part, words) => {
  const into = Object.fromEntries(STUFFS.map(stuff => [stuff, new GB()])),
    joints = part(into, words),
    drawn = Object.values(into).filter(({ count }) => count),
    points = drawn.flatMap(builder => {
      const { array } = builder.build().attributes.position;
      return Array.from({ length: array.length / 3 }, (_, i) => [array[i * 3], array[i * 3 + 1], array[i * 3 + 2]]);
    });
  return { joints, points };
};
const spot = ({ at }) => at.elements.slice(12, 15);

test('every basin has its place before it, on a counter, a column or the wall', () => {
  for (const [stand, basins] of [
    ['counter', 5],
    ['column', 1],
    ['wall', 2],
  ]) {
    const { joints, points } = build(basinRow, { stand, basins, mirror: 0 });
    assert.equal(joints.places.length, basins);
    joints.basins.forEach((basin, i) => {
      const [[bx, , bz], [px, , pz]] = [spot(basin), spot(joints.places[i])];
      assert.ok(Math.abs(bx - px) < 1e-6 && pz - bz > 0.3 && pz - bz < 0.8, `${stand}: one stands before it`);
    });
    const low = Math.min(...points.map(([, y]) => y));
    assert.ok(stand === 'wall' ? low > 0.5 : low < 0.01, `${stand} reaches down to ${low}`);
  }
});

test('nothing of a washroom goes through the wall behind it', () => {
  for (const [part, words, deep] of [
    [basinRow, {}, 0.52],
    [closet, {}, 0.66],
    [closet, { raised: true }, 0.66],
    [closet, { squat: true, cistern: 'high' }, 0.66],
    [cubicles, { ajar: 1 }, 1.5],
  ]) {
    const back = Math.min(...build(part, words).points.map(([, , z]) => z));
    assert.ok(back > -deep / 2 - 0.004, `${part.name} ${JSON.stringify(words)}: ${back}`);
  }
});

test('a closet stands whole in its cubicle, behind a door that is shut', () => {
  const { joints } = build(cubicles, { across: 4, each: 0.85, deep: 1.4, ajar: 0 });
  assert.equal(joints.places.length, 4);
  for (const place of joints.places) {
    const { points } = build(closet, { at: place.at }),
      [x] = spot(place);
    assert.ok(points.every(([px, , pz]) => Math.abs(px - x) < 0.85 / 2 - 0.05 && pz > -0.7 - 0.004 && pz < 0.7 - 0.5));
  }
});

test('seats are told words of their own', () => {
  const use = [{ thing: 'table', along: [0.5, 0.5], seats: ['paddedChair', { wide: 0.7 }], sides: 1 }],
    { placed } = furnishRoom(startRoom('hall', { x: 0, z: 0 }), use, { wide: 5, deep: 4 });
  assert.equal(placed.filter(({ thing }) => thing === 'paddedChair').length, 1, 'broad ones: one goes in where two of the usual do');
});

test('cubicles of any size have closets of the usual one', () => {
  const tall = build((into, words) => buildThing(into, 'cubicles', words), { across: 2, high: 1.7, deep: 1.8, each: 1.1 }).joints.closets;
  assert.equal(tall.length, 2);
  assert.ok(tall.every(({ seat }) => seat.at.elements[13] < 0.5));
});

test('one goes into a cubicle whose door stands open, and not through its walls', () => {
  const room = startRoom('hall', { x: 0, z: 0 });
  furnish(room, 'cubicles', { across: 1, ajar: 1 });
  furnish(room, 'cubicles', { x: 5, across: 1, ajar: 0 });
  const spaces = createSpaces({ id: 'land', bound: 20, ground: () => 0, ceiling: () => 3, waterLevel: -9 }),
    { player, input, place, update } = createPlayer(spaces, { eye: 1.7, radius: 0.3 });
  spaces.addSolids(spaces.worldSpace, room.solid);
  const goes = (x, from, to) => {
    place(x, from, from > to ? 0 : Math.PI);
    input.forward = 1;
    for (let i = 0; i < 120; i++) update(1 / 60);
    return player.z;
  };
  assert.ok(goes(0.02, 2, -2) < 0.4, `in as far as the closet: ${player.z}`);
  assert.ok(goes(0.02, 0.3, 2) > 1, `and out again: ${player.z}`);
  assert.ok(goes(5, 2, -2) > 0.95, `a shut door holds: ${player.z}`);
  assert.ok(goes(0, -2, 2) < -0.95, `and so does the closet from behind: ${player.z}`);
});
