import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { shroudedFigure } from '../geometry/people/shrouded-figure.js';
import { standing } from '../geometry/props/craft.js';
import { stickNest } from '../geometry/props/stick-nest.js';
import { creepingVine } from '../geometry/props/creeping-vine.js';
import { clayCrust, driedMeat, drumstick, meatFork } from '../geometry/props/meal-parts.js';

const built = (part, told) => {
  const into = new GeometryBuilder(),
    joints = part(into, told),
    shape = into.build();
  shape.computeBoundingBox();
  return { joints, shape, ...shape.boundingBox };
};

test('a shrouded figure stands on its joint, as high as it is told, and reaches out before it', () => {
  for (const detail of [0, 1, 2]) {
    const { min, max, joints } = built(shroudedFigure, { high: 1.7, stoop: 0, reach: 0.6, detail });
    assert.ok(min.y >= -0.01 && min.y < 0.3 && max.y > 1.6 && max.y < 1.9, `detail ${detail}: ${min.y} to ${max.y}`);
    assert.ok(max.z > 0.5, 'its hands are before it');
    assert.equal(joints.hands.length, 2);
  }
});

test('one that stoops is lower, and a far one costs a tenth of a near one', () => {
  assert.ok(built(shroudedFigure, { stoop: 1, reach: 0 }).max.y < built(shroudedFigure, { stoop: 0, reach: 0 }).max.y - 0.08);
  const corners = detail => built(shroudedFigure, { detail }).shape.attributes.position.count;
  assert.ok(corners(2) * 8 < corners(0));
});

test('a vine creeps over the ground, and its leaves are told in the frame it is built in', () => {
  const groundAt = (x, z) => 0.1 * x + 0.05 * z,
    { joints, min, max } = built(creepingVine, { at: standing(10, groundAt(10, 4), 4), runners: 6, long: 3, leafy: 2, groundAt });
  assert.equal(joints.leaves.length, 36);
  for (const { x, y, z } of joints.leaves) assert.ok(Math.abs(y - groundAt(x, z)) < 1e-6);
  assert.ok(min.x > 5 && max.x < 15);
});

test('what a hand holds of a meal lies along z from its joint', () => {
  assert.ok(built(driedMeat, { long: 0.12, curls: 0 }).max.z - 0.12 < 0.01);
  const leg = built(drumstick, { long: 0.2 });
  assert.ok(leg.min.z > -0.05 && leg.min.z < -0.03 && Math.abs(leg.max.z - 0.16) < 0.005);
  assert.ok(Math.abs(built(meatFork, { long: 0.24 }).max.z - 0.17) < 0.005);
  const crust = built(clayCrust, { long: 0.17, wide: 0.085 });
  assert.ok(crust.max.x < 0.086 && crust.max.z < 0.044 && crust.min.y >= 0);
});

test('a nest of sticks is as wide and high as it is told, and its hollow lies within the rim', () => {
  const { min, max, joints } = built(stickNest, { wide: 2.8, high: 0.8, deep: 0.25, unruly: 0 });
  assert.ok(max.x < 1.65 && max.x > 1.3 && max.y > 0.75 && max.y < 1.05 && min.y > -0.1);
  assert.ok(Math.abs(joints.hollow.at.elements[13] - 0.6) < 1e-6 && joints.hollow.wide < joints.rim.wide);
});
