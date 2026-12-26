import assert from 'node:assert/strict';
import test from 'node:test';
import { clamp, sstep } from 'roamwright/math/numbers/scalar.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { RANGE_SHAPE, crestOf } from 'roamwright/math/land/mountain-ranges-shape.js';
import { createRangeCrest } from 'roamwright/math/land/mountain-ranges-crest.js';
import { createRangeSpurs } from 'roamwright/math/land/mountain-ranges-spurs.js';
import { createRangeFlank } from 'roamwright/math/land/mountain-ranges-flank.js';
import { createRangeField } from 'roamwright/math/land/mountain-ranges-field.js';
import { createRangeLayout } from 'roamwright/math/land/mountain-ranges-limbs.js';

// A ridge given as a line, a field of hills and an escarpment turned off the axes.
const LANDFORMS = [
  {
    crest: [
      [-300, 40, 0.8],
      [-40, -60, 1],
      [220, 30, 0.6],
    ],
    wide: 90,
    h: 160,
    rough: 0.9,
  },
  { x: 500, z: 300, rx: 260, rz: 180, h: 70, hills: 4, rough: 0.55 },
  { x: -200, z: -420, rx: 240, rz: 150, h: 140, rough: 0.9, axis: 0.7, face: 2.4 },
];
// The parts of a field as `createMountainRanges` puts them together, to ask each of them on its own.
function partsOf(seed, shape = {}) {
  const figures = { ...RANGE_SHAPE, ...shape },
    noise = createNoise(seed),
    hash = createHash(seed),
    crest = createRangeCrest(figures, noise, hash),
    spurs = createRangeSpurs(figures, hash, crest),
    flank = createRangeFlank(figures, noise);
  return {
    crest,
    spurs,
    flank,
    layout: createRangeLayout(figures, noise, hash, crest, spurs),
    field: createRangeField(figures, noise, crest, spurs, flank),
  };
}
const limbsOf = layout => layout.layOut(LANDFORMS).flatMap(upland => upland.limbs);

test('peaks stand where the landform puts them, at both ends of a line and at the middle of an ellipse, over saddles that lie under them', () => {
  const { layout, crest } = partsOf(3),
    line = layout.layOut([LANDFORMS[0]]).flatMap(upland => upland.limbs),
    ellipse = layout.layOut([{ x: 40, z: -30, rx: 300, rz: 100, h: 120, rough: 0.9 }])[0].limbs[0];
  // a limb's knots, each a place along the crest (u) and the share of the height the crest stands there: a peak, then a saddle
  const shareAt = (limb, knot) => limb.knots[2 * knot + 1];
  for (const limb of [...line, ellipse]) {
    const knots = limb.knots,
      count = knots.length / 2;
    // the peaks that hold the whole height are those the data gives: a line's points, an ellipse's middle
    const summits = [];
    for (let knot = 0; knot < count; knot += 2) if (shareAt(limb, knot) === 1) summits.push(knots[2 * knot]);
    const given = limb.line ? [0, limb.len] : [limb.len / 2];
    assert.equal(summits.length, given.length, 'a peak of the whole height where the data puts it');
    summits.forEach((u, summit) => assert.ok(Math.abs(u - given[summit]) < 1e-9, 'at ' + given[summit]));
    for (let knot = 0; knot < count; knot++) {
      const share = shareAt(limb, knot);
      assert.ok(share > 0 && share <= 1);
      assert.ok(Math.abs(crest.knotShare(limb, knots[2 * knot]) - share) < 1e-12, 'the crest stands at its knot');
      if (!knot || knot === count - 1) continue;
      assert.ok(knots[2 * knot] < knots[2 * knot + 2], 'knots run along the crest');
      if (knot % 2) assert.ok(share < shareAt(limb, knot - 1) && share < shareAt(limb, knot + 1), 'a saddle lies under both its peaks');
    }
  }
  assert.equal(crest.crestShare(ellipse, ellipse.len / 2), 1);
  assert.ok(
    crest.crestShare(ellipse, -10) > crest.crestShare(ellipse, -20) && crest.crestShare(ellipse, -20) > 0,
    'and falls away past an end',
  );
  assert.equal(crest.crestShare(ellipse, ellipse.len + 20), crest.crestShare(ellipse, -20), 'the same way at both ends of an ellipse');
});

test('a high and narrow crest falls from no peak faster than rock stands: it has no needles', () => {
  const { layout } = partsOf(5),
    { knots, h: high } = layout.layOut([{ x: 0, z: 0, rx: 420, rz: 70, h: 380, rough: 1 }])[0].limbs[0];
  // knots are a place along the crest and a share of its height: a peak, a saddle, a peak
  for (let saddle = 2; saddle + 3 < knots.length; saddle += 4) {
    const drop = (Math.min(knots[saddle - 1], knots[saddle + 3]) - knots[saddle + 1]) * high,
      metres = Math.min(knots[saddle] - knots[saddle - 2], knots[saddle + 2] - knots[saddle]);
    assert.ok(drop > 0 && drop <= RANGE_SHAPE.crestFall * metres + 1e-9, `${drop} m in ${metres}`);
  }
});

test('a summit stands where the landform puts it, and the crest beside it is worn round', () => {
  const { layout, field } = partsOf(5),
    peak = { x: 40, z: -30, rx: 420, rz: 160, h: 300, rough: 1 };
  field.layOut(layout.layOut([peak]));
  const top = field.heightAt(peak.x, peak.z);
  assert.ok(top > 0.85 * peak.h, `${top} m of ${peak.h}`);
  for (const [east, south] of [
    [6, 0],
    [0, 6],
    [-6, 0],
    [0, -6],
  ])
    assert.ok(top - field.heightAt(peak.x + east, peak.z + south) < 6, 'no point: it falls less than it goes out');
});

test('no mountain carries a horn, however high: its highest place falls off no faster than rock stands', () => {
  for (const [seed, high, half] of [
    [1, 180, 160],
    [2, 420, 300],
    [3, 720, 500],
    [4, 720, 500],
  ]) {
    const { layout, field } = partsOf(seed);
    field.layOut(layout.layOut([{ x: 0, z: 0, rx: 3 * half, rz: half, h: high, rough: 0.7 }]));
    let top = { height: 0, x: 0, z: 0 };
    for (let x = -half; x <= half; x += 6)
      for (let z = -half; z <= half; z += 6) {
        const height = field.heightAt(x, z);
        if (height > top.height) top = { height, x, z };
      }
    let around = 0;
    for (let turn = 0; turn < 8; turn++)
      around += field.heightAt(top.x + 24 * Math.cos((turn * Math.PI) / 4), top.z + 24 * Math.sin((turn * Math.PI) / 4)) / 8;
    assert.ok(top.height - around < 24, `${high} m high, it falls ${(top.height - around).toFixed(1)} m in 24 m`);
  }
});

test('a caller may replace the beds whole with their four figures alone', () => {
  const { layout, field } = partsOf(4, { beds: { thick: 40, hold: 0, dip: [0, 0], warp: 0 } });
  field.layOut(layout.layOut([{ x: 0, z: 0, rx: 400, rz: 160, h: 200, rough: 0.8 }]));
  assert.ok(field.heightAt(0, 0) > 150);
});

test('every spur is found from the one bin its stretch of crest lies in, and each leaves its crest or another spur', () => {
  const { layout, crest, spurs } = partsOf(5);
  let asks = 0;
  for (const limb of limbsOf(layout))
    for (const side of [1, -1]) {
      const bins = limb.spurs[side],
        // the limb's spurs, each once: one that reaches into several stretches is in several bins
        all = Float64Array.from(bins.flatMap(bin => [...bin])),
        unique = [];
      for (let spur = 0; spur < all.length; spur += 9) unique.push(all.subarray(spur, spur + 9));
      const spursOfLimb = Float64Array.from([...new Set(unique.map(spur => spur.join(',')))].flatMap(key => key.split(',').map(Number)));
      assert.ok(
        bins.every(bin => bin.length % 9 === 0),
        'nine numbers to a spur',
      );
      for (let u = limb.from; u <= limb.to; u += limb.step / 7)
        for (let v = -limb.far; v <= limb.far; v += limb.b / 5) {
          // the bin a place asks is the one its stretch of crest lies in
          spurs.near(bins[clamp(Math.floor((u - limb.from) / limb.step), 0, bins.length - 1)], u, v);
          const best = spurs.at.best,
            next = spurs.at.next;
          spurs.near(spursOfLimb, u, v);
          assert.ok(spurs.at.best === best && spurs.at.next === next, 'no spur that reaches the place is left out of its bin');
          asks++;
        }
      for (let spur = 0; spur < spursOfLimb.length; spur += 9) {
        const start = spursOfLimb.subarray(spur, spur + 9),
          onCrest = Math.abs(start[1] - crest.crestOffset(limb, start[0])) < 1e-9;
        if (onCrest) continue;
        // a branch: it leaves another spur of the same side
        let leaves = false;
        for (let other = 0; other < spursOfLimb.length && !leaves; other += 9)
          if (other !== spur) {
            spurs.near(spursOfLimb.subarray(other, other + 9), start[0], start[1]);
            leaves = spurs.at.best > 1 - 1e-9;
          }
        assert.ok(leaves, 'a spur that does not leave the crest leaves another spur');
      }
    }
  assert.ok(asks > 1000);
});

test('the box of an upland holds all its limbs raise and is no larger than their frame', () => {
  const { layout, field } = partsOf(11),
    uplands = layout.layOut(LANDFORMS),
    boxShift = shift =>
      uplands.map(upland => ({
        limbs: upland.limbs,
        x0: upland.x0 - shift,
        x1: upland.x1 + shift,
        z0: upland.z0 - shift,
        z1: upland.z1 + shift,
      })),
    heights = shifted => {
      field.layOut(shifted);
      const out = [];
      for (let x = -800; x <= 1000; x += 4) for (let z = -800; z <= 800; z += 4) out.push(field.heightAt(x, z));
      return out;
    },
    kept = heights(uplands);
  assert.ok(new Set(kept).size > 100, 'the grid crosses the ranges');
  assert.deepEqual(heights(boxShift(200)), kept, 'nothing is raised outside the box');
  assert.notDeepEqual(heights(boxShift(-40)), kept, 'and the box is no more than 40 m larger than it needs');
  // a limb along +X: its box is its frame, which reaches twice its warp past each end of the tail and its far across
  const [upland] = layout.layOut([
      {
        crest: [
          [100, 200, 1],
          [400, 200, 1],
        ],
        wide: 90,
        h: 160,
        rough: 0.9,
      },
    ]),
    limb = upland.limbs[0];
  assert.ok(Math.abs(upland.x0 - (limb.x + limb.from)) < 1e-9 && Math.abs(upland.x1 - (limb.x + limb.to)) < 1e-9);
  assert.ok(Math.abs(upland.z0 - (limb.z - limb.far)) < 1e-9 && Math.abs(upland.z1 - (limb.z + limb.far)) < 1e-9);
  assert.ok(
    limb.warp > 0 && Math.abs(limb.from + RANGE_SHAPE.tailReach * limb.tail0 + 2 * limb.warp) < 1e-9,
    'twice its warp past the tail',
  );
  assert.ok(Math.abs(limb.to - limb.len - RANGE_SHAPE.tailReach * limb.tail1 - 2 * limb.warp) < 1e-9);
});

test('the crest a map draws follows the landform: a line as it was given, an ellipse along its axis', () => {
  assert.deepEqual(crestOf(LANDFORMS[0]), { line: LANDFORMS[0].crest, wide: 90 });
  const round = crestOf({ x: 10, z: 20, rx: 300, rz: 100, h: 50, rough: 0.4 });
  assert.deepEqual(round, {
    line: [
      [10 - 0.8 * 300, 20],
      [10 + 0.8 * 300, 20],
    ],
    wide: 100,
  });
  const turned = crestOf({ x: 10, z: 20, rx: 120, rz: 300, h: 50, rough: 0.4, axis: 1.1 });
  assert.equal(turned.wide, 300, 'the radius across the axis is the half-width');
  for (const reach of [-96, 96]) {
    const [x, z] = turned.line[reach < 0 ? 0 : 1];
    assert.ok(Math.abs(x - (10 + reach * Math.cos(1.1))) < 1e-9 && Math.abs(z - (20 + reach * Math.sin(1.1))) < 1e-9);
  }
});

test('a flank falls from its crest to its foot, an escarpment’s face by a cliff, and its beds only step a flank that stands', () => {
  const { flank } = partsOf(0),
    foot = RANGE_SHAPE.foot,
    [cliffReach, cliffDrop] = RANGE_SHAPE.scarp.cliff;
  assert.equal(flank.slope(0, 0, 1), 1);
  assert.ok(0 < flank.slope(0.5, 0, 1) && flank.slope(0.5, 0, 1) < 1 && flank.slope(foot, 0, 1) === 0 && flank.slope(foot + 1, 0, 1) === 0);
  assert.ok(Math.abs(flank.slope(cliffReach, 1, 1) - (1 - cliffDrop)) < 1e-12, 'the cliff drops its share of the height');
  assert.ok(flank.slope(0.1, 1, 1) < flank.slope(0.1, -1, 1), 'a face is steeper than the dip slope behind it');
  // how far a bed's showing (from 0.3 of the way through a bed to 0.8) can stand from where the flank is in it: the most a bed steps
  const most = (from, to) => Math.max(...Array.from({ length: 2001 }, (_, step) => Math.abs(sstep(from, to, step / 2000) - step / 2000))),
    { beds, greatBeds } = RANGE_SHAPE,
    mostStep = beds.thick * most(0.3, 0.8) + greatBeds.hold * greatBeds.thick * most(0.42, 0.86);
  assert.ok(RANGE_SHAPE.bedsMost < 1 && greatBeds.most < 1, 'a bench never tips back: its edge would stand up as a fin');
  for (const hold of [0, 0.34, 1])
    for (let h = 0; h <= 120; h += 7) {
      const stepped = flank.bedded(h, 300, -200, hold, hold * greatBeds.hold);
      assert.ok(Math.abs(stepped - h) <= hold * mostStep + 1e-6, 'the beds step a flank by no more than their hold');
      assert.equal(flank.bedded(0, 300, -200, hold, greatBeds.hold), 0, 'and nothing at the foot');
    }
  assert.equal(flank.bedded(60, 300, -200, 0), 60, 'none of it with no hold');
  assert.notEqual(flank.bedded(60, 300, -200, 0.34), flank.bedded(60, 301, -200, 0.34), 'the steps do not follow the flank’s level lines');
});
