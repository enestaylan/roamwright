// Going into a building in flight: which door draws a flyer, how close they may be to its walls, and the light that tells the door.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createCloseQuarters } from '../motion/visitor/close-quarters.js';
import { createPlayer } from '../motion/visitor/player.js';
import { createDoorLights } from '../rendering/world/door-lights.js';

const HALL = {
    name: 'hall',
    at: [40, -10],
    turn: 0.4,
    outline: [[0, 0], [0, 12], [16, 12], [16, 0]], // prettier-ignore
    storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [8, 12], wide: 1.8 }] } }],
  },
  FRAME = 1 / 60;

function flyerBefore({ out, high, beside = 0, turned = 0, plan = HALL }) {
  const building = readBuilding(plan),
    spaces = createSpaces({ id: 'yard', flyable: true, bound: 300 }),
    { player, input, update } = createPlayer(spaces, { fly: 24, flyFast: 70, flyRoom: 4.5, solidClearance: 1.2 }),
    [door] = doorsOut(plan),
    prisms = createPrismField(buildingSolids(building));
  spaces.addOverhead(prisms);
  spaces.solids.add(prisms);
  spaces.space.quarters = createCloseQuarters([building]);
  Object.assign(player, {
    x: door.x + door.nx * out - door.nz * beside,
    y: door.y + high,
    z: door.z + door.nz * out + door.nx * beside,
  });
  player.yaw = Math.atan2(player.x - door.x, player.z - door.z) + turned;
  player.pitch = -Math.atan2(high - 1.7, out);
  input.fly = true;
  input.forward = 1;
  const past = () => (player.x - door.x) * door.nx + (player.z - door.z) * door.nz; // metres before the door, under 0 within
  return { player, input, door, past, go: seconds => { for (let i = 0; i < seconds * 60; i++) update(FRAME); } }; // prettier-ignore
}

test('who flies at a door comes in by it, from above and from the side, and slowly', () => {
  for (const from of [
    { out: 20, high: 6 },
    { out: 16, high: 2, beside: 6 },
    { out: 14, high: 9, beside: -4, turned: 0.05 },
  ]) {
    const { player, past, go } = flyerBefore(from);
    go(5);
    assert.ok(past() < -1 && player.close === 1, `${JSON.stringify(from)}: ${past()} m before the door`);
    assert.ok(Math.hypot(player.vx, player.vz) < 5);
  }
});

test('in a high glazed front one is drawn to the doors, not to the glass over and between them', () => {
  const front = { at: [8, 12], wide: 1.8, high: 2.3, glazed: { wide: 7, high: 3.2, across: 7, doors: [0.2, 0.8] } },
    plan = { ...HALL, storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [front] } }] };
  const [door] = readBuilding(plan).doors;
  assert.ok(door.opening.high > door.high && door.opening.wide > door.wide, 'the front is larger than its door');
  for (const from of [
    { out: 14, high: 6 },
    { out: 9, high: 4, beside: 2 },
  ]) {
    const { past, go } = flyerBefore({ ...from, plan });
    go(5);
    assert.ok(past() < -1, `${JSON.stringify(from)}: ${past()} m before the door`);
  }
});

test('who flies past a door, or away from it, is left alone, and one on foot is close to nothing', () => {
  const { player, input, go, past } = flyerBefore({ out: 6, high: 3, turned: Math.PI / 2 });
  go(0.4);
  assert.ok(player.close === 0 && Math.abs(past() - 6) < 0.3 && Math.hypot(player.vx, player.vz) > 15);
  input.fly = false;
  go(0.1);
  assert.equal(player.close, 0);
});

test('the doors have their glow and the main one its pillar, and none is shown to who is within', () => {
  const parent = new THREE.Group(),
    doors = doorsOut(HALL).map(door => ({ ...door, isMain: true })),
    lights = createDoorLights({ parent, camera: new THREE.PerspectiveCamera(), doors, topAt: () => 9, look: { fill: 0, near: [4, 18] } });
  assert.ok(doors[0].wide === 1.8 && doors[0].high > 1.9);
  lights.update(FRAME, { night: 0.5 });
  const [group] = parent.children;
  assert.ok(group.visible && group.children.length === 2 && group.children[0].geometry.instanceCount === 1);
  const { uniforms } = group.children[0].material;
  assert.equal(uniforms.fill.value, 0);
  assert.deepEqual(uniforms.spans.value.toArray().slice(0, 2), [4, 18]);
  assert.ok(uniforms.strength.value > 0);
  lights.update(FRAME, { isShown: false });
  assert.equal(group.visible, false);
  lights.dispose();
  assert.equal(parent.children.length, 0);
});

test('the pillar of a door under a porch stands out before the porch, and one of a house not yet standing waits', () => {
  const parent = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(),
    door = { x: 0, y: 1, z: 0, nx: 0, nz: 1, wide: 2, high: 2.3, isMain: true };
  let porch = 0; // metres its roof comes out before the wall
  const lights = createDoorLights({ parent, camera, doors: [door], topAt: (x, z) => (porch && z < porch ? 5 : 0), groundAt: () => 0 }),
    pillar = parent.children[0].children[1];
  const { closeGlow, fill, spans } = parent.children[0].children[0].material.uniforms;
  assert.ok(closeGlow.value > 0 && closeGlow.value < 0.15 && spans.value.x >= 5);
  assert.equal(fill.value, closeGlow.value);
  lights.update(1, {});
  assert.equal(pillar.position.z, 0.9, 'nothing stands there yet');
  porch = 4;
  lights.update(1, {});
  assert.ok(pillar.position.z >= 4 && pillar.position.z < 4.7 && pillar.position.y === 0, String(pillar.position.z));
  lights.dispose();
});
