// The title, its loading bar and the panel of the controls, on the least of a page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createControlsPanel, TOUCH_CONTROLS } from '../runtime/pages/key-guide.js';
import { createLoadingBar } from '../runtime/loading/loading-page.js';
import { createTitlePage } from '../runtime/loading/title-page.js';
import { fakePage } from '../tools/fake-page.mjs';

const after = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

function titleOn(t, options) {
  const { document: doc } = fakePage(),
    title = createTitlePage({ title: 'Haven', fadeMs: 5, doc, ...options });
  t.after(() => title.dispose());
  return { doc, title, button: name => title.element.querySelectorAll('button').find(button => button.textContent === name) };
}

test('a way does its steps behind the bar, once, and the title goes when the world stands', async t => {
  const done = [],
    seen = [];
  const step = name => [name, () => (done.push(name), seen.push(title.loading.element.querySelector('span').textContent))];
  const { title, button } = titleOn(t, { ways: [{ name: 'Enter', steps: [step('The land'), step('The houses')] }] });
  button('Enter').click();
  assert.equal(title.element.querySelector('.tt-ways').hidden, true);
  assert.equal(await title.choose('Enter'), false); // it is being made already
  while (title.isOpen()) await after(5);
  assert.deepEqual(done, ['The land', 'The houses']);
  assert.deepEqual(seen, ['1 of 2 · The land', '2 of 2 · The houses']);
  await after(20);
  assert.equal(title.element.hidden, true);
});

test('a way that fails says so and is offered again', async t => {
  t.mock.method(console, 'error', () => {});
  let isBroken = true;
  const work = () => {
    if (isBroken) throw new Error('no network');
  };
  const { title } = titleOn(t, { ways: [{ name: 'Enter', steps: [['The land', work]] }] });
  assert.equal(await title.choose('Enter'), false);
  const bar = title.loading.element;
  assert.equal(bar.querySelector('span').textContent, 'The land: this could not be done');
  assert.ok(bar.classList.contains('ld-failed'));
  assert.equal(title.element.querySelector('.tt-ways').hidden, false);
  isBroken = false;
  assert.equal(await title.choose('Enter'), true);
});

test('a title of the page’s own markup is taken as it stands, and told where to', async t => {
  const { document: doc } = fakePage(),
    [element, doors, button] = ['div', 'div', 'button'].map(tag => doc.createElement(tag)),
    seen = [],
    loading = { hide: () => seen.push('hide'), fail: text => seen.push(text) };
  const title = createTitlePage({
    standing: { element, doors },
    ways: [{ name: 'North', button, go: (_, to) => (seen.push(to), false) }],
    loading,
    doc,
    fadeMs: 5,
  });
  t.after(() => title.dispose());
  assert.equal(doc.getElementById('tt-style'), null);
  assert.equal(button.textContent, 'North');
  assert.equal(await title.choose('North', 'the mill'), false);
  assert.deepEqual([seen, doors.hidden, title.isOpen()], [['the mill', 'hide'], false, true]);
  title.offer([{ name: 'Try again', button: doc.createElement('button'), go: () => {} }]);
  assert.equal(button.hidden, true);
  assert.throws(() => title.choose('North'), /only: Try again/);
  assert.equal(await title.choose('Try again'), true);
});

test('a finished job hands the bar to the next, and hides it where none comes', async () => {
  const { document: doc } = fakePage(),
    bar = createLoadingBar({ doc, handOnMs: 15 });
  bar.show(1, 2, 'The land');
  assert.equal(bar.element.querySelector('i').style.width, '50%');
  bar.handOn();
  bar.show(1, 3, 'The scene'); // taken over
  await after(30);
  assert.equal(bar.element.hidden, false);
  bar.hideHanded(); // not handed on: it stays
  assert.equal(bar.element.hidden, false);
  bar.handOn();
  await after(30);
  assert.equal(bar.element.hidden, true);
});

test('a bar of the page’s own markup is taken as it stands', () => {
  const { document: doc } = fakePage(),
    element = doc.createElement('div'),
    placed = [];
  element.innerHTML = '<span></span><div><i></i></div>';
  const bar = createLoadingBar({ element, place: (_, isOver) => placed.push(isOver), isPanelOpen: () => true, overClass: 'over' });
  bar.show(1, 4, 'The map');
  assert.deepEqual(placed, [true]);
  assert.ok(element.classList.contains('over'));
  bar.hideOver();
  assert.equal(element.hidden, true);
  assert.equal(doc.getElementById('ld-style'), null);
});

test('the controls are the keys, or what a finger does where there are only fingers', t => {
  const host = fakePage(),
    keys = createControlsPanel({ host, key: 'KeyK' });
  t.after(() => keys.dispose());
  host.document.body.tell('keydown', { code: 'KeyK' });
  assert.equal(keys.isOpen(), true);
  assert.match(keys.body.textContent, /WASD/);
  const touch = createControlsPanel({ host: Object.assign(fakePage(), { matchMedia: () => ({ matches: true }) }) });
  t.after(() => touch.dispose());
  assert.match(touch.body.textContent, new RegExp(TOUCH_CONTROLS[0][0]));
});

test('what is wrong is said in one line', () => {
  const { document: doc } = fakePage(),
    ways = given => () => createTitlePage({ title: 'Haven', ways: given, doc });
  assert.throws(ways([]), /ways is empty/);
  assert.throws(ways([{ name: 'Enter' }]), /"Enter" leads nowhere: give go, a function, or steps/);
  assert.throws(() => createControlsPanel({ host: fakePage(), controls: [['M']] }), /controls\[0\] \("M"\) has no text does/);
});
