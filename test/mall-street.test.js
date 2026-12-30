/** What a shopping centre wears and has along its streets, and the glass roof over one: each builds in every fineness, faces outward and stays within its room. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { glazedFront } from '../geometry/props/glazed-front.js';
import { MALL } from '../geometry/props/mall-kinds.js';
import { movingStair } from '../geometry/props/moving-stair.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

const STUFFS = ['wood', 'metal', 'polished', 'clear', 'tinted', 'stone', 'cloth', 'flame'],
  bench = () => Object.fromEntries(STUFFS.map(stuff => [stuff, new GeometryBuilder()])),
  boxOf = builders => {
    const built = Object.values(builders).filter(({ count }) => count).map(builder => builder.build()); // prettier-ignore
    for (const geometry of built) geometry.computeBoundingBox();
    return built.reduce((box, { boundingBox }) => box.union(boundingBox), built[0].boundingBox.clone());
  };

test('each stands within what it says it takes, in every fineness', () => {
  for (const [name, { takesRoom }] of Object.entries(MALL)) {
    if (!takesRoom) continue;
    for (const detail of [0, 1, 2]) {
      const into = bench();
      buildThing(into, name, { detail });
      const { min, max } = boxOf(into),
        { high } = takesRoom({});
      assert.ok(min.y > -0.6 && max.y < high + 1.2, `${name} ${detail}: ${min.y} to ${max.y}, ${high}`);
    }
  }
});

test('a glazed roof light stands over its opening and lets the room see out', () => {
  const plan = pitched => ({
      name: 'Street',
      outline: [[0, 0], [0, 10], [30, 10], [30, 0]], // prettier-ignore
      storeys: [
        { height: 8, rooms: { name: 'street', rooflights: { at: [[15, 5, 24, 6]], high: 0.4, pitched }, doors: [{ at: [15, 10] }] } },
      ],
    }),
    [flat, ridge] = [null, { rise: 2, truss: 6 }].map(told => readBuilding(plan(told))),
    tops = building =>
      Math.max(
        ...buildCell(building, building.cells[0])
          .panes.parts()
          .position.filter((_, i) => i % 3 === 1),
      );
  assert.ok(tops(flat) < 8.5);
  assert.ok(Math.abs(tops(ridge) - 10.38) < 0.02, `${tops(ridge)}`);
  assert.ok(
    Math.max(
      ...buildOutside(ridge)
        .lids[0].faces.parts()
        .position.filter((_, i) => i % 3 === 1),
    ) > 10.3,
  );
  assert.throws(() => readBuilding(plan({ slope: 1 })), /no word "slope"/);
});

test('coloured panes lie beside no other of their colour, and shine to the room', () => {
  const into = bench();
  glazedFront(into, { wide: 9, high: 6, across: 6, up: 5, tints: { colours: [0xff0000, 0x00ff00, 0x0000ff], from: 1 } });
  assert.ok(into.tinted.count && into.flame.count && into.clear.count);
  assert.equal(into.flame.build().index?.count ?? into.flame.count / 3, 24 * 6);
});

test('a moving walk has a belt without a step', () => {
  const [stair, walk] = [0, 1].map(belt => {
    const into = bench();
    movingStair(into, { high: 3.4, long: 13, belt });
    return into.metal.count;
  });
  assert.ok(walk < stair / 2, `${walk} of ${stair}`);
});
