import assert from 'node:assert/strict';
import test from 'node:test';
import { createShoreBend } from '../geometry/land/coast-wander.js';
import { measureOutline, traceZero } from '../geometry/ground/outline-measure.js';
import { createShoreOutland } from '../geometry/land/shore-outland.js';
import { createNoise } from '../math/numbers/noise.js';

const noise = createNoise(11),
  SEA = 0.5,
  // a shore drawn with a ruler: land south of it, rising, with a hill every fifty metres
  heightAt = (x, z) => Math.max(-6, Math.min(30, (z - 20) * 0.3)) + (z > 80 ? 3 * Math.sin(x * 0.12) : 0),
  tint = (x, z, height) => [height < SEA ? 60 : 160, 140, 100],
  place = { centerX: 5000, centerZ: -3000, size: 400, segments: 100, reach: 3000 },
  outland = (more = {}) =>
    createShoreOutland({
      ...place,
      heightAt: (x, z) => heightAt(x - place.centerX, z - place.centerZ),
      tint,
      sea: SEA,
      noise,
      ...more,
    });

test('its first points are the edge of the square, at the height and colour of the square', () => {
  const { positions, boundary, heightAt: country } = outland(),
    row = place.segments + 1;
  assert.equal(boundary.length, 4 * place.segments);
  boundary.forEach((vertex, i) => {
    const x = place.centerX - 200 + (vertex % row) * 4,
      z = place.centerZ - 200 + Math.floor(vertex / row) * 4;
    assert.ok(Math.hypot(positions[3 * i] - x, positions[3 * i + 2] - z) < 1e-3);
    assert.equal(country(x, z), heightAt(x - place.centerX, z - place.centerZ));
  });
});

test('it covers the country once, with every triangle facing up', () => {
  const { positions, indices } = outland();
  let covered = 0,
    reach = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(corner => 3 * indices[i + corner]),
      up =
        (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a]) -
        (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]);
    assert.ok(up > -1e-3, `triangle ${i / 3} faces down`);
    covered += up / 2;
    reach = Math.max(reach, positions[a] - place.centerX, positions[b] - place.centerX);
  }
  assert.ok(reach >= place.reach);
  const whole = (2 * reach) ** 2 - place.size ** 2;
  assert.ok(Math.abs(covered / whole - 1) < 1e-4, `${covered} of ${whole} square metres`);
});

test('a ruled shore wanders once it has left the square, the same way each time', () => {
  const area = { x0: place.centerX + 700, z0: place.centerZ - 1050, size: 2100 }, // past the reach over which it begins to
    longest = field => Math.max(...traceZero(field, area, 14).map(line => measureOutline(line.points, line).run)),
    { heightAt: country } = outland(),
    again = outland().heightAt,
    other = outland({ seed: 3 }).heightAt;
  assert.ok(longest((x, z) => heightAt(x - place.centerX, z - place.centerZ) - SEA) > 1900, 'the drawn shore measures as ruled');
  const free = longest((x, z) => country(x, z) - SEA);
  assert.ok(free < 420, `the longest straight run is ${Math.round(free)} m`);
  let differ = 0;
  for (let x = -2700; x <= 2700; x += 90) {
    assert.equal(country(place.centerX + x, place.centerZ + 60), again(place.centerX + x, place.centerZ + 60));
    if (country(place.centerX + x, place.centerZ + 60) !== other(place.centerX + x, place.centerZ + 60)) differ++;
  }
  assert.ok(differ > 20);
});

test('nothing is bent where the shore is not free', () => {
  const bend = createShoreBend({ noise, freeAt: x => (x < 0 ? 0 : 1) }),
    out = [0, 0];
  assert.deepEqual(bend(-40, 70, out), [-40, 70]);
  assert.notDeepEqual([...bend(40, 70, out)], [40, 70]);
});
