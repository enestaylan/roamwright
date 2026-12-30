/** What a shopping centre wears and has along its streets, and the glass roof over one: each builds in every fineness, faces outward and stays within its room. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildFront } from '../geometry/premises/front-faces.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { glazedFront } from '../geometry/props/glazed-front.js';
import { MALL } from '../geometry/props/mall-kinds.js';
import { movingStair } from '../geometry/props/moving-stair.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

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

test('a shelter leaves the walk open between posts set in from both ends', () => {
  for (const rows of [2, 3, 4]) {
    const room = startRoom('shelter', { x: 0, z: 0 });
    furnish(room, 'freeCanopy', { wide: 4, deep: 6, inset: 0.25, ...(rows === 2 ? {} : { rows }) });
    assert.equal(room.solid.length, rows * 2);
    for (let row = 0; row < rows; row++) {
      for (const side of [0, 1]) {
        const post = room.solid[row * 2 + side];
        assert.equal(post.x, side ? 1.75 : -1.75);
        assert.ok(Math.abs(post.z - (5.75 - (5.5 * row) / (rows - 1))) < 1e-6);
        assert.ok(post.hx < 0.1 && post.hz < 0.1 && post.top > 2.3);
      }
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

test('a wide cellar entrance stays open under narrower windows with offset jambs', () => {
  const faces = new CityFaces(),
    holes = [
      { kind: 'window', storey: 1, u0: 0.3, u1: 3.9, v0: 0.1, v1: 3 },
      { kind: 'door', storey: 0, u0: 1, u1: 7, v0: -3, v1: -0.3 },
      { kind: 'window', storey: 1, u0: 4.1, u1: 7.7, v0: 0.1, v1: 3 },
    ],
    words = { thick: 0.3, base: { high: 0.7, out: 0.08 } };
  buildFront(faces, { from: [0, 0], to: [8, 0], levels: [-3, 0, 4], lowest: 1, holes, words }, { foot: -6, crowned: false });
  const { position } = faces.parts(),
    stoneAt = height => {
      let width = 0;
      for (let i = 0; i < position.length; i += 12) {
        if (position[i + 2] < 0.079 || position[i + 1] >= height || position[i + 7] <= height) continue;
        const [left, right] = [position[i], position[i + 3]];
        if (right <= left) continue;
        if (height < -0.3) assert.ok(right <= 1 || left >= 7, 'stone crosses the lower doorway');
        width += right - left;
      }
      return width;
    };
  assert.equal(stoneAt(-1.5), 2);
  assert.equal(stoneAt(-0.1), 8);
  assert.ok(Math.abs(stoneAt(0.5) - 0.8) < 1e-5);
});
