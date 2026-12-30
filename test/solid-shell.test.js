import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createKeepOut } from '../motion/solids/keep-out.js';
import { createPlayer } from '../motion/visitor/player.js';
import { bakeSolidShell, createSolidShell } from '../motion/solids/solid-shell.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createTownSolid } from '../motion/solids/town-solid.js';

// The faces of a box between two corners, looking out.
function boxFaces(x0, y0, z0, x1, y1, z1) {
  const corner = n => [n & 1 ? x1 : x0, n & 2 ? y1 : y0, n & 4 ? z1 : z0];
  return [
    [0, 2, 3, 1],
    [4, 5, 7, 6],
    [0, 4, 6, 2],
    [1, 3, 7, 5],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
  ].flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(corner));
}
const WIDE = 0.9; // metres of the doorway
// A hall of walls 0.6 m thick under a flat roof, 20 by 14 m and 9 high, with one open doorway 2.2 m high in its south wall.
const hall = [
  boxFaces(-10, 0, -7, 10, 9, -6.4),
  boxFaces(-10, 0, -7, -9.4, 9, 7),
  boxFaces(9.4, 0, -7, 10, 9, 7),
  boxFaces(-10, 0, 6.4, -WIDE / 2, 9, 7),
  boxFaces(WIDE / 2, 0, 6.4, 10, 9, 7),
  boxFaces(-WIDE / 2, 2.2, 6.4, WIDE / 2, 9, 7),
  boxFaces(-10, 9, -7, 10, 9.5, 7),
].flat();
const shellOf = (position, options) => createSolidShell(bakeSolidShell({ meshes: [{ position }], ...options }));
const inHall = ({ x, y, z }) => Math.abs(x) < 9.4 && Math.abs(z) < 6.4 && y < 9;

function flierAmong(solid) {
  const spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 900 }),
    flier = createPlayer(spaces, { eye: 1.7, fly: 46, flyFast: 150, solidClearance: 2.5, solidClose: 0.35, solidEase: 6 });
  spaces.solids.add({ ...solid, flightOnly: true });
  flier.input.fly = true;
  return flier;
}

test('the distance is to the nearest face, from either side, and its ends are its reach', () => {
  const box = shellOf(boxFaces(-5, 0, -5, 5, 10, 5));
  assert.ok(Math.abs(box.distance(7, 5, 0) - 2) < 0.02);
  assert.ok(Math.abs(box.distance(4, 5, 0) - 1) < 0.02);
  assert.ok(Math.abs(box.distance(7, 12, 0) - Math.hypot(2, 2)) < 0.02);
  assert.equal(box.distance(40, 5, 0), 6);
});

test('the nearest face is found as a look through all of them finds it', () => {
  const random = mulberry32(5),
    position = [];
  for (let n = 0; n < 300; n++) {
    const at = [0, 1, 2].map(() => random() * 40);
    for (let k = 0; k < 3; k++) position.push(...at.map(v => v + (random() - 0.5) * 14));
  }
  const small = shellOf(position, { square: 3 }),
    whole = shellOf(position, { square: 200 });
  for (let n = 0; n < 500; n++) {
    const at = [0, 1, 2].map(() => random() * 50 - 5);
    assert.ok(Math.abs(small.distance(...at) - whole.distance(...at)) < 0.02);
  }
});

test('a roof is told over a point shut in, of whichever solid, and none in the open', () => {
  const solids = createKeepOut();
  solids.add(shellOf(boxFaces(-5, 0, -5, 5, 10, 5)));
  assert.ok(Math.abs(solids.roofOver(1, 4, 1) - 10) < 0.02);
  assert.equal(solids.roofOver(7, 4, 1), -Infinity);
  assert.equal(solids.roofOver(400, 4, 1), -Infinity);
});

test('shut in is who has a roof and walls about them, not who stands under an arch or an awning', () => {
  const house = shellOf(boxFaces(-5, 0, -5, 5, 10, 5)),
    openBelow = shellOf(
      boxFaces(-5, 0, -5, 5, 10, 5)
        .slice(0, -36)
        .concat(boxFaces(-5, 0, -5, 5, 10, 5).slice(-18)),
    ),
    awning = shellOf([-5, 4, -5, -5, 4, 5, 5, 4, 5, -5, 4, -5, 5, 4, 5, 5, 4, -5]);
  assert.ok(Math.abs(house.shutIn(1, 4, 1) - 10) < 0.02);
  assert.ok(Math.abs(openBelow.shutIn(1, 4, 1) - 10) < 0.02);
  assert.equal(house.shutIn(7, 4, 1), -Infinity);
  assert.equal(house.shutIn(1, 12, 1), -Infinity);
  assert.equal(awning.shutIn(0, 2, 0), -Infinity);
  assert.equal(shellOf(hall).shutIn(0, 2, 0), -Infinity, 'a hall with an inside of its own is a room');
});

test('no flight at any speed goes through a wall or a roof', () => {
  const random = mulberry32(8),
    keepOut = createKeepOut();
  keepOut.add(shellOf(boxFaces(-5, 0, -5, 5, 10, 5)));
  let met = 0;
  for (const speed of [3, 14, 46, 150, 450])
    for (let n = 0; n < 60; n++) {
      const turn = random() * 2 * Math.PI,
        up = random() * 0.9,
        flat = Math.sqrt(1 - up * up),
        way = [flat * Math.cos(turn), -up, flat * Math.sin(turn)],
        aim = [6 * (random() - 0.5), 2 + 7 * random(), 6 * (random() - 0.5)],
        body = { x: aim[0] - way[0] * 30, y: aim[1] - way[1] * 30, z: aim[2] - way[2] * 30, vx: 0, vy: 0, vz: 0 };
      let stopped = false;
      for (let i = 0; i < Math.min(1500, 3600 / speed); i++) {
        const { x, y, z } = body;
        [body.vx, body.vy, body.vz] = way.map(v => v * speed);
        body.x += body.vx / 60;
        body.y += body.vy / 60;
        body.z += body.vz / 60;
        stopped = keepOut.sweep(body, x, y, z, { clearance: 2.5, close: 0.35, ease: 6 }) || stopped;
        assert.ok(!(Math.abs(body.x) < 5 && Math.abs(body.z) < 5 && body.y > 0 && body.y < 10), `within at ${speed} m/s`);
        assert.ok(Math.hypot(body.x - x, body.y - y, body.z - z) < speed / 60 + 0.5, 'no jerk');
      }
      met += stopped;
    }
  assert.ok(met > 290, `${met} met it`);
});

test('a flier goes in at an open doorway of 0.9 m and out again, and by no wall or roof', () => {
  const flier = flierAmong(shellOf(hall)),
    { player, input } = flier;
  for (const [x, z, share, run] of [
    [0, 20, 1, false],
    [0.2, 14, 1, false],
    [-0.25, 30, 1, false],
    [0.3, 12, 0.1, false],
    [0, 30, 1, true],
  ]) {
    flier.place(x, z, 0);
    player.y = 1.72;
    input.forward = share;
    input.run = run;
    let entered = false;
    for (let i = 0; i < 600 && !entered; i++) {
      flier.update(1 / 60);
      entered = inHall(player) && player.z < 4;
    }
    assert.ok(entered, `from ${x}, ${z} at ${share}: ${player.x.toFixed(2)}, ${player.y.toFixed(2)}, ${player.z.toFixed(2)}`);
  }
  input.forward = 1;
  // out by the same door
  player.x = 0;
  player.y = 1.72;
  player.yaw = Math.PI;
  input.run = false;
  for (let i = 0; i < 400 && player.z < 12; i++) flier.update(1 / 60);
  assert.ok(player.z >= 12, `out at ${player.z}`);
  // against the wall beside it, and down on its roof
  for (const [x, y, z, pitch] of [
    [5, 3, 30, 0],
    [3, 30, 0, -1.5],
  ]) {
    flier.place(x, z, 0);
    Object.assign(player, { x, y, z, yaw: 0, pitch });
    for (let i = 0; i < 400; i++) flier.update(1 / 60);
    assert.ok(!inHall(player) || player.y > 9, `kept out at ${x}, ${y}, ${z}`);
  }
});

test('who presses at a wall comes near enough to touch it, and slows on the way', () => {
  const flier = flierAmong(shellOf(boxFaces(-20, 0, -5, 20, 10, 5)));
  flier.place(0, 40, 0);
  Object.assign(flier.player, { y: 4, pitch: 0 });
  flier.input.forward = 1;
  let last = 40;
  for (let i = 0; i < 240; i++) {
    flier.update(1 / 60);
    if (last < 7.5) assert.ok(last - flier.player.z <= 0.75, 'it slows');
    last = flier.player.z;
  }
  assert.ok(last - 5 > 0.3 && last - 5 < 0.5, `${last - 5} m from it`);
});

test('a flier over whom a building is raised, or who is set down in one, is put on its roof', () => {
  const spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 900 }),
    flier = createPlayer(spaces, { eye: 1.7, solidClearance: 2.5, solidClose: 0.35 }),
    house = shellOf(boxFaces(-5, 0, -5, 5, 10, 5));
  flier.input.fly = true;
  flier.place(0, 0, 0);
  flier.player.y = 5;
  flier.update(1 / 60);
  assert.ok(flier.player.y < 6);
  spaces.solids.add(house);
  flier.update(1 / 60);
  assert.ok(flier.player.y > 12 && flier.player.y < 13, `${flier.player.y}`);
  Object.assign(flier.player, { x: 2, y: 3, z: 2 });
  flier.update(1 / 60);
  assert.ok(flier.player.y > 12);
});

test('where the ground rises to meet a roof, a low flier is not lifted into it', () => {
  const spaces = createSpaces({ id: 'hill', flyable: true, ground: (x, z) => Math.max(0, -z) * 0.4, bound: 900 }),
    flier = createPlayer(spaces, { eye: 1.7, solidClearance: 2.5, solidClose: 0.35 }),
    slab = shellOf(boxFaces(-20, 6, -60, 20, 10, -4)); // its underside is 6 m up: the ground meets it 15 m in
  spaces.solids.add(slab);
  flier.input.fly = true;
  flier.place(0, 0, 0);
  flier.input.forward = 1;
  for (let i = 0; i < 300; i++) {
    flier.update(1 / 60);
    const { x, y, z } = flier.player;
    assert.equal(slab.shutIn(x, y, z), -Infinity, `${x}, ${y}, ${z}`);
    assert.ok(slab.distance(x, y, z) > 0.1, `${slab.distance(x, y, z)} m from it`);
  }
  const stopped = flier.player.z;
  flier.input.forward = -1;
  for (let i = 0; i < 60; i++) flier.update(1 / 60);
  assert.ok(flier.player.z > stopped + 5, 'and may turn back');
});

test('a low door is flown through although the ground behind it lies a hand higher', () => {
  const spaces = createSpaces({ id: 'yard', flyable: true, ground: (x, z) => (z < 0 ? 0.06 : 0), bound: 900 }),
    flier = createPlayer(spaces, { eye: 1.7, solidClearance: 2.5, solidClose: 0.35 });
  spaces.solids.add(shellOf(boxFaces(-20, 2.12, -0.2, 20, 6, 0.2)));
  spaces.space.quarters = () => ({ share: 1, dx: 0, dy: 0, dz: 0 });
  flier.input.fly = true;
  flier.place(0, 4, 0);
  Object.assign(flier.player, { y: 1.8, pitch: -0.2 });
  flier.input.forward = 1;
  for (let i = 0; i < 240; i++) flier.update(1 / 60);
  assert.ok(flier.player.z < -2, `${flier.player.z}`);
});

test('the houses of a town are solid from their parts, a square of them at a time', () => {
  const shapes = createUnitShapes(),
    items = { box: [], eaves: [], dome: [] };
  for (let i = 0; i < 40; i++)
    for (let k = 0; k < 40; k++) {
      const x = i * 16 - 320,
        z = k * 16 - 320;
      items.box.push({ x, y: 0, z, sx: 9, sy: 6, sz: 11, ry: 0.3, rx: 0, rz: 0 });
      items.eaves.push({ x, y: 6, z, sx: 10, sy: 3, sz: 12, ry: 0.3, rx: 0, rz: 0 });
    }
  const town = createTownSolid(items, shapes);
  assert.ok(Math.abs(town.shutIn(0, 3, 0) - 9) < 0.05, `${town.shutIn(0, 3, 0)}`);
  assert.equal(town.shutIn(8, 3, 0), -Infinity);
  assert.ok(Math.abs(town.distance(0, 11, 0) - 2) < 0.6);
  assert.equal(town.distance(0, 60, 0), 6);
  // through the lanes and over the roofs, and never through a house
  const flier = flierAmong(town),
    random = mulberry32(3);
  for (let n = 0; n < 40; n++) {
    flier.place(-330, random() * 600 - 300, -Math.PI / 2 + (random() - 0.5));
    Object.assign(flier.player, { y: 2 + random() * 12, pitch: 0 });
    flier.input.forward = 1;
    flier.input.run = n % 2 === 0;
    for (let i = 0; i < 240; i++) {
      flier.update(1 / 60);
      const { x, y, z } = flier.player;
      assert.equal(town.shutIn(x, y, z), -Infinity, `flight ${n} at ${x}, ${y}, ${z}`);
    }
  }
  assert.equal(createTownSolid({ box: [] }, shapes), null);
});
