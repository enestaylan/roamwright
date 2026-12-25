// The hand that helps a body up or down goes to its place and comes away by degrees: no arm is elsewhere in one frame.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DT, LOOK, people, pipeline, play } from './figure-stage.js';

const person = people();

test('no arm jumps when a figure sits down, gets up from its back or rises from a crouch', () => {
  for (const seed of [0.2, 0.8])
    for (const [from, to] of [
      ['crouch', 'sit'],
      ['lie', 'sit'],
      ['idle', 'sit'],
      ['sit', 'idle'],
      ['crawl', 'crouch'],
    ]) {
      const { clock, motion } = pipeline(),
        a = person(LOOK, { seed });
      a.pose = from;
      play(motion, [a], 2.5, clock);
      const arms = [a.armL, a.armR, a.foreL, a.foreR],
        was = arms.map(o => o.quaternion.clone());
      a.pose = to;
      let most = 0;
      for (let i = 0; i < 2 / DT; i++) {
        play(motion, [a], DT, clock);
        arms.forEach((o, k) => {
          most = Math.max(most, o.quaternion.angleTo(was[k]));
          was[k].copy(o.quaternion);
        });
      }
      assert.ok(most < 0.35, `${from} to ${to}: an arm turns ${most.toFixed(2)} in a frame`);
    }
});
