/** Copies in the round, whole near the eye and plain beyond, and the sheets a worker's corners become. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { standRounds } from '../rendering/batches/copies-in-rounds.js';
import { sheetMesh } from '../rendering/materials/sheet-mesh.js';

test('each copy is drawn once: whole where the eye is, plain elsewhere, and not at all when hidden', () => {
  const places = new Float32Array(
      [10, 40].flatMap(out => [-1.5, 0, 1.5].flatMap(angle => [-out * Math.cos(angle), 1, out * Math.sin(angle), angle])),
    ),
    parent = new Group(),
    material = new MeshBasicMaterial(),
    whole = [new SphereGeometry(), new BoxGeometry()].map(geometry => ({ geometry, material })),
    show = standRounds(places, { whole, plain: { geometry: new BoxGeometry(), material } }, { parent, rings: [0, 20, 60], wedges: 3 }),
    drawn = of => parent.children.filter(mesh => mesh.visible && of(mesh)).reduce((sum, { count }) => sum + count, 0),
    isPlain = mesh => mesh.castShadow;
  assert.equal(parent.children.length, 6 * 3);
  assert.equal(new Set(parent.children.map(mesh => mesh.instanceMatrix)).size, 6, 'a piece holds its places once');
  show(new Vector3(-10, 1, 0), { within: 5 });
  assert.equal(drawn(isPlain), 5);
  assert.equal(
    drawn(mesh => !isPlain(mesh)),
    2,
    'the one near by, with both its parts',
  );
  show(new Vector3(-10, 1, 0), { isShown: false });
  assert.equal(
    drawn(() => true),
    0,
  );
});

test('a sheet gets its slopes where none are told, and lets its numbers go once they are on the card', () => {
  const corners = { position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), uv: new Float32Array([0, 0, 1, 0, 0, 1]) },
    { geometry, castShadow } = sheetMesh(corners, new MeshBasicMaterial(), { shadows: false });
  assert.deepEqual([...geometry.attributes.normal.array.slice(0, 3)], [0, 0, 1]);
  assert.equal(castShadow, false);
  assert.ok(geometry.boundingSphere.radius > 0.5);
  geometry.attributes.uv.onUploadCallback();
  assert.equal(geometry.attributes.uv.array, null);
});
