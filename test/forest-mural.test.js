import assert from 'node:assert/strict';
import test from 'node:test';
import { FOREST_MURAL_PALETTE, createForestMural, createNoise, paintForestMural } from '../index.js';

test('forest mural paints repeatable seamless RGB pixels and ages with flaking alpha', () => {
  assert.ok(Object.isFrozen(FOREST_MURAL_PALETTE));
  const tfbm = createNoise(42).tfbm;
  const a = paintForestMural({ tfbm, size: 128, seed: 48211 });
  const b = paintForestMural({ tfbm, size: 128, seed: 48211 });
  assert.deepEqual(a, b);
  assert.equal(a.length, 128 * 128 * 3);

  const fill = createForestMural({ tfbm, size: 128, seed: 48211 });
  const px = new Uint8Array(4);
  let opaque = 0,
    flaked = 0;
  for (let j = 0; j < 32; j++) {
    for (let i = 0; i < 32; i++) {
      fill((i + 0.5) / 32, (j + 0.5) / 32, px);
      if (px[3] === 255) opaque++;
      else if (px[3] === 0) flaked++;
    }
  }
  assert.ok(opaque > 500, `most plaster remains painted: ${opaque}`);
  assert.ok(flaked > 20, `aged edges and patches flake away: ${flaked}`);
});
