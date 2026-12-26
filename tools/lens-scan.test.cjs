'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const lensClear = require('./lens-clear.cjs');
const { createLensSampler, invertMatrix4, isIgnoredMesh, transformBox } = require('./lens-sample.cjs');
const { causeOf, createLensReasons } = require('./lens-why.cjs');
const { formatLensMarkdown, parseLensScanArgs, runLensLook } = require('./lens-scan.cjs');

const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const translate = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

function fakeCamera(z = 5) {
  return {
    fov: 48,
    aspect: 16 / 9,
    layers: { test: () => true },
    matrixWorld: { elements: translate(0, 1.6, z) },
    matrixWorldInverse: { elements: translate(0, -1.6, -z) },
    projectionMatrix: { elements: [1.0125, 0, 0, 0, 0, 1.8, 0, 0, 0, 0, -1, -1, 0, 0, -0.1, 0] },
    updateMatrixWorld() {},
  };
}

function boxMeshObj(name, x0, y0, z0, x1, y1, z1) {
  const faces = [
    [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    [
      [x1, y0, z0],
      [x0, y0, z0],
      [x0, y1, z0],
      [x1, y1, z0],
    ],
    [
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
    ],
    [
      [x1, y0, z1],
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
    ],
  ];
  const verts = [];
  for (const [a, b, c, d] of faces) verts.push(...a, ...b, ...c, ...a, ...c, ...d);
  return {
    isMesh: true,
    visible: true,
    name,
    layers: { test: () => true },
    matrixWorld: { elements: identity() },
    material: { depthWrite: true, depthTest: true, visible: true },
    geometry: {
      attributes: { position: { array: new Float32Array(verts), itemSize: 3, count: verts.length / 3 } },
      boundingBox: { min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } },
    },
    children: [],
  };
}

test('lens-sample reads live meshes and actors, ignoring sky/decals and catching a wall before a speaker', () => {
  const wall = boxMeshObj('courtyard wall', -2, 0, 2.3, 2, 4, 2.6);
  const decal = { ...boxMeshObj('stain', -2, 0, 2, 2, 4, 2.2), material: { depthWrite: false, visible: true } };
  const grass = { ...boxMeshObj('grass', -2, 0, 2, 2, 4, 2.2), geometry: { attributes: { aPlant: {} } } };
  const cam = fakeCamera(5);
  assert.equal(isIgnoredMesh(decal, cam), true);
  assert.equal(isIgnoredMesh(grass, cam), true);
  assert.equal(isIgnoredMesh(wall, cam), false);

  const actor = {
    id: 'herald',
    active: true,
    inScene: true,
    space: 'yard',
    pose: 'talk',
    x: 0,
    y: 0,
    z: 0,
    height: 1.8,
    group: { visible: true, updateWorldMatrix() {} },
    head: { matrixWorld: { elements: translate(0, 1.56, 0) } },
    chest: { matrixWorld: { elements: translate(0, 1.32, 0) } },
    pelvis: { matrixWorld: { elements: translate(0, 0.92, 0) } },
    root: { matrixWorld: { elements: translate(0, 0, 0) } },
  };
  const app = {
    camera: cam,
    scene: { visible: true, updateMatrixWorld() {}, children: [wall, decal, grass] },
    director: { ev: { id: 'parley' }, l: { x: 0, y: 1.5, z: 0 } },
    space: { id: 'yard', ground: () => 0 },
    actorList: [actor],
    crowds: [],
  };
  const sample = createLensSampler(app, lensClear);
  const frame = sample(1.0, 0.1, 'parley');
  assert.equal(frame.film, 'parley');
  const headHit = frame.lens.hits.find(h => h.targetKind === 'head' && h.targetId === 'herald');
  assert.ok(headHit, 'wall between camera and talking actor must be detected');
  assert.match(headHit.blocker, /courtyard wall/);
  assert.equal(headHit.faceCover, 1);

  // Near enough that the upper edge of the picture is under the face: a head cut off is a hit though nothing stands before it.
  const giant = { ...actor, id: 'giant', pose: 'stand', head: { matrixWorld: { elements: translate(0, 2.6, 3.4) } } };
  giant.chest = { matrixWorld: { elements: translate(0, 1.9, 3.4) } };
  app.actorList = [giant];
  const cut = sample(1.0, 0.1, 'parley').lens.hits.find(h => h.targetId === 'giant');
  assert.equal(cut?.blocker, 'edge of the picture');
  giant.head = { matrixWorld: { elements: translate(0, 2.2, 3.4) } };
  assert.ok(!sample(1.0, 0.1, 'parley').lens.hits.some(h => h.blockerKind === 'edge'));
  app.actorList = [actor];

  // Explicit 'framed' shots in the script are intentional and skipped by the sampler.
  app.director.ev.cam = [
    [0, 0, 1.6, 5, 0, 1.5, 0, 1, 48, 'framed'],
    [3, 0, 1.6, 5, 0, 1.5, 0, 1, 48],
  ];
  assert.equal(sample(1.0, 0.1, 'parley').lens.hits.length, 0);
  assert.ok(sample(3.5, 0.1, 'parley').lens.hits.length > 0);
});

test('matrix inversion, box transform, CLI parsing and Markdown ranking behave as expected', () => {
  const m = translate(3, -2, 7);
  const inv = invertMatrix4(m);
  assert.deepEqual([inv[12], inv[13], inv[14]], [-3, 2, -7]);
  const out = new Float64Array(6);
  transformBox([-1, 0, -1, 1, 2, 1], m, out);
  assert.deepEqual([...out], [2, -2, 6, 4, 0, 8]);

  const parsed = parseLensScanArgs(['--part=2/3', '--step=0.2', '--only=a,b', '--skip=c,d']);
  assert.deepEqual([parsed.part, parsed.parts, parsed.step, parsed.only, parsed.skip], [2, 3, 0.2, ['a', 'b'], ['c', 'd']]);

  const md = formatLensMarkdown(
    [
      {
        film: 'calm',
        t: 10,
        duration: 1.2,
        blocker: 'rope',
        targetId: 'aim',
        targetKind: 'aim',
        faceCover: 0,
        pictureCover: 0.05,
        widthShare: 0.02,
        severity: 0.1,
      },
      {
        film: 'blocked',
        t: 4.5,
        duration: 5.0,
        blocker: 'mast',
        targetId: 'speaker',
        targetKind: 'head',
        faceCover: 0.9,
        pictureCover: 0.2,
        widthShare: 0.14,
        severity: 9.0,
      },
    ],
    { totalFilms: 2 },
  );
  assert.ok(md.indexOf('`blocked`') < md.indexOf('`calm`'), 'worst obstruction must appear first');
  assert.match(md, /\| 1 \| `blocked` \| 4\.5 \| mast \| 5\.0 \|/);
});

test('lens-sample ignores dead targets, coupled carriers, and fallen crowd casualties', () => {
  const cam = {
    fov: 50,
    aspect: 16 / 9,
    near: 0.1,
    matrixWorld: { elements: translate(0, 1.65, 5) },
    matrixWorldInverse: { elements: translate(0, -1.65, -5) },
    projectionMatrix: { elements: new Float64Array([1.2, 0, 0, 0, 0, 2.14, 0, 0, 0, 0, -1, -1, 0, 0, -0.2, 0]) },
    updateMatrixWorld() {},
  };
  const carrier = {
    id: 'carrier',
    active: true,
    inScene: true,
    space: 'yard',
    pose: 'walk',
    x: 0,
    y: 0,
    z: 1.2,
    height: 1.8,
    group: { visible: true, updateWorldMatrix() {} },
    head: { matrixWorld: { elements: translate(0, 1.56, 1.2) } },
    chest: { matrixWorld: { elements: translate(0, 1.32, 1.2) } },
    pelvis: { matrixWorld: { elements: translate(0, 0.92, 1.2) } },
    root: { matrixWorld: { elements: translate(0, 0, 1.2) } },
  };
  const carried = {
    id: 'carried',
    active: true,
    inScene: true,
    space: 'yard',
    pose: 'talk',
    x: 0,
    y: 0,
    z: 0,
    height: 1.7,
    link: { host: carrier, kind: 'shoulderCarry' },
    group: { visible: true, updateWorldMatrix() {} },
    head: { matrixWorld: { elements: translate(0, 1.56, 0) } },
    chest: { matrixWorld: { elements: translate(0, 1.32, 0) } },
    pelvis: { matrixWorld: { elements: translate(0, 0.92, 0) } },
    root: { matrixWorld: { elements: translate(0, 0, 0) } },
  };
  const fallenActor = {
    id: 'fallen',
    active: true,
    inScene: true,
    space: 'yard',
    pose: 'dead',
    x: 0,
    y: 0,
    z: 0,
    height: 1.7,
    group: { visible: true, updateWorldMatrix() {} },
    head: { matrixWorld: { elements: translate(0, 0.15, 0) } },
  };
  const app = {
    camera: cam,
    scene: { visible: true, updateMatrixWorld() {}, children: [] },
    director: { ev: { id: 'carry' }, l: { x: 0, y: 1.5, z: 0 } },
    space: { id: 'yard', ground: () => 0 },
    actorList: [carrier, carried, fallenActor],
    crowds: [
      {
        kind: 'trooper',
        space: 'yard',
        near: true,
        list: [{ gx: 0, gy: 0, gz: 2.5, out: 1, home: 0, fall: 1 }],
      },
    ],
  };
  const sample = createLensSampler(app, lensClear);
  const frame = sample(1.0, 0.1, 'carry');
  assert.equal(frame.lens.hits.length, 0);
});

test('the finder says why something was in the way, and who was elsewhere than foretold', () => {
  const bone = (x, y, z) => ({ matrixWorld: { elements: translate(x, y, z) } }),
    actor = { id: 'a', active: true, pose: 'idle', yaw: 0, x: 1, y: 0, z: 0, head: bone(1, 1.5, 0) },
    parts = x => [
      { part: 'head', a: [x, 1.58, 0], b: [x, 1.58, 0] },
      { part: 'shoulder', a: [x - 0.2, 1.4, 0], b: [x + 0.2, 1.4, 0] },
      { part: 'legs', a: [x, 0.2, 0], b: [x, 0.9, 0] },
    ],
    told = t => ({
      cast: { a: { yaw: 0, x: 0, y: 0, z: 0 } },
      eye: [0, 1.6, 5],
      heads: [],
      obstacles: [{ kind: 'body', actorId: 'a', parts: parts(t < 1 ? 1 : 0) }],
      status: 'clear',
      hides: [],
      counted: ['aim'],
    }),
    reasons = createLensReasons({ director: { sight: { foretold: told } }, actors: { a: actor } }, { invertMatrix4 });
  const hit = { targetId: 'aim', blocker: 'torso (a)', blockerId: 'a', blockerKind: 'body' };
  for (let t = 0; t < 2; t += 0.1) {
    reasons.note({
      t,
      lens: { hits: t > 1 ? [hit] : [] },
      live: { eye: [0, 1.6, 5], targets: [], obstacles: [{ actorId: 'a', kind: 'body', parts: parts(1) }] },
    });
  }
  const [stray] = reasons.strays();
  assert.deepEqual([stray.id, stray.feet, stray.doing], ['a', 1, 'idle']);
  assert.ok(stray.from >= 1 && stray.from < 1.2);
  const [fault] = reasons.explain([{ targetId: 'aim', blocker: 'torso (a)', t: 1.1, duration: 0.8 }]);
  assert.deepEqual([fault.why.cause, fault.why.body.place], ['blocker elsewhere', 1]);
  assert.equal(causeOf({ camera: 0, face: 0, body: null, foretold: true, seen: true }), 'as foretold, and seen');
});

test('--beside asks for a second build, and looks at it first, in a folder of its own', async () => {
  const asked = [],
    stop = new Error('seen enough'),
    driver = {
      env: 'WORLD',
      OUT: require('node:path').join(require('node:os').tmpdir(), 'lens-beside'),
      GPU: {},
      longRun: () => {},
      applyStorage: async () => {},
      routeUrl: (address, { base = 'here' } = {}) => `${base}/${address}`,
      chromium: {
        launch: async () => ({
          newContext: async () => ({ addInitScript: async () => {}, newPage: async () => ({}) }),
          close: async () => {},
        }),
      },
      closeBrowser: async () => {},
      enter: async (_, url) => {
        asked.push(url);
        throw stop;
      },
    };
  await assert.rejects(runLensLook(driver, { argv: ['--beside'] }), /WORLD_BASE2/);
  await assert.rejects(runLensLook(driver, { argv: ['--beside'], base2: 'there' }), stop);
  await assert.rejects(runLensLook(driver, { argv: [] }), stop);
  assert.deepEqual(asked, ['there/', 'here/']);
});
