import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { cutOf } from '../geometry/people/hair-choice.js';
import { alongEdge, brushedUp, comesUp, surfaceOf, trimmed } from '../geometry/people/hair-combed.js';
import { scalp } from '../geometry/people/hair-cuts.js';
import { hiddenIn, manyOf } from '../geometry/people/hair-ribbon.js';
import { rootsAlong } from '../geometry/people/hair-roots.js';
import { headMesh } from '../geometry/people/head-mesh.js';
import { lidShare } from '../geometry/people/person-eyes.js';
import { growPersonHair } from '../geometry/people/person-hair.js';

const BLACK = [0.01, 0.01, 0.01],
  LOOK = {
    cut: 'combed',
    combed: 'left',
    fade: { from: 98, to: -6, least: 1, sides: 9.5 },
    hairline: { square: 1, edge: 9 },
    quiff: 4,
    colour: BLACK,
    brow: 0,
  },
  same = (p, out) => {
    for (let k = 0; k < 3; k++) out[k] = p[k];
    return out;
  },
  mesh = headMesh();
const grown = more => growPersonHair({ ...LOOK, ...more }, { mesh, warp: same, lidShare }, same, mulberry32(1));

test('hair brushed up stands highest over the brow, lies down at the crown, and rises from its own edge', () => {
  const cut = cutOf(LOOK),
    high = surfaceOf(LOOK, cut)(1, 1);
  assert.ok(brushedUp(cut, [10, 90, 60]) > 0.9 && brushedUp(cut, [10, 100, -60]) === 0);
  assert.ok(high([10, 105, 55]) > high([10, 110, -60]) + 2);
  assert.ok(high([0, 72, 88]) < high([0, 95, 70]));
  assert.ok(comesUp(4) < 0.3 && comesUp(40) === 1, 'short hair does not reach the height of the long');
});

test('along its front edge hair runs with the edge and never down out over the brow', () => {
  const cut = cutOf(LOOK),
    [way, plain] = [
      [0, 0, 0],
      [0, 0, 0],
    ],
    at = [20, 74, 84];
  cut.flow(at, plain);
  alongEdge(cut)(at, way);
  assert.ok(way[1] >= plain[1] && way[1] > 0, `it goes ${way}`);
});

test('a lock that would end on the bare brow is cut off at the line', () => {
  const cut = cutOf(LOOK),
    points = [110, 100, 90, 80, 70, 60, 50].map(y => [0, y, 86]),
    path = { points: points.slice(), outs: points.map(() => [0, 0, 1]) };
  trimmed(path, cut);
  assert.ok(path.points.length < points.length && path.points.length === path.outs.length);
  assert.ok(scalp(...path.points.at(-2), cut) > 0.5);
});

test('no root of a clean front line lies outside of it', () => {
  const zone = (x, y, z) => (y > 80 && z > 40 ? 1 : 0),
    roots = [...rootsAlong({ mesh }, zone, 6, mulberry32(2), 1)];
  assert.ok(roots.length > 50);
  for (const { root } of roots) assert.ok(root[1] > 80 && root[2] > 40);
});

test('ribbons that stand for several locks draw a head with far fewer points', () => {
  const [single, ribbons] = [grown({ through: 1.8 }), grown({ through: 1.8, ribbon: 4 })];
  assert.ok(ribbons.count < 0.6 * single.count, `${ribbons.count} of ${single.count} points`);
});

test('along the edges of hair every lock stays by itself, and only what lies deep is left out', () => {
  assert.equal(manyOf(4, 0.3), 1);
  assert.equal(manyOf(4, 1), 4);
  assert.equal(manyOf(1, 1), 1);
  assert.equal(
    hiddenIn(4, 0.9, () => 1),
    false,
  );
  assert.equal(
    hiddenIn(4, 0.1, () => 1),
    true,
  );
  assert.equal(
    hiddenIn(1, 0.1, () => 1),
    false,
  );
});
