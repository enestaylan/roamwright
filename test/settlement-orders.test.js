/** What a town's builders order of the page: each order drawn as it asks, and noted where it is shown from. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Matrix4, MeshBasicMaterial, SphereGeometry } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { TOWN_TREES, createSettlementOrders } from '../rendering/towns/settlement-orders.js';

const rows = places => new Float32Array(places.flatMap(([x, z]) => new Matrix4().makeTranslation(x, 0, z).elements)),
  stone = new MeshBasicMaterial(),
  leaf = new MeshBasicMaterial(),
  light = new MeshBasicMaterial(),
  water = new MeshBasicMaterial();

function town() {
  const stood = [],
    order = createSettlementOrders({
      trees: { palms: { kind: 'palm', models: () => [{ near: new SphereGeometry(2, 8, 6), far: new BoxGeometry() }] } },
      treeMaterial: () => leaf,
      materials: { stone: () => stone },
      wash: () => light,
      plants: list => Object.assign(new Group(), { name: `${list.length} plants` }),
      columns: (columns, parent, seen) => stood.push([columns, parent, seen]),
    }),
    place = { parent: new Group(), seen: [], water };
  return { order, place, stood };
}

const block = () => {
  const builder = new GeometryBuilder();
  builder.box(0, 1, 0, 2, 2, 2, [0.5, 0.5, 0.5]);
  return builder.parts();
};

test('trees stand in cells, noted by distance, or handed to the land where it keeps cells of its own', () => {
  const { order, place } = town(),
    palms = rows([
      [5, 5],
      [9, 6],
      [400, 5],
    ]);
  order({ palms }, place);
  assert.equal(place.seen.length, 2);
  assert.equal(place.seen[0].range, TOWN_TREES.near);
  const cells = [];
  order({ palms }, { ...place, cells });
  assert.equal(place.seen.length, 2, 'the land shows them, not the distance to the town');
  assert.deepEqual([cells.length, cells[0].tree, cells[0].until], [2, { kind: 'palm', variant: 0 }, TOWN_TREES.until]);
});

test('masonry takes the material it names, its name and its note', () => {
  const { order, place } = town();
  order({ mesh: block(), mat: 'stone', name: 'tower', seen: { x: 1, z: 2, range: 90 }, shadow: false }, place);
  const [mesh] = place.parent.children;
  assert.deepEqual([mesh.material, mesh.name, mesh.castShadow], [stone, 'tower', false]);
  assert.deepEqual(place.seen, [{ group: mesh, x: 1, z: 2, range: 90 }]);
});

test("a channel is drawn as the land's rivers are", () => {
  const { order, place } = town();
  order({ mesh: block(), mat: 'stream' }, place);
  const [channel] = place.parent.children;
  assert.equal(channel.material, water);
  assert.equal(channel.layers.mask, 2);
  assert.deepEqual(Object.keys(channel.geometry.attributes), ['position']);
});

test('panes, lamplight, plants and columns each go to what draws them', () => {
  const { order, place, stood } = town();
  order({ glow: { shape: 'disc', size: [2, 12], hex: 0x335566, intensity: 1, at: [1, 2, 3], ry: 0.5 } }, place);
  order({ wash: { spots: [0, 2, 0, 1, 0, 3, 1, 0.5, 1], col: [1, 0.5, 0.2] } }, place);
  order({ plants: ['reed', 'reed'], seen: { x: 0, z: 0, range: 40 } }, place);
  order({ columns: { shape: {} } }, place);
  const [pane, wash, plants] = place.parent.children;
  assert.deepEqual([pane.position.toArray(), pane.rotation.y], [[1, 2, 3], 0.5]);
  assert.equal(wash.material, light);
  assert.equal(plants.name, '2 plants');
  assert.equal(place.seen[0].range, 40);
  assert.equal(stood.length, 1);
});
