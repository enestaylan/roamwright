'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  frameBeastView,
  locateHerdBeastInPage,
  parseBeastsNearArgs,
  poseCameraAndDrawInPage,
  sceneShowTimeInPage,
  settleActorInPage,
} = require('./beasts-near.cjs');

test('parseBeastsNearArgs parses kinds, scene beat options, and flags cleanly', () => {
  const parsed = parseBeastsNearArgs([
    'wolf',
    'dog',
    '--scene',
    'chase',
    '--at',
    '14.5',
    '--actor=lead',
    '--hour=0.38',
    '--prefix=before',
    '--width=1000',
    '--height=750',
    '--views=side,front',
    '--sheet',
  ]);
  assert.deepEqual(parsed.kinds, ['wolf', 'dog']);
  assert.equal(parsed.scene, 'chase');
  assert.equal(parsed.at, 14.5);
  assert.equal(parsed.actor, 'lead');
  assert.equal(parsed.hour, 0.38);
  assert.equal(parsed.hourExplicit, true);
  assert.equal(parsed.prefix, 'before');
  assert.equal(parsed.width, 1000);
  assert.equal(parsed.height, 750);
  assert.deepEqual(parsed.views, ['side', 'front']);
  assert.equal(parsed.sheet, true);
  assert.throws(() => parseBeastsNearArgs(['--bogus']), /Unknown option/);
  assert.throws(() => parseBeastsNearArgs(['--scene']), /Missing value/);
});

test('frameBeastView places eye-height side, front, and three-quarter cameras on the sunlit side', () => {
  const target = { origin: [10, 0, 20], minY: 0, height: 0.9, length: 1.2, yaw: 0, head: [10, 0.72, 20.4], headFocus: true };
  const sunRight = [0.8, 0.5, 0.2];
  const sunLeft = [-0.8, 0.5, 0.2];

  const sideR = frameBeastView(target, 'side', sunRight);
  const sideL = frameBeastView(target, 'side', sunLeft);
  assert.ok(sideR.pos[0] > target.origin[0] + 0.5, 'side view picks +x when sun is on +x');
  assert.ok(sideL.pos[0] < target.origin[0] - 0.5, 'side view flips to -x when sun is on -x');
  assert.ok(Math.abs(sideR.pos[1] - sideR.aim[1]) < 0.1, 'side view stays at eye height');

  const front = frameBeastView(target, 'front', sunRight);
  assert.ok(front.pos[2] > target.head[2] + 0.5, 'front view stands ahead of the nose');

  const three = frameBeastView(target, 'three', sunRight);
  assert.ok(
    three.pos[0] > target.head[0] + 0.3 && three.pos[2] > target.head[2] + 0.3,
    'three-quarter view stands ahead and to the sunlit side',
  );
});

test('locateHerdBeastInPage and poseCameraAndDrawInPage talk strictly through window[debug]', () => {
  let placed = null;
  let drawn = 0;
  const camera = {
    fov: 50,
    position: {
      x: 0,
      y: 0,
      z: 0,
      set(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
      },
    },
    lookAt() {},
    updateProjectionMatrix() {},
    updateMatrixWorld() {},
  };
  const env = { flow: true, time: 0.9 },
    grazing = { gx: 60, gz: 90 };
  globalThis.window = {
    APP: {
      env,
      // the herd's round: at the asked hour the beast stands elsewhere than where the page had it
      step() {
        if (env.time === 0.42) Object.assign(grazing, { gx: 6, gz: 9 });
      },
      space: { id: 'valley', ground: () => 2 },
      state: { fly: false, mode: 'play' },
      camera,
      crowds: [
        { space: 'valley', cx: 5, cz: 8, beasts: { input: { build: 'dog', coat: 'streetDog' } }, list: [grazing] },
        { space: 'other', cx: 0, cz: 0, beasts: { input: { build: 'dog', coat: 'streetDog' } }, list: [{ gx: 0, gz: 0 }] },
      ],
      placePlayer(x, z, yaw) {
        placed = { x, z, yaw };
      },
      draw() {
        drawn++;
      },
    },
  };
  try {
    const found = locateHerdBeastInPage({ debug: 'APP', build: 'dog', coat: 'streetDog', hour: 0.42 });
    assert.deepEqual(found, { crowdIndex: 0, memberIndex: 0, x: 6, z: 9, total: 1 }, 'where it stands at the hour of the picture');
    assert.equal(env.flow, false, 'the hour stands still');
    assert.ok(placed && Math.hypot(placed.x - 6, placed.z - 9) > 2);

    poseCameraAndDrawInPage({ debug: 'APP', pos: [1, 2, 3], aim: [0, 1, 0], fov: 34 });
    assert.equal(camera.fov, 34);
    assert.equal(drawn, 2);
  } finally {
    delete globalThis.window;
  }
});

test('a scene actor not shown yet is refused, with the second its script shows it', () => {
  const debug = 'BEASTS_TEST';
  globalThis.window = {
    [debug]: {
      actors: { hound: { group: {}, active: false } },
      director: {
        ev: {
          id: 'hunt',
          script: [
            [0, 'hour', 6],
            [12.5, 'show', 'hound'],
            [14, 'show', 'crow'],
          ],
        },
      },
    },
  };
  try {
    assert.deepEqual(settleActorInPage({ debug, actorId: 'hound', hour: null }), { hidden: true });
    assert.equal(sceneShowTimeInPage({ debug, actorId: 'hound' }), 12.5);
    assert.equal(sceneShowTimeInPage({ debug, actorId: 'wolf' }), null);
  } finally {
    delete globalThis.window;
  }
});
