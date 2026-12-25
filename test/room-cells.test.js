import assert from 'node:assert/strict';
import test from 'node:test';
import { cellAt, cellShell, cellWalls, createCellPlan, createRoomKit, createSpiralWalk } from '../index.js';
import { furnish } from '../geometry/rooms/furnish.js';

// A hall, a flight climbing north out of it to a landing one storey up, and a corridor west off the landing.
const CELLS = [
  { x0: -2, x1: 2, z0: 4, z1: 10, y: 0, top: 4 },
  { x0: -1, x1: 1, z0: -2, z1: 4, y: 0, head: 3, ramp: { along: 'z', from: 4, to: -2, rise: 4.5 } },
  { x0: -1, x1: 1, z0: -4, z1: -2, y: 4.5, top: 8 },
  { x0: -9, x1: -1, z0: -4, z1: -2, y: 4.5, top: 7.5 },
];

test('a plan of boxes gives the floor and ceiling of the cell under a point, and its ramps climb between storeys', () => {
  const plan = createCellPlan(CELLS, { margin: 0.5, outside: -1, low: 2 });
  assert.equal(plan.ground(0, 8), 0);
  assert.equal(plan.ceiling(0, 8), 4);
  assert.equal(plan.ground(0, 1), 2.25); // halfway up the flight
  assert.equal(plan.ceiling(0, 1), 5.25); // its headroom follows the slope
  assert.equal(plan.ground(0, -3), 4.5);
  assert.equal(plan.ground(-6, -3), 4.5);
  assert.equal(plan.ceiling(-6, -3), 7.5);
  assert.equal(plan.headroom(-6, -3), 3);
  // within the margin of a wall the nearest cell holds; beyond the plan, the outside
  assert.equal(plan.ground(-9.3, -3), 4.5);
  assert.equal(plan.ground(-12, -3), -1);
  assert.equal(plan.ceiling(-12, -3), 1);
  // the first cell listed takes a shared edge: the hall's, not the flight's foot
  assert.equal(cellAt(CELLS, 0, 4), CELLS[0]);
});

test('a spiral stair is walked on the turn nearest the feet, level at its foot past the landing and open at its head', () => {
  const walk = createSpiralWalk({ start: 0, rise: 4, turns: 3, underpass: 0.75, open: 0.5 });
  assert.equal(walk.head, 12);
  const at = f => [Math.cos(f * Math.PI * 2) * 1.5, Math.sin(f * Math.PI * 2) * 1.5];
  const [qx, qz] = at(0.25);
  assert.ok(Math.abs(walk.floor(qx, qz, 0) - 1) < 1e-9); // a quarter of the lowest turn
  assert.ok(Math.abs(walk.floor(qx, qz, 4.9) - 5) < 1e-9); // the same bearing one turn up
  assert.ok(Math.abs(walk.overhead(qx, qz, 4.9) - 3.58) < 1e-9); // under the turn above
  const [lx, lz] = at(0.9);
  assert.equal(walk.floor(lx, lz, 0), 0); // the level floor at the foot
  assert.ok(walk.overhead(lx, lz, 0) > 3); // the first turn passes over it
  for (const direction of [1, -1]) {
    let feet = direction > 0 ? 0 : walk.head;
    for (let i = 0; i <= 300; i++) {
      const f = direction > 0 ? i / 100 : (300 - i) / 100;
      const [x, z] = at(f);
      feet = walk.floor(x, z, feet);
      assert.ok(Math.abs(feet - 4 * f) < 1e-6, 'walk the first turn over the entrance in both directions');
    }
  }
  const [hx, hz] = at(0.8);
  assert.ok(Math.abs(walk.floor(hx, hz, 11) - 11.2) < 1e-9); // on the last turn
  assert.ok(Math.abs(walk.overhead(hx, hz, 11) - 3.4) < 1e-9); // open over it to the head and beyond
});

test('a flight laid from an upper floor stands on it, in the batch it is given', () => {
  const kit = createRoomKit(),
    low = kit.startRoom('low', { x: 0, z: 0 }),
    high = kit.startRoom('high', { x: 0, z: 0 });
  const flight = { foot: 0, top: 3, from: -0.6, to: 0.6, rise: 2, steps: 6 };
  kit.stairFlight(low, flight);
  kit.stairFlight(high, { ...flight, base: 4.5, builder: high.B.stone });
  const ys = gb => {
    const { position } = gb.parts(false),
      out = [];
    for (let i = 1; i < position.length; i += 3) out.push(position[i]);
    return out;
  };
  const lowY = ys(low.B.wood),
    highY = ys(high.B.stone);
  assert.equal(ys(high.B.wood).length, 0, 'nothing laid in the default batch');
  assert.equal(highY.length, lowY.length);
  assert.ok(Math.abs(Math.min(...highY) - Math.min(...lowY) - 4.5) < 1e-6, 'raised by its base');
  assert.ok(Math.abs(Math.max(...highY) - Math.max(...lowY) - 4.5) < 1e-6);
});

test('a plan is walled round, open where its cells touch, holed by its doors, with a lintel under a higher ceiling', () => {
  const kit = createRoomKit(),
    R = kit.startRoom('walls', { x: 0, z: 0 }),
    side = { x0: 2.4, x1: 6, z0: 4, z1: 10, y: 0, top: 3, id: 'side' },
    cells = [...CELLS, side];
  cellWalls(R, cells, [{ x: 2.2, z: 7, w: 1, h: 2.1, into: 'side' }], kit.wallRun, { thick: 0.2 });
  const hit = (x, z) =>
    R.solid.some(
      b =>
        Math.abs(b.x - x) <= b.hx * Math.abs(Math.cos(b.rot)) + b.hz * Math.abs(Math.sin(b.rot)) + 0.01 &&
        Math.abs(b.z - z) <= b.hx * Math.abs(Math.sin(b.rot)) + b.hz * Math.abs(Math.cos(b.rot)) + 0.01,
    );
  assert.ok(!hit(0, 4.05), 'the hall opens onto the flight');
  assert.ok(hit(1.6, 3.95), 'but is walled beside it');
  assert.ok(!hit(-1.05, -3), 'the landing opens onto the corridor');
  assert.ok(!hit(2.1, 7) && !hit(2.3, 7), 'the door pierces both partitions');
  assert.ok(hit(2.1, 5) && hit(2.3, 9), 'which stand either side of it');
  assert.ok(hit(-9.1, -3), 'the corridor ends in a wall');
  // the flight's ceiling at the hall's edge is 3, the hall's 4: a lintel fills the metre between
  assert.ok(
    R.wallSpans.some(w => w.y0 === 3 && w.y1 === 4 && w.a[1] === 4),
    'the lintel over the flight',
  );
});

test('a built stair and furnished upper floor use the same plan and stop at a street door', () => {
  const kit = createRoomKit(),
    R = kit.startRoom('stairs', { x: 0, z: 0 }),
    cells = CELLS.map(cell => (cell.ramp ? { ...cell, top: 8 } : cell)),
    shell = cellShell(R, kit, cells, [{ x: 0, z: 10, w: 1.3, h: 2.1, fill: kit.doorLeaf(), stop: true }], {
      floor: { tiles: () => 0x878577 },
    });
  assert.equal(shell.ceiling(0, -2), 3.5);
  assert.equal(shell.ground(0, -2), 4.5);
  assert.equal(shell.cz, 3);
  assert.ok(R.solid.some(b => b.x === 0 && b.z === 10));
  furnish(R, 'table', { x: -5, y: 4.5, z: -3, wide: 1, deep: 0.6, high: 0.75 });
  const shade = R.occluders.at(-1).y;
  assert.ok(shade > 5 && shade <= 5.25);
});

test('the dado rail cannot cross a doorway or an open joint', () => {
  const kit = createRoomKit(),
    R = kit.startRoom('rails', { x: 0, z: 0 });
  cellWalls(R, CELLS.slice(0, 2), [{ x: 0, z: 10, w: 1.4, h: 2.1 }], kit.wallRun, { dado: 1, rail: true, skirt: false });
  // Only the side walls and the far end have rails. Inspect the timber itself, not the collision grid.
  const { position } = R.B.wood.parts(false);
  assert.ok(position.length > 0);
  for (let i = 0; i < position.length; i += 3) {
    const z = position[i + 2];
    if (z > -1.9) assert.ok(Math.min(Math.abs(z - 4), Math.abs(z - 10)) < 1e-5);
  }
});

test('a vertical stack of openings leaves glass clear and solid spandrels between storeys', () => {
  const kit = createRoomKit(),
    R = kit.startRoom('windows', { x: 0, z: 0 });
  const holes = [7, 1, 4].map(sill => ({ x: 0, z: 0, w: 1, h: 2, sill }));
  cellWalls(R, [{ x0: -2, x1: 2, z0: 0, z1: 4, y: 0, top: 10 }], holes, kit.wallRun);
  assert.equal(R.windows.length, 3);
  const spans = R.occluders.filter(b => b.x === 0 && b.z < 0).map(b => [b.y - b.hy, b.y + b.hy]);
  assert.deepEqual(
    spans.sort((a, b) => a[0] - b[0]),
    [
      [0, 1],
      [3, 4],
      [6, 7],
      [9, 10],
    ],
  );
});
