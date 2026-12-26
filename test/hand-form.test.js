import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bone, Vector3 } from 'three';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { handGirth } from '../geometry/people/figure-limbs.js';
import { FINENESS, posedHand } from '../geometry/people/hand-form.js';
import { handKind, handSkin } from '../geometry/people/hand-skin.js';
import { ovalEnd } from '../geometry/people/limb-end.js';
import { CROWD_BONE_OF, CROWD_CHEST } from '../geometry/people/crowd-weld.js';
import { PERSON_SKELETON, bindBody } from '../geometry/bodies/skeleton.js';
import { HAND_CHART, handChart } from '../math/people/hand-chart.js';
import { phonePose } from '../motion/crowds/crowd-today-poses.js';
import { CHEST_AT, FORE_R, HAND_R, SHOULDERS, FOREARM, UPPER_ARM } from '../geometry/bodies/figure-bones.js';
import { HAND_LIES, flatPose, handOf, laidPose, pointPose, slackPose, tapPose } from '../motion/people/figure-fingers.js';
import { HAND_JOINTS } from '../geometry/people/hand-bones.js';
import { CRADLED, EARED, cradlePose, gripMiddle, roomAbout, shutPose, sidesOf } from '../motion/people/hand-grasp.js';

const hand = handOf(HAND_JOINTS),
  copied = pose => ({ way: pose.way.slice(), curl: pose.curl.slice() }),
  shut = r => copied(shutPose(hand, r, 1, hand.shut)),
  POSES = {
    open: hand.open,
    bound: hand.bind,
    flat: flatPose(hand),
    'slack one way': slackPose(hand, 0.3),
    'slack another way': slackPose(hand, 0.77),
    'on a hilt': shut(0.0165),
    'on a strap': shut(0.009),
    'round a cup': shut(0.036),
    pointing: copied(pointPose(hand, 1, hand.shut)),
    typing: tapPose(hand),
    'with a telephone': cradlePose(hand),
    'with one at the ear': cradlePose(hand, EARED),
  };
const WRIST = -0.636; // the crease of the wrist, down the arm

// Where the joints of a finger, or of the thumb (4), are in a pose.
function jointsIn(pose, chain) {
  const first = chain < hand.fingers ? chain * hand.each : hand.thumb,
    joints = [hand.root[chain]];
  for (let i = 0; i < 3; i++) joints.push(joints[i].map((v, k) => v + pose.way[(first + i) * 3 + k] * hand.length[first + i]));
  return joints;
}
const point = (list, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]];

test('a hand is as long and as broad as people have them, and its fingers in proportion', () => {
  const { at, rest, shares } = posedHand(hand, flatPose(hand)),
    tips = [0, 1, 2, 3].map(finger => {
      let low = 0;
      shares.forEach(([bone], i) => (low = bone === finger * 3 + 2 ? Math.min(low, at[i * 3 + 1]) : low));
      return low;
    }),
    long = WRIST - tips[1];
  assert.ok(long > 0.178 && long < 0.198, `it is ${long} m long`);
  const middle = (hand.length[3] * 0.58 + hand.length[4] + hand.length[5]) / long;
  assert.ok(middle > 0.4 && middle < 0.46, `the middle finger is ${middle} of it`);
  assert.ok(
    tips[1] < tips[0] && tips[1] < tips[2] && tips[3] > tips[2] + 0.012,
    'the middle finger reaches furthest, the little one least',
  );
  const lastJoint = jointsIn(flatPose(hand), 2)[2][1];
  assert.ok(Math.abs(tips[3] - lastJoint) < 0.007, 'the little finger ends at the last joint of the ring finger');
  let broad = 0;
  for (let i = 0; i < rest.length / 3; i++)
    if (shares[i][0] < 12 && Math.abs(rest[i * 3 + 1] + 0.715) < 0.006) broad = Math.max(broad, Math.abs(rest[i * 3 + 2]));
  assert.ok(broad * 2 > 0.076 && broad * 2 < 0.094, `it is ${broad * 2} m broad`);
});

test('every hand is one skin, open only at the wrist, its points shared out whole', () => {
  for (const fineness of Object.keys(FINENESS)) {
    const { at, index, shares, rest } = posedHand(hand, hand.open, fineness),
      // the close hand's points along the edge of its two charts are there twice
      place = i =>
        point(at, i)
          .map(v => v.toFixed(6))
          .join(),
      sides = new Map();
    for (let t = 0; t < index.length; t++) {
      const [a, b] = [place(index[t]), place(index[t % 3 === 2 ? t - 2 : t + 1])],
        key = a < b ? `${a} ${b}` : `${b} ${a}`;
      sides.set(key, { count: (sides.get(key)?.count ?? 0) + 1, i: index[t] });
    }
    const open = [...sides.values()].filter(({ count }) => count === 1);
    assert.ok(open.length && open.every(({ i }) => rest[i * 3 + 1] > -0.625), `${fineness}: open only at the wrist`);
    for (const share of shares) assert.ok(Math.abs(share.reduce((sum, v, n) => sum + (n % 2 ? v : 0), 0) - 1) < 1e-9);
    // five fingers' ends, each apart from the others
    const ends = [2, 5, 8, 11, 14].map(bone => shares.findIndex(share => share[0] === bone));
    assert.ok(
      ends.every(i => i >= 0),
      `${fineness}: a finger is missing`,
    );
  }
  assert.equal(posedHand(hand, hand.open, 'near').nails.length, 5);
});

test('no finger goes through another, and no skin is drawn out, in any pose', () => {
  for (const [name, pose] of Object.entries(POSES)) {
    const { at, rest, index, shares } = posedHand(hand, pose),
      lines = [0, 1, 2, 3, 4].map(chain => jointsIn(pose, chain));
    shares.forEach(([bone], i) => {
      if (name === 'bound' || bone < 0 || bone % 3 === 0 || bone === hand.thumb) return;
      const own = Math.floor(bone / 3);
      lines.forEach((line, other) => {
        if (other === own) return;
        for (let k = 1; k < 3; k++) {
          const way = line[k + 1].map((v, n) => v - line[k][n]),
            from = point(at, i).map((v, n) => v - line[k][n]),
            t = Math.max(0, Math.min(1, from.reduce((sum, v, n) => sum + v * way[n], 0) / way.reduce((sum, v) => sum + v * v, 0))),
            away = Math.hypot(...from.map((v, n) => v - way[n] * t));
          assert.ok(away > 0.0032, `${name}: finger ${own} is ${((0.0085 - away) * 1000).toFixed(1)} mm deep in finger ${other}`);
        }
      });
    });
    for (let t = 0; t < index.length; t++) {
      const [a, b] = [index[t], index[t % 3 === 2 ? t - 2 : t + 1]],
        now = Math.hypot(...point(at, a).map((v, k) => v - at[b * 3 + k])),
        was = Math.hypot(...point(rest, a).map((v, k) => v - rest[b * 3 + k]));
      assert.ok(now < was * (name === 'round a cup' ? 6 : 4) + 0.008, `${name}: a side of ${was} m is drawn out to ${now}`);
    }
  }
});

test('no joint bends further than a living one, whatever is held', () => {
  const most = [1.63, 1.96, 1.31];
  for (const [name, { curl }] of Object.entries(POSES))
    for (let k = 0; k < hand.thumb; k++) {
      const bend = curl[k] - (k % 3 ? curl[k - 1] : 0);
      assert.ok(bend > -0.25 && bend < most[k % 3], `${name}: joint ${k % 3} of finger ${Math.floor(k / 3)} bends by ${bend}`);
    }
});

test('no finger is stiff that types or lies along a telephone at the ear: each bends at every joint, the last with the middle one, all much alike', () => {
  const bends = pose => [0, 1, 2, 3].map(f => [0, 1, 2].map(i => pose.curl[f * 3 + i] - (i ? pose.curl[f * 3 + i - 1] : 0)));
  for (const name of ['typing', 'with one at the ear']) {
    const all = bends(POSES[name]);
    for (const [, middle, last] of all) assert.ok(middle > 0.25 && last > 0.12 && last < middle, `${name}: bends of ${middle} and ${last}`);
    for (let f = 2; f < 4; f++) assert.ok(Math.abs(all[f][1] - all[f - 1][1]) < 0.2, `${name}: finger ${f} is unlike the one beside it`);
  }
});

test('no two hands hang alike, the same one hangs the same, and each finger is more bent than the one before it', () => {
  assert.deepEqual(slackPose(hand, 0.4), slackPose(hand, 0.4));
  assert.notDeepEqual(slackPose(hand, 0.4).way, slackPose(hand, 0.41).way);
  let more = 0;
  for (let draw = 0; draw < 1; draw += 0.05) {
    const { curl } = slackPose(hand, draw);
    if (curl[11] > curl[2] + 0.1) more++;
  }
  assert.ok(more > 17, `in ${more} hands of 20 the little finger is bent more than the first`);
});

// How far each finger, the thumb and the palm are from what a hand holds, the nearest point of each; below 0 within it.
function gapsOf(pose, room) {
  const { at, shares } = posedHand(hand, pose),
    gaps = { palm: 1, first: 1, middle: 1, ring: 1, little: 1, thumb: 1 },
    names = Object.keys(gaps);
  shares.forEach(([bone], i) => {
    const name = names[bone < 0 ? 0 : 1 + Math.min(4, Math.floor(bone / 3))];
    gaps[name] = Math.min(gaps[name], room(...point(at, i)));
  });
  return gaps;
}

test('no point of a hand is in a telephone it holds, before the eyes or at the ear, and all of it is about it', () => {
  for (const [name, lies] of Object.entries({ CRADLED, EARED })) {
    const gaps = gapsOf(cradlePose(hand, lies), roomAbout(lies));
    for (const [part, gap] of Object.entries(gaps)) {
      assert.ok(gap >= 0, `${name}: the ${part} is ${-gap * 1000} mm deep in it`);
      assert.ok(gap < 0.0025, `${name}: the ${part} is ${gap * 1000} mm off it`);
    }
  }
});

test('the thumb on a telephone bends no joint further than a thumb at its ease does', () => {
  const EASE = 1.05, // radians: the joint over its ball
    LAST = 0.7, //   and the last, which reaches 1.4 in a fist
    [ball, middle, last] = [0, 1, 2].map(k => (hand.thumb + k) * 3),
    bend = ({ way }, a, b) => Math.acos([0, 1, 2].reduce((sum, k) => sum + way[a + k] * way[b + k], 0));
  for (const [name, lies] of Object.entries({ CRADLED, EARED })) {
    const pose = cradlePose(hand, lies);
    assert.ok(bend(pose, ball, middle) < EASE, `${name}: ${bend(pose, ball, middle).toFixed(2)} over its ball`);
    assert.ok(bend(pose, middle, last) < LAST, `${name}: ${bend(pose, middle, last).toFixed(2)} at its last joint`);
  }
});

test('the thumb of who looks at a telephone lies over its glass, not along its edge', () => {
  const { way } = cradlePose(hand),
    { at, size } = CRADLED,
    [through, across] = sidesOf(CRADLED),
    end = hand.root[hand.fingers].map((v, k) =>
      [0, 1, 2].reduce((sum, i) => sum + way[(hand.thumb + i) * 3 + k] * hand.length[hand.thumb + i], v),
    ),
    along = side => side.reduce((sum, v, k) => sum + v * (end[k] - at[k]), 0);
  assert.ok(along(through) > size[0] / 2, 'it is before the glass');
  assert.ok(along(across) < size[1] / 2 - 0.01, `its end is ${(size[1] / 2 - along(across)) * 1000} mm in from the edge`);
});

test('a thumb held out beside the wrist keeps its form on an arm', () => {
  const pose = copied(hand.open);
  for (let k = hand.thumb; k < hand.thumb + 3; k++) pose.way.set([0.36, -0.04, 0.93], k * 3);
  for (const sleeved of [null, 0.65, 0.68]) {
    const [alone, onArm] = [null, ovalEnd(0.018, 0.025)].map(wrist =>
      handSkin(hand, { palm: 0, first: 1, pose }, { fineness: 'close', kind: handKind({}), wrist, sleeved }),
    );
    alone.bones.forEach(([bone], i) => {
      if (alone.rest[i * 3 + 1] > -0.706 || bone <= 1 + hand.thumb) return;
      for (let k = i * 3; k < i * 3 + 3; k++)
        assert.ok(Math.abs(alone.at[k] - onArm.at[k]) < 1e-9, `a point of it is moved, sleeved ${sleeved}`);
    });
  }
});

test('a hand closes on what it holds, thin or thick, and no more than its skin gives way', () => {
  const DEEP = 0.002;
  // a cord, a rein, a bag's handle, a stick, a hilt, a goblet, a mug, a bowl
  for (const r of [0.004, 0.006, 0.009, 0.0125, 0.0165, 0.021, 0.029, 0.0345, 0.04, 0.046]) {
    const [u, v] = gripMiddle(r, 1, [0, 0, 0]),
      gaps = gapsOf(shut(r), (x, y) => Math.hypot(x - u, y - v) - r);
    for (const [part, gap] of Object.entries(gaps)) assert.ok(gap > -DEEP, `the ${part} is ${-gap * 1000} mm deep in a thing of ${r} m`);
    for (const part of ['first', 'middle', 'ring'])
      assert.ok(gaps[part] < 0.003, `the ${part} is ${gaps[part] * 1000} mm off a thing of ${r} m`);
  }
});

test('the face of a telephone looks to the eyes of who holds it, its top up', () => {
  const bones = Array.from({ length: Math.max(17, CROWD_CHEST + 1) }, () => new Bone()),
    chest = bones[CROWD_CHEST];
  chest.position.y = CHEST_AT;
  bones[0].add(chest);
  chest.add(bones[4]);
  bones[4].add(bones[5]);
  bones[5].add(bones[14]);
  bones[4].position.set(0.2, SHOULDERS - CHEST_AT, 0);
  bones[5].position.y = -UPPER_ARM;
  bones[14].position.y = -FOREARM;
  const body = bindBody(PERSON_SKELETON, name => bones[CROWD_BONE_OF[name]]);
  for (let t = 0; t < 20; t += 1.7) {
    phonePose(body, t, 1, false);
    bones[0].updateMatrixWorld(true);
    const { at, lean } = CRADLED,
      middle = bones[14].localToWorld(new Vector3(-at[0], at[1] + UPPER_ARM + FOREARM, at[2])),
      face = new Vector3(-Math.cos(lean), -Math.sin(lean), 0).transformDirection(bones[14].matrixWorld),
      top = new Vector3(0, 0, 1).transformDirection(bones[14].matrixWorld),
      toEyes = new Vector3(0, 1.6, 0.12).sub(middle);
    assert.ok(toEyes.length() > 0.28 && toEyes.length() < 0.5, `it is held ${toEyes.length()} m from the eyes`);
    assert.ok(face.angleTo(toEyes) < 0.2, `it is turned ${face.angleTo(toEyes)} from them`);
    assert.ok(top.y > 0.4);
  }
});

test("a woman's hand is slimmer than a man's, an old one bonier, and its wrist the same", () => {
  const finger = kind => {
      const { at, shares } = posedHand(hand, hand.open, 'close', handKind(kind)),
        line = jointsIn(hand.open, 1);
      let [joint, between] = [0, 0];
      shares.forEach(([bone], i) => {
        if (bone < 3 || bone > 5) return;
        const place = point(at, i);
        if (Math.hypot(...place.slice(0, 2).map((v, k) => v - line[1][k])) < 0.0105)
          joint = Math.max(joint, Math.abs(place[2] - line[1][2]));
        const mid = [0, 1].map(k => (line[1][k] + line[2][k]) / 2);
        if (Math.hypot(...place.slice(0, 2).map((v, k) => v - mid[k])) < 0.0095)
          between = Math.max(between, Math.abs(place[2] - line[1][2]));
      });
      return { joint, between };
    },
    [man, woman, old] = [finger({}), finger({ fem: true }), finger({ age: 1 })];
  assert.ok(woman.between < man.between * 0.96);
  const knobby = ({ joint, between }) => joint / between;
  assert.ok(knobby(old) > knobby(man) * 1.04, `${knobby(old)} beside ${knobby(man)}`);
});

test('each finger has its nail in the chart of the back, and none in that of the palm', () => {
  const { across, up, left, wide, high, fingers } = HAND_CHART,
    chart = handChart(0.7),
    nail = (side, a, b) =>
      chart[(Math.round((b / high) * up) * 2 * across + side * across + Math.round(((a - left) / wide) * across)) * 4 + 3];
  for (const { a, b, joints, nail: size } of fingers) {
    const middle = b + joints[3] - size[1] / 2 - 1;
    assert.ok(nail(1, a, middle) > 110);
    assert.equal(nail(0, a, middle), 0);
    assert.equal(nail(1, a, middle - size[1]), 0);
  }
  const { chart: places } = posedHand(hand, hand.open);
  for (let i = 0; i < places.length; i += 3)
    assert.ok(
      places[i] > left - 4 && places[i] < left + wide + 6 && places[i + 1] > -10 && places[i + 1] < high,
      'a place lies off the chart',
    );
});

test('the end of a broad bare arm is no broader than the hand it goes into, once the skeleton has made that larger', () => {
  const HEIGHTS = [
      [-0.632, -0.622], // the arm's rim
      [-0.642, -0.634], // the hand just below it
    ],
    { buildBody } = createFigureBuilder({});
  for (const w of [1, 1.3, 1.6]) {
    const { parts, sx } = buildBody({ garb: 'tunic', bare: true, person: {}, w }, 7, 3),
      out = HEIGHTS.map(() => 0);
    for (let i = 0; i < parts.position.length / 3; i++) {
      const [x, y, z] = parts.position.subarray(i * 3, i * 3 + 3),
        which = HEIGHTS.findIndex(([from, to]) => y - SHOULDERS > from && y - SHOULDERS < to),
        joints = [0, 1, 2, 3].map(k => [parts.skinIndex[i * 4 + k], parts.skinWeight[i * 4 + k] / 255]);
      if (which < 0 || !joints.every(([bone, share]) => !share || bone === HAND_R || bone === FORE_R)) continue;
      const hand = joints.reduce((sum, [bone, share]) => sum + (bone === HAND_R ? share : 0), 0),
        larger = 1 + hand * (handGirth(w) - 1);
      out[which] = Math.max(out[which], Math.hypot((x - sx) * larger, z * larger));
    }
    assert.ok(out[1] > 0.02, 'the wrist was found');
    assert.ok(out[0] - out[1] < 0.0025, `w ${w}: the arm is ${out[0]} m out, the hand ${out[1]}`);
  }
});

test('the hands of a crowd and of those farther off have few triangles, and five fingers still', () => {
  const triangles = fineness => posedHand(hand, hand.open, fineness).index.length / 3;
  assert.ok(triangles('crowd') < 500, `${triangles('crowd')} near by`);
  assert.ok(triangles('far') < 95, `${triangles('far')} at fifteen metres`);
  assert.ok(triangles('light') < 80, `${triangles('light')} at twenty-five`);
});

test('a hand that lies on a table has no finger in the wood, and its fingers touch it', () => {
  for (let draw = 0; draw < 1; draw += 0.09) {
    const pose = laidPose(hand, draw, HAND_LIES),
      { at } = posedHand(hand, pose, 'close');
    let deepest = 0;
    for (let i = 0; i < at.length; i += 3) deepest = Math.max(deepest, at[i]);
    assert.ok(deepest < HAND_LIES + 0.004, `${deepest} m under the wrist, the wood at ${HAND_LIES}`);
    assert.ok(deepest > HAND_LIES - 0.008, 'it lies on it');
    for (let k = 0; k < hand.thumb; k++) assert.ok(pose.curl[k] >= 0, 'no finger bends backward');
  }
});
