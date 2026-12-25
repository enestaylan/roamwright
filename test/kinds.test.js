import assert from 'node:assert/strict';
import test from 'node:test';
import { nearestWord } from '../runtime/kinds/nearest-word.js';
import { createKindList, defineKind, kindListOver, kindOf, kindsOf, placeEach } from '../runtime/kinds/kinds.js';
import { createWorldSearchIndex } from '../runtime/search/world-search.js';

const builtIn = { hammer: { title: 'Hammer' }, saw: { title: 'Saw' } };

test('a kind told once is known by its name, beside the engine own', () => {
  const list = createKindList(),
    rake = { title: 'Rake' };
  defineKind('tool', 'rake', rake, { list });
  assert.equal(kindOf('tool', 'rake', { builtIn, list }), rake);
  assert.equal(kindOf('tool', 'saw', { builtIn, list }), builtIn.saw);
  assert.deepEqual(Object.keys(kindsOf('tool', { builtIn, list })), ['hammer', 'saw', 'rake']);
  assert.deepEqual(Object.keys(builtIn), ['hammer', 'saw'], "the engine's table is left as it was");
});

test('a name is told once, and another put in its place on purpose alone', () => {
  const list = createKindList();
  defineKind('tool', 'rake', { teeth: 9 }, { list });
  assert.throws(() => defineKind('tool', 'rake', { teeth: 5 }, { list }), /The tool "rake" is told already/);
  defineKind('tool', 'rake', { teeth: 5 }, { list, replace: true });
  assert.equal(kindOf('tool', 'rake', { list }).teeth, 5);

  defineKind('tool', 'saw', { title: 'Bow saw' }, { list });
  for (const read of [kindOf, (family, name, options) => kindsOf(family, options)])
    assert.throws(() => read('tool', 'saw', { builtIn, list }), /The engine has a tool "saw" of its own/);
  defineKind('tool', 'saw', { title: 'Bow saw' }, { list, replace: true });
  assert.equal(kindOf('tool', 'saw', { builtIn, list }).title, 'Bow saw');
});

test('two worlds on one page know nothing of each other', () => {
  const worlds = { farm: createKindList(), station: createKindList() };
  defineKind('people', 'reapers', { title: 'Reaper' }, { list: worlds.farm });
  defineKind('people', 'pilots', { title: 'Pilot' }, { list: worlds.station });
  defineKind('people', 'guards', { title: 'Night watch' }, { list: worlds.farm });
  defineKind('people', 'guards', { title: 'Station guard' }, { list: worlds.station }); // one name in both is no clash

  const searchOf = list =>
    createWorldSearchIndex(
      Object.entries(kindsOf('people', { list })).map(([id, { title }]) => ({ id, name: title, kind: 'people', spots: [{ x: 0, z: 0 }] })),
    );
  const found = (list, words) =>
    searchOf(list)
      .search(words)
      .matches.map(match => match.entry?.id ?? match.id);
  assert.deepEqual(found(worlds.farm, 'reaper'), ['reapers']);
  assert.deepEqual(found(worlds.station, 'reaper'), []);
  // a crowd asks for its kind by name
  assert.throws(() => kindOf('people', 'reapers', { list: worlds.station }), /There is no people "reapers"/);
  assert.equal(kindOf('people', 'guards', { list: worlds.farm }).title, 'Night watch');
  assert.deepEqual(kindsOf('people'), {}, 'nor does the list of a page with one world');
});

test('a name or a family that is not known names the nearest', () => {
  assert.throws(() => kindOf('tool', 'hamer', { builtIn }), /There is no tool "hamer"\. Did you mean "hammer"\?/);
  assert.throws(() => kindOf('tool', 'constructor', { builtIn }), /There is no tool "constructor"/);
  assert.throws(() => defineKind('tols', 'rake', {}), /There is no family "tols"\. Did you mean "tool"\?/);
  assert.equal(nearestWord('WOD', ['stone', 'wood']), 'wood');
  assert.equal(nearestWord('wood', []), undefined);
});

test('one bad row costs that one thing, and is said once for each fault', () => {
  const said = [],
    stood = [],
    rows = [{ tool: 'saw' }, { tool: 'swa' }, { tool: 'hammer' }, { tool: 'swa' }];
  const place = ({ tool }) => stood.push(kindOf('tool', tool, { builtIn }).title);
  assert.equal(
    placeEach('tools of the yard', rows, place, message => said.push(message)),
    2,
  );
  assert.deepEqual(stood, ['Saw', 'Hammer']);
  assert.deepEqual(said, ['tools of the yard: 2 left out (row 1, 3). There is no tool "swa". Did you mean "saw"?']);
});

test('a list laid over another has its kinds, those told later too, and keeps its own to itself', () => {
  const below = createKindList(),
    over = kindListOver(below);
  defineKind('tool', 'rake', { title: 'Rake' }, { list: below });
  defineKind('tool', 'hoe', { title: 'Hoe' }, { list: over });
  assert.equal(kindOf('tool', 'rake', { list: over }).title, 'Rake');
  assert.deepEqual(Object.keys(kindsOf('tool', { list: over })), ['rake', 'hoe']);
  assert.deepEqual(Object.keys(kindsOf('tool', { list: below })), ['rake']);
  assert.throws(() => defineKind('tool', 'rake', {}, { list: over }), /is told already/);
  defineKind('tool', 'rake', { title: 'Other' }, { list: over, replace: true });
  assert.deepEqual([over, below].map(list => kindsOf('tool', { list }).rake.title), ['Other', 'Rake']); // prettier-ignore
  assert.throws(() => kindOf('tool', 'hoo', { list: over }), /Did you mean "hoe"/);
});
