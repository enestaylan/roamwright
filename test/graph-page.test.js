import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createGraph } from '../runtime/graph/graph-data.js';
import { graphOfWiki } from '../runtime/graph/graph-of-wiki.js';
import { createGraphPage } from '../runtime/graph/graph-page.js';
import { createGraphView } from '../runtime/graph/graph-view.js';
import { areCrossed, layOutTies } from '../runtime/graph/ties-layout.js';
import { boxesOverlap, tieListHtml, tiesHtml } from '../runtime/graph/ties-markup.js';
import { createTies } from '../runtime/graph/ties.js';
import { createWikiCatalog } from '../runtime/wiki/wiki-catalog.js';
import { createWiki } from '../runtime/wiki/wiki.js';
import { fakePage } from '../tools/fake-page.mjs';

const kinds = [
  { id: 'person', name: 'Person', plural: 'People', color: '#8db8e2' },
  { id: 'place', name: 'Place', plural: 'Places', color: '#74c99a' },
];
const nodes = [
  { id: 'ada', kind: 'person', name: 'Ada Stonehand', path: 'person/ada' },
  { id: 'bran', kind: 'person', name: 'Bran Tallow', since: 2 },
  { id: 'port', kind: 'place', name: 'Greywater Harbour' },
];
const links = [
  { from: 'ada', says: 'was born at', to: 'port' },
  { from: 'bran', says: 'serves', to: 'ada' },
];
const places = { x: [0, 100, 50], y: [0, 0, 80] };
const settled = () => new Promise(resolve => setTimeout(resolve, 0));

function page(more = {}) {
  const host = fakePage(),
    root = host.document.createElement('div');
  host.document.body.append(root);
  const made = createGraphPage({ root, kinds, nodes, links, places, host, ...more });
  return { host, root, made, at: selector => root.querySelector(selector), all: selector => root.querySelectorAll(selector) };
}

test('a view alone: laid out, a node chosen by a tap and flown to, let go by a tap beside it, no motion for who wants none', async () => {
  const host = fakePage(),
    root = host.document.createElement('div'),
    chosen = [];
  host.matchMedia = () => ({ matches: true });
  let asked = 0;
  const view = createGraphView({
    root,
    graph: createGraph({ kinds, nodes, links }),
    layout: async ({ count }) => (
      asked++,
      { x: Array.from({ length: count }, (_, i) => i * 50), y: Array.from({ length: count }, () => 0) }
    ),
    onChoose: node => chosen.push(node?.id ?? null),
    host,
  });
  assert.equal(root.querySelector('.rwg-status').hidden, false, 'it says that it is being laid out');
  await settled();
  assert.equal(root.querySelector('.rwg-status').hidden, true);
  assert.equal(root.querySelector('canvas').getAttribute('aria-label'), 'A graph of 3 names and 2 links between them');
  assert.deepEqual([view.width, view.height], [800, 600]);
  view.choose('port');
  assert.equal(view.camera.x, 100, 'the chosen node at the middle, at once');
  const canvas = root.querySelector('canvas'),
    tap = (clientX, clientY) => {
      for (const type of ['pointerdown', 'pointerup'])
        canvas.tell(type, { pointerId: 1, pointerType: 'mouse', button: 0, clientX, clientY });
    };
  tap(5, 5);
  tap(400, 300);
  view.show({ kindsOff: ['place'] });
  assert.deepEqual(chosen, ['port', null, 'port', null], 'one that is hidden is no longer chosen');
  view.show({ step: 1, kindsOff: [] });
  await settled();
  view.show({ step: Infinity });
  await settled();
  assert.equal(asked, 2, 'a step is laid out once');
  view.destroy();
  assert.equal(root.children.length, 0);
});

test('a view whose layout fails says so', async () => {
  const host = fakePage(),
    root = host.document.createElement('div');
  host.console = { error() {} };
  createGraphView({ root, graph: createGraph({ nodes }), layout: () => Promise.reject(new Error('no worker')), host });
  await settled();
  assert.equal(root.querySelector('.rwg-status').textContent, 'The graph could not be laid out.');
});

test('a page: search by keys, the card with its ties and links, the legend and the steps', () => {
  const opened = [],
    { host, made, at, all } = page({
      steps: [
        { value: 1, name: 'Year 1' },
        { value: 2, name: 'Year 2' },
      ],
      onOpen: path => (opened.push(path), true),
    }),
    field = at('.rwg-find input'),
    key = name => field.tell('keydown', { key: name });
  field.focus();
  field.value = 'stonehnd';
  field.tell('input');
  assert.equal(at('.rwg-results').hidden, false);
  assert.ok(key('Enter').isStopped, "what is typed is not the world's keys");
  assert.equal(made.view.chosen.id, 'ada');
  assert.equal(at('.rwg-card').hidden, false);
  assert.equal(at('.rwg-card h3').textContent, 'Ada Stonehand');
  assert.match(at('.rwg-card').textContent, /serves\s*Bran Tallow\s*Ada Stonehand/);

  assert.ok(at('a[data-open]').tell('click', { button: 0 }).isKept, 'the world follows the link');
  assert.ok(!at('a[data-open]').tell('click', { button: 0, metaKey: true }).isKept, 'the browser opens a new tab');
  assert.deepEqual(opened, ['person/ada']);

  made.show({ step: 1 });
  assert.ok(!at('.rwg-card').textContent.includes('Bran'), 'who comes later is not on the card');
  assert.match(at('.rwg-legend').textContent, /People 1/);
  at('.rwg-steps select').value = '2';
  at('.rwg-steps select').tell('change');
  assert.match(at('.rwg-legend').textContent, /People 2/);

  all('.rwg-legend button')[0].click();
  assert.equal(all('.rwg-legend button')[0].getAttribute('aria-pressed'), 'false');
  assert.equal(made.view.chosen, null);
  assert.equal(at('.rwg-card').hidden, true, 'the card goes with what it was of');

  field.value = '';
  assert.ok(!key('Escape').isStopped, 'in an empty field it is the world’s: it may close the page');
  made.destroy();
  assert.equal(host.document.body.children[0].children.length, 0);
});

test('a wiki is a graph: an article a node, what its text names a link, what is written of two in words first', () => {
  const catalog = createWikiCatalog({
    kinds: [
      { id: 'street', name: 'Street', plural: 'Streets' },
      { id: 'shop', name: 'Shop', plural: 'Shops', color: '#74c99a' },
    ],
    articles: [
      { name: 'Mill Lane', kind: 'street', lede: 'Down to the river from the [[Corner Bakery|bakery]].', text: 'It is short.' },
      { name: 'Corner Bakery', kind: 'shop', lede: 'Bread since 1931.', text: 'It stands in [[Mill Lane]].' },
    ],
  });
  const graph = createGraph(graphOfWiki(catalog, { sentences: [{ from: 'Corner Bakery', says: 'stands in', to: 'Mill Lane' }] }));
  assert.deepEqual(
    graph.nodes.map(({ id, name, text }) => [id, name, text]),
    [
      ['wiki/street/mill-lane', 'Mill Lane', 'Down to the river from the bakery.'],
      ['wiki/shop/corner-bakery', 'Corner Bakery', 'Bread since 1931.'],
    ],
  );
  assert.deepEqual(
    graph.links.map(({ from, says, to }) => [from, says, to]),
    [[1, 'stands in', 0]],
  );
  assert.equal(graph.kind('shop').color, '#74c99a');
});

// Six of one house in a ring of ties, four of another, three of a third
const houses = ['north', 'south', 'east'].map(id => ({ id, name: `The ${id} house` })),
  folk = [6, 4, 3].flatMap((count, house) =>
    Array.from({ length: count }, (_, i) => ({ id: `${houses[house].id}${i}`, kind: houses[house].id, name: `Person ${house}${i}` })),
  ),
  ties = [
    ...Array.from({ length: 6 }, (_, i) => ({ from: `north${i}`, says: 'knows', to: `north${(i + 1) % 6}` })),
    { from: 'south0', says: 'trades with', to: 'north0' },
    { from: 'south3', says: 'fears', to: 'east1', source: 'Page 9' },
    { from: 'east1', says: 'fears', to: 'south3', kind: 'The other way' },
    { from: 'east2', says: 'left', to: 'nobody' },
  ];

for (const width of [1000, 360])
  test(`ties are laid out at ${width} pixels: everybody in their group's box, nobody on another, the same every time`, () => {
    const { boxes, places, height } = layOutTies({ kinds: houses, nodes: folk, links: ties, width });
    assert.equal(places.size, folk.length);
    for (const { id, kind } of folk) {
      const { x, y } = places.get(id),
        box = boxes.find(box => box.kind.id === kind);
      assert.ok(x > box.x + 23 && x < box.x + box.width - 23 && y > box.y + 40 && y < box.y + box.height - 40, `${id} in its box`);
    }
    for (const box of boxes) assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height);
    const at = [...places.values()];
    at.forEach((p, i) => at.slice(i + 1).forEach(q => assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 90)));
    const lines = ties.filter(({ to }) => places.has(to)).map(({ from, to }) => [places.get(from), places.get(to)]),
      crossed = lines.flatMap(([a, b], i) => lines.slice(i + 1).filter(([c, d]) => areCrossed(a, b, c, d)));
    assert.ok(crossed.length <= 1, `${crossed.length} lines cross`);
    assert.deepEqual(layOutTies({ kinds: houses, nodes: folk, links: ties, width }).places, places);
  });

test('ties are drawn one for a pair and listed all, with every name escaped, a picture and a link of the world’s own', () => {
  const people = folk.map(one => (one.id === 'east1' ? { ...one, name: 'Mo <b>' } : one)),
    reach = ({ id }) => (id === 'east1' ? 'href="/mo/"' : ''),
    svg = tiesHtml({ kinds: houses, nodes: people, links: ties, face: ({ name }) => `<em>${name.length}</em>`, reach });
  assert.equal(svg.match(/<path /g).length, 8);
  assert.ok(svg.includes('aria-label="Person 13 fears Mo &lt;b&gt;"') && !svg.includes('Mo <b>'));
  assert.ok(svg.includes('<a class="rwt-one"') && svg.includes('<span class="rwt-one"') && svg.includes('<em>6</em>'));
  const list = tieListHtml({ nodes: people, links: ties, reach });
  assert.equal(list.match(/<li>/g).length, ties.length);
  assert.ok(
    list.includes('<h4>The other way</h4>') && list.includes('<small>Page 9</small>') && list.includes('<a href="/mo/">Mo &lt;b&gt;</a>'),
  );
});

test('no words on a line stand over a face or a name, and a group is as wide as its name', () => {
  const says = ['bargains with', 'is uncle to', 'watches over', 'serves'],
    links = ties.map((tie, i) => ({ ...tie, says: says[i % says.length], short: undefined })),
    named = houses.map((house, i) => (i ? house : { ...house, name: 'The keepers of the old lamp' }));
  for (const width of [520, 700, 1300]) {
    const { boxes, places } = layOutTies({ kinds: named, nodes: folk, links, width }),
      svg = tiesHtml({ kinds: named, nodes: folk, links, width }),
      faces = Array.from(places.values(), ({ x, y }) => ({ x, y, w: 21, h: 21 })),
      words = [...svg.matchAll(/translate\((\S+) (\S+)\) rotate\((\S+)\)"[^>]*>([^<]*)</g)];
    assert.ok(words.length > 5);
    for (const [, x, y, turn, text] of words) {
      const box = { x: +x, y: +y, w: text.length * 3, h: 6, angle: (turn * Math.PI) / 180 };
      assert.ok(!faces.some(face => boxesOverlap(box, face)), `${text} at ${width}`);
    }
    for (const { kind, width: wide } of boxes) assert.ok(kind.name.length * 8.9 + 15 < wide, `${kind.name} at ${width}`);
  }
});

test('ties in an element are laid out again when its width changes', () => {
  const host = fakePage(),
    root = host.document.createElement('div');
  let resized;
  host.ResizeObserver = class {
    constructor(hear) {
      resized = hear;
    }
    observe() {}
    disconnect() {}
  };
  const made = createTies({ root, kinds: houses, nodes: folk, links: ties, host }),
    box = () => made.element.querySelector('svg').getAttribute('viewBox');
  assert.match(box(), /^0 0 800 /);
  made.element.clientWidth = 360;
  resized();
  assert.match(box(), /^0 0 360 /);
  assert.equal(made.element.querySelectorAll('li').length, ties.length);
  made.destroy();
  assert.equal(root.children.length, 0);
});

test('boxes overlap by their sides, turned or not', () => {
  const box = { x: 0, y: 0, w: 10, h: 2 };
  assert.ok(boxesOverlap(box, { ...box, x: 15 }));
  assert.ok(!boxesOverlap(box, { ...box, x: 21 }));
  assert.ok(!boxesOverlap(box, { ...box, x: 15, angle: Math.PI / 2 }));
});

test('a list of a wiki may hold a living drawing, which goes when the reader goes on', () => {
  const host = fakePage(),
    root = host.document.createElement('div');
  let gone = 0;
  const wiki = createWiki({
      root,
      host,
      kinds: [
        {
          id: 'person',
          name: 'Person',
          lists: [
            {
              id: 'ties',
              name: 'Who knows whom',
              note: 'Of the first year.',
              mount: at => (createTies({ root: at, kinds: houses, nodes: folk, links: ties, host }), { destroy: () => gone++ }),
            },
            { id: 'all', name: 'All', groups: [{ items: ['Ada'] }] },
          ],
        },
      ],
      articles: [{ name: 'Ada', kind: 'person', lede: 'Ada.', text: 'More.' }],
    }),
    body = wiki.element.querySelector('.rw-body');
  wiki.open('wiki');
  assert.equal(body.querySelectorAll('svg').length, 1);
  assert.match(body.textContent, /Of the first year/);
  assert.equal(gone, 0);
  wiki.open('wiki/person/ada');
  assert.equal(gone, 1);
  assert.equal(body.querySelectorAll('svg').length, 0);
});

test('the page printed in docs/draw-a-graph.md works as it says', async () => {
  const guide = readFileSync(new URL('../docs/draw-a-graph.md', import.meta.url), 'utf8'),
    script = guide.match(/<script type="module">\n([^]*?)<\/script>/)[1].replace(/^ *import .*$/gm, ''),
    host = fakePage(),
    root = host.document.createElement('div');
  let made;
  new Function('createGraphPage', 'document', script)(options => (made = createGraphPage({ ...options, host })), {
    querySelector: () => root,
  });
  await settled();
  made.choose('top');
  assert.match(root.querySelector('.rwg-card').textContent, /keeps\s*Ines Vale\s*Top Lock/);
  assert.match(root.querySelector('.rwg-legend').textContent, /Locks 2/);
  assert.equal(new Set(made.graph.kinds.map(({ color }) => color)).size, 3);
});
