'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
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
const {
  collectReverseImports,
  deterministicSample,
  readLastSample,
  resolveReachableFiles,
  sampleAuditByKit,
  writeLastSample,
} = require('./scene-audit-sample.cjs');
const { failedAuditResult, formatAuditRow, printAuditSummary } = require('./scene-audit-sheet.cjs');
const { TimedOut, within } = require('./scene-audit.cjs');

test('parseAuditArgs, beatTimes, stillName, and flag classifiers are deterministic', () => {
  assert.deepEqual(parseAuditArgs([]), {
    list: false,
    allowParallel: false,
    lands: [],
    only: [],
    beats: DEFAULT_BEATS,
    rows: 20,
    sample: 0,
    seed: 'default',
    avoid: [],
    lastSampleFile: '',
  });
  assert.deepEqual(
    parseAuditArgs(
      [
        '--lands=northland,coast',
        '--only=a,b',
        '--beats=0.8,0.2',
        '--rows=10',
        '--sample=3',
        '--seed=abc123',
        '--avoid=c,d',
        '--last-sample-file=/tmp/last',
        '--allow-parallel',
        '--list',
      ],
      {
        landAliases: { northland: 'north' },
      },
    ),
    {
      list: true,
      allowParallel: true,
      lands: ['north', 'coast'],
      only: ['a', 'b'],
      beats: [0.2, 0.8],
      rows: 10,
      sample: 3,
      seed: 'abc123',
      avoid: ['c', 'd'],
      lastSampleFile: '/tmp/last',
    },
  );
  assert.throws(() => parseAuditArgs(['--unknown=1']), /unknown option/);
  assert.throws(() => parseAuditArgs(['--only']), /wants a value/);
  assert.throws(() => parseAuditArgs(['--beats=0,1']), /between 0 and 1/);
  assert.throws(() => parseAuditArgs(['--sample=0']), /positive integer/);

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

test('sampleAuditByKit caps per changed kit, avoids last gate sample, and bounds multi-kit totals', t => {
  const catalog = Array.from({ length: 20 }, (_, i) => `scene_${String(i + 1).padStart(2, '0')}`);

  // Single changed kit with large pool: at most 3 scenes, deterministic for the same seed.
  const first = sampleAuditByKit({
    catalog,
    kitGroups: [{ kit: 'world/harbour', ids: catalog.slice(0, 10) }],
    perKit: 3,
    seed: 'commit-a',
  });
  assert.equal(first.mode, 'sampled');
  assert.equal(first.ids.length, 3);
  assert.deepEqual(
    first.ids,
    sampleAuditByKit({
      catalog,
      kitGroups: [{ kit: 'world/harbour', ids: catalog.slice(0, 10) }],
      perKit: 3,
      seed: 'commit-a',
    }).ids,
  );

  // Next gate with lastSample set: never repeats the previous sample (even with the same seed!).
  const second = sampleAuditByKit({
    catalog,
    kitGroups: [{ kit: 'world/harbour', ids: catalog.slice(0, 10) }],
    perKit: 3,
    seed: 'commit-a',
    lastSample: first.ids,
  });
  assert.equal(second.ids.length, 3);
  assert.equal(second.ids.filter(id => first.ids.includes(id)).length, 0, 'fresh pool >= 3 must have zero overlap with last gate sample');

  // Small pool (4 items, limit 3): cannot be disjoint from 3 avoided items, but still never repeats the exact set.
  const smallFirst = deterministicSample(catalog.slice(0, 4), 3, 's1', 'k', []);
  const smallSecond = deterministicSample(catalog.slice(0, 4), 3, 's1', 'k', smallFirst);
  assert.equal(smallSecond.length, 3);
  assert.notDeepEqual(smallSecond, smallFirst, 'small pool must swap in the unused item');

  // Overlapping kits reuse already-picked scenes; disjoint kits cap at maxTotal round-robin.
  const overlap = sampleAuditByKit({
    catalog,
    kitGroups: [
      { kit: 'kit-narrow', ids: catalog.slice(0, 3) },
      { kit: 'kit-broad', ids: catalog },
    ],
    perKit: 3,
    maxTotal: 9,
    seed: 's2',
  });
  assert.deepEqual(overlap.ids, catalog.slice(0, 3), 'broad kit must reuse the 3 scenes already picked by narrow kit');

  const multi = sampleAuditByKit({
    catalog,
    kitGroups: [
      { kit: 'k1', ids: catalog.slice(0, 5) },
      { kit: 'k2', ids: catalog.slice(5, 10) },
      { kit: 'k3', ids: catalog.slice(10, 15) },
      { kit: 'k4', ids: catalog.slice(15, 20) },
    ],
    perKit: 3,
    maxTotal: 8,
    seed: 's3',
  });
  assert.equal(multi.ids.length, 8);
  for (const entry of multi.kits) {
    assert.ok(entry.picked.length >= 2, `each kit must stay represented under maxTotal cap (${entry.kit})`);
    assert.ok(entry.picked.length <= 3, `each kit must stay <= perKit (${entry.kit})`);
  }

  // All candidates covered by lane's own run -> covered mode (empty ids).
  const covered = sampleAuditByKit({
    catalog,
    kitGroups: [{ kit: 'kit-one', ids: ['scene_01', 'scene_02'] }],
    exclude: ['scene_01', 'scene_02'],
  });
  assert.equal(covered.mode, 'covered');
  assert.deepEqual(covered.ids, []);

  // Round-trip state file and reverse import graph.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-audit-sample-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const stateFile = path.join(tmp, 'nested', 'last-sample');
  writeLastSample(stateFile, second.ids);
  assert.deepEqual(readLastSample(stateFile), second.ids);

  fs.mkdirSync(path.join(tmp, 'src', 'kits'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'src', 'kits', 'beam.js'), 'export const beam = 1;\n');
  fs.writeFileSync(path.join(tmp, 'src', 'hall.js'), "import { beam } from './kits/beam.js';\nexport const hall = beam;\n");
  fs.writeFileSync(path.join(tmp, 'src', 'registry.js'), "export const load = () => import('./hall.js');\n");
  const { importers } = collectReverseImports(path.join(tmp, 'src'));
  const reached = resolveReachableFiles(['kits/beam.js'], importers);
  assert.ok(reached.has('kits/beam.js'));
  assert.ok(reached.has('hall.js'));
  assert.ok(reached.has('registry.js'));
});
