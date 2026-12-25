import assert from 'node:assert/strict';
import test from 'node:test';
import { SWARD_RINGS, createSward, layLitter, tintTuft } from '../geometry/plants/sward.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

const hash = createHash(5);

// The tufts a sward grows on a 120 m square under one soil.
function survey(soil, seed = 9) {
  const swardAt = createSward({ vnoise: createNoise(seed).vnoise }),
    out = { high: 0, r: 0, g: 0, b: 0 },
    grown = [];
  let cells = 0;
  for (let ix = 0; ix < 150; ix++)
    for (let iz = 0; iz < 150; iz++) {
      cells++;
      if (swardAt(ix * 0.8, iz * 0.8, hash(ix, iz, 1), soil, out) && out.plant !== 'litter') grown.push({ ...out });
    }
  const mean = key => grown.reduce((sum, t) => sum + t[key], 0) / grown.length;
  return { grown, cover: grown.length / cells, high: mean('high'), red: mean('r') / mean('g') };
}

test('a sward is the same for a seed and differs between seeds', () => {
  assert.deepEqual(survey({}).grown.slice(0, 200), survey({}).grown.slice(0, 200));
  assert.notDeepEqual(survey({}).grown.slice(0, 200), survey({}, 10).grown.slice(0, 200));
});

test('grass stands rank and green where it is damp, short, strawy and open where it is dry, and gives out where it is trodden', () => {
  const fair = survey({}),
    damp = survey({ damp: 1 }),
    dry = survey({ dry: 1 }),
    stony = survey({ stones: 1 }),
    worn = survey({ wear: 0.6 });
  assert.ok(damp.high > fair.high * 1.3 && dry.high < fair.high * 0.75, `${damp.high} ${fair.high} ${dry.high}`);
  assert.ok(damp.red < fair.red && dry.red > fair.red, 'damp is greener, dry is redder');
  assert.ok(dry.cover < fair.cover - 0.15 && stony.cover < fair.cover - 0.2 && worn.cover < fair.cover - 0.2);
  assert.equal(survey({ wear: 1 }).grown.length, 0, 'a trodden way is bare');
});

test('a sward is uneven: its tallest tenth stands more than twice its shortest', () => {
  const heights = survey({})
    .grown.map(t => t.high)
    .sort((a, b) => a - b);
  assert.ok(heights[Math.floor(heights.length * 0.9)] > 2 * heights[Math.floor(heights.length * 0.1)]);
});

test('the rings thin outward without a gap, and each fills whole tiles', () => {
  for (let i = 1; i < SWARD_RINGS.length; i++) {
    const near = SWARD_RINGS[i - 1],
      far = SWARD_RINGS[i];
    assert.ok(far.cell > near.cell && far.reach > near.reach);
    // the finer ring is still whole where its tiles are let go, so the coarser one is never seen to come in late
    assert.ok(near.cell * near.side < near.reach);
  }
});

test('bare ground is littered where it is dry or stony, more than in good soil', () => {
  const litter = soil => {
    const swardAt = createSward({ vnoise: createNoise(9).vnoise }),
      out = {},
      tuft = {};
    let bare = 0;
    for (let ix = 0; ix < 100; ix++)
      for (let iz = 0; iz < 100; iz++) if (swardAt(ix * 0.8, iz * 0.8, hash(ix, iz, 1), soil, out) && out.plant === 'litter') bare++;
    assert.equal(layLitter(tuft, 0.5), true);
    assert.deepEqual([tuft.plant, tuft.whole], ['litter', true]);
    return bare;
  };
  assert.ok(litter({ dry: 1, stones: 0.5 }) > 2 * litter({}));
});

test("a tuft takes the ground's colour, and a live one is never black", () => {
  const tuft = {},
    bytes = [9, 9, 9, 188, 0, 0];
  assert.equal(tintTuft(tuft, bytes, 3, 1), true);
  assert.ok(Math.abs(tuft.r - 0.5) < 0.01 && tuft.g === 0 && tuft.b === 0);
  tintTuft(tuft, bytes, 3, 2, { r: 1, g: 1, b: 0.5 });
  assert.ok(Math.abs(tuft.r - 1) < 0.02 && tuft.g === 0.1 && tuft.b === 0.02);
});
