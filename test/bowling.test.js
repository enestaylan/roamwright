/** Dimensions of the playing surface, the pinsetter and the ball rack, in metres. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { bowlingSize } from '../geometry/props/bowling-lanes.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnish } from '../geometry/rooms/furnish.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} differs from ${b}`);
const point = ({ at }) => at.elements.slice(12, 15);

function bounds(builder, wide, high, deep) {
  const mesh = builder.build();
  mesh.computeBoundingBox();
  for (const key of ['normal', 'color', 'position']) assert.ok(mesh.attributes[key].array.every(Number.isFinite));
  const { min, max } = mesh.boundingBox;
  near(min.x, -wide / 2);
  near(max.x, wide / 2);
  near(min.z, -deep / 2);
  near(max.z, deep / 2);
  near(min.y, 0);
  near(max.y, high);
  return mesh.attributes.position;
}

test('each alley has seven arrows, a level deck, round gutters and a triangular rack under the mask', () => {
  for (const [detail, run] of [18.288, 14, 8].entries()) {
    const builder = new GeometryBuilder(),
      { bed, pins, numbers } = buildThing(builder, 'bowlingPair', { detail, run, first: 11, text: 'Club' }),
      { wide, high, deep, deck } = bowlingSize({ run }),
      surface = bounds(builder, wide, high, deep);
    assert.equal(bed.spots.length, 20);
    assert.equal(numbers.names.length, 2);
    const tips = [];
    for (let i = 0; i < surface.count; i++) {
      if (Math.abs(surface.getY(i) - deck - 0.002) < 1e-6) tips.push(surface.getX(i));
    }
    assert.equal(new Set(tips).size, 42);
    for (let i = 0; i < 20; i++) {
      const [x, y, z] = point(bed.spots[i]),
        [cx, cy, cz] = point(pins[i].crown);
      near(cx, x);
      near(cy, y + 0.381);
      near(cz, z);
      near(y, deck);
      if (i % 10 === 0) near(point(bed.foul)[2] - z, run);
      const rest = bed.spots.slice(i < 10 ? 0 : 10, i < 10 ? 10 : 20).filter(spot => spot !== bed.spots[i]);
      near(Math.min(...rest.map(p => Math.hypot(point(p)[0] - x, point(p)[2] - z))), 0.3048);
      assert.ok(z < point(bed.mask)[2] && cy < point(bed.mask)[1]);
    }
    const px = point(bed.spots[0])[0];
    const bottom = [];
    for (let i = 0; i < surface.count; i++) if (Math.abs(surface.getY(i) - 0.014) < 1e-6) bottom.push(surface.getX(i));
    for (const sign of [-1, 1]) assert.ok(bottom.some(x => Math.abs(x - px - (sign * (1.054 + 0.235)) / 2) < 1e-5));
  }
});

test('a split leaves the corner pins on one deck, a strike none on the other, and the approach stays open', () => {
  const room = startRoom('games', { x: 0, z: 0 });
  const { bed } = furnish(room, 'bowlingPair', { x: 4, z: 3, run: 12, left: [7, 10], right: [], mural: null });
  assert.equal(bed.spots.length, 2);
  near(point(bed.spots[1])[0] - point(bed.spots[0])[0], 0.9144);
  const [lane, mask] = room.solid;
  near(lane.z + lane.hz, point(bed.foul)[2]);
  near(lane.z - lane.hz, mask.z + mask.hz);
  near(mask.top, 3);
  near(lane.hx * 2, bowlingSize().wide);
  assert.ok(lane.top < 0.25);
});

test('balls rest on both rails, clear of the hood and one another, and do not make seats for people', () => {
  for (const [detail, [count, deep]] of [
    [12, 2.3],
    [3, 1.8],
    [0, 1.2],
  ].entries()) {
    const builder = new GeometryBuilder();
    const { frame } = buildThing(builder, 'ballReturn', { detail, count, deep });
    bounds(builder, 0.62, 0.786, deep);
    assert.equal(frame.cradles.length, count);
    for (const [i, cradle] of frame.cradles.entries()) {
      const [x, y, z] = point(cradle);
      near(Math.abs(x), 0.126);
      near(Math.hypot(y - 0.5, 0.073), 0.108 + 0.016);
      assert.ok(z - 0.108 > point(frame.mouth)[2] + 0.012);
      for (const other of frame.cradles.slice(i + 1)) assert.ok(Math.hypot(x - point(other)[0], z - point(other)[2]) >= 0.216);
    }
  }
  const room = startRoom('lounge', { x: 0, z: 0 });
  furnish(room, 'ballReturn');
  assert.equal(room.seats.length, 0);
  assert.equal(room.solid.length, 1);
  assert.throws(() => buildThing(new GeometryBuilder(), 'ballReturn', { deep: 1.2, count: 8 }), /longer track/);
});

test('spare balls rest on both rails at each level, with space under the next shelf', () => {
  for (const [detail, ball] of [0.216, 0.2, 0.24].entries()) {
    const builder = new GeometryBuilder(),
      { rack, stock } = buildThing(builder, 'bowlingRack', { detail, ball, across: 3, down: 3, full: 1 });
    assert.equal(rack.cradles.length, 9);
    assert.equal(stock.length, 9);
    for (const [i, cradle] of rack.cradles.entries()) {
      const [x, y, z] = point(cradle),
        rail = 0.1 + Math.floor(i / 3) * ball * 1.45;
      near(x, ((i % 3) - 1) * ball * 1.08);
      near(z, 0);
      near(Math.hypot(y - rail, ball * 0.3), ball / 2 + 0.01);
      assert.ok(y + ball / 2 < rail + ball * 1.45 - 0.01);
    }
    const mesh = builder.build();
    mesh.computeBoundingBox();
    near(mesh.boundingBox.min.y, 0);
    assert.ok(mesh.attributes.position.array.every(Number.isFinite));
  }
  const { stock } = buildThing(new GeometryBuilder(), 'bowlingRack', { full: 0 });
  assert.equal(stock.length, 0);
});
