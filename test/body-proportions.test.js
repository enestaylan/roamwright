import assert from 'node:assert/strict';
import test from 'node:test';
import { createBuild } from '../geometry/people/body-build.js';
import { PROPORTION_LIMITS, armShareAt, proportionsOf } from '../geometry/people/body-proportions.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { createWearer } from '../geometry/people/garment-sew.js';
import { handSizeOf } from '../geometry/people/figure-limbs.js';
import { headSizeOf } from '../geometry/people/head-traits.js';
import { neckNumbers } from '../geometry/people/neck-form.js';
import { ontoBody } from '../geometry/people/neck-join.js';
import { haft } from '../geometry/props/tool-parts.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { FORE_R } from '../geometry/bodies/figure-bones.js';
import { FACES } from './person-faces.js';

const HEAD = 0.232, // metres: how tall the sculpted head is from chin to crown
  JOINT = 1.53, // the joint it is scaled about, and how far over it its crown is
  CROWN = 0.26;

const wearer = named => createWearer(createBuild({ w: 1.12, proportions: named && proportionsOf({ proportions: named }) }));
// How far the skin goes to the side, or before and behind, between two heights of the trunk.
function reach({ at }, axis, from, to, within = Infinity) {
  let most = 0;
  for (let i = 0; i < at.length; i += 3)
    if (at[i + 1] >= from && at[i + 1] <= to && Math.abs(at[i]) < within) most = Math.max(most, Math.abs(at[i + axis]));
  return most;
}

test('a body that names no proportion has none, and one that names a middling one is the same body', () => {
  assert.equal(proportionsOf({ h: 1.4, w: 1.3 }), null);
  const middling = Object.fromEntries(
    Object.keys(PROPORTION_LIMITS)
      .filter(name => name !== 'heads' && name !== 'muscle')
      .map(name => [name, 1]),
  );
  assert.deepEqual(wearer(middling).at, wearer(null).at);
  assert.equal(handSizeOf({ w: 1.3, proportions: middling }), handSizeOf({ w: 1.3 }));
});

test('a proportion is held within what a body can be, and a name that is none is an error', () => {
  const { heads, waist, neck } = proportionsOf({ proportions: { heads: 40, waist: 0.1, neck: 1.2 } });
  assert.deepEqual([heads, waist, neck], [PROPORTION_LIMITS.heads[1], PROPORTION_LIMITS.waist[0], 1.2]);
  assert.throws(() => proportionsOf({ proportions: { sholders: 1.2 } }), /no proportion "sholders"/);
});

test('a figure stands as many of its own heads tall as it names, whatever its height', () => {
  for (const heads of [6.5, 7, 7.5, 8])
    for (const h of [0.9, 1.34, 1.7]) {
      const size = headSizeOf({ h, proportions: { heads } }, true);
      assert.ok(Math.abs((JOINT + CROWN * size) / (HEAD * size) - heads) < 1e-9, `${heads} heads at ${h}`);
    }
  assert.equal(headSizeOf({ h: 1.4, proportions: { neck: 1.2 } }, true), headSizeOf({ h: 1.4 }, true));
});

test('each girth tells where it is named and nowhere else', () => {
  const plain = wearer(null),
    waist = wearer({ waist: 0.8 }),
    deep = wearer({ depth: 1.25 }),
    broad = wearer({ shoulders: 1.2 });
  assert.ok(reach(waist, 0, 1.03, 1.08, 0.19) < 0.86 * reach(plain, 0, 1.03, 1.08, 0.19));
  assert.ok(Math.abs(reach(waist, 0, 0.3, 0.75, 0.2) - reach(plain, 0, 0.3, 0.75, 0.2)) < 1e-9, 'the legs are as they were');
  assert.ok(reach(deep, 2, 1.36, 1.4, 0.1) > 1.15 * reach(plain, 2, 1.36, 1.4, 0.1));
  assert.ok(reach(broad, 0, 1.4, 1.46) > 1.1 * reach(plain, 0, 1.4, 1.46));
  assert.ok(
    createBuild({ proportions: proportionsOf({ proportions: { shoulders: 1.2 } }) }).sx > 1.15 * createBuild({}).sx,
    'the arms hang from them',
  );
});

test('a thick arm is thick where its muscles are and slender at the elbow and the wrist', () => {
  const at = s => armShareAt(1.3, s);
  assert.ok(at(0.09) > at(0.32) && at(0.4) > at(0.32) && at(0.4) > at(0.62));
  for (let s = 0; s < 0.7; s += 0.01) assert.ok(at(s) > 1 && at(s) < 1.46);
});

test('a heavy neck and shoulders still pass into each other without a step', () => {
  const { onto } = ontoBody(
    createBuild({
      w: 1.12,
      neck: neckNumbers({ w: 1.12, proportions: { neck: 1.3, slope: 1.4 } }, 0),
      proportions: proportionsOf({ proportions: { shoulders: 1.2, slope: 1.4, depth: 1.1 } }),
    }),
  );
  for (const turn of [0, 0.8, 1.57, 2.4, 3.14]) {
    let last = null;
    for (let down = 0; down < 60; down++) {
      const p = onto([Math.sin(turn) * 0.07, 1.57 - down * 0.001, -0.02 + Math.cos(turn) * 0.07]);
      assert.ok(p.every(Number.isFinite));
      if (last) assert.ok(Math.hypot(...p.map((v, k) => v - last[k])) < 0.016, `a step at ${turn} ${down}`);
      last = p;
    }
  }
});

test('a hafted weapon of a world lies on the back, its head off it, in loops that stay there', () => {
  const look = { garb: 'tunic', person: {}, item: 'maul' },
    made = loops => {
      const kinds = createKindList(),
        head = { from: 0.45, to: 0.62, off: 0.06, half: 0.16 };
      defineKind('tool', 'maul', { recipe: { haft: { part: haft } }, hold: { r: 0.02, stow: 'back', loops, head } }, { list: kinds });
      return createFigureBuilder({ kinds }).buildBody(look, 7, 0);
    };
  assert.equal(made([0.3]).sheaths.kind, 'back');
  assert.ok(made([0.3]).parts.position.length > made([]).parts.position.length, 'the loop is there');
});

test('bracers lie on a bare forearm whatever is worn above it', () => {
  const look = { person: {}, garb: 'tunic', h: 1.3, w: 1.1, proportions: { shoulders: 1.15 } },
    bracers = { cut: 'bracers', colour: 0x3f3025 },
    above = [
      { cut: 'shirt', colour: 0x4d4238, sleeve: 0.25, cuffs: false },
      { cut: 'cuirass', colour: 0x5a4433 },
      { cut: 'pauldrons', colour: 0x4b3a2c, plates: 4 },
    ],
    // how far out from their middle the forearm's points lie, at the most
    broad = wears => {
      const { position, skinIndex } = createFigureBuilder({ faces: FACES }).buildBody({ ...look, wears }, 7, 0).parts,
        across = [];
      for (let v = 0; v < position.length / 3; v++)
        if (skinIndex[v * 4] === FORE_R && position[v * 3 + 1] < 0.97) across.push(position[v * 3]);
      return Math.max(...across) - Math.min(...across);
    };
  assert.ok(broad([...above, bracers]) < broad([bracers]) + 0.006);
});
