import assert from 'node:assert/strict';
import { test } from 'node:test';
import { standTurned } from '../geometry/builder/city-frame.js';
import { softBox } from '../geometry/builder/city-soft.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildClubStand } from '../geometry/towns/club-stand.js';
import { boxesOf, roundPlacesOf } from '../geometry/towns/fitting-room.js';
import { BICYCLES, PARKED_CYCLES, atCycleLock, layBicycle } from '../geometry/towns/parked-cycles.js';
import { layPrint } from '../geometry/towns/printed-face.js';
import { hangMastBanners, fitMastAntenna } from '../geometry/towns/mast-fittings.js';
import { SERVICE_THINGS } from '../geometry/towns/service-things.js';
import { STAND_PARTS } from '../geometry/towns/stand-parts.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { WALL_MACHINES } from '../geometry/towns/wall-machines.js';

const FRAME = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };

function sizeOf(build) {
  const faces = new CityFaces();
  faces.place(FRAME);
  build(faces);
  const { position, normal, faces: count } = faces.parts(),
    span = axis => {
      const values = position.filter((_, i) => i % 3 === axis);
      return [Math.min(...values), Math.max(...values)];
    },
    [x, y, z] = [0, 1, 2].map(span);
  assert.ok(position.every(Number.isFinite));
  return { position, normal, count, x, y, z, long: x[1] - x[0], deep: z[1] - z[0] };
}
const thing = row => sizeOf(faces => buildFitting(faces, { ...FRAME, pick: 0.37, ...row }));

test('every one of them stands on the ground, and each of its faces looks some way', () => {
  for (const kind of [PARKED_CYCLES, STAND_PARTS, SERVICE_THINGS, WALL_MACHINES].flatMap(Object.keys)) {
    const { y, normal, count } = thing({ kind, parked: 1 });
    assert.ok(count > 20 && y[0] > -0.02 && y[0] < 0.03, `${kind} begins at ${y[0]} m`);
    for (let i = 0; i < normal.length; i += 4)
      assert.ok(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) > 100, `${kind}: a face that looks nowhere`);
  }
});

test('what is built in a frame of its own is turned about its own middle, and the frame is as before', () => {
  const faces = new CityFaces();
  faces.place({ ...FRAME, x: 10 });
  standTurned(faces, { u: 2, out: 1, turn: Math.PI / 2 }, () =>
    faces.point(0, 0, 1).forEach((n, i) => assert.ok(Math.abs(n - [13, 0, 1][i]) < 1e-9)),
  );
  assert.deepEqual(faces.point(0, 0, 0), [10, 0, 0]);
});

test('a soft box is as large as it is told and looks outwards all round', () => {
  const { x, y, z, position, normal } = sizeOf(faces => softBox(faces, { wide: 2, deep: 1, from: 0.2, to: 1, round: 0.1 }));
  for (const [got, told] of [[x, [-1, 1]], [y, [0.2, 1]], [z, [-0.5, 0.5]]]) got.forEach((n, i) => assert.ok(Math.abs(n - told[i]) < 1e-6)); // prettier-ignore
  for (let i = 0; i < position.length / 3; i++)
    assert.ok(position[i * 3] * normal[i * 4] >= 0 && position[i * 3 + 2] * normal[i * 4 + 2] >= 0 && normal[i * 4 + 1] >= 0);
});

test('a bicycle is as long as its form says, and one leans the way it is told', () => {
  for (const [name, form] of Object.entries(BICYCLES)) {
    const { long, y } = sizeOf(faces => layBicycle(faces, form)),
      { base = 1.06, wheel = 0.345 } = form;
    assert.ok(long > base + wheel * 1.8 && long < 2 && y[1] < 1.2, `${name} is ${long} m long and ${y[1]} m high`);
  }
  const [left, right] = [0.4, -0.4].map(lean => sizeOf(faces => layBicycle(faces, { lean, steer: 0, stand: false })));
  assert.ok(left.z[0] < right.z[0] && left.z[1] < right.z[1]);
  assert.throws(() => layBicycle(new CityFaces(), { bars: 'antlers' }), /no bars "antlers"/);
  assert.throws(() => thing({ kind: 'bicycle', form: 'tandem' }), /No bicycle "tandem"/);
});

test('stands have as many bicycles as are told', () => {
  const [none, some, all] = [0, 0.5, 1].map(parked => thing({ kind: 'bicycles', count: 6, parked }).count);
  assert.ok(none < some && some < all);
  assert.ok(thing({ kind: 'bicycles', count: 6, parked: 1, plain: true }).count < all * 0.75);
});

test('a print lies over its sheet, layer over layer, and its words fit', () => {
  const { x, z } = sizeOf(faces =>
    layPrint(faces, { bands: [{ from: 0, to: 0.3, colour: 0 }], words: [{ text: 'A LONG NAME OF A SOCIETY', at: 0.5, high: 1 }] }, { wide: 1, high: 1 }),
  ); // prettier-ignore
  assert.ok(x[0] >= -0.5 && x[1] <= 0.5 && z[0] === 0 && z[1] > 0 && z[1] < 0.02);
  // on a hollow cloth all of it keeps to the cloth
  const bent = sizeOf(faces =>
    layPrint(faces, { words: [{ text: 'SPRING', at: 0.4, high: 0.4 }] }, { wide: 4, high: 1, pieces: [12, 3], at: (u, v) => [u, v, 0.2 * Math.cos(u)] }),
  ); // prettier-ignore
  assert.ok(bent.z[1] < 0.2 + 0.03);
});

test('a club stand has a name, chairs for who keeps it and places before it for who asks', () => {
  const faces = new CityFaces(),
    at = { x: 5, z: 7, turn: Math.PI / 2 },
    { keepers, visitors, size } = buildClubStand(faces, { name: 'CHESS SOCIETY', chairs: 2, tent: {}, rollUps: [{}, {}] }, at);
  assert.equal(keepers.filter(({ seated }) => seated).length, 2);
  // it looks to the east: who asks stands there, who sits behind it
  assert.ok(visitors.every(place => place.x > at.x + 0.8) && keepers.slice(0, 2).every(place => place.x < at.x));
  assert.ok(size[0] > 3 && faces.faces > 800);
  assert.throws(() => thing({ kind: 'marketTent', walls: ['north'] }), /no wall "north"/);
});

test('mast fittings face traffic both ways with upright print clear of the pole and a cover below the lights', () => {
  const post = { ...FRAME, y: 2, up: 11 },
    words = [{ text: '50%', at: 0.5, high: 0.36, upward: true }],
    pair = sizeOf(faces => {
      const solid = hangMastBanners(faces, post, { left: { words }, right: {}, foot: 2, wide: 1, high: 2.6 });
      assert.ok(solid.y0 < 4 && solid.y1 > 6.6);
      assert.ok(solid.points.every(([x, z]) => Math.abs(x) < 0.06 && Math.abs(z) > 1.16));
    });
  // The printed side is the driver's left in each direction. The ink stands off the bowed ground.
  for (const way of [-1, 1]) {
    const ink = [];
    for (let i = 0; i < pair.position.length; i += 3) {
      const [x, y, z] = pair.position.subarray(i, i + 3);
      if (way * z > 0.2 && y > 4.1 && y < 6.5 && way * x > way * 0.028 * Math.sin((Math.PI * (y - 4)) / 2.6) + 0.01) {
        assert.ok(pair.normal[(i / 3) * 4] * way > 110);
        ink.push(y);
      }
    }
    assert.ok(Math.max(...ink) - Math.min(...ink) > 0.8);
  }
  const cover = sizeOf(faces => {
    const { y0, y1 } = fitMastAntenna(faces, post, { high: 2, drop: 1 });
    assert.deepEqual([y0, y1], [10, 12]);
  });
  assert.equal(cover.y[1], 12);
  assert.ok(cover.long > 1.15 && cover.deep > 1.15);
});

test('the outer lock reserves a bicycle even in an otherwise empty rack, with its rider clear of the row', () => {
  const rack = { kind: 'bicycles', x: 7, z: 4, ax: 0, az: -1, count: 3, apart: 1.2, parked: 0 };
  assert.equal(atCycleLock(rack), null);
  rack.lock = true;
  assert.equal(atCycleLock({ ...rack, count: 0 }), null);
  const { x, z, yaw } = atCycleLock(rack);
  assert.equal(x, 7);
  assert.ok(Math.abs(z - 2.16) < 1e-6 && Math.abs(yaw) < 1e-6);
  for (const plain of [true, false]) {
    const occupied = thing({ ...rack, plain }),
      empty = thing({ ...rack, plain, lock: false });
    assert.ok(occupied.count > empty.count + 100);
    if (!plain)
      assert.ok(
        occupied.position.some(
          (v, i, a) => i % 3 === 2 && Math.abs(v - z - 0.42) < 0.03 && a[i - 1] > 0.84 && Math.abs(a[i - 2] - x) < 0.05,
        ),
      );
  }
});

test('a bicycle rack keeps both wheels clear of walkers and leaves room to unlock the last bicycle', () => {
  for (const count of [1, 3, 4, 5, 8])
    for (const apart of [0.85, 1.2]) {
      const row = { kind: 'bicycles', x: 7, z: 4, ax: 0.8, az: -0.6, count, apart, lock: true },
        rider = atCycleLock(row),
        blocks = roundPlacesOf(row),
        [a, , , b] = boxesOf(row)[0].points;
      assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - ((count - 1) * apart + 0.85)) < 1e-6);
      assert.ok(blocks.every(({ x, z, r }) => Math.hypot(x - rider.x, z - rider.z) > r));
      for (const side of [-1, 1]) {
        const along = ((count - 1) * apart) / 2,
          wheel = 0.65 * side;
        assert.ok(
          blocks.some(
            ({ x, z, r }) => Math.hypot(x - row.x - along * row.ax + wheel * row.az, z - row.z - along * row.az - wheel * row.ax) < r,
          ),
        );
      }
    }
});

test('the corners of a locked rack keep walkers out while the rider can stand at its lock', () => {
  for (const count of [1, 4, 5]) {
    const rack = { kind: 'bicycles', x: 7, z: 4, ax: 0.6, az: -0.8, count, lock: true },
      circles = roundPlacesOf(rack),
      rider = atCycleLock(rack);
    assert.ok(circles.every(({ x, z, r }) => Math.hypot(x - rider.x, z - rider.z) > r));
    for (const [a, b] of boxesOf(rack)[0].points) assert.ok(circles.some(({ x, z, r }) => Math.hypot(x - a, z - b) < r - 0.1));
  }
});
