/** A wall of huge blocks, whole and torn; the water that spouts out of it; the iron rings let into it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { jetFalls, waterJetArrays } from '../geometry/land/water-jet.js';
import { ringBolt } from '../geometry/props/ring-bolt.js';
import { brokenWall } from '../geometry/props/ruin-parts.js';
import { createWaterJets } from '../rendering/water/water-jets.js';

const spotsOf = write => {
  const into = new GB(),
    joints = write(into),
    { position } = into.parts(false);
  assert.ok(position.every(Number.isFinite));
  return { joints, spots: Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3)) };
};
const GREAT = { long: 60, high: 13, thick: 20, fallen: 0, course: 2.6, block: 4.5, joint: 0.06, ease: 0.12, proud: 0.2, litter: 0 };

test('a great wall that has not fallen is level at its crest and as thick as it is told', () => {
  const { spots } = spotsOf(into => brokenWall(into, GREAT));
  assert.ok(Math.max(...spots.map(([, y]) => y)) <= 13);
  assert.ok(Math.max(...spots.map(([, , z]) => Math.abs(z))) <= 10.001);
  // over each stretch of it a block reaches the crest
  for (let x = -29; x < 29; x += 6)
    assert.ok(
      spots.some(([a, y]) => Math.abs(a - x) < 5 && y > 12.6),
      `open at ${x}`,
    );
});

test('torn at one end it steps down there to its footing, and nowhere else', () => {
  const { spots } = spotsOf(into => brokenWall(into, { ...GREAT, torn: [0, 16] })),
    topAt = (from, to) => Math.max(...spots.filter(([x]) => x > from && x < to).map(([, y]) => y)),
    tops = [topAt(28, 30.1), topAt(20, 24), topAt(-30, 8)];
  assert.ok(tops[0] < 5 && tops[0] < tops[1] && tops[1] < 13 && tops[2] > 12.6, `${tops}`);
});

test('a jet leaves its hole, falls as a stone does and strikes where it was told', () => {
  const { position, fall, index, strikes } = waterJetArrays([{ x: 2, y: 9, z: 1, speed: 3, thick: 0.4, foot: 0, turn: 0 }]),
    [{ x, y, z, thick }] = strikes;
  assert.ok(position.every(Number.isFinite) && fall.every(Number.isFinite));
  assert.ok(Math.max(...index) < position.length / 3);
  assert.equal(y, 0);
  assert.ok(Math.abs(x - 2) < 1e-6 && Math.abs(z - (1 + 3 * jetFalls(9))) < 1e-6);
  assert.ok(thick > 0.4);
  // no corner of it is far off the arc
  for (let i = 0; i < position.length; i += 3) assert.ok(position[i + 1] < 9.3 && position[i + 1] > -0.6 && position[i + 2] > 0.7);
  assert.ok(jetFalls(9, 4) > jetFalls(9));
});

test('jets are two draws however many they are, and are taken away whole', () => {
  const jets = Array.from({ length: 20 }, (_, i) => ({ x: i, y: 5, z: 0 })),
    made = createWaterJets({ jets });
  assert.equal(made.meshes.length, 2);
  assert.equal(made.strikes.length, 20);
  assert.equal(made.meshes[0].geometry.attributes.aFall.itemSize, 4);
  made.dispose();
});

test('a ring lies on what its eye stands in, and gives back where a chain is made fast', () => {
  for (const [wide, thick] of [
    [0.24, 0.03],
    [0.45, 0.09],
    [1.6, 0.12],
  ]) {
    // prettier-ignore
    const { spots, joints } = spotsOf(into => ringBolt(into, { wide, thick, turn: 0, plate: wide * 0.6 })),
      far = spots.filter(([, , z]) => z > wide * 0.8),
      { elements } = joints.ring.at;
    assert.ok(Math.abs(Math.min(...far.map(([, y]) => y))) < thick * 0.35, 'its far side touches');
    assert.ok(Math.abs(elements[14] - Math.max(...far.map(([, , z]) => z))) < thick);
  }
});
