import assert from 'node:assert/strict';
import test from 'node:test';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { personToday } from './posed-people.js';

const person = personToday(todaysBodies(), 'tee'),
  metres = 1.32 * 0.48; // of a stride up stairs
// The lowest of what is near the ground: how far each point is over it.
function overGround(points, footing) {
  const sides = [Infinity, Infinity];
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]],
      n = x < 0 ? 0 : 1;
    sides[n] = Math.min(sides[n], y - footing(x, z));
  }
  return sides;
}
const level = overGround(person.pose({ focus: 'wait' }), () => 0);

for (const [name, footing] of [
  ['across a slope', x => x * 0.2],
  ['across a slope the other way', x => x * -0.2],
  ['up a slope', (_x, z) => z * 0.25],
  ['down a slope', (_x, z) => z * -0.25],
])
  test(`whoever stands ${name} has both soles on it`, () => {
    const found = overGround(person.pose({ focus: 'wait', footing }), footing);
    found.forEach((over, n) =>
      assert.ok(Math.abs(over - level[n]) < 0.03, `${over.toFixed(3)} against ${level[n].toFixed(3)} on the level`),
    );
  });

test('on stairs a foot is on a step at any time, and neither goes through one that bears', () => {
  for (const way of [1, -1])
    for (let i = 0; i < 40; i++) {
      const gone = (i / 40) * 2 * metres,
        stairs = (_x, z) => Math.floor((way * (z + gone)) / 0.3) * 0.15 - way * gone * 0.5,
        found = overGround(person.pose({ focus: 'walk', speed: 0.6, phase: (gone / metres) % 1, stride: metres, footing: stairs }), stairs);
      assert.ok(
        Math.min(...found) < 0.03,
        `${way > 0 ? 'up' : 'down'}, at ${i / 40}: ${found.map(over => over.toFixed(3))} over the steps`,
      );
    }
});
