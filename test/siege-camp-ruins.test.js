import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder.js';
import { BURNED_QUAY, burnedPier, quayDebris } from '../geometry/burned-quay.js';
import { DRY_CONDUIT, conduitRun } from '../geometry/dry-conduit.js';
import { createFigureUnitShapes, createUnitShapes } from '../geometry/primitives.js';
import { FIELD_ARMS, strewArms } from '../geometry/prop-battlefield.js';
import { SIEGE_WORKS, barricade, ramHousing, ramLog, siegeLadder } from '../geometry/prop-siege.js';
import { STEPPE_CAMP, createSteppeCampProps } from '../geometry/prop-steppe-camp.js';
import { STONE_TREE, createStoneTreeProps } from '../geometry/prop-stone-trees.js';
import { TOPPLED_TREE, toppledTree } from '../geometry/toppled-tree.js';
import { mulberry32 } from '../math/random.js';

const U = { ...createUnitShapes(), ...createFigureUnitShapes() };
const flat = () => 0;
const bytes = b => b.build().attributes.position.array;

// Builds into fresh builders twice from one seed and once from another; returns the three.
function thrice(build) {
  return [7, 7, 8].map(seed => {
    const B = { wood: new GB(), stone: new GB(), rock: new GB(), cloth: new GB(), trim: new GB(), rubble: new GB() };
    build(B, mulberry32(seed));
    return B;
  });
}

test('the siege works lean, stand and heap as their ground and stream say', () => {
  const ladder = new GB();
  siegeLadder(ladder, U, 0, 0, 3.6, 8, 0, [0.4, 0.3, 0.2]);
  const box = ladder.build();
  box.computeBoundingBox();
  assert.ok(box.boundingBox.max.y > 7.5 && box.boundingBox.max.y < 8.6, 'its top at the parapet');
  assert.ok(box.boundingBox.min.z < 0.3 && box.boundingBox.max.z > 3.4, 'from its foot to the wall');
  const [a, b, c] = thrice((B, R) => {
    ramHousing(B.wood, U, R, 0, 0, 0);
    ramLog(B.trim, U, 0, 0, 0);
    barricade(B.stone, U, R, flat, -5, 0, 5, 0);
  });
  assert.deepEqual(bytes(a.wood), bytes(b.wood));
  assert.deepEqual(bytes(a.stone), bytes(b.stone));
  assert.notDeepEqual(bytes(a.stone), bytes(c.stone));
  assert.equal(a.trim.build().attributes.position.count > 0, true, 'the log apart from its housing');
  assert.equal(Object.isFrozen(SIEGE_WORKS), true);
});

test('arms lie strewn within their field, javelins leaning back the way they came', () => {
  const B = new GB();
  strewArms(B, U, mulberry32(3), flat, { x: 10, z: 20, rx: 4, rz: 2 }, 12, 6, { thrown: [0, 1] });
  const g = B.build();
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.x > 10 - 4 - 1.5 && g.boundingBox.max.x < 10 + 4 + 1.5);
  assert.ok(g.boundingBox.max.z > 22, 'a javelin from +z leans its head toward +z');
  assert.equal(Object.isFrozen(FIELD_ARMS), true);
});

test("a steppe camp's pieces fill their builders the same from the same stream", () => {
  const camp = createSteppeCampProps({ shapes: U }),
    [a, b] = thrice((B, R) => {
      camp.yurt(B, R, 3, 0x7a634a);
      camp.yurt(B, R, 2.5, 0x9c8c70, true);
      camp.skullPole(B, R);
      camp.clanStandard(B, R, 0x4a5a3e);
      camp.hearthRing(B, R);
    });
  for (const kind of ['wood', 'cloth', 'trim', 'stone']) {
    assert.ok(a[kind].count > 0, kind);
    assert.deepEqual(bytes(a[kind]), bytes(b[kind]));
  }
  assert.equal(STEPPE_CAMP.bone, 0xbdb39c);
});

test("a petrified forest's trees stand whole or to their break and its logs lie along z, the same from the same stream", () => {
  const trees = createStoneTreeProps({ shapes: U }),
    [a, b, c] = thrice((B, R) => {
      trees.stoneTree(B, R, 7);
      trees.stoneStump(B, R, 5);
      trees.stoneLog(B, R, 9);
    });
  for (const kind of ['stone', 'rubble']) {
    assert.ok(a[kind].count > 0, kind);
    assert.deepEqual(bytes(a[kind]), bytes(b[kind]));
  }
  assert.notDeepEqual(bytes(a.stone), bytes(c.stone));
  const trunk = new GB();
  trees.stoneStump({ stone: trunk, rubble: new GB() }, mulberry32(7), 4);
  const standing = trunk.build();
  standing.computeBoundingBox();
  assert.ok(standing.boundingBox.max.y > 3.6 && standing.boundingBox.max.y < 5.5, 'a trunk stands to about its break');
  const log = new GB();
  trees.stoneLog({ stone: log, rubble: new GB() }, mulberry32(7), 8);
  const g = log.build();
  g.computeBoundingBox();
  assert.ok(g.boundingBox.max.z > 7 && g.boundingBox.min.z > -1 && g.boundingBox.max.y < 1.6, 'a log lies along z, low');
  const whole = new GB();
  trees.stoneTree({ stone: whole, rubble: new GB() }, mulberry32(7), 7);
  const crown = whole.build();
  crown.computeBoundingBox();
  assert.ok(crown.boundingBox.max.y > 5 && crown.boundingBox.max.y < 10, 'a whole tree stands about its height');
  assert.ok(crown.boundingBox.max.x - crown.boundingBox.min.x > 3, 'its crown spreads');
  assert.equal(STONE_TREE.bands.length, 5);
});

test('a burned pier, quay debris, a dry conduit and a toppled tree build from a town pass', () => {
  const solids = [],
    [a, b, c] = thrice((B, R) => {
      const K = { ...B, Y: (u, v) => 0.02 * u + 0.01 * v, solid: (...s) => solids.push(s) };
      burnedPier(K, R, U, 0, 20, { sea: 0, top: 2.4, width: 5, pileStep: 3 });
      quayDebris(K, R, U, { u0: -30, u1: 30, apron: 16, quay: 2.4 });
      conduitRun(K, R, -20, 4, 20, 4, 6);
      toppledTree(K, R, U, 8, -6, 0.7);
    });
  assert.ok(a.wood.count > 0 && a.stone.count > 0 && a.rock.count > 0);
  assert.deepEqual(bytes(a.wood), bytes(b.wood));
  assert.notDeepEqual(bytes(a.wood), bytes(c.wood));
  assert.ok(solids.length >= 3 * (5 + 1), 'each conduit pier and each tree stands solid');
  assert.equal(DRY_CONDUIT.bay, 7);
  assert.equal(BURNED_QUAY.timber, 0x3a332b);
  assert.equal(TOPPLED_TREE.bark, 0x5e5345);
});
