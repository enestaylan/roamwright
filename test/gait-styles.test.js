import assert from 'node:assert/strict';
import test from 'node:test';
import { GAIT_STYLES, GAIT_VARIETY, PLAIN_GAIT, ROBED_GAIT, createGait, resolveGait } from 'roamwright/motion/walking/gait-styles.js';
import { createBipedStride } from 'roamwright/motion/walking/biped-stride.js';
import { FIGURE_STRIDE } from 'roamwright/motion/walking/figure-stride.js';

test('the plain style unvaried is the plain walk, and a robe alone gives its own shares', () => {
  assert.deepEqual(resolveGait(createGait(), GAIT_STYLES.plain, 0.37, null, {}), { ...PLAIN_GAIT });
  const robed = resolveGait(createGait(), GAIT_STYLES.plain, 0.37, ROBED_GAIT, {});
  assert.deepEqual(robed, { ...PLAIN_GAIT, ...ROBED_GAIT });
});

test("each person's own walk strays from its style within the variety, the same for the same seed", () => {
  const seen = new Set();
  for (let k = 0; k < 200; ++k) {
    const seed = k / 200,
      g = resolveGait(createGait(), GAIT_STYLES.march, seed);
    assert.deepEqual(resolveGait(createGait(), GAIT_STYLES.march, seed), g);
    for (const name of ['stride', 'lift', 'hips', 'heel', 'sway', 'narrow', 'arms', 'elbow']) {
      const base = GAIT_STYLES.march[name] ?? 1;
      assert.ok(Math.abs(g[name] / base - 1) <= GAIT_VARIETY[name] + 1e-9, `${name} at seed ${seed}`);
    }
    assert.ok(Math.abs(g.chin - GAIT_STYLES.march.chin) <= GAIT_VARIETY.chin + 1e-9);
    seen.add(g.stride.toFixed(4));
  }
  assert.ok(seen.size > 150, 'neighbouring seeds walk unlike');
});

test('nobody holds himself more upright than the plain stander but by a style that says so', () => {
  assert.equal(PLAIN_GAIT.upright, 0);
  for (const [name, style] of Object.entries(GAIT_STYLES))
    assert.equal(resolveGait(createGait(), style, 0.4).upright, name === 'commanding' ? 1 : 0, name);
});

test('a style reads in the stride: a march steps longer (fewer steps over the same ground) and strikes harder than a weary trudge', () => {
  const rig = { hipHeight: 0.93, thigh: 0.46, shin: 0.389, ankleHeight: 0.085, ballOffset: 0.125, heelOffset: 0.055 };
  function walk(style) {
    const gait = resolveGait(createGait(), style, 0.5, null, {}),
      stride = createBipedStride({ rig, ...FIGURE_STRIDE, ground: () => 0 }),
      a = { x: 0, y: 0, z: 0, yaw: 0, fwd: 1.4, side: 0, spin: 0, slope: 0, phase: 0, hip: NaN, lx: 0.1, seed: 0.3 };
    let toesUp = 0,
      cycles = 0,
      lean = 0;
    for (let i = 0; i < 600; ++i) {
      a.z += 1.4 / 60;
      const before = a.phase,
        pose = stride(a, 1 / 60, 0.947, 0, 0, 0, 0, 0, true, 0, gait);
      if (i < 300) continue;
      toesUp = Math.min(toesUp, a.feet[6]);
      lean = pose.lean;
      cycles += (a.phase - before) / (2 * Math.PI);
    }
    return { toesUp, cycles, lean };
  }
  const march = walk(GAIT_STYLES.march),
    weary = walk(GAIT_STYLES.weary),
    plain = walk(GAIT_STYLES.plain),
    stately = walk(GAIT_STYLES.stately);
  assert.ok(march.cycles < plain.cycles && plain.cycles < weary.cycles, 'a longer step is a slower one at the same pace');
  assert.ok(stately.cycles < plain.cycles && stately.lean < plain.lean, 'the stately take their time, upright');
  assert.ok(march.toesUp < plain.toesUp && plain.toesUp < weary.toesUp, 'heel strike');
  assert.ok(weary.lean > plain.lean + 0.05, 'the weary lean on into the walk');
});
