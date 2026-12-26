// A chamber in living rock: closed but for its ways, its rock turned to whoever stands in it, and its walls told as what stops one.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { GeometryBuilder } from '../index.js';
import { rockChamber } from '../geometry/land/rock-chamber.js';

const HALL = { x0: -20, x1: 0, z0: -4, z1: 4, floor: 3, high: 5, ways: [{ side: 'east', from: -2, to: 2, high: 3 }] };

// The middle and the normal of each triangle it is made of.
function faces(chamber) {
  const rock = new GeometryBuilder(),
    { solids } = rockChamber(rock, chamber),
    { position, normal } = rock.parts(false),
    list = [];
  for (let i = 0; i < position.length; i += 9) {
    const mean = (array, axis) => (array[i + axis] + array[i + 3 + axis] + array[i + 6 + axis]) / 3;
    list.push({ at: [0, 1, 2].map(axis => mean(position, axis)), faces: [0, 1, 2].map(axis => mean(normal, axis)) });
  }
  return { list, solids };
}

test('its rock looks into the chamber, its floor up and its roof down', () => {
  const { list } = faces(HALL),
    middle = [-10, 5.5, 0];
  for (const { at, faces: normal } of list) {
    const inwards = at.reduce((sum, part, axis) => sum + (middle[axis] - part) * normal[axis], 0);
    assert.ok(inwards > 0, `the rock at ${at.map(part => part.toFixed(1))} looks out of the chamber`);
  }
});

test('a way is open from the floor to its arch, and the wall comes to its very edge', () => {
  const east = faces(HALL).list.filter(({ at }) => Math.abs(at[0]) < 0.6 && at[1] > 3.1 && at[1] < 7.5);
  const head = z => 3 + 3 * (0.7 + 0.3 * Math.sqrt(Math.max(0, 1 - (z / 2) ** 2)));
  assert.ok(east.length > 20);
  for (const { at } of east) assert.ok(Math.abs(at[2]) > 2 || at[1] > head(at[2]) - 0.05, 'nothing hangs in the way');
  assert.ok(east.some(({ at }) => Math.abs(at[2]) < 0.4 && at[1] < head(0) + 1));
});

test('its walls stop a visitor and its ways do not; a sill leaves rock under a way', () => {
  const { solids } = faces(HALL);
  assert.equal(solids.length, 5);
  assert.ok(solids.every(({ x, z, hx, hz }) => Math.abs(0 - x) > hx || Math.abs(0 - z) > hz));
  const over = faces({
    ...HALL,
    floor: 0,
    high: 8,
    ways: [{ side: 'east', from: -2, to: 2, high: 6, sill: 3, arch: 1 }],
    paved: false,
  }).list;
  assert.ok(over.some(({ at }) => at[0] > -0.6 && Math.abs(at[2]) < 1.5 && at[1] < 3));
  assert.ok(!over.some(({ at }) => at[0] > -0.6 && Math.abs(at[2]) < 1.5 && at[1] > 3.2 && at[1] < 5.9));
});

test('its floor goes on under its walls as far as it is told', () => {
  const reach = told =>
    Math.min(
      ...faces({ ...HALL, ...told })
        .list.filter(({ at, faces: normal }) => normal[1] > 0.9 && at[1] < 3.1)
        .map(({ at }) => at[0]),
    );
  assert.ok(reach({}) > -20 && reach({ under: 1.5 }) < -20.5);
});

test('its second skin faces the chamber farther out than its walls, and leaves its ways open', () => {
  const plain = faces(HALL).list.length,
    { list } = faces({ ...HALL, skin: 0.6 }),
    skin = list.slice(plain),
    middle = [-10, 5.5, 0];
  assert.ok(skin.length > 0);
  for (const { at, faces: normal } of skin)
    assert.ok(
      at.reduce((sum, part, axis) => sum + (middle[axis] - part) * normal[axis], 0) > 0,
      `the skin at ${at.map(part => part.toFixed(1))} looks out`,
    );
  // from the middle of the way no sheet stands before the visitor; beside it and over it one does
  const rock = new GeometryBuilder();
  rockChamber(rock, { ...HALL, skin: 0.6 });
  const { position } = rock.parts(false),
    shape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position.slice(plain * 9)), 3)),
    mesh = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide })),
    meets = (y, z) => new Raycaster(new Vector3(-1, y, z), new Vector3(1, 0, 0)).intersectObject(mesh).length;
  assert.equal(meets(4.5, 0.3), 0);
  assert.ok(meets(7, 0.3) > 0 && meets(4.5, 3.1) > 0);
});
