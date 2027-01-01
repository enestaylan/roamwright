import assert from 'node:assert/strict';
import test from 'node:test';
import { createCatchGame } from '../motion/towns/catch-game.js';

test('a pair passes from hand to hand on sloping ground, following the throw and taking different pauses', () => {
  const { figures, ball, update } = createCatchGame({
    places: [
      [0, 1],
      [6, 1],
    ],
    heightAt: x => x / 10,
    looks: ['short sleeves', 'long sleeves'],
    seed: 4,
  });
  assert.deepEqual(
    figures.map(f => f.look),
    ['short sleeves', 'long sleeves'],
  );
  const catches = [],
    waits = new Set();
  let peak = 0,
    held = 0;
  for (let frame = 0; frame < 1200; frame++) {
    const { x, y, z } = ball;
    update(1 / 60);
    assert.ok(Math.hypot(ball.x - x, ball.y - y, ball.z - z) < 0.21);
    assert.ok(ball.y > 1.1 + ball.x / 10);
    peak = Math.max(peak, ball.y);
    if (ball.x === x) {
      const n = x < 3 ? 0 : 1;
      if (!held) catches.push(n);
      assert.equal(figures[n].play.as, 'hold');
      assert.ok(Math.abs(ball.y - figures[n].ground - 1.18) < 1e-6);
      held++;
    } else if (held) {
      waits.add(held);
      held = 0;
    }
  }
  assert.deepEqual(catches.slice(0, 5), [0, 1, 0, 1, 0]);
  assert.ok(waits.size > 2 && peak > 2 && figures.every(f => f.gaze.heed > 0));
});

test('the pair and ball come and go together with no obstacle left on the empty lawn', () => {
  const traffic = [],
    { figures, ball, update } = createCatchGame({
      places: [
        [0, 0],
        [4, 0],
      ],
      heightAt: () => 0,
      traffic,
      hours: [
        [10, 1],
        [20, 0],
      ],
      hour: 20,
    });
  assert.ok(!ball.on && figures.every(f => !f.out));
  update(1 / 60, 10);
  assert.ok(ball.on && figures.every(f => f.out));
  assert.ok(traffic[0].x0 < 0);
  update(1 / 60, 20);
  assert.ok(!ball.on && figures.every(f => !f.out));
  assert.equal(traffic[0].x0, Infinity);
});
