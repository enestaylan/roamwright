import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { headAtHalt } from '../motion/herds/crowd-herd.js';
import { createCrowdCompany } from '../motion/crowds/crowd-company.js';
import { followLegs } from '../motion/crowds/crowd-pace.js';
import { driveToWater, trekToWater } from '../motion/herds/crowd-water.js';
import { grazeHerd } from '../motion/herds/herd-graze.js';
import { spineGap, spineOf } from '../motion/herds/herd-layout.js';

const place = (g, t) => {
  const at = { x: 0, z: 0, yaw: 0, speed: 0, travel: 0, head: 0, rest: 0 };
  followLegs(g, t + g.ph, at, headAtHalt);
  return at;
};
// The ground between two beasts' flanks, less than none where one stands in the other
const between = (g, a, h, b) => spineGap(b.x - a.x, b.z - a.z, spineOf(a.yaw, 0.9 * g.s), spineOf(b.yaw, 0.9 * h.s)) - 0.3 * (g.s + h.s);
const HERDS = [
  [1, { count: 1 }],
  [2, { count: 18, radius: 30, young: 0.4 }],
  [4, { count: 60, young: 0.3, size: 0.87, spread: 0.2 }],
];

test('a grazing herd of any number never goes through itself, and comes round to where it began', () => {
  for (const [seed, options] of HERDS) {
    const herd = grazeHerd(mulberry32(seed), { x: 50, z: -20, ...options });
    assert.equal(herd.filter(g => g.mother === undefined).length, options.count);
    assert.ok(herd.every(g => Math.abs(g.T - herd[0].T) < 1e-6 && g.legs.every(leg => leg.tw > 0)));
    for (let t = 0; t < herd[0].T; t += 2.3) {
      const at = herd.map(g => place(g, t));
      for (let i = 0; i < herd.length; i++)
        for (let j = 0; j < i; j++) assert.ok(between(herd[i], at[i], herd[j], at[j]) > 0, `seed ${seed}: ${i} and ${j} at ${t} s`);
    }
  }
});

test('a grazing herd faces much one way, goes on by ones and twos, and looks up one after another', () => {
  const herd = grazeHerd(mulberry32(12), { count: 60, x: 0, z: 0 });
  let looks = 0;
  for (let t = 0; t < herd[0].T; t += 11) {
    const at = herd.map(g => place(g, t)),
      c = at.reduce((sum, a) => sum + Math.cos(a.yaw), 0),
      s = at.reduce((sum, a) => sum + Math.sin(a.yaw), 0);
    assert.ok(Math.hypot(c, s) > 0.8 * herd.length, 'much the same way');
    assert.ok(at.filter(a => a.speed > 0).length < 0.55 * herd.length, 'never all at once');
  }
  const up = herd.flatMap(g => g.legs.filter(leg => leg.look).map(leg => leg.look));
  looks = up.length;
  assert.ok(looks > herd.length, `${looks} looks up in a round`);
  const g = { legs: [{ graze: true, look: [6, 3] }] };
  assert.equal(headAtHalt(g.legs[0], 5, 20), 1);
  assert.equal(headAtHalt(g.legs[0], 7.5, 18), 0);
  assert.equal(headAtHalt(g.legs[0], 12, 12), 1);
});

test('the young keep by their mothers all the way round', () => {
  const herd = grazeHerd(mulberry32(3), { count: 30, x: 0, z: 0, young: 0.6 }),
    young = herd.filter(g => g.mother !== undefined);
  assert.ok(young.length > 6);
  for (let t = 0; t < herd[0].T; t += 7)
    for (const g of young) {
      const a = place(g, t),
        b = place(herd[g.mother], t);
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 3.2, `${Math.hypot(a.x - b.x, a.z - b.z)} m from her`);
      assert.ok(g.s < 0.75 * herd[g.mother].s);
    }
});

test('a herd at the water stands along the edge facing it, no two in one place, and drinks', () => {
  const herd = grazeHerd(mulberry32(8), { count: 24, x: 0, z: 0, young: 0.3 });
  driveToWater(herd, { cx: 0, cz: 0, wx: 160, wz: 0, seed: 5 });
  let down = 0;
  const at = herd.map(g => {
    Object.assign(g, { tx: 0, tz: 0, trek: 0 });
    const a = place(g, 40);
    trekToWater(g, a, { t: 40, dt: 0.1 }, true, 1);
    if (a.head > 0.5) down++;
    assert.equal(a.speed, 0);
    assert.ok(Math.cos(a.yaw - Math.PI / 2) > 0.7, 'it faces the water');
    assert.ok(a.x < 162 && a.x > 120, `${a.x} m along`);
    return a;
  });
  assert.ok(down > 4 && down < herd.length, `${down} of ${herd.length} drink at once`);
  for (let i = 0; i < herd.length; i++) for (let j = 0; j < i; j++) assert.ok(between(herd[i], at[i], herd[j], at[j]) > 0, `${i} and ${j}`);
});

test('a beast at graze lifts its head, walks out of a visitor’s way, and comes back when he has gone', () => {
  const company = createCrowdCompany(),
    g = {},
    dt = 1 / 30;
  let clock = 0,
    at;
  const run = (seconds, eyeAt) => {
    for (let i = 0; i < seconds / dt; i++) {
      clock += dt;
      const [x, z] = eyeAt(i * dt);
      company.begin(clock, dt, x, z, true);
      const was = at;
      at = { x: 0, z: 0, yaw: 0, speed: 0, travel: 0, head: 1, rest: 0 };
      company.graze(g, at, 1);
      if (was) assert.ok(Math.hypot(at.x - was.x, at.z - was.z) < 1.5 * dt, 'at a walk');
    }
  };
  run(6, s => [0, -12 + 2 * Math.min(s, 5)]);
  assert.ok(at.head < 0.1, 'its head is up');
  assert.ok(Math.hypot(at.x, at.z + 2) > 2.9 && at.z > 0.9, `it gave way, ${at.z} m`);
  run(3, () => [0, -60]);
  assert.ok(at.z > 0.9, 'it stays there a while');
  run(14, () => [0, -60]);
  assert.ok(Math.hypot(at.x, at.z) < 0.02 && at.head > 0.9, 'and is back at its grass');
});

test('a herd takes fright at a gallop: the nearest go first, farther than from a walker, none through another, and all come back', () => {
  const herd = grazeHerd(mulberry32(7), { count: 40, x: 0, z: 0, radius: 16, size: 1, spread: 0.1, young: 0.2 }),
    near = herd.map(g => place(g, 0)).reduce((a, b) => (b.z < a.z ? b : a)),
    dt = 1 / 30,
    ride = pace => {
      const company = createCrowdCompany(),
        members = herd.map(() => ({})),
        most = herd.map(() => 0),
        first = herd.map(() => Infinity);
      let places = [],
        worst = Infinity;
      const there = 37 / pace; // seconds, from forty metres off to three short of the outermost beast
      for (let i = 0; i < (there + 40) / dt; i++) {
        const s = i * dt;
        company.begin(s, dt, near.x, s > there + 3 ? -400 : near.z - 40 + pace * Math.min(s, there), true);
        places = herd.map((g, k) => {
          const at = place(g, s);
          company.graze(members[k], at, g.s ?? 1);
          const off = Math.hypot(members[k].asideX || 0, members[k].asideZ || 0);
          most[k] = Math.max(most[k], off);
          if (off > 0.1) first[k] = Math.min(first[k], s);
          return at;
        });
        if (i % 10 === 0) for (let a = 0; a < herd.length; a++) for (let b = 0; b < a; b++) worst = Math.min(worst, between(herd[a], places[a], herd[b], places[b]));
      }
      return { most, first, worst, left: members.map(g => Math.hypot(g.asideX || 0, g.asideZ || 0)) };
    };
  const walked = ride(1.4),
    galloped = ride(8);
  assert.ok(Math.max(...galloped.most) > 1.4 * Math.max(0.1, ...walked.most), `${Math.max(...galloped.most)} m, from a walker ${Math.max(...walked.most)} m`);
  assert.ok(galloped.most.filter(off => off > 0.1).length > walked.most.filter(off => off > 0.1).length, 'more of them go');
  const moved = galloped.first.filter(Number.isFinite);
  assert.ok(Math.max(...moved) - Math.min(...moved) > 0.3, 'not all at one moment');
  for (const { worst, left } of [walked, galloped]) {
    assert.ok(worst > 0, `${worst} m between two bodies`);
    assert.ok(Math.max(...left) < 0.05, 'they are back at their grass');
  }
}); // prettier-ignore
