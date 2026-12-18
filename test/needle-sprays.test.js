import assert from 'node:assert/strict';
import test from 'node:test';
import { shapeParts } from '../geometry/foliage.js';
import { LEAF_CARD_TILES } from '../geometry/leaf-atlas.js';
import { leafCardCode } from '../geometry/leaf-cards.js';
import { addNeedleSprays, NEEDLE_PLATES, needlePlateAlong } from '../geometry/needle-sprays.js';

const green = (x, y, z, out) => {
  out[0] = 0.1;
  out[1] = 0.3;
  out[2] = 0.08;
};
// a card's twelve vertices: six of the face turned to `face`, six of the other
const CARD = 12;
const faceNormal = (p, at) => {
  const ax = p[at + 3] - p[at],
    ay = p[at + 4] - p[at + 1],
    az = p[at + 5] - p[at + 2],
    bx = p[at + 6] - p[at],
    by = p[at + 7] - p[at + 1],
    bz = p[at + 8] - p[at + 2],
    n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx],
    length = Math.hypot(...n);
  return n.map(v => v / length);
};

test('a plate along a bough: its root at the bough, reaching out level, or dipping', () => {
  const m = needlePlateAlong([1, 5, 2], 0, 4, 2, 0.5),
    e = m.elements;
  assert.deepEqual(
    [e[12], e[13], e[14]].map(v => +v.toFixed(6)),
    [3, 5, 2],
    'its middle half its length out along +x',
  );
  assert.ok(Math.abs(Math.hypot(e[0], e[1], e[2]) - 4) < 1e-9 && Math.abs(Math.hypot(e[8], e[9], e[10]) - 2) < 1e-9);
  const dipped = needlePlateAlong([0, 5, 0], Math.PI / 2, 4, 2, 0.5, 0.3).elements;
  assert.ok(dipped[13] < 5 && dipped[14] > 1.9, 'reaching along +z, its far end hanging');
});

test('a plate of needle sprays: cards near level, tips out from the root, a lit top and a dark underside', () => {
  const parts = shapeParts(),
    m = needlePlateAlong([0, 4, 0], 0, 4, 3, 0.6),
    cards = addNeedleSprays(parts, m, green, { ...NEEDLE_PLATES.cedar, seed: 5 });
  assert.ok(cards > 20, `${cards} cards`);
  assert.equal(parts.p.length, cards * CARD * 3, 'four triangles a card');
  const codes = new Set(parts.l.map(Math.round));
  for (let corner = 0; corner < 4; corner++) assert.ok(codes.has(leafCardCode(LEAF_CARD_TILES.needle, corner)), 'needle tile');
  let level = 0,
    out = 0,
    topLit = 0,
    underDark = 0;
  for (let k = 0; k < cards; k++) {
    const at = k * CARD * 3,
      face = faceNormal(parts.p, at);
    if (Math.abs(face[1]) > Math.cos(1)) level++;
    // the near face's normal leans up, the far face's (written apart) down and dimmer
    const top = parts.n[at + 1],
      under = parts.n[at + 6 * 3 + 1];
    if (face[1] > 0 ? top > under : top < under) topLit++;
    if (parts.c[at + 6 * 3 + 1] < parts.c[at + 1]) underDark++;
    // the card's middle lies out from the root along +x
    let x = 0;
    for (let i = 0; i < 6; i++) x += parts.p[at + i * 3] / 6;
    if (x > 0) out++;
  }
  assert.ok(level > cards * 0.9, `${level} of ${cards} lie within a radian of level`);
  assert.equal(underDark, cards, 'every card is darker beneath');
  assert.ok(topLit > cards * 0.9, 'the upward face is lit from above, the downward from below');
  assert.ok(out > cards * 0.9, 'the plate stands out from its root');
});

test('a plate thins to its rim, and is the same from the same seed', () => {
  const lay = (seed, far = false) => {
    const parts = shapeParts();
    addNeedleSprays(parts, needlePlateAlong([0, 0, 0], 0, 6, 6, 0.5), green, { ...NEEDLE_PLATES[far ? 'cedarFar' : 'cedar'], seed });
    return parts;
  };
  const a = lay(2),
    b = lay(2),
    c = lay(3);
  assert.deepEqual(a.p, b.p);
  assert.notDeepEqual(a.p, c.p);
  let inner = 0,
    rim = 0;
  for (let i = 0; i < a.p.length; i += CARD * 3) {
    const r = Math.hypot(a.p[i] - 3, a.p[i + 2]) / 3;
    if (r < 0.5) inner++;
    else if (r < Math.SQRT1_2) rim++; // the same area as the inner disc
  }
  assert.ok(rim < inner, `the rim's ring (${rim}) holds fewer cards than the middle (${inner})`);
  assert.ok(lay(2, true).p.length < a.p.length / 3, 'the far plate has far fewer, larger cards');
});
