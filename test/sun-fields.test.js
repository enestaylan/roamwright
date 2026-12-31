import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildPlainHouse } from '../geometry/towns/plain-house.js';
import { sunFields } from '../geometry/towns/sun-fields.js';
import { insidePolygon } from '../math/plane/polygon.js';

// a hall with a yard cut into its long side
const HALL = [[0, 0], [0, 30], [60, 30], [60, 0], [40, 0], [40, 14], [20, 14], [20, 0]]; // prettier-ignore
const cornersOf = faces => {
  const { position, faces: count } = faces.parts();
  return Array.from({ length: count * 4 }, (_, i) => position.slice(i * 3, i * 3 + 3));
};

test('fields of panels lie on the roof, clear of its rim and of the yard cut into it, and look up', () => {
  for (const points of [HALL, [...HALL].reverse()]) {
    const faces = new CityFaces();
    sunFields(faces, { points, y: 9 });
    const corners = cornersOf(faces),
      { normal } = faces.parts();
    assert.ok(faces.faces > 12 && faces.faces < 60, `${faces.faces} fields`);
    for (const [i, [x, y, z]] of corners.entries()) {
      assert.ok(insidePolygon(points, x, z), `a corner at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      assert.ok(y > 9.1 && y < 9.8);
      assert.ok(normal[i * 4 + 1] > 100, 'it looks up');
    }
  }
});

test('a plain house has them on its flat roof where it is told so', () => {
  const built = panels => {
    const walls = new CityFaces();
    buildPlainHouse({ walls, panes: new CityFaces({ panes: true }) }, { points: HALL, y: 0, storeys: 2, roof: { panels } });
    return walls.faces;
  };
  assert.ok(built(true) > built(false) + 10);
});
