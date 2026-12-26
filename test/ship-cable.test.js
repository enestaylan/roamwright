import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { woodLitter } from '../geometry/props/litter-parts.js';
import { slungThreads } from '../geometry/props/line-parts.js';
import { plankDoor, roundLight } from '../geometry/props/plank-door.js';
import { ropeTurns } from '../geometry/props/rope-parts.js';
import { hullShells } from '../geometry/props/hull-growth.js';
import { cableBitt, cableCheeks } from '../geometry/props/ship-cable.js';
import { shipLines } from '../geometry/ships/ship-lines.js';
import { createAnchorCable } from '../rendering/ships/anchor-cable.js';

function builtOf(part, told) {
  const builder = new GeometryBuilder(),
    joints = part(builder, { seed: 3, ...told }),
    geometry = builder.build();
  geometry.computeBoundingBox();
  return { joints, geometry, box: geometry.boundingBox, triangles: (geometry.index ?? geometry.attributes.position).count / 3 };
}
const placeOf = joint => new Vector3().setFromMatrixPosition(joint.at);

test('a cable goes over its cheeks and is made fast on its bitt', () => {
  const cheeks = builtOf(cableCheeks, { out: 0.5, inboard: 0.4, knee: 0.6 });
  assert.ok(cheeks.box.max.z > 0.5 && cheeks.box.min.z < -0.38 && cheeks.box.min.y < -0.55);
  assert.ok(Math.abs(placeOf(cheeks.joints.lead).z - 0.5) < 1e-6);
  const bitt = builtOf(cableBitt, { high: 1.1, from: [1.4, 1, 0] });
  assert.ok(bitt.box.max.x > 1.38 && bitt.box.max.y > 1.1);
  const turns = builtOf(ropeTurns, { wide: 0.2, turns: 5, thick: 0.03 });
  assert.ok(Math.abs(turns.box.max.x - 0.13) < 0.01 && Math.abs(turns.box.max.y - 0.17) < 0.02);
});

test('an anchor goes down by as much cable as is paid out, its knots as they leave the lead', () => {
  const ship = new Group(),
    cable = createAnchorCable({ from: [1, 5, 2], size: 1.5, knots: [2, 6], material: new MeshBasicMaterial(), parent: ship }),
    named = name => cable.group.children.find(mesh => mesh.name === name);
  cable.pay(4);
  assert.equal(named('The anchor').position.y, -4);
  assert.equal(named('Its cable').scale.y, 4);
  assert.deepEqual([named('The knot at 2 m').visible, named('The knot at 6 m').visible], [true, false]);
  assert.deepEqual(cable.group.position.toArray(), [1, 5, 2]);
  cable.dispose();
  assert.equal(ship.children.length, 0);
});

test('shells sit on the hull they follow, and not on another', () => {
  const lines = shipLines({ L: 16, beam: 3.8, draught: 2.4, waist: 2 }),
    { geometry } = builtOf(hullShells, { lines, clusters: 12, along: [-8, 8], up: [-0.8, 0.2] }),
    { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)],
      [side] = lines.frame(z, lines.uAt(z, y));
    assert.ok(Math.abs(Math.abs(x) - side) < 0.14, `${x} beside ${side}`);
  }
  assert.throws(() => builtOf(hullShells, {}), /lines/);
});

test('a plank door is as wide and high as it is told, its handle away from its hinges', () => {
  const left = builtOf(plankDoor, { wide: 1, high: 2, frame: 0.1 }),
    right = builtOf(plankDoor, { wide: 1, high: 2, hinged: 'right' });
  assert.ok(Math.abs(left.box.max.x - 0.63) < 0.02 && Math.abs(left.box.max.y - 2.11) < 0.02);
  assert.ok(placeOf(left.joints.handle).x > 0.3 && placeOf(right.joints.handle).x < -0.3);
  assert.ok(builtOf(plankDoor, { detail: 2 }).triangles < left.triangles / 2);
  const light = builtOf(roundLight, { wide: 0.6, board: 0 }).box;
  assert.ok(Math.abs(light.max.x - 0.29) < 0.015 && Math.abs(light.max.y - 0.29) < 0.015);
});

test('litter lies on the ground, none where none is to be; threads that hang in more steps hang rounder', () => {
  const groundAt = (x, z) => 0.3 * x + 0.1 * z,
    { geometry } = builtOf(woodLitter, { groundAt, keeps: x => (x > 0 ? 1 : 0), long: [0.1, 0.2], thick: 0.01, count: 300 }),
    { position, normal } = geometry.attributes;
  assert.ok(position.count > 300);
  for (let i = 0; i < position.count; i++) {
    assert.ok(position.getX(i) > -0.21 && normal.getY(i) > 0);
    assert.ok(Math.abs(position.getY(i) - groundAt(position.getX(i), position.getZ(i))) < 0.03);
  }
  const deep = told => builtOf(slungThreads, { points: [[0, 3, 0], [4, 3, 0]], strands: 1, sag: 1, vary: 0, ...told }); // prettier-ignore
  assert.ok(Math.abs(deep({ steps: 12 }).box.min.y - 2) < 0.02);
  assert.ok(deep({ steps: 12 }).triangles > deep({}).triangles);
});
