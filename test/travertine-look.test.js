// How a house's own travertine is told to the ground's and the walls' shader: what is not named stays as every other town has it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TRAVERTINE, cityUniforms, travertineUniforms } from '../rendering/towns/city-material.js';
import { cityTravertine } from '../rendering/towns/city-travertine.js';

const read = uniforms => uniforms.uTravertine.value.toArray();

test('a town that says nothing has slabs of all hues and no veins over them', () => {
  assert.deepEqual(read(cityUniforms()), [TRAVERTINE.hues, TRAVERTINE.veins]);
  assert.deepEqual([TRAVERTINE.hues, TRAVERTINE.veins], [1, 0]);
});

test('a look changes only what it names, for a town and for one house in it', () => {
  assert.deepEqual(read(travertineUniforms({ veins: 0.4 })), [1, 0.4]);
  assert.deepEqual(read(cityUniforms({ travertine: { hues: 0.2 } })), [0.2, 0]);
  const town = cityUniforms(),
    house = { ...town, ...travertineUniforms({ hues: 0 }) };
  assert.deepEqual(read(town), [1, 0], 'the town keeps its own');
  assert.equal(house.uDetail, town.uDetail, 'and shares its light and grain');
});

test('both numbers reach the stone', () => {
  assert.match(cityTravertine, /uTravertine\.x/);
  assert.match(cityTravertine, /uTravertine\.y/);
});
