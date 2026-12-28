'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { SAMPLE, createMovementSampler } = require('./movement-sample.cjs');

const DT = 1 / 30,
  SCREEN = { width: 1280, height: 720 };
const at = (x, y, z) => ({ matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1] } });

// A camera at (0, 1.6, `z`) that looks along -z through a lens whose picture is as high as the way to it, times 1.11.
function camera(z = 5) {
  const camera = {
    projectionMatrix: { elements: [1.0125, 0, 0, 0, 0, 1.8, 0, 0, 0, 0, -1, -1, 0, 0, -0.1, 0] },
    updateMatrixWorld() {},
    to(z) {
      camera.matrixWorld = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.6, z, 1] };
      camera.matrixWorldInverse = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1.6, -z, 1] };
    },
  };
  camera.to(z);
  return camera;
}
const actor = (id, x, over) => ({ id, active: true, inScene: true, x, y: 0, z: 0, height: 1.8, pose: 'idle', fixY: null, group: { visible: true, updateWorldMatrix() {} }, root: at(x, 0, 0), chest: at(x, 1.35, 0), head: at(x, 1.6, 0), footL: at(x + 0.1, 0.08, 0), ...over }); // prettier-ignore
const page = (actors, over) => ({
  camera: camera(),
  actors: Object.fromEntries(actors.map(one => [one.id, one])),
  space: { id: 'yard', ground: x => (x > 1 ? 0.5 : 0) },
  director: { ev: { id: 'duel' } },
  ...over,
});
const sampler = (app, options) => createMovementSampler(app, { screen: SCREEN, ...options });

test('a body in the picture is read with its joints, its ground, its height and its face on the screen', () => {
  const frame = sampler(page([actor('guard', 0), actor('smith', 1.5)]), { caption: () => [1, 2, 3, 4] })(2, DT);
  assert.deepEqual([frame.t, frame.dt, frame.cut, frame.people, frame.caption], [2, DT, false, 2, [1, 2, 3, 4]]);
  const [guard, smith] = frame.bodies;
  assert.deepEqual(guard.joints.head, [0, 1.6, 0]);
  assert.deepEqual(guard.joints.gaze, [0, 1.6, 0.1]);
  assert.ok(Math.abs(guard.tall - (1.8 * 1.8 * 720) / 2 / 5) < 1e-6);
  assert.ok(Math.abs(guard.face[0] - 640) < 1e-6 && guard.face[1] < 360 && guard.face[1] > 330);
  const away = at(0, 1.6, 0);
  away.matrixWorld.elements[10] = -1;
  assert.equal(sampler(page([actor('guard', 0, { head: away })]))(0, DT).bodies[0].face, null, 'a head seen from behind');
  assert.deepEqual([guard.ground.footL, smith.ground.footL], [0, 0.5]);
  assert.deepEqual([guard.loose, guard.upright, guard.living], [true, true, true]);
});

test('one behind the camera, out of the picture, too far, hidden or not of the film is left out', () => {
  const out = [
    actor('behind', 0, { root: at(0, 0, 9), chest: at(0, 1.35, 9), head: at(0, 1.6, 9) }),
    actor('beside', 30),
    actor('hidden', 0, { group: { visible: false, updateWorldMatrix() {} } }),
    actor('elsewhere', 0, { inScene: false }),
    actor('away', 0, { active: false }),
    actor('far', 0, { z: -SAMPLE.far - 10 }),
  ];
  assert.equal(sampler(page(out))(0, DT).people, 0);
});

test('one too far to be judged is still in the picture where a long lens shows them large enough', () => {
  const app = page([actor('rider', 0, { z: -SAMPLE.far - 10 })]);
  app.camera.projectionMatrix.elements[5] = 8; // a lens four times as long
  const frame = sampler(app)(0, DT);
  assert.deepEqual([frame.people, frame.bodies.length], [1, 0]);
});

test('who is carried, ridden, seated, down or dead is told, with whom he is held to', () => {
  const read = over => sampler(page([actor('guard', 0, over)]))(0, DT).bodies[0];
  assert.equal(read({ mount: { id: 'horse' } }).loose, false);
  assert.deepEqual(read({ link: { host: 'smith' } }).with, ['smith']);
  assert.equal(read({ fixY: 3, move: { ride: true } }).loose, false);
  assert.equal(read({ fixY: 3, aboard: true }).loose, false);
  assert.equal(read({ pose: 'kneel' }).upright, false);
  assert.deepEqual([read({ strikeTime: 0 }).fights, read({ pose: 'strike', strikeTime: 0.4 }).fights], [false, true], 'a cut at nobody');
  assert.equal(read({ rig: { settled: 0 } }).upright, false, 'a swarm has no trunk for another to be in');
  assert.deepEqual([read({ pose: 'dead' }).living, read({ unconscious: true }).upright], [false, false]);
  assert.equal(sampler(page([actor('guard', 0, { pose: 'swim' })]), { down: ['swim'] })(0, DT).bodies[0].upright, false);
});

test('a camera that is elsewhere in a frame has cut; one that goes fast has not', () => {
  const app = page([actor('guard', 0)]),
    read = sampler(app);
  assert.equal(read(0, DT).cut, false);
  app.camera.to(5.5);
  assert.equal(read(DT, DT).cut, false);
  app.camera.to(9);
  assert.equal(read(2 * DT, DT).cut, true);
});

test('a crowd’s members near the camera are bodies, those further off are only people, those gone in are neither', () => {
  const list = [{ gx: 0, gz: 0 }, { ax: 0, az: -40 }, { gx: 1, gz: 0, out: 0 }, { gx: 0, gz: 0, home: -1 }]; // prettier-ignore
  const crowds = [{ kind: 'market', space: 'yard', list }, { space: 'cellar', list }]; // prettier-ignore
  const frame = sampler(page([], { crowds }))(0, DT);
  assert.equal(frame.people, 2);
  assert.deepEqual(
    frame.bodies.map(body => [body.id, body.tall]),
    [['market 0', 0]],
  );
});

test('one held at a height stands on a level floor there, but not while the height changes', () => {
  const guard = actor('guard', 0, { fixY: 0.1 }),
    read = sampler(page([guard]));
  const first = read(0, DT).bodies[0];
  assert.deepEqual([first.loose, first.ground.footL], [true, 0.1]);
  guard.fixY = 0.2;
  assert.equal(read(DT, DT).bodies[0].loose, false);
  assert.equal(read(2 * DT, DT).bodies[0].loose, true);
});

test('a place’s own people are read from the whole list, those of another space left out', () => {
  const actorList = [actor('guard', 0, { space: 'yard' }), actor('guard', 0.8, { space: 'cellar' }), actor('smith', 1.5)];
  const frame = sampler(page([], { actorList, director: {} }))(0, DT);
  assert.deepEqual(frame.bodies.map(body => body.id), ['guard', 'smith']); // prettier-ignore
});

test('an animal on four legs is read by its rig’s bones, a rider’s mount beside its rider', () => {
  const legs = [0, 1, 2, 3].map(k => ({ bone: 4 * k + 1, fx: k % 2 ? 0.2 : -0.2, fz: k < 2 ? 0.6 : -0.6 })),
    joints = [[0, 1.2, 0]],
    bones = [at(0, 1.2, 0)];
  for (const { bone, fx, fz } of legs)
    for (let n = 0; n < 4; n++) {
      joints[bone + n] = [fx, 1.1 - n * 0.35, fz];
      bones[bone + n] = at(fx, 1.1 - n * 0.35, fz);
    }
  const rig = { leg: 1.1, legs, joints, bones },
    wolf = actor('wolf', 0, { rig }),
    { beasts, bodies } = sampler(page([wolf, actor('guard', 0, { mount: { H: { rig } } })]))(0, DT);
  assert.deepEqual([beasts.map(beast => beast.id), bodies.length], [['wolf', "guard's mount"], 2]);
  const [{ leg, legs: read, loose, living }] = beasts;
  assert.deepEqual([leg, loose, living, read.length], [1.1, true, true, 4]);
  read[3].places[4].forEach((v, i) => assert.ok(Math.abs(v - [0.2, 0, -0.6][i]) < 1e-9, 'its sole')); // the foot's joint is 0.05 m up
  assert.equal(read[0].ground, 0);
  assert.deepEqual(sampler(page([actor('guard', 0)]))(0, DT).beasts, []);
});
