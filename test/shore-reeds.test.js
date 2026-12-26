/** Reeds on a bank: they stand where the ground is wet, and at the same places for the same chance. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { bankReeds, marshBeds } from '../geometry/plants/shore-reeds.js';
import { mulberry32 } from '../math/numbers/random.js';

test('clumps are rooted in the wet of a bank and nowhere else, and are what marsh beds are made of', () => {
  const ground = (x, z) => z * 0.1,
    reeds = () => bankReeds({ box: [0, 60, 0, 30], ground, wet: (x, z, y) => (y < 1 ? 0.7 : 0), random: mulberry32(4) }),
    rows = reeds();
  assert.ok(rows.length > 60 && rows.length < 34 * 6);
  for (const [, y, z, size, , shade] of rows) assert.ok(z < 10 && Math.abs(y + 0.06 - z * 0.1) < 1e-9 && size >= 0.78 && shade <= 1.06);
  assert.deepEqual(reeds(), rows);
  const beds = marshBeds(rows, { waterLevel: 0.5, noise: () => 0.5 });
  assert.equal(
    beds.reduce((sum, bed) => sum + bed.rows.length, 0),
    rows.length,
  );
});
