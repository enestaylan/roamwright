'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createScenePerformer } = require('../motion/films/scene-performer.js');
const { PROP_STEP_NAMES, STEP_NAMES } = require('../runtime/films/scene-step-names.js');
const { lintCatalog } = require('./scene-lint.cjs');
const { lintNames, usedNames } = require('./scene-names.cjs');

const performer = () => createScenePerformer({ playback: {}, figures: {}, coverage: {} });
const words = (...list) => ({ has: word => list.includes(word), known: () => list });
const world = {
  names: {
    ...Object.fromEntries(
      Object.entries(performer())
        .filter(([kind]) => kind.endsWith('erbs'))
        .map(([kind, list]) => [kind.slice(0, -1), words(...list)]),
    ),
    person: words('ada', 'ben'),
    prop: words('chest', 'lamp'),
    pose: words('idle', 'kneel', 'talk'),
    act: words('nod', 'greet'),
    mood: words('calm', 'grief'),
    joint: words('head', 'chest'),
    place: words('harbour', 'tower.top'),
    height: words('harbour', 'tower.top'),
    space: words('yard'),
    set: words('stalls'),
    burst: words('dust', 'fire'),
    beam: words('ice'),
    shaft: words('arrow'),
    column: words('smoke'),
    coupling: words('carry'),
    mount: words('rear'),
    fallStart: words('push'),
    strike: words('hit'),
    state: words('wreck'),
    cue: words('stalls', 'bell'),
    sound: words('toll'),
    crew: words('watch'),
    target: words('@moon'),
  },
  cueWords: { bell: ['sound'] },
  also: event => (event.crew ? [{ kind: 'crew', word: event.crew }] : []),
};
const scene = (extra = {}, ...steps) => ({
  id: 'demo',
  dur: 20,
  space: 'yard',
  at: 'harbour',
  set: 'stalls',
  cast: { ada: { p: [0, 0], pose: 'idle', mood: 'calm' }, ben: { p: [3, 0] } },
  steps,
  ...extra,
});
const texts = event => lintNames(event, world).map(f => f.text);

test('every verb of the performer, and all it can do with a prop, has its words named', () => {
  const { verbs, propVerbs } = performer();
  assert.deepEqual(Object.keys(STEP_NAMES).sort(), [...verbs].sort());
  assert.deepEqual(Object.keys(PROP_STEP_NAMES).sort(), [...propVerbs].sort());
});

test('a scene that names only what is there is let through', () => {
  const event = scene(
    { crew: 'watch', camOn: 'ada' },
    [0, 'prop', 'chest', 'show', 1, ['ground', 0.2], 2],
    [0, 'prop', 'lamp', 'wear', 'ada', 'chest'],
    [1, 'move', 'ada', 1, 2, 3, ['tower.top', 1]],
    [1, 'look', 'ada', null],
    [2, 'look', 'ada', 'ben:eyes'],
    [2, 'look', 'ben', [1, 'harbour', 2]],
    [3, 'act', 'ada', 'nod'],
    [3, 'act', 'ada', 'greet', 'ben'],
    [4, 'couple', 'ada', 'ben', 'carry', 1],
    [5, 'beam', 'ice', 'ada', '@moon', 1],
    [6, 'prop', 'chest', 'tie', 'ada', [1, 2, 3], 'ben'],
    [7, 'cue', 'bell', 'toll'],
    [8, 'attack', 'ada', 'ben'],
  );
  assert.deepEqual(texts(event), []);
});

test('one wrong name of each kind is refused, by its word', () => {
  const wrong = {
    prop: scene({}, [1, 'prop', 'chset', 'show', 1, 0, 2]),
    propVerb: scene({}, [1, 'prop', 'chest', 'shwo', 1, 0, 2]),
    joint: scene({}, [1, 'prop', 'chest', 'wear', 'ada', 'haed']),
    set: scene({ set: 'stall' }),
    place: scene({ at: 'harbor' }),
    anchor: scene({}, [1, 'anchor', 'towr']),
    height: scene({}, [1, 'burst', 'dust', [0, ['towr.top', 1], 0], 4, 1]),
    space: scene({ space: 'yrad' }),
    person: scene({ cast: { adda: {} } }),
    cast: scene({}, [1, 'show', 'bne']),
    target: scene({}, [1, 'look', 'ada', 'bne']),
    partner: scene({}, [1, 'take', 'ada', 'bne']),
    pose: scene({}, [1, 'pose', 'ada', 'kneal']),
    castPose: scene({ cast: { ada: { pose: 'kneal' } } }),
    act: scene({}, [1, 'act', 'ada', 'nodd']),
    mood: scene({}, [1, 'mood', 'ada', 'greif']),
    burst: scene({}, [1, 'burst', 'dsut', 'ada', 4, 1]),
    beam: scene({}, [1, 'beam', 'icee', 'ada', 'ben', 1]),
    shaft: scene({}, [1, 'shoot', 'arow', 'ada', 'ben', 1]),
    column: scene({}, [1, 'column', 'smok', 'ada', 4, 1]),
    coupling: scene({}, [1, 'couple', 'ada', 'ben', 'cary']),
    mount: scene({}, [1, 'horse', 'ada', 'raer']),
    fallStart: scene({}, [1, 'fall', 'ada', 'psuh']),
    strike: scene({}, [1, 'attack', 'ada', 'ben', 'hti']),
    state: scene({}, [1, 'state', 'wrek']),
    cue: scene({}, [1, 'cue', 'stall', 'show']),
    sound: scene({}, [1, 'cue', 'bell', 'tol']),
    crew: scene({ crew: 'wacth' }),
    verb: scene({}, [1, 'mvoe', 'ada', 1, 2, 3]),
  };
  const spelt =
    /chset|shwo|haed|'stall'|harbor|towr|yrad|adda|bne|kneal|nodd|greif|dsut|icee|arow|smok'|cary|raer|psuh|hti|wrek|tol'|wacth|mvoe/;
  for (const [kind, event] of Object.entries(wrong)) {
    const found = texts(event);
    assert.equal(found.length, 1, `${kind}: ${found.join(' | ') || 'nothing found'}`);
    assert.match(found[0], spelt, kind);
  }
  assert.equal(texts(wrong.prop)[0], "there is no prop 'chset'; nearest 'chest' (step 1, 'prop')");
});

test('a step inside a step, and a step with nobody in it, are refused', () => {
  assert.match(
    texts(
      scene({}, [
        [1, 'hide', 'ada'],
        [1, 'show', 'ben'],
      ]),
    )[0],
    /which is no step/,
  );
  assert.match(texts(scene({}, [1, 'hide']))[0], /no member of the cast 'undefined'/);
});

test('the catalogue fails for a wrong name, and says where it is written', () => {
  const event = { ...scene({}, [1, 'pose', 'ada', 'kneal']), marker: [0, 0], narration: [], cam: [] };
  const { hasErrors, report } = lintCatalog([event], {
    errorsOnly: true,
    world: { ...world, whereOf: (_, word, by) => `scenes.js:4 (${by} ${word})` },
  });
  assert.equal(hasErrors, true);
  assert.deepEqual(
    report[0].found.filter(f => f.kind === 'NAME').map(f => f.text),
    ["scenes.js:4 (pose kneal): there is no pose 'kneal'; nearest 'kneel' (step 1, 'pose')"],
  );
  assert.equal(lintCatalog([event], { errorsOnly: true }).report[0].found.filter(f => f.kind === 'NAME').length, 0);
});

test('usedNames gives who asks for each name', () => {
  const used = usedNames([scene({}, [0, 'prop', 'chest', 'show', 0, 0, 0]), { ...scene({}, [0, 'prop', 'chest', 'hide']), id: 'second' }]);
  assert.deepEqual([...used.get('prop').get('chest')], ['demo', 'second']);
  assert.equal(used.get('prop').has('lamp'), false);
});
