import assert from 'node:assert/strict';
import test from 'node:test';
import { pastureHerds } from '../motion/herds/pasture-herds.js';

const far = (beast, x, z) => Math.hypot(beast.ax - x, beast.az - z);

test('the beasts of one kind are one crowd, each herd within its own pasture', () => {
  const pen = { kind: 'bay', x: 40, z: -10, radius: 12, count: 8 },
    ring = { kind: 'grey', x: -200, z: 90, inner: 60, outer: 110, count: 60, young: 0.3 },
    loose = {
      kind: 'bay',
      spots: [
        [70, 5],
        [80, 9],
      ],
    },
    [bay, grey] = pastureHerds([pen, ring, loose]);
  assert.deepEqual([bay.kind, grey.kind], ['bay', 'grey']);
  assert.equal(bay.list.length, 10);
  assert.ok(bay.list.slice(0, 8).every(beast => far(beast, 40, -10) < 12));
  assert.ok(grey.list.length > 60, 'the young are with them');
  assert.ok(grey.list.slice(0, 60).every(beast => far(beast, -200, 90) > 55 && far(beast, -200, 90) < 115));
  assert.deepEqual(pastureHerds([pen, ring, loose])[1].list[5], grey.list[5], 'the same each time');
});
