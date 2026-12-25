import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, presetOf } from '../runtime/device/quality-store.js';
import { createQualityLadder } from '../runtime/device/quality-ladder.js';

const steps = [
  {
    name: 'shadow',
    words: 'shadows',
    settings: [{ shadow: 2048 }, { shadow: 1024 }],
    down: [{ card: 0.1, script: 1, memory: 24, loss: 1 }],
  },
  { name: 'mirror', settings: [{ mirror: true }, { mirror: false }], down: [{ card: 1, script: 0.1, loss: 0.8 }] },
  {
    name: 'size',
    settings: [{ size: 1 }, { size: 0.9 }, { size: 0.7 }],
    down: [
      { card: 0.5, script: 0, memory: 20, loss: 5 },
      { card: 0.2, script: 0, memory: 5, loss: 0.2 },
    ],
  },
  { name: 'relief', shades: true, settings: [{ relief: true }, { relief: false }], down: [{ card: 0.1, loss: 9 }] },
  { name: 'casting', settings: [{ casts: 99 }, { casts: 9 }], down: [{ card: 0, script: 0, loss: 0.1 }] },
];
const frame = { card: 1.5, script: 1 };
/** The steps each level changes beside the one below it. */
function changes({ placeOf }, levels) {
  return levels.slice(2).map((level, i) => {
    const before = placeOf(levels[i + 1]);
    return Object.entries(placeOf(level))
      .filter(([name, setting]) => setting !== before[name])
      .map(([name]) => name);
  });
}

test('going up, what the eye gains most by for its cost on the slow side comes first', () => {
  const ladder = createQualityLadder({ steps, frame });
  assert.deepEqual(ladder.orders.card, ['low', 'medium', 'medium+card1', 'medium+card2', 'medium+card3', 'high']);
  assert.deepEqual(changes(ladder, ladder.orders.card), [['size', 'relief'], ['size'], ['shadow'], ['mirror', 'casting']]);
  assert.deepEqual(changes(ladder, ladder.orders.script), [['size', 'relief'], ['size'], ['mirror'], ['shadow', 'casting']]);
  assert.equal(new Set(ladder.names).size, ladder.names.length);
  assert.deepEqual([ladder.names[0], ladder.names[1], ladder.names.at(-1)], ['low', 'medium', 'high']);
});

test('what builds shaders, and what gains nothing, has no level of its own', () => {
  const ladder = createQualityLadder({ steps, frame });
  assert.equal(ladder.figuresOf('medium').relief, false);
  assert.equal(ladder.figuresOf('medium+card1').relief, true);
  assert.deepEqual(ladder.figuresOf('high'), { shadow: 2048, mirror: true, size: 1, relief: true, casts: 99 });
});

test('it reckons what a level costs beside another, without the steps idle in this place', () => {
  const { timesOf } = createQualityLadder({ steps, frame });
  assert.ok(Math.abs(timesOf('medium', 'high').card - (1.5 + 1.9) / 1.5) < 1e-9);
  assert.ok(Math.abs(timesOf('high', 'medium+card3').card - 2.4 / 3.4) < 1e-9);
  assert.deepEqual(timesOf('high', 'medium+card3', ['mirror']), { card: 1, script: 1 });
  assert.equal(timesOf('medium', 'low'), null, 'a preset off the ladder is not known');
  assert.equal(createQualityLadder({ steps }).timesOf('medium', 'high'), null);
});

test('it says what a level belongs to, what is reduced and whether a page may open there', () => {
  const ladder = createQualityLadder({ steps, frame, opensWithin: 30 });
  assert.deepEqual([...new Set(ladder.names.map(presetOf))], LEVELS);
  assert.deepEqual(ladder.reduced('medium+card3'), ['mirror', 'casting']);
  assert.deepEqual(ladder.reduced('medium').slice(0, 3), ['relief', 'size', 'shadows']);
  assert.deepEqual(ladder.reduced('high'), []);
  assert.deepEqual(ladder.orders.card.map(ladder.mayOpen), [true, true, true, true, false, false]);
});

test('a world gives another order, pins a step, and is told of a wrong name', () => {
  const ladder = createQualityLadder({ steps, frame, order: ['mirror', 'shadow'], pin: { size: 1 } });
  assert.deepEqual(changes(ladder, ladder.orders.card), [['mirror'], ['shadow', 'relief', 'casting']]);
  for (const level of ladder.orders.card.slice(1)) assert.equal(ladder.placeOf(level).size, 1);
  assert.throws(() => createQualityLadder({ steps, from: { fog: 1 } }), /no step "fog", only: shadow/);
  assert.throws(() => createQualityLadder({ steps, pin: { size: 7 } }), /"size" has no setting 7/);
});

test('a preset may stand above the least of a step', () => {
  const ladder = createQualityLadder({ steps, frame, from: { size: 1 } });
  assert.equal(ladder.placeOf('medium').size, 1);
  assert.equal(ladder.orders.card.length, 5);
});

test('steps that were never measured each have a level', () => {
  const bare = steps.slice(0, 2).map(({ name, settings }) => ({ name, settings }));
  assert.equal(createQualityLadder({ steps: bare }).orders.card.length, 4);
});
