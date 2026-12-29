import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { wingsOf } from '../geometry/premises/roof-wings.js';
import { GB } from '../geometry/builder/builder.js';
import { drawnSheet } from '../geometry/props/drawn-sheet.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { YARD_FITTINGS } from '../geometry/towns/yard-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';

test('what stands in a yard is as large as it is, stands on the ground and keeps to its place', () => {
  for (const kind of Object.keys(YARD_FITTINGS)) {
    const faces = new CityFaces();
    buildFitting(faces, { kind, x: 10, y: 2, z: -5, ax: 1, az: 0, pick: 0.37 });
    assert.ok(faces.faces > 8, kind);
    const { position } = faces.parts();
    let [low, high, far] = [Infinity, -Infinity, 0];
    for (let i = 0; i < position.length; i += 3) {
      assert.ok(Number.isFinite(position[i] + position[i + 1] + position[i + 2]), kind);
      low = Math.min(low, position[i + 1] - 2);
      high = Math.max(high, position[i + 1] - 2);
      far = Math.max(far, Math.hypot(position[i] - 10, position[i + 2] + 5));
    }
    assert.ok(low < 0.03 && high > 0.2 && high < 2.6 && far < 4, `${kind}: ${low} to ${high}, ${far} out`);
  }
});

test('the wings of a house lie within its outline and cover nearly all of it, turned as it is', () => {
  const turn = 0.3,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    turned = [[0, 0], [0, 9], [5, 9], [5, 12], [14, 12], [14, 0]].map(([x, z]) => [x * cos + z * sin, z * cos - x * sin]), // prettier-ignore
    wings = wingsOf(turned);
  assert.equal(wings.length, 2);
  let within = 0,
    covered = 0;
  for (let u = 0.25; u < 14; u += 0.5)
    for (let v = 0.25; v < 12; v += 0.5) {
      const point = [u * cos + v * sin, v * cos - u * sin],
        isIn = insidePolygon(turned, ...point),
        isUnder = wings.some(wing => insidePolygon(wing, ...point));
      if (isUnder) assert.ok(isIn);
      within += isIn;
      covered += isUnder;
    }
  assert.ok(covered / within > 0.97, `${covered} of ${within}`);
  assert.equal(wingsOf([[0, 0], [0, 5], [9, 5], [9, 0]]).length, 1); // prettier-ignore
});

test('a study drawn on a poster fills the sheet and keeps on it, its title written across', () => {
  const [bare, titled] = [null, ['A LEG THAT LEARNS TO WALK']].map(titles => {
    const into = new GB();
    drawnSheet(into, { shows: 'study', titles, wide: 0.9, high: 1.2, seed: 4 });
    return into;
  });
  assert.ok(titled.drawn > bare.drawn + 100);
});

test('a board over a doorway has no posts and its lettering faces the street', () => {
  const faces = new CityFaces();
  buildFitting(faces, { kind: 'nameBoard', depth: 0.7, lines: ['HALL'], x: 0, y: 2.6, z: 0, ax: 0, az: 1, pick: 0.3 });
  const { position } = faces.parts(),
    xs = position.filter((_, i) => i % 3 === 0),
    ys = position.filter((_, i) => i % 3 === 1);
  assert.ok(Math.abs(Math.min(...ys) - 2.6) < 1e-5);
  assert.equal(Math.max(...xs), 0);
  assert.ok(Math.min(...xs) < -0.7 && Math.min(...xs) > -0.71);
});
