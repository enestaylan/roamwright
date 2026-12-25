import assert from 'node:assert/strict';
import test from 'node:test';
import { cattleBuild } from '../geometry/animals/cattle-breeds.js';
import { headMarks } from '../geometry/animals/cattle-head-marks.js';
import { cattleHeadFrame, cattleLandmarks } from '../geometry/animals/cattle-landmarks.js';
import { cattleSkull } from '../geometry/animals/cattle-skull.js';
import { createCreatureField } from '../geometry/bodies/creature-field.js';

const STEP = 0.004, // in the head's own lengths
  // living heads (geometry/animals/cattle-head-marks.js): breadth at the eyes, depth at the jaw, breadth and depth of the muzzle
  MEASURED = {
    cow: [0.43, 0.46, 0.28, 0.26],
    ox: [0.43, 0.46, 0.28, 0.26],
    bison: [0.55, 0.52, 0.3, 0.27],
    sheep: [0.45, 0.49, 0.24, 0.33],
    goat: [0.42, 0.46, 0.21, 0.3],
    reindeer: [0.43, 0.48, 0.27, 0.35],
    camel: [0.41, 0.43, 0.24, 0.27],
  };

// How broad and how deep a head is so far along it, in its own lengths, without the neck and the wool that lie round its back.
function sectionOf({ field, head }, along) {
  const within = (x, up) => field.at(...head(x, up, along)) < 0;
  let half = 0,
    top = -0.1,
    low = -0.1;
  for (let up = -0.3; up < 0.1; up += 0.02) {
    let x = 0;
    while (within(x, up) && x < 0.5) x += STEP;
    half = Math.max(half, x);
  }
  while (within(0, top) && top < 0.4) top += STEP;
  while (within(0, low) && low > -0.8) low -= STEP;
  return { breadth: 2 * half, depth: top - low };
}

test('a deer has a head of its own on the body of a goat', () => {
  const deer = cattleBuild('reindeer', {});
  assert.equal(deer.kind, 'goat');
  assert.notDeepEqual(headMarks(deer), headMarks(cattleBuild('goat', {})));
});

test('each head is as broad and as deep as those of the living kind', () => {
  for (const [build, [eyes, jaw, muzzle, lips]] of Object.entries(MEASURED)) {
    const p = cattleBuild(build, {}),
      A = cattleLandmarks(p),
      head = cattleHeadFrame(A),
      plan = { head, field: createCreatureField(cattleSkull(p, head, A), { axes: 3 }) },
      { eye } = headMarks(p),
      found = [
        sectionOf(plan, eye[2] - 0.07).breadth,
        sectionOf(plan, 0.42).depth,
        sectionOf(plan, 0.88).breadth,
        sectionOf(plan, 0.88).depth,
      ];
    [eyes, jaw, muzzle, lips].forEach((wanted, i) =>
      assert.ok(Math.abs(found[i] / wanted - 1) < 0.15, `${build}: ${found.map(v => v.toFixed(3))} for ${MEASURED[build]}`),
    );
  }
});
