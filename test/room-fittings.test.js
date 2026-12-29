import assert from 'node:assert/strict';
import test from 'node:test';
import { furnish } from 'roamwright/geometry/rooms/furnish.js';
import { createRoomChamber } from 'roamwright/geometry/rooms/room-chamber.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { createRoomRansacked } from 'roamwright/geometry/rooms/room-ransacked.js';
import { createRoomTent } from 'roamwright/geometry/rooms/room-tent.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createRoomShipboard } from 'roamwright/geometry/rooms/room-shipboard.js';

const kit = createRoomKit(),
  aboard = createRoomShipboard(),
  chamber = createRoomChamber({ kit }),
  ORIGIN = { x: 40, z: -60 };

// The vertices each surface of a room gains from `build`, in the room's own frame.
function built(build) {
  const R = kit.startRoom('test', ORIGIN);
  build(R);
  const points = {};
  for (const [surface, { p, c }] of Object.entries(R.B)) {
    assert.ok(c.every(Number.isFinite), `the colours of ${surface}`);
    points[surface] = [];
    for (let i = 0; i < p.length; i += 3) points[surface].push([p[i] - ORIGIN.x, p[i + 1], p[i + 2] - ORIGIN.z]);
    assert.ok(points[surface].flat().every(Number.isFinite), surface);
  }
  return { R, points, all: Object.values(points).flat() };
}
const span = (rows, axis) => [Math.min(...rows.map(v => v[axis])), Math.max(...rows.map(v => v[axis]))];
const near = (got, wanted, slack = 0.03) => assert.ok(Math.abs(got - wanted) <= slack, `${got} is not ${wanted}`);

test('a cot stands on its floor, turns, and bars the way unless told not to', () => {
  const along = built(R => furnish(R, 'cot', { y: 2 })),
    across = built(R => furnish(R, 'cot', { yaw: Math.PI / 2, bars: false }));
  near(span(along.all, 1)[0], 2);
  near(span(along.points.wood, 2)[1], 0.98);
  near(span(across.points.wood, 0)[1], 0.98);
  assert.equal(along.R.solid.length, 1);
  assert.equal(across.R.solid.length, 0);
});

test('a bunk is as long as asked and gains a bed with each tier', () => {
  const one = built(R => furnish(R, 'bunk', { long: 1.6, wide: 0.6, tiers: 1 })),
    three = built(R => furnish(R, 'bunk', { long: 1.6, wide: 0.6, tiers: 3 }));
  near(span(one.points.wood, 2)[1], 0.8);
  near(span(one.points.wood, 0)[1], 0.3);
  near(span(three.points.wood, 1)[1] - span(one.points.wood, 1)[1], 2 * 0.96, 0.01);
  assert.equal(three.points.cloth.length, 3 * one.points.cloth.length);
});

test('a bedroll is stepped over, its roll at the head', () => {
  const { R, all } = built(R => furnish(R, 'bedroll'));
  assert.equal(R.solid.length, 0);
  assert.equal(R.tops.length, 0);
  assert.ok(span(all, 1)[1] < 0.3);
  const highest = all.reduce((a, b) => (b[1] > a[1] ? b : a));
  assert.ok(highest[2] < -0.6);
});

test('what stands on a floor bars the way, on every floor; what stands on a thing, lies low or is narrow does not', () => {
  const barring = build => built(build).R.solid.length;
  assert.equal(
    barring(R => furnish(R, 'armchair', { y: 5 })),
    1,
  );
  assert.equal(
    barring(R => furnish(R, 'barrel', { high: 0.78, wide: 0.5 })),
    1,
  );
  assert.equal(
    barring(R => furnish(R, 'barrel', { high: 0.8, wide: 0.36 })),
    1,
  );
  assert.equal(
    barring(R => furnish(R, 'stool')),
    0,
  );
  assert.equal(
    barring(R => furnish(R, 'stool', { high: 0.78 })),
    0,
  );
  assert.equal(
    barring(R => furnish(R, 'rug')),
    0,
  );
  const onTable = y =>
    barring(R => {
      furnish(R, 'table', { high: 0.76 });
      furnish(R, 'crate', { y, wide: 0.6, deep: 0.5, high: 0.4 });
    });
  assert.equal(onTable(0.76), 1, 'the table alone');
  assert.equal(built(R => furnish(R, 'stool')).R.tops.length, 1, 'yet arms and bodies keep out of a stool');
});

test("a hull's ribs keep inside its sides, under its deck, at the step asked", () => {
  const wide = built(R => aboard.hullRibs(R, { half: 5, from: -4, to: 4, ceiling: 3, step: 2 })),
    close = built(R => aboard.hullRibs(R, { half: 5, from: -4, to: 4, ceiling: 3, step: 1 }));
  assert.ok(span(wide.all, 0)[0] >= -5 && span(wide.all, 0)[1] <= 5);
  assert.ok(span(wide.all, 1)[1] <= 3.001);
  assert.equal(close.all.length, 2 * wide.all.length);
});

test('a hatch ladder climbs from the floor to the deck', () => {
  for (const ceiling of [2, 4]) {
    const { points } = built(R => aboard.hatchLadder(R, 0, 0, ceiling));
    near(span(points.wood, 1)[0], 0, 0.05);
    near(span(points.wood, 1)[1], ceiling, 0.05);
  }
});

test('cargo is stowed as asked, and bars the way', () => {
  const bare = built(R => aboard.cargoStack(R, 0, 0, { crates: 1, barrels: 0, bales: 0 })),
    full = built(R => aboard.cargoStack(R, 0, 0, { crates: 3, barrels: 2, bales: 2 }));
  assert.equal(bare.points.cloth.length, 0);
  assert.ok(full.points.cloth.length > 0);
  assert.ok(span(full.points.wood, 1)[1] > 2 * span(bare.points.wood, 1)[1]);
  assert.equal(bare.R.solid.length, 1);
});

test("a ship's windows let the day in from their own side", () => {
  const { R } = built(R => {
    aboard.sternWindows(R, 3, [-1, 1], { y: 1, height: 0.8 });
    aboard.portlight(R, 2, 1.5, 0);
    aboard.portlight(R, -2, 1.5, 0, { side: -1 });
  });
  const [stern, , right, left] = R.windows;
  assert.equal(R.windows.length, 4);
  assert.equal(stern.nz, -1);
  near(stern.y, 1.4, 1e-9);
  assert.ok(right.nx === -1 && right.x < ORIGIN.x + 2);
  assert.ok(left.nx === 1 && left.x > ORIGIN.x - 2);
});

test('a chest has its measures and bars the way', () => {
  const { R, points } = built(R => furnish(R, 'chest', { wide: 2, deep: 1, high: 0.7 }));
  near(span(points.wood, 0)[1], 1, 0.02);
  near(span(points.wood, 1)[1], 0.7, 0.06);
  assert.equal(R.solid.length, 1);
});

test('an altar lights as many candles as asked and wears a cloth of any colour', () => {
  const plain = built(R => chamber.altar(R, 0, 0, { candles: 0 })),
    dressed = built(R => chamber.altar(R, 0, 0, { candles: 3, cloth: 0x000000, y: 1 }));
  assert.equal(plain.R.lamps.length, 0);
  assert.equal(plain.points.cloth.length, 0);
  assert.equal(dressed.R.lamps.length, 3);
  assert.ok(dressed.points.cloth.length > 0, 'black is a colour too');
  near(span(dressed.points.stone, 1)[0], 1);
});

test('a painting lies flat on the wall it is turned to', () => {
  const { R, points } = built(R => chamber.wallPainting(R, 0, 0, { y: 1, width: 3, height: 2, yaw: Math.PI / 2, palette: [0xff0000] }));
  const all = [...points.plaster, ...points.cloth];
  near(span(all, 2)[1], 1.5);
  assert.ok(span(all, 0)[0] >= -0.001 && span(all, 0)[1] < 0.08);
  assert.ok(span(all, 1)[0] >= 0.999 && span(all, 1)[1] <= 3.001);
  assert.equal(R.solid.length, 0);
});

test('a bar is as wide as asked, its counter before its shelves', () => {
  const narrow = built(R => chamber.barCounter(R, 0, 0, 2)),
    wide = built(R => chamber.barCounter(R, 0, 0, 5));
  near(span(wide.points.wood, 0)[1], 2.5, 0.12);
  assert.ok(span(wide.points.wood, 2)[1] > 2);
  assert.ok(wide.all.length > narrow.all.length);
  assert.ok(wide.R.solid.length >= 1);
});

test('a brazier stands on a tripod or a column, lights its room when lit and bars the way', () => {
  for (const [kind, foot] of [
    ['brazier', 0.64],
    ['columnBrazier', 0.5],
  ]) {
    const lit = built(R => kit.lamp(R, kind, { y: 0.5, light: 2 })),
      cold = built(R => kit.lamp(R, kind, { lit: false, bars: false }));
    near(span(lit.points.metal, 1)[0], 0.5, 0.03);
    assert.ok(span(lit.points.metal, 0)[1] >= foot / 2, kind);
    assert.equal(lit.R.lamps.length, 1);
    near(lit.R.lamps[0].power, 2 * 1.35);
    assert.ok(Number.isFinite(lit.R.lamps[0].range));
    assert.equal(lit.R.solid.length, 1);
    assert.deepEqual([cold.R.lamps.length, cold.R.solid.length], [0, 0]);
  }
});

test('a flame with a colour where its power belongs is refused, not left dark', () => {
  assert.throws(() => built(R => kit.flame(R, 0, 1, 0, 0.2, [1, 0.6, 0.3], 4)), /no power/);
});

test('a flame with a colour as a number where its power belongs is refused, not left to burn the room out', () => {
  assert.throws(() => built(R => kit.lamp(R, 'wallGlobe', { y: 2, light: 0xffd27a })), /If that is its colour, it is `tint`/);
});

test('a plain hearth is as wide and high as asked, opens the way it is turned and lights the room before it', () => {
  const north = built(R => kit.plainHearth(R, 0, -3, 0, { wide: 2.2, high: 1.4, breast: 1.2, light: 0.8 })),
    west = built(R => kit.plainHearth(R, -4, 0, Math.PI / 2, { lit: false, y: 0.3 }));
  near(span(north.all, 0)[1], (2.2 + 0.35) / 2);
  near(span(north.all, 1)[1], 1.4 + 0.24 + 1.2);
  near(north.R.lamps[0].z - ORIGIN.z, -3 + 0.44);
  near(north.R.lamps[0].power, 0.8 * 1.35);
  assert.ok(span(west.all, 0)[0] > -4.05 && span(west.all, 0)[1] > -3.3, 'its back to the wall in the west, its slab into the room');
  near(span(west.all, 1)[0], 0.3);
  assert.equal(west.R.lamps.length, 0);
  assert.equal(west.R.solid.length, 1);
});

const houseKit = createHouseKit({ shapes: createUnitShapes() }),
  { propPavilion } = createProps({ houseKit, shapes: createUnitShapes(), vnoise: createNoise(1).vnoise, hash: createHash(1) });

test('a tent is a room of the size asked, its door open and its walls of cloth barring the way', () => {
  const { pitchTent } = createRoomTent({ kit, houses: houseKit, pavilion: propPavilion });
  let shell;
  const { R, points } = built(room => {
    shell = pitchTent(room, mulberry32(3), { side: 9, depth: 8, eaves: 3, peak: 5.5, rug: null, lamps: [[0, 1]], earth: { before: 4 } });
  });
  assert.deepEqual(shell.half, [4.5, 4]);
  assert.deepEqual(shell.doorway, [0, 4]);
  near(shell.ceiling(), 2.8);
  near(span(points.stone, 2)[1], 4 + 4); // the earth runs on before the door as far as asked
  assert.ok(span(points.cloth, 1)[1] > 5.3 && span(points.cloth, 0)[1] >= 4.5);
  assert.equal(R.lamps.length, 1);
  assert.equal(R.windows[0].z - ORIGIN.z, 4);
  const blocked = (x, z) =>
    R.solid.some(s => Math.abs(ORIGIN.x + x - s.x) <= (s.hx ?? s.r) && Math.abs(ORIGIN.z + z - s.z) <= (s.hz ?? s.r));
  assert.ok(!blocked(0, 4) && blocked(3, 4) && blocked(0, -4) && blocked(-4.5, 0));
});

test('a searched household lies within its room, on either side, and each differs from the next', () => {
  const { fallenDoor, searchedHousehold } = createRoomRansacked({ kit }),
    bay = { lo: 2, hi: 6, near: 1, deep: 3 },
    lain = [-1, 1].flatMap(side => [1, 2, 3, 4].map(seed => built(R => searchedHousehold(R, { ...bay, side, seed })))),
    signature = ({ all }) => all.map(v => [v[0].toFixed(3), v[2].toFixed(3)]).join();
  for (const [i, { all }] of lain.entries()) {
    const [near0, near1] = i < 4 ? [-4.05, -1] : [1, 4.05];
    assert.ok(span(all, 0)[0] >= 1.7 && span(all, 0)[1] <= 6.3, `${span(all, 0)}`);
    assert.ok(span(all, 2)[0] >= near0 - 0.2 && span(all, 2)[1] <= near1 + 0.2, `${span(all, 2)}`);
    assert.ok(span(all, 1)[0] >= -0.1);
  }
  assert.equal(new Set(lain.map(signature)).size, lain.length);
  const door = built(R => fallenDoor(R, 0, 0, 0, 7));
  assert.ok(span(door.all, 1)[1] < 0.2);
  near(span(door.all, 2)[1], 1, 0.1);
});
