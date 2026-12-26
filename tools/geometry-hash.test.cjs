'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  focusCrowdTargetInPage,
  hashBeastsInPage,
  hashCrowdMeshesInPage,
  hashFiguresInPage,
  keepArraysInPage,
  parseGroundHashArgs,
  parseHashSceneArgs,
  prepareCrowdHashInPage,
  sampleGroundLatticeInPage,
  waitSceneReachInPage,
} = require('./geometry-hash.cjs');

test('parseGroundHashArgs and parseHashSceneArgs apply defaults cleanly', () => {
  assert.deepEqual(parseGroundHashArgs([]), { addresses: [''], points: 385 });
  assert.deepEqual(parseGroundHashArgs(['location/coast', 'location/valley'], { points: 65 }), {
    addresses: ['location/coast', 'location/valley'],
    points: 65,
  });
  assert.deepEqual(parseHashSceneArgs(['location/harbour', 'clash']), {
    address: 'location/harbour',
    sceneId: 'clash',
    at: 4,
  });
  assert.deepEqual(parseHashSceneArgs(['location/harbour', 'clash', '12.5']), {
    address: 'location/harbour',
    sceneId: 'clash',
    at: 12.5,
  });
});

test('sampleGroundLatticeInPage samples heights strictly through window[debug]', () => {
  globalThis.window = {
    APP: {
      space: { id: 'valley', cx: 0, cz: 0, rim: 10, ground: (x, z) => x + z * 2 },
      terrainHeight: () => 999,
    },
  };
  try {
    const out = sampleGroundLatticeInPage({ debug: 'APP', points: 3, primarySpaceId: 'world' });
    assert.equal(out.id, 'valley');
    assert.equal(out.half, 10);
    const buf = Buffer.from(out.data, 'base64');
    const floats = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
    assert.deepEqual([...floats], [-30, -20, -10, -10, 0, 10, 10, 20, 30]);

    globalThis.window.APP.space.id = 'world';
    const primary = sampleGroundLatticeInPage({ debug: 'APP', points: 2, primarySpaceId: 'world' });
    const pBuf = Buffer.from(primary.data, 'base64');
    assert.deepEqual([...new Float32Array(pBuf.buffer, pBuf.byteOffset, pBuf.byteLength / 4)], [999, 999, 999, 999]);
  } finally {
    delete globalThis.window;
  }
});

test('crowd, figure, and beast hash in-page helpers hash geometry deterministically via window[debug]', () => {
  const pos = new Float32Array([0, 0, 0, 1, 2, 3]);
  const skinIndex = new Uint16Array([0, 1, 0, 0, 1, 0, 0, 0]);
  const skinWeight = new Float32Array([1, 0, 0, 0, 0.5, 0.5, 0, 0]);
  const index = new Uint16Array([0, 1, 0]);
  const geo = {
    attributes: {
      position: { array: pos },
      skinIndex: { array: skinIndex },
      skinWeight: { array: skinWeight },
      aCrowdRows: { array: new Float32Array([7, 8]) },
    },
    index: { array: index, count: 3 },
  };
  const releasedGeo = { attributes: { position: { array: null } }, index: { count: 6 } };
  const mesh = { isMesh: true, name: 'Crowd guard near', geometry: geo };
  const stdMesh = { isMesh: true, name: 'host-standards', geometry: releasedGeo };
  const horseMesh = { isMesh: true, geometry: geo, traverse: fn => fn(horseMesh) };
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
  const moving = { slotX: 0, move: { x: 1 }, speed: 2, home: 0, ax: 10, az: 20 };
  const hidden = { slotX: 0, move: null, speed: 0, home: -1, ax: 0, az: 0 };

  globalThis.window = {
    APP: {
      director: { ev: { id: 'battle' }, t: 5, paused: false },
      state: { mode: 'scene' },
      space: { ground: () => 4 },
      camera: { position: camPos, lookAt() {}, updateMatrixWorld() {} },
      crowds: [{ list: [moving] }, { list: [hidden] }],
      scene: {
        traverse(fn) {
          fn(mesh);
          fn(stdMesh);
        },
      },
      actors: {
        scout: {
          id: 'scout',
          kind: 'human',
          built: true,
          nearBuilt: true,
          primary: false,
          def: { look: { item: 'bow' } },
          hi: { geometry: geo, skeleton: { bones: new Array(54) } },
          lo: { geometry: geo },
          gripR: {},
          gripL: {},
          group: { traverse: fn => fn({ isMesh: true, geometry: geo }) },
          mount: { H: { mesh: horseMesh } },
        },
      },
    },
  };
  try {
    assert.equal(waitSceneReachInPage({ debug: 'APP', at: 4 }), true);
    assert.equal(waitSceneReachInPage({ debug: 'APP', at: 6 }), false);

    const fronts = prepareCrowdHashInPage({ debug: 'APP' });
    assert.deepEqual(fronts, [{ ax: 10, az: 20 }]);
    assert.equal(moving.move, null);
    assert.equal(moving.speed, 0);

    focusCrowdTargetInPage({ debug: 'APP', ax: 10, az: 20 });
    assert.deepEqual([camPos.x, camPos.y, camPos.z], [16, 7, 26]);

    const crowdOut = hashCrowdMeshesInPage({ debug: 'APP' });
    assert.match(crowdOut['Crowd guard near'], /^[0-9a-f]+ \(22, 1 tris\)$/);
    assert.equal(crowdOut['host-standards 1'], 'released, 2 tris');

    const figLines = hashFiguresInPage({ debug: 'APP' });
    assert.equal(figLines.length, 1);
    assert.match(figLines[0], /^scout\s+bow near [0-9a-f]{8}:72 far [0-9a-f]{8}:72 bones 54 bends both$/);

    const beastLines = hashBeastsInPage({ debug: 'APP' });
    assert.equal(beastLines.length, 1);
    assert.match(beastLines[0], /^scout\s+human\s+mounted [0-9a-f]{8}:78 [0-9a-f]{8}:78$/);
  } finally {
    delete globalThis.window;
  }
});

test('numbers the page let go of are hashed like those it holds, and ones that are gone are said to be', t => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'window'),
    numbers = [1, 2, 3],
    attribute = () => ({ array: new Float32Array(numbers) }),
    letGo = owner => {
      owner.bytes = owner.array.byteLength; // as releaseArray does
      owner.array = null;
      return owner;
    },
    person = (id, position) => [
      id,
      {
        id,
        kind: 'human',
        built: true,
        def: { look: {} },
        hi: { skeleton: { bones: [] } },
        lo: { geometry: { attributes: { position } } },
      },
    ];
  t.after(() => {
    delete Object.prototype.bytes;
    if (had) Object.defineProperty(globalThis, 'window', had);
    else delete globalThis.window;
  });
  const gone = { array: null };
  globalThis.window = { app: { director: {}, actors: {} } };
  keepArraysInPage();
  const again = letGo(attribute());
  again.array = new Float32Array([4, 5, 6]);
  letGo(again);
  Object.assign(window.app.actors, Object.fromEntries([
    person('held', attribute()),
    person('let', letGo(attribute())),
    person('again', again),
    person('gone', gone),
  ])); // prettier-ignore
  const far = Object.fromEntries(hashFiguresInPage({ debug: 'app' }).map(line => [line.split(/\s+/)[0], /far (\S+)/.exec(line)[1]]));
  assert.match(far.held, /^[0-9a-f]{8}:12$/);
  assert.equal(far.let, far.held);
  assert.notEqual(far.again, far.held);
  assert.equal(far.gone, 'position-let-go');
  assert.equal(again.bytes, 12);
});
