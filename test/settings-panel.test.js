// A world's settings: rows of data on the least of a page, what they ask and tell, what is remembered, and what a wrong row is told.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSettings, daySettings, qualitySetting } from '../runtime/pages/settings-panel.js';
import { fakePage } from '../tools/fake-page.mjs';

function pageWithStore(kept = {}) {
  return Object.assign(fakePage(), {
    localStorage: { getItem: name => kept[name] ?? null, setItem: (name, value) => void (kept[name] = value) },
    kept,
  });
}
function settingsOn(t, rows, options = {}) {
  const host = options.host ?? pageWithStore(),
    settings = createSettings({ rows, host, ...options });
  t.after(() => settings.dispose());
  const row = id => settings.element.querySelector(`[data-row="${id}"]`);
  return {
    host,
    settings,
    control: (id, tag = 'input') => row(id).querySelector(tag),
    note: id => row(id).querySelector('small').textContent,
  };
}

test('a row asks the world what holds and tells it what the visitor set', t => {
  let volume = 0.6;
  const heard = [];
  const { settings, control, host } = settingsOn(
    t,
    [{ id: 'sound', name: 'Sound', kind: 'slider', get: () => volume, set: value => (volume = value) }],
    { key: 'KeyO', onChange: (...change) => heard.push(change) },
  );
  assert.equal(control('sound').value, 0.6);
  control('sound').value = '0.25';
  control('sound').tell('input');
  assert.equal(volume, 0.25);
  assert.deepEqual(heard, [['sound', 0.25]]);
  volume = 0.9; // changed by the world: read again when the panel opens
  host.document.body.tell('keydown', { code: 'KeyO' });
  assert.equal(settings.isOpen(), true);
  assert.equal(control('sound').value, 0.9);
});

test('a row that is kept is set again when the page opens, and one without a world behind it holds its own value', t => {
  const rows = heard => [{ name: 'Names', kind: 'switch', start: true, keep: 'names', set: value => heard.push(value) }];
  const first = settingsOn(t, rows([]));
  assert.equal(first.settings.value('Names'), true);
  first.control('Names').checked = false;
  first.control('Names').tell('change');
  const heard = [],
    again = settingsOn(t, rows(heard), { host: pageWithStore(first.host.kept) });
  assert.equal(again.settings.value('Names'), false);
  assert.deepEqual(heard, [false]);
  assert.equal(again.control('Names').checked, false);
});

test('the quality follows the device until a level is chosen, which stays until the visitor changes it', t => {
  let chosen = null;
  const quality = { chosenQuality: () => chosen, chooseQuality: level => (chosen = level), suggestedQuality: () => 'medium' };
  const { control, note } = settingsOn(t, [qualitySetting(quality)]);
  const select = control('quality', 'select'),
    names = select.children.map(option => option.textContent);
  assert.deepEqual(names, ['Automatic (Medium)', 'Low', 'Medium', 'High', 'Ultra']);
  assert.equal(select.value, '');
  assert.match(note('quality'), /Suggested for this device: Medium/);
  select.value = 'high';
  select.tell('change');
  assert.equal(chosen, 'high');
  select.value = '';
  select.tell('change');
  assert.equal(chosen, null);
});

test('the note may suggest a level that Automatic never takes, and Automatic is not named by it', t => {
  const quality = { chosenQuality: () => null, chooseQuality() {}, suggestedQuality: () => 'high', recommendedQuality: () => 'ultra' },
    { control, note } = settingsOn(t, [qualitySetting(quality)]);
  assert.match(note('quality'), /Suggested for this device: Ultra/);
  assert.equal(control('quality', 'select').children[0].textContent, 'Automatic (High)');
});

test('one line says what of the picture is reduced now, the most missed first', t => {
  let parts = ['trees', 'grass', 'shadows', 'clouds', 'glow'];
  const quality = { chosenQuality: () => null, chooseQuality() {}, suggestedQuality: () => 'medium', reducedNow: () => parts },
    { settings, note } = settingsOn(t, [qualitySetting(quality)]);
  assert.match(note('quality'), /Medium\. Reduced now: trees, grass, shadows and 2 more\.$/);
  parts = [];
  settings.sync();
  assert.ok(!note('quality').includes('Reduced'));
});

test('the hour is written as a clock, and says why it cannot be set where it stands still', t => {
  let hour = 0.5,
    why = false;
  const day = { get: () => hour, set: value => (hour = value), isPassing: () => true, pass() {}, fixed: () => why };
  const { settings, control, note } = settingsOn(t, daySettings(day));
  assert.equal(note('hour'), '12:00');
  control('hour').value = '0.25';
  control('hour').tell('input');
  assert.equal(note('hour'), '06:00');
  why = 'Under the ground';
  settings.sync();
  assert.equal(note('hour'), '06:00 · Under the ground');
  assert.equal(control('hour').disabled, true);
  assert.equal(control('pass').disabled, true);
});

test('a wrong row is told in one line', () => {
  const host = pageWithStore(),
    settings = rows => () => createSettings({ rows, host });
  assert.throws(
    settings([{ name: 'Sound', kind: 'knob' }]),
    /rows\[0\] \("Sound"\) has the kind "knob", which is not one of: switch, slider/,
  );
  assert.throws(settings([{ name: 'Sound', kind: 'slider' }]), /rows\[0\].*has no function get/);
  assert.throws(settings([{ name: 'Look', kind: 'choice', start: 1 }]), /"Look"\) has no choices/);
  assert.throws(() => settings([{ name: 'A', kind: 'switch', start: false }])().value('B'), /there is no row "B", only: A/);
});
