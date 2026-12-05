'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  PERSON_LOOK_VIEWS,
  aimHeadCameraInPage,
  focusPointForActorInPage,
  headCameraFov,
  locateActorHomeInPage,
  parseCrowdLookArgs,
  parseHeadSheetArgs,
  parsePersonLookArgs,
  placeHeadActorInPage,
  posePersonViewInPage,
  positionCrowdLookInPage,
  waitActorNearBuiltInPage,
} = require('./figure-inspect.cjs');

test('figure-inspect arg parsers decode CLI options and caller defaults', () => {
  assert.deepEqual(parsePersonLookArgs(['hero', 'scout', '0.5', '800', '600']), {
    name: 'hero',
    id: 'scout',
    hour: 0.5,
    width: 800,
    height: 600,
  });
  assert.equal(parsePersonLookArgs([], { defaultId: 'guide' }).id, 'guide');
  assert.equal(PERSON_LOOK_VIEWS.length, 5);

  assert.deepEqual(parseCrowdLookArgs(['street', 'location/port', 'city', '3', '0.4', '5', '960', '540', '42']), {
    name: 'street',
    address: 'location/port',
    kind: 'city',
    member: 3,
    hour: 0.4,
    metres: 5,
    width: 960,
    height: 540,
    fov: 42,
  });

  const head = parseHeadSheetArgs(
    ['sheet', '', 'a,b', '0.45', '0.9', '20', 'sky', '', 'cell=280;view=0.12;pose=talk;frames=5;expr=[1,0,0,0];cols=3;beside=c'],
    { defaultIds: 'fallback' },
  );
  assert.deepEqual(head.ids, ['a', 'b']);
  assert.equal(head.cell, 280);
  assert.equal(head.view, 0.12);
  assert.equal(head.pose, 'talk');
  assert.deepEqual(head.expr, [1, 0, 0, 0]);
  assert.equal(head.frames, 5);
  assert.equal(head.cols, 3);
  assert.equal(head.beside, 'c');
  assert.ok(Math.abs(headCameraFov(0.2, 1.0, 0.9) - 25.0576) < 0.01);
});

test('figure-inspect in-page helpers talk strictly through window[debug]', () => {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
  }
  class Box3 {
    setFromObject() {
      this.min = { y: 1 };
      this.max = { y: 2.8 };
      return this;
    }
  }
  let placed = null;
  const camPos = {
    x: 0,
    y: 0,
    z: 0,
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
    },
  };
  const actorA = {
    kind: 'human',
    built: true,
    nearBuilt: true,
    active: false,
    space: 'valley',
    def: { home: { at: 'square', d: [2, -3] } },
    group: { position: { x: 12, y: 1, z: 7 }, rotation: { y: 0 }, scale: { y: 1.05 } },
    hi: { visible: true },
    head: {
      updateWorldMatrix() {},
      localToWorld(v) {
        v.x += 12;
        v.y += 2.6;
        v.z += 7;
      },
    },
  };
  const actorB = { kind: 'human', active: true, space: 'valley' };

  globalThis.window = {
    APP: {
      THREE: { Vector3, Box3 },
      findPlace(id) {
        return id === 'square' ? { id, at: { x: 10, z: 10 } } : undefined;
      },
      space: { id: 'valley', ground: () => 1 },
      terrainHeight: () => 2,
      player: { pos: { x: 12, z: 7 } },
      state: { mode: 'play', fly: true, baseFov: 50 },
      env: { flow: true, time: 0.5 },
      camera: {
        fov: 50,
        position: camPos,
        lookAt() {},
        updateProjectionMatrix() {},
        updateMatrixWorld() {},
      },
      actors: { a: actorA, b: actorB },
      crowds: [{ kind: 'city', list: [{ ax: 0, az: 0, bx: 10, bz: 0, look: 2 }] }],
      holdQuality() {},
      setFly(f) {
        this.state.fly = f;
      },
      placePlayer(x, z, yaw) {
        placed = { x, z, yaw };
      },
    },
  };
  try {
    assert.deepEqual(locateActorHomeInPage({ debug: 'APP', id: 'a' }), { x: 12, z: 7 });
    assert.deepEqual(placed, { x: 18, z: 13, yaw: 0 });
    focusPointForActorInPage({ debug: 'APP', x: 12, z: 7 });
    assert.equal(waitActorNearBuiltInPage({ debug: 'APP', id: 'a' }), true);
    assert.deepEqual(posePersonViewInPage({ debug: 'APP', id: 'a', turn: 0, distance: 2.6, look: 0.55, hour: 0.4 }), { tall: 1.8 });

    const crowd = positionCrowdLookInPage({ debug: 'APP', kind: 'city', member: 0, hour: 0.5, metres: 4, fov: 40 });
    assert.deepEqual(crowd, { members: 1, at: [5, 0], looks: '2' });
    assert.equal(globalThis.window.APP.state.fly, false);
    assert.equal(globalThis.window.APP.camera.fov, 40);

    assert.equal(
      placeHeadActorInPage({ debug: 'APP', id: 'a', time: 0.4, where: 'sky', pose: 'talk', expr: [1, 0, 0, 0], beside: 'b' }),
      'ok',
    );
    assert.equal(actorA.fixY, 42);
    assert.equal(actorB.active, true);
    const desc = aimHeadCameraInPage({ debug: 'APP', id: 'a', dist: 0.9, angle: 20, view: 0.2, aim: [0, 0.12, 0.03] });
    assert.match(desc, /^human h 1\.05 head at 2\.72 near$/);
  } finally {
    delete globalThis.window;
  }
});
