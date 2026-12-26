import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { createCrowdAlarms } from '../motion/crowds/crowd-alarms.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { createCrowdPoser, crowdMotion } from '../motion/crowds/crowd-pose.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { crowdRig } from '../rendering/people/crowd-rig.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

const PEOPLE = Array.from({ length: 40 }, (_, i) => i * 2.37); // their phases
const crowd = () => createCrowdAlarms({ steer: (_x, _z, want) => want });

test('at a blast each starts in their own moment, the nearest hardest, and is soon themselves again', () => {
  const alarms = crowd();
  alarms.startle(0, 0, 10, 20);
  const near = PEOPLE.map(own => {
    for (let t = 10; t < 11; t += 0.02) if (alarms.startOf(2, 0, t, own) > 0.3) return t - 10;
    return NaN;
  });
  assert.ok(Math.min(...near) > 0.1 && Math.max(...near) < 0.55, 'within half a second');
  assert.ok(Math.max(...near) - Math.min(...near) > 0.15, 'and not all at once');
  assert.ok(alarms.startOf(2, 0, 10.7, 1) > 2 * alarms.startOf(18, 0, 10.7, 1));
  const depths = PEOPLE.map(own => alarms.startOf(2, 0, 10.7, own));
  assert.ok(Math.max(...depths) > 1.7 * Math.min(...depths), 'some hardly, some deep');
  assert.equal(alarms.startOf(21, 0, 10.7, 1), 0, 'nobody beyond its reach');
  assert.ok(PEOPLE.every(own => alarms.startOf(2, 0, 12.5, own) === 0));
  assert.equal(alarms.alarmed({ ax: 2, az: 0, fx: 0, fz: 0 }), false, 'and nobody runs from it');
});

test('one who starts ducks over feet that stay where they are', () => {
  const { buildBody } = createFigureBuilder(),
    { assembleFigure } = createFigureAssembler({ material: () => new THREE.MeshStandardMaterial() }),
    body = buildBody({ garb: 'tunic' }, 7, 1),
    figure = assembleFigure({ garb: 'tunic' }, 'human', { ...body, geo: geometryOf(body.parts) }, null),
    rig = crowdRig(figure),
    variant = { head: figure.head, lidA: figure.lidA, cloak: figure.cloak, rig, grip: null, clear: figure.armClear },
    pose = createCrowdPoser(),
    row = new Float32Array(CROWD_POSE_WIDTH * 4);
  // where the pose row draws a bone's own joint
  const placeOf = bone => {
    const { elements } = rig.boneInverses[bone],
      joint = [-elements[12], -elements[13], -elements[14]];
    return new THREE.Vector3(
      ...[0, 4, 8].map(line => {
        const at = bone * 12 + line;
        return row[at] * joint[0] + row[at + 1] * joint[1] + row[at + 2] * joint[2] + row[at + 3];
      }),
    );
  };
  const at = (start, focus) => {
    const member = new CrowdFigure({ ax: 0, az: 0, ph: 1.3, s: 1, walkSpeed: 1.3, steps: 0, yaw: 0, sway: 0 });
    member.stride = 1.3;
    pose(member, variant, 0, Object.assign(crowdMotion(), { t: 3, start, focus }), row);
    return { hips: placeOf(0).y, feet: [placeOf(15), placeOf(16)] };
  };
  for (const focus of [undefined, 'ready']) {
    const calm = at(0, focus),
      started = at(1, focus);
    assert.ok(calm.hips - started.hips > 0.05, 'the knees give');
    started.feet.forEach((foot, i) => assert.ok(foot.distanceTo(calm.feet[i]) < 0.012, 'the feet stay'));
  }
  assert.equal(at(1, 'fight').hips, at(0, 'fight').hips, 'one in the thick of a fight has no time for it');
});

test('the bones of a face turn about their own places in the head, however tall their wearer is', () => {
  const { buildBody, kit } = createFigureBuilder(),
    { assembleFigure } = createFigureAssembler({ material: () => new THREE.MeshBasicMaterial() }),
    socketsOf = h => {
      const look = { garb: 'tunic', fem: true, h },
        body = buildBody(look, 7, 1);
      return crowdRig(assembleFigure(look, 'human', { ...body, geo: geometryOf(body.parts) }, null)).sockets;
    },
    plain = socketsOf(1);
  for (const h of [0.9, 1.1])
    for (const [bone, at] of Object.entries(socketsOf(h)))
      at.forEach((v, k) => assert.ok(Math.abs(v - plain[bone][k]) < 1e-5, `${bone} at ${h}: ${at} for ${plain[bone]}`));
});
