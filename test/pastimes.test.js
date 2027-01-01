import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { keyed, keyboardPlaces } from '../geometry/props/music-parts.js';
import { BELT, HAND_L, HAND_R, LEG_L, LEG_R } from '../geometry/bodies/figure-bones.js';
import { bindBody } from '../geometry/bodies/skeleton.js';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { PASTIME_THINGS, pastimeThing } from '../geometry/people/pastime-things.js';
import { limbTo } from '../motion/bodies/limb-to-place.js';
import { ensembleStrength } from '../motion/people/ensemble-playing.js';
import { turn } from '../motion/people/arm-to-place.js';
import { AT_REST, PASTIMES, poseHands, restPose, thingOf } from '../motion/people/pastimes.js';
import { settlePose, standsBefore } from '../motion/people/settling-down.js';
import { personToday } from './posed-people.js';

const STILL = { t: 3, own: 0.3, rest: 0, shift: 0 },
  person = personToday(todaysBodies(), 'tee'),
  lowest = points => points.reduce((least, y, i) => (i % 3 === 1 ? Math.min(least, y) : least), Infinity);

test('whoever rests lies on the ground: not in it, and not over it', () => {
  for (const focus of AT_REST)
    for (const ph of [0.4, 1, 2.3, 7.7]) {
      const low = lowest(person.pose({ focus, ph, t: 3 }));
      assert.ok(low > -0.065 && low < 0.02, `${focus} (${ph}): the lowest of them is at ${low.toFixed(3)} m`);
    }
});

test('both shoes fold back onto a stool rail or a narrow tier, even after sitting at a desk', () => {
  person.pose({ focus: 'sit', table: 0.75 });
  for (const footAhead of [0.241, 0.3, 0.39]) {
    const perch = -0.011,
      points = person.pose({ focus: 'sit', table: 0.67, perch, footAhead });
    for (const side of [-1, 1]) {
      const shoe = [];
      for (let i = 0; i < points.length; i += 3) if (points[i] * side > 0 && points[i + 1] < 0.03 - perch) shoe.push(points[i + 2]);
      assert.ok(
        Math.min(...shoe) < footAhead && Math.max(...shoe) > footAhead,
        `shoe ${side} spans ${Math.min(...shoe)} to ${Math.max(...shoe)} at ${footAhead}`,
      );
    }
    assert.ok(Math.abs(lowest(points) + perch) < 0.03);
  }
});

test('on a narrow tread both feet stay flat even without a desk', () => {
  const perch = 0.11,
    footAhead = 0.43;
  for (let ph = 0; ph < 12; ph++) {
    const points = person.pose({ focus: 'sit', at: 'listen', perch, footAhead, ph });
    for (const side of [-1, 1]) {
      let sole = Infinity;
      for (let i = 0; i < points.length; i += 3) if (points[i] * side > 0) sole = Math.min(sole, points[i + 1] + perch);
      assert.ok(Math.abs(sole) < 0.02, `sole at ${sole}, side ${side}, draw ${ph}`);
    }
  }
});

test('nobody goes through the ground or jumps as they sit down or get up', () => {
  for (const focus of AT_REST) {
    let was = null;
    for (let settled = 0.001; settled <= 1; settled += 0.02) {
      const points = person.pose({ focus, settled, t: 3 }),
        low = lowest(points);
      assert.ok(low > -0.09, `${focus} at ${settled.toFixed(2)}: ${low.toFixed(3)} m`);
      const most = was ? points.reduce((far, v, i) => Math.max(far, Math.abs(v - was[i])), 0) : 0;
      assert.ok(most < 0.3, `${focus} at ${settled.toFixed(2)}: a point goes ${most.toFixed(2)} m in one fiftieth of the way`);
      was = points;
    }
  }
});

test('one begins to sit down where one stands, that far before the spot', () => {
  for (const rest of ['sit', 'ground', 'heels']) {
    const body = bindBody();
    settlePose(body, rest, 1e-6, STILL);
    assert.ok(Math.abs(body.root.position.z - standsBefore(rest)) < 1e-3);
    settlePose(bindBody(), rest, 1e-6, { ...STILL, table: true });
  }
});

test('a limb ends where it is told to, its joint to the side it is told', () => {
  const long = [0.46, 0.39],
    from = [-0.1, 0.13, 0],
    to = [0.1, 0.07, 0.3],
    { turns, bend } = limbTo({ long, from, to, joint: [-1, 0.3, 0.5] }),
    upper = turn(turns),
    down = (axes, by) => axes[1].map(v => -v * by),
    lower = turn([bend, 0, 0])[1].map((_, k) => [0, 1, 2].reduce((sum, i) => sum + upper[i][k] * turn([bend, 0, 0])[1][i], 0)),
    knee = from.map((v, k) => v + down(upper, long[0])[k]),
    ends = knee.map((v, k) => v - lower[k] * long[1]);
  ends.forEach((v, k) => assert.ok(Math.abs(v - to[k]) < 1e-6));
  assert.ok(knee[0] < -0.2);
});

test('whoever has something in their hands has it drawn, and every thing told of is made', () => {
  const body = bindBody();
  for (const rest of AT_REST)
    for (const at of PASTIMES) {
      restPose(body, rest, STILL);
      if (at === 'chat' || !poseHands(body, rest, at, STILL)) continue;
      const { thing, also } = thingOf(body, rest, at, STILL);
      if (also) assert.ok(PASTIME_THINGS.includes(also.kind), `${at}: ${also.kind}`);
      if (thing) assert.ok(PASTIME_THINGS.includes(thing.kind), `${at}: ${thing.kind}`);
    }
  for (const kind of PASTIME_THINGS)
    for (const geometry of pastimeThing(kind)) {
      const { position, normal, color } = geometry.attributes;
      assert.ok(position.count > 0 && position.count === normal.count && position.count === color.count && position.count < 2400, kind);
      assert.ok(position.array.every(Number.isFinite), kind);
    }
  assert.throws(() => pastimeThing('harp'), /harp/);
});

test('the back of a skirt lies under the thighs of whoever sits, and hangs from whoever stands', () => {
  const worn = personToday(todaysBodies(), 'headscarf'),
    { aJoints, aWeight, position } = worn.near,
    behind = [];
  // what hangs behind on the bone of its own, well under the seat
  for (let i = 0; i < aWeight.length; i++) if (aJoints[i * 2] === BELT && aWeight[i] > 200 && position[i * 3 + 1] < 0.7) behind.push(i);
  assert.ok(behind.length > 10);
  const [stood, sat] = [worn.pose({}), worn.pose({ focus: 'sit', t: 3 })];
  for (const i of behind) {
    assert.ok(Math.abs(stood[i * 3 + 1] - position[i * 3 + 1]) < 0.08);
    assert.ok(
      sat[i * 3 + 1] > 0.2 && sat[i * 3 + 2] > 0.1,
      `a point of it is ${sat[i * 3 + 1].toFixed(2)} m up, ${sat[i * 3 + 2].toFixed(2)} m before the spot`,
    );
  }
});

test('a laptop lies on the thighs, whichever way one sits', () => {
  for (const focus of ['sit', 'ground', 'cross'])
    for (const ph of [0.01, 0.02, 0.035, 0.05]) {
      const points = person.pose({ focus, at: 'type', ph, t: 3 }),
        { m } = person.held(),
        follows = person.near.aJoints,
        under = points.reduce((most, y, i) => {
          if (i % 3 !== 1) return most;
          const bone = follows[((i - 1) / 3) * 2],
            [x, z] = [points[i - 1] - m[9], points[i + 1] - m[11]];
          return (bone === LEG_L || bone === LEG_R) && Math.abs(x) < 0.12 && Math.abs(z) < 0.08 ? Math.max(most, y) : most;
        }, -Infinity);
      // (between the thighs of one who sits cross-legged it lies over nothing)
      if (Number.isFinite(under))
        assert.ok(under > m[10] - 0.09 && under < m[10] + 0.06, `${focus} (${ph}): the lap is ${(m[10] - under).toFixed(3)} m under it`);
    }
});

function middleOf(points, hand) {
  const { aJoints, aWeight } = person.near;
  const own = [...aWeight.keys()].filter(i => i % 2 === 0 && aJoints[i] === hand && aWeight[i] > 200).map(i => (i / 2) * 3);
  return [0, 1, 2].map(k => own.reduce((sum, at) => sum + points[at + k], 0) / own.length);
}

test('one hand holds the lock steady and the other works the dials without leaving the barrel', () => {
  const turns = [];
  for (let t = 0; t < 6; t += 0.125) {
    const pose = person.pose({ focus: 'bend', at: 'unlock', ph: 1, t });
    for (const hand of [HAND_L, HAND_R]) {
      const [x, y, z] = middleOf(pose, hand);
      assert.ok(Math.abs(x) < 0.08 && Math.hypot(y - 0.834, z - 0.42) < 0.065);
      if (hand === HAND_R) turns.push(x);
    }
    assert.equal(person.held(), null);
  }
  assert.ok(Math.max(...turns) - Math.min(...turns) > 0.03);
});

test('among books: a hand goes to the backs on a shelf, and whoever bends over a table has both hands on what lies there', () => {
  let far = [0, 0, 0];
  for (let t = 0; t < 20; t += 0.5) {
    const at = middleOf(person.pose({ focus: 'wait', at: 'browse', ph: 1, t }), HAND_R);
    if (at[2] > far[2]) far = at;
  }
  assert.ok(far[2] > 0.35 && far[2] < 0.6 && far[1] > 1.1 && far[1] < 1.6, `the hand comes to ${far.map(v => v.toFixed(2))}`);
  assert.ok(!person.held()?.kind);
  person.pose({ focus: 'wait', at: 'leaf', ph: 1, t: 3 });
  assert.equal(person.held().kind, 'bookInHand');
  for (const ph of [0.4, 1, 2.3])
    for (const hand of [HAND_L, HAND_R]) {
      const [, y, z] = middleOf(person.pose({ focus: 'bend', at: 'leaf', ph, t: 3 }), hand);
      assert.ok(y > 0.73 && y < 0.92 && z > 0.2 && z < 0.65, `a hand is ${y.toFixed(2)} m up, ${z.toFixed(2)} m ahead`);
    }
});

test('a listener can raise one hand above the head at a desk or in a chair', () => {
  for (const table of [0, 0.745]) {
    const at = { focus: 'sit', table, ph: 0.02, t: 3 },
      still = middleOf(person.pose({ ...at, at: 'listen' }), HAND_R),
      raised = person.pose({ ...at, at: 'ask' }),
      hand = middleOf(raised, HAND_R),
      other = middleOf(raised, HAND_L);
    assert.ok(hand[1] > 1.35 && hand[1] > still[1] + 0.5 && other[1] < 1, JSON.stringify({ still, hand, other }));
    assert.equal(person.held(), null);
  }
});

test('a standing customer holds the bread in both hands while taking a bite', () => {
  for (const t of [0, 1, 3, 5, 7]) {
    const pose = person.pose({ focus: 'wait', at: 'eat', ph: 0.4, t }),
      held = person.held();
    assert.equal(held?.kind, 'bread');
    for (const hand of [HAND_L, HAND_R]) {
      const [x, y, z] = middleOf(pose, hand);
      assert.ok(Math.hypot(x - held.m[9], y - held.m[10], z - held.m[11]) < 0.12);
    }
  }
});

test('a seated player reaches the keys of a turned grand, upright or band keyboard with both hands', () => {
  const { aWeight, aJoints } = person.near,
    hands = [HAND_L, HAND_R].map(bone => [...aWeight.keys()].filter(i => aJoints[2 * i] === bone && aWeight[i] > 200).map(i => 3 * i));
  for (const [form, s, yaw] of [
    ['winged', 1, 0.4],
    ['upright', 0.94, -1.2],
    ['crossed', 1.06, Math.PI],
  ]) {
    const at = new Matrix4().makeRotationY(yaw).setPosition(3, 1, -2),
      { sits } = keyed(new GB(), { form, at, sheet: false }),
      { player, stool, edge, high } = keyboardPlaces({ form }),
      seat = new Vector3().setFromMatrixPosition(sits.at),
      forward = new Vector3(0, 0, 1).transformDirection(sits.at),
      pose = { focus: 'sit', at: 'piano', table: player - edge, s };
    assert.ok(seat.distanceTo(new Vector3(0, 0, stool).applyMatrix4(at)) < 1e-6);
    assert.ok(seat.addScaledVector(forward, stool - edge).distanceTo(new Vector3(0, 0, edge).applyMatrix4(at)) < 1e-6);
    const samples = [[], []];
    for (let t = 0; t < 12; t += 0.49) {
      const points = person.pose({ ...pose, t });
      assert.equal(person.held(), null);
      hands.forEach((hand, side) => {
        const over = hand.filter(i => points[i + 2] * s >= pose.table && points[i + 2] * s <= pose.table + 0.15),
          low = over.reduce((a, b) => (points[a + 1] < points[b + 1] ? a : b), over[0]);
        assert.ok(over.length, form);
        const height = points[low + 1] * s - high;
        assert.ok(height > -0.005 && height < 0.03, `${form} hand ${side} misses by ${height} m at ${t}`);
        samples[side].push([points[low] * s, height]);
      });
    }
    for (const sample of samples) {
      const xs = sample.map(([x]) => x);
      assert.ok(Math.max(...xs) - Math.min(...xs) > 0.12);
      assert.ok(
        sample.some(([, y]) => y < 0.006),
        `${form} never touches`,
      );
    }
    for (const doing of [0.75, 0.5, 0.25, 0]) {
      const points = person.pose({ ...pose, doing, t: 5 });
      for (const hand of hands) {
        const gap = Math.min(...hand.map(i => points[i + 1] * s)) - high;
        assert.ok(gap > (doing ? -0.005 : 0.01), `${form} releases at ${gap} m`);
      }
    }
  }
});

// The held frames and skinned vertices are in the same local metres, before the figure's scale.
function heldPoint(frame, x, y, z) {
  return new Vector3(...[0, 1, 2].map(i => frame[9 + i] + x * frame[i] + y * frame[i + 3] + z * frame[i + 6]));
}

test('bow hair crosses the strings and both grips stay in the hands, including the pause', () => {
  const { aWeight, aJoints } = person.near,
    hands = [HAND_L, HAND_R].map(bone => [...aWeight.keys()].filter(i => aJoints[2 * i] === bone && aWeight[i] > 200).map(i => i * 3)),
    near = (points, hand, at) => hand.reduce((best, i) => Math.min(best, at.distanceTo(new Vector3().fromArray(points, i))), Infinity);
  assert.equal(ensembleStrength(10), 1);
  assert.equal(ensembleStrength(84), 0);
  for (const s of [0.94, 1, 1.06]) {
    const slides = [];
    for (const t of [10, 10.15, 10.3, 10.45, 10.6, 10.75, 10.9, 11.05, 11.2, 84, 85]) {
      const points = person.pose({ focus: 'sit', at: 'violin', table: 0.75, s, t, ph: s }),
        { kind, also, m, n } = person.held(),
        bridge = heldPoint(m, 0, 0.044, 0.2),
        hair = heldPoint(n, 0, -0.01012, 0),
        along = heldPoint(n, 0, -0.01012, 1).sub(hair),
        slide = bridge.clone().sub(hair).dot(along);
      assert.equal(kind, 'fiddle');
      assert.equal(also, 'fiddleBow');
      assert.ok(Math.abs(lowest(points) * s) < 0.025);
      assert.ok(near(points, hands[0], heldPoint(m, 0, -0.004, 0.4265)) * s < 0.027, 'instrument neck');
      assert.ok(near(points, hands[1], heldPoint(n, 0, 0, 0)) * s < 0.018, 'bow frog');
      assert.ok(slide > 0.05 && slide < 0.65);
      assert.ok(hair.addScaledVector(along, slide).distanceTo(bridge) * s < 0.005);
      slides.push(slide);
    }
    assert.ok(Math.max(...slides) - Math.min(...slides) > 0.28);
    assert.ok(Math.abs(slides.at(-1) - slides.at(-2)) < 1e-6);
  }
});

test('the conductor marks the beat with a baton in the right hand and cues with the left', () => {
  const tips = [],
    cues = [];
  for (let t = 10; t < 13; t += 0.14) {
    const points = person.pose({ focus: 'wait', at: 'conduct', t }),
      { kind, m } = person.held(),
      grip = heldPoint(m, 0, 0, 0);
    assert.equal(kind, 'baton');
    assert.ok(Math.abs(lowest(points)) < 0.025);
    assert.ok(grip.distanceTo(new Vector3(...middleOf(points, HAND_R))) < 0.08);
    tips.push(heldPoint(m, 0, 0.338, 0).y);
    cues.push(middleOf(points, HAND_L)[1]);
  }
  assert.ok(Math.max(...tips) - Math.min(...tips) > 0.24);
  assert.ok(Math.max(...cues) - Math.min(...cues) > 0.12);
});

test('the broom brushes the floor throughout a stroke and its return', () => {
  const sweeper = personToday(todaysBodies(), 'sweeper'),
    [broom] = pastimeThing('broom'),
    { array: points } = broom.attributes.position;
  for (let t = 0; t < 3; t += 0.18) {
    const soles = lowest(sweeper.pose({ focus: 'wait', at: 'sweep', t }));
    const { kind, m } = sweeper.held();
    assert.equal(kind, 'broom');
    let low = Infinity;
    for (let i = 0; i < points.length; i += 3) low = Math.min(low, points[i] * m[1] + points[i + 1] * m[4] + points[i + 2] * m[7] + m[10]);
    assert.ok(Math.abs(low - soles) < 0.015, 'brush above the soles by ' + (low - soles));
  }
});
