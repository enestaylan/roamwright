// A bare arm of one of a crowd where a hand of living flesh ends it: the arm deepens toward the hand, as the hand does, and nothing jumps at the wrist.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTodaysLook, todaysBodies, todaysCrowd } from '../geometry/people/crowd-today.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { FOREARM, FORE_L, FORE_R, SHOULDERS, UPPER_ARM } from '../geometry/bodies/figure-bones.js';

const SKIN = 2, // the weld's palette
  WRIST = SHOULDERS - UPPER_ARM - FOREARM;

test('a bare arm is as deep in colour at the wrist as the hand that ends it', () => {
  const looks = new Map(todaysCrowd({ looks: TODAY_LOOKS }).looks),
    [near] = buildTodaysLook(todaysBodies(), looks.get('tee'), 481).figures,
    { position, color, aPalette } = near,
    // how light the skin of the arms is between two heights, on the back of the hand's side
    lightAt = (low, high) => {
      let [sum, count] = [0, 0];
      for (let i = 0; i < aPalette.length; i++) {
        const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
        if (aPalette[i] !== SKIN || y < WRIST + low || y > WRIST + high || Math.abs(x) < 0.12 || z > 0.03) continue;
        sum += color[i * 3] / 255;
        count++;
      }
      assert.ok(count > 5, `${count} points between ${low} and ${high}`);
      return sum / count;
    },
    elbow = lightAt(0.15, 0.24),
    arm = lightAt(0.005, 0.03),
    hand = lightAt(-0.04, -0.005);
  assert.ok(Math.abs(arm / hand - 1) < 0.06, `the arm ${arm}, the hand ${hand}`);
  assert.ok(arm / elbow < 0.95, `the wrist ${arm}, the elbow ${elbow}`);
});

test('the hand of whoever goes with bare arms and legs begins as broad as the arm it ends, however near the thigh is', () => {
  const { buildBody } = createFigureBuilder(),
    MIDDLE = 0.013; // metres over the wrist's joint, where the arm's skin and the hand's end cross
  for (const w of [1, 1.12, 1.3]) {
    const { sx, head } = buildBody({ garb: 'skin', bare: 1, skin: 0xb98f6e, hair: 0x2a2018, hairStyle: 'short', w, person: {} }, 7, 0),
      { position, skinIndex, skinWeight, index } = head.flesh,
      edges = new Map();
    for (let t = 0; t < index.length; t += 3)
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 0],
      ]) {
        const ends = [index[t + a], index[t + b]]
            .map(i => [i, Array.from(position.subarray(i * 3, i * 3 + 3), v => v.toFixed(5)).join()])
            .sort((p, q) => (p[1] < q[1] ? -1 : 1)),
          key = ends.map(([, at]) => at).join('|');
        edges.set(key, edges.has(key) ? null : ends[0][0]);
      }
    for (const [side, fore] of [
      [-1, FORE_L],
      [1, FORE_R],
    ]) {
      const out = [];
      for (const i of edges.values()) {
        if (i === null) continue;
        const [x, y, z] = position.subarray(i * 3, i * 3 + 3),
          ofArm = [0, 1, 2, 3].some(k => skinIndex[i * 4 + k] === fore && skinWeight[i * 4 + k] > 0);
        if (ofArm && Math.abs(y - WRIST - MIDDLE) < 0.01) out.push(Math.hypot(x - side * sx, z));
      }
      assert.ok(out.length > 12, `${out.length} points of the two edges`);
      assert.ok(
        Math.max(...out) < 0.028 * Math.max(1, w),
        `of breadth ${w} one stands ${(Math.max(...out) * 1000).toFixed(1)} mm off the arm's middle`,
      );
    }
  }
});
