import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { TAU } from '../math/numbers/scalar.js';
import { HERD_LAYOUT_DEFAULTS, layHerd, spineGap, spineOf } from '../motion/herds/herd-layout.js';

// A herd on a round meadow, so many square metres to each beast
const onMeadow = (count, seed = 5, options = {}) => {
  const far = Math.sqrt((count * 26) / Math.PI) + 4;
  return layHerd({
    random: mulberry32(seed),
    count,
    draw(random, out) {
      const a = random() * TAU,
        r = far * Math.sqrt(random());
      out.x = r * Math.cos(a);
      out.z = r * Math.sin(a);
    },
    ...options,
  });
};
const nearest = (herd, i) => {
  let best = Infinity;
  for (let j = 0; j < herd.grown; j++) if (j !== i) best = Math.min(best, Math.hypot(herd.x[i] - herd.x[j], herd.z[i] - herd.z[j]));
  return best;
};

test('the spines of two bodies are as far apart as they lie', () => {
  const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 1e-9, `${value}, not ${wanted}`),
    gap = (dx, dz, a, ha, b, hb) => spineGap(dx, dz, spineOf(a, ha), spineOf(b, hb));
  near(gap(1.5, 0.4, 0, 1, 0, 1), 1.5); // flank to flank
  near(gap(0, 3, 0, 1, 0, 1), 1); // nose to tail
  near(gap(0.2, 0.1, 0, 1, Math.PI / 2, 1), 0); // across one another
  near(gap(2, 0, 0, 1, Math.PI / 2, 1), 1); // a head to a flank
  near(gap(3, 5, 0, 1, 0, 1), Math.hypot(3, 3));
});

test('a herd of any number stands without one in another, and all of those wanted find a place', () => {
  const [half, wide] = HERD_LAYOUT_DEFAULTS.body;
  for (const count of [1, 7, 60, 900]) {
    const herd = onMeadow(count, 11 + count);
    assert.equal(herd.grown, count);
    for (let i = 0; i < herd.count; i++)
      for (let j = 0; j < i; j++) {
        const gap = spineGap(herd.x[j] - herd.x[i], herd.z[j] - herd.z[i], spineOf(herd.turn[i], half), spineOf(herd.turn[j], half));
        assert.ok(gap > 2 * wide + 0.4, `${count} beasts: ${i} and ${j} are ${gap} m apart`);
      }
  }
});

test('a herd stands in clumps with open ground between, not in rows', () => {
  const herd = onMeadow(900, 3),
    apart = Array.from({ length: herd.grown }, (_, i) => nearest(herd, i)).sort((a, b) => a - b),
    mean = apart.reduce((sum, d) => sum + d, 0) / apart.length,
    varied = Math.sqrt(apart.reduce((sum, d) => sum + (d - mean) ** 2, 0) / apart.length) / mean;
  assert.ok(varied > 0.3, `the distance to the nearest varies by ${varied} of itself (rows: under 0.2)`);
  assert.ok(apart.at(-1) > 2.5 * apart[Math.floor(apart.length / 2)], 'some stand off by themselves');
  // the way from each to its nearest neighbours has no direction of its own: a grid's have four
  let c = 0,
    s = 0,
    n = 0;
  for (let i = 0; i < herd.grown; i++)
    for (let j = 0; j < herd.grown; j++) {
      const dx = herd.x[j] - herd.x[i],
        dz = herd.z[j] - herd.z[i];
      if (i === j || dx * dx + dz * dz > 25) continue;
      const a = 4 * Math.atan2(dx, dz);
      c += Math.cos(a);
      s += Math.sin(a);
      n++;
    }
  assert.ok(Math.hypot(c, s) / n < 0.12, 'no rows and columns');
  assert.ok(new Set(herd.band).size > 60 && new Set(herd.band).size < 300);
});

test('the young stand at the sides of mothers who are no lead of their band', () => {
  const herd = onMeadow(300, 9, { young: 0.6, leads: 0.12 });
  assert.ok(herd.count > herd.grown + 80);
  for (let i = herd.grown; i < herd.count; i++) {
    const m = herd.mother[i];
    assert.ok(m >= 0 && m < herd.grown && !herd.leads[m]);
    assert.ok(Math.hypot(herd.x[i] - herd.x[m], herd.z[i] - herd.z[m]) < 2.1);
    assert.equal(herd.band[i], herd.band[m]);
  }
  const leads = herd.leads.reduce((sum, l) => sum + l, 0) / herd.grown;
  assert.ok(leads > 0.08 && leads < 0.24, `${leads} of them lead`);
});
