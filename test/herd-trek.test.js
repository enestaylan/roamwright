import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { clamp } from '../math/numbers/scalar.js';
import { headAtHalt } from '../motion/herds/crowd-herd.js';
import { followLegs } from '../motion/crowds/crowd-pace.js';
import { driveToWater, trekToWater, waterNear } from '../motion/herds/crowd-water.js';
import { grazeHerd } from '../motion/herds/herd-graze.js';
import { spineGap, spineOf } from '../motion/herds/herd-layout.js';
import { clearLeads, nearestOnTheWay } from '../motion/herds/herd-trek.js';

const beast = (ax, az, wx, wz, lead) => ({ ax, az, wx, wz, s: 1, lead });

test('how near two come on their way is what playing it shows', () => {
  const random = mulberry32(4),
    some = far => (random() * 2 - 1) * far;
  for (let n = 0; n < 200; n++) {
    const a = beast(some(9), some(9), 100 + some(9), some(9), 1 + random()),
      b = beast(some(9), some(9), 100 + some(9), some(9), 1 + random()),
      known = nearestOnTheWay(a, a.lead, b, b.lead),
      far = Math.hypot(a.wx, a.wz);
    let played = Infinity;
    for (let u = 0; u <= 2.1; u += 0.0005) {
      const at = g => [g.ax + g.wx * Math.max(0, 1 - u / g.lead), g.az + g.wz * Math.max(0, 1 - u / g.lead)],
        [ax, az] = at(a),
        [bx, bz] = at(b),
        along = ((bx - ax) * a.wx + (bz - az) * a.wz) / far,
        across = ((bx - ax) * a.wz - (bz - az) * a.wx) / far;
      played = Math.min(played, Math.hypot(along / 2.64, across / 0.8));
    }
    assert.ok(known <= played + 1e-9 && known > played - 0.1, `${known}, played ${played}`);
  }
});

test('one that would walk through another sets off at another time, within the time the herd has', () => {
  const list = [beast(0, 0, 100, 0, 1), beast(-6, 0, 102, 0.4, 1.6), beast(0, 30, 100, 0, 1.1), beast(0, 60, 100, 0, 1.6)];
  assert.ok(nearestOnTheWay(list[0], 1, list[1], 1.6) < 1, 'the one behind would come through the one that still stands');
  clearLeads(list);
  assert.ok(nearestOnTheWay(list[0], list[0].lead, list[1], list[1].lead) >= 1);
  for (const g of list) assert.ok(g.lead >= 1 && g.lead <= 1.6);
});

test('a herd on its way to water walks as many bodies, not through one another, the young beside their mothers', () => {
  const hours = 24 / 2000;
  for (const seed of [2, 7, 12]) {
    const herd = grazeHerd(mulberry32(seed), { count: 40, x: 0, z: 0, size: 0.87, spread: 0.2, young: 0.3 });
    driveToWater(herd, { cx: 0, cz: 0, wx: 200, wz: 60, seed });
    let near = 0,
      through = 0,
      apart = 0;
    for (let u = Math.max(...herd.map(g => g.lead)) + 0.05; u >= 0; u -= 0.05) {
      const t = 500 - u / hours,
        at = herd.map(g => {
          const here = { x: 0, z: 0, yaw: 0, speed: 0, travel: 0, head: 0, rest: 0 },
            share = Math.max(0, 1 - u / g.lead);
          followLegs(g, t + g.ph, here, headAtHalt);
          Object.assign(g, { tx: 0, tz: 0, trek: 0 });
          trekToWater(g, here, { t, dt: 1 }, true, share);
          if (share > 0 && share < 1) here.yaw = Math.atan2(g.wx, g.wz);
          return here;
        });
      for (const [i, g] of herd.entries()) {
        if (g.mother !== undefined) apart = Math.max(apart, Math.hypot(at[i].x - at[g.mother].x, at[i].z - at[g.mother].z));
        for (let j = 0; j < i; j++) {
          const dx = at[j].x - at[i].x,
            dz = at[j].z - at[i].z;
          if (dx * dx + dz * dz > 16) continue;
          near++;
          const [a, b] = [at[i].yaw, at[j].yaw],
            gap = spineGap(dx, dz, spineOf(a, 0.9 * g.s), spineOf(b, 0.9 * herd[j].s));
          if (gap < 0.3 * (g.s + herd[j].s)) through++;
        }
      }
    }
    assert.ok(apart < 4, `${apart} m from her`);
    assert.ok(near > 200 && through < 0.02 * near, `seed ${seed}: ${through} of ${near}`);
  }
});

test('a herd goes to water where it can walk down to it, not down the nearest gorge wall', () => {
  const rivers = [{ fine: Array.from({ length: 121 }, (_, i) => [i * 5 - 300, 100]) }],
    // a gorge west of x = 60: its bank falls 20 m in the last 25; east of it the ground comes gently down
    height = (x, z) => (x < 60 ? 20 * clamp((100 - z) / 25, 0, 1) : 0.1 * (100 - z));
  assert.equal(waterNear(0, 0, 200, { rivers })[2], 100);
  const [x, , far] = waterNear(0, 0, 200, { rivers, height });
  assert.ok(x > 60 && far < 170, `${x}, ${far} m off`);
  assert.equal(waterNear(-200, 0, 200, { rivers, height }), null, 'a herd with only the gorge near it stays on its pasture');
});

test('a herd at a lake drinks at its edge and does not wade out into it', () => {
  const height = x => 0.1 * (100 - x), // the shore at 6 m above the bed comes at x = 40
    far = (x, z) => (x - 100) / 100 + z * 0,
    [x, , d] = waterNear(0, 0, 200, { waterSignedDistance: (px, pz) => -far(px, pz), shoreThreshold: 0.3, height, level: 6 });
  assert.ok(x - 7 > 36 && x - 7 < 40, `seven metres short of it is ${x - 7}: on dry ground, a head's reach from the water`);
  assert.equal(Math.round(d), Math.round(x));
});
