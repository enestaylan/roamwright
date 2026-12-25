import assert from 'node:assert/strict';
import test from 'node:test';
import { createRaggedCover, createThinning, RAGGED_ZONE } from '../geometry/land/ragged-zones.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

const { vnoise } = createNoise(5),
  wood = { x: 300, z: -200, rx: 400, rz: 260 },
  coverAt = createRaggedCover({ noise: vnoise, seed: 3 }),
  // the furthest a ray from the wood's middle meets half its cover, in the wood's radii
  edgeAt = angle => {
    for (let out = 1.25; out > 0; out -= 0.01)
      if (coverAt([wood], wood.x + Math.cos(angle) * wood.rx * out, wood.z + Math.sin(angle) * wood.rz * out) > 0.5) return out;
    return 0;
  };

test('a zone is whole about its middle, gone past its ellipse, and its edge is no ellipse', () => {
  assert.equal(coverAt([wood], wood.x, wood.z), 1);
  const edges = Array.from({ length: 72 }, (_, k) => edgeAt((k / 72) * 2 * Math.PI));
  assert.ok(Math.max(...edges) - Math.min(...edges) > 0.2, `from ${Math.min(...edges)} to ${Math.max(...edges)}`);
  assert.ok(Math.min(...edges) > 0.5);
  for (let k = 0; k < 72; k++) {
    const x = wood.x + Math.cos(k) * wood.rx * RAGGED_ZONE.within[1] * 1.001,
      z = wood.z + Math.sin(k) * wood.rz * RAGGED_ZONE.within[1] * 1.001;
    assert.equal(coverAt([wood], x, z), 0);
  }
});

test("a wide zone's edge frays: it is far longer than the same edge unfrayed", () => {
  const wide = { x: 0, z: 0, rx: 1200, rz: 900 },
    smooth = createRaggedCover({ noise: vnoise, seed: 3, look: { fray: 0 } }),
    length = cover => {
      let sides = 0;
      for (let z = -1200; z < 1200; z += 12)
        for (let x = -1600; x < 1600; x += 12) if (cover([wide], x, z) > 0.5 !== cover([wide], x + 12, z) > 0.5) sides++;
      return sides;
    };
  assert.ok(length(coverAt) > 1.3 * length(smooth), `${length(coverAt)} against ${length(smooth)}`);
});

test('where a zone is taken as whole without a look at its edge, its edge has not begun', () => {
  const slow = createRaggedCover({ noise: vnoise, seed: 3, look: { within: [1.02, 1.2] } });
  for (let k = 0; k < 4000; k++) {
    const x = wood.x - 480 + ((k * 7919) % 960),
      z = wood.z - 320 + ((k * 104729) % 640);
    if (Math.hypot((x - wood.x) / wood.rx, (z - wood.z) / wood.rz) > 1) continue; // past it the two let go of the wood elsewhere
    const near = coverAt([wood], x + 0.01, z),
      here = slow([wood], x, z);
    assert.ok(Math.abs(near - here) < 0.01, `a step in the cover at ${x}, ${z}`);
  }
});

test('plants thin out with the cover, and a plant that stands at a cover stands at any wider one', () => {
  const stands = createThinning({ noise: vnoise, hash: createHash(), seed: 3 }),
    places = Array.from({ length: 3000 }, (_, k) => [(k * 7919) % 1009, (k * 104729) % 997]),
    share = cover => places.filter(([x, z]) => stands(x, z, cover)).length / places.length;
  assert.equal(share(1), 1);
  assert.equal(share(0), 0);
  const shares = [0.1, 0.3, 0.5, 0.7, 0.9].map(share);
  for (let k = 1; k < shares.length; k++) assert.ok(shares[k] > shares[k - 1] + 0.05, shares.join(', '));
  for (const [x, z] of places) if (stands(x, z, 0.3)) assert.ok(stands(x, z, 0.6));
});
