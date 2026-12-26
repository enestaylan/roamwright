import assert from 'node:assert/strict';
import test from 'node:test';
import { EYE_TAG } from '../geometry/animals/animal-skin.js';
import { beastEyes } from '../geometry/animals/beast-face.js';
import { whiskerRoots } from '../geometry/animals/beast-whiskers.js';
import { canineBodies, canineRig, WITHERS } from '../geometry/animals/canine-body.js';
import { PUPIL_TAG } from '../geometry/bodies/eye-tags.js';
import { HAIR_NEAR } from '../geometry/people/hair-tags.js';
import { caninePose } from '../motion/animals/animal-canine-bearing.js';
import { blinkAt } from '../motion/animals/creature-eyes.js';
import { BONE } from '../motion/animals/quadruped-rig.js';
import { breadthAt, headOf, outlineOf } from './head-measures.js';

// A cat, a black leopard and a tiger; each with what is known of its kind: how wide the open eye is and how far the two stand apart, how far the nose is
// below them, and how wide the nose's leather is, all against the breadth of the head over its cheeks.
const KINDS = {
    cat: { eye: [0.17, 0.25], apart: [0.42, 0.52], below: [0.2, 0.32], leather: [0.09, 0.16] },
    panther: { eye: [0.09, 0.18], apart: [0.36, 0.5], below: [0.22, 0.36], leather: [0.12, 0.2] },
    tiger: { eye: [0.09, 0.15], apart: [0.32, 0.44], below: [0.25, 0.38], leather: [0.13, 0.2] },
    lioness: { eye: [0.09, 0.16], apart: [0.32, 0.46], below: [0.25, 0.42], leather: [0.13, 0.22] },
  },
  isBall = tag => tag >= EYE_TAG - 0.01 && tag <= EYE_TAG + PUPIL_TAG.from + PUPIL_TAG.span + 0.01;

test('the eyes, the nose and the breadth of the head are to one another as in a real cat, leopard and tiger', () => {
  for (const [breed, real] of Object.entries(KINDS)) {
    const whole = headOf(breed),
      { T, head } = whole,
      E = T.eye;
    let wide = 0;
    for (let along = 0.1; along < 0.7; along += 0.05)
      for (let up = -0.2; up < 0.2; up += 0.05) wide = Math.max(wide, breadthAt(whole, up, along));
    const eye = head(...E.at),
      nose = head(...T.nose.at),
      found = {
        eye: (2.1 * E.open[0] * E.r) / wide,
        apart: (2 * E.at[0]) / wide,
        below: (eye[1] - nose[1]) / T.long / wide,
        leather: (2 * (T.nose.wing[0] + T.nose.wingR[0])) / wide,
      };
    for (const [what, value] of Object.entries(found))
      assert.ok(
        value > real[what][0] && value < real[what][1],
        `${breed}: ${what} ${value.toFixed(3)} of the head's breadth (${wide.toFixed(2)})`,
      );
  }
});

// The side view of a great cat along the middle of its face: [how steeply the face falls at its steepest by the eyes, how steeply the bridge does to the nose, the
// depth of the muzzle from the bridge to the chin against its length before the eyes], both slopes against the line of the face.
const PROFILES = {
  panther: { stop: [1.1, 1.6], bridge: [0.2, 0.45], deep: [1.4, 1.9] },
  tiger: { stop: [1.3, 1.9], bridge: [0.1, 0.35], deep: [1.3, 1.8] },
  lioness: { stop: [0.8, 1.35], bridge: [0.1, 0.4], deep: [1.1, 1.5] },
};

test('from the side a great cat has a step at its eyes, a bridge near level before it and a deep muzzle with a chin under the nose', () => {
  for (const [breed, real] of Object.entries(PROFILES)) {
    const { T, head, field } = headOf(breed),
      // the skin over the middle of the face, and the front of it at a height
      top = along => {
        let up = 0.6;
        while (up > -0.2 && field.at(...head(0, up, along)) > 0) up -= 0.002;
        return up;
      },
      slope = (a, b) => (top(a) - top(b)) / (b - a),
      eye = T.eye.at[2],
      nose = T.nose.at[2],
      foot = T.jaw.at(-2)[2], // the chin as it lies when the mouth is shut
      found = {
        stop: Math.max(...Array.from({ length: 11 }, (_, i) => slope(eye - 0.04 + i * 0.01, eye + 0.02 + i * 0.01))),
        bridge: slope(eye + 0.13, nose - 0.06),
        deep: (top(nose - 0.08) - foot) / (nose - eye),
      };
    for (const [what, value] of Object.entries(found))
      assert.ok(value > real[what][0] && value < real[what][1], `${breed}: ${what} ${value.toFixed(3)}`);
    assert.ok(found.stop > 2.5 * found.bridge, `${breed}: brow, bridge and nose are one slope`);
    assert.ok(nose - T.jaw.at(-1)[0] < 0.03, `${breed}: the chin lies behind the nose`);
  }
});

test('the upper lid lies over the iris, and coming down it meets the lower one', () => {
  for (const breed of Object.keys(KINDS)) {
    const { T, A } = headOf(breed),
      [, high, low] = T.eye.open;
    assert.ok(high < 0.75 * T.eye.irisSize, `${breed}: the lid covers the top of the iris`);
    for (const { at, lid } of beastEyes(A, T)) {
      assert.ok(Math.abs(Math.hypot(...lid.axis) - 1) < 1e-9);
      // the middle of the upper edge, turned about the hinge by all its way, is at the height of the lower one's
      assert.ok(Math.abs(lid.shut - Math.asin(high) - Math.asin(low)) < 1e-9 && lid.shut < 1.6);
      assert.ok(Math.hypot(...lid.at.map((v, i) => v - at[i])) < 0.2 * T.eye.r, 'the hinge runs through the ball');
    }
  }
});

test('no point of an eye is without its place: the pupil opens in rings from the slit to near the edge of the iris, below the tags of hair', () => {
  assert.ok(EYE_TAG + PUPIL_TAG.from + PUPIL_TAG.span < HAIR_NEAR - 0.5);
  for (const breed of Object.keys(KINDS)) {
    const [far, near] = canineBodies({ breed }),
      tags = new Set([...near.aTag].filter(isBall).map(v => v.toFixed(3)));
    assert.ok(tags.size >= 6, `${breed}: ${tags.size} steps of a pupil`);
    assert.ok([...far.aTag].some(isBall) && ![...far.aTag].some(v => v > EYE_TAG && isBall(v)), 'a far eye is plain');
  }
});

test('the lids lie on the face all round, with no gap behind them', () => {
  for (const breed of Object.keys(KINDS)) {
    const { A, T, field } = headOf(breed),
      [, near] = canineBodies({ breed }),
      eyes = beastEyes(A, T),
      r = T.eye.r * T.long;
    // every corner about the eye that is neither the ball nor the skin's own: none hangs off the face by more than the thickness of a lid
    let looked = 0;
    for (let v = 0; v < near.aTag.length; v++) {
      if (near.aTag[v] < 1.15 || near.aTag[v] > 1.25) continue;
      const q = [0, 1, 2].map(c => near.position[v * 3 + c] / WITHERS),
        away = Math.min(...eyes.map(({ at }) => Math.hypot(...at.map((c, i) => c - q[i]))));
      if (away > 1.6 * r) continue;
      looked++;
      assert.ok(away > 0.97 * r && field.at(...q) < 0.6 * r, `${breed}: a lid's edge ${away / r} from the ball's middle`);
    }
    assert.ok(looked > 100);
  }
});

test('each whisker grows from the skin of a pad beside the nose, in rows, or from over an eye', () => {
  for (const breed of Object.keys(KINDS)) {
    const { T, head, field } = headOf(breed),
      all = whiskerRoots(T.whiskers, head, field),
      pads = all.filter(({ bone }) => bone === BONE.lip),
      nose = head(...T.nose.at);
    for (const side of [1, -1]) assert.ok(pads.filter(w => w.side === side).length >= 12, `${breed}: whiskers a side`);
    for (const { root, side } of all)
      assert.ok(Math.abs(field.at(...root)) < 0.004 * T.long && root[0] * side > 0, `${breed}: rooted in the skin`);
    for (const { root } of pads) assert.ok(Math.hypot(...root.map((v, i) => v - nose[i])) < 0.33 * T.long, `${breed}: on the pad`);
    // no two from one point
    for (let i = 0; i < all.length; i++)
      for (let j = 0; j < i; j++)
        assert.ok(Math.hypot(...all[i].root.map((v, c) => v - all[j].root[c])) > 0.008 * T.long, `${breed}: ${i} and ${j}`);
  }
});

test('the far head has the outline of the near one', () => {
  for (const breed of Object.keys(KINDS)) {
    const whole = headOf(breed),
      [far, near] = canineBodies({ breed });
    for (const across of [true, false]) {
      const [a, b] = [outlineOf(whole, far, across), outlineOf(whole, near, across)];
      // but for the ways that end where the head is cut from the neck
      for (let i = 0; i < 16; i++)
        if (b[i] > 0.28)
          assert.ok(Math.abs(a[i] - b[i]) < 0.16, `${breed}: ${across ? 'front' : 'side'} ${i}: ${a[i].toFixed(2)} for ${b[i].toFixed(2)}`);
    }
  }
});

test('eyes blink seldom, a cat at its ease now and then slowly, and never past shut; a dead one does not', () => {
  let shut = 0,
    most = 0;
  const steps = 20000;
  for (let i = 0; i < steps; i++) {
    const v = blinkAt(i * 0.02, 0.37, 1);
    assert.ok(v >= 0 && v <= 1);
    most = Math.max(most, v);
    shut += v > 0.5 ? 1 : 0;
  }
  assert.ok(most > 0.98 && shut / steps > 0.01 && shut / steps < 0.12, `shut ${shut / steps} of the time`);
  const { rig } = canineRig({ breed: 'cat' }),
    a = { rig, group: { scale: { y: 1 } }, pose: 'idle', seed: 0.37, x: 0, y: 0, z: 0, yaw: 0, fixY: null, speed: 0 },
    lids = [],
    looks = [];
  for (let t = 0; t < 40; t += 1 / 30) {
    caninePose(a, 1 / 30, t, null, null);
    lids.push(2 * Math.acos(Math.min(1, rig.bones[BONE.lidL].quaternion.w)));
    looks.push(rig.bones[BONE.eyeL].rotation.y);
  }
  assert.ok(Math.max(...lids) > 0.9 * rig.lids[0].shut && Math.min(...lids) === 0, 'the lids come down and go up again');
  assert.ok(
    Math.max(...looks) - Math.min(...looks) > 0.1 && looks.every(v => Math.abs(v) <= 0.34),
    'the eyes go from one thing to another',
  );
  a.pose = 'dead';
  for (let t = 0; t < 3; t += 1 / 30) caninePose(a, 1 / 30, t, null, null);
  const at = rig.bones[BONE.lidL].quaternion.w;
  for (let t = 3; t < 12; t += 1 / 30) {
    caninePose(a, 1 / 30, t, null, null);
    assert.equal(rig.bones[BONE.lidL].quaternion.w, at);
  }
});
