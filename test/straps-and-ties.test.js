// What people of today have on over their clothes lies on them: a tie's knot closes its collar, a pack's straps are drawn taut and no arm is in them.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { PART } from '../geometry/people/sewn-lines.js';
import { HAND_L } from '../geometry/bodies/figure-bones.js';
import { HABIT, habitAt } from '../motion/people/crowd-idle.js';
import { personToday } from './posed-people.js';

const WRIST = 0.78, // metres: the height of a hand that hangs, at the most
  PACKS = ['backpack and tee', 'backpack and jersey', 'backpack and hood', 'rucksack'];
let buildBody;
before(() => {
  buildBody = todaysBodies();
});

// The points of a body, as they are kept: `{ at, part, red }`.
const pointsOf = ({ position, aCut, color }) =>
  Array.from({ length: position.length / 3 }, (_, i) => ({
    at: [...position.subarray(i * 3, i * 3 + 3)],
    part: aCut[i * 4 + 1],
    red: color[i * 3] > color[i * 3 + 1] * 1.5,
  }));

test('the knot of a tie is up between the ends of its collar, and before them', () => {
  const points = pointsOf(personToday(buildBody, 'suit').near).filter(({ at: [x, y, z], part }) => {
      return part === PART.collar && Math.abs(x) < 0.02 && y > 1.4 && z > 0;
    }),
    [tie, collar] = [points.filter(one => one.red), points.filter(one => !one.red)],
    top = of => Math.max(...of.map(({ at }) => at[1]));
  assert.ok(tie.length > 20 && collar.length > 20, `${tie.length} points of a tie, ${collar.length} of a collar`);
  assert.ok(Math.abs(top(tie) - top(collar)) < 0.004, `the knot ends at ${top(tie).toFixed(3)} m, the collar at ${top(collar).toFixed(3)}`);
  // no neck is seen between the collar's ends: the knot is as broad as the way between them, and before both
  const knot = tie.filter(({ at }) => at[1] > top(tie) - 0.03);
  for (const side of [-1, 1]) assert.ok(knot.some(({ at }) => at[0] * side > 0.012));
  for (const { at } of collar.filter(one => one.at[1] > top(tie) - 0.03 && Math.abs(one.at[0]) < 0.01)) {
    const before = Math.max(...knot.filter(one => Math.abs(one.at[1] - at[1]) < 0.007).map(one => one.at[2]));
    assert.ok(before > at[2], `the collar is ${(at[2] - before).toFixed(3)} m before the knot`);
  }
});

test('the straps of a pack lie on the clothes at the side, where the arms hang', () => {
  for (const name of PACKS) {
    const points = pointsOf(personToday(buildBody, name).near),
      cloth = points.filter(({ part }) => part === PART.trunk),
      beside = points.filter(({ at: [x, y, z], part }) => part === PART.strap && y < 1.2 && Math.abs(x) > 0.1 && z < 0.08 && z > -0.06);
    assert.ok(beside.length > 10, `${name}: ${beside.length} points of straps beside the body`);
    for (const { at } of beside) {
      const [x, y, z] = at,
        under = cloth.filter(one => one.at[0] * x > 0 && Math.abs(one.at[1] - y) < 0.05 && Math.abs(one.at[2] - z) < 0.05),
        out = Math.max(...under.map(one => Math.abs(one.at[0])));
      assert.ok(Math.abs(x) - out < 0.02, `${name}: a strap stands ${(Math.abs(x) - out).toFixed(3)} m off the clothes`);
    }
  }
});

test('whoever has a hand at the strap of their pack folds no arm and clasps no hand: the other hangs', () => {
  const { pose, placed } = personToday(buildBody, 'backpack and tee');
  let tried = 0;
  for (let ph = 0; ph < 60 && tried < 6; ph += 0.37) {
    const [, to, share] = habitAt(9, ph, [0, 0, 0]);
    if (share < 1 || ![HABIT.folded, HABIT.before, HABIT.behind].includes(to)) continue;
    tried++;
    pose({ ph, t: 9, focus: 'wait' });
    const [, height] = placed(HAND_L, [0, WRIST, 0]);
    assert.ok(height < WRIST + 0.06, `habit ${to}: the other hand is ${height.toFixed(2)} m up`);
  }
  assert.equal(tried, 6);
});
