import assert from 'node:assert/strict';
import test from 'node:test';
import { HAND_L, HAND_R } from '../geometry/bodies/figure-bones.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { headWarp, NEUTRAL } from '../geometry/people/head-traits.js';
import { personLook } from '../rendering/people/person.js';
import { putParts } from '../geometry/people/person-parts.js';
import { todaysGarments } from '../geometry/people/wardrobe-today.js';
import { createMovement } from '../motion/people/movement.js';

const kinds = todaysGarments(),
  { buildBody } = createFigureBuilder({ kinds, putParts }),
  SHIRT = { cut: 'buttoned shirt', colour: 0xe9ebee },
  bodyOf = words => buildBody(personLook({ wears: [SHIRT], ...words }, kinds), 5, 0).parts,
  plain = bodyOf({}),
  pointsOf = parts => parts.position.length / 3,
  onBone = (parts, bone) => Array.from({ length: pointsOf(parts) }, (_, i) => i).filter(i => parts.skinIndex[i * 4] === bone).length;

test('a watch with its dial and a ring with a stone lie on the hand they are told for', () => {
  const band = { bare: true, heights: [-0.65], width: 0.016, colour: 0x15120f },
    watch = bodyOf({ armBands: { left: { ...band, dial: { colour: 0xe8e8e4, rim: 0x94979b } } } }),
    strap = bodyOf({ armBands: { left: band } }),
    ring = bodyOf({ fingerRings: { right: { 2: { colour: 0x8a8e92 } } } }),
    stone = bodyOf({ fingerRings: { right: { 2: { colour: 0x8a8e92, stone: { colour: 0x16110f } } } } });
  assert.ok(pointsOf(strap) > pointsOf(plain) && pointsOf(watch) > pointsOf(strap) + 40);
  assert.ok(onBone(watch, HAND_R) === onBone(plain, HAND_R) && onBone(watch, HAND_L) >= onBone(plain, HAND_L));
  assert.ok(pointsOf(ring) > pointsOf(plain) && pointsOf(stone) > pointsOf(ring));
});

test('a shirt has round tails and an inner side near its hem as far as it is told', () => {
  const lined = bodyOf({ wears: [{ ...SHIRT, lined: 0.3 }] }),
    higher = bodyOf({ wears: [{ ...SHIRT, lined: 0.1 }] });
  assert.ok(pointsOf(lined) > pointsOf(higher) && pointsOf(higher) > pointsOf(plain));
});

test('a smile lifts the corners of the mouth and the cheeks, and leaves the brow where it is', () => {
  const at = (traits, p) => headWarp({ ...NEUTRAL, ...traits })(p, [0, 0, 0]),
    moved = (traits, p) => at(traits, p)[1] - at({}, p)[1];
  const corner = [28, -69, 85],
    cheek = [38, -33, 76],
    lid = [31, -10, 81],
    brow = [20, 30, 85];
  assert.ok(moved({ smile: 2 }, corner) > 2);
  assert.ok(moved({ beam: 2 }, cheek) > 1 && moved({ beam: 2 }, lid) > 0.5);
  for (const traits of [{ smile: 2 }, { beam: 2 }]) assert.ok(Math.abs(moved(traits, brow)) < 0.1);
});

test('somebody who stands does with their hands what is their own habit', () => {
  const ease = [0.3, 0.1, 0, -0.9, 0, 0, 0],
    poseOf = habits => {
      const movement = createMovement('stand', { habits });
      movement.pose(40);
      return JSON.stringify(movement.body);
    };
  assert.notEqual(poseOf([[ease, ease]]), poseOf(undefined));
  assert.equal(poseOf(undefined), poseOf(undefined));
});
