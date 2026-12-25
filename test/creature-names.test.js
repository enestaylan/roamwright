import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creatureOf, creatureSkins } from '../geometry/animals/creature-families.js';
import { CREATURES } from '../geometry/animals/creature-kinds.js';
import { CREATURE_NAMES, familyFor, familyOf } from '../geometry/animals/creature-names.js';
import { HOOFED } from '../geometry/animals/breed-families.js';
import { BREEDS as BIRDS } from '../geometry/animals/family-bird.js';
import { BREEDS as FISHES } from '../geometry/animals/family-fish.js';
import { BREEDS as INSECTS } from '../geometry/animals/family-insect.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

test('the names known before a body is loaded are the names of the bodies there are', () => {
  const rows = {
    hoofed: Object.values(HOOFED).flatMap(({ kit }) => Object.keys(kit)),
    bird: Object.keys(BIRDS.bird.kit),
    fish: Object.keys(FISHES.fish.kit),
    insect: Object.keys(INSECTS.insect.kit),
    limbed: Object.keys(CREATURES).filter(name => !CREATURE_NAMES.saurian.includes(name)),
    saurian: Object.keys(CREATURES).filter(name => CREATURES[name].build && !Array.isArray(CREATURES[name].build.limbs)),
  };
  for (const [family, names] of Object.entries(rows)) assert.deepEqual([...CREATURE_NAMES[family]].sort(), names.sort(), family);
});

test('a kind is of the family it comes from, through all it is like', async () => {
  const list = createKindList(),
    kinds = { kinds: list };
  defineKind('creature', 'marsh hen', { title: 'Marsh hen', breed: { like: 'hen', size: 1.1 } }, { list });
  defineKind('creature', 'red hen', { title: 'Red hen', breed: { like: 'marsh hen' } }, { list });
  defineKind('creature', 'lost hen', { title: 'Lost hen', breed: { like: 'henn' } }, { list });
  assert.equal(familyOf('red hen', kinds), 'bird');
  assert.equal(familyOf('red hen'), null);
  assert.throws(() => familyFor('lost hen', kinds), /no breed "henn"\. Did you mean "hen"/);
  assert.throws(() => familyFor('hors'), /Did you mean "horse"/);
  await assert.rejects(creatureSkins('hors'), /Did you mean "horse"/);
});

test('a kind like another of parts has all that was told on the way, and one that cannot be is refused by its reason', async () => {
  const list = createKindList(),
    tell = (name, row) => defineKind('creature', name, { title: name, ...row }, { list }),
    blue = { hide: { back: 0x112244 } };
  tell('tall drake', { breed: { like: 'drake', hip: 6 } });
  tell('blue drake', { like: 'tall drake', told: blue });
  tell('blue hunter', { like: 'theropod', told: blue });
  tell('grey wolf', { like: 'wolf' });
  tell('numbered dragon', { breed: { like: 'dragon', hip: 6 } });
  tell('one', { like: 'other' });
  tell('other', { like: 'one' });
  const { build } = (await creatureOf('blue drake', undefined, list)).breed;
  assert.deepEqual([build.hip, build.hide.back], [6, 0x112244]);
  assert.equal(familyOf('blue hunter', { kinds: list }), 'saurian');
  await assert.rejects(creatureOf('grey wolf', undefined, list), /breed: \{ like: 'wolf' \}/);
  await assert.rejects(creatureOf('numbered dragon', undefined, list), /like: 'dragon', told/);
  await assert.rejects(creatureOf('one', undefined, list), /is like itself/);
});
