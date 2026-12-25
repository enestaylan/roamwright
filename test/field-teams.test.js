import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldTeamAt, placeFieldCrew } from '../motion/towns/field-teams.js';

const route = { xW: 0, xE: 10, zA: 2, spacing: 2, pace: 1, ease: 2, turn: 4 };
const at = t => fieldTeamAt(route, t, {});

test('rows, headlands and clock wrap', () => {
  assert.deepEqual(at(0), { T: 32, x: 10, z: 2, yaw: -Math.PI / 2 });
  assert.deepEqual(at(12), { T: 32, x: 0, z: 2, yaw: -Math.PI / 2 });
  assert.ok(Math.abs(at(14).x + 1) < 1e-12);
  assert.ok(Math.abs(at(14).z - 3) < 1e-12);
  assert.deepEqual(at(16), { T: 32, x: 0, z: 4, yaw: Math.PI / 2 });
  assert.ok(Math.abs(at(30).x - 11) < 1e-12);
  assert.deepEqual(at(32), at(0));
  assert.deepEqual(at(-2), at(30));
});

test('crew offsets, initial placement, movement and guide heading', () => {
  const crew = [
    { ax: 20, az: 20, yaw: 0, travel: 0 },
    { ax: 20, az: 20, yaw: 0, travel: 0 },
  ];
  const team = {
    first: 0,
    offsets: [
      [1, 2],
      [0, -1],
    ],
    guide: 1,
  };
  placeFieldCrew(crew, team, { x: 0, z: 0, yaw: Math.PI / 2 }, 0, 0.5);
  assert.ok(Math.abs(crew[0].ax - 2) < 1e-12);
  assert.ok(Math.abs(crew[0].az + 1) < 1e-12);
  assert.equal(crew[0].speed, 0);
  placeFieldCrew(crew, team, { x: 0.5, z: 0, yaw: Math.PI / 2 }, 1, 0.5);
  assert.equal(crew[0].speed, 0.5);
  assert.equal(crew[0].travel, 0.5);
  assert.equal(crew[1].yaw, Math.PI / 2);
});
