import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createHash } from '../math/numbers/random.js';
import { createSkyKinds, SKY_KINDS } from '../rendering/sky/sky-kinds.js';

const likely = { fair: 0.4, clear: 0.2, veils: 0.2, deck: 0.1, heaps: { share: 0, more: 0.6, at: 0.64, within: 0.1 } },
  sky = createSkyKinds({ hash: createHash(7) });

describe('createSkyKinds', () => {
  it('gives the same sky for the same land, day and hour', () => {
    assert.deepEqual(sky.at(2, 11, 0.4, likely, {}), createSkyKinds({ hash: createHash(7) }).at(2, 11, 0.4, likely, {}));
  });
  it('gives a land different skies on different days, and two lands different ones on one', () => {
    const over = land => Array.from({ length: 30 }, (_, day) => sky.kindAt(land, day * 5 + 2, likely));
    assert.ok(new Set(over(1)).size >= 3);
    assert.notDeepEqual(over(1), over(2));
  });
  it('keeps the tall heaps to their hour', () => {
    const count = spell =>
      Array.from({ length: 200 }, (_, day) => sky.kindAt(3, day * 5 + spell, likely)).filter(kind => kind === 'heaps').length;
    assert.ok(count(3) > 40, `${count(3)} afternoons of 200`);
    assert.ok(count(0) < 5, `${count(0)} nights of 200`);
  });
  it('goes over slowly: no number of it jumps from one moment to the next', () => {
    const step = 1 / 2000, // under a second of a day of twenty minutes
      last = sky.at(4, 0, 0, likely, {}),
      now = {};
    for (let t = step; t < 12; t += step) {
      sky.at(4, Math.floor(t), t % 1, likely, now);
      for (const field of Object.keys(now)) assert.ok(Math.abs(now[field] - last[field]) < 0.03, `${field} at ${t}`);
      Object.assign(last, now);
    }
  });
  it('knows only kinds whose every number is given', () => {
    for (const [name, kind] of Object.entries(SKY_KINDS))
      for (const field of ['cloud', 'layer', 'reach', 'veil', 'flecks']) assert.ok(Number.isFinite(kind[field]), `${name}.${field}`);
  });
});
