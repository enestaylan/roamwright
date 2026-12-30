import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { slackenAtBorder } from '../motion/visitor/soft-border.js';

const land = { cx: 0, cz: 0, bx: 470, bz: 470 };

test('only what leads out of the land is taken from a traveller', () => {
  const going = { x: 460, z: 0, vx: 4, vz: 2 },
    turning = { x: 460, z: 0, vx: -4, vz: 2 };
  slackenAtBorder(going, land, 40, 4);
  slackenAtBorder(turning, land, 40, 4);
  assert.deepEqual([going.vx, going.vz, turning.vx, turning.vz], [1, 2, -4, 2]);
  const around = { x: 0, z: 465, vx: 3, vz: 4 };
  slackenAtBorder(around, { ...land, round: true }, 40, 4);
  assert.deepEqual([around.vx, around.vz], [3, 0.5]);
});

test('whoever runs out of a land with a soft border comes to stand before its end, and gets back at once', () => {
  const spaces = createSpaces({ id: 'plain', flyable: true, ground: () => 0, bound: 100, softBorder: 30 }),
    { player, input, update } = createPlayer(spaces);
  Object.assign(player, { x: 60, y: 1.7, z: 0, yaw: -Math.PI / 2 });
  input.forward = 1;
  input.run = true;
  let before = 60;
  for (let i = 0; i < 60 * 40; i++) {
    update(1 / 60);
    assert.ok(player.x - before < 0.2, 'no jump');
    before = player.x;
  }
  assert.ok(player.x > 98 && player.x < 100, `stands at ${player.x}`);
  assert.ok(Math.abs(player.vx) < 0.05);
  input.forward = -1;
  for (let i = 0; i < 120; i++) update(1 / 60);
  assert.ok(player.x < before - 5);
});
