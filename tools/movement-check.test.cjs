'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createMovementJudge, segmentsApart } = require('./movement-check.cjs');

const DT = 1 / 30;
const CAPTION = [300, 520, 980, 660];

// A walker made by hand: one foot stands while the other swings past it, knees bent in the swing, arms swinging. `over` changes
// what it needs to make the bad case of a measure.
function walker(t, { id = 'walker', pace = 1.2, x = 0, lift = 0, glide = false, slip = 0, stiff = false, away = 0, ...over } = {}) {
  const half = 0.5, // seconds a step takes
    stride = pace * half,
    steps = pace ? Math.floor(t / half) : 0,
    u = pace ? (t % half) / half : 0,
    z = pace * t + away;
  const joints = {
      root: [x, lift, z],
      pelvis: [x, lift + 0.95, z],
      chest: [x, lift + 1.35, z],
      head: [x + 0.01 * Math.sin(t), lift + 1.62, z],
    },
    ground = {};
  for (const [side, across] of [
    ['L', 0.1],
    ['R', -0.1],
  ]) {
    const swings = pace > 0 && steps % 2 === (side === 'L' ? 0 : 1),
      planted = (steps + 0.5 + slip * (u - 0.5)) * stride + away, // where the standing foot is; the other goes from a step behind it to one ahead
      foot = glide ? z : swings ? planted + stride * (2 * u - 1) : pace ? planted : z,
      up = swings && !glide ? 0.12 * Math.sin(Math.PI * u) : 0,
      knee = stiff || glide ? 0 : swings ? 0.2 * Math.sin(Math.PI * u) : 0.02,
      swing = 0.3 * Math.sin((Math.PI * z) / (stride || 1)) * (side === 'L' ? 1 : -1);
    joints['leg' + side] = [x + across, lift + 0.9, z];
    joints['shin' + side] = [x + across, lift + 0.48, (z + foot) / 2 + knee];
    joints['foot' + side] = [x + across, lift + 0.08 + up, foot];
    joints['toes' + side] = [x + across, lift + up, foot + 0.15];
    joints['arm' + side] = [x + across * 2, lift + 1.4, z];
    joints['fore' + side] = [x + across * 2, lift + 1.1, z + swing / 2];
    joints['hand' + side] = [x + across * 2, lift + 0.85, z + swing + (side === 'L' ? 0.05 : 0)]; // no two hands hang alike
    ground['foot' + side] = ground['toes' + side] = 0;
  }
  return { id, tall: 300, joints, ground, face: [640, 200, 6], faceTall: 40, loose: true, upright: true, living: true, with: [], ...over };
}

/** The faults of `seconds` of frames, each made by `bodies(t)` and changed by `frame(t)`. */
function judged(bodies, { seconds = 5, frame = () => ({}) } = {}) {
  const judge = createMovementJudge();
  for (let i = 0; i <= seconds / DT; i++) {
    const t = i * DT,
      all = [bodies(t)].flat();
    judge.frame({ t, dt: DT, cut: false, people: all.length, caption: null, bodies: all, ...frame(t) });
  }
  return judge.faults();
}
const kinds = faults => faults.map(fault => `${fault.kind} ${fault.body}`);

test('a natural walk and a natural stand have no faults', () => {
  assert.deepEqual(
    judged(t => walker(t)),
    [],
  );
  assert.deepEqual(
    judged(t => walker(t, { pace: 0 })),
    [],
  );
  assert.deepEqual(
    judged(t => walker(t, { pace: 3 })),
    [],
  );
  assert.deepEqual(
    judged(t => walker(t, { pace: 1.7, slip: 0.2 }), { seconds: 12 }),
    [],
    'a stride a fifth too long slips a little at each step, and no step adds to the next',
  );
});

test('SLIDE: a body that glides over the ground, but not one that is carried or lies', () => {
  const faults = judged(t => walker(t, { glide: true, pace: 0.5 }), { seconds: 2 });
  assert.deepEqual(kinds(faults), ['SLIDE walker']);
  assert.deepEqual(kinds(judged(t => walker(t, { slip: 0.8 }))), ['SLIDE walker'], 'nor may one step slide most of its length');
  assert.match(faults[0].measure, /goes 0\.\d\d m|goes 1\.0\d m/);
  assert.deepEqual(
    judged(t => walker(t, { glide: true, loose: false }), { seconds: 2 }),
    [],
  );
  assert.deepEqual(
    judged(t => walker(t, { glide: true, upright: false }), { seconds: 2 }),
    [],
  );
});

test('JUMP: a limb or a body elsewhere in one frame, but not a fast blow, nor a place taken at a cut', () => {
  const swung = angle => t => {
    const body = walker(t, { pace: 0 }),
      [x, y, z] = body.joints.foreR;
    body.joints.handR = [x, y - 0.25 * Math.cos(angle(t)), z + 0.25 * Math.sin(angle(t))];
    return body;
  };
  const snap = judged(swung(t => (t < 2 ? 0 : 1.6)));
  assert.deepEqual(kinds(snap), ['JUMP walker']);
  assert.ok(Math.abs(snap[0].t - 2) < 0.1);
  assert.match(snap[0].measure, /right forearm turns 92 degrees/);
  const blow = judged(swung(t => 2.4 / (1 + Math.exp(-(t - 2) * 26)))); // about 16 radians a second at its fastest
  assert.deepEqual(blow, []);
  const leap = t => walker(t, { pace: 0, away: t < 2 ? 0 : 1 });
  assert.deepEqual(kinds(judged(leap)), ['JUMP walker']);
  assert.deepEqual(judged(leap, { frame: t => ({ cut: Math.abs(t - 2) < DT / 2 }) }), []);
  const beast = away => ({
    id: 'beast',
    tall: 300,
    joints: { root: [0, 0, away] },
    ground: {},
    face: [640, 200, 6],
    faceTall: 40,
    with: [],
  });
  const jumps = faults => kinds(faults).filter(kind => kind.startsWith('JUMP'));
  assert.deepEqual(jumps(judged(t => beast(t < 2 ? 0 : 1))), ['JUMP beast'], 'a body without hips is judged by its root');
});

test('STIFF: a walk on straight legs and a living body that holds every joint', () => {
  const legs = judged(t => walker(t, { stiff: true }));
  assert.deepEqual(kinds(legs), ['STIFF walker']);
  assert.match(legs[0].measure, /knee bends \d degrees over/);
  const setDown = t => walker(t, { pace: 0, away: t < 2 ? 0 : 5 });
  assert.deepEqual(judged(setDown, { frame: t => ({ cut: Math.abs(t - 2) < DT / 2 }) }), [], 'a place taken at a cut is no walk');
  const held = over => () => walker(0, { pace: 0, ...over });
  assert.deepEqual(kinds(judged(held(), { seconds: 6 })), ['STIFF walker']);
  assert.deepEqual(judged(held({ living: false }), { seconds: 6 }), []);
  assert.deepEqual(judged(held({ tall: 60 }), { seconds: 6 }), [], 'too small on the screen to see it breathe');
});

test('GAIT: a walk on short, unbending steps for its pace, but not a natural one', () => {
  const faults = judged(t => {
    const body = walker(t),
      { joints } = body;
    for (const side of ['L', 'R']) joints['shin' + side] = [joints['leg' + side][0], 0.48, joints['leg' + side][2] + 0.3 * (joints['foot' + side][2] - joints['leg' + side][2])]; // prettier-ignore
    return body;
  });
  assert.deepEqual(kinds(faults), ['GAIT walker']);
});

test('INSTEP: two whose feet fall together for many strides, but not two each in their own time', () => {
  const pair = late => t => [walker(t, { id: 'a' }), walker(t + late, { id: 'b', x: 1.5 })];
  assert.deepEqual(kinds(judged(pair(0), { seconds: 9 })), ['INSTEP a and b']);
  assert.deepEqual(judged(pair(0.3), { seconds: 9 }), []);
});

test('MIRROR: a stand that is the same on both sides', () => {
  assert.deepEqual(
    kinds(
      judged(t => {
        const body = walker(t, { pace: 0 });
        body.joints.handL[2] = body.joints.handR[2];
        return body;
      }),
    ),
    ['MIRROR walker'],
  );
});

test('HEAD: a living head that never turns, but not one that sways', () => {
  const looks = sway => t => {
    const body = walker(t);
    body.joints.gaze = [body.joints.head[0] + 0.1 * Math.sin(sway * Math.sin(t)), body.joints.head[1], body.joints.head[2] + 0.1];
    return body;
  };
  assert.deepEqual(kinds(judged(looks(0), { seconds: 8 })), ['HEAD walker']);
  assert.deepEqual(judged(looks(0.05), { seconds: 8 }), []);
  const unliving = t => ({ ...looks(0)(t), still: true });
  assert.deepEqual(judged(unliving, { seconds: 8 }), []);
});

test('FLOAT and SUNK: both feet over or under the ground for longer than a hop', () => {
  assert.deepEqual(kinds(judged(t => walker(t, { pace: 0, lift: 0.3 }))), ['FLOAT walker']);
  const sunk = judged(t => walker(t, { pace: 0, lift: -0.3 }));
  assert.deepEqual(kinds(sunk), ['SUNK walker']);
  assert.match(sunk[0].measure, /0\.30 m under/);
  const hop = t => walker(t, { pace: 0, lift: t > 1 && t < 1.5 ? 0.3 * Math.sin(Math.PI * 2 * (t - 1)) : 0 });
  assert.deepEqual(judged(hop), []);
  assert.deepEqual(
    judged(t => walker(t, { pace: 0, lift: 0.3, loose: false })),
    [],
  );
});

test('THROUGH: two trunks in one another, but not at arm’s length, nor two who hold each other', () => {
  const two = (apart, over) => t => [walker(t, { pace: 0 }), walker(t, { id: 'other', pace: 0, x: apart, ...over })];
  assert.deepEqual(kinds(judged(two(0.05), { seconds: 1 })), ['THROUGH walker and other']);
  assert.deepEqual(judged(two(0.45), { seconds: 1 }), []);
  assert.deepEqual(judged(two(0.05, { with: ['walker'] }), { seconds: 1 }), []);
  assert.deepEqual(judged(two(0.05, { upright: false }), { seconds: 1 }), []);
});

test('EMPTY: a picture with nobody in it, but not for the moment one takes to come in', () => {
  const faults = judged(() => [], { seconds: 3 });
  assert.deepEqual(kinds(faults), ['EMPTY the frame']);
  assert.deepEqual(
    judged(t => (t < 1 ? [] : walker(t)), { seconds: 3 }),
    [],
  );
});

test('CAPTION: a face behind the shown caption, but not above it, nor one too small to be read', () => {
  const caption = { frame: () => ({ caption: CAPTION }) };
  assert.deepEqual(kinds(judged(t => walker(t, { face: [640, 560, 5] }), caption)), ['CAPTION walker']);
  assert.deepEqual(
    judged(t => walker(t), caption),
    [],
  );
  assert.deepEqual(
    judged(t => walker(t, { face: [640, 560, 60], faceTall: 6 }), caption),
    [],
  );
  assert.deepEqual(
    judged(t => walker(t, { face: [640, 560, 5] })),
    [],
    'no caption is shown',
  );
});

test('a body too small on the screen has no joint judged, and each fault is told once, at its worst', () => {
  assert.deepEqual(
    judged(t => walker(t, { glide: true, tall: 20 })),
    [],
  );
  const twice = judged(t => walker(t, { pace: 0, lift: t < 2 ? 0.15 : t < 3 ? 0 : 0.4 }), { seconds: 5 });
  const floats = twice.filter(fault => fault.kind === 'FLOAT');
  assert.equal(floats.length, 1);
  assert.match(floats[0].measure, /0\.40 m over/);
});

test('the distance between two segments', () => {
  assert.equal(segmentsApart([0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 0]), 1);
  assert.ok(segmentsApart([0, 0, 0], [1, 1, 0], [0, 1, 0.2], [1, 0, 0.2]) - 0.2 < 1e-9);
  assert.equal(segmentsApart([0, 0, 0], [0, 1, 0], [0, 3, 0], [0, 4, 0]), 2);
});
