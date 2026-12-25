import assert from 'node:assert/strict';
import test from 'node:test';
import { createBodySpacing } from '../motion/crowds/body-spacing.js';

const body = (x, z, more = {}) => ({
  x,
  z,
  yaw: 0,
  kind: 'human',
  pose: 'idle',
  inScene: true,
  active: true,
  built: true,
  space: 'world',
  fixY: null,
  cur: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  group: { visible: true, scale: { y: 1 } },
  ...more,
});
const settle = (spacing, list, seconds = 1) => {
  for (let t = 0; t < seconds; t += 1 / 60) spacing.space(list, 1 / 60);
};
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('two people on one spot are eased apart to their bodies’ width, each by half', () => {
  const a = body(0, 0),
    b = body(0.1, 0);
  settle(createBodySpacing(), [a, b]);
  assert.ok(apart(a, b) > 0.47 && apart(a, b) < 0.49, `apart ${apart(a, b)}`);
  assert.ok(Math.abs(a.x + 0.19) < 0.02 && Math.abs(b.x - 0.29) < 0.02, 'both moved, the same way apart');
});

test('a tall figure takes more room, and people clear of each other are left alone', () => {
  const tall = body(0, 0, { group: { visible: true, scale: { y: 1.6 } } }),
    small = body(0.3, 0),
    far = body(3, 0);
  settle(createBodySpacing(), [tall, small, far]);
  assert.ok(apart(tall, small) > 0.6, `the tall one's radius scales: ${apart(tall, small)}`);
  assert.equal(far.x, 3);
  assert.equal(far.z, 0);
});

test('a kneeling, seated or bound body is not pushed; the one on its feet gives way', () => {
  for (const held of [{ pose: 'kneel' }, { pose: 'sit' }, { pose: 'bound' }]) {
    const still = body(0, 0, held),
      walker = body(0.2, 0);
    settle(createBodySpacing(), [still, walker]);
    assert.equal(still.x, 0);
    assert.ok(walker.x > 0.46, `${JSON.stringify(held)}: the walker steps clear to ${walker.x}`);
  }
});

test('a horse is its length: a man at its flank is pushed out to its side, and the horse gives way less', () => {
  const rider = body(0, 0, { mount: { y: 1.2 } }),
    man = body(0.1, -0.7);
  settle(createBodySpacing(), [rider, man]);
  assert.ok(man.x - rider.x > 0.64, `the man is clear of the horse's flank: ${man.x - rider.x}`);
  assert.ok(Math.abs(man.z + 0.7) < 0.01, 'out to the side, not along the horse');
  assert.ok(Math.abs(rider.x) < Math.abs(man.x - 0.1) / 2, 'the horse moved less than the man');
  // and one standing on the horse's spine, behind it, goes out behind
  const ridden = body(0, 0, { mount: { y: 1.2 } }),
    behind = body(0, -0.9);
  settle(createBodySpacing(), [ridden, behind]);
  assert.ok(ridden.z - behind.z > 1.4 && Math.abs(behind.x) < 1e-9, `out behind the haunches: ${ridden.z - behind.z}`);
});

test('the carried, the lying, those embracing, the hidden and those outside a scene are left where they are', () => {
  for (const more of [
    { link: {} },
    { hosting: {} },
    { pose: 'lie' },
    { pose: 'embrace' },
    { inScene: false },
    { group: { visible: false, scale: { y: 1 } } },
  ]) {
    const a = body(0, 0, more),
      b = body(0.1, 0, more.link || more.hosting ? {} : more);
    settle(createBodySpacing(), [a, b]);
    assert.equal(a.x, 0, JSON.stringify(more));
  }
  // and bodies in two spaces never meet
  const here = body(0, 0),
    there = body(0.1, 0, { space: 'room' });
  settle(createBodySpacing(), [here, there]);
  assert.equal(here.x, 0);
});
