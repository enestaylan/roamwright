'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  parseBearerLookArgs,
  parseHandLookArgs,
  parseSeatLookArgs,
  readBearerViewInPage,
  runSeatLook,
  setBearerViewInPage,
  setupBearerFollowInPage,
  setupHandFollowInPage,
  setupSeatFollowInPage,
} = require('./scene-detail.cjs');

test('scene-detail arg parsers decode hand, seat and bearer CLI options cleanly', () => {
  assert.deepEqual(parseHandLookArgs(['location/city', 'duel', '12', 'hero', 'grip', 'cam,palm', '0.5', '0.45', '0.6', 'left']), {
    address: 'location/city',
    sceneId: 'duel',
    at: 12,
    actorId: 'hero',
    name: 'grip',
    views: ['cam', 'palm'],
    singleCam: false,
    hour: '0.5',
    metres: 0.45,
    eased: '0.6',
    left: true,
  });
  assert.equal(parseHandLookArgs(['', 'duel', '5', 'hero', 'grip']).singleCam, true);

  assert.deepEqual(parseSeatLookArgs(['location/hall', 'council', '30', 'elder,scribe', 'chairs', 'side', '0.5', '2']), {
    address: 'location/hall',
    sceneId: 'council',
    at: 30,
    actors: ['elder', 'scribe'],
    name: 'chairs',
    views: ['side'],
    hour: '0.5',
    metres: 2,
  });
  assert.deepEqual(parseSeatLookArgs(['', 'council', '5', 'elder']).views, ['side', 'front', 'quarter']);
  assert.equal(parseSeatLookArgs(['', 'council', '5', 'elder', 'chairs', 'side', '', '']).metres, 3.2);

  assert.deepEqual(parseBearerLookArgs(['location/plain', 'battle', '8', 'std', 'm', '0.5', 'fist,mid', 'still']), {
    address: 'location/plain',
    sceneId: 'battle',
    at: 8,
    name: 'std',
    which: 'm',
    hour: '0.5',
    views: ['fist', 'mid'],
    still: 'still',
  });
});

test('hand, seat and bearer in-page helpers talk strictly through window[debug]', () => {
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      this.z = v.z;
      return this;
    }
    clone() {
      return new Vec3(this.x, this.y, this.z);
    }
    sub(v) {
      this.x -= v.x;
      this.y -= v.y;
      this.z -= v.z;
      return this;
    }
    normalize() {
      const l = Math.hypot(this.x, this.y, this.z) || 1;
      this.x /= l;
      this.y /= l;
      this.z /= l;
      return this;
    }
    addScaledVector(v, s) {
      this.x += v.x * s;
      this.y += v.y * s;
      this.z += v.z * s;
      return this;
    }
    transformDirection() {
      return this;
    }
  }

  const crowdMat = { visible: true };
  const crowdMesh = { name: 'Crowd guard near', material: crowdMat };
  const bearer = {
    look: 3,
    home: 0,
    fall: 0,
    lod: 2,
    mounted: false,
    role: 'ready',
    speed: 1.5,
    dir: 0,
    ax: 5,
    az: 8,
    slotX: 0,
    move: { x: 1 },
    held: { x: 5, y: 2, z: 8, floor: 1, frame: 10 },
  };
  const gripR = { r: 0.015, eased: 0.2, takes: 0.5 };
  const wrist = {
    matrixWorld: {},
    updateWorldMatrix() {},
    localToWorld(v) {
      v.x += 1;
      v.y += 1.2;
      v.z += 2;
      return v;
    },
  };

  globalThis.window = {
    APP: {
      director: { paused: false },
      env: { flow: true, time: 0.4, ovTarget: 0, override: -1 },
      state: { mode: 'scene', frame: 10 },
      space: { id: 'valley', ground: () => 1 },
      camera: {
        fov: 40,
        position: new Vec3(0, 1.5, 0),
        lookAt() {},
        updateProjectionMatrix() {},
        updateMatrixWorld() {},
      },
      actors: {
        hero: {
          handR: wrist,
          gripR,
          hi: { skeleton: { bones: new Array(54) }, geometry: { index: { count: 300 } } },
          def: { look: { item: 'sword' } },
          armed: true,
          nearBuilt: true,
        },
        elder: { x: 2, y: 0.3, z: -1, yaw: Math.PI / 2, pose: 'sit', seated: 0.96, seat: { y: 0.46, table: 0.78 }, mount: null },
        ghost: { x: 0, y: 0, z: 0, yaw: 0, pose: 'sit', seated: 1, seat: null, mount: {} },
      },
      crowds: [{ list: [bearer] }],
      scene: { traverse: fn => fn(crowdMesh) },
    },
  };
  const overlay = { hidden: false };
  globalThis.document = { getElementById: id => (id === 'scene' ? overlay : null) }; // the default hidden ids: 'perf', 'scene'
  try {
    const grip = setupHandFollowInPage({ debug: 'APP', actorId: 'hero', hour: '0.5', metres: 0.5, eased: '0.7', left: false });
    assert.equal(grip.bends, true);
    assert.equal(grip.eased, 0.7);
    assert.equal(grip.triangles, 100);
    assert.equal(globalThis.window.APP.camera.fov, 18);

    const summary = setupBearerFollowInPage({ debug: 'APP', which: '0', hour: '0.5', still: '1' });
    assert.equal(summary.look, 3);
    assert.equal(bearer.move, null);
    setBearerViewInPage({ debug: 'APP', view: 'bare' });
    assert.equal(globalThis.window.__view, 'down');
    assert.equal(crowdMat.visible, false);
    const info = readBearerViewInPage({ debug: 'APP' });
    assert.equal(info.frame, true);
    assert.equal(info.space, 'valley');

    const seats = setupSeatFollowInPage({ debug: 'APP', actors: ['elder', 'nobody', 'ghost'], hour: '', metres: 2.6 });
    assert.deepEqual(seats, [
      { actor: 'elder', pose: 'sit', seated: 0.96, seat: { y: 0.46, table: 0.78 }, mounted: false },
      { actor: 'nobody', missing: true },
      { actor: 'ghost', pose: 'sit', seated: 1, seat: null, mounted: true },
    ]);
    assert.equal(globalThis.window.__seat, 'elder');
    assert.equal(globalThis.window.__view, 'side');
    assert.equal(overlay.hidden, true);
    assert.equal(globalThis.window.APP.camera.fov, 34);
    // the side view stands 2.6 m across the sitter's facing (they face +x), on their left, 0.85 m over their ground
    const eye = globalThis.window.APP.camera.position;
    assert.ok(Math.abs(eye.x - 2) < 1e-9 && Math.abs(eye.y - 1.15) < 1e-9 && Math.abs(eye.z + 3.6) < 1e-9);
    assert.equal(typeof runSeatLook, 'function');
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});
