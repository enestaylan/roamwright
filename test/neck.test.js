import assert from 'node:assert/strict';
import test from 'node:test';
import { CHEST_AT, HEAD, HEAD_JOINT } from '../geometry/bodies/figure-bones.js';
import { LOOK } from './figure-stage.js';
import { outline, skinOf, stand } from './neck-outline.js';

const WEARS = [
    { cut: 'hose', colour: 0x444444 },
    { cut: 'tunic', colour: 0x8c837a, hem: 0.66, sleeve: 0.62 },
  ],
  PLAIN = { ...LOOK, person: {}, hairStyle: 'bald', wears: WEARS },
  KINDS = {
    man: {},
    woman: { fem: 1 },
    broad: { w: 1.25 },
    heavy: { w: 1.2, belly: 0.1 },
    starved: { w: 0.88, gaunt: 1, age: 0.8 },
    old: { age: 1 },
    child: { child: 1, h: 0.7 },
    'a broad woman': { fem: 1, w: 1.2 },
    'a giant': { h: 1.4, w: 1.2 },
  },
  // and what is told of a neck by hand, alone and all at once
  TOLD = {
    'a strong neck': { proportions: { neck: 1.3, muscle: 1.2, slope: 1.3 } },
    'a strong neck on a small head': { proportions: { neck: 1.28, slope: 1.3, heads: 8.2 } },
    'a broad face and a strong neck': { person: { traits: { neckW: 1.12 } }, proportions: { neck: 1.28, slope: 1.3, heads: 7.8 } },
    'a small head': { proportions: { heads: 8.4 } },
    'a large-headed child': { child: 1, h: 0.7, proportions: { heads: 5.6 } },
    'a slight woman': { fem: 1, w: 0.88, proportions: { neck: 0.9 } },
  },
  STEP = 0.005, // metres between the heights a neck is looked at
  FOOT = 1.5, // the lowest of them: below it cloth lies on the back
  HOLLOW = 1.55, // above which the nape is hollow; a child's skull comes down further over it
  SKULL = 1.61, // where the nape is deepest under the skull
  WITHIN = [1.625, 1.53], // between which heights it is a neck and neither the ears nor the shoulders
  SLACK = 0.0025; // metres that a nape may come forward again on its way down: less than is seen

// Someone's near neck, posed with the head turned, nodded and tilted (radians), as [x, y, z] in the figure's own size.
function neckOf(look, turned) {
  const { at, modelled } = skinOf({ ...PLAIN, ...look }, turned);
  return at.filter((_, i) => modelled[i * 3 + 1] > FOOT - 0.03 && modelled[i * 3 + 1] < SKULL + 0.03 && Math.abs(modelled[i * 3]) < 0.1);
}
// How far back it reaches and how broad it is at each height, from the skull down.
function profile(points) {
  const rows = [];
  for (let y = SKULL; y >= FOOT; y -= STEP) {
    const near = points.filter(p => Math.abs(p[1] - y) < STEP && p[2] < 0.03);
    rows.push({ y, back: -Math.min(...near.map(p => p[2])), broad: Math.max(...near.map(p => p[0])) - Math.min(...near.map(p => p[0])) });
  }
  return rows;
}
// How far the back of a neck comes forward again below a place where it stood out: the height of a lump. Looked for from the hollow under the
// skull down.
function lump(rows) {
  const nape = rows.filter(({ y }) => y > HOLLOW).reduce((least, row) => (row.back < least.back ? row : least));
  let [most, out] = [0, 0];
  for (const { back } of rows.slice(rows.indexOf(nape))) {
    out = Math.max(out, back);
    most = Math.max(most, out - back);
  }
  return most;
}

test('the nape of every body runs from the skull to the back without a lump, and a neck is as broad as necks are', () => {
  for (const [name, look] of Object.entries(KINDS)) {
    const rows = profile(neckOf(look)),
      least = Math.min(...rows.map(({ broad }) => broad)),
      falls = rows.at(-1).back - Math.min(...rows.map(({ back }) => back));
    assert.ok(lump(rows) < SLACK, `${name}: a lump of ${(lump(rows) * 1000).toFixed(1)} mm`);
    assert.ok(least > (look.child ? 0.078 : 0.094) && least < 0.128, `${name}: ${(least * 1000).toFixed(0)} mm broad`);
    assert.ok(
      falls > (look.child ? 0.006 : 0.009) && falls < 0.04,
      `${name}: the back of the neck is ${(falls * 1000).toFixed(0)} mm further back at its foot`,
    );
  }
});
test('a turned, nodded or tilted neck has no lump behind and is not wrung thin', () => {
  for (const [name, look] of Object.entries(KINDS)) {
    const straight = Math.min(...profile(neckOf(look)).map(({ broad }) => broad));
    for (const turned of [
      [0.6, 0, 0],
      [1.22, 0, 0],
      [-1.22, 0, 0],
      [0, 0.45, 0],
      [0, 0, 0.35],
    ]) {
      const rows = profile(neckOf(look, turned)),
        least = Math.min(...rows.map(({ broad }) => broad));
      assert.ok(lump(rows) < 3 * SLACK, `${name}, ${turned}: a lump of ${(lump(rows) * 1000).toFixed(1)} mm`);
      assert.ok(
        turned[2] || least > 0.95 * straight,
        `${name}, ${turned}: ${(least * 1000).toFixed(0)} mm broad, and ${(straight * 1000).toFixed(0)} held straight`,
      );
    }
  }
});
test('a neck can be long or short, upright or bent, and its foot stays where it is', () => {
  const at = proportions => {
    const { group } = stand({ ...PLAIN, proportions });
    let head = null;
    group.traverse(part => part.isSkinnedMesh && (head = part.skeleton.bones[HEAD]));
    return head.position.toArray();
  };
  const plain = [0, HEAD_JOINT[1] - CHEST_AT, HEAD_JOINT[2]];
  at({ neck: 1 }).forEach((v, k) => assert.ok(Math.abs(v - plain[k]) < 1e-9));
  assert.ok(at({ neckLong: 1.4 })[1] > plain[1] + 0.025 && at({ neckLong: 0.7 })[1] < plain[1] - 0.02);
  assert.ok(at({ neckLean: 1.8 })[2] > plain[2] + 0.015 && at({ neckLean: 0 })[2] < plain[2] - 0.02);
  for (const proportions of [{ neckLong: 1.4 }, { neckLean: 1.8 }])
    assert.ok(lump(profile(neckOf({ proportions }))) < 2 * SLACK, JSON.stringify(proportions));
});

test('beside the head it carries every neck is as broad and as deep as real ones are, at every height and however it is turned', () => {
  const wrong = [],
    holds = (right, said) => right || wrong.push(said);
  for (const [name, look] of Object.entries({ ...KINDS, ...TOLD })) {
    const worn = { ...PLAIN, ...look },
      { head, deep, rows } = outline(skinOf(worn)),
      neck = rows.filter(({ y }) => y < WITHIN[0] && y > WITHIN[1]),
      row = (from, y) => from.find(one => Math.abs(one.y - y) < 0.002),
      at = neck.reduce((best, one, i) => (one.broad < neck[best].broad ? i : best), 0),
      least = neck[at].broad / head,
      share = y => row(rows, y).broad / head;
    holds(least > 0.5 && least < 0.76, `${name}: ${least.toFixed(2)} of the head's breadth where it is narrowest`);
    holds(share(1.565) < 0.87, `${name}: ${share(1.565).toFixed(2)} of the head's breadth at its middle`);
    holds(share(1.535) < 1.06, `${name}: ${share(1.535).toFixed(2)} of the head's breadth above the shoulders`);
    // from the narrowest place it only opens: down into the shoulders, and up to behind the ears
    for (const way of [neck.slice(at), neck.slice(0, at + 1).reverse()])
      way.reduce((most, { y, broad }) => {
        holds(broad > most - 0.0015, `${name}: it swells by ${((most - broad) * 1000).toFixed(1)} mm above or below ${y.toFixed(3)}`);
        return Math.max(most, broad);
      }, 0);
    // a long hollow curve and no shelf: how much broader it is four centimetres below its narrowest
    const opens = (row(rows, neck[at].y - 0.04) ?? rows.at(-1)).broad / neck[at].broad;
    holds(opens < 1.5, `${name}: ${opens.toFixed(2)} times as broad four centimetres lower`);
    const { back, fore } = row(rows, 1.55), // under the chin
      through = (fore - back) / deep;
    holds(through > 0.48 && through < 0.78, `${name}: ${through.toFixed(2)} of the head's depth from the side`);
    for (const turned of [
      [1.22, 0, 0],
      [0, 0.7, 0],
      [0, -0.5, 0],
      [0, 0, 0.52],
    ])
      // prettier-ignore
      for (const { y, broad, back: behind } of outline(skinOf(worn, turned)).rows) {
        if (y > 1.55 || y < WITHIN[1]) continue;
        const own = row(rows, y),
          said = `${name}, ${turned}, at ${y.toFixed(3)}`;
        holds(Math.abs(broad / own.broad - 1) < 0.2, `${said}: ${(broad / own.broad).toFixed(2)} times as broad as held straight`);
        holds(behind > own.back - 0.008, `${said}: it stands out behind by ${((own.back - behind) * 1000).toFixed(0)} mm`);
      }
  }
  assert.deepEqual(wrong, []);
});
