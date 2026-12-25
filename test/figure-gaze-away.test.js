import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureGaze } from '../motion/people/figure-gaze.js';
import { STAGE_EVENTS } from '../motion/people/stage-reactions.js';

const player = (x, z, yaw, seed) => ({ x, y: 0, z, yaw, seed, height: 1.8, pose: 'talk', inScene: true, active: true, space: 'land' });

test('two who speak close to each other hold and leave each other’s eyes', () => {
  const { heed, lookOf, setGaze } = createFigureGaze(),
    a = player(0, 0, 0.5, 0.3), // turned a little past the other, who stands an arm's length before them
    b = player(0, 0.9, Math.PI, 0.7);
  setGaze([a, b]);
  heed(b);
  heed(a);
  const share = (who, i) => {
    let away = 0;
    for (let t = 0; t < 240; t += 0.1) {
      const { yaw, pitch } = lookOf(who, i, t),
        straight = who === a ? -0.45 : 0;
      if (pitch < -0.1 && Math.abs(yaw - straight) > 0.1) away++;
    }
    return away / 2400;
  };
  const speaking = share(a, 0),
    listening = share(b, 1);
  assert.ok(speaking > 0.04 && speaking < 0.3, `the speaker looks away ${speaking}`);
  assert.ok(listening < speaking, `the listener less: ${listening}`);
  // most of the time a speaker so near is looking at the one before them
  let on = 0;
  for (let t = 0; t < 240; t += 0.1) if (Math.abs(lookOf(a, 0, t).yaw + 0.45) < 0.2) on++;
  assert.ok(on / 2400 > 0.6, `${on / 2400}`);
});

test('a second blade drawn while a bystander is still startled does not start the startle over', () => {
  const { lookOf, setGaze } = createFigureGaze(),
    onlooker = player(0, 0, 0, 0),
    first = player(-1, 3, Math.PI, 0.2),
    second = player(1, 3, Math.PI, 0.6);
  setGaze([onlooker, first, second]);
  const ageAt = t => lookOf(onlooker, 0, t).threatAge;
  assert.equal(ageAt(1), -1);
  first.armed = true;
  assert.equal(ageAt(1.1), -1, 'nobody answers at once');
  const age = ageAt(1.7);
  assert.ok(age > 0 && age < 0.6 - STAGE_EVENTS.blow.delay[0]);
  second.armed = true;
  assert.ok(Math.abs(ageAt(1.75) - age - 0.05) < 1e-9, 'the first startle runs on');
  assert.equal(ageAt(2.6), -1, 'and is over in its own time');
  first.armed = false;
  assert.equal(ageAt(2.7), -1);
  first.armed = true;
  ageAt(2.8);
  assert.ok(ageAt(3.35) > 0, 'a blade drawn after it startles anew');
});

test('a blade drawn does not startle a crowd in one instant: each notices it in their own time', () => {
  const { lookOf, setGaze } = createFigureGaze(),
    crowd = Array.from({ length: 6 }, (_, i) => player(0.5 * i - 1.25, 0, 0, i / 6)),
    fighter = player(0, 3, Math.PI, 0.5);
  setGaze([...crowd, fighter]);
  crowd.forEach((a, i) => assert.equal(lookOf(a, i, 1).threatAge, -1));
  fighter.armed = true;
  const starts = crowd.map(() => []);
  for (let f = 0; f <= 140; f++) crowd.forEach((a, i) => lookOf(a, i, 1.1 + f / 100).threatAge >= 0 && starts[i].push(f / 100));
  const from = starts.map(start => start[0]);
  assert.ok(Math.min(...from) >= STAGE_EVENTS.blow.delay[0] - 0.01, `the quickest after ${Math.min(...from)} s`);
  assert.ok(Math.max(...from) <= 0.52 && Math.max(...from) - Math.min(...from) > 0.1, `the slowest after ${Math.max(...from)} s`);
  const lengths = starts.map(start => start.length);
  assert.ok(Math.max(...lengths) - Math.min(...lengths) <= 1, 'and each startle runs its whole length');
});
