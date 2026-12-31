// Whatever is marked on the roads of the campus lies on one, and is seen by who drives there.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { POINTS } from '../examples/bilkent/data/map.js';
import { BARS_DOWNHILL, BARS_UPHILL } from '../examples/bilkent/data/avenue.js';
import { plans } from '../examples/bilkent/buildings.js';
import { campusGround, crossings, everyCrossing } from '../examples/bilkent/ground.js';
import { HUMPS, wayAt } from '../examples/bilkent/road-looks.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';

const { areaAt, heightAt, surfaceAt } = layCountry(campusGround(plans));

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

test('whoever crosses goes off the road over no kerb', () => {
  const found = [];
  let sides = 0;
  for (const { x, z, over, half } of crossings())
    for (const side of [-1, 1]) {
      const at = out => [x + over[0] * side * out, z + over[1] * side * out],
        isPaint = out => ['marking', 'asphalt'].includes(surfaceAt(...at(out)));
      let kerb = half;
      while (kerb < half + 3 && isPaint(kerb)) kerb += 0.05;
      if (kerb >= half + 3) continue; // over a mouth, and on beside the road
      sides++;
      let step = 0; // (at one the head of a stair lies at the kerb)
      for (let out = kerb - 0.6; out < kerb + 0.6; out += 0.02)
        step = Math.max(step, Math.abs(heightAt(...at(out + 0.02)) - heightAt(...at(out))));
      if (step > 0.03 && !(Math.hypot(at(kerb)[0] - 124.1, at(kerb)[1] - 210.7) < 1))
        found.push(`${step.toFixed(2)} m at ${at(kerb).map(value => value.toFixed(1))}`);
    }
  assert.ok(sides > 80, `${sides} kerbs`);
  assert.deepEqual(found, []);
});

test('the pavement a lowered kerb leads up to is no bank', () => {
  const steep = [];
  for (const { x, z, over, half } of crossings())
    for (const side of [-1, 1])
      for (let out = half; out < half + 5; out += 0.1) {
        const [a, b] = [out, out + 0.1].map(far => [x + over[0] * side * far, z + over[1] * side * far]);
        const area = areaAt(...a);
        if (area?.group !== 'paving' || !(area.rise < -0.1) || area !== areaAt(...b) || area.stepAt) continue;
        const slope = Math.abs(heightAt(...b) - heightAt(...a)) / 0.1;
        if (slope > 0.3) steep.push(`${slope.toFixed(2)} at ${a.map(value => value.toFixed(1))}`);
      }
  assert.deepEqual(steep, []);
});
