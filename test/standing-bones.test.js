/** The skeleton of a great beast stood up again, and the teeth in a beast's skull. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { beastSkull } from '../geometry/props/bone-parts.js';
import { standingBones } from '../geometry/props/standing-bones.js';

function built(part, told) {
  const into = new GB(),
    joints = part(into, told),
    { position } = into.parts(false),
    along = axis => [...position].filter((_, i) => i % 3 === axis),
    [x, y, z] = [0, 1, 2].map(axis => [Math.min(...along(axis)), Math.max(...along(axis))]);
  return { joints, x, y, z, triangles: into.drawn / 3 };
}
const near = (a, b, by, words) => assert.ok(Math.abs(a - b) <= by, `${words}: ${a}, not ${b}`),
  spot = ({ at }) => new Vector3().setFromMatrixPosition(at);

test('it stands on its feet, as high as told, and is held at its thighs, hips, spine and tail', () => {
  const { joints, y, x } = built(standingBones, { hip: 5, high: 9, wide: 1.2, leans: 1 });
  near(y[0], 0, 0.15, 'its feet on the ground');
  near(y[1], 9, 0.6, 'the last of its spine');
  assert.equal(joints.holds.length, 5);
  const [left, right, hips] = joints.holds.map(spot);
  near(left.x, -0.6, 0.1, 'one thigh');
  near(right.x, 0.6, 0.1, 'the other');
  near(hips.y, 5.3, 0.1, 'its hips');
  near(spot(joints.neck).x, 1, 1e-6, 'its spine leans to the side');
  assert.ok(x[1] - x[0] > 1.5, 'its ribs are broader than its hips');
});

test('its tail goes by the places it is told, or straight out behind, or is not there', () => {
  const wall = [0, 9, -3],
    up = built(standingBones, { hip: 5, high: 8, tail: [[0, 5.4, -3], [1, 7, -3], wall] }); // prettier-ignore
  near(up.y[1], 9, 0.4, 'up the wall to its last place');
  const out = built(standingBones, { hip: 5, high: 8 });
  assert.ok(out.z[0] < -5, 'out behind');
  const none = built(standingBones, { hip: 5, high: 8, links: 0 });
  assert.ok(none.z[0] > -2.5);
  assert.equal(none.joints.holds.length, 4, 'and nothing to hold it by');
});

test('seen from farther off it is of fewer faces, and the same each time', () => {
  const [close, far] = [0, 2].map(detail => built(standingBones, { detail }).triangles);
  assert.ok(far < close);
  assert.equal(built(standingBones, { seed: 4 }).triangles, built(standingBones, { seed: 4 }).triangles);
});

test("a beast's skull has as many teeth along its jaw as it is told, and rests on their points", () => {
  const bare = built(beastSkull, { long: 6 }),
    toothed = built(beastSkull, { long: 6, teeth: 14, tooth: 0.08 }),
    twice = built(beastSkull, { long: 6, teeth: 28, tooth: 0.08 });
  assert.equal(twice.triangles - toothed.triangles, toothed.triangles - bare.triangles);
  near(toothed.y[0], 0, 1e-6, 'its lowest');
  near(toothed.y[1] - bare.y[1], 0.4, 0.25, 'raised by about a tooth');
});
