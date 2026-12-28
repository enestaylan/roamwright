// Mosaic floors: every stone in its place, and a hole broken through.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { createFloorHole, createMosaicFloor, drawInStones } from '../rendering/land/mosaic-floor.js';

function withCanvas(work) {
  const before = globalThis.document;
  globalThis.document = {
    createElement: () => {
      const laid = [],
        context = { laid, fillRect: (...box) => laid.push([context.fillStyle, ...box]) };
      return { laid, getContext: () => context };
    },
  };
  try {
    return work();
  } finally {
    globalThis.document = before;
  }
}

test('a picture is laid stone by stone, in its own colours, inside its edge', () => {
  const { laid, width } = withCanvas(() => drawInStones(u => (u < 0.5 ? 'red' : 'blue'), { random: mulberry32(1), pixels: 64, stone: 8 })),
    stones = laid.filter(([style]) => style === 'red' || style === 'blue');
  assert.equal(width, 64);
  assert.equal(stones.length, 36);
  for (const [style, x, , wide] of stones) {
    assert.equal(style, x < 32 ? 'red' : 'blue');
    assert.ok(x > 8 && x + wide < 56.1);
  }
});

test('its middle panel lies about the origin with the picture just over it', () => {
  const floor = withCanvas(() =>
      createMosaicFloor({
        random: mulberry32(2),
        noise: () => 0.4,
        palettes: [['#111', '#222']],
        panel: 4,
        reach: 40,
        panels: 2,
        picture: () => '#333',
      }),
    ),
    [ground, picture] = floor.children;
  assert.equal(ground.material.map.repeat.x, 10);
  assert.deepEqual([ground.position.x, ground.position.z], [2, 2]);
  assert.ok(picture.position.y > 0 && picture.position.y < 0.01);
});

test('a hole is an inch of floor round the dark', () => {
  const box = new Box3().setFromObject(createFloorHole(mulberry32(3)));
  assert.ok(box.max.x - box.min.x > 0.75 && box.max.x - box.min.x < 1.2);
  assert.ok(Math.abs(box.min.y + 0.025) < 1e-6 && box.max.y < 0.01);
});
