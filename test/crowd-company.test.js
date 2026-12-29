import assert from 'node:assert/strict';
import test from 'node:test';
import { createCrowdCompany, turnToRegard } from '../motion/crowds/crowd-company.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';

const STEP = 1 / 60;
// Two walkers on one line, each by the clock alone as a routine places them; returns how near they came and the fastest sidestep.
function pass({ a = {}, b = {}, options, offset = 0 } = {}) {
  const company = createCrowdCompany(options),
    one = { ph: 1.3, s: 1, ...a },
    two = { ph: 2.9, s: 1, ...b };
  let nearest = Infinity,
    quickest = 0;
  const was = [null, null];
  for (let t = 0; t < 12; t += STEP) {
    company.begin(t, STEP, 0, 4, false);
    const places = [
      { x: 0, z: -8 + 1.3 * t, yaw: 0, speed: 1.3 },
      b.still ? { x: offset, z: 0, yaw: Math.PI, speed: 0 } : { x: offset, z: 8 - 1.3 * t, yaw: Math.PI, speed: 1.3 },
    ];
    company.meet(one, places[0], false);
    company.meet(two, places[1], false);
    places.forEach((p, i) => {
      if (was[i] !== null) quickest = Math.max(quickest, Math.abs(p.x - was[i]) / STEP);
      was[i] = p.x;
    });
    nearest = Math.min(nearest, Math.hypot(places[0].x - places[1].x, places[0].z - places[1].z));
  }
  return { nearest, quickest, end: was };
}

test('two who meet on one line step aside for each other, smoothly, and come back to their way', () => {
  for (const offset of [0, 0.1, -0.1, 0.35, -0.35]) {
    const { nearest, quickest, end } = pass({ offset });
    assert.ok(nearest > 0.5, `offset ${offset}: they passed ${nearest.toFixed(2)} m apart`);
    assert.ok(quickest < 0.7, `a sidestep of ${quickest.toFixed(2)} m/s`);
    assert.ok(Math.abs(end[0]) < 0.05, 'and is on its own line again');
  }
});

test('a walker goes round someone standing, who keeps their feet', () => {
  const { nearest, end } = pass({ b: { still: true } });
  assert.ok(nearest > 0.5, `${nearest}`);
  assert.equal(end[1], 0);
});

test('a walker goes round a whole knot of talkers, not between them', () => {
  for (const shift of [-0.5, 0, 0.4]) {
    const company = createCrowdCompany(),
      walker = { ph: 1.3, s: 1 },
      knot = [0, 1, 2].map(k => ({ ph: 2 + k, s: 1, role: 'talk' }));
    let nearest = Infinity,
      place;
    for (let t = 0; t < 14; t += STEP) {
      company.begin(t, STEP, 0, 4, false);
      company.meet(walker, (place = { x: shift, z: -8 + 1.2 * t, yaw: 0, speed: 1.2 }), false);
      knot.forEach((g, k) => {
        const a = (k * Math.PI * 2) / 3,
          at = { x: 0.6 * Math.sin(a), z: 0.6 * Math.cos(a), yaw: a + Math.PI, speed: 0 };
        company.meet(g, at, false);
        nearest = Math.min(nearest, Math.hypot(at.x - place.x, at.z - place.z));
      });
    }
    assert.ok(nearest > 0.5, `${nearest.toFixed(2)} m from one of them`);
    assert.ok(Math.abs(place.x - shift) < 0.05, 'and is on the way again');
  }
});

test('no one steps into a wall, and those who keep a place in a rank stay in it', () => {
  assert.ok(pass({ options: { isBlocked: () => true } }).quickest < 1e-9);
  assert.ok(pass({ a: { steady: true }, b: { steady: true } }).quickest < 1e-9);
});

test('people look at a visitor on foot who comes near, not at a film camera, nor behind their backs', () => {
  const look = (visitor, yaw) => {
    const company = createCrowdCompany(),
      g = { ph: 0.7, s: 1 };
    let most = 0,
      at;
    for (let t = 0; t < 3; t += STEP) {
      company.begin(t, STEP, 0, 3, visitor);
      company.meet(g, (at = { x: 1, z: 0, yaw, speed: 0 }), false);
      if (at.heed > most) most = at.heed;
    }
    return { most, yaw: g.heedYaw };
  };
  const seen = look(true, 0.6);
  assert.ok(seen.most > 0.9);
  assert.ok(Math.abs(seen.yaw - (Math.atan2(-1, 3) - 0.6)) < 0.02, 'they face the visitor');
  assert.equal(look(false, 0.6).most, 0);
  assert.equal(look(true, Math.PI).most, 0);
});

test('those near look up at a great bird that goes over low, and nobody steps aside for it', () => {
  const company = createCrowdCompany(),
    one = { ph: 0.4, s: 1 };
  let highest = 0;
  for (let t = 0; t < 40; t += STEP) {
    const at = { x: 0, z: 0, yaw: 0, speed: 0, heed: 0, heedYaw: 0, heedPitch: 0, step: 1 };
    company.begin(t, STEP, 2, 9, false, 9);
    company.meet(one, at, false);
    assert.ok(Math.abs(at.x) < 1e-6);
    highest = Math.min(highest, at.heedPitch * at.heed);
  }
  assert.ok(highest < -0.5, `${highest}`);
});

test('a regard turns the head most of the way and the chest a little, within what a neck can do', () => {
  const bone = () => ({ rotation: { x: 0, y: 0 } }),
    chest = bone(),
    head = bone();
  turnToRegard(chest, head, { heed: 1, heedYaw: 1.9, heedPitch: 0.1 });
  // the other way round on the bones, which hang in a mirrored frame
  assert.ok(chest.rotation.y < -0.2 && chest.rotation.y > -0.4);
  assert.ok(head.rotation.y < -0.9 && head.rotation.y >= -1.05);
});

test('a beast at graze lifts its head as a visitor walks up and lowers it again when they have gone', () => {
  const company = createCrowdCompany(),
    cow = { ph: 1, s: 1 };
  const head = (z, seconds) => {
    let at;
    for (let t = 0; t < seconds; t += STEP) {
      company.begin(t, STEP, 0, z, true);
      company.graze(cow, (at = { x: 0, z: 0, head: 1, rest: 0 }), 1);
    }
    return at.head;
  };
  assert.ok(head(15, 1) > 0.95);
  assert.ok(head(3, 2) < 0.1);
  assert.ok(head(15, 10) > 0.9);
});

test('a people keeps the room and the pace its row says, those who go together at one pace', () => {
  const near = pass({ a: { apart: 0.5 }, b: { still: true } }).nearest,
    far = pass({ a: { apart: 1.1 }, b: { still: true } }).nearest;
  assert.ok(far > near + 0.4, `${near.toFixed(2)} m, and ${far.toFixed(2)} m of those who keep away`);

  const member = extra => ({ ph: 1, s: 1, ax: 0, az: 0, bx: 9, bz: 0, sp: 1, ...extra }),
    register = (list, people) => registerCrowd([], list, { tones: [0x667788], x: 0, z: 0, range: 50, kind: 'any', people }).list;
  let asked = 0;
  const pace = ({ old }) => (asked++, old ? 0.5 : 2),
    [alone, first, second] = register([member({}), member({ group: 3, old: true }), member({ group: 3 })], { pace, apart: 0.9 });
  assert.deepEqual([alone.sp, first.sp, second.sp], [2, 0.5, 0.5]);
  assert.equal(asked, 2);
  assert.deepEqual([alone.apart, second.apart], [0.9, 0.9]);
  assert.equal(register([member({})], {})[0].sp, 1);
  assert.throws(() => register([member({})], { pace: 9 }), /pace is 9, and may be 0\.3 to 3/);
  assert.throws(() => register([member({})], { apart: () => 3 }), /apart is 3, and may be 0\.4 to 1\.3/);
});
