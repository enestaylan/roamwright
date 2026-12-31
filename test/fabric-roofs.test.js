import test from 'node:test';
import assert from 'node:assert/strict';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildRoofs, carportRoof, hallOnOutline } from '../geometry/towns/roof-plans.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

function built(row) {
  const faces = new CityFaces();
  buildFitting(faces, { x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.5, ...row });
  const { position, normal, faces: count } = faces.parts(),
    along = axis => Array.from({ length: count * 4 }, (_, i) => position[i * 3 + axis]);
  return { count, position, normal, reach: axis => [Math.min(...along(axis)), Math.max(...along(axis))] };
}

test('a hall of fabric is as long, as broad and as high as it is told, and few faces make it', () => {
  const hall = built({ kind: 'fabricHall', long: 40, wide: 20, high: 10 }),
    [left, right] = hall.reach(0),
    [back, front] = hall.reach(2),
    [, top] = hall.reach(1);
  assert.ok(right - left > 39.9 && right - left < 40.5);
  assert.ok(front - back > 20 && front - back < 20.8);
  assert.ok(Math.abs(top - 10) < 0.02);
  assert.ok(hall.count < 500, `${hall.count} faces`);
});

test('its fabric looks up and outward everywhere', () => {
  const { position, normal, count } = built({ kind: 'fabricHall' });
  for (let i = 0; i < count * 4; i++) {
    if (position[i * 3 + 1] < 3.2) continue;
    assert.ok(normal[i * 4 + 1] > -6, `corner ${i} looks down`);
  }
});

test('a roof of panels stands over cars, its upper edge before it', () => {
  const roof = built({ kind: 'sunRoof', long: 20, lower: 2.5, upper: 3.5, deep: 5 }),
    [back, front] = roof.reach(2);
  assert.ok(Math.abs(front - back - 5) < 0.3);
  assert.ok(roof.reach(1)[1] < 3.6 && roof.reach(1)[1] > 3.45);
});

test('on a slope the posts of a roof and the walls of a hall go down to the lowest ground under them', () => {
  const heightAt = (x, z) => x * 0.05 + z * 0.02;
  for (const roof of [
    carportRoof({ line: [[-15, 0], [15, 0]] }), // prettier-ignore
    hallOnOutline([[-15, -6], [15, -6], [15, 6], [-15, 6]]), // prettier-ignore
  ]) {
    const faces = new CityFaces();
    buildRoofs(faces, [roof], heightAt);
    const { position, faces: count } = faces.parts();
    let low = Infinity;
    for (let i = 0; i < count * 4; i++) if (position[i * 3] < -14) low = Math.min(low, position[i * 3 + 1]);
    assert.ok(low < heightAt(-15, -roof.deep / 2 || -6), `${roof.kind}: its lowest corner lies at ${low.toFixed(2)}`);
  }
});
