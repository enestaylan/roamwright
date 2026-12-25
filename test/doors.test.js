import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DOOR_SWING, createDoorSwing, createRoomDoors, createRoomKit, createUnitShapes } from '../index.js';

const DT = 1 / 60;
// A door in a wall along x: hinged at the origin, its leaf lying along +x when shut, its room on +z.
const door = more => ({ x: 0, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width: 0.9, height: 2.1, rest: 0, ...more });
const walker = (x, z, vx, vz, more) => ({ x, y: 0, z, vx, vz, radius: 0.27, stopX: NaN, stopZ: NaN, visitor: false, ...more });

// Bodies walk on and the door is stepped as in a page: what it did on the way.
function walk(swing, bodies, seconds) {
  const seen = { through: 0, fastest: 0, widest: 0, nearest: Infinity, opened: NaN };
  for (let t = 0; t < seconds; t += DT) {
    for (const b of bodies) {
      const x = b.x + b.vx * DT,
        z = b.z + b.vz * DT;
      if (swing.crosses(b.x, b.z, x, z)) seen.through++;
      b.x = x;
      b.z = z;
    }
    const was = swing.angle;
    if (swing.step(DT, bodies) && Number.isNaN(seen.opened)) seen.opened = t;
    seen.fastest = Math.max(seen.fastest, Math.abs(swing.angle - was) / DT);
    if (Math.abs(swing.angle) > Math.abs(seen.widest)) seen.widest = swing.angle;
    const { ux, nz, width } = swing.door,
      c = Math.cos(swing.angle) * ux,
      s = Math.sin(swing.angle) * nz;
    for (const b of bodies) {
      const on = Math.min(width, Math.max(0, b.x * c + b.z * s));
      seen.nearest = Math.min(seen.nearest, Math.hypot(b.x - c * on, b.z - s * on));
    }
  }
  return seen;
}

test('a shut door is pushed ahead of whoever walks through, away from them, and falls to behind', () => {
  for (const [from, way] of [
    [2.5, -1],
    [-2.5, 1],
  ])
    for (const pace of [0.7, 1.3, 2.4]) {
      const swing = createDoorSwing(door()),
        seen = walk(swing, [walker(0.47, from, 0, way * pace)], 5 / pace);
      assert.equal(seen.through, 0);
      assert.equal(Math.sign(seen.widest), way, 'it goes the way they go');
      assert.ok(seen.nearest > 0.2, `the leaf keeps clear of them: ${seen.nearest} at ${pace}`);
      assert.ok(seen.fastest < 1.4 * Math.max(DOOR_SWING.pace, pace * 2), `no faster than a hand: ${seen.fastest} at ${pace}`);
      walk(swing, [], 3);
      assert.equal(swing.angle, 0, 'shut again, exactly as it was built');
    }
});

test('a door that opens one way only is open before one it comes towards is in its sweep', () => {
  const swing = createDoorSwing(door({ swings: 'in' })),
    seen = walk(swing, [walker(0.47, 3, 0, -1.3)], 4);
  assert.equal(seen.through, 0);
  assert.ok(seen.widest > 1.2);
  assert.ok(seen.nearest > 0.2, `${seen.nearest}`);
});

test('a leaf that stands ajar is put aside by one who would brush through it, one laid open is left alone', () => {
  const ajar = createDoorSwing(door({ rest: 0.5 }));
  assert.equal(walk(ajar, [walker(0.45, 2.5, 0, -1.2)], 4).through, 0);
  walk(ajar, [], 3);
  assert.equal(ajar.angle, 0.5);
  const open = createDoorSwing(door({ rest: 1.9 }));
  walk(open, [walker(0.5, 2.5, 0, -1.2)], 4);
  assert.equal(open.angle, 1.9);
});

test('nobody opens a door by standing near it, walking past it or stopping before it', () => {
  const swing = createDoorSwing(door()),
    still = [
      walker(0.4, 0.5, 0, 0),
      walker(-3, 0.45, 1.3, 0),
      walker(0.45, 2.5, 0, -1.2, { stopX: 0.45, stopZ: 0.6 }),
      walker(0.4, 3.4, 0, -1.3, { y: 4 }),
    ];
  still[2].vz = 0;
  walk(swing, still, 3);
  assert.equal(swing.angle, 0);
  assert.equal(swing.step(DT, [walker(0.45, 1, 0, -1.2, { stopX: 0.45, stopZ: 0.6 })]), false);
});

test('it stays open for a file of people and for one who stops in the doorway', () => {
  const swing = createDoorSwing(door()),
    file = [0, 1, 2, 3].map(i => walker(0.45, 2 + i * 0.9, 0, -1.2));
  assert.equal(walk(swing, file, 7).through, 0);
  const stands = createDoorSwing(door()),
    one = walker(0.45, 1.5, 0, -1.2);
  for (let i = 0; i < 400; i++) {
    if (one.z <= 0) one.vz = 0;
    one.z += one.vz * DT;
    stands.step(DT, [one]);
  }
  assert.ok(Math.abs(stands.angle) > 0.5, `${stands.angle}`);
});

test('a script may hold a door open, a cut puts it back, and one barred to the visitor stays shut for them', () => {
  const swing = createDoorSwing(door());
  swing.hold(1);
  for (let i = 0; i < 200; i++) swing.step(DT, []);
  assert.ok(Math.abs(swing.angle - 1) < 0.01);
  swing.settle();
  assert.equal(swing.angle, 0);
  swing.hold(-0.8);
  for (let i = 0; i < 200; i++) swing.step(DT, []);
  assert.ok(Math.abs(swing.angle + 0.8) < 0.01, 'out of the room as well');
  swing.hold(null);
  for (let i = 0; i < 200; i++) swing.step(DT, []);
  assert.equal(swing.angle, 0);
  const barred = createDoorSwing(door({ barred: true }));
  assert.equal(barred.step(DT, [walker(0.45, 0.6, 0, -2, { visitor: true })]), false);
  assert.equal(createDoorSwing(door()).step(DT, [walker(0.45, 0.6, 0, -2, { visitor: true })]), true);
});

// A room with a pair of leaves and a single door, its builders meshed as they are.
function doored() {
  const kit = createRoomKit({ shapes: createUnitShapes() }),
    R = kit.startRoom('doored', { x: 40, z: -20 });
  kit.wallRun(R, [-3, -2], [3, -2], 3, [{ at: 3, w: 2.4, h: 2.4, sill: 0, fill: kit.doorLeaf({ leaves: 2 }) }]);
  kit.wallRun(R, [3, 2], [-3, 2], 3, [{ at: 3, w: 1.1, h: 2.1, sill: 0, fill: kit.doorLeaf({ open: 0.6 }) }]);
  const g = new THREE.Group(),
    meshes = {};
  for (const name of ['wood', 'metal']) g.add((meshes[name] = new THREE.Mesh(R.B[name].build(), new THREE.MeshBasicMaterial())));
  return { R, g, meshes };
}

// The world places of all a group draws, in the order it is drawn.
function drawn(g) {
  g.updateMatrixWorld(true);
  const out = [],
    v = new THREE.Vector3();
  for (const m of g.children) {
    if (!m.visible) continue;
    const { attributes, index, drawRange } = m.geometry,
      all = index ? index.count : attributes.position.count,
      end = Math.min(all, drawRange.start + drawRange.count);
    for (let i = drawRange.start; i < end; i++) {
      v.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(m.matrixWorld);
      out.push([v.x, v.y, v.z]);
    }
  }
  return out;
}

test('a room draws nothing more for doors that rest, and each leaf on its hinge while it swings', () => {
  const { R, g, meshes } = doored();
  assert.equal(R.doors.length, 3);
  const [left, right] = R.doors;
  assert.ok(Math.abs(left.x + left.ux * left.width - (right.x + right.ux * right.width)) < 0.02, 'a pair meets in the middle');
  const before = drawn(g).length,
    here = { list: [], count: 0 },
    doors = createRoomDoors({ doors: R.doors, meshes, bodies: () => here });
  for (let i = 0; i < 30; i++) doors.step(DT);
  assert.equal(g.children.length, 2, 'nothing made at rest');
  assert.equal(doors.at(left.x, left.z), doors.list[0]);
  assert.equal(doors.at(right.x, right.z), doors.list[1]);
  assert.ok(doors.bars(left.x + left.ux * 0.3 + left.nx * 0.2, left.z + left.uz * 0.3 + left.nz * 0.2, 0.35), 'a shut leaf is in the way');
  assert.ok(!doors.bars(left.x + left.ux * 0.3 + left.nx * 0.9, left.z + left.uz * 0.3 + left.nz * 0.9, 0.35));

  here.list.push(walker(left.x + left.ux * 0.55, left.z + 0.9, 0, -1.2));
  here.count = 1;
  for (let i = 0; i < 60; i++) {
    here.list[0].z -= 1.2 * DT;
    doors.step(DT);
  }
  assert.ok(doors.list[0].angle < -0.6, `${doors.list[0].angle}`);
  assert.equal(doors.list[1].angle, 0);
  assert.equal(drawn(g).length, before, 'every corner is still drawn once');
  assert.ok(!meshes.wood.visible);
  const { wood } = R.doors[0].parts,
    leaf = g.children.find(m => m.visible && m.name === 'door leaf' && m.geometry.drawRange.count === wood[1] - wood[0]);
  assert.equal(leaf.geometry.attributes.position, meshes.wood.geometry.attributes.position, 'the same buffer');
  // its corners lie along the leaf's line as the swing has it
  const v = new THREE.Vector3(),
    { angle, door: d } = doors.list[0];
  let farthest = 0;
  for (let i = wood[0]; i < wood[1]; i++) {
    v.fromBufferAttribute(leaf.geometry.attributes.position, i).applyMatrix4(leaf.matrixWorld);
    const x = v.x - d.x,
      z = v.z - d.z,
      lx = d.ux * Math.cos(angle) + d.nx * Math.sin(angle),
      lz = d.uz * Math.cos(angle) + d.nz * Math.sin(angle);
    assert.ok(Math.abs(x * lz - z * lx) < 0.07, 'on the leaf’s line');
    farthest = Math.max(farthest, x * lx + z * lz);
  }
  assert.ok(Math.abs(farthest - d.width) < 0.02);

  here.count = 0;
  for (let i = 0; i < 240; i++) doors.step(DT);
  assert.ok(meshes.wood.visible && meshes.metal.visible);
  assert.equal(g.children.filter(m => m.visible).length, 2, 'the room whole again');
  assert.equal(createRoomDoors({ doors: [], meshes }), null);
});

test('a way out with a bar across it is barred to the visitor', () => {
  const { R, meshes } = doored(),
    { x, z, ux, width } = R.doors[2],
    solid = [{ x: x + (ux * width) / 2, z: z + 0.2, hx: 0.6, hz: 0.1, rot: 0 }];
  createRoomDoors({ doors: R.doors, meshes, solid });
  assert.deepEqual(
    R.doors.map(d => d.barred),
    [false, false, true],
  );
});

test('one who stops in the sweep of a leaf has room for their arms beside it', () => {
  const swing = createDoorSwing({ x: 0, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width: 0.9, height: 2.1, rest: 0 }),
    body = { x: 0.55, y: 0, z: -2, vx: 0, vz: 1.2, radius: 0.27, stopX: 0.55, stopZ: 0.5 };
  for (let i = 0; i < 400; i++) {
    body.z = Math.min(0.5, body.z + body.vz * (1 / 60));
    if (body.z === 0.5) body.vz = 0;
    swing.step(1 / 60, [body]);
  }
  const off = Math.abs(body.z * Math.cos(swing.angle) - body.x * Math.sin(swing.angle));
  assert.ok(off > 0.44, `the leaf stands ${off} m from their middle`);
});
