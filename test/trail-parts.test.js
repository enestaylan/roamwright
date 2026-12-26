import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { hoopTent } from '../geometry/props/hoop-tent.js';
import { feltTent, poleTent } from '../geometry/props/plains-tents.js';
import { rootPlate } from '../geometry/props/growth-parts.js';
import { dryWall, stoneLine, stoneVein } from '../geometry/props/laid-stones.js';
import { bentLimbs, slungThreads } from '../geometry/props/line-parts.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { standThings } from '../geometry/props/things-on-set.js';
import { partStones } from '../geometry/stones/loose-stones.js';
import { barkCanoe } from '../geometry/props/bark-canoe.js';

// What a part writes into a builder of its own: its joints, the bounds of its corners and how many there are.
function builtOf(part, told) {
  const builder = new GeometryBuilder(),
    joints = part(builder, { seed: 3, ...told }),
    geometry = builder.build();
  geometry.computeBoundingBox();
  return { joints, geometry, box: geometry.boundingBox, corners: geometry.attributes.position.count };
}
const hill = (x, z) => 0.3 * x + 0.1 * z,
  line = [[-6, 0], [0, 2], [6, 0]]; // prettier-ignore

test('stones laid along a line lie on the ground wherever it goes, their head at its end', () => {
  const { joints, box } = builtOf(stoneLine, { points: line, from: 0.1, to: 0.5, head: 1, cobbles: 0, groundAt: hill });
  assert.ok(joints.places.length > 12);
  assert.ok(box.max.y > 1.8 && box.max.y < 2.8, 'its high end is on the slope');
  assert.ok(box.min.y > -2.2 && box.min.y < -1.6);
  const vein = builtOf(stoneVein, { points: line, groundAt: hill }).box;
  assert.ok(vein.max.y < 2.2 && vein.min.y > -2.2);
});

test('a dry wall is as high as it is told and stops a visitor along its line', () => {
  const { joints, box } = builtOf(dryWall, { points: line, high: 1.2, thick: 0.9 });
  assert.ok(box.max.y > 0.95 && box.max.y < 1.6);
  const xs = joints.solids.map(({ at }) => at.elements[12]);
  assert.ok(Math.min(...xs) < -4.5 && Math.max(...xs) > 4.5);
});

test('limbs go where their lines go, and threads hang from place to place', () => {
  const { box } = builtOf(bentLimbs, { limbs: [{ points: [[0, 0, 0], [0.2, 1, 0], [1, 2, 0]], thick: 0.1 }] }); // prettier-ignore
  assert.ok(Math.abs(box.max.y - 2) < 0.12 && Math.abs(box.max.x - 1) < 0.12);
  const threads = builtOf(slungThreads, { points: [[0, 3, 0], [4, 3, 0]], strands: 3, sag: 0.2 }).box; // prettier-ignore
  assert.ok(threads.min.y < 3 && threads.min.y > 1.5 && threads.max.x <= 4.1);
});

test('a canoe lies on its belly, its ends turned up, and a hole takes bark away', () => {
  const whole = builtOf(barkCanoe, { long: 4.4, wide: 0.96 }),
    torn = builtOf(barkCanoe, { long: 4.4, wide: 0.96, torn: [0.5] });
  assert.ok(Math.abs(whole.box.min.y) < 0.03);
  assert.ok(whole.box.max.y > 0.6);
  assert.ok(Math.abs(whole.box.max.z - 2.2) < 0.05);
  assert.equal(whole.joints.thwarts.length, 2);
  assert.ok(torn.corners < whole.corners);
});

test('a tent on hoops stands as high as it is told, lower when it has come down, with fewer hides when it has burnt', () => {
  const whole = builtOf(hoopTent, { wide: 4, high: 2.5 }),
    fallen = builtOf(hoopTent, { wide: 4, high: 2.5, fallen: 0.9 }),
    burnt = builtOf(hoopTent, { wide: 4, high: 2.5, burnt: 0.5, gone: 0.4 });
  assert.ok(Math.abs(whole.box.max.y - 2.5) < 0.2);
  assert.ok(fallen.box.max.y < 1);
  assert.ok(burnt.corners < whole.corners);
  assert.ok(Math.abs(whole.joints.door.at.elements[14] - 2) < 0.01);
});

test('the tents of the plains stand as high as they are told, each open to its front', () => {
  // hides on poles, which stand out over the crown; felt, whose crown is a ring
  const tipi = builtOf(poleTent, { wide: 5, high: 6, over: 1 }),
    yurt = builtOf(feltTent, { wide: 6, wall: 1.5, rise: 1.2 });
  assert.ok(tipi.box.max.y > 6.5 && tipi.box.max.y < 7.4);
  assert.ok(Math.abs(yurt.box.max.y - 2.7) < 0.3);
  assert.ok(Math.abs(yurt.box.max.x - 3) < 0.4);
  for (const [{ joints }, half] of [[tipi, 2.5], [yurt, 3.05]]) assert.ok(Math.abs(joints.door.at.elements[14] - half) < 0.01); // prettier-ignore
  // the hide is what one sees from without, and its dark side from within
  for (const { geometry } of [tipi, yurt]) {
    const { position, normal, color } = geometry.attributes,
      tones = { out: [], in: [] };
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)],
        faces = (x * normal.getX(i) + z * normal.getZ(i)) / Math.hypot(x, z);
      if (y > 0.5 && y < 1.2 && z < -1.5) tones[faces > 0.8 ? 'out' : faces < -0.8 ? 'in' : 'none']?.push(color.getX(i));
    }
    const [without, inside] = ['out', 'in'].map(side => tones[side].sort((a, b) => a - b)[tones[side].length >> 1]);
    assert.ok(without > inside * 1.5, `${without} without, ${inside} within`);
  }
  const pegged = builtOf(feltTent, { wide: 6, pegs: 6 });
  assert.ok(pegged.box.max.x > 4 && pegged.corners > yurt.corners);
});

test('the plate of a fallen tree is of earth, with lumps and thin roots on its face', () => {
  const into = { wood: new GeometryBuilder(), rock: new GeometryBuilder() };
  rootPlate(into, { wide: 4, thick: 0.6, clods: 30, strands: 8 });
  const earth = into.rock.build(),
    roots = into.wood.build();
  earth.computeBoundingBox();
  assert.ok(earth.boundingBox.max.x > 1.6 && earth.boundingBox.max.z > 0.5, 'as wide as it is told, square to its front');
  assert.ok(roots.attributes.position.count > 100);
});

test('a vein, like a stone, is told from the walls a builder holds', () => {
  const builder = new GeometryBuilder();
  buildThing(builder, 'scree', { count: 4, seed: 2 });
  stoneVein(builder, { points: line });
  const parts = builder.parts();
  assert.ok(!parts.index);
  assert.equal(partStones(parts).built, null);
});

test('stones by the dozen are as many as they are told to be', () => {
  const corners = (kind, count) => {
    const builder = new GeometryBuilder();
    buildThing(builder, kind, { seed: 5, ...(count && { count }) });
    return builder.build().attributes.position.count;
  };
  for (const kind of ['scree', 'cairn', 'stoneRing', 'rubble']) assert.ok(corners(kind, 5) < corners(kind) / 2, kind);
});

test('what lies on a set is tipped until its far end is on the ground', () => {
  const kit = { wood: new GeometryBuilder() },
    set = { B: kit, Y: hill, block() {}, build: act => void act(kit, () => 0.5) };
  const highest = lies => {
    kit.wood = new GeometryBuilder();
    standThings(set, [{ kind: 'driftwood', x: 0, z: 0, lies, told: { high: 6, thick: 0.2, boughs: 0, detail: 0 } }]);
    const geometry = kit.wood.build();
    geometry.computeBoundingBox();
    return geometry.boundingBox.max.y;
  };
  assert.ok(highest(6) > highest(undefined) + 1.2);
});
