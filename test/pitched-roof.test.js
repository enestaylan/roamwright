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

test('walls that go up before a pitched roof hide it: a parapet all round, no tile over the street, and a parapet on some walls alone keeps the eave of the others', () => {
  const house = front =>
      buildOutside(
        readBuilding({
          ...{ name: 'hall', at: [0, 0], y: 0, turn: 0, outline: [[0, 0], [0, 9], [16, 9], [16, 0]], style: {}, front: {}, stairs: [] }, // prettier-ignore
          ...{
            roof: { kind: 'pitched', slope: 0.3, eave: 0.6, surface: 'pantiles', colour: 0xa9573c },
            storeys: [{ height: 3, rooms: { name: 'room', use: 'store', doors: [{ at: [8, 0], wide: 1, high: 2.1 }] } }],
          },
          ...front,
        }),
      ).faces,
    reach = faces => {
      const { position } = faces.parts(),
        [low, high] = [
          [Infinity, Infinity],
          [-Infinity, -Infinity],
        ];
      for (let i = 0; i < position.length; i += 3)
        [position[i], position[i + 2]].forEach((v, axis) => {
          low[axis] = Math.min(low[axis], v);
          high[axis] = Math.max(high[axis], v);
        });
      return { low, high };
    },
    crown = { kind: 'parapet', high: 0.9, out: 0.03, overRoof: true },
    eaves = reach(house({})),
    hidden = reach(house({ front: { crown } })),
    south = reach(house({ fronts: [{ near: [8, 9], crown }] }));
  assert.ok(eaves.high[1] > 9.5 && eaves.low[1] < -0.5);
  assert.ok(hidden.high.every((v, axis) => v < [16, 9][axis] + 0.1) && hidden.low.every(v => v > -0.1), JSON.stringify(hidden));
  assert.ok(south.high[1] < 9.1 && south.low[1] < -0.5 && south.high[0] > 16.5, JSON.stringify(south));
});
