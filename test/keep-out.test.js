import assert from 'node:assert/strict';
import { test } from 'node:test';
import { columnRock, joinRocks, jointedEnds } from '../geometry/land/column-rock.js';
import { brokenRock, restStones, STONE_NUMBERS } from '../geometry/stones/broken-rock.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createKeepOut } from '../motion/solids/keep-out.js';
import { createPlayer } from '../motion/visitor/player.js';
import { addRounds, bakeSolidField, createSolidField, solidBox, solidPrism, solidRound } from '../motion/solids/solid-field.js';
import { createSpaces } from '../motion/solids/spaces.js';

const ellipsoid = (x, y, z) => Math.hypot(x / 40, y / 60, z / 30) < 1;
function crag() {
  return columnRock({
    area: { x0: -44, x1: 44, z0: -34, z1: 34 },
    y0: -64,
    y1: 64,
    within: ellipsoid,
    spacing: 4,
    ends: jointedEnds({ ledge: 6, bundle: 12, uneven: 1, seed: 3 }),
    random: mulberry32(4),
  });
}
// Edges with no neighbour, over triangles whose corners are laid as given.
function openEdges(position) {
  const count = new Map(),
    name = i => `${position[i].toFixed(3)},${position[i + 1].toFixed(3)},${position[i + 2].toFixed(3)}`;
  for (let t = 0; t < position.length; t += 9) {
    const corner = [name(t), name(t + 3), name(t + 6)];
    for (let k = 0; k < 3; k++) {
      const a = corner[k],
        b = corner[(k + 1) % 3];
      if (a === b) continue;
      const [key, turn] = a < b ? [`${a}|${b}`, 1] : [`${b}|${a}`, -1];
      count.set(key, (count.get(key) ?? 0) + turn);
    }
  }
  return [...count.values()].filter(Boolean).length;
}

test('a rock of columns has no open edge', () => {
  const rock = crag();
  assert.ok(rock.position.length > 9 * 2000);
  assert.equal(openEdges(rock.position), 0);
});

test('a broken stone is closed, and stones come to rest on the ground, never in the air', () => {
  const random = mulberry32(2);
  for (let i = 0; i < 20; i++) assert.equal(openEdges(brokenRock(random).position), 0);
  const laid = restStones({
    places: [{ x: 0, y: 1, z: 0, reach: 6, most: 3, count: 80 }],
    groundAt: x => (x > 4 ? -20 : 1 + x * 0.1),
    kinds: 3,
    random,
  });
  let stones = 0;
  for (const list of laid)
    for (let i = 0; i < list.length; i += STONE_NUMBERS) {
      const [x, y, , size] = list.subarray(i, i + STONE_NUMBERS);
      stones++;
      assert.ok(x < 6, 'none lies over the drop');
      assert.ok(y - size < 6 && y > -1, `at ${y}`);
      assert.ok(Math.abs(Math.hypot(...list.subarray(i + 4, i + 8)) - 1) < 1e-5);
    }
  assert.ok(stones > 20);
});

test('a baked field tells within from without, and how far', () => {
  const field = createSolidField(bakeSolidField({ position: crag().position, cell: 2 }));
  assert.ok(field.distance(0, 0, 0) < -15);
  assert.ok(Math.abs(field.distance(80, 0, 0) - 40) < 4);
  // a splinter thinner than a cell is kept out of too
  const splinter = [];
  const prism = [
    [0, 0],
    [0.4, 0],
    [0.2, 0.3],
  ];
  for (let i = 0; i < 3; i++) {
    const [ax, az] = prism[i],
      [bx, bz] = prism[(i + 1) % 3];
    splinter.push(ax, 0, az, ax, 20, az, bx, 20, bz, ax, 0, az, bx, 20, bz, bx, 0, bz);
  }
  splinter.push(0, 20, 0, 0.2, 20, 0.3, 0.4, 20, 0, 0, 0, 0, 0.4, 0, 0, 0.2, 0, 0.3);
  const thin = createSolidField(bakeSolidField({ position: splinter, cell: 2.5 }));
  assert.ok(thin.distance(0.2, 10, 0.1) < 2);
  const off = thin.distance(6, 10, 0.1);
  assert.ok(off > 4 && off < 5.9, `${off}`);
});

test('round stones are added to a baked grid', () => {
  const grid = bakeSolidField({ position: crag().position, cell: 2 }),
    field = createSolidField(grid),
    { x, y, z, r } = field.bounds,
    at = [x + r * 0.5, y + 4, z],
    before = field.distance(...at);
  addRounds(grid, [...at, Math.max(0, before) + 3]);
  assert.ok(Math.abs(field.distance(...at) + Math.max(0, before) + 3) < 1.5);
});

test('towers and walls are solids from their numbers alone', () => {
  const tower = solidRound({ x: 5, z: 0, r: 4, top: 2, y0: 0, y1: 20 }),
    wall = solidBox({ x: 0, z: 0, hx: 10, hz: 1, angle: Math.PI / 2, y0: 0, y1: 8 });
  assert.ok(tower.distance(5, 10, 0) < 0 && tower.distance(5, 26, 0) === 6);
  assert.ok(Math.abs(tower.distance(8.9, 0, 0)) < 0.2 && tower.distance(8.9, 20, 0) > 1);
  assert.ok(wall.distance(0, 4, 9) < 0 && Math.abs(wall.distance(3, 4, 0) - 2) < 1e-9);
});

test('a house by its footprint stops a flyer at its walls, its roof and in the notch of its plan', () => {
  // an L: the corner past (4, 4) is open
  const points = [
      [0, 0],
      [10, 0],
      [10, 4],
      [4, 4],
      [4, 10],
      [0, 10],
    ],
    house = solidPrism({ points, y0: 0, y1: 12 }),
    turned = solidPrism({ points: points.toReversed(), y0: 0, y1: 12 }),
    keepOut = createKeepOut();
  assert.equal(house.distance(2, 6, 2), -2);
  assert.equal(house.distance(7, 6, 7), 3);
  assert.equal(house.distance(2, 15, 2), 3);
  assert.equal(turned.distance(2, 6, 2), -2);
  assert.equal(house.shutIn(2, 6, 2), 12);
  assert.equal(house.shutIn(7, 6, 7), -Infinity);
  keepOut.add(house);
  const flyer = { x: 2, y: 6, z: -30, vx: 0, vy: 0, vz: 40 };
  keepOut.sweep(flyer, 2, 6, -30, { clearance: 1 });
  flyer.z = 30;
  keepOut.sweep(flyer, 2, 6, -30, { clearance: 1 });
  assert.ok(flyer.z < 0 && flyer.z > -3, `stopped before the wall, at ${flyer.z}`);
});

test('a solid that only stops who flies is not there for a walker', () => {
  const keepOut = createKeepOut();
  keepOut.add({ ...solidBox({ x: 0, z: 0, hx: 4, hz: 4, y0: 0, y1: 20 }), flightOnly: true });
  assert.ok(keepOut.distance(0, 5, 0) < -3);
  assert.equal(keepOut.distance(0, 5, 0, 0, true), Infinity);
});

test('nothing flies into a solid that hangs, turns and leans, at walking pace or at full speed', () => {
  const random = mulberry32(11),
    field = createSolidField(bakeSolidField({ position: crag().position, cell: 2 })),
    pose = { position: { x: 200, y: 90, z: -40 }, quaternion: { x: 0.05, y: 0.6, z: -0.03, w: Math.sqrt(1 - 0.36 - 0.0034) } },
    keepOut = createKeepOut();
  keepOut.add({ ...field, pose });
  const clearance = 2;
  let met = 0;
  for (const speed of [4.5, 46, 150, 450])
    for (let n = 0; n < 125; n++) {
      const a = random() * 2 * Math.PI,
        up = 2 * random() - 1,
        flat = Math.sqrt(1 - up * up),
        dir = [flat * Math.cos(a), up, flat * Math.sin(a)],
        aim = [200 + 30 * (random() - 0.5), 90 + 60 * (random() - 0.5), -40 + 30 * (random() - 0.5)],
        off = speed < 10 ? 75 : 200,
        body = { x: aim[0] - dir[0] * off, y: aim[1] - dir[1] * off, z: aim[2] - dir[2] * off, vx: 0, vy: 0, vz: 0 },
        steps = Math.min(900, (2 * off) / (speed / 60));
      let stopped = false;
      for (let i = 0; i < steps; i++) {
        const { x, y, z } = body;
        [body.vx, body.vy, body.vz] = dir.map(v => v * speed);
        body.x += body.vx / 60;
        body.y += body.vy / 60;
        body.z += body.vz / 60;
        stopped = keepOut.sweep(body, x, y, z, { clearance }) || stopped;
        assert.ok(keepOut.distance(body.x, body.y, body.z, 99) > clearance * 0.3);
        assert.ok(Math.hypot(body.x - x, body.y - y, body.z - z) < speed / 60 + clearance, 'no jerk');
      }
      met += stopped;
    }
  assert.ok(met > 450, `${met} flights met the rock`);
});

test('a cleft too narrow for a body lets it in no nearer than it may come, and lets it go again', () => {
  const keepOut = createKeepOut();
  for (const side of [-1, 1]) keepOut.add(solidBox({ x: side * 10.6, z: 0, hx: 10, hz: 20, y0: -20, y1: 20 }));
  const body = { x: 0.3, y: 0, z: 40, vx: 0, vy: 0, vz: 0 },
    clearance = 2.5;
  for (let i = 0; i < 300; i++) {
    const { x, y, z } = body;
    body.vz = i < 200 ? -100 : 20;
    body.z += body.vz / 60;
    keepOut.sweep(body, x, y, z, { clearance });
    assert.ok(keepOut.distance(body.x, body.y, body.z, 100) > 0.35 * clearance - 1e-3, `at step ${i}, ${body.z}`);
  }
  assert.ok(body.z > 40);
});

test('whoever is put at a face, or within, gets away', () => {
  const random = mulberry32(12),
    { position, normal } = crag(),
    field = createSolidField(bakeSolidField({ position, cell: 2 })),
    keepOut = createKeepOut();
  keepOut.add(field);
  for (let n = 0; n < 300; n++) {
    const t = Math.floor((random() * position.length) / 9),
      out = [0, 1, 2].map(k => normal[t * 12 + k] / 127),
      side = n % 3 === 0 ? -2 : 0.2,
      at = [0, 1, 2].map(k => (position[t * 9 + k] + position[t * 9 + 3 + k] + position[t * 9 + 6 + k]) / 3 + out[k] * side),
      body = { x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0 },
      long = Math.hypot(at[0], at[2]) || 1;
    for (let i = 0; i < 300 && field.distance(body.x, body.y, body.z) < 10; i++) {
      const { x, y, z } = body;
      body.x += (at[0] / long) * 0.5;
      body.z += (at[2] / long) * 0.5;
      keepOut.sweep(body, x, y, z, { clearance: 2 });
    }
    assert.ok(field.distance(body.x, body.y, body.z) >= 10, `free from ${at}`);
  }
});

test('a player at full speed is stopped by a solid of the space and slides on; one that is away is flown through', () => {
  const spaces = createSpaces({ id: 'sky', flyable: true, ground: () => 0, bound: 900 }),
    player = createPlayer(spaces, { solidClearance: 2 });
  let standing = true;
  const remove = spaces.solids.add({ ...solidRound({ x: 0, z: -100, r: 20, y0: 0, y1: 200 }), active: () => standing });
  const fly = () => {
    player.input.fly = true;
    player.place(3, 0, 0);
    player.player.y = 60;
    player.input.forward = 1;
    player.input.run = true;
    let nearest = Infinity;
    for (let i = 0; i < 900; i++) {
      player.update(1 / 60);
      nearest = Math.min(nearest, Math.hypot(player.player.x, player.player.z + 100));
    }
    return nearest;
  };
  assert.ok(fly() > 21);
  assert.ok(player.player.z < -100, 'carried round it');
  standing = false;
  assert.ok(fly() < 5);
  standing = true;
  remove();
  assert.equal(spaces.solids.solids.length, 0);
});

test('rocks run into one another are joined: what lies deep within is dropped', () => {
  const rock = crag(),
    whole = createSolidField(bakeSolidField({ position: rock.position, cell: 2 })),
    joined = joinRocks([rock, rock], whole.distance);
  assert.ok(joined.position.length <= rock.position.length * 2);
  assert.equal(joined.normal.length, (joined.position.length / 3) * 4);
});

test('among a town of solids the one that is near is found, whether it stands, moves, is wide or was taken away', () => {
  const solids = createKeepOut(),
    ball = (x, z, r, more = {}) => ({
      distance: (px, py, pz) => Math.hypot(px - x, py, pz - z) - r,
      bounds: { x, y: 0, z, r },
      grain: 0.1,
      ...more,
    }),
    ship = { position: { x: 300, y: 0, z: 0 }, quaternion: { x: 0, y: 0, z: 0, w: 1 } };
  let asked = 0;
  for (let i = 0; i < 900; i++) {
    const house = ball((i % 30) * 60 - 900, Math.floor(i / 30) * 60 - 900, 10);
    solids.add({ ...house, get bounds() { asked++; return house.bounds; } }); // prettier-ignore
  }
  const takeAway = solids.add(ball(30, 30, 5));
  solids.add(ball(4000, 0, 1000));
  solids.add(ball(0, 0, 4, { pose: ship }));
  asked = 0;
  assert.equal(solids.distance(30, 0, 30, 4), -5);
  assert.ok(asked < 40, `${asked} of 900 houses were asked`);
  takeAway();
  takeAway();
  assert.equal(solids.distance(30, 0, 30, 4), Infinity);
  assert.equal(solids.distance(2995, 0, 0, 24), 5);
  assert.equal(solids.distance(300, 0, 30, 30), 20, 'the house it lies at is nearer than the ship');
  ship.position.x = -2000;
  assert.equal(solids.distance(-2000, 0, 6, 4), 2);
  assert.equal(solids.distance(-2000, 0, 6, 9000), 2);
});
