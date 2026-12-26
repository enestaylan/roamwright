import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCalledDoor } from '../motion/rooms/called-door.js';

const run = (door, seconds, seen = []) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    door.tick(1 / 60);
    seen.push(door.angle);
  }
  return seen;
};

test('a called door opens as far as it is told, without a leap, and falls to when it is let go', () => {
  let turned = 0;
  const door = createCalledDoor({ width: 1.2, most: 1.5 }, angle => (turned = angle));
  assert.equal(door.tick(0.1), false); // nothing has been said yet
  door.open();
  const opening = run(door, 3);
  assert.ok(Math.abs(door.angle - 1.5) < 1e-3 && turned === door.angle);
  let last = 0,
    leap = 0;
  for (const angle of opening) {
    assert.ok(angle >= last);
    leap = Math.max(leap, angle - last);
    last = angle;
  }
  assert.ok(opening[0] < leap / 2, 'it gathers way');
  door.open(0.4);
  run(door, 3);
  door.open(0);
  run(door, 6);
  assert.equal(door.angle, 0);
  assert.equal(turned, 0);
});

test('a wide leaf takes longer, one that opens out turns the other way, and a reset shuts it at once', () => {
  const taken = width => {
    const door = createCalledDoor({ width });
    door.open();
    return run(door, 6).findIndex(angle => angle > 1.4);
  };
  assert.ok(taken(2.4) > 1.4 * taken(1));
  const out = createCalledDoor({ opens: 'out', most: 1.2, pace: 4 });
  out.open();
  run(out, 2);
  assert.ok(Math.abs(out.angle + 1.2) < 1e-3);
  out.reset();
  assert.equal(out.angle, 0);
  assert.equal(out.tick(0.1), false);
});
