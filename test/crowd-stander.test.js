import assert from 'node:assert/strict';
import test from 'node:test';
import { STANDER_SIZE, pacer, stander } from '../motion/crowd-stander.js';
import { mulberry32 } from '../math/random.js';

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
  const walker = pacer(0, 0, 4, 2, 0.8, 1, mulberry32(1), { steady: false });
  assert.equal('steady' in walker, false);
  assert.deepEqual([walker.bx, walker.bz, walker.sp], [4, 2, 0.8]);
});
