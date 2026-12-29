// What a page keeps for its tab, what is switched round the view, and the line that offers something to do.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHudFrame } from '../runtime/pages/hud-frame.js';
import { pressButtons } from '../runtime/pages/page-buttons.js';
import { createTabNote } from '../runtime/pages/tab-note.js';
import { createJourneyStore } from '../runtime/visitor/journey.js';
import { createBoxSwitch, createScreenSwitch, createSoundSwitch } from '../runtime/visitor/visitor-switches.js';
import { fakePage } from '../tools/fake-page.mjs';

function tabStorage() {
  const kept = new Map();
  return {
    kept,
    getItem: key => kept.get(key) ?? null,
    setItem: (key, text) => kept.set(key, text),
    removeItem: key => kept.delete(key),
  };
}

test('a page keeps one thing for its tab, and only the one it is meant for takes it', () => {
  const storage = tabStorage(),
    note = createTabNote({ key: 'haven:sought', getStorage: () => storage });
  assert.equal(note.read(), null);
  note.keep({ room: 'loft' });
  assert.equal(
    note.take(({ room }) => room === 'cellar'),
    null,
  );
  assert.deepEqual(note.read(), { room: 'loft' });
  assert.deepEqual(
    note.take(({ room }) => room === 'loft'),
    { room: 'loft' },
  );
  assert.equal(storage.kept.size, 0);
  storage.setItem('haven:sought', 'written by another');
  assert.equal(note.read(), null);
  note.drop();
  assert.equal(storage.kept.size, 0);
});

test('a browser that keeps nothing for a page stops nothing', () => {
  const refuses = createTabNote({
      key: 'haven:sought',
      getStorage() {
        throw new Error('denied');
      },
    }),
    none = createTabNote({ key: 'haven:sought', getStorage: () => null });
  for (const note of [refuses, none]) {
    note.keep('the mill');
    assert.equal(note.take(), null);
    note.drop();
  }
});

test('a page knows ahead which kind of journey ends on it', () => {
  const storage = tabStorage(),
    journeys = createJourneyStore({ getStorage: () => storage });
  assert.equal(journeys.isFor('search'), false);
  journeys.note({ land: 'haven', x: 4, z: -2, aim: { kind: 'search', id: 'mill' } });
  assert.deepEqual([journeys.isFor('search'), journeys.isFor('place')], [true, false]);
  assert.equal(journeys.take('haven', 4, -2).aim.id, 'mill');
  assert.equal(journeys.isFor('search'), false);
});

test('the numbers, the sound and the whole screen are switched by their buttons, which show how they stand', () => {
  const { document } = fakePage(),
    make = tag => document.createElement(tag),
    [numbers, sound, full, leave] = ['b-metrics', 'b-sound', 'b-full', 'b-leave'].map(() => make('button')),
    box = make('div'),
    told = [];
  box.hidden = true;
  const boxed = createBoxSwitch({ box, button: numbers, onTurn: isShown => told.push(isShown) });
  numbers.click();
  assert.deepEqual([box.hidden, boxed.isShown(), numbers.classList.contains('on')], [false, true, true]);
  boxed.toggle();
  assert.deepEqual([box.hidden, boxed.isShown(), numbers.classList.contains('on')], [true, false, false]);
  assert.deepEqual(told.splice(0), [true, false]);

  const heard = { muted: true, mute: on => (heard.muted = on) };
  createSoundSwitch({ sound: heard, button: sound });
  assert.equal(sound.classList.contains('muted'), true);
  sound.click();
  assert.deepEqual([heard.muted, sound.classList.contains('muted')], [false, false]);

  const screen = createScreenSwitch({ frame: { toggleFullScreen: onFail => onFail() }, tell: words => told.push(words), button: full });
  full.click();
  screen.show(true);
  assert.deepEqual([told.splice(0), full.classList.contains('on')], [['Full screen is not available in this browser.'], true]);

  pressButtons(id => (id === 'b-leave' ? leave : null), { 'b-leave': () => told.push('left'), 'b-wiki': () => told.push('read') });
  leave.click();
  assert.deepEqual(told, ['left']);
});

test('a line may offer something to do, and the next line does without it', () => {
  const { document } = fakePage(),
    line = document.createElement('div'),
    done = [],
    hud = createHudFrame({ getLocName: () => line, getLocWay: () => line, getToast: () => line, readWhereabouts: () => null });
  hud.toast('There is a newer page.', 60, { text: 'Reload', does: () => done.push('again') });
  assert.equal(line.children[0].textContent, 'Reload');
  line.children[0].click();
  assert.deepEqual(done, ['again']);
  hud.toast('Flying.');
  assert.equal(line.textContent, 'Flying.');
});
