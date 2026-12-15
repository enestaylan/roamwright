import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/random.js';
import { GB } from '../geometry/builder.js';
import { createIceCliffField } from '../geometry/ice-cliff.js';
import { ICE_CREVASSE_DEFAULTS, buildIceCrevasse, crevasseWallSkin } from '../geometry/ice-crevasse.js';
import { FROZEN_QUADRUPED_PRESETS, buildFrozenFigures, buildFrozenHerd, buildFrozenQuadruped } from '../geometry/ice-shards.js';

function assertFinite(gb, label) {
  const parts = gb.parts(false);
  assert.ok(parts.position.length > 0, `${label} emitted vertices`);
  assert.ok(parts.position.every(Number.isFinite), `${label} positions finite`);
  assert.ok(parts.normal.every(Number.isFinite), `${label} normals finite`);
}

test('buildIceCrevasse cuts a banded crevasse through an ice sheet with snow bridges, pillars and decks', () => {
  const into = { solid: new GB(), snow: new GB(), floor: new GB(), pillars: new GB() };
  const res = buildIceCrevasse(into, {
    pts: [
      [-35, -4],
      [-10, 3],
      [15, -3],
      [35, 4],
    ],
    width: 13,
    depth: 16,
    bands: 8,
    bridges: [
      { s: 24, width: 3.6 },
      { s: 48, width: 3.0 },
    ],
    pillars: true,
    pillarCount: 8,
    groundAt: () => 2,
  });

  assert.ok(res.totalLength > 68);
  assert.equal(res.bridges.length, 2);
  assert.equal(res.decks.length, 4, 'two sloped ramp decks per arched snow bridge');
  assertFinite(into.solid, 'crevasse walls');
  assertFinite(into.snow, 'snow bridges');
  assertFinite(into.floor, 'cavern floor');
  assertFinite(into.pillars, 'basal pillars');

  // Verify wall depth spans from floor (~2 - 16) up to top ice sheet (~2)
  const solidParts = into.solid.parts(false);
  let minY = Infinity,
    maxY = -Infinity;
  for (let i = 1; i < solidParts.position.length; i += 3) {
    const y = solidParts.position[i];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  assert.ok(minY < 2 - 15 && maxY >= 1.5, `crevasse wall spans floor to sheet (${minY}..${maxY})`);

  // Wall skin channels stay inside [0, 1]
  const skin = crevasseWallSkin(12, 0.45, ICE_CREVASSE_DEFAULTS.bands, () => 0.5);
  assert.ok(skin.every(v => v >= 0 && v <= 1));
});

test('entombed quadruped silhouettes support every animal preset, custom specs, ice cliffs and crevasse herds', () => {
  for (const kind of Object.keys(FROZEN_QUADRUPED_PRESETS)) {
    const gb = new GB();
    buildFrozenQuadruped(gb, mulberry32(11), 0, 2, 0, [0.1, 0.14, 0.18], { kind });
    assertFinite(gb, `quadruped ${kind}`);
  }

  // Custom animal-kit proportions work cleanly
  const custom = new GB();
  buildFrozenQuadruped(custom, mulberry32(13), 4, 1, -2, [0.12, 0.14, 0.16], {
    kind: { scale: 1.3, length: 1.4, leg: 0.8, depth: 0.36, neck: [0.5, 0.15, 0.5], head: [0.2, 0.18, 0.34], antlers: 0.7 },
  });
  assertFinite(custom, 'custom quadruped');

  // Ice cliff buildFrozenFigures supports quadruped herds without breaking default humanoid mode
  const field = createIceCliffField();
  const humanoidA = new GB();
  const humanoidB = new GB();
  buildFrozenFigures(field, humanoidA, { x: 0, z: 0 }, () => 0, mulberry32(7));
  buildFrozenFigures(field, humanoidB, { x: 0, z: 0 }, () => 0, mulberry32(7));
  assert.deepEqual(humanoidA.parts(false).position, humanoidB.parts(false).position);

  const herdCliff = new GB();
  buildFrozenFigures(field, herdCliff, { x: 0, z: 0 }, () => 0, mulberry32(7), {
    kinds: ['deer', 'deer', 'wolf'],
    heading: 0.4,
    count: 10,
  });
  assertFinite(herdCliff, 'ice-cliff quadruped herd');

  // Crevasse wall herd placement
  const crevasse = buildIceCrevasse({ solid: new GB() }, { bridges: [] });
  const herdWall = new GB();
  const placed = buildFrozenHerd(herdWall, {
    wallSampleAt: crevasse.wallSampleAt,
    s0: 12,
    s1: 54,
    side: 1,
    count: 12,
    kinds: ['deer', 'deer', 'wolf', 'horse'],
    random: mulberry32(19),
  });
  assert.equal(placed.length, 12);
  assert.ok(
    placed.some(p => p.buried < 0),
    'some foreground beasts partially protrude from the ice face',
  );
  assertFinite(herdWall, 'crevasse entombed herd');
});
