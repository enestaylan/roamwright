import assert from 'node:assert/strict';
import test from 'node:test';
import { createGraphLayout, layOutGraph, layOutGraphInSlices } from '../runtime/graph-layout.js';
import { createKnowledgeGraph, joinNamesakes, nodeRadius } from '../runtime/knowledge-graph.js';
import {
  blendGraphCamera,
  createGraphCamera,
  drawKnowledgeGraph,
  frameGraph,
  nodeAtPoint,
  placeGraphLabels,
  screenRadius,
  zoomGraphAt,
} from '../runtime/knowledge-graph-view.js';
import { mulberry32 } from '../math/random.js';
import { graphCardHtml, graphLegendHtml, graphResultsHtml } from '../runtime/knowledge-graph-markup.js';

const nodes = [
  { id: 'p:ada', kind: 'person', label: 'Ada Stonehand', text: 'A mason of the harbour town.', path: 'person/ada' },
  { id: 'p:bran', kind: 'person', label: 'Bran Tallow', text: 'A chandler.', book: 2 },
  { id: 'l:harbour', kind: 'place', label: 'Greywater Harbour', text: 'A walled port.' },
  { id: 'e:storm', kind: 'event', label: 'The great storm', book: 2 },
  { id: 'r:hill', kind: 'people', label: 'Hill folk' },
  { id: 'p:ada', kind: 'person', label: 'A repeat' },
];
const edges = [
  { from: 'p:ada', to: 'l:harbour', kind: 'home' },
  { from: 'l:harbour', to: 'p:ada', kind: 'home' }, // the same pair the other way round
  { from: 'p:ada', to: 'r:hill', kind: 'people' },
  { from: 'e:storm', to: 'l:harbour', kind: 'where' },
  { from: 'e:storm', to: 'p:bran', kind: 'cast' },
  { from: 'p:bran', to: 'p:ada', kind: 'tie', label: 'serves', book: 3 },
  { from: 'p:ada', to: 'nobody', kind: 'home' }, // an end that is missing
  { from: 'p:ada', to: 'p:ada', kind: 'tie' }, // itself
];

test('createKnowledgeGraph keeps the first of each node and pair, drops dangling edges and counts ties', () => {
  const graph = createKnowledgeGraph({ nodes, edges, edgeWeights: { people: 0.25 } });
  assert.equal(graph.nodes.length, 5);
  assert.equal(graph.nodes[0].label, 'Ada Stonehand');
  assert.equal(graph.edges.length, 5);
  assert.deepEqual(
    graph.nodes.map(n => n.degree),
    [3, 2, 2, 2, 1],
  );
  assert.equal(graph.edges.find(e => e.kind === 'people').weight, 0.25);
  // an edge's book is never before its ends', and its own when later
  assert.equal(graph.edges.find(e => e.kind === 'cast').book, 2);
  assert.equal(graph.edges.find(e => e.kind === 'tie').book, 3);
});

test('shown hides nodes past the book and kinds switched off, and edges whose end or book is hidden', () => {
  const graph = createKnowledgeGraph({ nodes, edges });
  const first = graph.shown({ book: 1 });
  assert.deepEqual([...first.nodes], [1, 0, 1, 0, 1]);
  assert.equal(
    [...first.edges].reduce((a, b) => a + b, 0),
    2,
  );
  const second = graph.shown({ book: 2, kindsOff: ['people'] });
  assert.deepEqual([...second.nodes], [1, 1, 1, 1, 0]);
  assert.equal(second.edges[graph.edges.findIndex(e => e.kind === 'tie')], 0, 'a tie of book three is hidden at two');
  assert.equal(
    [...graph.shown().edges].reduce((a, b) => a + b, 0),
    5,
  );
});

test('find matches half-typed and misspelt names, best and best-connected first, among what is shown', () => {
  const graph = createKnowledgeGraph({ nodes, edges, kindNames: { place: 'Place' } });
  assert.equal(graph.find('stonehnd')[0].node.id, 'p:ada'); // a letter left out
  assert.equal(graph.find('grey harb')[0].node.id, 'l:harbour');
  assert.equal(graph.find('walled port')[0].node.id, 'l:harbour'); // in its text
  assert.equal(graph.find('place')[0].node.id, 'l:harbour'); // its kind's name
  assert.deepEqual(graph.find('tallow', { nodes: graph.shown({ book: 1 }).nodes }), []);
  assert.deepEqual(graph.find('   '), []);
});

test('neighbours groups a node’s ties by kind in the order given', () => {
  const graph = createKnowledgeGraph({ nodes, edges });
  const ada = graph.indexOf.get('p:ada');
  const groups = graph.neighbours(ada, { kindOrder: ['place', 'person'] });
  assert.deepEqual(
    groups.map(g => g.kind),
    ['place', 'person', 'people'],
  );
  assert.equal(groups[1].items[0].edge.label, 'serves');
  assert.deepEqual(
    graph.neighbours(ada, { shown: graph.shown({ book: 1 }) }).map(g => g.kind),
    ['people', 'place'],
  );
});

test('layoutInput renumbers the shown part for the layout', () => {
  const graph = createKnowledgeGraph({ nodes, edges, edgeWeights: { people: 0.25 } });
  const input = graph.layoutInput(graph.shown({ book: 1 }), node => node.degree);
  assert.equal(input.count, 3);
  assert.deepEqual([...input.members], [0, 2, 4]);
  assert.deepEqual([...input.from], [0, 0]);
  assert.deepEqual([...input.to], [1, 2]);
  assert.deepEqual([...input.weight], [1, 0.25]);
  assert.deepEqual([...input.size], [3, 2, 1]);
});

test('nodeRadius grows with the square root of the ties, between its least and largest', () => {
  assert.equal(nodeRadius(0), 2.5);
  assert.equal(nodeRadius(500), 14);
  assert.ok(nodeRadius(4) < nodeRadius(16) && nodeRadius(16) < nodeRadius(64));
});

// Two clusters of 40 nodes, each joined within itself, and one edge between them.
function twoClusters() {
  const random = mulberry32(5);
  const from = [],
    to = [];
  for (let k = 0; k < 2; k++)
    for (let e = 0; e < 160; e++) {
      from.push(k * 40 + Math.floor(random() * 40));
      to.push(k * 40 + Math.floor(random() * 40));
    }
  from.push(0);
  to.push(40);
  return { count: 80, from: Uint32Array.from(from), to: Uint32Array.from(to) };
}

test('layOutGraph is the same every time, finite, and keeps joined clusters together and apart', () => {
  const input = twoClusters();
  const a = layOutGraph({ ...input, iterations: 200, spread: 30, size: new Float32Array(80).fill(2) });
  const b = layOutGraph({ ...input, iterations: 200, spread: 30, size: new Float32Array(80).fill(2) });
  assert.deepEqual(a, b);
  assert.ok(a.x.every(Number.isFinite) && a.y.every(Number.isFinite));
  const mean = (lo, hi) => {
    let x = 0,
      y = 0;
    for (let i = lo; i < hi; i++) {
      x += a.x[i];
      y += a.y[i];
    }
    return [x / (hi - lo), y / (hi - lo)];
  };
  const spreadOf = (lo, hi, [cx, cy]) => {
    let sum = 0;
    for (let i = lo; i < hi; i++) sum += Math.hypot(a.x[i] - cx, a.y[i] - cy);
    return sum / (hi - lo);
  };
  const first = mean(0, 40),
    second = mean(40, 80);
  const apart = Math.hypot(first[0] - second[0], first[1] - second[1]);
  assert.ok(apart > spreadOf(0, 40, first) && apart > spreadOf(40, 80, second), 'the clusters stand apart');
  const other = layOutGraph({ ...input, iterations: 200, seed: 2 });
  assert.notDeepEqual(other, a, 'another seed, another picture');
  assert.deepEqual(layOutGraph({ count: 0, from: [], to: [] }), { x: new Float32Array(0), y: new Float32Array(0) });
});

test('the camera frames points, zooms about a fixed point and blends between views', () => {
  const camera = createGraphCamera();
  frameGraph(camera, [0, 100], [0, 50], [0, 1], 240, 200, { margin: 20 });
  assert.deepEqual([camera.x, camera.y, camera.scale], [50, 25, 2]);
  // a stray at the end of a long tie is left out when only most of the points are kept
  const xs = [...Array.from({ length: 100 }, (_, i) => i), 1000],
    ys = xs.map(() => 0);
  const kept = frameGraph(createGraphCamera(), xs, ys, xs.keys(), 240, 200, { margin: 20, keep: 0.98 });
  assert.equal(kept.x, 50, 'the stray at 1000 does not move the centre');
  assert.equal(frameGraph(createGraphCamera(), xs, ys, xs.keys(), 240, 200, { margin: 20 }).x, 500, 'kept whole, it does');
  camera.fitScale = camera.scale;
  // the point under (60, 40) stays there
  const wx = camera.x + (60 - 120) / camera.scale,
    wy = camera.y + (40 - 100) / camera.scale;
  zoomGraphAt(camera, 2, 60, 40, 240, 200);
  assert.equal(camera.scale, 4);
  assert.ok(Math.abs(camera.x + (60 - 120) / camera.scale - wx) < 1e-9 && Math.abs(camera.y + (40 - 100) / camera.scale - wy) < 1e-9);
  zoomGraphAt(camera, 1000, 0, 0, 240, 200);
  assert.equal(camera.scale, camera.fitScale * 24, 'held at the most zoom');
  const out = createGraphCamera();
  blendGraphCamera(out, { x: 0, y: 0, scale: 1 }, { x: 10, y: 20, scale: 4 }, 0.5);
  assert.deepEqual([out.x, out.y, out.scale], [5, 10, 2]);
  assert.equal(screenRadius(4, { scale: 4, fitScale: 1 }), 8);
});

test('nodeAtPoint finds the nearest shown node within reach', () => {
  const drawn = { x: [0, 10, 30], y: [0, 0, 0], radius: [2, 2, 2], shown: [1, 0, 1] };
  const camera = { x: 15, y: 0, scale: 1, fitScale: 1 };
  assert.equal(nodeAtPoint(drawn, camera, 100 - 15 + 1, 50, 200, 100), 0);
  assert.equal(nodeAtPoint(drawn, camera, 100 - 15 + 10, 50, 200, 100), -1, 'a hidden node is not found');
  assert.equal(nodeAtPoint(drawn, camera, 100 - 15 + 29, 50, 200, 100), 2);
});

test('placeGraphLabels keeps the first of overlapping labels, tries the other side, and keeps them in view', () => {
  const placed = placeGraphLabels(
    [
      { index: 0, x: 100, y: 50, r: 4, width: 60, height: 14 },
      { index: 1, x: 105, y: 60, r: 4, width: 60, height: 14 },
      { index: 2, x: 110, y: 50, r: 4, width: 60, height: 14 },
      { index: 3, x: 300, y: 50, r: 4, width: 60, height: 14, always: true },
    ],
    400,
    200,
  );
  const boxes = Object.fromEntries(placed.map(b => [b.index, b]));
  assert.ok(boxes[0] && boxes[0].left > 100, 'the first is on its right');
  assert.ok(boxes[1] && boxes[1].left < 105, 'the second, crowded on its right, goes on its left');
  assert.ok(!boxes[2], 'one that overlaps on every side is left out');
  assert.ok(boxes[3]);
  assert.equal(placeGraphLabels([{ index: 0, x: 395, y: 5, r: 4, width: 60, height: 14 }], 400, 200).length, 0);
});

test('drawKnowledgeGraph draws edges, nodes by kind and labels that never overlap', () => {
  const calls = [];
  const context = new Proxy(
    { measureText: text => ({ width: text.length * 6 }) },
    {
      get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, ...args])),
      set: (target, key, value) => {
        target[key] = value;
        return true;
      },
    },
  );
  const graph = createKnowledgeGraph({ nodes, edges });
  const shown = graph.shown();
  const drawn = {
    x: new Float32Array([0, 40, 80, 120, 160]),
    y: new Float32Array(5),
    radius: new Float32Array(5).fill(8),
    shown: shown.nodes,
  };
  const labels = drawKnowledgeGraph(context, {
    width: 400,
    height: 200,
    camera: { x: 80, y: 0, scale: 2, fitScale: 2 },
    nodes: graph.nodes,
    edges: graph.edges,
    drawn,
    edgesShown: shown.edges,
    colors: { person: '#8db8e2', place: '#74c99a' },
    focus: 0,
    chosen: 0,
    lit: new Uint8Array([1, 1, 1, 0, 1]),
    style: { edge: '#fff', rim: '#000', label: '#eee', labelDim: '#999', halo: '#000', ring: '#fff', font: '12px serif' },
  });
  assert.ok(labels >= 1);
  assert.equal(calls.filter(([key]) => key === 'arc').length, 5 + 1, 'each node, and the ring of the chosen');
  assert.equal(calls.filter(([key]) => key === 'fillText').length, labels);
});

test('a layout run in slices over frames ends where one run at once does', async () => {
  const input = { ...twoClusters(), iterations: 60 };
  let now = 0;
  const host = {
    performance: { now: () => (now += 1) }, // each reading a millisecond on: a few steps a slice
    requestAnimationFrame: callback => setTimeout(callback, 0),
  };
  assert.deepEqual(await layOutGraphInSlices(input, { budget: 3, host }), layOutGraph(input));
  const stepped = createGraphLayout(input);
  assert.equal(stepped.step(59), false);
  assert.equal(stepped.step(5), true);
});

test('the page markup: a card with its ties as sentences and its neighbours by kind, a legend, results; every word escaped', () => {
  const graph = createKnowledgeGraph({
    nodes: [
      { id: 'a', kind: 'person', label: 'Ann <the bold>', text: 'A "sailor".', path: 'person/ann', book: 2 },
      { id: 'b', kind: 'person', label: 'Bo' },
      { id: 'p', kind: 'place', label: 'Port' },
    ],
    edges: [
      { from: 'b', to: 'a', kind: 'tie', label: 'serves' },
      { from: 'a', to: 'p', kind: 'home' },
    ],
  });
  const kindOf = { person: { name: 'Person', plural: 'People', color: '#88f' }, place: { name: 'Place', plural: 'Places', color: '#8f8' } };
  const html = graphCardHtml({
    index: 0,
    node: graph.nodes[0],
    groups: graph.neighbours(0, { shown: graph.shown({ book: 3 }), kindOrder: ['person', 'place'] }),
    kindOf,
    books: [{ value: 2, label: 'Book Two' }],
    href: path => '/site/' + path + '/',
    say: { open: 'Open its page', firstIn: 'First in' },
  });
  assert.ok(html.includes('<h3>Ann &lt;the bold&gt;</h3>') && html.includes('A &quot;sailor&quot;.'), 'words escaped');
  assert.ok(html.includes('First in Book Two'));
  assert.ok(html.includes('href="/site/person/ann/"'));
  assert.ok(html.includes('<li><b>Bo</b> serves <b>Ann &lt;the bold&gt;</b></li>'), 'a tie read from its own end');
  assert.ok(html.indexOf('People · 1') < html.indexOf('Places · 1'), "neighbours grouped in the kinds' order");
  const legend = graphLegendHtml(
    Object.entries(kindOf).map(([id, k]) => ({ id, ...k })),
    new Map([['person', 2]]),
    new Set(['person']),
  );
  assert.ok(legend.includes('aria-pressed="false"') && !legend.includes('Places'), 'a kind with no nodes has no button');
  assert.ok(graphResultsHtml([], 0, kindOf, 'Nothing').includes('Nothing'));
  assert.ok(graphResultsHtml(graph.find('bo'), 0, kindOf, 'Nothing').includes('class="on"'));
});

test('namesakes join: one node a name, the most tied keeping its kind, every page kept, every edge moved, some kept apart', () => {
  const nodes = [
    { id: 'person:dark', kind: 'person', label: 'The Dark One', path: 'person/dark', book: 2 },
    { id: 'god:dark', kind: 'god', label: 'dark one', path: 'wiki/gods/dark', book: 1 },
    { id: 'person:x', kind: 'person', label: 'X' },
    { id: 'person:y', kind: 'person', label: 'Y' },
    { id: 'place:harbour', kind: 'place', label: 'Harbour', path: 'location/harbour' },
    { id: 'order:harbour', kind: 'order', label: 'Harbour', path: 'wiki/orders/harbour' },
  ];
  const edges = [
    { from: 'person:x', to: 'god:dark', kind: 'faith' },
    { from: 'person:y', to: 'god:dark', kind: 'faith' },
    { from: 'person:dark', to: 'person:x', kind: 'tie', label: 'serves' },
    { from: 'person:dark', to: 'god:dark', kind: 'named' },
  ];
  const joined = joinNamesakes({ nodes, edges }, { apart: ['harbour'] });
  assert.equal(nodes.length, 6, 'the lists given are left as they were');
  const dark = joined.nodes.filter(n => /dark/i.test(n.label));
  assert.equal(dark.length, 1, 'one node for the two pages');
  assert.equal(dark[0].kind, 'god', 'the one with more ties keeps its kind');
  assert.equal(dark[0].book, 1, 'the earliest book');
  assert.deepEqual(dark[0].pages, [
    { kind: 'god', path: 'wiki/gods/dark' },
    { kind: 'person', path: 'person/dark' },
  ]);
  assert.equal(joined.nodes.filter(n => n.label === 'Harbour').length, 2, 'a name kept apart is two nodes');
  const preferred = joinNamesakes({ nodes, edges }, { prefer: ['person'] }).nodes.find(n => /dark/i.test(n.label));
  assert.equal(preferred.kind, 'person', 'a kind preferred wins over the ties');
  assert.equal(preferred.pages[0].path, 'person/dark', 'its own page first');
  const graph = createKnowledgeGraph(joined);
  const god = graph.nodes[graph.indexOf.get('god:dark')];
  assert.equal(god.degree, 2, 'the moved edges join, their repeat and the tie of one to the other dropped');
  assert.deepEqual(graph.nodes[graph.indexOf.get('person:x')].pages, [], 'a node with no page has none');
  const html = graphCardHtml({
    index: god.index,
    node: god,
    groups: graph.neighbours(god.index, { shown: graph.shown(), kindOrder: ['person'] }),
    kindOf: { god: { name: 'God' }, person: { name: 'Person' } },
    books: null,
    href: path => path,
    say: { open: 'Open its page', firstIn: 'First in' },
  });
  assert.ok(html.includes('Open its page · God →') && html.includes('Open its page · Person →'), 'a link to each page, named by its kind');
});
