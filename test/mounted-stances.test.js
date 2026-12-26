/** A company in the saddle: seated astride with both soles alike, taller when it stands, and one draw for all of it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { createMountedCompany, SADDLE } from '../rendering/people/mounted-stances.js';

const { buildBody } = createFigureBuilder(),
  look = { garb: 'leather', c1: 0x4a3e30, c2: 0x33291f, skin: 0x8c6a52, w: 0.84 },
  attitude = { bow: 0.1, nod: 0, arms: 0, fore: -0.6 };

function bounds({ array }) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < array.length; i++) {
    low[i % 3] = Math.min(low[i % 3], array[i]);
    high[i % 3] = Math.max(high[i % 3], array[i]);
  }
  return { low, high };
}

test('a rider sits astride and stands up in his stirrups', () => {
  const { mesh, close } = createMountedCompany({
      count: 3,
      look,
      seed: 4,
      buildBody,
      seated: attitude,
      stances: [{ ...attitude, reach: [0.6, 0.6] }],
    }),
    seated = bounds(mesh.geometry.attributes.position),
    [standing] = mesh.geometry.morphAttributes.position.map(bounds),
    foot = SADDLE.hip + SADDLE.astride[1] - SADDLE.hip;
  assert.equal(close, null);
  assert.equal(mesh.count, 3);
  assert.ok(Math.abs(seated.low[1] - foot) < 0.08, `his soles at ${seated.low[1]}, asked for at ${foot}`);
  assert.ok(Math.abs(standing.low[1] - (SADDLE.hip - 0.6)) < 0.08, `${standing.low[1]}`);
  assert.ok(seated.high[0] - seated.low[0] > 0.5 && Math.abs(seated.high[0] + seated.low[0]) < 0.12);
});
