'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {
  TREE_BENCH_VIEWS,
  TREE_LOOK_VIEWS,
  findDensestTreeSquareInPage,
  findNearestTreeInPage,
  parseTreeBenchArgs,
  parseTreeLookArgs,
  poseTreeBenchViewInPage,
  poseTreeViewInPage,
} = require('./tree-inspect.cjs');

test('parseTreeLookArgs and parseTreeBenchArgs decode CLI arguments and defaults', () => {
  assert.deepEqual(parseTreeLookArgs(['oak', '0', '10,20', '0.5', '800', '600']), {
    name: 'oak',
    kind: '0',
    near: [10, 20],
    hour: 0.5,
    width: 800,
    height: 600,
  });
  assert.deepEqual(parseTreeLookArgs([]), {
    name: 'tree',
    kind: '1',
    near: null,
    hour: 0.42,
    width: 1728,
    height: 1117,
  });
  assert.deepEqual(parseTreeBenchArgs(['wood', '2', 'medium']), { name: 'wood', kind: '2', quality: 'medium' });
  assert.equal(TREE_LOOK_VIEWS.length, 4);
  assert.equal(TREE_BENCH_VIEWS.length, 2);
});

test('tree-inspect in-page helpers locate nearest tree, densest square, and pose camera via window[debug]', () => {
  class Matrix4 {
    constructor() {
      this.p = [0, 0, 0];
      this.s = 1;
    }
  }
  class Vector3 {
    constructor() {
      this.x = 0;
      this.y = 0;
      this.z = 0;
    }
    setFromMatrixPosition(m) {
      [this.x, this.y, this.z] = m.p;
      return this;
    }
    setFromMatrixScale(m) {
      this.x = this.y = this.z = m.s;
      return this;
    }
  }
  const positions = [
    [10, 2, 20],
    [10, 2, 35],
    [115, 2, 210],
    [130, 2, 220],
    [140, 2, 240],
  ];
  const inst = {
    isInstancedMesh: true,
    name: 'tree:1',
    count: positions.length,
    getMatrixAt(i, m) {
      m.p = positions[i];
      m.s = 1.2;
    },
  };
  let lookedAt = null;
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
  globalThis.window = {
    APP: {
      THREE: { Matrix4, Vector3 },
      scene: { traverse: fn => fn(inst) },
      camera: {
        position: camPos,
        lookAt(x, y, z) {
          lookedAt = [x, y, z];
        },
      },
      space: { ground: () => 5 },
      env: { flow: true, time: 0.2 },
      state: { mode: 'play' },
      holdQuality() {},
    },
  };
  try {
    const found = findNearestTreeInPage({ debug: 'APP', kind: '1' });
    assert.ok(found);
    assert.equal(found.x, 10);
    assert.equal(found.z, 20);
    assert.equal(found.scale, 1.2);
    assert.notEqual(found.open, 0, 'heading 0 (+z) is blocked by tree at (10, 35)');

    const posed = poseTreeViewInPage({ debug: 'APP', tree: found, distance: 13, up: 1.7, look: 3.5, hour: 0.42 });
    assert.equal(posed.y, 6.7);
    assert.deepEqual(lookedAt, [10, 2 + 3.5 * 1.2, 20]);

    const wood = findDensestTreeSquareInPage({ debug: 'APP', kind: '1' });
    assert.deepEqual(wood, { x: 150, z: 250, count: 3 });

    poseTreeBenchViewInPage({ debug: 'APP', wood, back: 70, up: 1.7, hour: 0.45 });
    assert.deepEqual([camPos.x, camPos.y, camPos.z], [150, 6.7, 320]);
    assert.deepEqual(lookedAt, [150, 9, 250]);
  } finally {
    delete globalThis.window;
  }
});
