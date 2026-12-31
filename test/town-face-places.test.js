import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CityFaces } from '../geometry/builder/city-surface.js';

const SQUARE = [
  [0, 0, 0],
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
];

test('a face whose corner lies at no place is told, not left out without a word', () => {
  const faces = new CityFaces();
  faces.face(SQUARE);
  assert.equal(faces.parts().faces, 1);
  faces.face(SQUARE.map(([x, y, z]) => [x + 3, y === 1 ? NaN : y, z]));
  assert.throws(() => faces.parts(), /lies at no place: \[3,0,0\] \[4,0,0\] \[3,NaN,0\] \[4,NaN,0\]/);
});
