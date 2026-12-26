import assert from 'node:assert/strict';
import test from 'node:test';
import { ankleOffset } from 'roamwright/motion/walking/biped-leg.js';
import { createBipedStride } from 'roamwright/motion/walking/biped-stride.js';
import { FIGURE_STRIDE } from 'roamwright/motion/walking/figure-stride.js';
import { createHumanStride, gaitSpeed } from 'roamwright/motion/walking/human-gait.js';

// a person's legs in figure units (1.9 high), walking on flat ground with the engine's own stride
const rig = { hipHeight: 0.93, thigh: 0.46, shin: 0.389, ankleHeight: 0.085, ballOffset: 0.125, heelOffset: 0.055, toes: 0.075 };
const { foot, pace } = FIGURE_STRIDE;

/** Walk at `speed` m/s for ten seconds and sample the last four by the left foot's share of its cycle. */
function walk(speed) {
  const stride = createBipedStride({ rig, foot, pace, ground: () => 0 });
  const a = { x: 0, y: 0, z: 0, yaw: 0, fwd: speed, side: 0, spin: 0, slope: 0, phase: 0, hip: NaN, lx: 0.1, seed: 0.3 };
  const dt = 1 / 60,
    ankle = [0, 0],
    rows = [];
  for (let i = 0; i < 600; ++i) {
    a.z += speed * dt;
    const pose = stride(a, dt, 0.947, 0, 0, 0, 0, 0, true, 0);
    if (i < 360) continue;
    ankleOffset(ankle, rig, a.feet[6], 0);
    const u = (((a.phase / (2 * Math.PI)) % 1) + 1) % 1;
    rows.push({ u, hip: a.hip, knee: pose.kneeL, air: a.feet[4], z: a.feet[0], ankle: ankle[1] + a.feet[4] });
  }
  return rows;
}
const near = (rows, u) => rows.reduce((b, r) => (Math.abs(r.u - u) < Math.abs(b.u - u) ? r : b));
const deg = r => (r * 180) / Math.PI;
const stance = (speed, run) => createHumanStride(rig).set(gaitSpeed(speed, 0.947), run).stance;

test('a walker vaults over the bearing leg: hips highest at mid stance, lowest as both feet are down', () => {
  const rows = walk(1.49),
    duty = stance(1.49, 0);
  const midStance = near(rows, duty / 2).hip,
    doubleSupport = Math.min(...rows.filter(r => r.u < 0.15).map(r => r.hip));
  assert.ok(midStance - doubleSupport > 0.02, `hips rise ${midStance - doubleSupport} over the bearing leg`);
  const hips = rows.map(r => r.hip);
  assert.ok(Math.max(...hips) - Math.min(...hips) < 0.06, 'the hips bob a few centimetres, no more');
});

test('a walker lands the foot on time, rolls off a bent knee and passes the swing foot low', () => {
  const rows = walk(1.49),
    duty = stance(1.49, 0);
  for (const r of rows.filter(r => r.u > 0.03 && r.u < duty - 0.05)) assert.equal(r.air, 0, `the foot is down at ${r.u}`);
  const loading = Math.max(...rows.filter(r => r.u < 0.2).map(r => deg(r.knee)));
  assert.ok(loading > 8 && loading < 25, `the knee gives ${loading}° as the weight comes on`);
  assert.ok(deg(near(rows, duty - 0.01).knee) > 20, 'the knee is bending as the toes leave');
  const swingPeak = Math.max(...rows.map(r => deg(r.knee)));
  assert.ok(swingPeak > 50 && swingPeak < 75, `the swing knee folds ${swingPeak}°`);
  const passing = rows.filter(r => r.u > duty).reduce((b, r) => (Math.abs(r.z) < Math.abs(b.z) ? r : b));
  assert.ok(passing.ankle < 0.15, `the swing foot passes the bearing one ${passing.ankle} high`);
  const kicked = rows.filter(r => r.u > duty && r.u < duty + 0.15).reduce((b, r) => Math.max(b, r.ankle), 0);
  assert.ok(kicked > passing.ankle + 0.05, 'the heel kicks up behind before the foot swings through low');
});

test('a runner rides high on bent knees, landing nearer under the hips than it pushes off behind', () => {
  const rows = walk(4.95),
    duty = stance(4.95, 1),
    hips = rows.map(r => r.hip);
  assert.ok(Math.min(...hips) > 0.85, `the hips never drop into a lunge: lowest ${Math.min(...hips)}`);
  const down = rows.filter(r => r.air === 0);
  for (const r of down.filter(r => r.u > 0.03)) assert.ok(deg(r.knee) > 8, `the planted knee stays bent at ${r.u}: ${deg(r.knee)}°`);
  const loading = Math.max(...down.map(r => deg(r.knee)));
  assert.ok(loading > 35 && loading < 52, `the knee gives ${loading}° under the landing`);
  // the hips ride ahead of the figure's middle, the body tipped forward from the ankles
  const hipsAt = rig.hipHeight * Math.sin(pace.runLean),
    landed = near(rows, 0).z - hipsAt,
    left = hipsAt - Math.min(...down.map(r => r.z));
  assert.ok(landed < 0.32 && landed < left * 0.8, `the foot lands ${landed} ahead of the hips and leaves ${left} behind`);
  assert.ok(Math.max(...rows.map(r => deg(r.knee))) > 100, 'the swing knee folds tight under the hip');
  assert.ok(near(rows, duty / 2).hip < Math.max(...hips) - 0.03, 'the hips are lowest over the bearing foot, highest in flight');
});
