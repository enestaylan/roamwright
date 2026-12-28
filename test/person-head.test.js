import assert from 'node:assert/strict';
import test from 'node:test';
import { STRAND } from '../geometry/people/hair-ribbon.js';
import { browsOf } from '../geometry/people/face-hair.js';
import { rootsOf } from '../geometry/people/hair-shade.js';
import { growPersonHair } from '../geometry/people/person-hair.js';
import { buildPersonHead } from '../geometry/people/person-head.js';
import { mulberry32 } from '../math/numbers/random.js';
import { personStrands } from '../rendering/materials/person-strands.js';
import { FACES } from './person-faces.js';

const linear = hex => [16, 8, 0].map(s => (((hex >> s) & 255) / 255) ** 2.2);
const set = (p, out) => {
  for (let k = 0; k < 3; k++) out[k] = p[k];
  return out;
};
const made = (face, seed = 7) => {
  const hair = { ...face.hair, colour: linear(face.hair.colour) },
    look = { ...face, skin: linear(face.skin), lips: linear(face.lips), iris: linear(face.iris), hair: hair.colour, roots: rootsOf(hair) },
    head = buildPersonHead({ ...look, chance: mulberry32(seed) }, set);
  return { head, flesh: head.flesh.parts(), locks: growPersonHair(hair, head, set, mulberry32(seed)).parts() };
};

test('every kind of face and its hair are whole: finite points, bones that carry all of each, corners that exist', () => {
  for (const [name, face] of Object.entries(FACES)) {
    const { flesh, locks } = made(face);
    for (const part of [flesh, locks]) {
      const count = part.position.length / 3;
      assert.ok(part.position.every(Number.isFinite), name);
      assert.ok(
        part.index.every(i => i < count),
        name,
      );
      for (let i = 0; i < count; i++)
        assert.equal(
          [0, 1, 2, 3].reduce((sum, k) => sum + part.skinWeight[i * 4 + k], 0),
          255,
          name,
        );
    }
  }
});

test('the same person comes out the same, and another seed gives another face', () => {
  const [a, b, c] = [made(FACES.man), made(FACES.man), made(FACES.man, 8)];
  assert.deepEqual(a.flesh.position, b.flesh.position);
  assert.deepEqual(a.locks.position, b.locks.position);
  assert.notDeepEqual(a.flesh.position, c.flesh.position);
});

test('no grain of the screen thins hair: its ends are strands with an edge, never a cloud of dots', () => {
  const { color } = personStrands({ wear: { declarations: '', color: '' } });
  assert.ok(color.includes('discard'));
  assert.ok(!color.includes('gl_FragCoord'));
});

test('the skin under a hairline and under the brows has their shade, and the bare brow none', () => {
  const look = { cut: 'tail', colour: [0, 0, 0] },
    roots = rootsOf(look),
    brows = browsOf(look);
  assert.ok(roots(0, 76, 70) > 0.6, 'just inside the hairline');
  assert.equal(roots(0, 50, 80), 0);
  assert.ok(brows(28, 20, 88) > 0.3 && brows(-28, 20, 88) > 0.3);
  assert.ok(brows(28, 40, 88) < 0.01 && brows(0, 20, 95) < 0.1);
  assert.equal(browsOf({ ...look, brow: 0 })(28, 20, 88), 0);
});

test('from farther off the locks are drawn before any single hair, which cast no shade', () => {
  const hair = { ...FACES.woman.hair, colour: linear(FACES.woman.hair.colour) },
    { head } = made(FACES.woman),
    grown = growPersonHair(hair, head, set, mulberry32(3)),
    kinds = [];
  for (let i = grown.always; i < grown.corners.length; i++) kinds.push(grown.aRun[grown.corners[i] * 4 + 3]);
  const first = kinds.indexOf(STRAND.single);
  assert.ok(first > kinds.length / 2);
  assert.ok(kinds.slice(first).every(kind => kind === STRAND.single));
});

test('hair casts its shade with some of its locks, and with none that hang before the face', () => {
  const look = { ...FACES.woman.hair, cut: 'fringe', colour: [0.1, 0.1, 0.1] },
    { head } = made(FACES.woman),
    grown = growPersonHair(look, head, set, mulberry32(3)),
    at = grown.parts().position;
  assert.ok(grown.shade.length > 300 && grown.shade.length < 0.3 * grown.corners.length);
  for (const i of grown.shade) {
    const [x, y, z] = at.subarray(i * 3, i * 3 + 3);
    assert.ok(!(z > 60 && y < 45 && y > -90 && Math.abs(x) < 50), `a lock at ${[x, y, z]}`);
  }
});
