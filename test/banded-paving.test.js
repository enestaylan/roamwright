import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bandedPaving } from '../geometry/ground/banded-paving.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';

const areaOf = aprons => aprons.reduce((sum, { outline }) => sum + Math.abs(polygonArea(outline)), 0),
  near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} for ${b}`);

test('squares and bands cover the court once, whatever its measure', () => {
  const forms = [
    {},
    { bays: [4, 2], bay: [6.2, 5.2], band: 0.55, at: [2, -9.8], y: -0.5 },
    { bays: [8, 8], bay: [1, 1], band: 0, other: { surface: 'granite' } },
  ];
  for (const form of forms) {
    const { aprons, size } = bandedPaving(form),
      [left, back] = form.at ?? [0, 0];
    near(areaOf(aprons), size[0] * size[1]);
    for (let u = 0.05; u < 1; u += 0.0731)
      for (let v = 0.05; v < 1; v += 0.0917) {
        const over = aprons.filter(({ outline }) => insidePolygon(outline, left + u * size[0], back + v * size[1]));
        assert.equal(over.length, 1);
        assert.equal(over[0].y, form.y ?? 0);
      }
  }
});

test('its middles lie on slabs and its crossings on bands, and every second square may be another stone', () => {
  const court = bandedPaving({ bays: [4, 2], slab: { surface: 'flags' }, strip: { surface: 'setts' }, other: { surface: 'granite' } }),
    at = ([x, z]) => court.aprons.find(({ outline }) => insidePolygon(outline, x, z)).surface;
  assert.deepEqual(court.middles.map(at), ['flags', 'granite', 'flags', 'granite', 'granite', 'flags', 'granite', 'flags']);
  assert.equal(court.crossings.length, 15);
  assert.ok(court.crossings.every(place => at(place) === 'setts'));
});
