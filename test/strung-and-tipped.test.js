// A beast hung by its legs, things that lean, and the slope of fallen rock round a cliff.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { apronRows } from '../geometry/land/earth-forms.js';
import { bole } from '../geometry/props/growth-parts.js';
import { looseSaddle } from '../geometry/props/hand-props.js';
import { strungBeast } from '../geometry/props/strung-beast.js';
import { standThings } from '../geometry/props/things-on-set.js';
import { standing } from '../geometry/props/craft.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const boundsOf = builder => {
  const geometry = builder.build();
  geometry.computeBoundingBox();
  return geometry.boundingBox;
};

test('a strung beast hangs straight down from its joint, however that leans', () => {
  for (const lean of [0, 0.7]) {
    const into = new GB();
    strungBeast(into, { at: standing(2, 5, 1, 0.4, lean), drop: 0.5, long: 0.8, seed: 4 });
    const { min, max } = boundsOf(into);
    assert.ok(Math.abs(max.y - 5) < 0.06, `its cord begins at ${max.y}`);
    assert.ok(min.y < 5 - 0.5 - 0.8 && min.y > 2.5, `its nose is at ${min.y}`);
    assert.ok(Math.abs((min.x + max.x) / 2 - 2) < 0.4 && Math.abs((min.z + max.z) / 2 - 1) < 0.4);
  }
});

test('a row leans its thing to its front by `tip`, and to its side by `roll`', () => {
  const list = createKindList();
  defineKind(
    'thing',
    'post',
    { title: 'Post', recipe: { post: { part: bole, high: 3, thick: 0.1, flare: 0, lean: 0, bends: 0, sunk: 0 } } },
    { list },
  );
  const boundsAt = row => {
      const wood = new GB();
      standThings({ Y: () => 3, block() {}, build: draw => draw({ wood }, () => 0.5) }, [{ kind: 'post', ...row }], { list });
      return boundsOf(wood);
    },
    upright = boundsAt({}),
    tipped = boundsAt({ tip: 0.5 }),
    rolled = boundsAt({ roll: 0.5 });
  assert.ok(upright.max.y > 5.8 && upright.max.z < 0.3);
  assert.ok(tipped.max.z > 1.2 && Math.abs(tipped.max.x) < 0.3 && tipped.max.y < 5.8);
  assert.ok(Math.max(rolled.max.x, -rolled.min.x) > 1.2 && rolled.max.z < 0.3);
});

test('an apron of fallen rock dies into the ground, and tells how high it lies', () => {
  const ground = (x, z) => 0.05 * x + 0.02 * z,
    { rows, up } = apronRows({ x: 10, z: -4, radius: () => 20, height: 8, ground });
  assert.equal(up(10 + 45, -4), 0);
  assert.ok(up(10 + 20, -4) > up(10 + 28, -4) && up(10 + 28, -4) > 0);
  for (const row of rows) {
    assert.ok(row[0][1] < ground(row[0][0], row[0][2]), 'its foot shows an edge');
    for (const [x, y, z] of row.slice(1)) assert.ok(Math.abs(y - ground(x, z) - up(x, z)) < 1e-9);
  }
});

test('a saddle lies where it is told within the frame its builder stands in already', () => {
  const into = new GB();
  into.M = standing(100, 0, 40);
  looseSaddle(into, { at: standing(5, 0.3, 2) });
  const { min, max } = boundsOf(into);
  assert.ok(min.x > 104.5 && max.x < 105.5 && min.z > 41.5 && max.z < 42.5, `it lies at ${min.x}, ${min.z}`);
});
