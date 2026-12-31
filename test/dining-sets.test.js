/** The sets of a dining room, the things that are only found there, and a counter that closes an open front. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { buildCell } from '../geometry/premises/room-faces.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { DOOR_STUFFS } from '../geometry/premises/hung-ways.js';
import { DINING } from '../geometry/props/dining-kinds.js';
import { diningRoom, kitchenBehind, lozenges, seatsRound } from '../geometry/rooms/dining-rooms.js';
import { barLine, fromFront, lampRow, tables, wallBench } from '../geometry/rooms/dining-sets.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

const TOWARDS = ['-z', '+z', '-x', '+x'];

test('the things of a dining room are seen from outside and fit in the room they say they take', () => {
  for (const [name, { takesRoom }] of Object.entries(DINING))
    for (const detail of [0, 1, 2]) {
      const room = startRoom(name, { x: 0, z: 0 }, { surfaces: DOOR_STUFFS, detail }),
        [a, b, c, n] = Array.from({ length: 4 }, () => new Vector3()),
        size = takesRoom({}),
        back = size.back ?? size.deep / 2;
      furnish(room, name, {});
      for (const builder of Object.values(room.B)) {
        if (!builder.count) continue;
        const { attributes, index } = builder.build(),
          { position, normal } = attributes,
          at = i => (index ? index.getX(i) : i);
        for (let i = 0; i < (index?.count ?? position.count); i += 3) {
          [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, at(i + k)));
          for (const v of [a, b, c]) {
            assert.ok(Math.abs(v.x) <= size.wide / 2 + 0.03, `${name} ${v.x}`);
            assert.ok(v.z >= -back - 0.03 && v.z <= size.deep - back + 0.03, `${name} ${v.z}`);
          }
          const face = b.clone().sub(a).cross(c.clone().sub(a));
          if (face.length() < 1e-9) continue;
          n.set(0, 0, 0);
          for (let k = 0; k < 3; k++) n.add(new Vector3().fromBufferAttribute(normal, at(i + k)));
          assert.ok(face.dot(n) > 0, `${name} at ${a.toArray()}`);
        }
      }
    }
});

test('who sits in a round booth looks to its table and has it before them', () => {
  const room = startRoom('booth', { x: 0, z: 0 }, { surfaces: DOOR_STUFFS });
  furnish(room, 'roundBooth', {});
  furnish(room, 'footTable', { wide: 1 });
  assert.ok(room.seats.length >= 5);
  for (const { x, z, yaw } of room.seats) assert.ok(Math.hypot(x + Math.sin(yaw), z + Math.cos(yaw)) < 0.1);
  // one goes in from the front
  assert.ok(room.solid.filter(({ hx }) => hx).every(({ x, z }) => !(Math.abs(x) < 0.4 && z > 0.5)));
});

test('a set told from the front lies the same way in a room that looks any way, and inside it', () => {
  const area = [10, 20, 22, 34],
    rows = [
      ...barLine({ at: [6, 11], long: 6, stools: {}, rack: { y: 4 }, bears: [{ thing: 'cupStacks', along: 1 }] }),
      ...wallBench({ at: [0.4, 5], turn: Math.PI / 2, long: 6, chairs: 2, bears: [{ thing: 'teaGlass', y: 0.74 }] }),
      ...tables({ places: [[7, 4], [8, 7, 0.4]], short: [1], wide: 1.2, deep: 0.8, bears: [[{ thing: 'napkinBox', y: 0.76 }]] }), // prettier-ignore
      ...lampRow({ from: [3, 11], to: [9, 11], y: 4, lamp: { thing: 'shadeLamp' } }),
    ],
    [bar, stools] = rows;
  assert.equal(stools.places.length, 9);
  for (const [x, z, yaw] of stools.places) assert.ok(z < bar.places[0][1] && Math.cos(yaw) < -0.9 && Math.abs(x - 6) < 3);
  assert.equal(
    rows.filter(({ thing }) => thing === 'chair').reduce((sum, { places }) => sum + places.length, 0),
    8 + 7,
  );
  for (const towards of TOWARDS) {
    // an area as broad and as deep, turned with the way in
    const own = towards.endsWith('z') ? area : [10, 20, 24, 32],
      [first] = fromFront({ area: own, towards }, [{ thing: 'stool', places: [[0, 0, 0], [0, 1, 0]] }]), // prettier-ignore
      [[x, z, yaw], [inX, inZ]] = first.places;
    // from the front inwards is the way one goes, and a thing at no turn looks back along it
    const step = [inX - x, inZ - z];
    assert.ok(Math.abs(step[towards.endsWith('x') ? 0 : 1] - (towards.startsWith('-') ? -1 : 1)) < 1e-9, towards);
    assert.ok(Math.abs(Math.sin(yaw) + step[0]) < 1e-9 && Math.abs(Math.cos(yaw) + step[1]) < 1e-9, towards);
    for (const { places } of fromFront({ area: own, towards }, rows))
      for (const [px, pz] of places) assert.ok(px > own[0] && px < own[2] && pz > own[1] && pz < own[3], `${towards} ${px} ${pz}`);
  }
  assert.throws(() => fromFront({ area, towards: 'z' }, rows), RangeError);
});

test('a food counter closes the open front of its shop, looks out of it and leaves a gap to go in by', () => {
  for (const towards of TOWARDS) {
    const isX = towards.endsWith('x'),
      isLow = towards.startsWith('-'), // the shop lies at the lower side of the walk
      far = isLow ? 12 : 0, // the walk's own wall to the street
      door = { at: isX ? [far, 2.5] : [2.5, far], wide: 1.4 },
      parts = [
        { name: 'shop', use: 'foodCounter', towards, sides: { walk: 'open' } },
        { name: 'walk', doors: [door] },
      ],
      plan = {
        name: 'Food',
        outline: isX ? [[0, 0], [0, 5], [12, 5], [12, 0]] : [[0, 0], [0, 12], [5, 12], [5, 0]], // prettier-ignore
        storeys: [{ height: 4, rooms: { cut: isX ? 'x' : 'z', at: [6], parts: isLow ? parts : parts.toReversed() } }],
      },
      house = readBuilding(plan),
      room = house.rooms.find(({ name }) => name === 'shop'),
      { fits, solids } = fitRoom(
        house,
        room,
        buildCell(
          house,
          house.cells.find(({ rooms }) => rooms.includes(room)),
        ).floors.get(room.id),
        { isMarked: true },
      ),
      built = fits.flatMap(({ marks }) => marks.map(({ name }) => name));
    for (const thing of ['plainCounter', 'warmCounter', 'coldCounter', 'till', 'menuBoard', 'busyStove'])
      assert.ok(built.includes(thing), `${towards} ${thing}`);
    // how much of the front stands behind something, a metre and a half deep
    const axis = isX ? 1 : 0,
      spans = solids
        .filter(({ floor, y0, y1, points }) => !floor && y0 < 0.5 && y1 > 0.8 && points.some(point => Math.abs(point[1 - axis] - 6) < 0.5))
        .map(({ points }) => points.map(point => point[axis]));
    const shut = spans.reduce((sum, span) => sum + Math.max(...span) - Math.min(...span), 0);
    assert.ok(shut > 3.6 && shut < 4.4, `${towards} ${shut}`);
  }
});

test('shelves of goods hold as many rows as they have boards, none over the top one', () => {
  const built = thing => {
      const room = startRoom(thing, { x: 0, z: 0 }, { surfaces: DOOR_STUFFS });
      furnish(room, thing, { wide: 2, high: 0.9, shelves: 3, ...(thing === 'goodsShelves' && { goods: 'bottles' }) });
      return room.B.polished?.count ? room.B.polished.build().attributes.position : null;
    },
    goods = built('goodsShelves');
  assert.equal(built('wallShelves'), null);
  const tops = Array.from({ length: goods.count }, (_, i) => goods.getY(i));
  assert.ok(Math.min(...tops) >= 0 && Math.max(...tops) < 1.3);
  assert.ok([0.1, 0.4, 0.7].every(y => tops.some(at => Math.abs(at - y) < 0.2)));
});

test('a restaurant is laid in from its front: seats look to their counter, the kitchen fills its breadth, who serves is inside', () => {
  const grill = { at: [6, 6], radius: 2, turn: 0.5 },
    [{ places }] = seatsRound({ ...grill, arc: 2, many: 5 });
  assert.equal(places.length, 5);
  for (const [u, v, yaw] of places) {
    // a thing at no turn looks back to the front: to a smaller `in`
    assert.ok(Math.hypot(u + Math.sin(yaw) * 2.34 - 6, v - Math.cos(yaw) * 2.34 - 6) < 1e-9);
  }
  assert.equal(seatsRound({ ...grill, many: 1 })[0].places.length, 1);
  const kitchen = kitchenBehind({ at: 15, wide: 12, high: 4 }),
    walls = kitchen.filter(({ thing }) => thing === 'piercedWall').map(({ wide, places: [[u]] }) => [u - wide / 2, u + wide / 2]);
  for (const [from, to] of walls) assert.ok(from >= 0 && to <= 12);
  assert.ok(walls[1][0] - walls[0][1] < 0.1 && walls[1][0] >= walls[0][1] - 1e-9, 'the way in begins where the wall ends');
  const area = [10, 20, 22, 39];
  for (const towards of ['-z', '+z']) {
    const { room, staff } = diningRoom({ area, towards, staff: [1, 3], room: { name: 'grill' } }, kitchen);
    assert.equal(room.name, 'grill');
    for (const [x, z] of [staff, ...room.things.flatMap(row => row.places)])
      assert.ok(x > 10 && x < 22 && z > 20 && z < 39, `${towards} ${x} ${z}`);
  }
  assert.equal(diningRoom({ area, towards: '-z' }, []).staff, null);
});

test('lozenges take turns both ways and none touches the next', () => {
  const of = [{ half: 0.1, colour: 1 }, { half: 0.2, colour: 2 }], // prettier-ignore
    laid = lozenges({ from: [0, 0], every: 0.6, across: 4, along: 3, of });
  assert.equal(laid.length, 12);
  for (const [i, { colour, outline, half }] of laid.entries()) {
    assert.equal(half, undefined);
    if (i % 4 < 3) assert.ok(laid[i + 1].colour !== colour && Math.min(...laid[i + 1].outline.map(([x]) => x)) > Math.max(...outline.map(([x]) => x))); // prettier-ignore
    if (i < 8) assert.notEqual(laid[i + 4].colour, colour);
  }
});
