import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEnds } from '../examples/bilkent/odeon/ends.js';
import { HOUSE, LEVELS } from '../examples/bilkent/odeon/figures.js';
import { buildForecourt } from '../examples/bilkent/odeon/forecourt.js';
import { buildFoyer } from '../examples/bilkent/odeon/house.js';
import { createMason } from '../examples/bilkent/odeon/mason.js';
import { buildTowers } from '../examples/bilkent/odeon/towers.js';
import { OPENINGS, buildWings } from '../examples/bilkent/odeon/wings.js';
import { createPrismField } from '../motion/solids/prism-field.js';

const SIDES = [1, -1],
  BODY = 0.28, // metres to each side of whoever walks
  rails = [],
  mason = createMason(),
  noting = {
    ...mason,
    rail(o) {
      rails.push(o);
      mason.rail(o);
    },
  };
for (const build of [buildTowers, buildFoyer, buildWings, buildEnds, buildForecourt]) build(noting);
const field = createPrismField(mason.solids);

test('nothing of the front is laid at no place at all', () => {
  assert.ok(mason.faces.parts().position.every(Number.isFinite));
});

test('one flies through every opening of the wings through which one sees', () => {
  for (const side of SIDES)
    for (const [z0, z1, y0, y1] of OPENINGS)
      for (let x = HOUSE.screen.x - 1; x <= HOUSE.screen.x + 1; x += 0.25)
        assert.ok(field.distance(x, (y0 + y1) / 2, ((z0 + z1) / 2) * side) > 0.6, `${x}, ${z0}`);
});

test('the ways in at both ends stand open, their floor goes through and their leaves bar nobody', () => {
  for (const side of SIDES)
    for (const z of [27.9, 30.1])
      for (let x = 7; x <= 11; x += 0.25) {
        assert.ok(Math.abs(field.ground(x, z * side, 0.4) - LEVELS.loggia) < 0.02, `floor at ${x}, ${z * side}`);
        assert.equal(field.push(x, z * side, 0, BODY, { x, z: z * side }), false, `barred at ${x}, ${z * side}`);
      }
});

test('every stair out of doors has a rail to each hand, as high over its steps as a hand hangs', () => {
  // two at the door, four in each wing, two up behind the rows on each side, two to each of the three stretches down to the fountain
  assert.equal(rails.length, 2 + 2 * 4 + 2 * 2 + 6);
  for (const { line, wall = null } of rails)
    line.slice(1).forEach((to, i) => {
      const from = line[i];
      for (let share = 0.04; share < 1; share += 0.08) {
        const [x, y, z] = from.map((value, k) => value + (to[k] - value) * share),
          at = typeof wall === 'function' ? wall([x, y, z]) : wall,
          [px, pz] = at ? [x - at[0] * 0.3, z - at[2] * 0.3] : [x, z],
          over = y - field.ground(px, pz, y);
        assert.ok(over > 0.7 && over < 1.1, `${over.toFixed(2)} m over the step at ${px.toFixed(1)}, ${pz.toFixed(1)}`);
      }
    });
});

test('one walks up from the open bay to the gate, and over the steps before the door', () => {
  const climb = (from, to, foot) => {
    let feet = foot;
    for (let share = 0; share <= 1; share += 0.01) {
      const [x, z] = from.map((value, k) => value + (to[k] - value) * share),
        next = field.ground(x, z, feet + 0.4);
      assert.ok(Math.abs(next - feet) < 0.24, `a step of ${(next - feet).toFixed(2)} m at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.equal(field.push(x, z, next, BODY, { x, z }), false, `barred at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      feet = next;
    }
    return feet;
  };
  for (const side of SIDES) assert.equal(climb([21, 26.15 * side], [10.5, 26.15 * side], LEVELS.plaza), LEVELS.loggia);
  assert.ok(Math.abs(climb([26, 1], [14.5, 1], LEVELS.plaza) - LEVELS.foyer) < 0.01);
});
