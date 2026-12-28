import assert from 'node:assert/strict';
import test from 'node:test';
import { gateApproach, townFrame } from '../geometry/towns/town-frame.js';
import { mulberry32 } from '../math/numbers/random.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { followRoutine } from '../motion/crowds/crowd-routine.js';
import { CARAVAN_CAMP_DEFAULTS, caravanCamp, caravanWay, roadsideHerd, walkInFile } from '../motion/herds/caravan-camp.js';
import { headAtHalt } from '../motion/herds/crowd-herd.js';
import { looseHerd, penFlocks } from '../motion/herds/pen-flocks.js';

const south = (along, across) => [across, along];

test('a caravan takes the nearest road away from the town, and goes straight on where there is none', () => {
  const road = [
      [10, -200],
      [10, 0],
      [10, 200],
      [10, 400],
    ],
    start = { from: [0, 40], heading: [0, 1], leaving: [0, -100] };
  assert.deepEqual(caravanWay([road], start), [[0, 40], ...road.slice(1)], 'on from the point nearest it');
  assert.deepEqual(caravanWay([road.toReversed()], start), [[0, 40], ...road.slice(1)], 'whichever way the road is told');
  const open = caravanWay([road.map(([x, z]) => [x + 500, z])], start);
  assert.ok(open.every(([x]) => x === 0) && open.at(-1)[1] > 400, 'a road half a kilometre off is not its road');
});

test('the file keeps its order and its spacing at both halts and is never beyond its reach', () => {
  const options = { count: 5, gap: 4, reach: 240, wait: [60, 90], speed: 1.2 },
    line = [
      [0, 0],
      [0, 90],
      [60, 170],
      [60, 400],
    ],
    file = walkInFile(mulberry32(3), line, options);
  assert.equal(file.length, 5);
  assert.ok(
    file.every(member => Math.abs(member.T - file[0].T) < 1e-6 && Math.abs(member.ph - file[0].ph) < 1e-6),
    'all walk the same time',
  );
  const firsts = file.map(member => member.legs[0].z0);
  assert.deepEqual(firsts, [16, 12, 8, 4, 0], 'the leader furthest out');
  const furthest = file.map(member => Math.max(...member.legs.map(leg => leg.z0)));
  for (let k = 1; k < 5; k++) assert.ok(Math.abs(furthest[k - 1] - furthest[k] - 4) < 1e-9, 'and so at the far halt');
  const walkers = file.map(member => new CrowdFigure(member)),
    spot = {};
  for (let t = 0; t < file[0].T; t += 7)
    for (const walker of walkers) {
      assert.ok(followRoutine(walker, t, spot, headAtHalt));
      assert.ok(spot.x >= -1e-9 && spot.x <= 60 + 1e-9 && spot.z <= 230, 'on the way, short of its reach');
    }
});

test('a herd by the road keeps clear of it, and to its own side where the other is taken', () => {
  const herd = side => roadsideHerd(mulberry32(11), south, { count: [20, 21], side }),
    both = herd(0).map(beast => beast.ax);
  assert.ok(both.some(x => x < 0) && both.some(x => x > 0), 'to both sides');
  assert.ok(
    herd(-1).every(beast => beast.ax < 0),
    'to the one side',
  );
});

test('a camp gives its herd, its file and the spots of its dogs, the same each time', () => {
  const camp = () => caravanCamp(mulberry32(5), { at: south }, { file: { count: 3 }, dogs: [[20, 4, 2, 5]] }),
    { herd, file, dogs } = camp(),
    { along, count } = CARAVAN_CAMP_DEFAULTS.herd;
  assert.ok(herd.list.length >= count[0]);
  assert.deepEqual([herd.x, herd.z], [0, along[0]]);
  assert.equal(file.list.length, 3);
  assert.deepEqual([file.x, file.z], [0, CARAVAN_CAMP_DEFAULTS.file.from]);
  assert.deepEqual(dogs, [[4, 20, 2, 5]]);
  assert.deepEqual(camp(), { herd, file, dogs });
});

test('the ground before a gate runs out from it, its open side away from a compound', () => {
  const plan = { yaw: 0, half: 200, depth: 300, quayHalf: 90, quay: 3, rise: 10, gates: [{ side: 'back', u: 20 }] },
    of = compound => gateApproach(townFrame({ id: 'port', x: 0, z: 0, water: 0, plan: { ...plan, compound } }), plan.gates[0]),
    { at, openSide } = of();
  assert.equal(openSide, 0);
  const [gate, out, beside] = [at(0, 0), at(50, 0), at(0, 5)],
    gap = ([x, z]) => Math.hypot(x - gate[0], z - gate[1]);
  assert.ok(Math.abs(gap(out) - 50) < 1e-9 && Math.abs(gap(beside) - 5) < 1e-9);
  for (const u of [-90, 130]) {
    const walled = of({ u, v: 360 }),
      open = walled.at(60, 30 * walled.openSide),
      shut = walled.at(60, -30 * walled.openSide),
      middle = townFrame({ id: 'port', x: 0, z: 0, water: 0, plan }).world(u, 360),
      off = ([x, z]) => Math.hypot(x - middle[0], z - middle[1]);
    assert.ok(off(open) > off(shut), `the compound at ${u} is on the other side`);
  }
});

test('a loose herd is a pen of beasts at their own spots', () => {
  const spots = [
      [1, 2, 0.5, 0xffffff],
      [-6, 5, 4, 0x302820],
    ],
    pen = looseHerd(spots, { x: 100, z: -50 }, mulberry32(2), { turn: 0.3, size: [0.9, 0.1] });
  assert.deepEqual([pen.x, pen.z], [101, -48]);
  for (const [i, [x, , z, yaw, size, coat]] of pen.animals.entries()) {
    assert.deepEqual([x, z, coat], [100 + spots[i][0], -50 + spots[i][1], spots[i][3]]);
    assert.ok(Math.abs(yaw - spots[i][2]) <= 0.3 && size >= 0.9 && size <= 1);
  }
  assert.equal(penFlocks([pen])[0].list.length, 2);
});
