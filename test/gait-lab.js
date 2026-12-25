// Reads the joint angles of a posed figure over its stride, as a gait laboratory does: for the tests that hold a walk to
// measured ones, and by hand (node test/gait-lab.js [metres a second ...]) to see the curves.
import { Vector3 } from 'three';
import { createLimbEase } from '../index.js';
import { LOOK, people, pipeline } from './figure-stage.js';

const DT = 1 / 120,
  DEG = 180 / Math.PI,
  at = o => new Vector3().setFromMatrixPosition(o.matrixWorld);
/** The turn, forward and up, of the line from `a` down to `b`: 0 plumb, more with `b` forward (degrees). */
const forward = (a, b) => Math.atan2(b.z - a.z, a.y - b.y) * DEG;
/** A joint's turn about an upright, in degrees. */
const heading = o => {
  const e = o.matrixWorld.elements;
  return Math.atan2(e[8], e[10]) * DEG;
};
/** How far a joint's right side stands over its left, in degrees. */
const listing = o => {
  const e = o.matrixWorld.elements;
  return Math.asin(Math.max(-1, Math.min(1, e[1] / Math.hypot(e[0], e[1], e[2])))) * DEG;
};

/**
 * Walks a figure straight on at `speed` metres a second and gives the mean of its angles at each hundredth of the left foot's
 * stride, heel strike to heel strike: thigh, knee, ankle, sole (toes up), shoulder and elbow in degrees, hips and head in metres.
 */
export function strideOf(speed, { look = LOOK, seconds = 14, seed = 0.5, setUp = null } = {}) {
  const { motion, clock } = pipeline({ gaitVariety: {} }),
    limbs = createLimbEase(),
    a = people()(look);
  a.seed = seed;
  setUp?.(a, motion);
  const rows = [];
  a.move = motion.newMove(a, 0, speed * seconds, seconds);
  for (let t = 0; t < seconds - 1.5; t += DT) {
    clock.t += DT;
    limbs.begin(DT);
    motion.travel(a, DT);
    motion.poseActor(a, 0, DT, clock.t);
    limbs.posed(a);
    limbs.ease(a, DT);
    a.group.updateWorldMatrix(true, true);
    if (t < 3) continue;
    const hip = at(a.legL),
      knee = at(a.shinL),
      ankle = at(a.footL),
      toe = at(a.toesL),
      sole = -a.footL.rotation.x * DEG,
      shank = forward(knee, ankle),
      thigh = forward(hip, knee),
      root = at(a.pelvis),
      head = at(a.head);
    rows.push({
      down: !(a.feet[22] > 0),
      thigh,
      knee: thigh - shank,
      ankle: sole,
      sole: shank + sole,
      pelvis: heading(a.pelvis),
      chest: heading(a.chest),
      list: listing(a.pelvis),
      shoulderR: a.armR.rotation.x * -DEG,
      shoulder: a.armL.rotation.x * -DEG,
      elbow: -a.foreL.rotation.x * DEG,
      hips: hip.y,
      side: root.x,
      headUp: head.y,
      headSide: head.x,
      nod: a.head.rotation.x * DEG,
      ankleUp: ankle.y,
      toeUp: toe.y,
      z: ankle.z - root.z,
    });
  }
  const strikes = rows.flatMap((r, i) => (i && r.down && !rows[i - 1].down ? [i] : [])),
    mean = Array.from({ length: 101 }, () => ({})),
    names = Object.keys(rows[0]).filter(name => name !== 'down');
  let stance = 0;
  for (let s = 1; s < strikes.length; s++) {
    const from = strikes[s - 1],
      span = strikes[s] - from;
    stance += rows.slice(from, strikes[s]).filter(r => r.down).length / span;
    mean.forEach((row, u) => {
      for (const name of names) row[name] = (row[name] ?? 0) + rows[from + Math.round((u / 100) * span)][name] / (strikes.length - 1);
    });
  }
  const strides = strikes.length - 1,
    seconds1 = ((strikes[strides] - strikes[0]) * DT) / strides;
  return { mean, stance: (100 * stance) / strides, cadence: 120 / seconds1, step: (speed * seconds1) / 2 };
}
/** The span of one angle over a stride. */
export const rangeOf = (mean, name) => {
  const all = mean.map(row => row[name]);
  return Math.max(...all) - Math.min(...all);
};

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const speed of process.argv.slice(2).map(Number)) {
    const { mean, stance, cadence, step } = strideOf(speed);
    console.log(`\n${speed} m/s: stance ${stance.toFixed(1)} %, ${cadence.toFixed(0)} steps a minute of ${step.toFixed(2)} m`);
    const names = Object.keys(mean[0]);
    console.log(['   u', ...names.map(n => n.slice(0, 7).padStart(7))].join(' '));
    for (let u = 0; u <= 100; u += 5) console.log([String(u).padStart(4), ...names.map(n => mean[u][n].toFixed(['hips', 'side', 'headUp', 'headSide', 'ankleUp', 'toeUp', 'z'].includes(n) ? 3 : 1).padStart(7))].join(' ')); // prettier-ignore
    console.log(
      [
        'span',
        ...names.map(n =>
          rangeOf(mean, n)
            .toFixed(n.startsWith('h') || n === 'side' ? 3 : 1)
            .padStart(7),
        ),
      ].join(' '),
    );
  }
}
