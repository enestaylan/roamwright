import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureBuilder } from '../geometry/figure-body.js';
import { isHair } from '../geometry/hair-tags.js';

const { buildBody } = createFigureBuilder();
const LOOK = { h: 1, w: 1, garb: 'tunic', hairStyle: 'long' };

// The hair's lowest and highest points, and how deep (fore and aft) what lies past the top of the head reaches.
function hairOf(look, lod) {
  const { position, aTag } = buildBody(look, 3, lod).parts;
  const out = { low: Infinity, high: -Infinity, back: Infinity, front: -Infinity, count: 0 };
  for (let v = 0; v < aTag.length; v++) {
    if (!isHair(aTag[v])) continue;
    const y = position[v * 3 + 1],
      z = position[v * 3 + 2];
    out.count++;
    out.low = Math.min(out.low, y);
    out.high = Math.max(out.high, y);
    if (y > 1.85) {
      out.back = Math.min(out.back, z);
      out.front = Math.max(out.front, z);
    }
  }
  return out;
}

for (const lod of [0, 1])
  test(`laid long hair lies past the crown, flat behind the head (lod ${lod})`, () => {
    const hanging = hairOf(LOOK, lod),
      laid = hairOf({ ...LOOK, laid: 1 }, lod);
    assert.equal(laid.count, hanging.count, 'the same hair, moved');
    assert.ok(hanging.low < 1.4, `hangs down the back (${hanging.low})`);
    assert.ok(hanging.high < 1.85, `no higher than the head (${hanging.high})`);
    assert.ok(laid.low > 1.5, `nothing hangs below the nape (${laid.low})`);
    assert.ok(laid.high > 2, `reaches well past the crown (${laid.high})`);
    assert.ok(laid.back > -0.13 && laid.front < -0.07, `flat under the back of the head (${laid.back}..${laid.front})`);
  });

test('a look without a long fall is the same laid or not', () => {
  const short = { ...LOOK, hairStyle: 'short' },
    a = buildBody(short, 7, 0).parts.position,
    b = buildBody({ ...short, laid: 1 }, 7, 0).parts.position;
  assert.deepEqual(a, b);
});
