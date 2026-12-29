// A whole stair has rails on its exposed edges, never at the joints between sectors or across a turn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { movedOffRoads } from '../geometry/ground/beside-roads.js';
import { landingSlabs } from '../geometry/ground/fitted-ways.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { flightsAlong, flightsBeside, flightsRound, guardFlight, layFlight } from '../geometry/ground/outdoor-flight.js';
import { insidePolygon } from '../math/plane/polygon.js';

const run = { from: [0, 0], to: [0, 4], width: 3, steps: 8, y0: 0, y1: 1.2 };

test('rails at both ends and the middle of a wide fan, cheeks at the ends alone', () => {
  for (const y1 of [-1, 1]) {
    const fan = guardFlight({ ...run, from: [0, 6], round: [0, 0], spread: 1.4, y1, rail: { at: [0.5], high: 1.1 } }),
      parts = flightsRound(fan).map(layFlight);
    assert.equal(parts.flatMap(part => part.solids).length, 3);
    assert.equal(parts.flatMap(part => part.walls).length, 2);
    for (const part of [parts[0], parts.at(-1)]) {
      assert.equal(part.solids.length, 1);
      assert.equal(part.walls.length, 1);
    }
    assert.equal(fan.rail.high, 1.1);
  }
});

test('an exposed stair reaches below the lower bank, and keeps a handrail specified by the house', () => {
  const faces = new CityFaces(),
    f = layFlight(guardFlight({ ...run, rail: { at: [0.35] } }), { groundAt: x => (x < -1.6 ? -2 : 0) });
  assert.equal(f.solids.length, 3);
  f.build(faces);
  const { position } = faces.parts();
  assert.ok(position.every(Number.isFinite));
  assert.ok(position.some((v, i) => i % 3 === 1 && v < -2));
});

test('a level turn has a full landing between straight runs, including the outer corner', () => {
  const stairs = flightsAlong(
      [
        [0, 0, 0],
        [0, 0.1, 1],
        [0, 1, 6],
        [6, 2, 6],
      ],
      { width: 2.6, landing: 3 },
    ),
    slabs = landingSlabs(stairs, { heightAt: () => 1 });
  assert.equal(stairs.length, 2);
  assert.deepEqual(stairs[0].to, [0, 4.5]);
  assert.deepEqual(stairs[1].from, [1.5, 6]);
  const landing = slabs.find(s => s.y === 1);
  assert.ok(insidePolygon(landing.points, -1.2, 7.2));
  assert.ok(insidePolygon(landing.points, 0, 6));
});

test('a stair between two roads fits both ends without losing risers', () => {
  const line = [[0, 0, 0], [0, 1.2, 6]]; // prettier-ignore
  assert.equal(movedOffRoads(line, (_x, z) => z > 4, 4, 3)[0][2], 0);
  const [fit] = flightsBeside([run], (_x, z) => z < 0.3 || z > 3.7, { most: 1, trim: true });
  assert.equal(fit.steps, run.steps);
  assert.ok(fit.from[1] >= 0.3 && fit.to[1] <= 3.7);
});

test('stairs on and beyond the seam have one set of rails and continuous walking heights', () => {
  const flights = [16, 26].map(z => guardFlight({ ...run, from: [0, z - 2], to: [0, z + 2] })),
    country = layCountry({ size: 32, flights, round: { size: 128, cell: 8 } });
  assert.equal(country.solids.length, 4);
  for (const z of [16, 26]) {
    assert.equal(country.heightAt(0, z - 0.1), 0.6);
    assert.equal(country.heightAt(0, z + 0.1), 0.75);
    let posts = 0;
    for (const [i, box] of country.tiles.entries()) {
      if (box.x0 > 0 || box.x1 <= 0 || box.z0 > z || box.z1 <= z) continue;
      const { position } = country.buildTile(i).parts();
      if (position.some((v, k) => k % 3 === 1 && v > 2 && Math.abs(position[k + 1] - z) < 2.1)) posts++;
    }
    assert.equal(posts, 1);
  }
});
