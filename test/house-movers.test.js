import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, MeshBasicMaterial } from 'three';
import { houseMovers } from '../motion/towns/house-movers.js';
import { createGameBall } from '../rendering/people/game-ball.js';

const plan = {
    name: 'hall',
    ...{ at: [100, 50], y: 2, turn: Math.PI / 2 },
    outline: [[0, 0], [0, 20], [32, 20], [32, 0]], // prettier-ignore
    storeys: [{ height: 7, rooms: { name: 'hall', doors: [{ at: [16, 0] }] } }],
  },
  rows = [
    {
      game: {
        court: { x: 16, z: 10 },
        many: 3,
        hours: [
          [17, 0],
          [17.1, 1],
          [21, 1],
        ],
      },
    },
  ];

test('a game stands on its court in the world, and its ball is drawn while it is played', () => {
  const movers = houseMovers({ plan, rows, hour: 18 }),
    parent = new Group(),
    ball = createGameBall(parent, new MeshBasicMaterial());
  assert.equal(movers.length, 1);
  assert.ok(movers[0].inRooms, 'the lamps of the rooms light them');
  for (let i = 0; i < 40; i++) movers[0].update(0.1, 18);
  ball.follow(movers, 0.1);
  assert.ok(ball.mesh.visible);
  assert.ok(Math.hypot(ball.mesh.position.x - 110, ball.mesh.position.z - 34) < 20, `${ball.mesh.position.toArray()}`);
  assert.ok(ball.mesh.position.y > 2 && ball.mesh.position.y < 8);
  ball.follow([], 0.1);
  assert.equal(ball.mesh.visible, false);
  ball.dispose();
  assert.equal(parent.children.length, 0);
});
