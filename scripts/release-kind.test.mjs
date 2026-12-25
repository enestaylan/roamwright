import assert from 'node:assert/strict';
import test from 'node:test';
import { higher, kindOf, offeredBy } from './release-kind.mjs';

const WALL = `/**
 * A wall.
 *
 * @param {object} [options]
 * @param {number} [options.height] In metres.
 */
export function buildWall({ height = 2 } = {}) {
  return height;
}
export { one, two as three };
`;
const at = (...modules) => new Set(modules.flatMap(([file, text]) => [...offeredBy(file, text)]));

test('a module offers its path, its exported names and the options it documents', () => {
  assert.deepEqual(
    [...offeredBy('geometry/wall.js', WALL)],
    [
      'geometry/wall.js',
      'geometry/wall.js buildWall',
      'geometry/wall.js one',
      'geometry/wall.js three',
      'geometry/wall.js option options.height',
    ],
  );
});

test('a release is major when something is gone, minor when something is added, else a patch', () => {
  const was = at(['geometry/wall.js', WALL]);
  const kind = (text, version = '1.2.3', file = 'geometry/wall.js') => kindOf(was, at([file, text]), version).kind;
  assert.equal(kind(WALL.replace('return height', 'return height * 1')), 'patch');
  assert.equal(kind(`${WALL}export const thick = 1;\n`), 'minor');
  assert.equal(kind(WALL.replace('buildWall', 'raiseWall')), 'major', 'a renamed function');
  assert.equal(kind(WALL.replaceAll('height', 'tall')), 'major', 'a renamed option');
  assert.equal(kind(WALL, '1.2.3', 'geometry/walls/wall.js'), 'major', 'a moved module');
  assert.equal(kind(WALL, '0.543.0'), 'major', 'the first after a 0.x is 1.0.0');
});

test('a kind asked for by hand may raise what the change is, never lower it', () => {
  assert.equal(higher('patch', 'minor'), 'minor');
  assert.equal(higher('major', 'patch'), 'major');
  assert.equal(higher('minor', ''), 'minor');
});
