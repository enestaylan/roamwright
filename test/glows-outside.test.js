import assert from 'node:assert/strict';
import { test } from 'node:test';
import { glowsOutside } from '../geometry/premises/glows-outside.js';

const outline = [[0, 0], [0, 8], [12, 8], [12, 0]], // prettier-ignore
  hall = door => ({
    name: 'House',
    outline,
    storeys: [{ height: 3.4, rooms: { cut: 'x', at: [6], parts: [{ name: 'a' }, { name: 'b', doors: [door] }] } }],
  }),
  close = (got, wanted) => got.forEach((value, i) => assert.ok(Math.abs(value - wanted[i]) < 1e-9, `${got} is not ${wanted}`));

test('the lamps around a house light the ground under them, where the house stands and as it is turned', () => {
  const around = { things: [{ thing: 'wallGlobe', y: 2.2, places: [[4, 8, 0], [8, 8, 0]] }, { thing: 'doormat', places: [[6, 9, 0]] }, null] }, // prettier-ignore
    glows = glowsOutside({ ...hall({ at: [9, 8] }), at: [100, 50], turn: Math.PI / 2, around });
  assert.equal(glows.length, 2);
  close([glows[0].x, glows[0].z, glows[0].height], [108, 46, 2.2]);
  assert.ok(glows[0].strength > 0 && glows[0].strength <= 1);
  assert.ok(glowsOutside(hall({ at: [9, 8] }), { around, strength: 0.5 })[0].strength < glows[0].strength);
});

test('a glazed front throws the light of its hall out of the house and not into it, whichever way its outline goes', () => {
  const door = { at: [9, 8], glazed: { wide: 4 }, wide: 1.8 };
  for (const round of [outline, [...outline].reverse()]) {
    const [front] = glowsOutside({ ...hall(door), outline: round });
    close(front.out, [0, 1]);
    close([Math.min(front.x, front.to[0]), Math.max(front.x, front.to[0]), front.z], [7, 11, 8]);
  }
  assert.deepEqual(glowsOutside(hall({ to: 'a', glazed: { wide: 3 } })), []);
});
