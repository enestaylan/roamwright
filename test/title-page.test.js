// The title, its loading bar and the panel of the controls, on the least of a page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createControlsPanel, createKeyGuide, joinSingleKeys, TOUCH_CONTROLS } from '../runtime/pages/key-guide.js';
import { createLoadingBar, loadingBarHtml } from '../runtime/loading/loading-page.js';
import { layTitle } from '../runtime/loading/lay-title.js';
import { titleHtml } from '../runtime/loading/title-markup.js';
import { createTitleWays, uncoverWorld } from '../runtime/loading/title-ways.js';
import { fakePage } from '../tools/fake-page.mjs';

const after = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

function titleOn(t, options) {
  const { document: doc } = fakePage(),
    title = createTitleWays({ element: layTitle({ name: 'Haven', backdrop: false }, doc), fadeMs: 5, doc, ...options });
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

test('what is credited is shut by a press beside it, and not by one in it', t => {
  const { document: doc } = fakePage();
  doc.body.innerHTML = titleHtml({
    name: 'Haven',
    ways: [{ name: 'North' }],
    credits: { line: 'After a tale', open: 'Credits', paragraphs: [['By many.']] },
  });
  const element = doc.body.querySelector('.tt-page'),
    title = createTitleWays({ element, ways: [{ name: 'North', go: () => {} }], doc, fadeMs: 5 }),
    credit = element.querySelector('.tt-credit');
  t.after(() => title.dispose());
  credit.setAttribute('open', '');
  credit.querySelector('p').tell('pointerdown');
  assert.equal(credit.getAttribute('open'), '');
  element.querySelector('h1').tell('pointerdown');
  assert.equal(credit.getAttribute('open'), null);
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
    seen = [],
    loading = { hide: () => seen.push('hide'), fail: text => seen.push(text) };
  doc.body.innerHTML = titleHtml({
    name: 'Haven',
    ways: [
      { name: 'North', value: 'north' },
      { name: 'South', value: 'south' },
    ],
    search: { name: 'Search' },
  });
  const element = doc.body.querySelector('.tt-page'),
    [north, south, search] = element.querySelectorAll('button');
  const title = createTitleWays({
    element,
    ways: [{ name: 'North', value: 'north', note: 'Hills', go: (_, to) => (seen.push(to), false) }],
    loading,
    doc,
    fadeMs: 5,
  });
  t.after(() => title.dispose());
  assert.equal(doc.getElementById('tt-style'), null, 'the page has its style');
  assert.deepEqual([north.title, north.hidden, south.hidden, search.hidden], ['Hills', false, true, false]);
  assert.equal(await title.choose('North', 'the mill'), false);
  assert.deepEqual([seen, element.querySelector('.tt-ways').hidden, title.isOpen()], [['the mill', 'hide'], false, true]);
  title.offer([{ name: 'Try again', go: () => {} }]);
  assert.deepEqual([north.textContent, south.hidden], ['Try again', true], 'a button that stands unused takes it');
  assert.throws(() => title.choose('North'), /only: Try again/);
  assert.equal(await title.choose('Try again'), true);
  assert.ok(element.classList.contains('gone'));
});

test('a finished job hands the bar to the next, and hides it where none comes', async () => {
  const { document: doc } = fakePage(),
    bar = createLoadingBar({ doc, handOnMs: 15 });
  bar.show(1, 2, 'The land');
  assert.equal(bar.element.querySelector('i').style.transform, 'scaleX(0.5)');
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

test('a bar of the page’s own markup stands in its column until that goes or a panel covers it', () => {
  const { document: doc } = fakePage();
  doc.body.innerHTML = `<div class="column">${loadingBarHtml({ inline: true })}<p></p></div>`;
  const [column] = doc.body.children,
    [element, after] = column.children,
    bar = createLoadingBar({ element }),
    stands = () => [element.parentNode === column, element.classList.contains('ld-inline'), element.classList.contains('ld-over')];
  bar.show(1, 4, 'The land');
  assert.deepEqual(stands(), [true, true, false]);
  bar.show(1, 4, 'The map', { over: true });
  assert.deepEqual(stands(), [false, false, true]);
  bar.hideOver();
  assert.equal(element.hidden, true);
  bar.show(2, 4, 'The houses');
  assert.deepEqual(
    [stands(), column.children],
    [
      [true, true, false],
      [element, after],
    ],
    'back in its place',
  );
  bar.lift();
  assert.deepEqual(stands(), [false, false, false], 'over the page, before its column fades');
  column.classList.add('gone');
  bar.show(3, 4, 'The people');
  assert.equal(stands()[0], false);
  assert.equal(doc.getElementById('ld-style'), null, 'the page has its style');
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

test('in the corner the keys of one letter share a line, and the others keep theirs', t => {
  const lines = [['Shift', 'faster'], ['N', 'day or night'], ['1 – 7', 'the best views'], ['M', 'map'], ['/', 'search']]; // prettier-ignore
  assert.deepEqual(joinSingleKeys(lines), [['Shift', 'faster'], ['N · M', 'day or night · map'], ['/', 'search'], ['1 – 7', 'the best views']]); // prettier-ignore
  assert.deepEqual(joinSingleKeys([['Shift', 'faster']]), [['Shift', 'faster']]);
  const root = fakePage().document.body,
    guides = [true, false].map(joined =>
      createKeyGuide({ keys: lines, root, joined, host: fakePage(), doc: root.ownerDocument ?? fakePage().document }),
    );
  t.after(() => guides.forEach(guide => guide.dispose()));
  assert.deepEqual(guides.map(({ element }) => element.children.length / 2), [4, 5]); // prettier-ignore
});

test('what is wrong is said in one line', () => {
  const { document: doc } = fakePage(),
    ways = given => () => createTitleWays({ element: layTitle({ name: 'Haven' }, doc), ways: given, doc });
  assert.throws(ways([]), /ways is empty/);
  assert.throws(ways([{ name: 'Enter' }]), /"Enter" leads nowhere: give go, a function, or steps/);
  assert.throws(() => createControlsPanel({ host: fakePage(), controls: [['M']] }), /controls\[0\] \("M"\) has no text does/);
});

test('a title fades from over the world, whose buttons are there at once and whose keys are heard', async () => {
  const { document: doc } = fakePage(),
    [title, hud, canvas] = ['div', 'div', 'canvas'].map(tag => doc.createElement(tag)),
    said = [];
  doc.body.append(title, hud, canvas);
  hud.hidden = true;
  uncoverWorld({ title, hud, canvas, lift: () => said.push(hud.hidden), fadeMs: 10 });
  assert.deepEqual([said, hud.hidden, !!title.hidden, title.classList.contains('gone')], [[true], false, false, true]);
  assert.equal(doc.activeElement, canvas);
  await after(20);
  assert.equal(title.hidden, true);
});

test('a page that stands upright shows the tall picture where its title has one', () => {
  const { document: doc } = fakePage(),
    title = layTitle({ name: 'Haven', picture: { src: './haven.webp', tall: { src: './haven-tall.webp' } } }, doc),
    source = title.querySelector('.tt-picture source');
  assert.equal(source.getAttribute('srcset'), './haven-tall.webp');
  assert.match(source.getAttribute('media'), /max-aspect-ratio/);
  assert.equal(title.querySelector('.tt-picture img').getAttribute('srcset'), null);
  assert.equal(title.querySelector('.tt-picture img').getAttribute('src'), './haven.webp');
});

test('a title with a sharp picture leaves the choice to the screen', () => {
  const { document: doc } = fakePage(),
    img = layTitle({ name: 'Haven', picture: { src: './haven.webp', sharp: './haven-sharp.webp' } }, doc).querySelector('.tt-picture img');
  assert.equal(img.getAttribute('srcset'), './haven.webp 1920w, ./haven-sharp.webp 3840w');
  assert.equal(img.getAttribute('src'), './haven.webp');
});

test('a title may stand on a picture of its world: there is no canvas then', () => {
  const { document: doc } = fakePage(),
    title = layTitle({ name: 'Haven', picture: { src: './haven.webp' } }, doc);
  assert.equal(title.querySelector('.tt-picture img').getAttribute('src'), './haven.webp');
  assert.equal(title.querySelector('canvas'), null);
});
