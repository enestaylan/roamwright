'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createStandardScenarios, parseMotionLabArgs } = require('./motion-lab.cjs');
const { createHorseScenarios } = require('./motion-lab-horse.cjs');

test('createStandardScenarios binds primary, partner, handover and carry prop names without consumer defaults', () => {
  const scenarios = createStandardScenarios({ primary: 'scout', partner: 'guard', handoverProp: 'scroll', carryProp: 'crate' });
  assert.deepEqual(Object.keys(scenarios), [
    'walk',
    'walkfront',
    'start',
    'run',
    'turn',
    'bow',
    'give',
    'punch',
    'draw',
    'duel',
    'parry',
    'slay',
    'kill',
    'poses',
    'hands',
    'talk',
    'kneel',
  ]);
  assert.ok(scenarios.walk.cast.scout);
  assert.equal(scenarios.give.steps[0][2], 'scroll');
  assert.equal(scenarios.duel.steps[2][3], 'guard');
  assert.ok(scenarios.poses.steps.some(s => s[1] === 'prop' && s[2] === 'crate' && s[3] === 'hand' && s[4] === 'scout'));
  assert.ok(scenarios.poses.steps.some(s => s[1] === 'prop' && s[2] === 'crate' && s[3] === 'hide'));
  assert.equal(scenarios.hands.view.bone, 'handR');
});

test('parseMotionLabArgs handles --list, --trace, inline JSON, and unknown scenario names', () => {
  const scenarios = createStandardScenarios();
  assert.equal(parseMotionLabArgs(['--list'], scenarios).list, true);
  const traced = parseMotionLabArgs(['--trace', 'walk', '{"dur":2,"cast":{},"steps":[],"view":{}}'], scenarios);
  assert.equal(traced.trace, true);
  assert.equal(traced.missing.length, 0);
  assert.deepEqual(
    traced.asked.map(([name]) => name),
    ['walk', 'own'],
  );
  const named = parseMotionLabArgs(['{"name":"hunter","dur":2,"cast":{},"steps":[],"view":{}}'], scenarios);
  assert.deepEqual(
    named.asked.map(([name]) => name),
    ['hunter'],
  );
  const bad = parseMotionLabArgs(['walk', 'nonexistent'], scenarios);
  assert.deepEqual(bad.missing, ['nonexistent']);
});

test('the scenarios of a horse are the rider’s and the leader’s, and begin once both stand', () => {
  const scenarios = createHorseScenarios({ rider: 'mara', leader: 'bram' });
  assert.equal(Object.keys(scenarios).length, 7);
  for (const [name, { cast, steps, dur, from, to, view }] of Object.entries(scenarios)) {
    assert.ok(name.startsWith('horse-') && cast.mara && view.follow === 'mara', name);
    assert.ok(steps.every(([time]) => time >= from && time < dur) && to === dur, `${name}: ${dur}`);
  }
  assert.ok(scenarios['horse-lead'].cast.bram && !scenarios['horse-rear'].cast.bram);
});
