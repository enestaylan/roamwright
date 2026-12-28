/** A town seen from far off, from its outline to its draws, and the street maps of several towns in one texture. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshBasicMaterial } from 'three';
import { outlineTown } from '../geometry/towns/roof-cells.js';
import { createFarTown } from '../rendering/towns/far-town.js';
import { packStreetMaps } from '../rendering/towns/street-atlas.js';

const WHITE = [1, 1, 1],
  BROWN = [0.3, 0.2, 0.1],
  origin = { x: 100, z: 200 };

const outline = () =>
  outlineTown({
    origin,
    colours: [WHITE, BROWN],
    base: 8,
    cell: 10,
    parts: { box: [{ x: 103, y: 8, z: 204, sy: 6, col: WHITE }], dome: [{ x: 115, y: 14, z: 204, sy: 8, col: BROWN }] },
    meshes: [{ position: [95, 13, 204], color: BROWN }],
    lights: [{ x: 101.2, y: 12.4, z: 203.8 }],
    houses: [
      { x: 103, z: 204, h: 5.2, seed: 1, litP: 1 },
      { x: 103, z: 204, h: 5.2, seed: 1, litP: 0 },
    ],
  });

test('a built town is outlined from its parts, its meshes, its lights and the houses that are lit', () => {
  const { cell, roofs, lamps } = outline();
  assert.equal(cell, 10);
  assert.deepEqual(roofs, [
    [0, 0, 6, 0],
    [1, 0, 10, 1],
    [-1, 0, 5, 1],
  ]);
  assert.deepEqual(lamps[0], [1, 4, 4], 'a lamp stays where it is');
  assert.equal(lamps.length, 2, 'one of the two houses is lit');
  assert.equal(lamps[1][2], 4);
});

test('its blocks and lamps stand on the far ground, and the lamps are lit with the night', () => {
  const night = { value: 0 },
    { roofs, lamps, cell } = outline(),
    town = createFarTown({
      roofs,
      lamps,
      cell,
      colours: [WHITE, BROWN],
      origin,
      ground: () => 3,
      material: new MeshBasicMaterial(),
      night,
    });
  town.blocks.geometry.computeBoundingBox();
  const { min, max } = town.blocks.geometry.boundingBox;
  assert.deepEqual([min.x, max.x, min.z, max.z], [90, 120, 200, 210]);
  assert.ok(Math.abs(min.y - 1) < 1e-5 && Math.abs(max.y - 13) < 1e-5);
  assert.equal(town.blocks.castShadow, false);
  assert.deepEqual([...town.lights.geometry.attributes.position.array.slice(0, 3)], [101, 7, 204]);
  town.tick();
  assert.equal(town.lights.visible, false);
  night.value = 0.6;
  town.tick();
  assert.deepEqual([town.lights.visible, town.lights.material.opacity], [true, 0.6]);
});

test('street maps lie side by side, and one that may go dark has a copy with no lanterns', () => {
  const map = (width, depth, value, dark) => ({ width, depth, dark, data: new Uint8Array(width * depth * 4).fill(value) }),
    maps = [map(2, 1, 10, true), map(3, 2, 20, false)],
    atlas = packStreetMaps(maps, { gap: 4 }),
    { width, height, data } = atlas.image,
    texel = (x, y) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];
  assert.deepEqual([width, height], [2 + 4 + 2 + 4 + 3, 2]);
  assert.deepEqual([maps[0].x0, maps[0].darkX0, maps[1].x0, maps[1].darkX0], [0, 6, 12, undefined]);
  assert.deepEqual(texel(1, 0), [10, 10, 10, 10]);
  assert.deepEqual(texel(7, 0), [10, 10, 0, 10]);
  assert.deepEqual(texel(3, 0), [0, 0, 0, 0], 'between two maps there is nothing');
  assert.deepEqual(texel(0, 1), [0, 0, 0, 0], 'nor under a shallower one');
  assert.deepEqual(texel(14, 1), [20, 20, 20, 20]);
  assert.equal(maps[0].data, null);
});
