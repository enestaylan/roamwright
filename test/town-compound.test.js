import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder.js';
import { compoundLots, createTownCompounds } from '../geometry/town-compound.js';
import { insideOutline, layTown, outsideOutline } from '../geometry/town-plan.js';
import { townFrame, townMask } from '../geometry/land-town-ground.js';
import { townLots } from '../geometry/town-lots.js';
import { mulberry32 } from '../math/random.js';

const camp = { id: 'round', u: 0, v: 70, r: 25, gate: Math.PI, well: true };
const town = {
  margin: 6,
  kept: [],
  squares: [],
  streets: [],
  districts: [{ id: 'home', u0: -100, u1: 100, v0: 0, v1: 160, lanes: 0, alleys: 0, lane: 4 }],
  camps: [camp],
};
const plan = layTown({ half: 100, depth: 160, inland: true, town }, mulberry32(4));

test('round compounds leave an open hub and gate, and their lots repeat exactly', () => {
  const first = townLots(plan, mulberry32(5)).filter(lot => lot.compound),
    second = compoundLots(plan, mulberry32(5));
  assert.ok(first.length > 5);
  assert.deepEqual(compoundLots(plan, mulberry32(5)), second);
  for (const lot of first) {
    const dx = lot.u - camp.u,
      dv = lot.v - camp.v,
      angle = Math.atan2(dv, dx);
    assert.ok(Math.hypot(dx, dv) < camp.r, 'the house stands inside the perimeter');
    assert.ok(Math.hypot(dx, dv) > camp.r - 12, 'the private hub stays open');
    assert.ok(Math.abs(Math.atan2(Math.sin(angle - camp.gate), Math.cos(angle - camp.gate))) > 0.2, 'the gate is not built over');
    assert.ok(Math.abs(lot.du * dx + lot.dv * dv) > 0.99, 'the house faces the hub');
  }
  assert.ok(!first.some(lot => Math.floor(lot.u) === Math.floor(camp.u) && Math.floor(lot.v) === Math.floor(camp.v)));
});

test('an outline keeps the planner and its house lots inside the wall', () => {
  const outline = [
    { a: [-20, 0], b: [20, 0] },
    { a: [20, 0], b: [20, 60] },
    { a: [20, 60], b: [-20, 60] },
    { a: [-20, 60], b: [-20, 0] },
  ];
  assert.ok(insideOutline({ outline }, 0, 30));
  assert.ok(!insideOutline({ outline }, 30, 30));
  const outlined = layTown({ half: 60, depth: 80, inland: true, town: { ...town, camps: [] }, outline }, mulberry32(8)),
    lots = townLots(outlined, mulberry32(9));
  assert.equal(outlined.at(30, 30), 5, 'outside is reserved ground');
  assert.ok(
    lots.every(lot => insideOutline({ outline }, lot.u, lot.v)),
    'no house escapes the printed wall',
  );
});

test('round compound walls and wells use the town builders and colliders', () => {
  const stone = new GB(),
    solids = [],
    K = { stone, grey: stone, Y: () => 0, solid: (...args) => solids.push(args) };
  createTownCompounds().townCompounds(K, mulberry32(7), plan);
  const parts = stone.parts(true);
  assert.ok(parts.position.length > 1000, 'the perimeter, gate and well are real geometry');
  assert.ok(parts.position.every(Number.isFinite));
  assert.ok(solids.length > 10, 'the perimeter and well have colliders');
  assert.ok(
    solids.some(([, , hx, hz]) => hx === 1.9 && hz === 1.9),
    'the well kerb is solid',
  );
});

test('a walled outline measures the town mask from its wall, not from its rectangle', () => {
  const outline = [
    { a: [-20, 0], b: [20, 0] },
    { a: [20, 0], b: [20, 60] },
    { a: [20, 60], b: [-20, 60] },
    { a: [-20, 60], b: [-20, 0] },
  ];
  assert.equal(outsideOutline({ outline }, 0, 30), 0);
  assert.equal(outsideOutline({ outline }, 50, 30), 30);
  assert.equal(outsideOutline({}, 500, 30), 0, 'a town without an outline has no outside');
  const frame = townFrame({
    id: 'walled',
    plan: { yaw: 0, half: 400, depth: 200, inland: true, gates: [], outline },
    x: 0,
    z: 0,
    water: 0,
  });
  const at = (u, v) => townMask([frame], ...frame.world(u, v));
  assert.equal(at(0, 30), 1, 'inside the wall');
  assert.equal(at(70, 30), 1, 'within 60 m of the wall');
  assert.ok(at(170, 30) > 0 && at(170, 30) < 1, 'fading out beyond it');
  assert.equal(at(-300, 30), 0, "nor 280 m beyond it, though inside the plan's rectangle");
});
