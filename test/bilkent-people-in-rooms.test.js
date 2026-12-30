import assert from 'node:assert/strict';
import test from 'node:test';
import { INDOORS_HERE } from '../examples/bilkent/life/indoors.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { createFootRoutes, footNet, islandsOf } from '../motion/towns/foot-net.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';

test('whoever is told of in a house of Bilkent can walk to the seat: no room is left empty for want of a way', async () => {
  for (const [file, rows] of Object.entries(INDOORS_HERE)) {
    const { default: told } = await import(`../examples/bilkent/buildings/${file}.js`),
      plans = [told].flat(), // a file may hold two houses, and then its rows are a list for each
      parts = plans.flatMap((plan, i) => peopleIndoors(readBuilding(plan), Array.isArray(told) ? rows[i] : rows, { seed: 7 }));
    parts.forEach(({ ways, stays }, i) => {
      const net = footNet(ways),
        { nearest } = createFootRoutes(net),
        islands = islandsOf(net),
        cut = stays.filter(({ spots, by }) => islands.of[nearest(...(by?.[0] ?? [spots[0].x, spots[0].z])).link] !== islands.most);
      assert.equal(cut.length, 0, `${file}, storey part ${i}: ${cut.length} of ${stays.length} places cannot be reached`);
    });
  }
});
