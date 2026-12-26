import assert from 'node:assert/strict';
import test from 'node:test';
import { STANDER_SIZE, pacer, stander } from '../motion/crowds/crowd-stander.js';
import { mulberry32 } from '../math/numbers/random.js';

test('a stander stands where it is put, its phase and then its size drawn from the stream', () => {
  const R = mulberry32(5),
    S = mulberry32(5),
    one = stander(3, 4, 0.5, R);
  assert.deepEqual(one, {
    ax: 3,
    az: 4,
    bx: 3,
    bz: 4,
    sp: 0,
    yaw: 0.5,
    ph: S() * 20,
    s: STANDER_SIZE.min + S() * STANDER_SIZE.spread,
    steady: true,
  });
  assert.deepEqual(
    Object.keys(one),
    ['ax', 'az', 'bx', 'bz', 'sp', 'yaw', 'ph', 's', 'steady'],
    'the crowd kit reads the keys in this order',
  );
});

test('a size given is not drawn; a pacer that does not hold its place has no steady', () => {
  const R = mulberry32(9),
    sentry = stander(0, 0, 0, R, { scale: 1.1 }),
    next = R();
  assert.equal(sentry.s, 1.1);
  const S = mulberry32(9);
  S();
  assert.equal(next, S(), 'only the phase was drawn');
  const walker = pacer([0, 0], [4, 2], { pace: 0.8, yaw: 1, random: mulberry32(1), steady: false });
  assert.equal('steady' in walker, false);
  assert.deepEqual([walker.bx, walker.bz, walker.sp], [4, 2, 0.8]);
});

test('optional role, home, ground, fall and omitted yaw are included only when provided', () => {
  const R = mulberry32(17),
    S = mulberry32(17),
    seated = stander(2, -5, 1.2, R, {
      phase: 100,
      scale: 0.98,
      role: 'wait',
      home: 0.5,
      ground: 3.2,
      fall: 0.4,
      steady: false,
    });
  assert.deepEqual(seated, {
    ax: 2,
    az: -5,
    bx: 2,
    bz: -5,
    sp: 0,
    yaw: 1.2,
    role: 'wait',
    ph: S() * 100,
    s: 0.98,
    home: 0.5,
    ground: 3.2,
    fall: 0.4,
  });
  assert.equal('steady' in seated, false);

  const unmarked = pacer([1, 2], [3, 4], { pace: 0.7, random: mulberry32(3), steady: false });
  assert.equal('yaw' in unmarked, false);
  assert.equal('role' in unmarked, false);
  assert.equal('home' in unmarked, false);
  assert.equal('ground' in unmarked, false);
  assert.equal('fall' in unmarked, false);
});
