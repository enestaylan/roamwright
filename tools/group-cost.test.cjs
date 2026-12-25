'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { groupsInPage } = require('./group-cost.cjs');

const mesh = triangles => ({
  isMesh: true,
  visible: true,
  children: [],
  type: 'Mesh',
  geometry: { index: { count: triangles * 3 }, attributes: {} },
});
const group = (name, ...children) => ({ name, type: 'Group', visible: true, children });

test('each big subtree is told by what the frame saves without it, and shown again', async t => {
  const scene = group('', group('hall', mesh(9000)), group('yard', mesh(5000)), group('step', mesh(12)));
  for (const part of scene.children) part.parent = scene;
  const drawn = node =>
    node.visible ? (node.isMesh ? node.geometry.index.count / 3 : node.children.reduce((sum, child) => sum + drawn(child), 0)) : 0;
  const render = {
    get triangles() {
      return drawn(scene);
    },
    calls: 3,
  };
  globalThis.window = { page: { scene, renderer: { info: { render } } } };
  globalThis.requestAnimationFrame = go => setImmediate(go);
  t.after(() => {
    delete globalThis.window;
    delete globalThis.requestAnimationFrame;
  });
  const { base, rows } = await groupsInPage({ debug: 'page', top: 5 });
  assert.deepEqual(base, [14012, 3]);
  assert.deepEqual(
    rows.map(row => [row.name, row.subtree, row.drawn]),
    [
      ['hall', 9000, 9000],
      ['yard', 5000, 5000],
    ],
  );
  assert.ok(scene.children.every(part => part.visible));
});
