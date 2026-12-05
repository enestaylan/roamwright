'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { computeCenterDiffShare, findClearingBushInPage, parseScrubClearArgs, poseScrubShotInPage } = require('./scrub-clear.cjs');

test('parseScrubClearArgs and computeCenterDiffShare measure center-frame pixel change', () => {
  assert.deepEqual(parseScrubClearArgs(['coast']), { land: 'coast' });
  assert.deepEqual(parseScrubClearArgs([]), { land: '' });

  const w = 10,
    h = 10;
  const a = new Uint8Array(w * h * 4);
  const b = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    a[i * 4] = 80;
    a[i * 4 + 1] = 100;
    a[i * 4 + 2] = 60;
    a[i * 4 + 3] = 255;
    b[i * 4] = i % 2 === 0 ? 110 : 80;
    b[i * 4 + 1] = i % 2 === 0 ? 115 : 100;
    b[i * 4 + 2] = 60;
    b[i * 4 + 3] = 255;
  }
  assert.equal(computeCenterDiffShare(a, b, w, h, 36), 0.5);
});

test('scrub-clear in-page helpers locate clearing bushes and press discs via window[debug]', () => {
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
    setFromMatrixPosition(m) {
      [this.x, this.y, this.z] = m.p;
      return this;
    }
    applyMatrix4() {
      return this;
    }
  }
  class Matrix4 {
    constructor() {
      this.p = [0, 0, 0];
    }
  }
  const discs = [
    {
      x: 0,
      z: 0,
      r: 0,
      set(x, z, r) {
        this.x = x;
        this.z = z;
        this.r = r;
      },
    },
  ];
  let pressedCount = -1;
  const bushMesh = {
    isInstancedMesh: true,
    count: 3,
    material: { customProgramCacheKey: () => 'bush-cleared-in-discs' },
    geometry: { attributes: { position: { count: 400 } } },
    matrixWorld: {},
    getMatrixAt(i, m) {
      m.p = [20 + i, 1, 0];
    },
  };
  globalThis.window = {
    APP: {
      THREE: { Matrix4 },
      env: { flow: true, time: 0.4 },
      state: { mode: 'play' },
      camera: { position: new Vec3(0, 1.5, 0), lookAt() {} },
      scene: { traverse: fn => fn(bushMesh) },
      holdQuality() {},
      placePlayer() {},
      pressGrass(n) {
        pressedCount = n;
        return discs;
      },
    },
  };
  try {
    const bush = findClearingBushInPage({ debug: 'APP' });
    assert.ok(bush && bush.x === 20);
    poseScrubShotInPage({ debug: 'APP', bush, pressed: true, radius: 1.6 });
    assert.equal(pressedCount, 1);
    assert.equal(discs[0].r, 1.6);
  } finally {
    delete globalThis.window;
  }
});
