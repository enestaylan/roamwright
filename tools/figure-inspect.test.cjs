'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  PERSON_LOOK_VIEWS,
  actorHomeInPage,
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
  standBesideWalkerInPage,
  waitActorHome,
  waitActorNearBuiltInPage,
} = require('./figure-inspect.cjs');

test('figure-inspect arg parsers decode CLI options and caller defaults', () => {
  assert.deepEqual(parsePersonLookArgs(['hero', 'scout', '0.5', '800', '600']), {
    name: 'hero',
    id: 'scout',
    hour: 0.5,
    width: 800,
    height: 600,
    address: '',
  });
  assert.equal(parsePersonLookArgs([], { defaultAddress: 'location/port' }).address, 'location/port');
  assert.equal(parsePersonLookArgs(['hero', 'scout', '0.5', '800', '600', 'location/hill']).address, 'location/hill');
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
    frames: 1,
    gap: 0.4,
  });
  const burst = parseCrowdLookArgs(['street', '', 'city', 'company1', '0.4', '4', '1280', '720', '', '9', '0.5']);
  assert.deepEqual([burst.member, burst.frames, burst.gap], ['company1', 9, 0.5]);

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

test('a character is looked for once their home is laid out, and what is wrong is said by name', async () => {
  const laid = new Map(),
    app = {
      actors: {
        guard: { def: { home: [{ in: 'cellar' }, { at: 'gate' }, { at: 'mill' }] } },
        ghost: { def: {} },
        cook: { def: { home: { in: 'cellar' } } },
      },
      findPlace: id => laid.get(id),
    };
  let waits = 0;
  const page = {
    evaluate: async (fn, arg) => fn(arg),
    async waitForTimeout() {
      if (++waits === 3) laid.set('gate', { id: 'gate', at: { x: 1, z: 2 } });
    },
  };
  globalThis.window = { APP: app };
  try {
    const wait = (id, timeout) => waitActorHome(page, { debug: 'APP', id }, 'location/port', timeout);
    await assert.rejects(wait('guard', 0), /guard lives at gate, which is not laid out at the address "location\/port"/);
    await assert.rejects(wait('nobody'), /no character nobody/);
    await assert.rejects(wait('ghost'), /ghost has no home at a place/);
    await assert.rejects(wait('cook'), /cook has no home at a place/);
    assert.equal(waits, 0);
    await wait('guard');
    assert.equal(waits, 3);
    assert.deepEqual(actorHomeInPage({ debug: 'APP', id: 'guard' }), { known: true, place: 'gate', laid: true });
  } finally {
    delete globalThis.window;
  }
});

test('figure-inspect in-page helpers talk strictly through window[debug]', () => {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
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
        return v;
      },
    },
  };
  const actorB = { kind: 'human', active: true, space: 'valley' };

  const inCompany = [1, 2].map(s => ({ ax: 0, az: 0, bx: 10, bz: 0, look: 3, group: 7, s, gx: 5, gz: 5, dir: 0 }));
  // how far the way the visitor looks (yaw 0 along -z, as the engine's player has it) lies toward (x, z), from 1 to -1
  const facing = (x, z) => {
    const dx = x - placed.x,
      dz = z - placed.z;
    return -(Math.sin(placed.yaw) * dx + Math.cos(placed.yaw) * dz) / Math.hypot(dx, dz);
  };

  globalThis.window = {
    APP: {
      THREE: { Vector3 },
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
      crowds: [{ kind: 'city', list: [{ ax: 0, az: 0, bx: 10, bz: 0, look: 2 }, ...inCompany] }],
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
    assert.deepEqual(posePersonViewInPage({ debug: 'APP', id: 'a', turn: 0, distance: 2.6, look: 0.55, hour: 0.4 }), { tall: 1.85 });

    const crowd = positionCrowdLookInPage({ debug: 'APP', kind: 'city', member: 0, hour: 0.5, metres: 4, fov: 40 });
    assert.deepEqual(crowd, { members: 3, crowd: 0, index: 0, group: [], at: [5, 0], looks: '2,3,3' });
    assert.ok(facing(5, 0) > 0.99, 'the visitor looks at the way');
    const together = positionCrowdLookInPage({ debug: 'APP', kind: 'city', member: 'company', hour: 0.5, metres: 4, fov: 40 });
    assert.deepEqual([together.index, together.group], [1, [1, 2]]);
    standBesideWalkerInPage({ debug: 'APP', crowd: 0, index: 1, metres: 4 });
    assert.ok(facing(5, 5) > 0.9 && Math.abs(placed.x - 5) === 4, 'and, from beside it, at the walker');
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
