import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carriedToday } from '../geometry/people/carried-today.js';
import { crowdHead } from '../geometry/people/crowd-head.js';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { CROWD_HAIR, crowdArrays, hairSwings } from '../geometry/people/crowd-weld.js';
import { STAFF_LOOKS } from '../geometry/people/looks-staff.js';
import { STUDENT_LOOKS } from '../geometry/people/looks-students.js';
import { TODAY_LOOKS } from '../geometry/people/looks-today.js';
import { handOf, reachTo } from '../motion/people/arm-to-place.js';
import { ON_LEAD, createDogsOnLeads, leadTo } from '../motion/towns/dogs-on-leads.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { HAND_L, HAND_R, HEAD } from '../geometry/bodies/figure-bones.js';
import { THING, THING_GRIPS, THING_SIZES, sipAt, umbrellaAt } from '../motion/crowds/held-things.js';
import { personToday } from './posed-people.js';

const buildBody = todaysBodies(),
  CLOSE = 0.02; // metres between a hand and what it holds
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// The points that follow one bone wholly, posed.
function pointsOn({ near }, points, bone) {
  const out = [];
  for (let i = 0; i < near.aWeight.length; i++)
    if (near.aJoints[i * 2] === bone && near.aWeight[i] === 255) out.push([points[i * 3], points[i * 3 + 1], points[i * 3 + 2]]);
  return out;
}

test('an arm reaches a place, with what it holds as it is to lie', () => {
  for (const breadth of [0.15, 0.19]) {
    const goal = { side: 1, breadth, at: [0.15, 1.13, 0.32], along: [0, 1, 0], out: [1, 0, 0] },
      hand = handOf(reachTo(goal, [0, 0, 0.1, -1.4, 0, 0, 0]), 1, breadth);
    assert.ok(apart(hand.at, goal.at) < 0.005);
    assert.ok(hand.along[1] > 0.99);
  }
});

test('a stick comes down to the ground under the hand that holds it, and the hand is on it all the way', () => {
  const person = personToday(buildBody, 'old hand');
  for (const pose of [{}, ...[0, 0.2, 0.38, 0.6, 0.8].map(phase => ({ speed: 1.2, phase }))]) {
    const points = person.pose(pose),
      stick = pointsOn(person, points, THING),
      hand = pointsOn(person, points, HAND_R),
      foot = Math.min(...stick.map(([, y]) => y));
    assert.ok(foot > -0.01 && foot < 0.07, `its foot is ${foot} m up`);
    if (pose.phase === undefined || pose.phase < 0.4) assert.ok(foot < 0.01, `it bears weight ${foot} m off the ground`);
    assert.ok(Math.min(...hand.map(a => Math.min(...stick.map(b => apart(a, b))))) < CLOSE);
  }
});

test('a player has one hand at the neck of the lute and the other over its strings, and a tray lies level on a hand', () => {
  for (const name of ['lute player', 'old lute player']) {
    const person = personToday(buildBody, name);
    for (const t of [0, 1.3, 7.9]) {
      const points = person.pose({ focus: 'play', t }),
        lute = pointsOn(person, points, THING),
        // along its strings, from the bowl to the head of the neck
        strings = Array.from({ length: 60 }, (_, i) => person.placed(THING, [0, i / 60 - 0.1, 0.05]));
      for (const bone of [HAND_L, HAND_R]) {
        const off = Math.min(...pointsOn(person, points, bone).map(a => Math.min(...strings.map(b => apart(a, b)))));
        assert.ok(off < 0.05, `the hand ${bone} of the ${name} is ${off} m from it at ${t}`);
      }
      assert.ok(Math.min(...lute.map(([, , z]) => z)) > 0.05, 'it is before the body');
    }
  }
  const waiter = personToday(buildBody, 'waiter'),
    points = waiter.pose({ focus: 'serve' }),
    tray = pointsOn(waiter, points, THING),
    under = Math.min(...tray.map(([, y]) => y)),
    off = Math.min(...pointsOn(waiter, points, HAND_L).map(a => Math.min(...tray.map(b => apart(a, b)))));
  assert.ok(under > 1.1 && under < 1.5 && off < 0.06, `${under} ${off}`);
});

test('both hands are on the bar of a carriage, whose wheels stand on the ground', () => {
  const person = personToday(buildBody, 'parent');
  for (const phase of [0, 0.35, 0.7]) {
    const points = person.pose({ speed: 1.2, phase }),
      pram = pointsOn(person, points, THING);
    assert.ok(Math.abs(Math.min(...pram.map(([, y]) => y))) < 0.005);
    // (the frame's rods end at the bar, and the hood stands beyond it)
    const near = Math.min(...pram.filter(([, y]) => y > 0.98).map(([, , z]) => z)),
      bar = pram.filter(([, y, z]) => y > 0.98 && z < near + 0.03),
      [high, ahead] = [1, 2].map(k => (Math.min(...bar.map(p => p[k])) + Math.max(...bar.map(p => p[k]))) / 2);
    for (const side of [HAND_L, HAND_R]) {
      const off = Math.min(...pointsOn(person, points, side).map(([, y, z]) => Math.hypot(y - high, z - ahead)));
      assert.ok(off < THING_GRIPS.pram + 0.012, `the hand ${side} is ${off} m from the bar's middle at ${phase}`);
    }
  }
});

test('a hand is at the strap of the pack, and a book hangs from the fingers of the other, its edge in the palm', () => {
  const person = personToday(buildBody, 'backpack and coat');
  for (const pose of [{}, { speed: 1.2, phase: 0.3 }]) {
    const points = person.pose(pose),
      hand = pointsOn(person, points, HAND_R),
      middle = [0, 1, 2].map(k => hand.reduce((sum, p) => sum + p[k], 0) / hand.length);
    assert.ok(middle[1] > 1.12 && middle[1] < 1.36 && middle[2] > 0.08, `the hand is at ${middle}`);
    assert.ok(Math.abs(middle[0]) > 0.06 && Math.abs(middle[0]) < 0.2, `it is ${middle[0]} m from the middle`);
  }
  const skin = pointsOn(person, person.pose({}), HAND_L),
    [bare, laden] = [[], [['book', 0x445566]]].map(has => carriedToday([['cap', 0x222222], ...has], 0.18).position.length);
  assert.ok(laden > bare, 'the book is made');
  assert.ok(Math.min(...skin.map(([, y]) => y)) < 0.62, 'it is under the hand');
});

test('a cup comes to the mouth now and then, and a telephone lies at the ear', () => {
  const sips = Array.from({ length: 300 }, (_, i) => sipAt(i * 0.2, 1));
  assert.ok(Math.max(...sips) === 1 && sips.filter(v => v > 0).length < 100);
  const person = personToday(buildBody, 'caller'),
    hand = pointsOn(person, person.pose({ focus: 'phone' }), HAND_R),
    middle = [0, 1, 2].map(k => hand.reduce((sum, p) => sum + p[k], 0) / hand.length);
  assert.ok(Math.abs(middle[0]) < 0.14 && middle[1] > 1.5 && middle[1] < 1.72, middle.join());
  // the end behind is at the ear
  const end = Math.min(...hand.map(([, , z]) => z));
  assert.ok(end > -0.09 && end < -0.02, `it ends ${end} m from the middle of the head`);
});

test('neither a telephone at the ear nor the hand that holds it is in the head, and it is at the ear', () => {
  const person = personToday(buildBody, 'caller'),
    { flesh } = crowdHead(buildBody, person.variant.look, 7),
    own = i => flesh.position[i * 3 + 1] > 1.52 && Math.abs(flesh.position[i * 3]) < 0.12;
  for (const t of [0, 3, 11]) {
    const hand = pointsOn(person, person.pose({ focus: 'phone', t }), HAND_R),
      none = person.placed(HEAD, [0, 0, 0]),
      side = Math.sign(hand[0][0]),
      skin = [];
    for (let i = 0; i < flesh.position.length / 3; i += 2) {
      if (!own(i) || Math.sign(flesh.position[i * 3]) !== side) continue;
      const looks = person.placed(HEAD, Array.from(flesh.normal.subarray(i * 4, i * 4 + 3)));
      skin.push([person.placed(HEAD, Array.from(flesh.position.subarray(i * 3, i * 3 + 3))), looks.map((v, k) => v - none[k])]);
    }
    let nearest = 1;
    for (const place of hand) {
      const [there, looks] = skin.reduce((best, one) => (apart(one[0], place) < apart(best[0], place) ? one : best)),
        out = Math.sign(place.reduce((sum, v, k) => sum + (v - there[k]) * looks[k], 0));
      nearest = Math.min(nearest, out * apart(there, place));
    }
    assert.ok(nearest > 0, `it is ${-nearest} m in the head`);
    assert.ok(nearest < 0.02, `it is ${nearest} m off the head`);
  }
});

test('what is in the right hand lies on its palm, not through it, and the fingers go round a cup', () => {
  const { variant } = personToday(buildBody, 'office');
  for (const [name, hold] of [
    ['cup', THING_GRIPS.cup],
    ['phone', 'cradle'],
  ]) {
    const { parts, sx } = buildBody({ ...variant.look, hands: { hold: ['slack', hold] } }, 7, 3),
      thing = carriedToday([[name, 0]], sx),
      inward = ({ position }, wanted) =>
        Array.from(
          position.filter((_, i) => i % 3 === 0 && wanted(i)),
          x => sx - x,
        ),
      hand = inward(parts, i => parts.skinIndex[(i / 3) * 4] === HAND_R),
      // (the lid of a cup stands over the hand and not in it)
      held = inward(thing, i => Math.abs(thing.position[i + 2]) < 0.06);
    assert.ok(Math.min(...held) > 0 && Math.min(...hand) < -0.008, `${name}: it is ${Math.min(...held)} m before the arm's middle`);
    if (name === 'cup') assert.ok(Math.max(...hand) > (Math.min(...held) + Math.max(...held)) / 2, 'the fingers end before its middle');
  }
});

test('a dog stays within its lead, beside whoever walks it, and the lead ends at its collar', () => {
  const people = [new CrowdFigure({ ax: 0, az: 0, yaw: 0.4, ground: 2, speed: 1.3, ph: 3 })],
    dogs = createDogsOnLeads({ people, owners: [0] });
  dogs.figures.splice(0, 1, new CrowdFigure(dogs.figures[0]));
  const [dog] = dogs.figures,
    [owner] = people;
  let went = 0;
  for (let i = 0; i < 900; i++) {
    const dt = 1 / 30;
    owner.speed = i < 600 ? 1.3 : 0;
    owner.yaw = 0.4 + (i > 300 ? 1.5 : 0);
    owner.ax += Math.sin(owner.yaw) * owner.speed * dt;
    owner.az += Math.cos(owner.yaw) * owner.speed * dt;
    const was = [dog.ax, dog.az];
    dogs.update(dt, i * dt);
    const step = Math.hypot(dog.ax - was[0], dog.az - was[1]);
    went = Math.max(went, step / dt);
    assert.ok(Math.hypot(dog.ax - owner.ax, dog.az - owner.az) <= ON_LEAD.long + 1e-6);
  }
  assert.ok(went < 4, `at most ${went} m/s`);
  assert.equal(dog.speed, 0);
  owner.dir = owner.yaw;
  leadTo(owner, { x: owner.ax, y: 2, z: owner.az }, 1);
  const [, high] = owner.leash.at;
  assert.ok(high > 0.4 && high < 0.6 && Math.hypot(...owner.leash.at) < 2);
});

test('an angler holds his rod out before him with both hands, and it is lifted now and then with the hands still on it', () => {
  for (const name of ['angler in a cap', 'young angler', 'angler in a knitted cap']) {
    const person = personToday(buildBody, name),
      tips = [];
    for (let t = 0; t < 12; t += 0.5) {
      const points = person.pose({ focus: 'fish', t }),
        rod = Array.from({ length: 60 }, (_, i) => person.placed(THING, [0, i / 60 - 0.2, 0]));
      for (const bone of [HAND_L, HAND_R]) {
        const off = Math.min(...pointsOn(person, points, bone).map(a => Math.min(...rod.map(b => apart(a, b)))));
        assert.ok(off < 0.045, `the hand ${bone} of the ${name} is ${off} m from it at ${t}`);
      }
      const tip = person.placed(THING, [0, THING_SIZES.rod.long, 0]);
      assert.ok(tip[2] > 2.6 && tip[1] > 2 && Math.abs(tip[0]) < 1.4, `its tip is at ${tip}`);
      tips.push(tip[1]);
    }
    assert.ok(Math.max(...tips) - Math.min(...tips) > 0.25, 'it moves');
  }
});

test('umbrellas go up one after another as it begins to rain, and all are away when it is dry', () => {
  const owns = Array.from({ length: 40 }, (_, i) => i * 2.4),
    up = rain => owns.filter(own => umbrellaAt(rain, own) > 0.5).length;
  assert.equal(up(0), 0);
  assert.ok(up(0.3) > 5 && up(0.3) < 35, `${up(0.3)} of 40 at the first drops`);
  assert.equal(up(1), 40);
  const person = personToday(buildBody, 'in the rain');
  const spread = rain => {
    const cloth = pointsOn(person, person.pose({ rain }), THING);
    return { wide: Math.max(...cloth.map(([x]) => x)) - Math.min(...cloth.map(([x]) => x)), high: Math.max(...cloth.map(([, y]) => y)) };
  };
  assert.ok(spread(1).wide > 0.9 && spread(1).high > 1.8, 'open over the head');
  assert.ok(spread(0).wide < 0.02, 'gone when it is dry');
});

test('nothing of a body goes with what is held: its bone carries that alone, in every look and with every thing', () => {
  const looks = [...TODAY_LOOKS, ...STUDENT_LOOKS, ...STAFF_LOOKS],
    things = ['umbrella', 'stick', 'pram', 'lead', 'tray', 'fishing rod', 'lute'],
    own = [];
  let swinging = 0;
  looks.forEach((look, i) => {
    const thing = things[i % things.length],
      holder = { ...look, has: [[thing, 0x23252a]], ofCrowd: true },
      { parts } = buildBody({ ...holder, either: undefined }, 481 + i * 29, 2),
      { aJoints } = crowdArrays(parts, null, { swings: hairSwings(holder) });
    if (aJoints.includes(CROWD_HAIR)) swinging++;
    if (aJoints.includes(THING)) own.push(`${look.name} with a ${thing}`);
  });
  assert.deepEqual(own, []);
  assert.ok(swinging > 5, `the loose hair of ${swinging} looks swings`);
});
