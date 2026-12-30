/** What a large house may have on its outside: bays cut into its walls, windows each with words of its own, blind strips, blades, a round roof with houses on it, fire stairs, bars before windows, solar panels, sails and pavilions. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { barrelHeight } from '../geometry/premises/barrel-roof.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { planFront } from '../geometry/premises/front-plan.js';
import { bayedOutline } from '../geometry/premises/wall-bays.js';
import { fireStair, spiralFireStair } from '../geometry/props/fire-stair.js';
import { roundPavilion, shadeSail } from '../geometry/props/shade-parts.js';
import { parcelLockers } from '../geometry/props/parcel-lockers.js';
import { sunPanels } from '../geometry/props/sun-panels.js';
import { windowGrille } from '../geometry/props/window-grille.js';

const near = (a, b, off = 1e-6) => assert.ok(Math.abs(a - b) <= off, `${a} is not ${b}`),
  OUTLINE = [[0, 0], [0, 10], [30, 10], [30, 0]], // prettier-ignore
  house = more => ({
    ...{ name: 'home', at: [0, 0], outline: OUTLINE, front: { windows: null } },
    storeys: [{ height: 3, rooms: { name: 'rooms', doors: [{ at: [15, 10], barred: true }] } }],
    ...more,
  }),
  boundsOf = position => [0, 1, 2].map(axis => position.filter((_, i) => i % 3 === axis)).map(list => [list.reduce((a, b) => Math.min(a, b)), list.reduce((a, b) => Math.max(a, b))]), // prettier-ignore
  told = ({ position, faces }) => position.slice(0, faces * 12), // four corners a face, of a longer row
  outsideOf = more => boundsOf(told(buildOutside(readBuilding(house(more))).faces)),
  partOf = make => {
    const into = new GB(),
      joints = make(into);
    return { joints, bounds: boundsOf(into.parts(false).position) };
  };

test('bays are cut back into a wall and stand out of it, and say where their walls are', () => {
  const { outline, bays } = bayedOutline(OUTLINE, [
    { side: 1, from: 4, to: 7, deep: 0.8, look: 'boards' },
    { side: 1, from: 7, to: 12, deep: -1.2 },
  ]);
  assert.deepEqual(outline, [[0, 0], [0, 10], [4, 10], [4, 9.2], [7, 9.2], [7, 11.2], [12, 11.2], [12, 10], [30, 10], [30, 0]]); // prettier-ignore
  assert.deepEqual(bays.map(({ near: place, look }) => [place, look]), [[[5.5, 9.2], 'boards'], [[9.5, 11.2], undefined]]); // prettier-ignore
  assert.throws(() => bayedOutline(OUTLINE, [{ side: 0, from: 8, to: 12, deep: 1 }]), RangeError);
});

test('a window told by its place may have a breadth, a sill and a group of its own', () => {
  const holes = planFront(
    { windows: { width: 1, gap: 0.2, sill: 1, head: 2, at: [3, { at: 9, group: 2 }, { at: 14, width: 2, sill: 0.1, head: 2.7 }] } },
    { length: 20, levels: [0, 3] },
  );
  assert.deepEqual(holes.map(({ u0, u1, v0, v1 }) => [u0, u1, v0, v1].map(v => +v.toFixed(2))), [[2.5, 3.5, 1, 2], [7.9, 8.9, 1, 2], [9.1, 10.1, 1, 2], [13, 15, 0.1, 2.7]]); // prettier-ignore
});

test('blades stand before a wall from side to side, and dark strips beside its windows', () => {
  const bladed = outsideOf({ front: { windows: null, louvres: { every: 0.5, low: 0.4, out: 0.2, deep: 0.3 } } });
  near(bladed[2][1], 10.5, 1e-5);
  const count = slits =>
    buildOutside(readBuilding(house({ front: { windows: { every: 6, width: 1.2, ...(slits && { slits }) } } }))).faces.faces;
  assert.ok(count({ at: [-1.2, 1.2], width: 0.2 }) > count(null));
});

test('a barrel roof rises over its middle and hangs over its long sides, and what stands on it stands out of it', () => {
  near(barrelHeight(5, 10, 1.6), 1.6);
  near(barrelHeight(0, 10, 1.6), 0);
  const roof = { kind: 'barrel', rise: 1.6, eave: 0.8, over: 0.5 },
    [xs, ys, zs] = outsideOf({ roof });
  near(ys[1], 4.6, 0.3);
  assert.ok(xs[0] < -0.4 && xs[1] > 30.4 && zs[0] < -0.7 && zs[1] > 10.7);
  const towers = outsideOf({ roof: { ...roof, houses: [{ at: [10, 5], wide: 3, deep: 3, high: 4 }] } });
  assert.ok(towers[1][1] > ys[1] + 1.5);
  assert.throws(() => outsideOf({ outline: [[0, 0], [0, 10], [15, 14], [30, 10], [30, 0]], roof })); // prettier-ignore
});

test('a gabled roof has a ridge the way it is told, and may lie behind a parapet', () => {
  const roof = { kind: 'gabled', rise: 2, eave: 0.5, verge: 0.2 },
    along = outsideOf({ roof }),
    across = outsideOf({ roof: { ...roof, along: [0, 1] } });
  near(along[1][1], 5, 0.02);
  assert.ok(along[2][1] > 10.4 && across[0][1] > 30.4 && across[2][1] < 10.4);
  const crown = { kind: 'parapet', high: 2.6 },
    front = { windows: null, crown };
  near(outsideOf({ front, roof })[1][1], 5, 0.02);
  assert.ok(outsideOf({ front, roof: { ...roof, eave: -0.3, verge: -0.3, parapet: true } })[1][1] > 5.5);
});

test('a stepped roof carries a visitor on each ridge or vault, across the short side as well', () => {
  const parts = [[[0, 0], [0, 10], [13, 10], [13, 0]], [[13, 0], [13, 10], [30, 10], [30, 0]]]; // prettier-ignore
  for (const kind of ['gabled', 'barrel']) {
    const roof = { kind, parts, rise: 2, along: [0, 1] },
      plan = readBuilding(house({ roof })),
      tops = buildingSolids(plan).filter(({ floor, y1 }) => floor && y1 > 4.8);
    near(outsideOf({ roof })[1][1], 5, 0.02);
    for (const x of [6.5, 21.5]) {
      const ridge = tops.find(({ points }) => points.every(([u]) => Math.abs(u - x) < 1.5));
      assert.ok(ridge && ridge.y1 <= 5);
      assert.deepEqual(boundsOf(ridge.points.flatMap(([u, v]) => [u, 0, v]))[2], [0, 10]);
    }
  }
});

test('a winding fire stair, bars and solar panels keep to the room they are told', () => {
  const stair = partOf(into => spiralFireStair(into, { floors: 3, each: 3, wide: 2 }));
  assert.equal(stair.joints.landings.length, 3);
  assert.ok(stair.bounds[0][0] > -1.35 && stair.bounds[0][1] < 1.35 && stair.bounds[2][0] > -0.3 && stair.bounds[2][1] < 2.2);
  const grille = partOf(into => windowGrille(into, { wide: 2, high: 1.5, off: 0.1, bulge: 0.2 })).bounds;
  near(grille[2][1], 0.3, 0.03);
  assert.ok(grille[0][0] > -1.05 && grille[1][1] < 1.55);
  const { bounds, joints } = partOf(into => sunPanels(into, { across: 4, rows: 3 }));
  assert.ok(bounds[0][1] < 2.2 && bounds[1][0] > -0.01 && joints.middle);
  const lockers = partOf(into => parcelLockers(into, { wide: 3, roof: 0 }));
  near(lockers.bounds[0][1], 1.5, 0.02);
  assert.ok(lockers.bounds[2][0] > -0.001 && lockers.joints.screen);
});

test('a fire stair has a landing at every floor, and sails and pavilions are as high as they are told', () => {
  const { joints, bounds } = partOf(into => fireStair(into, { floors: 4, each: 3, first: 3.4 }));
  assert.equal(joints.landings.length, 4);
  assert.ok(bounds[1][1] > 3.4 + 3 * 3 + 0.9);
  const sail = partOf(into => shadeSail(into, { wide: 4, deep: 4, high: 3.4, low: 2.4 }));
  assert.equal(sail.joints.corners.length, 4);
  near(sail.bounds[1][1], 3.4, 0.3);
  assert.ok(partOf(into => shadeSail(into, { wide: 4, deep: 4, girders: true })).bounds[0][1] > 2.1);
  near(partOf(into => roundPavilion(into, { wide: 3.6, high: 2.3, rise: 0.8 })).bounds[1][1], 3.1, 0.3);
});

test('permanent panes hide the backs of window bars and only recessed frames lose their outer edges', () => {
  for (const sunk of [0.18, 0.02]) {
    const windows = { every: 5, width: 1.5, panes: [2, 2], sunk, bar: 0.05, sill: 1, head: 2.4 },
      building = readBuilding(house({ front: { windows, entrance: { panes: [2, 2] } } })),
      count = building.fronts.flatMap(front => front.holes).filter(hole => hole.kind === 'window').length,
      whole = buildOutside(building),
      shut = buildOutside(building, { closed: true });
    assert.ok(count > 0);
    assert.deepEqual(shut.painted.parts(), whole.painted.parts());
    assert.deepEqual(shut.panes, whole.panes);
    assert.equal(whole.faces.faces - shut.faces.faces, count * (sunk === 0.18 ? 10 : 6) + 10);
    // Each remaining face has its original corners, in order.
    const before = told(whole.faces),
      after = told(shut.faces);
    let next = 0;
    for (let i = 0; i < before.length && next < after.length; i += 12)
      if (before.subarray(i, i + 12).every((v, j) => v === after[next + j])) next += 12;
    assert.equal(next, after.length);
  }
});
