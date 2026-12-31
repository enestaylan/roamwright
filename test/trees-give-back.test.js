// The arrays of several shapes are given back to the page once the card has them, and one that two shapes share only when both are drawn.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferAttribute, BufferGeometry, Group, MeshBasicMaterial } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { keepArrays } from '../geometry/meshes/geometry-view.js';
import { allCardOnly, cardOnly } from '../geometry/rooms/card-only.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { drawCell } from '../rendering/premises/drawn-cell.js';
import { createTreeImpostorBatch } from '../rendering/batches/tree-impostor.js';
import { createFlowerBeds } from '../rendering/plants/flower-beds.js';
import { createHouseKitMeshes } from '../rendering/towns/house-kit-meshes.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { createFarHouses } from '../rendering/towns/far-houses.js';

const shape = position => new BufferGeometry().setAttribute('position', new BufferAttribute(position, 3)),
  draw = geometry => geometry.attributes.position.onUploadCallback();

test('what one shape alone has gives its memory back, though the world still holds it; what two have stays until both are drawn', () => {
  const [own, shared] = [new Float32Array(9).fill(1), new Float32Array(9).fill(1)],
    shapes = [shape(own), shape(shared), shape(shared)];
  allCardOnly(shapes);
  draw(shapes[0]);
  assert.equal(own.length, 0);
  draw(shapes[1]);
  assert.equal(shared.length, 9);
  assert.equal(shapes[2].attributes.position.array, shared);
});

test('flower beds, houses far off and pictures of trees keep nothing beside what the card has of them', () => {
  const houses = createFarHouses({ parent: new Group(), uniforms: {} }),
    places = new Float32Array(400).fill(3),
    bytes = () => new Uint8Array(400),
    bed = createFlowerBeds([
      {
        points: [
          [0, 0],
          [2, 0],
          [2, 1],
          [0, 1],
        ],
        groundAt: () => 0,
      },
    ]).mesh,
    pictured = createTreeImpostorBatch(null, { capacity: 500, material: new MeshBasicMaterial() }).mesh;
  houses.add({ copies: [{ file: '1/0', places, sizes: new Float32Array(400), looks: bytes(), roofs: bytes() }], walls: [] });
  for (const { geometry } of [bed, houses.group.children[0]]) {
    const all = [geometry.index, ...Object.values(geometry.attributes)];
    for (const each of all) each.onUploadCallback();
    assert.ok(all.every(({ array }) => !array));
  }
  assert.equal(places.length, 0);
  assert.equal(pictured.instanceMatrix.array.length, 16, 'one matrix for all of them');
  assert.ok(pictured.boundingSphere.radius > 0, 'and nobody asks it for a second');
});

test('a room is lit though the card had its walls and its furniture before their light was worked out', async () => {
  const building = readBuilding({
      name: 'Diner', outline: [[0, 0], [0, 8], [10, 8], [10, 0]],
      storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [5, 8], wide: 1 }], things: [{ thing: 'chair', places: [[3, 3, 0]] }] } }],
    }), // prettier-ignore
    material = new MeshBasicMaterial(),
    onCard = new Map(); // each attribute, by the version and the length it was sent in
  let room = null;
  // a frame: what is new or changed goes to the card, which as three.js has it cannot take an array of another length
  const frame = async () => {
    await new Promise(resolve => setTimeout(resolve, 1));
    room?.group.traverse(({ geometry }) => {
      for (const each of geometry ? [geometry.index, ...Object.values(geometry.attributes)] : []) {
        const before = onCard.get(each);
        if (!each?.array || before?.version === each.version) continue;
        assert.ok(each.array.length > 0 && (!before || before.length === each.array.length), 'an empty array was sent');
        onCard.set(each, { version: each.version, length: each.array.length });
        each.onUploadCallback();
      }
    });
  };
  room = drawCell({ building, cell: building.cells[0], materials: new Proxy({}, { get: () => material }), yieldFrame: frame });
  await room.ready;
  await frame();
  assert.ok(onCard.size > 12);
  assert.ok([...onCard.keys()].filter(each => each?.version > 0).length >= 4, 'the light of the walls and of the chair');
});

test('what a builder and a kit are filled with goes back once the card has it, and arrays that came from elsewhere stay', () => {
  const box = into => (into.box(0, 0, 0, 1, 1, 1, [0.5, 0.5, 0.5]), into),
    drawn = mesh => {
      const { attributes, index } = mesh.geometry,
        held = [index, ...Object.values(attributes)].filter(Boolean).map(each => [each, (each.data ?? each).array]);
      for (const [each] of held) (each.data ?? each).onUploadCallback();
      return held.map(([, array]) => array.length);
    },
    meshes = createHouseKitMeshes(),
    kit = Object.fromEntries(KIT_KEYS.map(name => [name, new GeometryBuilder()]));
  box(kit[KIT_KEYS[0]]);
  const parts = box(new GeometryBuilder()).parts(true),
    of = [parts],
    theirs = meshes.kitMeshes(of, new Group());
  for (const mesh of [box(new GeometryBuilder()).mesh(new MeshBasicMaterial()), ...meshes.kitStatic(kit, new Group())])
    assert.ok(drawn(mesh).every(length => length === 0));
  for (const mesh of theirs) drawn(mesh);
  assert.ok(parts.position.length > 0);
});

test('that an array is nobody else’s, or stays, adds no field to its attribute: three.js reads corners far slower once they differ in their fields', () => {
  const made = (isOwn, stays = false) => {
      const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
      geometry.setIndex([0, 1, 2]);
      cardOnly(geometry, { isOwn });
      if (stays) {
        keepArrays({ geometry });
        for (const each of [geometry.index, geometry.attributes.position]) each.onUploadCallback();
        assert.equal(geometry.attributes.position.array.length, 9);
      }
      return [geometry.index, geometry.attributes.position].map(each => Object.keys(each));
    },
    plain = made(false);
  assert.deepEqual(made(true), plain);
  assert.deepEqual(made(false, true), plain);
});
