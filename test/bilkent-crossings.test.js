// Whatever is marked on the roads of the campus lies on one, and is seen by who drives there.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { POINTS } from '../examples/bilkent/data/map.js';
import { BARS_DOWNHILL, BARS_UPHILL } from '../examples/bilkent/data/avenue.js';
import { plans } from '../examples/bilkent/buildings.js';
import { campusGround, everyCrossing } from '../examples/bilkent/ground.js';
import { HUMPS, wayAt } from '../examples/bilkent/road-looks.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';

const { surfaceAt } = layCountry(campusGround(plans));

test('no crossing and no hump of the lists is lost for want of a road', () => {
  const lost = (places, reach) => places.filter(([x, z]) => !wayAt(x, z, reach));
  assert.deepEqual(lost([...readMapLine(POINTS.crossings), ...BARS_UPHILL, ...BARS_DOWNHILL], 2), []);
  assert.deepEqual(lost(Object.values(HUMPS).flatMap(readMapLine), 5), []);
});

test('over every crossing one steps from bar to bar, two at the least, with road between them', () => {
  for (const { x, z, over, half } of everyCrossing()) {
    let bars = 0,
      isOn = false;
    for (let out = -half - 0.4; out <= half + 0.4; out += 0.08) {
      const isPainted = surfaceAt(x + over[0] * out, z + over[1] * out) === 'marking';
      if (isPainted && !isOn) bars++;
      isOn = isPainted;
    }
    assert.ok(bars >= Math.floor(half * 1.6), `${bars} bars at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
});
