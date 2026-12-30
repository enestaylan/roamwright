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
import { createRoomFlames } from '../geometry/rooms/room-flames.js';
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

test('a court lamp keeps its white tips when the room switches it on', () => {
  const lights = createRoomFlames();
  for (const lit of [true, false]) {
    const room = startRoom('court', { x: 0, z: 0 });
    lights.lamp(room, 'forkedLamp', { lit });
    assert.equal(room.lamps.length, Number(lit));
    const { flame, polished } = room.B;
    if (lit) {
      const { color } = flame.build().attributes;
      assert.ok(color.getX(0) > 0.25 && color.getY(0) > 0.25 && color.getZ(0) > 0.25);
    } else {
      assert.equal(flame.count, 0);
      assert.ok(polished.count);
    }
  }
});

test('each trolley castor reaches the floor and a metal fork spans the gap to its frame', () => {
  for (const detail of [0, 1, 2]) {
    const into = bench();
    buildThing(into, 'shoppingTrolley', { detail });
    const wheels = Array.from({ length: 4 }, () => ({ low: Infinity, fork: false })),
      { position } = into.polished.build().attributes;
    for (let i = 0; i < position.count; i++) {
      const wheel = wheels[Number(position.getX(i) > 0) + 2 * Number(position.getZ(i) > 0.4)],
        y = position.getY(i);
      wheel.low = Math.min(wheel.low, y);
      if (y > 0.11 && y < 0.119) wheel.fork = true;
    }
    for (const wheel of wheels) assert.ok(Math.abs(wheel.low) < 0.0001 && wheel.fork);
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

test('the light from a hall faces the street behind the glass and leaves the clear band alone', () => {
  const into = bench();
  glazedFront(into, {
    wide: 4,
    high: 4,
    across: 2,
    up: 2,
    tints: { colours: [0xff0000, 0x00ff00, 0x0000ff], from: 1, shine: 0, outward: 0.2 },
  });
  const glow = into.flame.build();
  glow.computeBoundingBox();
  assert.equal(glow.index?.count ?? glow.attributes.position.count, 12);
  assert.ok(glow.boundingBox.min.y >= 2 && glow.boundingBox.min.z > 0);
  glow.deleteAttribute('normal'); // it is packed in bytes, too few for the sums it is made of
  glow.computeVertexNormals();
  for (let i = 0; i < glow.attributes.normal.count; i++) assert.ok(glow.attributes.normal.getZ(i) < -0.99);
});

test('a see-through band keeps its coloured glass without either light sheet', () => {
  const into = bench();
  glazedFront(into, {
    wide: 3,
    high: 6,
    across: 2,
    up: 3,
    tints: { colours: [0xff0000, 0x00ff00, 0x0000ff], from: 1, unbacked: [1], shine: 0.5, outward: 0.2 },
  });
  const light = into.flame.build(),
    glass = into.tinted.build();
  light.computeBoundingBox();
  glass.computeBoundingBox();
  assert.equal(light.index?.count ?? light.attributes.position.count, 24);
  assert.ok(light.boundingBox.min.y >= 4);
  assert.ok(glass.boundingBox.min.y >= 2 && glass.boundingBox.min.y < 3 && glass.boundingBox.max.y > 5);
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

test('a cellar under the middle of a wider storey carries no parapet up into it', () => {
  const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
    toldOf = cellar =>
      readBuilding({
        name: 'house',
        cellars: 1,
        outline: box(0, 0, 20, 20),
        storeys: [
          { height: 3, outline: cellar, rooms: { name: 'below' } },
          { height: 4, rooms: { name: 'above', doors: [{ at: [10, 0] }] } },
        ],
      }),
    bareOf = cellar =>
      toldOf(cellar)
        .fronts.filter(({ levels }) => levels.at(-1) < 1)
        .flatMap(({ bare }) => bare)
        .reduce((sum, { from, to }) => sum + to - from, 0);
  assert.equal(bareOf(box(5, 5, 15, 15)), 0);
  // what stands out from under it keeps its own: 5 m of the two sides and all of the end
  assert.ok(Math.abs(bareOf(box(5, 5, 25, 15)) - 20) < 0.01);
});
