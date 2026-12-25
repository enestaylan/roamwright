// The finder of bodies in furniture, on a table and an arm made here.
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createWoodJudge, createWoodReader } = require('./furniture-check.cjs');
const lens = require('./lens-sample.cjs');

async function stage(armHigh) {
  const THREE = await import('three'),
    scene = new THREE.Scene(),
    board = new THREE.Mesh(new THREE.BoxGeometry(2, 0.06, 1), new THREE.MeshBasicMaterial());
  board.name = 'table';
  board.position.set(0, 0.73, 0.8); // its top at 0.76, its edge at 0.3
  scene.add(board);
  const group = new THREE.Group(),
    joint = (x, y, z, parent = group) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      parent.add(o);
      return o;
    },
    actor = { id: 'one', active: true, group, x: 0, y: 0, z: 0, pose: 'sit' };
  for (const [side, x] of [
    ['L', 0.2],
    ['R', -0.2],
  ]) {
    actor[`arm${side}`] = joint(x, 1.1, 0);
    actor[`fore${side}`] = joint(x, armHigh, 0.15);
    actor[`hand${side}`] = joint(x, armHigh, 0.5);
    actor[`hand${side}`].rotation.x = -Math.PI / 2; // the fingers ahead
  }
  scene.updateMatrixWorld(true);
  return { scene, space: { id: 'here' }, actorList: [actor] };
}

test('an arm through a table is found with its part, its piece and its depth; one on it or under it is not', async () => {
  const seen = async high => {
    const judge = createWoodJudge(createWoodReader(await stage(high), lens));
    for (let t = 0; t < 0.5; t += 0.1) judge.frame({ t, dt: 0.1 });
    return judge.faults();
  };
  const through = await seen(0.73);
  assert.deepEqual(
    through.map(({ body }) => body),
    through.map(() => 'one'),
  );
  assert.ok(
    through.some(({ measure }) => /^forearm [456]\.\d cm in table 0\.76 m high for 0\.5 s/.test(measure)),
    JSON.stringify(through),
  );
  assert.ok(
    through.every(({ measure }) => /a top nobody told of at here -?0\.\d, 0\.\d$/.test(measure)),
    JSON.stringify(through),
  );
  assert.deepEqual(await seen(0.8), []);
  assert.deepEqual(await seen(0.5), []);
});

test('an arm of one who lies is asked too, about their shoulders and not their feet', async () => {
  const app = await stage(0.73),
    [actor] = app.actorList;
  actor.pose = 'lie';
  actor.z = 2.2; // where they stood
  actor.chest = actor.armL;
  const judge = createWoodJudge(createWoodReader(app, lens));
  for (let t = 0; t < 0.5; t += 0.1) judge.frame({ t, dt: 0.1 });
  assert.ok(judge.faults().some(({ measure }) => /^forearm/.test(measure)));
});

test('a cup on a table is no furniture', async () => {
  const app = await stage(0.86),
    THREE = await import('three'),
    cup = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), new THREE.MeshBasicMaterial());
  cup.position.set(0.2, 0.86, 0.4);
  app.scene.add(cup);
  app.scene.updateMatrixWorld(true);
  const judge = createWoodJudge(createWoodReader(app, lens));
  for (let t = 0; t < 0.5; t += 0.1) judge.frame({ t, dt: 0.1 });
  assert.deepEqual(judge.faults(), []);
});

test('it says which mesh beside somebody it could not read', async () => {
  const app = await stage(0.73);
  app.scene.children[0].geometry.attributes.position.array = null; // let go of on its first draw
  const judge = createWoodJudge(createWoodReader(app, lens));
  judge.frame({ t: 0, dt: 0.5 });
  assert.deepEqual(
    judge.faults().map(({ kind, measure }) => [kind, measure]),
    [['BLIND', 'the corners of table could not be read']],
  );
});

test('it reads the pieces of a batch, whose corners only the card has', async () => {
  const app = await stage(0.73),
    board = app.scene.children[0],
    { index, attributes } = board.geometry.clone().applyMatrix4(board.matrixWorld);
  let bound = null;
  const gl = {
    FLOAT: 5126,
    ARRAY_BUFFER: 1,
    ELEMENT_ARRAY_BUFFER: 2,
    getParameter: () => null,
    bindVertexArray() {},
    bindBuffer: (_target, buffer) => (bound = buffer),
    getBufferParameter: () => bound?.byteLength ?? 0,
    getBufferSubData: (_target, from, out) => out.set(new out.constructor(bound.buffer, from, out.length)),
  };
  board.position.set(0, 0, 0);
  board.updateMatrixWorld(true);
  board.isPieceBatch = true;
  board.indexed = true;
  board.pieces = [
    {
      shown: true,
      vertexStart: 0,
      vertexCount: attributes.position.count,
      start: 0,
      count: index.count,
      sphere: { center: { x: 0, y: 0.73, z: 0.8 }, radius: 1.2 },
    },
  ];
  board.geometry = {
    attributes: { position: { isGLBufferAttribute: true, type: gl.FLOAT, itemSize: 3, buffer: attributes.position.array } },
    index: { isGLBufferAttribute: true, buffer: Uint32Array.from(index.array) },
  };
  app.renderer = { getContext: () => gl };
  const judge = createWoodJudge(createWoodReader(app, lens));
  judge.frame({ t: 0, dt: 0.5 });
  assert.ok(judge.faults().some(({ kind, measure }) => kind === 'WOOD' && measure.startsWith('forearm')));
  assert.ok(judge.faults().every(({ kind }) => kind === 'WOOD'));
});
