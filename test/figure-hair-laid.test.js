import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { isHair } from '../geometry/people/hair-tags.js';

const { buildBody } = createFigureBuilder();
const LOOK = { h: 1, w: 1, garb: 'tunic', hairStyle: 'long' },
  CROWN = 1.85; // above the head of this look

// The hair's lowest and highest points; how deep (fore and aft) and how wide what lies past the top of the head reaches; and
// how far past the crown it reaches at its sides (its outer fifth either way).
function hairOf(look, lod) {
  const { position, aTag } = buildBody(look, 3, lod).parts;
  const out = { low: Infinity, high: -Infinity, back: Infinity, front: -Infinity, wide: 0, sides: -Infinity, count: 0 },
    past = [];
  for (let v = 0; v < aTag.length; v++) {
    if (!isHair(aTag[v])) continue;
    const x = position[v * 3],
      y = position[v * 3 + 1],
      z = position[v * 3 + 2];
    out.count++;
    out.low = Math.min(out.low, y);
    out.high = Math.max(out.high, y);
    if (y > CROWN) {
      out.back = Math.min(out.back, z);
      out.front = Math.max(out.front, z);
      out.wide = Math.max(out.wide, Math.abs(x));
      past.push([x, y]);
    }
  }
  for (const [x, y] of past) if (Math.abs(x) > 0.8 * out.wide) out.sides = Math.max(out.sides, y);
  return out;
}

for (const lod of [0, 1])
  test(`laid long hair lies past the crown as a soft mass, flat behind the head (lod ${lod})`, () => {
    const hanging = hairOf(LOOK, lod),
      laid = hairOf({ ...LOOK, laid: 1 }, lod);
    assert.equal(laid.count, hanging.count, 'the same hair, moved');
    assert.ok(hanging.low < 1.4, `hangs down the back (${hanging.low})`);
    assert.ok(hanging.high < CROWN, `no higher than the head (${hanging.high})`);
    assert.ok(laid.low > 1.5, `nothing hangs below the nape (${laid.low})`);
    assert.ok(laid.high > 1.93, `reaches past the crown (${laid.high})`);
    assert.ok(laid.back > -0.13 && laid.front < -0.07, `flat under the back of the head (${laid.back}..${laid.front})`);
    assert.ok(laid.wide < 0.2, `a mass about the head, not a wide fan (${laid.wide})`);
    assert.ok(laid.sides < laid.high - 0.025, `its end rounded: the sides reach less far than the middle (${laid.sides} < ${laid.high})`);
  });

test('a look without a long fall is the same laid or not', () => {
  const short = { ...LOOK, hairStyle: 'short' },
    a = buildBody(short, 7, 0).parts.position,
    b = buildBody({ ...short, laid: 1 }, 7, 0).parts.position;
  assert.deepEqual(a, b);
});
