// A walk that spares a leg, a stiff knee, a hurt body and a very old one: held to what was measured of them, with no foot sliding.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GAIT_STYLES } from '../index.js';
import { DT, LOOK, people, pipeline, world } from './figure-stage.js';

const person = people(),
  SIDES = ['L', 'R'];

/** Someone walking in a gait: each leg's share of the stride on the ground, its step, its knee's most bend, and what slides. */
function walked(walks, { lame = null, pace = 1, hand = 'right', seed = 0.3, seconds = 14, pose = 'idle' } = {}) {
  const { motion, clock } = pipeline(),
    a = person({ ...LOOK, hand }, { x: 0, z: 0, seed });
  Object.assign(a, { walks, lame, pose });
  a.move = motion.newMove(a, 0, pace * seconds, seconds);
  const legs = SIDES.map(() => ({ stands: 0, bends: 0, slides: 0, stood: Infinity, clears: Infinity, step: [], landed: [] })),
    was = [null, null],
    down = [true, true];
  let frames = 0,
    low = Infinity,
    high = -Infinity,
    bent = 0;
  for (let t = 0; t < seconds - 2; t += DT) {
    clock.t += DT;
    motion.travel(a, DT);
    motion.poseActor(a, 0, DT, clock.t);
    if (t < 3) continue;
    a.group.updateMatrixWorld(true);
    frames++;
    const head = world(a.head, new Vector3()).y;
    low = Math.min(low, head);
    high = Math.max(high, head);
    bent += a.chest.rotation.x;
    SIDES.forEach((side, i) => {
      const toes = world(a['toes' + side], new Vector3()),
        stands = !(a.feet[22 + i] > 0),
        leg = legs[i];
      if (stands && !down[i]) leg.whole = { stands: leg.stands, frames };
      if (stands) leg.stands++;
      if (stands && down[i] && was[i]) leg.slides = Math.max(leg.slides, Math.hypot(toes.x - was[i].x, toes.z - was[i].z) / DT);
      if (stands && !down[i]) {
        leg.first ??= { stands: leg.stands - 1, frames };
        leg.landed.push(t);
        leg.step.push(toes.z - world(a['toes' + SIDES[1 - i]], new Vector3()).z);
      }
      if (stands) leg.stood = Math.min(leg.stood, toes.y);
      else if (a.feet[22 + i] > 0.35 && a.feet[22 + i] < 0.65) leg.clears = Math.min(leg.clears, toes.y); // half way
      if (!stands) leg.bends = Math.max(leg.bends, a['shin' + side].rotation.x);
      down[i] = stands;
      was[i] = toes;
    });
  }
  // over whole strides, or the share a foot stands would hang on where the watch began
  const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length,
    stride = leg => (leg.landed.at(-1) - leg.landed[0]) / (leg.landed.length - 1);
  // by the body's own sides, whichever way its bones are named (motion/bodies/body-side.js)
  const [left, right] = (hand === 'right' ? legs : [...legs].reverse()).map(leg => ({
    stance: (leg.whole.stands - leg.first.stands) / (leg.whole.frames - leg.first.frames),
    knee: leg.bends,
    clears: leg.clears - leg.stood,
    slides: leg.slides,
    step: mean(leg.step),
    stride: stride(leg),
  }));
  return { left, right, bobs: high - low, bent: bent / frames };
}

test('one who limps stands less on the leg that hurts, and comes down early and short with the other', () => {
  for (const hand of ['left', 'right'])
    for (const lame of ['left', 'right']) {
      const seen = walked('limping', { lame, hand }),
        [own, other] = lame === 'left' ? [seen.left, seen.right] : [seen.right, seen.left],
        told = `${hand}-handed, ${lame} leg: ${own.stance.toFixed(3)} and ${other.stance.toFixed(3)} of the stride`;
      assert.ok(other.stance / own.stance > 1.08, told); // beyond the twentieth within which sound people are (Patterson 2010)
      assert.ok(other.stance / own.stance < 1.35, told);
      assert.ok(own.step - other.step > 0.02, `steps ${own.step.toFixed(2)} and ${other.step.toFixed(2)} m`);
      assert.ok(own.slides < 0.35 && other.slides < 0.35, `a foot slides at ${own.slides.toFixed(2)}, ${other.slides.toFixed(2)} m/s`);
    }
});

test('a sound walk is the same on both legs still', () => {
  const { left, right } = walked('plain');
  assert.ok(Math.abs(left.stance / right.stance - 1) < 0.03 && Math.abs(left.step - right.step) < 0.03);
});

test('a stiff knee hardly bends as the leg comes round, and its foot clears the ground', () => {
  const plain = walked('plain'),
    { left, right } = walked('stiffLegged', { lame: 'left' });
  assert.ok(left.knee < 0.4 * plain.left.knee, `${left.knee.toFixed(2)} of ${plain.left.knee.toFixed(2)} radians`);
  assert.ok(right.knee > 0.8 * plain.right.knee, 'the sound one as ever');
  assert.ok(left.clears > 0, `its toes come to ${left.clears.toFixed(3)} m over where they stand`);
  assert.ok(left.slides < 0.35 && right.slides < 0.35);
});

test('the very old go bent, in shorter strides and longer on both feet', () => {
  const plain = walked('plain', { pace: 0.8 }),
    aged = walked('aged', { pace: 0.8 });
  assert.ok(aged.left.stance - plain.left.stance > 0.02, `${aged.left.stance.toFixed(3)} against ${plain.left.stance.toFixed(3)}`);
  assert.ok(aged.left.stride < 0.92 * plain.left.stride, 'strides at least a tenth shorter at the same pace');
  assert.ok(aged.bent - plain.bent > 0.12, 'the back is bent');
  assert.ok(aged.left.slides < 0.35 && aged.right.slides < 0.35);
});

test('no two of the lame are lame alike, and each always is the same way', () => {
  assert.deepEqual(walked('wounded', { seed: 0.3, seconds: 7 }), walked('wounded', { seed: 0.3, seconds: 7 }));
  const legs = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map(seed => walked('limping', { seed, seconds: 7 }));
  assert.ok(legs.some(({ left, right }) => left.stance < right.stance) && legs.some(({ left, right }) => left.stance > right.stance));
  for (const name of ['limping', 'stiffLegged', 'wounded', 'aged']) assert.ok(GAIT_STYLES[name]);
});

test('someone with a load before them leans back from it and takes shorter steps, longer on both feet', () => {
  const plain = walked('plain'),
    laden = walked('plain', { pose: 'carry' });
  assert.ok(laden.left.stride < 0.96 * plain.left.stride, `${laden.left.stride.toFixed(2)} s against ${plain.left.stride.toFixed(2)}`);
  assert.ok(laden.left.stance > plain.left.stance + 0.005);
  assert.ok(laden.left.slides < 0.35 && laden.right.slides < 0.35);
});
