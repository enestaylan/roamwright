import assert from 'node:assert/strict';
import test from 'node:test';
import { createBuild } from '../geometry/people/body-build.js';
import { createWearer } from '../geometry/people/garment-sew.js';
import { neckNumbers } from '../geometry/people/neck-form.js';
import { ontoBody } from '../geometry/people/neck-join.js';

const TOP = 1.8, // metres: how tall a middling person stands, their crown at this height
  HEAD = 0.232 * 1.04; //  and how tall their head is as the skeleton sizes it (rendering/people/figure-skeleton.js)

// How far the outline of somebody stripped goes to the side at a height, above the armpits.
function outline({ at }, from, to) {
  let most = 0;
  for (let i = 0; i < at.length; i += 3) if (at[i + 1] >= from && at[i + 1] <= to) most = Math.max(most, at[i]);
  return most;
}

test('a middling man and woman are seven to eight heads tall and their shoulders about two heads broad', () => {
  assert.ok(TOP / HEAD > 7 && TOP / HEAD < 8);
  for (const [fem, least, greatest] of [
    [0, 1.7, 2.15],
    [1, 1.5, 1.95],
  ]) {
    const heads = (2 * outline(createWearer(createBuild({ fem })), 1.3, 1.46)) / HEAD;
    assert.ok(heads > least && heads < greatest, `${heads} heads for ${fem ? 'a woman' : 'a man'}`);
  }
});

test('shoulders fall away from the neck, neither square nor hunched', () => {
  for (const fem of [0, 1]) {
    const wearer = createWearer(createBuild({ fem })),
      // the height of the skin on top of the shoulder at two places across it
      top = x => {
        let y = 0;
        for (let i = 0; i < wearer.at.length; i += 3) if (Math.abs(wearer.at[i] - x) < 0.01) y = Math.max(y, wearer.at[i + 1]);
        return y;
      },
      fall = (Math.atan2(top(0.08) - top(0.16), 0.08) * 180) / Math.PI;
    assert.ok(fall > 14 && fall < 36, `they fall by ${fall} degrees`);
  }
});

test('a broad build widens the shoulders and never by more than it widens the arms and trunk of someone so heavy', () => {
  const breadth = w => outline(createWearer(createBuild({ w })), 1.3, 1.46);
  assert.ok(breadth(1.25) > breadth(1) && breadth(1.25) < breadth(1) * 1.2);
});

test('the foot of a neck passes onto the shoulders of whoever has it, without a step', () => {
  for (const [w, fem, neck] of [
    [1, 0, 1],
    [1.26, 0, 1.14],
    [0.95, 1, 0.9],
  ]) {
    const { onto } = ontoBody(createBuild({ w, fem, neck: neckNumbers({ w, proportions: { neck } }, fem) }));
    for (const turn of [0, 0.8, 1.57, 2.4, 3.14]) {
      let last = null;
      for (let down = 0; down < 60; down++) {
        // down the side of a neck a hand's breadth across, as a head has it
        const p = onto([Math.sin(turn) * 0.056, 1.57 - down * 0.001, -0.02 + Math.cos(turn) * 0.056]);
        assert.ok(p.every(Number.isFinite));
        if (last) assert.ok(Math.hypot(...p.map((v, k) => v - last[k])) < 0.012, `a step at ${turn} ${down}`);
        last = p;
      }
    }
  }
});
