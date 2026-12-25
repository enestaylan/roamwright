// Weapons made alike, by their measures: each row builds, carries its hold, and grows by what it is told.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { assemble } from '../geometry/builder/assemble.js';
import { hookedKind, stoneAxeKind, sweptKind, warHammerKind, woundGrip } from '../geometry/props/weapon-kinds.js';

const spanOf = ({ recipe }, detail = 0) => {
  const into = new GeometryBuilder();
  assemble(into, recipe, { detail });
  const geometry = into.build(true);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  return { long: max.z - min.z, ahead: max.z, across: max.y - min.y, points: geometry.attributes.position.count };
};

test('a swept blade is as long as it is told, and so is its reach', () => {
  const short = sweptKind('short', { long: 0.6 }),
    long = sweptKind('long', { long: 0.9 });
  assert.ok(Math.abs(spanOf(long).long - spanOf(short).long - 0.3) < 0.01);
  assert.ok(Math.abs(long.hold.reach - 0.97) < 1e-9);
});

test('a hooked blade on a haft reaches past one on a hilt', () => {
  const hilted = hookedKind('a hook'),
    hafted = hookedKind('a hook on a haft', { at: 0.5, back: 0.3, wooden: true });
  assert.ok(spanOf(hafted).ahead > spanOf(hilted).ahead + 0.4);
  assert.equal(hafted.hold.reach, 1.2);
});

test('an axe of stone has a blade to either side', () => {
  const { across } = spanOf(stoneAxeKind('an axe'));
  assert.ok(across > 0.3 && across < 0.45, `${across} m from edge to edge`);
});

test('a hammer’s head sits where it is told, its hold with it, and it is lighter from afar', () => {
  const row = warHammerKind('a hammer', { headAt: 0.7, half: 0.2 });
  assert.equal(row.hold.reach, 0.7);
  assert.equal(row.hold.head.half, 0.2);
  assert.ok(spanOf(row).ahead > spanOf(warHammerKind('another')).ahead + 0.1);
  assert.ok(spanOf(row, 1).points < 0.7 * spanOf(row).points);
});

test('a grip is wound as often as it is told', () => {
  const wound = { from: -0.2, to: 0.2, turns: 5 };
  assert.equal(woundGrip(wound, 0.02, ['leather', 'leather'], 0).length, 15);
  assert.equal(woundGrip(wound, 0.02, ['leather', 'leather'], 1).length, 2);
});
