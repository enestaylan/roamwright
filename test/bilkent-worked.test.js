// What was prepared offline must still match the campus, including a change to a door or parking aisle.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as saved from '../examples/bilkent/data/worked.js';
import { WORKED } from '../examples/bilkent/worked.js';

test('the campus ground data matches its roads, car parks and doors', () => {
  assert.deepEqual(Object.keys(saved).sort(), Object.keys(WORKED).sort());
  for (const [name, make] of Object.entries(WORKED))
    assert.ok(saved[name] === make(), `${name} changed. Run node scripts/write-worked.mjs examples/bilkent`);
});
