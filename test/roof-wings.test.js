import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { wingsOf } from '../math/plane/wings.js';

const LONG = [[0, 0], [0, 10], [30, 10], [30, 0]], // prettier-ignore
  CORNER = [[0, 0], [0, 20], [8, 20], [8, 8], [24, 8], [24, 0]], // prettier-ignore
  COMB = [[0, 0], [0, 8], [30, 8], [30, -10], [22, -10], [22, 0], [8, 0], [8, -10], [0, -10]], // prettier-ignore
  box = wing => [Math.min(...wing.map(([x]) => x)), Math.min(...wing.map(([, z]) => z)), Math.max(...wing.map(([x]) => x)), Math.max(...wing.map(([, z]) => z))]; // prettier-ignore

test('an outline falls into its wings, each as long as goes into it', () => {
  assert.deepEqual(wingsOf(LONG).map(box), [[0, 0, 30, 10]]);
  assert.deepEqual(wingsOf(CORNER).map(box), [[0, 0, 24, 8], [0, 0, 8, 20]]); // prettier-ignore
  assert.deepEqual(wingsOf(COMB).map(box).sort(), [[0, -10, 8, 8], [0, 0, 30, 8], [22, -10, 30, 8]].sort()); // prettier-ignore
  for (const outline of [CORNER, COMB])
    for (let x = 0.5; x < 30; x++)
      for (let z = -9.5; z < 20; z++) {
        const covered = wingsOf(outline).some(wing => insidePolygon(wing, x, z));
        assert.equal(covered, insidePolygon(outline, x, z), `${x}, ${z}`);
      }
});

test('a roof over the wings covers all of the house and rises from every wall', () => {
  const plan = {
      ...{ name: 'house', outline: CORNER, storeys: [{ height: 3, rooms: { name: 'hall', doors: [{ at: [4, 0] }] } }] },
      roof: { kind: 'pitched', parts: 'wings', slope: 0.5, eave: 0.4, surface: 'pantiles' },
    },
    { faces } = buildOutside(readBuilding(plan)),
    tops = Array.from({ length: faces.position.length / 3 }, (_, i) => faces.position[i * 3 + 1]).slice(0, faces.faces * 4);
  // half of eight metres at a slope of a half, over a wall of three, and the round of the tiles that cap it
  const ridge = Math.max(...tops) - 5;
  assert.ok(ridge > 0.02 && ridge < 0.12, `its ridge is ${ridge} m over where its slopes meet`);
});
