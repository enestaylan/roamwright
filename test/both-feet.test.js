import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler, Matrix4, Vector3 } from 'three';
import { bindBody } from '../geometry/bodies/skeleton.js';
import { plantBothFeet } from '../motion/people/both-feet.js';

const turned = ({ position: p, rotation: r }, at) =>
  new Matrix4().makeRotationFromEuler(new Euler(r.x, r.y, r.z)).setPosition(p.x || at[0], p.y || at[1], p.z || at[2]);
// Where each ankle is in the world, and which way the foot under it points.
const feetOf = ({ root, legs }) =>
  legs.map(({ thigh, shin, foot, at, long, side }) => {
    const all = turned(root, [0, 0, 0])
      .multiply(turned(thigh, at))
      .multiply(turned(shin, [0, -long[0], 0]))
      .multiply(turned(foot, [0, -long[1], 0]));
    return { side, at: new Vector3().setFromMatrixPosition(all), up: new Vector3(0, 1, 0).transformDirection(all), knee: shin.rotation.x };
  });
const stood = (lean, turn, shift) => {
  const body = bindBody();
  body.root.rotation.x = 0;
  body.root.rotation.y = turn;
  body.root.rotation.z = lean;
  body.root.position.x = shift;
  plantBothFeet(body, { ahead: 0.08, apart: 0.02 });
  return feetOf(body);
};

test('both feet stay flat where they are, however the hips lean, turn and go to a side', () => {
  const rest = stood(0, 0, 0);
  assert.ok(Math.abs(Math.abs(rest[0].at.z - rest[1].at.z) - 0.08) < 1e-6);
  for (const [lean, turn, shift] of [
    [0.07, 0, 0.04],
    [-0.06, 0.12, -0.03],
    [0.03, -0.1, 0],
  ])
    stood(lean, turn, shift).forEach(({ at, up }, i) => {
      assert.ok(at.distanceTo(rest[i].at) < 2e-3, `${lean}: a foot slid by ${at.distanceTo(rest[i].at)}`);
      assert.ok(up.y > 0.999, 'a foot is not flat');
    });
});

test('the leg that bears is as good as straight, and the other bends', () => {
  const knees = stood(0.08, 0, 0.04).map(({ knee }) => knee);
  assert.ok(Math.min(...knees) < 0.12 && Math.max(...knees) > 0.25, knees.join(' '));
});

test('a foot that is lifted over goes as far as it is told, while the other stays', () => {
  const step = moved => {
    const body = bindBody();
    body.root.rotation.x = body.root.rotation.y = body.root.rotation.z = 0;
    plantBothFeet(body, { moved });
    return feetOf(body);
  };
  const still = { x: 0, z: 0, up: 0, turn: 0 },
    [was, is] = [step([still, still]), step([{ x: 0.04, z: 0.06, up: 0.03, turn: 0.1 }, still])];
  assert.deepEqual(is[0].at.clone().sub(was[0].at).toArray().map(v => +v.toFixed(6)), [0.04, 0.03, 0.06]); // prettier-ignore
  assert.ok(is[1].at.distanceTo(was[1].at) < 1e-6);
  assert.ok(is[0].up.y < 0.995 && is[1].up.y > 1 - 1e-9, 'its toes hang');
});
