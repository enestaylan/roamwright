import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, MeshBasicMaterial } from 'three';
import { houseMovers, houseMoversInSteps } from '../motion/towns/house-movers.js';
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

test('two turned bowling lanes play beside a court, clear the pins in order and hide with their crowds', () => {
  const lanes = [1, -1].map((side, i) => ({
    game: {
      lane: { x: 6 + i * 4, y: -4, z: 19, side },
      offset: i ? -1.5 : 0,
      hours: [
        [8, 0],
        [10, 1],
        [20, 1],
        [22, 0],
      ],
    },
  }));
  const movers = houseMovers({ plan, rows: [...lanes, ...rows], hour: 18 }),
    parent = new Group(),
    drawing = createGameBall(parent, new MeshBasicMaterial()),
    [first, second] = movers;
  let visible = false;
  for (const game of movers) game.ball.shown = () => visible;
  const draw = (seconds, hour = 18) => {
    for (const game of movers) game.update(seconds, hour);
    drawing.follow(movers, seconds);
  };
  // Leave before the first visit. No equipment has been made yet.
  drawing.follow(movers, 0);
  assert.deepEqual(parent.children, [drawing.mesh]);
  drawing.follow(undefined, 0);
  visible = true;
  draw(0.2);
  const racks = parent.children.filter(m => m.isInstancedMesh);
  assert.equal(racks.length, 2);
  assert.equal(racks[0].geometry, racks[1].geometry);
  assert.ok(racks.every(r => r.count === 10 && r.visible));
  assert.ok(drawing.mesh.visible);
  assert.ok(first.ball.x < 119 && first.ball.y > -1.8);
  assert.ok(second.ball.inHand && !first.ball.inHand);
  const pins = first.bowling.pins;
  for (let i = 0; i < 150; i++) draw(1 / 60);
  assert.equal(first.ball.bounces, 1);
  assert.equal(second.ball.bounces, 0);
  assert.ok(pins[0].tilt > 0 && pins[9].tilt === 0);
  draw(1.5);
  assert.equal(racks[0].count, 0);
  draw(1.5);
  assert.equal(racks[0].count, 10);
  assert.ok(pins.every(p => p.tilt === 0 && p.y === 0));
  visible = false;
  draw(0.1);
  assert.ok(parent.children.every(m => !m.visible));
  visible = true;
  draw(0.1, 23);
  assert.ok(racks.every(r => r.visible && r.count === 10));
  assert.ok(!first.ball.on && !second.ball.on);
  draw(0.1);
  assert.ok(first.ball.on && first.figures[0].out === 1);
  drawing.dispose();
  assert.equal(parent.children.length, 0);
});

test('laying a house in steps gives back the page before anyone moves and keeps the same paths', () => {
  const hall = {
    ...plan,
    storeys: [
      {
        height: 7,
        rooms: {
          name: 'hall',
          doors: [
            { at: [0, 6], wide: 2 },
            { at: [32, 6], wide: 2 },
          ],
        },
      },
    ],
  };
  const told = { plan: hall, rows: [{ room: 'hall', does: 'pass', many: 18 }], hour: 12, seed: 7 };
  const together = houseMovers(told);
  const work = houseMoversInSteps(told);
  let turns = 0,
    step = work.next();
  while (!step.done) {
    turns++;
    step = work.next();
  }
  const spread = step.value;
  assert.ok(turns >= 5, 'breaks before and between the rooms, placement and games');
  const poses = movers => movers.flatMap(m => m.figures.map(({ x, y, z, yaw, ax, az }) => [x, y, z, yaw, ax, az]));
  assert.ok(poses(spread).length >= 10);
  assert.deepEqual(poses(spread), poses(together));
  for (let i = 0; i < 60; i++) for (const mover of [...together, ...spread]) mover.update(1 / 60, 12);
  assert.deepEqual(poses(spread), poses(together));
});
