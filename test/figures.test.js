import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { createCalendar, roundUp } from '../runtime/graph/calendar.js';
import { createChart } from '../runtime/graph/chart.js';
import { chartHtml, chartTableHtml, layOutLines, measuredNodes, valueTicks } from '../runtime/graph/chart-markup.js';
import { layOutTimeline } from '../runtime/graph/timeline-layout.js';
import { createTimeline, timelineFigure } from '../runtime/graph/timeline.js';
import { journeyHtml, timelineListHtml } from '../runtime/graph/timeline-markup.js';
import { layOutTree, nearestInOrder } from '../runtime/graph/tree-layout.js';
import { createTree, treeFigure } from '../runtime/graph/tree.js';
import { treeHtml } from '../runtime/graph/tree-markup.js';
import { wikiPages } from '../runtime/wiki/wiki-pages.js';
import { createWikiCatalog } from '../runtime/wiki/wiki-catalog.js';
import { createWiki } from '../runtime/wiki/wiki.js';
import { fakePage } from '../tools/fake-page.mjs';

const tides = createCalendar({ units: [{ id: 'year' }, { id: 'moon', of: 3, names: ['Low', 'High', 'Storm'] }, { id: 'day', of: 40 }] });

test('a calendar of the world’s own reads, compares and writes its dates, there and back', () => {
  assert.equal(tides.at([12, 3, 1]), 12 + 2 / 3);
  assert.deepEqual(tides.date(tides.at([12, 3, 7])), [12, 3, 7]);
  assert.deepEqual(tides.date(tides.at([-2, 1, 40])), [-2, 1, 40], 'before the first year too');
  assert.equal(tides.say([12, 3, 7]), '7 Storm 12');
  assert.equal(tides.say([12, 3]), 'Storm 12');
  assert.equal(tides.say(12), '12');
  assert.equal(tides.span({ at: [12, 1], until: 13 }), 'Low 12 – 13');
  assert.equal(tides.span({}), '');
  assert.equal(createCalendar().say(61.4), '61.4', 'a number where there is one unit');
  assert.throws(() => createCalendar({ units: [{ id: 'year' }, { id: 'day' }] }), /every unit after the first/);
});

test('the dates marked are round, in order, and never more than asked for', () => {
  for (const [from, to, most] of [
    [0, 1, 6],
    [10, 12, 6],
    [3, 4000, 8],
    [-30, 7, 5],
    [12.01, 12.02, 4],
  ]) {
    const ticks = tides.ticks(from, to, most);
    assert.ok(
      ticks.length <= most && ticks.every(({ at }, i) => at >= from - 1e-6 && at <= to + 1e-6 && (!i || at > ticks[i - 1].at)),
      `${from} to ${to}`,
    );
  }
  assert.deepEqual(
    tides.ticks(0, 100, 5).map(({ name }) => name),
    ['0', '50', '100'],
  );
  assert.deepEqual([0.3, 1, 1.2, 60, 100].map(roundUp), [0.5, 1, 2, 100, 100]);
});

const family = [
  { from: 'maud', says: 'is the mother of', to: 'orla' },
  { from: 'maud', says: 'is the mother of', to: 'tam' },
  { from: 'isa', says: 'is married to', to: 'tam', isBeside: true },
  { from: 'wren', says: 'is a child of', to: 'tam', isUnder: true },
  { from: 'isa', says: 'is the mother of', to: 'wren' },
];
const people = ['maud', 'orla', 'tam', 'isa', 'wren'].map((id, i) => ({ id, name: `${id} & co`, at: i * 10 }));

test('a family: children under their parents, a couple side by side, a line from the couple to their child', () => {
  const { places, lines, width, height } = layOutTree({ nodes: people, links: family }),
    at = id => places.get(id);
  assert.ok(at('maud').y < at('tam').y && at('tam').y < at('wren').y);
  assert.equal(at('orla').y, at('tam').y);
  assert.equal(at('isa').y, at('tam').y);
  assert.ok(Math.abs((at('isa').x + at('tam').x) / 2 - at('wren').x) < 1, 'the child under the middle of both');
  assert.equal(lines.filter(({ isBeside }) => isBeside).length, 1);
  assert.equal(lines.filter(({ links }) => links.length === 2).length, 1, 'one line for both parents');
  for (const { x, y } of places.values()) assert.ok(x >= 66 && x <= width - 66 && y >= 23 && y <= height - 23, 'within the drawing');
  const across = layOutTree({ nodes: people, links: family, direction: 'across' });
  assert.ok(across.places.get('maud').x < across.places.get('wren').x);
});

test('a large tree with branches that meet again and links in a circle: nobody on another, the same every time', () => {
  const random = mulberry32(9),
    nodes = Array.from({ length: 300 }, (_, i) => ({ id: `n${i}` })),
    links = nodes.slice(1).flatMap((node, i) => [
      { from: `n${Math.floor(random() * (i + 1))}`, to: node.id },
      ...(random() < 0.1 ? [{ from: `n${Math.floor(random() * 300)}`, to: node.id }] : []), // some of them back up
      ...(random() < 0.1 ? [{ from: `n${Math.floor(random() * 300)}`, to: node.id, isBeside: true }] : []),
    ]),
    laid = layOutTree({ nodes, links }),
    spots = [...laid.places.values()];
  assert.equal(laid.places.size, 300);
  for (const [i, a] of spots.entries())
    for (const b of spots.slice(0, i))
      assert.ok(Math.abs(a.x - b.x) >= 132 - 0.01 || Math.abs(a.y - b.y) >= 46, 'two boxes lie over each other');
  assert.deepEqual([...layOutTree({ nodes, links }).places], [...laid.places]);
});

test('families with no tie between them stand in lines, as wide as there is room for', () => {
  const nodes = Array.from({ length: 24 }, (_, i) => ({ id: `n${i}` })),
    links = Array.from({ length: 8 }, (_, i) => [
      { from: `n${i * 3}`, to: `n${i * 3 + 1}` },
      { from: `n${i * 3 + 1}`, to: `n${i * 3 + 2}`, isBeside: true },
    ]).flat(),
    { places, lines, width, height } = layOutTree({ nodes, links, within: 700 }),
    spots = [...places.values()];
  assert.ok(width <= 700 && spots.length === 24 && lines.length === 16);
  assert.equal(new Set(spots.map(({ y }) => y)).size, 8, 'four lines of two families, each of two rows');
  for (const [i, a] of spots.entries()) {
    assert.ok(a.x >= 66 - 0.01 && a.x <= width - 66 + 0.01 && a.y <= height - 23 + 0.01);
    for (const b of spots.slice(0, i)) assert.ok(Math.abs(a.x - b.x) >= 132 - 0.01 || Math.abs(a.y - b.y) >= 46);
  }
  assert.equal(
    layOutTree({ nodes: people, links: family, within: 100 }).width,
    layOutTree({ nodes: people, links: family }).width,
    'one family stays whole',
  );
});

test('places nearest to those wished for keep their order and distance', () => {
  assert.deepEqual(nearestInOrder([0, 0, 10], [1, 1, 1], [0, 4, 4]), [-2, 2, 10]);
  assert.deepEqual(nearestInOrder([5, 20], [1, 1], [0, 4]), [5, 20], 'nobody is moved who has room');
});

test('a tree is text with every name escaped, the chosen marked, and only those who are linked', () => {
  const html = treeHtml({ nodes: [...people, { id: 'stranger' }], links: family, chosen: 'wren', reach: ({ id }) => `href="#${id}"` });
  assert.ok(html.includes('maud &amp; co') && !html.includes('stranger'));
  assert.equal(html.match(/is-chosen/g).length, 1);
  assert.ok(html.includes('<a class="rwf-one') && html.includes('<small>40</small>'));
});

test('a tree in an element lights the lines of whom the pointer is on', () => {
  const host = fakePage(),
    { drawing } = createTree({ root: host.document.body, host, nodes: people, links: family }),
    lit = () => drawing.querySelectorAll('path').filter(path => path.classList.contains('is-lit')).length;
  drawing.querySelectorAll('.rwf-one').at(-1).tell('pointerover');
  assert.equal(lit(), 1);
  drawing.tell('pointerleave');
  assert.equal(lit(), 0);
});

const events = [
  { id: 'wall', kind: 'work', name: 'The wall', at: 21, until: 26 },
  { id: 'flood', kind: 'storm', name: 'The <flood>', at: [24, 2] },
  { id: 'gate', kind: 'work', name: 'The gate', at: 24.1 },
  { id: 'never', name: 'Undated' },
];

test('a timeline: in order, nothing over another in its row, and what finds no room is counted', () => {
  const { items, rows } = layOutTimeline({ nodes: events, scale: 40, calendar: tides });
  assert.deepEqual(
    items.map(({ node }) => node.id),
    ['wall', 'gate', 'flood'],
  );
  assert.equal(items[0].width, 200);
  assert.equal(rows, 3);
  const crowd = Array.from({ length: 60 }, (_, i) => ({ id: `e${i}`, at: i / 60 })),
    { items: laid, rows: most } = layOutTimeline({ nodes: crowd, scale: 100, most: 5 });
  assert.equal(most, 5);
  assert.ok(laid.some(({ row }) => row === -1));
  for (let row = 0; row < most; row++) {
    const inRow = laid.filter(item => item.row === row);
    for (const [i, item] of inRow.entries()) if (i) assert.ok(item.x > inRow[i - 1].x + inRow[i - 1].width);
  }
});

test('a timeline in an element: to scale with a legend that leaves out a kind, closer by its buttons, a list on a narrow page', () => {
  const host = fakePage(),
    kinds = [
      { id: 'work', name: 'Works' },
      { id: 'storm', name: 'Storms' },
    ],
    { drawing, element, draw } = createTimeline({ root: host.document.body, host, nodes: events, kinds, calendar: tides }),
    shown = () => drawing.querySelectorAll('.rwf-when').length,
    widest = () => parseFloat(drawing.querySelector('.rwf-when').querySelector('i').getAttribute('style').slice(6));
  assert.equal(shown(), 3);
  const before = widest();
  drawing.querySelector('[data-by="in"]').click();
  assert.ok(widest() > before * 1.5);
  drawing.querySelector('[data-kind="work"]').click();
  assert.equal(shown(), 1);
  assert.equal(drawing.querySelector('[data-kind="work"]').getAttribute('aria-pressed'), 'false');
  element.clientWidth = 380;
  draw();
  assert.equal(shown(), 0);
  assert.equal(drawing.querySelectorAll('li').length, 2 + 1, 'the legend and what is left');
  assert.ok(timelineListHtml({ nodes: events, calendar: tides }).includes('The &lt;flood&gt;'));
});

test('a journey is told stop by stop, and one that begins elsewhere is a line of its own', () => {
  const html = journeyHtml({
    nodes: [
      { id: 'a', name: 'Quay' },
      { id: 'b', name: 'Inn' },
      { id: 'c', name: 'Pass' },
    ],
    links: [
      { from: 'a', says: 'uphill', to: 'b' },
      { from: 'b', to: 'c', at: 4 },
      { from: 'a', to: 'c' },
    ],
  });
  assert.equal(html.match(/<ol/g).length, 2);
  assert.equal(html.match(/<li/g).length, 5);
  assert.ok(html.includes('<small>uphill</small><b>Inn</b>') && html.includes('<small>4</small><b>Pass</b>'));
});

const goods = [
  ['Flour', 40],
  ['Salt', 12],
  ['Rope', 4],
  ['Nets', 3],
  ['Debt', -10],
].map(([name, value]) => ({ id: name, name, value }));

test('bars: each as long as its value, from nothing, below it too; the smallest put together', () => {
  const html = chartHtml({ nodes: goods, say: value => `${value} sacks` });
  assert.ok(html.includes('left:20%;width:80%') && html.includes('40 sacks'), 'Flour from 0, which stands at a fifth');
  assert.ok(html.includes('is-below" style="left:0%;width:20%'));
  assert.deepEqual(
    measuredNodes({ nodes: goods.slice(0, 4), most: 3 }).map(({ name, value }) => [name, value]),
    [
      ['Flour', 40],
      ['Salt', 12],
      ['2 others', 7],
    ],
  );
  assert.throws(() => chartHtml({ as: 'pie', nodes: goods }), /bars, shares or lines/);
});

test('shares are parts of a whole, no more of them than there are colours to tell apart', () => {
  const html = chartHtml({ as: 'shares', nodes: Array.from({ length: 20 }, (_, i) => ({ id: `<${i}>`, value: 5 })) });
  assert.equal(html.match(/--share/g).length, 8);
  assert.ok(html.includes('13 others') && html.includes('65%') && !html.includes('<0>'));
});

test('lines: one a kind over the calendar, round values, and the same numbers as a table', () => {
  const nodes = [
      { id: 'a', kind: 'cod', at: [20, 2], value: 31 },
      { id: 'b', kind: 'cod', at: 24, value: 118 },
      { id: 'c', kind: 'eel', at: 22, value: 60 },
      { id: 'd', kind: 'eel', at: 23 }, // was not counted
    ],
    kinds = [
      { id: 'cod', name: 'Cod' },
      { id: 'eel', name: 'Eel' },
    ],
    { lines, values, foot, right } = layOutLines({ nodes, kinds, calendar: tides, width: 600 });
  assert.deepEqual(
    lines.map(({ name, points }) => [name, points.length]),
    [
      ['Cod', 2],
      ['Eel', 1],
    ],
  );
  assert.deepEqual(
    values.map(({ name }) => name),
    ['0', '50', '100', '150'],
  );
  assert.ok(Math.abs(lines[0].points[1].x - right) < 1e-6 && lines[0].points.every(({ y }) => y < foot));
  assert.deepEqual(valueTicks([1001, 1004]), [1001, 1002, 1003, 1004], 'far from 0, 0 is not shown');
  assert.deepEqual(valueTicks([]), [0, 1]);
  assert.equal(chartTableHtml({ as: 'lines', nodes, kinds, calendar: tides }).match(/<tr>/g).length, 3);
  assert.ok(chartHtml({ as: 'lines', nodes: [], kinds }).includes('<svg'), 'nothing yet is an empty chart');
});

test('the values of a date are read by pointing at it', () => {
  const host = fakePage(),
    nodes = [10, 20, 30].map(at => ({ id: `y${at}`, at, value: at * 2 })),
    { drawing } = createChart({ root: host.document.body, host, as: 'lines', nodes, say: value => `${value} boats` }),
    lines = drawing.querySelector('.rwf-lines');
  lines.tell('pointermove', { clientX: 420 });
  assert.ok(lines.querySelector('.rwf-at').textContent.includes('40 boats'));
  lines.tell('pointerleave');
  assert.ok(lines.querySelector('.rwf-at').hidden);
});

test('in a wiki a drawing is a list of a tab or a row of an article, living in the page and as text in a page of the site', () => {
  const links = [{ from: 'Maud', says: 'is the mother of', to: 'Orla' }],
    town = {
      kinds: [
        {
          id: 'person',
          name: 'Person',
          plural: 'People',
          lists: [
            { id: 'all', name: 'All' },
            { id: 'kin', name: 'Kin', ...treeFigure({ links }) },
            { id: 'time', name: 'Years', ...timelineFigure() },
          ],
        },
      ],
      articles: [
        { name: 'Maud', kind: 'person', at: 0 },
        { name: 'Orla', kind: 'person', at: 12 },
        { name: 'Tam', kind: 'person' },
      ],
      rows: ({ name }) => (name === 'Tam' ? [] : [{ name: 'Family', ...treeFigure({ links, chosen: name }) }]),
    },
    host = fakePage(),
    root = host.document.createElement('div');
  host.document.body.append(root);
  const wiki = createWiki({ ...town, root, host, address: false });
  wiki.open();
  assert.equal(root.querySelectorAll('.rw-card').length, 3, 'a list that says nothing is of all');
  root.querySelector('[data-list="kin"]').click();
  assert.equal(root.querySelectorAll('.rwf-one').length, 2);
  root.querySelector('[data-list="time"]').click();
  assert.equal(root.querySelectorAll('.rwf-one').length, 0);
  assert.equal(root.querySelectorAll('.rwf-when').length, 2);
  wiki.open('wiki/person/orla');
  assert.equal(root.querySelector('.is-chosen').textContent.slice(0, 4), 'Orla');
  root.querySelector('.rwf-one').click();
  assert.equal(wiki.article.name, 'Maud', 'whoever is on it leads to their article');
  const pages = wikiPages({ ...town, catalog: createWikiCatalog(town), site: 'Town' }),
    pageOf = path => pages.find(page => page.path === path).html;
  assert.ok(pageOf('wiki').includes('rwf-tree') && pageOf('wiki').includes('rwf-rail') && pageOf('wiki').includes('.rwf-one {'));
  assert.ok(pageOf('wiki/person/maud').includes('href="/wiki/person/orla/"'));
  assert.ok(!pageOf('wiki/person/tam').includes('.rwf-one {'), 'a page without a drawing carries no style of one');
});
