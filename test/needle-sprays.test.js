import assert from 'node:assert/strict';
import test from 'node:test';
import { shapeParts } from '../geometry/foliage.js';
import { LEAF_CARD_TILES } from '../geometry/leaf-atlas.js';
import { LEAF_TWIG, leafCardCode } from '../geometry/leaf-cards.js';
import { mulberry32 } from '../math/random.js';
import { addNeedleFeather, addNeedleSprays, NEEDLE_PLATES, needlePlateAlong } from '../geometry/needle-sprays.js';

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
  for (let corner = 0; corner < 4; corner++)
    assert.ok(codes.has(leafCardCode(LEAF_CARD_TILES.needle, corner, true)), 'kites of the needle tile');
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

test('every card has its foot on the stem or a twig, drawn as wood, and nothing lies below the floor', () => {
  const parts = shapeParts(),
    wood = (x, y, z, out) => {
      out[0] = 0.05;
      out[1] = 0.04;
      out[2] = 0.03;
    },
    // a bough drooping from 2 m to the ground, cut at a floor 0.5 m up
    m = needlePlateAlong([0, 2, 0], 0.4, 5, 3, 0.5, 0.45),
    cards = addNeedleSprays(parts, m, green, { ...NEEDLE_PLATES.cedar, droop: 0.3, seed: 9, wood, floor: 0.5 });
  // the wood comes first: two faces a twig, six vertices, twigs (`LEAF_TWIG`), from three points round its foot to its tip, and
  // turned to the ground (the face under the sprays is left out)
  const twigs = [];
  let v = 0;
  while (parts.l[v] === LEAF_TWIG) {
    const ring = [0, 1, 4].map(k => [0, 1, 2].map(i => parts.p[(v + k) * 3 + i])),
      tip = [0, 1, 2].map(i => parts.p[(v + 2) * 3 + i]);
    twigs.push([[0, 1, 2].map(i => (ring[0][i] + ring[1][i] + ring[2][i]) / 3), tip]);
    for (const k of [0, 3]) assert.ok(parts.n[(v + k) * 3 + 1] < 0.1, 'a twig face looks down or out, never up');
    v += 6;
  }
  assert.ok(twigs.length > 3, `${twigs.length} twigs`);
  assert.equal(parts.p.length / 3 - v, cards * CARD, 'then the cards');
  const offWood = (p, [a, b]) => {
    const ab = [0, 1, 2].map(i => b[i] - a[i]),
      t = Math.max(0, Math.min(1, [0, 1, 2].reduce((sum, i) => sum + (p[i] - a[i]) * ab[i], 0) / ab.reduce((sum, x) => sum + x * x, 0)));
    return Math.hypot(...[0, 1, 2].map(i => p[i] - (a[i] + ab[i] * t)));
  };
  for (let k = 0; k < cards; k++) {
    const at = v + k * CARD,
      foot = [0, 1, 2].map(i => parts.p[at * 3 + i]); // a kite's first corner is its foot
    const near = Math.min(...twigs.map(twig => offWood(foot, twig)));
    assert.ok(near < NEEDLE_PLATES.cedar.card * 0.15, `card ${k}'s foot is ${near.toFixed(2)} m off the wood`);
  }
  for (let i = 1; i < parts.p.length; i += 3) assert.ok(parts.p[i] > 0.5 - 1e-6, 'nothing below the floor');
});

test('a plate is the same from the same seed, and its far form has fewer, larger cards', () => {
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
  assert.ok(lay(2, true).p.length < a.p.length / 3, 'the far plate has far fewer, larger cards');
});

test('a solid needle feather: lit above and darker beneath, its rim swept below its ridge, ragged, the same from the same stream', () => {
  const lay = (seed, taper = 1) => {
    const parts = shapeParts();
    addNeedleFeather(parts, needlePlateAlong([0, 3, 0], 0, 4, 2.4, 0.4, 0.2), green, { random: mulberry32(seed), taper });
    return parts;
  };
  const a = lay(4);
  assert.deepEqual(a.p, lay(4).p);
  assert.notDeepEqual(a.p, lay(5).p, 'each notched its own way');
  assert.ok(
    a.l.every(l => l === 1),
    'solid foliage: no card is cut from it',
  );
  const faces = a.p.length / 9,
    under = 2;
  assert.equal(faces, 8 + under, 'a fan of eight round the rim, and two beneath');
  for (let f = 0; f < faces; f++) {
    const up = a.n[f * 9 + 1];
    if (f < faces - under) assert.ok(up > 0, `top face ${f} looks up`);
    else {
      assert.ok(up < 0, 'an underside face looks down');
      assert.ok(a.c[f * 9 + 1] < 0.3 * 0.8, 'and is darker');
    }
  }
  // the ridge (the fan's centre, every top face's first corner) stands over the rim's widest points
  const ridge = a.p[1],
    lowest = Math.min(...a.p.filter((_, i) => i % 3 === 1));
  assert.ok(lowest < ridge - 0.3, 'the rim and tip hang below the ridge');
  assert.equal(lay(4, 0.5).p.length / 9, 10 + under, 'a broad plate has a longer rim');
  const cut = shapeParts();
  addNeedleFeather(cut, needlePlateAlong([0, 1, 0], 0, 4, 2.4, 0.4, 0.5), green, { random: mulberry32(4), floor: 0.25 });
  for (let i = 1; i < cut.p.length; i += 3) assert.ok(cut.p[i] >= 0.25, 'nothing hangs below the floor');
});
