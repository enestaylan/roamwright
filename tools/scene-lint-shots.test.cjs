'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { bodiesOnStage, lintShots } = require('./scene-lint-shots.cjs');
const { DEFAULT_ERRORS, lintCatalog } = require('./scene-lint.cjs');
const { checkSceneCameraGround } = require('./scene-camera-ground.cjs');

const scene = over => ({
  id: 'parley',
  marker: [0, 0],
  dur: 8,
  cast: { rider: { p: [0, 0] } },
  steps: [],
  cam: [
    [0, 0, 1.7, 6, 0, 1.4, 0],
    [4, 0, 1.7, 6, 0, 1.4, 0],
  ],
  ...over,
});
const kinds = (event, options) => lintShots(event, options).map(f => `${f.kind} ${f.t}`);

test('a shot with somebody in it passes, and one turned away from them is found', () => {
  assert.deepEqual(kinds(scene()), []);
  const away = scene({
    cam: [
      [0, 0, 1.7, 6, 0, 1.4, 0],
      [4, 0, 1.7, 6, 0, 1.4, 20, 1],
    ],
  });
  assert.deepEqual(kinds(away), ['NOBODY 4']);
  assert.match(lintShots(away)[0].text, /from 4 s to 8 s/);
  assert.deepEqual(kinds(away, { views: [4] }), [], 'a view marked as one is let be');
});

test('a short insert, a hidden player and a troop are told apart', () => {
  const insert = scene({ dur: 5.5, cam: scene().cam.concat([[4.2, 0, 1.7, 6, 0, 1.4, 20, 1]]) });
  assert.deepEqual(kinds(insert), []);
  assert.deepEqual(kinds(scene({ cast: { rider: { p: [0, 0], hide: true } } })), ['NOBODY 0']);
  assert.deepEqual(kinds(scene({ cast: { rider: { p: [0, 0], hide: true } }, steps: [[1, 'show', 'rider']] })), []);
  const troops = { spears: { n: 20, wide: 5, gap: [1.4, 1.6], at: [40, 0], hide: true } };
  const field = steps => scene({ cast: { rider: { p: [0, 40] } }, troops, steps });
  assert.deepEqual(kinds(field([])), ['NOBODY 0']);
  assert.deepEqual(
    kinds(
      field([
        [0, 'cue', 'field', 'show', 'spears'],
        [0, 'cue', 'field', 'go', 'spears', 0, -4, 3],
      ]),
    ),
    [],
  );
});

test('a body is followed along its walk, and a camera carried with one goes with it', () => {
  const gone = scene({ steps: [[0, 'move', 'rider', 60, 6, 1]] });
  assert.equal(lintShots({ ...gone, cam: [scene().cam[0], [4, 0, 1.7, 6, 0, 1.4, 0, 1]] }).length, 1);
  const [rider] = bodiesOnStage(gone, { move: ['move'], place: 'place', show: 'show', hide: 'hide' });
  assert.deepEqual(rider.way.at(-1).slice(0, 3), [1, 60, 6]);
  assert.deepEqual(kinds({ ...gone, camOn: 'rider' }), []);
  const thrown = scene({ steps: [[0, 'fall', 'rider', 'thrown', { to: [60, 6] }]] });
  assert.equal(lintShots({ ...thrown, cam: [scene().cam[0], [4, 0, 1.7, 6, 0, 1.4, 0, 1]] }).length, 1, 'who fell lies where they fell to');
});

test('a scene whose places are counted anew, and a shot that follows something by name, are left alone', () => {
  const away = [[0, 0, 1.7, 6, 0, 1.4, 20]];
  assert.deepEqual(kinds(scene({ cam: away })), ['NOBODY 0']);
  assert.deepEqual(kinds(scene({ cam: away, steps: [[2, 'anchor', 'ford']] })), []);
  assert.deepEqual(kinds(scene({ cam: [[0, 0, 1.7, 6, '@moon']] })), []);
});

test('a camera tens of metres above its people is found by its aim or by the ground', () => {
  const high = scene({ cam: [[0, 0, 45, 30, 0, 1, 0]] });
  assert.deepEqual(kinds(high), ['CAMHIGH 0']);
  assert.deepEqual(kinds(scene({ cam: [[0, 0, 15, 20, 0, 1, 0]] })), []);
  const level = scene({ cam: [[0, 0, 2, 20, 0, 2, 9]] }); // looks out level, over people far below
  assert.deepEqual(kinds(level), [], 'nothing in the script alone tells it');
  assert.deepEqual(kinds(level, { groundAt: () => -40 }), ['CAMHIGH 0']);
  assert.deepEqual(kinds(scene({ ...level, cast: { rider: { p: [0, 0], y: 1 } } }), { groundAt: () => -40 }), [], 'held at 1 m');
  assert.deepEqual(kinds(scene({ ...level, cast: { rider: { p: [0, 0], y: ['ground', 38] } } }), { groundAt: () => -40 }), []);
  assert.deepEqual(kinds(scene({ ...level, cast: { rider: { p: [0, 0], y: 'terrace' } } }), { groundAt: () => -40 }), []);
  const over = checkSceneCameraGround(level, { groundAt: () => 0, resolveAnchor: () => ({ x: 0, y: 40, z: 0 }) });
  assert.equal(over.ok, false);
  assert.equal(over.high[0].kind, 'CAMHIGH');
});

test('the catalogue check fails on both, and a scene may mark its own views', () => {
  const empty = scene({ cam: [[0, 0, 1.7, 6, 0, 1.4, 20]] });
  assert.ok(DEFAULT_ERRORS.has('NOBODY') && DEFAULT_ERRORS.has('CAMHIGH') && DEFAULT_ERRORS.has('LAY'));
  assert.equal(lintCatalog([empty], { errorsOnly: true }).hasErrors, true);
  assert.equal(lintCatalog([{ ...empty, views: [0] }], { errorsOnly: true }).hasErrors, false);
});

test('a prop on the stage is laid down over its seconds, a hidden one may be laid at once', () => {
  const lay = steps =>
    lintCatalog([scene({ steps })], { errorsOnly: true })
      .report[0].found.map(f => f.kind)
      .join();
  const hand = [1, 'prop', 'sword', 'hand', 'rider'];
  assert.equal(lay([hand, [3, 'prop', 'sword', 'lay', 1, 0, 0, 0]]), 'LAY');
  assert.equal(lay([hand, [3, 'prop', 'sword', 'lay', 1, 0, 0, 0, 0]]), 'LAY');
  assert.equal(lay([hand, [3, 'prop', 'sword', 'lay', 1, 0, 0, 0, 0.6]]), '');
  assert.equal(lay([[3, 'prop', 'sword', 'lay', 1, 0, 0, 0]]), '');
  assert.equal(
    lay([
      [1, 'prop', 'sword', 'wear', 'rider', 'pelvis'],
      [2, 'prop', 'sword', 'hide'],
      [3, 'prop', 'sword', 'lay', 1, 0, 0, 0],
    ]),
    '',
  );
});

test('a body set down elsewhere at a cut stays where it was until then; in mid-shot it has been on its way there', () => {
  const cam = [
    [0, 0, 1.7, 6, 0, 1.4, 0],
    [4, 0, 1.7, 6, 0, 1.4, 0, 1],
    [7.9, 90, 1.7, 66, 90, 1.4, 60, 1],
  ];
  const steps = [[7.9, 'place', 'rider', 90, 60]];
  assert.deepEqual(kinds(scene({ cam, steps })), []);
  assert.deepEqual(kinds(scene({ cam: cam.slice(0, 2), steps })), ['NOBODY 4']);
});
