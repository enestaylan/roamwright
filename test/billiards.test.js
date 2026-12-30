/** Cloth, pockets, ball contact and the floor space of a billiard table. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Raycaster, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { roomOf } from '../geometry/props/spread.js';
import { buildThing, THINGS } from '../geometry/props/thing-kinds.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnish } from '../geometry/rooms/furnish.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} differs from ${b}`);
const point = joint => new Vector3().setFromMatrixPosition(joint.at);

for (const [detail, [kind, count, holes, wide, deep, high]] of [
  ['poolTable', 16, 6, 2.84, 1.57, 0.78],
  ['snookerTable', 22, 6, 3.869, 2.078, 0.81],
  ['caromTable', 3, 0, 3.14, 1.72, 0.78],
].entries()) {
  test(`${kind} has its own break and cushions, with the cue clear of play`, () => {
    const builder = new GeometryBuilder(),
      { bed, balls, cue } = buildThing(builder, kind, { detail }),
      geometry = builder.build();
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    near(min.x, -wide / 2);
    near(max.x, wide / 2);
    near(min.z, -deep / 2);
    near(max.z, deep / 2);
    near(min.y, 0);
    for (const key of ['normal', 'color', 'position']) assert.ok(geometry.attributes[key].array.every(Number.isFinite));
    assert.equal(bed.holes.length, holes);
    const table = new Mesh(geometry);
    const heightAt = (x, z) => new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0)).intersectObject(table)[0].point.y;
    near(heightAt(0.08, 0.07), high);
    for (const joint of bed.holes) {
      const { x, z } = point(joint);
      assert.ok(heightAt(x, z) < high - 0.06);
    }
    near(point(cue.tip).y, high + 0.006);
    assert.equal(balls.spots.length, count);
    for (const [i, spot] of balls.spots.entries()) {
      const p = point(spot);
      near(p.y, high);
      assert.ok(Math.abs(p.z) + spot.wide / 2 < point(bed.rest).z - 0.015);
      assert.ok(Math.abs(p.x) + spot.wide / 2 < bed.cloth.wide / 2);
      for (const other of balls.spots.slice(i + 1)) assert.ok(p.distanceTo(point(other)) >= spot.wide - 1e-6);
    }
    const room = startRoom('games', { x: 0, z: 0 });
    furnish(room, kind, { x: 4, z: 2, detail });
    assert.equal(room.solid.length, 1);
    const [solid] = room.solid;
    near(solid.x, 4);
    near(solid.z, 2);
    near(solid.hx * 2, wide);
    near(solid.hz * 2, deep);
    near(solid.top, high + balls.spots[0].wide);
    near(solid.top, roomOf(THINGS[kind]).high);
  });
}

test('a shorter pool table can be left mid-game with its cue put away', () => {
  const builder = new GeometryBuilder();
  const { balls, bed, cue } = buildThing(builder, 'poolTable', {
    wide: 2.3,
    deep: 1.3,
    shots: [
      [-0.3, 0, 0],
      [0.4, 0.12, 12],
    ],
    cue: null,
  });
  near(bed.cloth.wide, 2);
  near(bed.cloth.deep, 1);
  assert.equal(cue, undefined);
  assert.equal(balls.spots.length, 2);
  near(point(balls.spots[1]).z, 0.12);
  const { position, color } = builder.build().attributes,
    tones = new Set();
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getX(i) - 0.4) < 0.03 && Math.abs(position.getZ(i) - 0.12) < 0.03 && position.getY(i) > 0.781)
      tones.add(color.getX(i));
  }
  assert.equal(tones.size, 2, 'ivory caps and the band of the twelve');
});
