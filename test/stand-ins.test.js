import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, MeshBasicMaterial } from 'three';
import { createTableWarmer, drawTableOnce, standInGeometry, standInMaterial } from '../rendering/loading/stand-ins.js';

const shape = geometry =>
  Object.fromEntries(
    Object.entries(geometry.attributes).map(([name, a]) => [
      name,
      `${a.itemSize}${a.normalized ? 'n' : ''}${(a.array ?? a.data.array).constructor.name}`,
    ]),
  );

test('a stand-in has the normals and colours of the layout it stands for', () => {
  assert.deepEqual(shape(standInGeometry('kit')), { position: '3Float32Array', normal: '3nInt8Array', color: '3nUint8Array' });
  assert.deepEqual(shape(standInGeometry('floats')), { position: '3Float32Array', normal: '3Float32Array', color: '3Float32Array' });
  assert.deepEqual(shape(standInGeometry('plain', { uv: true })), {
    position: '3Float32Array',
    normal: '3Float32Array',
    uv: '2Float32Array',
  });
  assert.deepEqual(shape(standInGeometry('bare', { vertex: { aBank: 4 } })), { position: '3Float32Array', aBank: '4Float32Array' });
  assert.deepEqual(shape(standInGeometry('glow')), { position: '3Float32Array', color: '3Float32Array' });
});

test('a padded stand-in has four-byte normals, colours drawn through an interleaved view, and a tag a float', () => {
  const shaped = standInGeometry('padded', { tag: true });
  assert.equal(shaped.attributes.normal.itemSize, 4);
  assert.equal(shaped.attributes.color.isInterleavedBufferAttribute, true);
  assert.equal(shaped.attributes.color.data.stride, 4);
  assert.equal(shape(shaped).aTag, '1Float32Array');
});

test('other attributes are made per vertex or per instance, and each material of one make is made once', () => {
  const geometry = standInGeometry('floats', { vertex: { aLeaf: 1 }, instance: { aDress: 4 } });
  assert.equal(geometry.attributes.aLeaf.count, 3);
  assert.equal(geometry.attributes.aDress.isInstancedBufferAttribute, true);
  assert.equal(standInMaterial({ vc: true }), standInMaterial({ vc: true }));
  assert.notEqual(standInMaterial({ vc: true }), standInMaterial({ vc: true, blend: true }));
  assert.equal(standInMaterial({ blend: true }).transparent, true);
});

const table = () => [
  [() => new MeshBasicMaterial(), () => standInGeometry('kit')],
  [() => new MeshBasicMaterial(), () => standInGeometry('plain')],
];

test('a table is shown a row at a time while the bar is up, and what is left when it goes stays hidden', t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  let loading = true;
  const group = new Group(),
    shown = () => group.children.map(child => child.visible);
  createTableWarmer({ loading: () => loading })(group, table());
  assert.deepEqual(shown(), [false, false]);
  t.mock.timers.tick(60);
  assert.deepEqual(shown(), [true, false]);
  loading = false;
  t.mock.timers.tick(600);
  assert.deepEqual(shown(), [true, false]);
});

test('a table drawn at once leaves nothing in the world', async () => {
  const parent = new Group();
  let drawn = 0;
  await drawTableOnce(table(), { parent, draw: async holder => (drawn = holder.children.length) });
  assert.deepEqual([drawn, parent.children.length], [2, 0]);
});
