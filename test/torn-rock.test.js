// A mountain that hangs free: its outline, its body, its near stones and roosts, its gate, and the ground that goes with it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { rockRoosts } from '../geometry/land/rock-roosts.js';
import { createTornRock } from '../geometry/land/torn-rock.js';
import { createTornRockShape } from '../geometry/land/torn-rock-shape.js';
import { createNoise } from '../math/numbers/noise.js';
import { createMovingGround } from '../motion/solids/moving-ground.js';
import { createSolidField } from '../motion/solids/solid-field.js';
import { createGateInRock } from '../motion/visitor/gate-in-rock.js';
import { createLooseStones } from '../rendering/land/loose-stones.js';
import { tornRockMesh } from '../rendering/land/torn-rock-mesh.js';
import { createGateLight } from '../rendering/light/gate-light.js';
import { stepsAhead } from '../runtime/frames/steps-ahead.js';

const noise = createNoise(7),
  shape = {
    low: -30,
    high: 22,
    profile: [[-30, 0], [-16, 9], [0, 15], [12, 12], [22, 5]], // prettier-ignore
    fangs: [[4, -3, -27, 7, -12]],
    caves: [[Math.PI, 2, 4, 3, 5]],
    gate: { a: 0, y: 4, half: 2, height: 4, depth: 6 },
    crown: { from: 12, base: 13, rise: 4, foot: 14, peaks: [[-6, -5, 21, 4]], bench: { at: [0, 0], half: [4, 4], level: [15, 0, 0] } },
    shoulders: 4,
    buttresses: 3,
  },
  blocks = [
    { at: [0, 14, 0], lean: [0, 0], across: 1.4 },
    { at: [0, -8, 0], lean: [0.1, 0.05], across: 2.2 },
  ];

test('the outline holds rock within it, open hollows and a gate cut level into its wall', () => {
  const rock = createTornRockShape(shape, { noise, seed: 7 }),
    { at, y } = rock.gate;
  assert.ok(rock.within(0, -5, 0) && !rock.within(60, 0, 0) && !rock.within(0, 23, 0) && !rock.within(0, -31, 0));
  assert.ok(!rock.within(at[0] - 2, y + 1, at[2]), 'the gate is open');
  assert.ok(rock.within(at[0] - 9, y + 1, at[2]), 'rock lies behind it');
  assert.equal(rock.hollows.length, 1);
  assert.equal(rock.bench(0, 0), 1);
});

const built = createTornRock({ shape, blocks, reach: 34 }, { noise, seed: 7 }).whole();

test('its body has corners, colours, stones and a keep-out, and birds find places on it', () => {
  const { position, normal, color, face, field, grit, stones, hollows, perches } = built,
    corners = position.length / 3;
  assert.ok(corners > 3000 && normal.length === corners * 4 && color.length === corners * 4 && face.length === corners * 4);
  const { distance } = createSolidField(field);
  assert.ok(distance(0, -5, 0) < 0 && distance(40, 0, 0) > 10);
  assert.ok(tornRockMesh(built, new MeshBasicMaterial()).geometry.boundingSphere.radius < 60);
  const loose = createLooseStones({ grit, stones, material: new MeshBasicMaterial() });
  loose.update(new Vector3(0, 16, 0));
  assert.ok(loose.meshes.some(mesh => mesh.count > 0));
  loose.update(new Vector3(0, 900, 0));
  assert.ok(loose.meshes.every(mesh => mesh.count === 0));
  const flat = { at: () => 0 },
    { nests, bare } = rockRoosts({ hollows: [{ ...hollows[0], y: 2 }], perches, ground: flat, distance: () => 5, asks: { most: 2 } });
  assert.equal(nests[0][1], 0, 'a nest lies on the floor of the hollow');
  assert.ok(nests.length + bare.length === 1 + perches.length / 4);
});

test('one goes in at the gate once, and is set down before it', () => {
  const gate = { a: 0, at: [40, 0, 0], y: 0, half: 3, height: 6, depth: 10 },
    way = createGateInRock(gate);
  assert.deepEqual([60, 38, 34, 33, 60, 34].map(x => way.enters(x, 2, 0)), [false, false, true, false, false, true]); // prettier-ignore
  way.enters(60, 2, 0);
  way.disarm();
  assert.equal(way.enters(34, 2, 0), false);
  assert.deepEqual(way.before, [49, 3, 0]);
  const light = createGateLight(gate);
  light.update(new Vector3(100, 0, 0), { width: 800, height: 600 });
  assert.equal(light.mesh.visible, true);
  light.update(new Vector3(2000, 0, 0), { width: 800, height: 600 });
  assert.equal(light.mesh.visible, false);
});

test('ground that turns is stood on where it now lies', () => {
  const raft = new Group();
  raft.position.set(100, 2, 0);
  raft.rotation.y = Math.PI / 2;
  const own = { heightAt: (x, z) => (x > 4 && Math.abs(z) < 1 ? 1 : 0), blocked: (x, y, z, toX) => toX > 8 },
    ground = createMovingGround(raft, { reach: 10, below: -1, above: 6, on: () => own }),
    [x, z] = ground.point([5, 0]);
  assert.equal(ground.at(x, z, Infinity), 3);
  assert.equal(ground.at(130, 0, Infinity), -Infinity);
  assert.equal(ground.wallBetween(x, z, ...ground.point([9, 0]), 2.5), true);
  assert.equal(ground.wallBetween(x, z, ...ground.point([6, 0]), 2.5), false);
});

test('what is built ahead is ready once it stands, and stands at once when it must', async () => {
  let made = 0,
    stopped = false;
  const work = function* () {
      for (; made < 3; made++) yield;
    },
    ahead = stepsAhead(work(), { prepare: async signal => signal.addEventListener('abort', () => (stopped = true)) });
  ahead.step();
  assert.deepEqual([made, ahead.built()], [0, false]);
  ahead.stepNow();
  await ahead.between(async () => {});
  assert.equal(ahead.built(), true);
  ahead.finish();
  assert.deepEqual([made, stopped], [3, true]);
});
