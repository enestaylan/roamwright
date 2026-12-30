import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { houseBody } from '../geometry/premises/house-body.js';

const L_HOUSE = [[0, 0], [0, 9], [8, 9], [8, 15], [16, 15], [16, 0]], // prettier-ignore
  looks = { flats: { windows: { every: 3.6, width: 1.5, sill: 0.9, head: 2.3 } } },
  built = roof =>
    buildOutside(
      readBuilding(
        houseBody({ points: L_HOUSE, storeys: [3, 3], colour: 0xd8cfba, look: 'flats', roof: { kind: 'pitched', slope: 0.5, eave: 0.6, colour: 0xa9573c, ...roof } }, { looks, groundAt: () => 0 }), // prettier-ignore
      ),
    ).faces;
const highest = faces => {
  const { position } = faces.parts();
  let top = -Infinity;
  for (let i = 1; i < position.length; i += 3) top = Math.max(top, position[i]);
  return top;
};

test('a house with a wing has a hipped roof on each, tiles with caps along their ridges, and chimneys over them', () => {
  const plain = built({ parts: 'wings', surface: 'metal' }),
    tiled = built({ parts: 'wings', surface: 'pantiles' }),
    smoking = built({ parts: 'wings', surface: 'pantiles', chimneys: 2 });
  assert.ok(highest(plain) > 6 + 2 && highest(plain) < 6 + 5, `the ridge at ${highest(plain)}`);
  assert.ok(tiled.faces > plain.faces);
  assert.ok(smoking.faces > tiled.faces + 8);
  assert.ok(highest(smoking) > highest(tiled));
});
