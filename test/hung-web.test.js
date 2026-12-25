/** A great web is made fast where it is told, hangs between its two ends, and is the same on every visit. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHungWeb } from '../geometry/animals/hung-web.js';
import { GB } from '../geometry/builder/builder.js';

const FROM = [-20, 30, 4],
  TO = [16, 34, -9];
function web(told) {
  const silk = new GB(),
    made = buildHungWeb(silk, FROM, TO, told);
  return { ...made, corners: [...silk.p] };
}

test('its rim is made fast at both ends, one line under the other, and sags between them', () => {
  const { rim, hub } = web({ deep: 5, sag: 8, belly: 6, parts: 10 }),
    near = (a, b) => a.forEach((v, k) => assert.ok(Math.abs(v - b[k]) < 1e-9));
  assert.equal(rim.length, 22);
  near(rim[0], FROM);
  near(rim[10], TO);
  near(rim[11], [TO[0], TO[1] - 5, TO[2]]);
  near(rim[21], [FROM[0], FROM[1] - 5, FROM[2]]);
  assert.ok(Math.abs(rim[5][1] - (32 - 8)) < 1e-9 && Math.abs(rim[16][1] - (32 - 5 - 14)) < 1e-9);
  assert.ok(hub[1] < rim[5][1] && hub[1] > rim[16][1] && hub[0] > FROM[0] && hub[0] < TO[0], 'its hub is within its rim');
});

test('the wind holds it out to one side, more rings are more thread, and something may hang in it', () => {
  const plain = web({ hub: 0.5 }),
    blown = web({ hub: 0.5, out: 2 });
  assert.ok(Math.abs(Math.hypot(blown.hub[0] - plain.hub[0], blown.hub[2] - plain.hub[2]) - 2) < 1e-9);
  assert.ok(web({ rings: 8 }).corners.length > plain.corners.length);
  assert.ok(web({ hub: 0.5, caught: 1 }).corners.length > plain.corners.length);
  assert.deepEqual(web({ seed: 4, caught: 0.5 }), web({ seed: 4, caught: 0.5 }));
  assert.notDeepEqual(web({ seed: 4 }).hub, web({ seed: 5 }).hub);
});
