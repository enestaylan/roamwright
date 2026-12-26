import assert from 'node:assert/strict';
import test from 'node:test';
import { SIX_HANDED } from '../geometry/animals/limbed-builds.js';
import { reshapeFlesh, reshapeLimb, reshapeTrunk } from '../geometry/animals/limbed-reshape.js';
import { proportionsOf } from '../geometry/people/body-proportions.js';
import { giantBuild } from '../geometry/people/giant-build.js';
import { giveKnownPeople } from '../geometry/people/known-people.js';
import { actorNameSeed } from '../motion/films/cast-actors.js';
import { openingWords, withoutLinks } from '../runtime/wiki/opening-words.js';

test('a giant has what goes with a few measures, and any other he is told', () => {
  const troll = giantBuild({ heads: 6.4, shoulders: 1.25, limbs: 1.3, neck: 1.1 });
  assert.ok(proportionsOf({ proportions: troll }), 'every word is one a body knows');
  assert.equal(troll.arms, 1.3);
  assert.ok(troll.legs > 1 && troll.legs < troll.arms && troll.neck === 1.1 && troll.depth === 1);
});

test('everybody who can have a face has one, and one person has theirs in every guise', () => {
  const look = more => ({ garb: 'robe', skin: 0xb98f6e, h: 1, ...more }),
    row = { age: 0.6 },
    cast = giveKnownPeople(
      {
        ada: { name: 'Ada', look: look() },
        ada_old: { name: 'Ada', look: look({ garb: 'fur', hand: 'left' }) },
        ada_small: { name: 'Ada', look: look({ h: 0.6 }) },
        ben: { name: 'Ben', look: look() },
        masked: { name: 'One in a mask', look: look({ mask: 'wood' }) },
        hound: { name: 'A hound', look: { kind: 'hound', h: 0.6 } },
        voice: { name: 'A voice' },
      },
      { rows: { ada: row }, called: { Ada: 'ada' } },
    );
  assert.equal(cast.ada.look.person, row);
  assert.equal(cast.ada.look.faceSeed, undefined);
  assert.equal(cast.ada_old.look.person, row);
  assert.equal(cast.ada_old.look.faceSeed, actorNameSeed('ada'));
  assert.deepEqual([cast.ada.look.hand, cast.ada_old.look.hand, cast.ben.look.hand], ['right', 'left', undefined]);
  assert.ok(cast.ada_small.look.child && cast.ada_small.look.person !== row);
  assert.ok(cast.ben.look.person && !cast.masked.look.person && !cast.hound.look.person && !cast.hound.look.child);
});

test('a beast is made heavier and given limbs elsewhere, and the one it is made from stays as it was', () => {
  const before = JSON.stringify(SIX_HANDED),
    [limb] = SIX_HANDED.limbs,
    lower = reshapeLimb(limb, { name: 'low', girth: 0.5, up: -0.3, ahead: [0, 0.1] });
  assert.equal(lower.name, 'low');
  lower.at.forEach(([x, y, z], i) => {
    assert.equal(x, limb.at[i][0]);
    assert.equal(y, limb.at[i][1] - 0.3);
    assert.equal(z, limb.at[i][2] + (i ? 0.1 : 0));
  });
  assert.deepEqual(
    lower.flesh,
    limb.flesh.map(r => r * 0.5),
  );
  assert.equal(reshapeTrunk(SIX_HANDED.trunk, { wide: 2 })[0][4], 2 * SIX_HANDED.trunk[0][4]);
  assert.deepEqual(reshapeTrunk(SIX_HANDED.trunk), SIX_HANDED.trunk);
  assert.deepEqual(reshapeFlesh([{ bone: 'hips', points: [[1, 2, 3, 4]] }], 2), [{ bone: 'hips', points: [[2, 2, 3, 8]] }]);
  assert.equal(JSON.stringify(SIX_HANDED), before);
});

test('the opening words are whole sentences that name the thing, from the first article that says enough', () => {
  const mill =
    '# History\n\nThis page tells of a mill.\nThe [[mill|Mill]] grinds the corn of four farms.\n\nIt burned down once; the wheel is new.';
  assert.equal(openingWords('Inside the Mill', [mill]), 'The Mill grinds the corn of four farms. It burned down once; the wheel is new.');
  assert.equal(
    openingWords('Inside the Mill', [undefined, mill]),
    'The Mill grinds the corn of four farms. It burned down once; the wheel is new.',
  );
  assert.equal(openingWords('Inside the Loft', ['Sacks lie here.'], 'unused'), 'The Loft. Sacks lie here.');
  assert.equal(openingWords('Inside the Loft', [], 'Dust.'), 'The Loft. Dust.');
  const long = `The Mill has ${'a wheel and '.repeat(20)}a pond: reeds, ducks and mud. Nobody swims in it.`;
  assert.ok(openingWords('Mill', [long]).endsWith('a pond.'));
  assert.equal(withoutLinks('a [[b|c]]  and [[d]]'), 'a c and d');
});
