import assert from 'node:assert/strict';
import test from 'node:test';
import { createNoise, createSetOut, createWrack, standAt, SWARD_RINGS, WRACK } from '../index.js';
import { createHash } from '../math/numbers/random.js';

const hash = createHash(7);

test('a place set out is the same in every ring of the patch, and each has one', () => {
  const setOut = createSetOut({ hash }),
    found = SWARD_RINGS.map(({ cell }) => {
      const places = new Map(),
        out = { x: 0, z: 0, own: 0 };
      for (let iz = Math.floor(-24 / cell); iz * cell < 24; iz++)
        for (let ix = Math.floor(-24 / cell); ix * cell < 24; ix++)
          if (setOut(ix, iz, cell, out) && Math.max(Math.abs(out.x), Math.abs(out.z)) < 21) {
            assert.equal(Math.floor(out.x / cell), ix);
            places.set(`${out.x.toFixed(4)},${out.z.toFixed(4)}`, out.own);
          }
      return places;
    });
  assert.ok(found[0].size > 700, `${found[0].size}`);
  for (const ring of found.slice(1)) assert.deepEqual([...ring].sort(), [...found[0]].sort());
});

test('what stands there has a size, a turn and a shade of its own', () => {
  const tuft = {},
    other = {};
  assert.equal(
    standAt(tuft, 'moss', { x: 1, z: 2, own: 0.31, turn: 2 }, () => 5),
    true,
  );
  standAt(other, 'moss', { x: 1, z: 2, own: 0.64, turn: 3 }, () => 5);
  assert.equal(tuft.plant, 'moss');
  assert.ok(tuft.y < 5 && tuft.y > 4.9, 'its foot is in the ground');
  standAt(other, 'strandline', { x: 1, z: 2, own: 0.64, turn: 3 }, () => 5, 0);
  assert.equal(other.y, 5, 'what lies on the ground is not sunk in it');
  assert.ok(tuft.whole && tuft.wide !== other.wide && tuft.turn !== other.turn);
});

test("wrack lies along the tide's line on a beach, and weed grows on rock at the water's edge", () => {
  const height = x => x * 0.12, // a beach that rises to +x
    wrackAt = createWrack({ height, noise: createNoise(3).vnoise });
  let lying = 0;
  for (let i = 0; i < 400; i++) {
    const spot = { x: 3 + (i % 5) * 0.3, z: i * 0.7, own: (i * 0.618) % 1, turn: 0 },
      weed = wrackAt(spot);
    if (!weed) continue;
    lying++;
    assert.equal(weed, 'strandline');
    const off = Math.min(...WRACK.lines.map(line => Math.abs(height(spot.x) - line)));
    assert.ok(off <= WRACK.waver[0] + 1e-6, `it lies ${off} m off its line`);
    assert.ok(Math.abs(Math.cos(spot.turn)) < 0.2, 'its length lies along the water');
  }
  assert.ok(lying > 80, `${lying}`);
  assert.equal(wrackAt({ x: 40, z: 0, own: 0.1, turn: 0 }), null); // the dunes
  // on rock, where the shore is steep, it grows in patches, not everywhere
  const onRock = createWrack({ height: x => x * 0.8, noise: createNoise(3).vnoise }),
    grown = Array.from({ length: 200 }, (_, i) => onRock({ x: 0.2, z: i * 1.6, own: (i * 0.618) % 1, turn: 0 })),
    many = grown.filter(Boolean).length;
  assert.ok(grown.every(name => !name || name === 'rockweed'));
  assert.ok(many > 20 && many < 140, `${many} of 200`);
  assert.equal(onRock({ x: 2, z: 0, own: 0.1, turn: 0 }), null);
  assert.equal(createWrack({ height: () => NaN, noise: () => 1 })({ x: 0, z: 0, own: 0.1, turn: 0 }), null); // a quay, a river's bank
});
