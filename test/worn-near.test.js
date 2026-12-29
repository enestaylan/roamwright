import assert from 'node:assert/strict';
import test from 'node:test';
import { HAND_L, HAND_R } from '../geometry/bodies/figure-bones.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { IRONED } from '../geometry/people/sewn-lines.js';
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

test('an ironed shirt says so to its material, and is cut as any other', () => {
  const ironed = bodyOf({ wears: [{ ...SHIRT, ironed: true }] }),
    marksOf = ({ aCut }) => new Set(Array.from({ length: aCut.length / 4 }, (_, i) => aCut[i * 4 + 2]));
  assert.ok([...marksOf(ironed)].some(wide => wide >= IRONED) && [...marksOf(plain)].every(wide => wide < IRONED));
  assert.ok(Math.abs(pointsOf(ironed) / pointsOf(plain) - 1) < 0.02);
});

test('square shoulders stand higher at their ends, and the hands hang where they hung', () => {
  const square = bodyOf({ proportions: { square: 1.75 } }),
    common = bodyOf({ proportions: { square: 1 } }),
    heightAt = ({ position }, from, to) => {
      let most = 0;
      for (let i = 0; i < position.length; i += 3)
        if (Math.abs(position[i]) > from && Math.abs(position[i]) < to) most = Math.max(most, position[i + 1]);
      return most;
    };
  const risen = heightAt(square, 0.16, 0.18) - heightAt(common, 0.16, 0.18);
  assert.ok(risen > 0.02 && risen < 0.035, `${risen} m`);
  const lowest = ({ position, skinIndex }) =>
    Math.min(...Array.from({ length: position.length / 3 }, (_, i) => (skinIndex[i * 4] === HAND_L ? position[i * 3 + 1] : 9)));
  assert.ok(Math.abs(lowest(square) - lowest(common)) < 1e-6);
});

test('trousers told of a heel go out over it behind, and nowhere else', () => {
  const legOf = words => bodyOf({ wears: [{ cut: 'trousers', colour: 0x18181b, ...words }] }).position,
    [cut, led] = [legOf({}), legOf({ heel: 0.094 })],
    behind = at =>
      Math.min(...Array.from({ length: at.length / 3 }, (_, i) => (at[i * 3 + 1] > 0.05 && at[i * 3 + 1] < 0.1 ? at[i * 3 + 2] : 0)));
  assert.equal(cut.length, led.length);
  assert.ok(behind(led) < behind(cut) - 0.003 && behind(led) < -0.088, `${behind(led)} and ${behind(cut)}`);
  // (cloth is let fall anew: its folds at the knee lie a little otherwise)
  const above = Array.from({ length: cut.length / 3 }, (_, i) => i * 3).filter(i => cut[i + 1] > 0.3),
    moved = above.reduce((sum, i) => sum + Math.abs(cut[i + 2] - led[i + 2]), 0) / above.length;
  assert.ok(moved < 0.002, `${moved} m`);
});
