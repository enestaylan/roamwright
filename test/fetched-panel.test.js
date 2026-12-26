// A panel that is fetched when it first opens: the bar over it, the first drawing told, a failure said in it and fetched again.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFetchedPanel } from '../runtime/loading/fetched-panel.js';
import { createLoadingBar } from '../runtime/loading/loading-page.js';
import { fakePage } from '../tools/fake-page.mjs';

const settled = () => new Promise(setImmediate);

function panelIn({ fetch, words, here, draw = () => {} }) {
  const host = fakePage(),
    body = host.document.createElement('div'),
    said = [],
    page = { isOpen: true },
    bar = {
      show: (step, steps, text, { over }) => said.push(`${step} of ${steps} ${text}${over ? ' over' : ''}`),
      hide: () => said.push('hide'),
      hideOver: () => said.push('hide over'),
      handOn: () => said.push('hand on'),
      hideHanded: () => said.push('hide if handed'),
    };
  const panel = createFetchedPanel({
    frame: { body, isOpen: () => page.isOpen },
    fetch,
    here,
    draw(part) {
      said.push(`draw ${part}`);
      draw(bar);
    },
    bar,
    words,
    log: (kind, text) => said.push(`${kind}: ${text}`),
    nextFrame: act => act(),
  });
  return { panel, said, body, page };
}

test('the wait is told over the panel, the first drawing too, and the next opening only draws', async () => {
  const { panel, said } = panelIn({ fetch: async () => 'the map', words: { loading: 'Loading the map', drawing: 'Drawing the map' } });
  panel.open();
  assert.equal(panel.isHere, false);
  await settled();
  assert.deepEqual(said, [
    '1 of 2 Loading the map over',
    'hand on',
    '2 of 2 Drawing the map over',
    'hide over',
    'draw the map',
    'hide if handed',
  ]);
  assert.equal(panel.isHere, true);
  said.length = 0;
  panel.open();
  assert.deepEqual(said, ['draw the map']);
});

test('a failure is said in the panel, and the next opening fetches again', async () => {
  let isDown = true;
  const { panel, said, body } = panelIn({
    async fetch() {
      if (isDown) throw new Error('offline');
      return 'the list';
    },
    words: { loading: 'Loading the list', waiting: 'A moment', failed: 'It did not arrive' },
  });
  panel.open();
  assert.equal(body.children[0].textContent, 'A moment');
  await settled();
  assert.deepEqual(
    body.children.map(line => line.textContent),
    ['It did not arrive'],
  );
  assert.equal(said.at(-1), 'error: Loading the list: it could not be fetched: offline');
  isDown = false;
  panel.open();
  await settled();
  assert.equal(body.children.length, 0);
  assert.deepEqual(said.slice(-2), ['draw the list', 'hide if handed']);
});

test('nothing is drawn in a panel that was shut meanwhile, nor waited for where it is here already', async () => {
  const shut = panelIn({ fetch: async () => 'the graph' });
  shut.panel.open();
  shut.page.isOpen = false;
  await settled();
  assert.deepEqual(shut.said, ['1 of 1 Loading the page over', 'hide']);
  const ahead = panelIn({ fetch: () => assert.fail('it is here'), here: () => 'the map' });
  ahead.panel.open();
  assert.deepEqual(ahead.said, ['draw the map']);
});

test('what the part waits for as it is drawn goes on in the count that fetched it', async () => {
  const { document } = fakePage(),
    bar = createLoadingBar({ doc: document, isPanelOpen: () => true }),
    line = () => bar.element.querySelector('span').textContent;
  const panel = createFetchedPanel({
    frame: { body: document.createElement('div'), isOpen: () => true },
    fetch: async () => 'the wiki',
    draw: () => bar.show(1, 1, 'Loading its text', { over: true }),
    bar,
  });
  panel.open();
  assert.match(line(), /1 of 1/);
  await settled();
  assert.equal(bar.element.hidden, false);
  assert.match(line(), /2 of 2.*Loading its text/, 'one count, which only rises');
  bar.dispose();
});
