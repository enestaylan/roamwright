import assert from 'node:assert/strict';
import { test } from 'node:test';
import { showsHead, wornHead } from '../geometry/people/crowd-head.js';
import { lookWith } from '../geometry/people/crowd-either.js';
import { CROWD_TINT_FLOATS, OWN_AT, ownShape, readOwn, writeOwn } from '../geometry/people/crowd-own.js';
import { DEFAULT_CROWD_LOOKS } from '../geometry/people/crowd-looks.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { neckWithin } from '../geometry/people/neck-within.js';
import { createHash } from '../math/numbers/random.js';

const { buildBody } = createFigureBuilder(),
  looks = new Map(DEFAULT_CROWD_LOOKS),
  own = { skin: 0xc09070, hair: 0x2a1c14 };

test('who goes bareheaded in a crowd has a near head, and who is under a helmet or a hood keeps the plain one', () => {
  for (const name of ['walker', 'apron', 'basket', 'sack', 'finery']) assert.ok(showsHead(lookWith(looks.get(name), [])), name);
  const walker = lookWith(looks.get('walker'), []);
  for (const over of [{ helm: true }, { hood: 0x444444 }, { gear: ['cap'] }]) {
    assert.ok(!showsHead({ ...walker, ...over }), Object.keys(over)[0]);
    assert.equal(wornHead(buildBody, { ...walker, ...over, ...own }, 5), null);
  }
  const head = wornHead(buildBody, { ...looks.get('walker'), ...own }, 5);
  assert.ok(head.flesh.index.length > 9000 && head.hair.index.length > 9000);
});

test('no near neck comes through the back of what is worn', () => {
  const look = { garb: 'tunic', hairStyle: 'cropped', ...own },
    { flesh } = wornHead(buildBody, look, 5),
    again = { position: flesh.position.slice() };
  // fitted once, it stays: nothing of it stood out any more
  neckWithin(buildBody({ ...look, hairStyle: 'bald', beard: undefined }, 5, 0).parts)(again);
  let moved = 0;
  for (let i = 0; i < again.position.length; i++) moved = Math.max(moved, Math.abs(again.position[i] - flesh.position[i]));
  assert.ok(moved < 0.004, `${moved} m`);
});

test('two of one look have near heads of their own: their own hair, and their own face as their body has it', () => {
  const look = looks.get('walker'),
    hash = createHash(),
    headOf = (who, choices) => {
      const row = new Float32Array(CROWD_TINT_FLOATS),
        shape = ownShape(hash, who, look);
      writeOwn(row, OWN_AT, shape, choices, 0);
      const read = readOwn(row, OWN_AT);
      assert.deepEqual(read.choices, choices);
      shape.face.forEach((v, k) => assert.ok(Math.abs(read.face[k] - v) < 0.02, 'a face comes back out of a row as it went in'));
      return wornHead(buildBody, { ...lookWith(look, read.choices), ...own, own: read }, 5);
    },
    [one, other, shorn] = [headOf(3, [0, 0, 0]), headOf(11, [0, 0, 0]), headOf(3, [1, 0, 0])];
  let apart = 0;
  assert.equal(one.flesh.position.length, other.flesh.position.length);
  for (let i = 0; i < one.flesh.position.length; i++) apart = Math.max(apart, Math.abs(one.flesh.position[i] - other.flesh.position[i]));
  assert.ok(apart > 0.002 && apart < 0.03, `${apart} m`);
  assert.notEqual(one.hair.index.length, shorn.hair.index.length);
});
