'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  DEFAULT_BEATS,
  FAILED,
  NO_CAST_DRAWN,
  NO_CAST_PIXELS,
  PAGE_ERROR,
  beatTimes,
  beginBeatInPage,
  endBeatInPage,
  flagsOfBeat,
  flagsOfScene,
  parseAuditArgs,
  stillName,
} = require('./scene-audit-beat.cjs');
const { failedAuditResult, formatAuditRow, printAuditSummary } = require('./scene-audit-sheet.cjs');
const { TimedOut, within } = require('./scene-audit.cjs');

test('parseAuditArgs, beatTimes, stillName, and flag classifiers are deterministic', () => {
  assert.deepEqual(parseAuditArgs([]), {
    list: false,
    lands: [],
    only: [],
    beats: DEFAULT_BEATS,
    rows: 20,
  });
  assert.deepEqual(
    parseAuditArgs(['--lands=northland,coast', '--only=a,b', '--beats=0.8,0.2', '--rows=10', '--list'], {
      landAliases: { northland: 'north' },
    }),
    { list: true, lands: ['north', 'coast'], only: ['a', 'b'], beats: [0.2, 0.8], rows: 10 },
  );
  assert.throws(() => parseAuditArgs(['--unknown=1']), /unknown option/);
  assert.throws(() => parseAuditArgs(['--only']), /wants a value/);
  assert.throws(() => parseAuditArgs(['--beats=0,1']), /between 0 and 1/);

  assert.deepEqual(beatTimes(60, [0.1, 0.35, 0.6, 0.85]), [6, 21, 36, 51]);
  assert.equal(stillName('harbour', 12.5), 'harbour-12_5.jpg');

  assert.deepEqual(flagsOfBeat({ active: 2, onScreen: 2, tris: 1000, px: 400, noise: 10 }), []);
  assert.deepEqual(flagsOfBeat({ active: 2, onScreen: 0, tris: 1000, px: 400, noise: 10 }), [NO_CAST_DRAWN]);
  assert.deepEqual(flagsOfBeat({ active: 2, onScreen: 2, tris: 1000, px: 20, noise: 10 }), [NO_CAST_PIXELS]);
  assert.deepEqual(flagsOfScene(failedAuditResult({ id: 'x', land: 'north', space: 'north', dur: 10, title: 'X' }, 'boom')), [FAILED]);
  assert.deepEqual(
    flagsOfScene({
      status: 'ok',
      beats: [{ active: 1, onScreen: 1, tris: 100, px: 500, noise: 0 }],
      problems: [{ kind: 'error', text: 'bad' }],
    }),
    [PAGE_ERROR],
  );
});

test('beginBeatInPage and endBeatInPage measure cast visibility, triangles, and pixel deltas', () => {
  const prevWindow = global.window;
  try {
    let castVisible = true;
    const width = 4;
    const height = 40;
    class Vec3 {
      constructor(x = 0, y = 0, z = 0) {
        this.x = x;
        this.y = y;
        this.z = z;
      }
      copy(v) {
        this.x = v.x;
        this.y = v.y;
        this.z = v.z;
        return this;
      }
      setY(y) {
        this.y = y;
        return this;
      }
      applyMatrix4() {
        this.z = -5;
        return this;
      }
      project() {
        this.x = 0;
        this.y = 0;
        this.z = 0.2;
        return this;
      }
      distanceTo() {
        return 5;
      }
    }
    class Mat4 {
      copy() {
        return this;
      }
      invert() {
        return this;
      }
      multiplyMatrices() {
        return this;
      }
    }
    class Frustum {
      setFromProjectionMatrix() {
        return this;
      }
      intersectsObject() {
        return true;
      }
    }
    const group = {
      visible: true,
      parent: null,
      getWorldPosition: out => out.copy({ x: 0, y: 0, z: -5 }),
      traverse: fn => {
        fn({ isMesh: true, geometry: {}, layers: { test: () => true }, visible: group.visible, parent: null, frustumCulled: true });
      },
    };
    const app = {
      THREE: { Vector3: Vec3, Matrix4: Mat4, Frustum },
      state: { mode: 'scene', measuring: false },
      frameStats: { fps: 60 },
      director: { t: 12.5, ready: true, ending: false, ev: { cast: { hero: {} } } },
      actors: { hero: { active: true, height: 1.8, group } },
      camera: {
        fov: 50,
        position: new Vec3(0, 1.6, 0),
        layers: {},
        matrixWorld: new Mat4(),
        matrixWorldInverse: new Mat4(),
        projectionMatrix: new Mat4(),
        updateMatrixWorld() {},
      },
      renderer: {
        shadowMap: { autoUpdate: true },
        info: { render: { triangles: 500 } },
        getContext: () => ({
          drawingBufferWidth: width,
          drawingBufferHeight: height,
          RGBA: 0,
          UNSIGNED_BYTE: 0,
          readPixels: (_x, _y, _w, _h, _f, _t, buf) => {
            buf.fill(castVisible ? 180 : 40);
          },
        }),
      },
      draw() {
        castVisible = group.visible;
        app.renderer.info.render.triangles = group.visible ? 500 : 200;
      },
    };
    global.window = { WORLD: app };

    const open = beginBeatInPage({ debug: 'WORLD', token: 7, lensCycle: 2 });
    assert.equal(open.active, 1);
    assert.equal(open.shown, 1);
    assert.equal(open.onScreen, 1);
    assert.equal(open.submitted, 1);
    assert.equal(global.window.__sceneAuditHold, 7);

    const closed = endBeatInPage({ debug: 'WORLD', hiddenFrames: 2, pixelDelta: 20 });
    assert.equal(closed.tris, 300);
    assert.equal(closed.px, width * height);
    assert.equal(closed.noise, 0);
    assert.equal(group.visible, true);
    assert.equal(app.renderer.shadowMap.autoUpdate, true);
  } finally {
    global.window = prevWindow;
  }
});

test('formatAuditRow, printAuditSummary, and within handle results and timeouts', async () => {
  const row = formatAuditRow(
    {
      id: 'harbour',
      land: 'coast',
      dur: 45,
      status: 'ok',
      beats: [{ t: 9, active: 2, shown: 2, onScreen: 2, tris: 4000, fps: 60, px: 1200, flags: [] }],
      problems: [],
      flags: [],
    },
    3.2,
  );
  assert.match(row, /harbour/);
  assert.match(row, /2\/2\/4000 60fps px1200/);

  const lines = [];
  printAuditSummary(
    {
      lands: ['coast'],
      sheets: ['/tmp/audit-coast.jpg'],
      scenes: [failedAuditResult({ id: 'broken', land: 'coast', space: 'coast', dur: 30, title: 'Broken' }, 'timeout')],
      wall: 0.2,
    },
    '/tmp',
    line => lines.push(line),
  );
  assert.ok(lines.some(l => l.includes('FAILED: 1 scenes')));
  await assert.rejects(() => within(10, 'slow op', new Promise(() => {})), TimedOut);
});
