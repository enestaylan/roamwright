// Floors in slabs: how large those are is told in words and refused where it cannot be seen; what a smooth floor gives back of its lamps, and a pale one of their light.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SURFACE } from '../geometry/builder/city-surface.js';
import { SIZED, slabSeed, stuffOver, stuffSeed } from '../geometry/builder/stuff-seeds.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { floorGleams, sheenOf, thrownBack } from '../geometry/premises/floor-gleams.js';
import { polygonArea } from '../math/plane/polygon.js';
import { griddedParts } from '../math/plane/polygon-cut.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { bakeInteriorLightBuffers } from '../math/light/interior-bake.js';
import { gleamMaterial, gleamMesh } from '../rendering/premises/gleam-material.js';
import { cityWalls } from '../rendering/towns/city-wall-shader.js';

test('a stuff is told the size of its slabs or tiles only where it can show it', () => {
  for (const word of ['slab', 'tile'])
    for (const surface of Object.keys(SURFACE)) {
      const told = () => stuffSeed({ surface, [word]: word === 'slab' ? [0.6, 0.3] : 0.2 });
      if (surface in SIZED[word]) assert.equal(told(), word === 'slab' ? slabSeed([0.6, 0.3]) : 20);
      else assert.throws(told, { name: 'RangeError', message: new RegExp(`"${surface}" cannot show a .${word}`) });
    }
  assert.throws(() => stuffSeed({ slab: [1, 1] }), RangeError); // paint, where nothing is said
  for (const surface of Object.keys(SIZED.slab)) {
    assert.match(cityWalls, new RegExp(`kind == ${SURFACE[surface]}\\b|${surface}`));
    assert.equal(stuffSeed({ surface }), slabSeed([1.2, 0.6]));
  }
});

test('of another surface nothing goes over of the size of the slabs under it', () => {
  const marble = { surface: 'marble', slab: [0.6, 0.3], wear: 0.1 };
  assert.deepEqual(stuffOver(marble, { colour: 1 }), { ...marble, colour: 1 });
  assert.deepEqual(stuffOver(marble, { surface: 'paint' }), { surface: 'paint', wear: 0.1 });
  assert.deepEqual(stuffOver({ surface: 'render', seed: 5 }, { surface: 'paint' }), { surface: 'paint', seed: 5 });
  assert.deepEqual(stuffOver(marble, undefined), marble);
});

const hall = (floor, lamps = {}) =>
  readBuilding({
    name: 'hall',
    outline: [[0, 0], [8, 0], [8, 6], [0, 6]],
    storeys: [{ height: 3.4, rooms: { name: 'hall', floor, doors: [{ at: [4, 0] }], lamps: { every: 3, size: 0.2, ...lamps } } }],
  }); // prettier-ignore

test('a polished floor mirrors the lamps over it, a dull one none', () => {
  assert.equal(sheenOf({ surface: 'paint' }), null);
  assert.equal(sheenOf({ surface: 'vinyl', sheen: 0.2 }), 0.2);
  assert.equal(sheenOf({ surface: 'marble', sheen: null }), null);
  assert.ok(sheenOf({ surface: 'marble', wear: 0.5 }) > sheenOf({ surface: 'marble', wear: 0 }));
  const cellOf = floor => {
    const plan = hall(floor);
    return buildCell(plan, plan.cells[0]);
  };
  assert.equal(cellOf({ surface: 'tile' }).gleams.length, 0);
  assert.equal(floorGleams([]), null);
  const { gleams, lamps } = cellOf({ surface: 'marble', slab: [0.6, 0.3] });
  assert.equal(gleams.length, lamps.length);
  for (const { y, up } of gleams) assert.ok(Math.abs(y) < 0.01 && up > 2.8 && up < 3.4);
  const light = { value: 1 },
    mesh = gleamMesh(floorGleams(gleams), gleamMaterial({ light }));
  assert.equal(mesh.geometry.index.count, gleams.length * 6);
  assert.equal(mesh.material.uniforms.uLight.value, light);
  assert.ok(mesh.geometry.boundingBox.max.x <= 8 && mesh.geometry.boundingBox.min.x >= 0);
});

test('a pale floor lights the ceiling over it, a black one hardly', () => {
  const ceilingOver = (colour, bounce) => {
    const plan = hall({ surface: 'tile', colour }, { bounce }),
      { lamps, bounds } = buildCell(plan, plan.cells[0]),
      at = { position: new Float32Array([4, 3.3, 3]), normal: new Float32Array([0, -1, 0]) };
    return bakeInteriorLightBuffers({ ...at, lamps, bounds, occluders: [] }).lamp[1];
  };
  const [none, black, white] = [ceilingOver(0xffffff, 0), ceilingOver(0x101010, 1), ceilingOver(0xf4efe4, 1)];
  assert.ok(black < none * 1.1 + 0.02, `${black} ${none}`);
  assert.ok(white > none + 0.1, `${white} ${none}`);
});

test('lamps stand as close along x and along z as their room says', () => {
  const across = every => {
    const plan = hall({ surface: 'tile' }, { every }),
      { lamps } = buildCell(plan, plan.cells[0]);
    return ['x', 'z'].map(axis => new Set(lamps.map(lamp => lamp[axis].toFixed(2))).size);
  };
  assert.deepEqual(across(2), [4, 3]);
  assert.deepEqual(across([1.6, 3]), [5, 2]);
});

test('a floor is cut small without losing any of it, and gives back more light the paler it is', () => {
  const floor = [[[0, 0], [0, 3], [5, 3], [5, 0]]], // prettier-ignore
    pieces = griddedParts(floor, 1.3),
    whole = pieces.reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0);
  assert.equal(pieces.length, 12);
  assert.ok(Math.abs(whole - 15) < 1e-6);
  for (const piece of pieces)
    for (const axis of [0, 1]) assert.ok(Math.max(...piece.map(at => at[axis])) - Math.min(...piece.map(at => at[axis])) <= 1.3);
  const under = colour => thrownBack(floor, { floor: colour, shine: [1, 0.95, 0.85], bounce: 1, power: 1, many: 4, y: 2.8 });
  assert.ok(under(0xe2dccf).g > 2 * under(0x6a6a6a).g);
  assert.ok(Math.abs(Math.PI * under(0xffffff).round ** 2 - 15 / 4) < 1e-9);
});
