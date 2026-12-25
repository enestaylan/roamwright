import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { compoundLots, createTownCompounds } from '../geometry/towns/town-compound.js';
import { insideOutline, layTown, outsideOutline } from '../geometry/towns/town-plan.js';
import { townFrame, townMask } from '../geometry/towns/land-town-ground.js';
import { townLots } from '../geometry/towns/town-lots.js';
import { mulberry32 } from '../math/numbers/random.js';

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

// A lot's four corners [u, v], and whether two lots' rectangles overlap by more than `slack` metres (separating axes).
const corners = lot =>
  [-1, 1].flatMap(a =>
    [-1, 1].map(b => [
      lot.u - lot.dv * a * (lot.w / 2) + lot.du * b * (lot.d / 2),
      lot.v + lot.du * a * (lot.w / 2) + lot.dv * b * (lot.d / 2),
    ]),
  );
function overlap(one, other, slack = 0.02) {
  const a = corners(one),
    b = corners(other);
  for (const lot of [one, other])
    for (const [au, av] of [
      [lot.du, lot.dv],
      [-lot.dv, lot.du],
    ]) {
      const on = pts => pts.map(([u, v]) => u * au + v * av),
        pa = on(a),
        pb = on(b);
      if (Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)) <= slack) return false;
    }
  return true;
}

test('a terraced camp lays one curved ring of touching lots, backs on its wall, and leaves its gate clear', () => {
  const terrace = { id: 'terrace', u: 0, v: 70, r: 32, gate: -Math.PI / 2, terrace: true, terraceDepth: 9, wall: 6 },
    laid = layTown({ half: 100, depth: 160, inland: true, town: { ...town, camps: [terrace] } }, mulberry32(4)),
    ring = compoundLots(laid, mulberry32(5));
  assert.ok(ring.length > 12);
  assert.deepEqual(compoundLots(laid, mulberry32(77)), ring, 'a terrace draws nothing from the random stream');
  ring.forEach((lot, i) => {
    assert.equal(lot.d, 9);
    assert.ok(lot.blankBack && lot.terrace);
    const dx = lot.u - terrace.u,
      dv = lot.v - terrace.v;
    assert.ok(Math.abs(lot.du * dx + lot.dv * dv + Math.hypot(dx, dv)) < 1e-9, 'the house faces the hub');
    const reach = Math.max(...corners(lot).map(([u, v]) => Math.hypot(u - terrace.u, v - terrace.v)));
    assert.ok(reach < terrace.r - 0.36 && reach > terrace.r - 0.8, `its back stands on the wall (${reach.toFixed(2)} m)`);
    for (const [u, v] of corners(lot)) {
      const angle = Math.atan2(v - terrace.v, u - terrace.u),
        fromGate = Math.atan2(Math.sin(angle - terrace.gate), Math.cos(angle - terrace.gate)),
        r = Math.hypot(u - terrace.u, v - terrace.v);
      assert.ok(Math.abs(r * Math.sin(fromGate)) > 4.5 - 1e-9 || Math.cos(fromGate) < 0, 'the gate is not built over');
    }
    for (const other of ring.slice(i + 1)) assert.ok(!overlap(lot, other), `lots ${i} and ${ring.indexOf(other)} do not overlap`);
    if (i > 0) {
      // the fronts touch: the nearest corners of two lots in a row meet
      const gapAt = Math.min(...corners(lot).flatMap(([u, v]) => corners(ring[i - 1]).map(([p, q]) => Math.hypot(u - p, v - q))));
      assert.ok(gapAt < 1e-6, `lots ${i - 1} and ${i} touch`);
    }
  });
  // in the town's lots, a terrace lot's sides are its neighbours in the ring
  const lots = townLots(laid, mulberry32(5)),
    built = lots.filter(lot => lot.terrace);
  assert.equal(built.length, ring.length);
  const middle = built[3];
  assert.deepEqual([middle.around[2][1], middle.around[3][1]], [lots.indexOf(built[2]), lots.indexOf(built[4])]);
  assert.equal(built[0].around[2][1] === lots.indexOf(built.at(-1)), false, 'the ring is open at the gate');
});

test('a camp without a terrace lays exactly as before, beside a terraced one', () => {
  const terrace = { id: 'terrace', u: 0, v: 130, r: 22, gate: 0, terrace: true };
  const alone = compoundLots(plan, mulberry32(5)),
    besideBefore = compoundLots({ ...plan, town: { ...plan.town, camps: [terrace, camp] } }, mulberry32(5)),
    besideAfter = compoundLots({ ...plan, town: { ...plan.town, camps: [camp, terrace] } }, mulberry32(5));
  assert.deepEqual(
    besideBefore.filter(lot => lot.camp === camp.id),
    alone,
  );
  assert.deepEqual(
    besideAfter.filter(lot => lot.camp === camp.id),
    alone,
  );
  assert.ok(alone.every(lot => !lot.terrace && !lot.blankBack && !lot.ring));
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
