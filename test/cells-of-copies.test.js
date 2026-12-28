/** Copies in cells, near and far, the notes that show them, and what is put into several lists at once. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Matrix4, MeshBasicMaterial, SphereGeometry } from 'three';
import { cellNote, modelViews, nearNote, standCells } from '../rendering/batches/cells-of-copies.js';
import { updateNearGroups } from '../runtime/frames/detail-range.js';
import { settlementDetail } from '../rendering/towns/settlement-detail.js';
import { listTogether } from '../runtime/frames/listed-together.js';

const model = () => ({ near: new SphereGeometry(1, 12, 8), far: new BoxGeometry() }),
  copiesAt = places => ({ matrices: new Float32Array(places.flatMap(([x, z]) => new Matrix4().makeTranslation(x, 0, z).elements)) }),
  far = (n, x) => Array.from({ length: n }, (_, i) => [x + i, i * 2]);

test('copies are cut into cells, each with its plain twin hidden at first, white where no colour is told', () => {
  const parent = new Group(),
    material = new MeshBasicMaterial(),
    cells = standCells([model()], copiesAt([...far(3, 5), ...far(2, 205)]), { material, parent, side: 70 });
  assert.deepEqual(
    cells.map(cell => cell.mesh.count),
    [3, 2],
  );
  assert.equal(parent.children.length, 4);
  for (const { mesh, far: plain, x, r } of cells) {
    assert.ok(mesh.visible && !plain.visible && mesh.castShadow && plain.receiveShadow);
    assert.equal(plain.instanceMatrix, mesh.instanceMatrix, 'both read the same places');
    assert.ok(mesh.instanceColor.array.every(value => value === 1));
    assert.ok(x > 0 && r >= 1);
  }
  assert.equal(standCells([model()], copiesAt([...far(3, 5), ...far(2, 205)]), { material, parent }).length, 1, 'one cell without a side');
});

test('a cell of few copies keeps to one model, and no copy is lost among several', () => {
  const options = { material: new MeshBasicMaterial(), parent: new Group(), side: 500 },
    models = [model(), model(), model()],
    split = standCells(models, copiesAt(far(40, 5)), options),
    whole = standCells(models, copiesAt(far(4, 5)), { ...options, few: 4 });
  assert.ok(split.length > 1);
  assert.equal(
    split.reduce((sum, { mesh }) => sum + mesh.count, 0),
    40,
  );
  assert.equal(whole.length, 1);
});

test('its notes are read by whoever shows it', () => {
  const [cell] = standCells([model()], copiesAt([[10, 0]]), { material: new MeshBasicMaterial(), parent: new Group() }),
    note = nearNote(cell, 30);
  updateNearGroups([note], { x: 100, y: 0, z: 0 });
  assert.deepEqual([cell.mesh.visible, cell.far.visible], [false, true]);
  updateNearGroups([note], { x: 20, y: 0, z: 0 });
  assert.deepEqual([cell.mesh.visible, cell.far.visible], [true, false]);
  const lod = cellNote(cell, { near: 95, until: 1700, pad: 18 });
  assert.equal(cell.mesh.visible, false);
  assert.deepEqual([lod.mesh, lod.lo, lod.near, lod.until, lod.pad, lod.cx, lod.r], [cell.mesh, cell.far, 95, 1700, 18, cell.x, cell.r]);
});

test('entries of several lists come and go together, the others keeping their order', () => {
  const ticks = [],
    groups = ['road', 'wall'],
    late = [],
    together = listTogether([
      [ticks, ['tick']],
      [groups, late],
      [undefined, []],
    ]);
  late.push('stall', 'cart');
  together.add();
  groups.push('tower');
  assert.deepEqual([ticks, groups], [['tick'], ['road', 'wall', 'stall', 'cart', 'tower']]);
  together.remove();
  assert.deepEqual([ticks, groups], [[], ['road', 'wall', 'tower']]);
  together.remove();
  assert.equal(groups.length, 3);
});

test('a view shares the model attributes and a single batch takes its buffers directly', () => {
  const original = model(),
    views = modelViews([original]),
    copies = { ...copiesAt([[0, 0]]), colours: new Float32Array([0.3, 0.4, 0.5]) };
  const [cell] = standCells(views, copies, { material: new MeshBasicMaterial(), parent: new Group() });
  assert.ok(cell.mesh.geometry !== original.near);
  assert.ok(cell.mesh.geometry.attributes.position === original.near.attributes.position);
  assert.ok(cell.mesh.instanceMatrix.array === copies.matrices);
  assert.ok(cell.far.instanceColor.array === copies.colours);
});

test('arrival and withdrawal of a settlement leave no stale copies or ticks', () => {
  const land = { nearGroups: [], coverCells: [], ticks: [] },
    group = new Group(),
    far = new Group(),
    cell = { mesh: new Group(), lo: new Group() };
  let calls = 0;
  far.visible = false;
  const notes = settlementDetail(land, { seen: [{ group }], cells: [cell], late: true, far, ticks: [() => calls++] });
  notes.add();
  assert.equal(calls, 1);
  assert.deepEqual([land.nearGroups.length, land.coverCells.length, land.ticks.length, group.visible], [1, 1, 1, false]);
  notes.remove();
  assert.deepEqual([land.nearGroups.length, land.coverCells.length, land.ticks.length], [0, 0, 0]);
  assert.ok(!cell.mesh.visible && !cell.lo.visible && far.visible);
});
