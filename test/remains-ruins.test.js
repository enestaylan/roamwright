/** Bones, graves, broken walls, columns, round benches, hewn halls and clefts: where they lie, what they keep open and what they give back. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { rockCleft } from '../geometry/land/rock-cleft.js';
import { standing } from '../geometry/props/craft.js';
import { graveMound } from '../geometry/props/grave-parts.js';
import { ringSeat } from '../geometry/props/ring-seat.js';
import { brokenColumn } from '../geometry/props/column-ruins.js';
import { brokenWall, houseShell } from '../geometry/props/ruin-parts.js';
import { boneBetween, ribcage } from '../geometry/props/skeleton-parts.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { hewnHall } from '../geometry/rooms/hewn-hall.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { stoneShape } from '../geometry/stones/stones.js';

function made(write) {
  const into = new GB(),
    joints = write(into),
    { position, index } = into.parts(false),
    spots = [],
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  position.forEach((value, i) => {
    assert.ok(Number.isFinite(value));
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
    if (i % 3 === 0) spots.push([value, position[i + 1], position[i + 2]]);
  });
  return { joints, spots, low, high, index };
}
const near = (value, wanted, off, what) => assert.ok(Math.abs(value - wanted) <= off, `${what}: ${value}, not ${wanted}`),
  placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at);

// What of a wall's face stands over each place along it: how high its stones go, and whether one hangs over nothing.
function heightsOf({ spots, index }) {
  const front = [];
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]].map(at => spots[at]);
    if (corners.every(([, , z]) => Math.abs(z) < 0.4)) front.push(corners);
  }
  const over = ([[ax, ay], [bx, by], [cx, cy]], x, y) => {
    const turns = [(bx - ax) * (y - ay) - (by - ay) * (x - ax), (cx - bx) * (y - by) - (cy - by) * (x - bx), (ax - cx) * (y - cy) - (ay - cy) * (x - cx)]; // prettier-ignore
    return turns.every(turn => turn >= 0) || turns.every(turn => turn <= 0);
  };
  return Array.from({ length: 24 }, (_, i) => {
    const x = -3.85 + (i / 23) * 7.7,
      there = Array.from({ length: 64 }, (_, k) => front.some(corners => over(corners, x, 0.03 + k * 0.05)));
    let gap = 0,
      hollow = 0;
    const top = there.lastIndexOf(true);
    for (let k = 0; k < top; k++) hollow = Math.max(hollow, (gap = there[k] ? 0 : gap + 0.05));
    return { x, top: (top + 1) * 0.05, hollow };
  });
}

test('a skull and a cage of ribs lie on the ground however they are turned', () => {
  for (const tipped of [0, 0.7, 1.5, 2.6])
    near(made(into => buildThing(into, 'skull', { tipped })).low[1], 0, 1e-6, `a skull tipped ${tipped}`);
  for (const horns of [0, 0.5]) near(made(into => buildThing(into, 'beastSkull', { horns })).low[1], 0, 1e-6, `horns of ${horns}`);
});

test('a bone from one point to another reaches both', () => {
  const from = [0.2, 0.4, -0.1],
    to = [0.9, 1.3, 0.5],
    { spots } = made(into => boneBetween(into, from, to, { thick: 0.05 })),
    reach = end => Math.min(...spots.map(spot => Math.hypot(...end.map((value, k) => value - spot[k]))));
  assert.ok(reach(from) < 0.08 && reach(to) < 0.08);
});

test('the skull of a carcass lies at the end of its neck', () => {
  const { joints } = made(into => ribcage(into, { long: 1.2, wide: 0.6 }));
  assert.ok(placeOf(joints.neck).x > 0.4, 'the head is to +x');
});

test('a wall keeps its openings, lies on its foundation and is lower the more of it has fallen', () => {
  const told = { long: 8, high: 3.2, seed: 5, openings: [[3, 4.4, 0, 2.2]] },
    whole = made(into => brokenWall(into, { ...told, fallen: 0 })),
    ruined = made(into => brokenWall(into, { ...told, fallen: 0.9 }));
  near(whole.high[1], 3.2, 0.12, 'a wall that has not fallen');
  const share = wall => heightsOf(wall).reduce((sum, { top }) => sum + top, 0) / heightsOf(wall).length / 3.2;
  assert.ok(share(whole) > 0.95 && share(ruined) < 0.6, `${share(whole)} and ${share(ruined)}`);
  // from its left end, which is at -4
  for (const [x, y] of whole.spots)
    assert.ok(!(x > -0.9 && x < 0.3 && y > 0.1 && y < 2.1), `something stands in the doorway at ${x}, ${y}`);
  assert.ok(whole.low[1] < -0.1, 'its foot goes into the ground');
});

test('no stone of a broken wall hangs: under each there is another, or the ground', () => {
  for (const seed of [3, 11, 24]) {
    const wall = made(into => brokenWall(into, { long: 8, high: 3, fallen: 0.6, litter: 0, seed }));
    for (const { x, hollow } of heightsOf(wall)) assert.ok(hollow < 0.2, `a gap of ${hollow} at ${x} of wall ${seed}`);
  }
});

test('the walls of a house say where a walker stops, and leave him its door', () => {
  const { joints } = made(into => houseShell(into, { wide: 8, deep: 6, high: 3 }));
  assert.ok(joints.solids.length >= 5, 'four walls, one of them in two for the door');
});

test('a shell nobody walks into is dark inside as far up as it is told', () => {
  // the corners of the dark, half a hand inside the walls
  const top = gloom =>
    made(into => houseShell(into, { wide: 8, deep: 6, high: 9, thick: 0.5, door: 0, gloom })).spots.filter(
      ([x, y, z]) => Math.abs(Math.abs(x) - 3.45) < 1e-4 && Math.abs(Math.abs(z) - 2.45) < 1e-4 && Math.abs(y - 4.5) < 1e-4,
    ).length;
  assert.equal(top(0), 0);
  assert.ok(top(0.5) >= 4);
});

test('a column snaps where it is told, and goes into the ground as far', () => {
  const { low, high } = made(into => brokenColumn(into, { high: 3, wide: 0.8, founded: 0.5 }));
  near(low[1], -0.5, 1e-6, 'its foot');
  assert.ok(high[1] > 2 && high[1] < 3.6);
});

test('a grave has a head and a foot, its length apart', () => {
  const { joints } = made(into => graveMound(into, { long: 2, wide: 0.9 }));
  near(placeOf(joints.head).distanceTo(placeOf(joints.foot)), 2, 0.5, 'from head to foot');
});

test('a round bench bends about the middle of its ring', () => {
  const { spots } = made(into => ringSeat(into, { at: standing(0, 0, 0), radius: 6, arc: 2.4, back: 0 }));
  for (const [x, , z] of spots) assert.ok(Math.hypot(x, z) > 5 && Math.hypot(x, z) < 7);
});

test('a hewn hall is open where it is told, over a level floor', () => {
  const room = startRoom('deep', { x: 0, z: 0 }),
    openAt = (x, z) => (Math.hypot(x, z) < 5 ? 6 : 0);
  hewnHall(room, { openAt, area: { x0: -8, x1: 8, z0: -8, z1: 8 }, roof: 9 });
  const { position } = room.B.plaster.parts(false);
  let columns = 0;
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [position[i], position[i + 1], position[i + 2]];
    columns++;
    assert.ok(!(Math.hypot(x, z) < 3.5 && y > 0.4 && y < 4.5), `rock stands in the hall at ${x}, ${y}, ${z}`);
  }
  assert.ok(columns > 1000);
});

test('a cleft leaves its way free', () => {
  const { spots } = made(into =>
    rockCleft(into, stoneShape('broken', { seed: 4 }), { halfWidth: () => 3, from: -20, to: 20, roofed: () => false }),
  );
  const inside = spots.filter(([x, y]) => Math.abs(x) < 1.2 && y > 0.3 && y < 2.2).length;
  assert.ok(inside < spots.length * 0.005, `${inside} of ${spots.length} corners stand in the way`);
});
