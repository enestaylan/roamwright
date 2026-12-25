import assert from 'node:assert/strict';
import test from 'node:test';
import { createWallRelief } from '../geometry/land/wall-relief.js';
import { createNoise } from '../math/numbers/noise.js';

const HIGH = 400,
  APRON = 90,
  LIP = 40,
  wall = seed => createWallRelief({ vnoise: createNoise(seed).vnoise });

test('a great wall stands between its foot and its rim and leaves both where they were', () => {
  const height = wall(3);
  for (let along = 0; along < 2000; along += 37) {
    assert.equal(height(HIGH, -APRON, APRON, LIP, along, 0), 0);
    assert.ok(Math.abs(height(HIGH, 2 * LIP, APRON, LIP, along, 0) - HIGH) < 1e-9);
    for (let within = -APRON; within <= 2 * LIP; within += 3) {
      const here = height(HIGH, within, APRON, LIP, along, 0);
      assert.ok(here > -1 && here < HIGH + 1, `${here} m at ${along}, ${within}`);
    }
  }
});

test('it rises from its foot to its rim and folds nowhere', () => {
  const height = wall(3);
  for (let along = 0; along < 2000; along += 37)
    for (let within = -APRON; within < 2 * LIP; within += 2)
      assert.ok(height(HIGH, within + 2, APRON, LIP, along, 0) >= height(HIGH, within, APRON, LIP, along, 0) - 1.5, `${along}, ${within}`);
});

test('its buttresses stand out, its ledges step it, and no two stretches are alike', () => {
  const height = wall(3),
    half = along => {
      // where the wall has half its height
      for (let within = -APRON; within < 2 * LIP; within += 0.5) if (height(HIGH, within, APRON, LIP, along, 0) > HIGH / 2) return within;
      return Infinity;
    },
    edge = Array.from({ length: 80 }, (_, i) => half(i * 25));
  assert.ok(Math.max(...edge) - Math.min(...edge) > 0.6 * LIP, 'it runs in and out');
  let ledges = 0;
  for (let along = 0; along < 2000; along += 100) {
    let level = 0;
    for (let within = -LIP; within < LIP; within += 1) {
      const rise = height(HIGH, within + 1, APRON, LIP, along, 0) - height(HIGH, within, APRON, LIP, along, 0);
      if (rise < 2) level++;
    }
    if (level > 6) ledges++;
  }
  assert.ok(ledges > 10, `${ledges} of 20 stretches have ledges`);
  assert.equal(wall(3)(HIGH, 5, APRON, LIP, 70, 9), height(HIGH, 5, APRON, LIP, 70, 9));
  assert.notEqual(wall(4)(HIGH, 5, APRON, LIP, 70, 9), height(HIGH, 5, APRON, LIP, 70, 9));
});
