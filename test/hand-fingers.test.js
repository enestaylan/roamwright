import assert from 'node:assert/strict';
import { test } from 'node:test';
import { posedHand } from '../geometry/people/hand-form.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { flatPose, handOf, slackPose } from '../motion/people/figure-fingers.js';
import { gripMiddle, shutPose } from '../motion/people/hand-grasp.js';

const COUNTS = [2, 3, 5, 6],
  apart = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));

// Where the end of each finger is in a pose, finger by finger.
function endsIn(hand, pose) {
  return Array.from({ length: hand.fingers }, (_, finger) => {
    const at = [...hand.root[finger]];
    for (let i = finger * hand.each; i < (finger + 1) * hand.each; i++)
      for (let k = 0; k < 3; k++) at[k] += pose.way[i * 3 + k] * hand.length[i];
    return at;
  });
}

test('a hand has as many fingers as it is asked for, each its own from the knuckle to the end', () => {
  for (const count of COUNTS) {
    const hand = handOf(undefined, count);
    assert.equal(hand.fingers, count);
    for (const fineness of ['near', 'few', 'crowd', 'far', 'light']) {
      const { shares } = posedHand(hand, hand.open, fineness);
      for (let finger = 0; finger < count; finger++)
        assert.ok(
          shares.some(([bone]) => bone === finger * hand.each + hand.each - 1),
          `${count} fingers, ${fineness}: finger ${finger} has no end`,
        );
    }
    assert.equal(posedHand(hand, hand.open, 'near').nails.length, count + 1);
    const ends = endsIn(hand, flatPose(hand));
    for (let finger = 1; finger < count; finger++)
      assert.ok(apart(ends[finger], ends[finger - 1]) > 0.012, `${count} fingers: ${finger} lies in its neighbour`);
  }
});

test('its bones are its own, whoever asks, and no hand has fewer than two fingers or more than six', () => {
  assert.equal(handOf(undefined, 5), handOf(undefined, 5));
  assert.equal(handOf(), handOf(undefined, 4));
  assert.notEqual(handOf(undefined, 5).count, handOf().count);
  for (const count of [1, 7, 3.5]) assert.throws(() => handOf(undefined, count), /finger/);
});

test('a hand of any number of fingers hangs slack and closes round what it holds', () => {
  for (const count of COUNTS) {
    const hand = handOf(undefined, count),
      open = endsIn(hand, slackPose(hand, 0.3)),
      radius = 0.0165,
      shut = endsIn(hand, shutPose(hand, radius, 1, hand.shut)),
      [u, v] = gripMiddle(radius, 1, [0, 0, 0]);
    shut.forEach((end, finger) => {
      const away = Math.hypot(end[0] - u, end[1] - v);
      assert.ok(away > radius && away < radius + 0.025, `${count} fingers: ${finger} ends ${away} m from the middle of what is held`);
      assert.ok(apart(end, open[finger]) > 0.02, 'it closed');
    });
  }
});

test('the skin of every hand lies within the chart its creases and pores are drawn on', () => {
  const chartOf = count => Array.from(posedHand(handOf(undefined, count), handOf(undefined, count).open, 'few').chart),
    ROOM = 4, // millimetres: the edge of a broader palm
    known = chartOf(4),
    [least, most] = [Math.min(...known), Math.max(...known)];
  for (const count of COUNTS)
    assert.ok(
      chartOf(count).every(place => place >= least - ROOM && place <= most + ROOM),
      `${count} fingers: a place off the chart`,
    );
});

test('a person of three fingers has them near and far, and one of four the same body as ever', () => {
  const { buildBody } = createFigureBuilder(),
    look = { garb: 'tunic', skin: 0xb98d6d, color: 0x6a5a44 },
    of = (fingers, lod) => buildBody({ ...look, hands: { fingers } }, 5, lod).parts.position;
  for (const lod of [0, 1, 2]) {
    assert.deepEqual(of(4, lod), of(undefined, lod));
    assert.notEqual(of(3, lod).length, of(4, lod).length);
  }
});
