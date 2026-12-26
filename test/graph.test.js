import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { blendGraphCamera, createGraphCamera, frameGraph, screenRadius, zoomGraphAt } from '../runtime/graph/graph-camera.js';
import { createGraph, joinNamesakes, nodeRadius } from '../runtime/graph/graph-data.js';
import { createLabelPlacer } from '../runtime/graph/graph-labels.js';
import { createGraphLayout, layOutGraph, layOutGraphInSlices } from '../runtime/graph/graph-layout.js';
import { createGraphParts } from '../runtime/graph/graph-markup.js';
import { packGraph, unpackGraph } from '../runtime/graph/graph-pack.js';
import { createGraphPainter, GRAPH_LOOK } from '../runtime/graph/graph-paint.js';
import { nodeAtPoint } from '../runtime/graph/graph-pick.js';

const nodes = [
  { id: 'p:ada', kind: 'person', name: 'Ada Stonehand', text: 'A mason of the harbour town.', path: 'person/ada' },
  { id: 'p:bran', kind: 'person', name: 'Bran Tallow', text: 'A chandler.', since: 2 },
  { id: 'l:harbour', kind: 'place', name: 'Greywater Harbour', text: 'A walled port.' },
  { id: 'e:storm', kind: 'event', name: 'The great storm', since: 2 },
  { id: 'r:hill', kind: 'people', name: 'Hill folk' },
  { id: 'p:ada', kind: 'person', name: 'A repeat' },
];
const links = [
  { from: 'p:ada', to: 'l:harbour', kind: 'home' },
  { from: 'l:harbour', to: 'p:ada', kind: 'home' }, // the same pair the other way round
  { from: 'p:ada', to: 'r:hill', kind: 'people' },
  { from: 'e:storm', to: 'l:harbour', kind: 'where' },
  { from: 'e:storm', to: 'p:bran', kind: 'cast' },
  { from: 'p:bran', to: 'p:ada', kind: 'tie', says: 'serves', since: 3 },
  { from: 'p:ada', to: 'nobody', kind: 'home' }, // an end that is missing
  { from: 'p:ada', to: 'p:ada', kind: 'tie' }, // itself
];

test('createGraph keeps the first of each node and pair, drops dangling links and counts ties', () => {
  const graph = createGraph({ nodes, links, linkWeights: { people: 0.25 } });
  assert.equal(graph.nodes.length, 5);
  assert.equal(graph.nodes[0].name, 'Ada Stonehand');
  assert.equal(graph.links.length, 5);
  assert.deepEqual(
    graph.nodes.map(n => n.degree),
    [3, 2, 2, 2, 1],
  );
  assert.equal(graph.links.find(e => e.kind === 'people').weight, 0.25);
  // a link's step is never before its ends', and its own when later
  assert.equal(graph.links.find(e => e.kind === 'cast').since, 2);
  assert.equal(graph.links.find(e => e.kind === 'tie').since, 3);
});

test('a page and a build are given the same layout input: what is shown, renumbered, each node with room for its drawn radius', () => {
  const graph = createGraph({ nodes, links, linkWeights: { people: 0.25 } }),
    asked = { step: 1, scaling: 20, iterations: 12 };
  const { members, input } = graph.layoutInput(asked);
  assert.deepEqual([...members], [0, 2, 4]);
  assert.deepEqual([input.count, input.scaling, input.iterations, input.spread], [3, 20, 12, 60]);
  assert.deepEqual([...input.from, ...input.to], [0, 0, 1, 2]);
  assert.deepEqual([...input.weight], [1, 0.25]);
  const units = (1.6 * 20 * Math.sqrt(3)) / 400;
  assert.ok(Math.abs(input.size[0] - nodeRadius(3) * units) < 1e-6);
  assert.deepEqual(layOutGraph(input), layOutGraph(graph.layoutInput(asked).input));
  assert.ok(
    graph.layoutInput({ ...asked, radius: () => 9 }).input.size.every(size => Math.abs(size - 9 * units) < 1e-6),
    "a world's own radius",
  );
});

test('a graph written out by a build and read by a page is the same graph, with a place for every node', () => {
  const linkWeights = { people: 0.25 },
    graph = createGraph({ nodes, links, linkWeights }),
    x = graph.nodes.map((_, i) => i),
    y = graph.nodes.map((_, i) => -i),
    { places, ...read } = unpackGraph(JSON.parse(JSON.stringify(packGraph(graph, { linkWeights, x, y })))),
    made = createGraph(read);
  assert.deepEqual(made.nodes, graph.nodes);
  assert.deepEqual(made.links, graph.links);
  assert.deepEqual([[...places.x], [...places.y].map(v => v + 0)], [x, y.map(v => v + 0)]);
});

test('shown hides nodes past the part and kinds switched off, and links whose end or part is hidden', () => {
  const graph = createGraph({ nodes, links });
  const first = graph.shown({ step: 1 });
  assert.deepEqual([...first.nodes], [1, 0, 1, 0, 1]);
  assert.equal(
    [...first.links].reduce((a, b) => a + b, 0),
    2,
  );
  const second = graph.shown({ step: 2, kindsOff: ['people'] });
  assert.deepEqual([...second.nodes], [1, 1, 1, 1, 0]);
  assert.equal(second.links[graph.links.findIndex(e => e.kind === 'tie')], 0, 'a link of step three is hidden at two');
  assert.equal(
    [...graph.shown().links].reduce((a, b) => a + b, 0),
    5,
  );
});

test('find matches half-typed and misspelt names, best and best-connected first, among what is shown', () => {
  const graph = createGraph({ nodes, links, kinds: [{ id: 'place', name: 'Haven' }] });
  assert.equal(graph.find('stonehnd')[0].node.id, 'p:ada'); // a letter left out
  assert.equal(graph.find('grey harb')[0].node.id, 'l:harbour');
  assert.equal(graph.find('walled port')[0].node.id, 'l:harbour'); // in its text
  assert.equal(graph.find('haven')[0].node.id, 'l:harbour'); // its kind's name
  assert.deepEqual(graph.find('tallow', { nodes: graph.shown({ step: 1 }).nodes }), []);
  assert.deepEqual(graph.find('   '), []);
});

test("neighbours groups what a node is linked to by kind, in the legend's order; a kind only a node names comes last, with a colour", () => {
  const graph = createGraph({ nodes, links, kinds: [{ id: 'place', name: 'Place' }, { id: 'person' }] }),
    ada = graph.indexOf.get('p:ada'),
    groups = graph.neighbours(ada);
  assert.deepEqual(
    groups.map(group => group.kind),
    ['place', 'person', 'people'],
  );
  assert.equal(groups[1].items[0].link.says, 'serves');
  assert.deepEqual(
    graph.neighbours(ada, { shown: graph.shown({ step: 1 }) }).map(group => group.kind),
    ['place', 'people'],
  );
  assert.deepEqual(graph.kind('place'), { id: 'place', name: 'Place', plural: 'Place', color: graph.kinds[0].color });
  assert.equal(new Set(graph.kinds.map(({ color }) => color)).size, 4, 'a colour each');
});

test('nodeRadius grows with the square root of the ties, between its least and largest', () => {
  assert.equal(nodeRadius(0), 2.5);
  assert.equal(nodeRadius(500), 14);
  assert.ok(nodeRadius(4) < nodeRadius(16) && nodeRadius(16) < nodeRadius(64));
});

// Two clusters of 40 nodes, each joined within itself, and one link between them.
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

test('a crowded graph of thousands is spread without a node thrown out of the picture', () => {
  const random = mulberry32(1),
    count = 3000,
    any = () => Math.floor(random() * count),
    hub = () => Math.floor(random() ** 3 * count),
    graph = createGraph({
      nodes: Array.from({ length: count }, (_, i) => ({ id: `n${i}` })),
      links: Array.from({ length: 24000 }, () => ({ from: `n${hub()}`, to: `n${any()}` })),
    }),
    { x, y } = layOutGraph(graph.layoutInput({ iterations: 120 }).input),
    away = Array.from(x, (across, i) => Math.hypot(across, y[i])).sort((a, b) => a - b);
  assert.ok(away.at(-1) < 8 * away[count / 2], `the furthest stands ${away.at(-1)} out, half of them within ${away[count / 2]}`);
});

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
  frameGraph(camera, { across: [0, 100], down: [0, 50], indices: [0, 1], width: 240, height: 200, margin: 20 });
  assert.deepEqual([camera.x, camera.y, camera.scale], [50, 25, 2]);
  // a stray at the end of a long tie is left out when only most of the points are kept
  const xs = [...Array.from({ length: 100 }, (_, i) => i), 1000],
    ys = xs.map(() => 0);
  const kept = frameGraph(createGraphCamera(), {
    across: xs,
    down: ys,
    indices: xs.keys(),
    width: 240,
    height: 200,
    margin: 20,
    keep: 0.98,
  });
  assert.equal(kept.x, 50, 'the stray at 1000 does not move the centre');
  assert.equal(
    frameGraph(createGraphCamera(), { across: xs, down: ys, indices: xs.keys(), width: 240, height: 200, margin: 20 }).x,
    500,
    'kept whole, it does',
  );
  camera.fitScale = camera.scale;
  // the point under (60, 40) stays there
  const wx = camera.x + (60 - 120) / camera.scale,
    wy = camera.y + (40 - 100) / camera.scale;
  zoomGraphAt(camera, 2, { px: 60, py: 40, width: 240, height: 200 });
  assert.equal(camera.scale, 4);
  assert.ok(Math.abs(camera.x + (60 - 120) / camera.scale - wx) < 1e-9 && Math.abs(camera.y + (40 - 100) / camera.scale - wy) < 1e-9);
  zoomGraphAt(camera, 1000, { px: 0, py: 0, width: 240, height: 200 });
  assert.equal(camera.scale, camera.fitScale * 24, 'held at the most zoom');
  const out = createGraphCamera();
  blendGraphCamera(out, { x: 0, y: 0, scale: 1 }, { x: 10, y: 20, scale: 4 }, 0.5);
  assert.deepEqual([out.x, out.y, out.scale], [5, 10, 2]);
  assert.equal(screenRadius(4, { scale: 4, fitScale: 1 }), 8);
});

test('nodeAtPoint finds the nearest shown node within reach', () => {
  const drawn = { x: [0, 10, 30], y: [0, 0, 0], radius: [2, 2, 2], shown: [1, 0, 1] };
  const camera = { x: 15, y: 0, scale: 1, fitScale: 1 };
  assert.equal(nodeAtPoint(drawn, camera, { px: 100 - 15 + 1, py: 50, width: 200, height: 100 }), 0);
  assert.equal(nodeAtPoint(drawn, camera, { px: 100 - 15 + 10, py: 50, width: 200, height: 100 }), -1, 'a hidden node is not found');
  assert.equal(nodeAtPoint(drawn, camera, { px: 100 - 15 + 29, py: 50, width: 200, height: 100 }), 2);
});

test('names are placed the first first, on the other side when crowded, and never over another or a mark kept clear', () => {
  const placer = createLabelPlacer(),
    look = { lineHeight: 14, apart: 4 },
    [RIGHT, LEFT, UNDER] = [1, 2, 3];
  placer.begin(0, 0, 400, 200, look);
  assert.equal(placer.place(100, 50, 4, 60), RIGHT);
  assert.ok(placer.left > 100);
  assert.equal(placer.place(105, 60, 4, 60), LEFT, 'the second, crowded on its right, goes on its left');
  assert.equal(placer.place(110, 50, 4, 60), 0, 'one that overlaps on every side is left out');
  assert.ok(placer.place(110, 50, 4, 60, { always: true }), 'unless it must be named');
  assert.equal(placer.place(340, 150, 4, 60), LEFT, 'over the edge on its right');
  placer.begin(0, 0, 400, 200, look);
  assert.equal(placer.place(110, 50, 4, 60), RIGHT, 'a new drawing begins empty');
  placer.keepClear(230, 100, 5);
  assert.equal(placer.place(200, 100, 4, 60), LEFT, 'not over a mark');
  assert.equal(placer.place(-900, -900, 4, 60), RIGHT, 'out of view, as when the drawing is dragged there');
  placer.begin(0, 0, 400, 200, look);
  assert.equal(placer.place(200, 100, 4, 60, { before: UNDER }), UNDER, 'it stays where it was');
});

// A canvas's context that writes down what is asked of it
function noted() {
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
  return { context, calls, count: name => calls.filter(([key]) => key === name).length };
}

test('the painter draws links, nodes by kind and names, and what a world draws itself in their place', () => {
  const graph = createGraph({ nodes, links }),
    scene = {
      width: 400,
      height: 200,
      camera: { x: 80, y: 0, scale: 2, fitScale: 2 },
      places: { x: new Float32Array([0, 40, 80, 120, 160]), y: new Float32Array(5) },
      radius: new Float32Array(5).fill(8),
      shown: graph.shown(),
      look: GRAPH_LOOK,
      focus: 0,
      chosen: 0,
      lit: new Uint8Array([1, 1, 1, 0, 1]),
    };
  const own = noted(),
    named = createGraphPainter(graph).draw(own.context, scene);
  assert.ok(named >= 1);
  assert.equal(own.count('arc'), 5 + 1, 'each node, and the ring of the chosen');
  assert.equal(own.count('fillText'), named);
  assert.ok(own.count('lineTo') >= 5, 'a line for each link');
  const marked = [],
    lined = [],
    given = noted();
  createGraphPainter(graph, {
    mark: (_context, node, x, y, radius, color, isLit) => marked.push([node.id, color, isLit]),
    line: (_context, link) => lined.push(link.kind),
  }).draw(given.context, scene);
  assert.deepEqual(marked.map(([id]) => id).sort(), graph.nodes.map(({ id }) => id).sort());
  assert.ok(marked.every(([, color]) => /^#/.test(color)));
  assert.equal(lined.length, 5);
  assert.equal(given.count('lineTo'), 0);
});

test('names of a crowded graph never touch, come as one comes closer, the weightiest first, and stand still while it is dragged', () => {
  const random = mulberry32(5),
    count = 400,
    many = createGraph({
      nodes: Array.from({ length: count }, (_, i) => ({ id: `n${i}`, name: `Name number ${i}` })),
      links: Array.from({ length: 1200 }, () => ({
        from: `n${Math.floor(random() ** 3 * count)}`,
        to: `n${Math.floor(random() * count)}`,
      })),
    }),
    scene = {
      width: 1200,
      height: 760,
      camera: { x: 0, y: 0, scale: 1, fitScale: 1 },
      places: {
        x: Float32Array.from({ length: count }, () => (random() - 0.5) * 1100),
        y: Float32Array.from({ length: count }, () => (random() - 0.5) * 700),
      },
      radius: Float32Array.from(many.nodes, ({ degree }) => nodeRadius(degree)),
      shown: many.shown(),
      look: GRAPH_LOOK,
    },
    painter = createGraphPainter(many);
  const namesAt = change => {
    Object.assign(scene.camera, change);
    const { context, calls } = noted();
    painter.draw(context, scene);
    return calls.filter(([key]) => key === 'fillText').map(([, name, x, y]) => ({ name, x, y, width: name.length * 6 }));
  };
  const far = namesAt({ scale: 1 });
  for (const [i, a] of far.entries())
    for (const b of far.slice(0, i))
      assert.ok(a.x > b.x + b.width || b.x > a.x + a.width || Math.abs(a.y - b.y) >= 14, `${a.name} lies over ${b.name}`);
  const heaviest = many.nodes.toSorted((a, b) => b.degree - a.degree)[0].name;
  assert.equal(far[0].name, heaviest);
  const close = namesAt({ scale: 2 }),
    isIn = ({ x, y }) => Math.abs(x - 600) < 300 && Math.abs(y - 380) < 190;
  assert.ok(close.length > far.filter(isIn).length * 1.5, `${close.length} close, ${far.filter(isIn).length} of them from afar`);
  const dragged = new Map(namesAt({ x: 40, y: 10 }).map(({ name, x, y }) => [name, [x + 80, y + 20]]));
  for (const { name, x, y, width } of close.filter(({ x, y, width }) => x > 90 && x + width < 1200 && y > 30 && y < 750))
    assert.ok(Math.abs(dragged.get(name)?.[0] - x) < 0.01 && Math.abs(dragged.get(name)[1] - y) < 0.01, `${name} moved (${width})`);
  // zoomed a little at a time, those that stand go before others, and still none lies over another
  let before = new Set(namesAt({ x: 0, y: 0, scale: 2 }).map(({ name }) => name));
  for (const scale of [2.05, 2.1, 2.05, 1.95]) {
    const now = namesAt({ scale });
    for (const a of now) {
      const isAtEdge = a.x < 60 || a.x + a.width > 1140 || a.y < 60 || a.y > 700; // it stood just outside
      assert.ok(isAtEdge || before.has(a.name), `${a.name} came at once`);
      for (const b of now)
        assert.ok(a === b || a.x > b.x + b.width || b.x > a.x + a.width || Math.abs(a.y - b.y) >= 14, `${a.name} lies over ${b.name}`);
    }
    before = new Set(now.map(({ name }) => name));
  }
  assert.ok(namesAt({ scale: 4 }).some(({ name }) => !before.has(name)));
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

test('the parts of a page: a card with its links in words and its neighbours by kind, a legend, results; every word escaped', () => {
  const graph = createGraph({
    kinds: [
      { id: 'person', name: 'Person', plural: 'People' },
      { id: 'place', name: 'Place', plural: 'Places' },
    ],
    nodes: [
      { id: 'a', kind: 'person', name: 'Ann <the bold>', text: 'A "sailor".', path: 'person/ann', since: 2 },
      { id: 'b', kind: 'person', name: 'Bo' },
      { id: 'p', kind: 'place', name: 'Port' },
    ],
    links: [
      { from: 'b', to: 'a', kind: 'tie', says: 'serves', source: 'C2 14' },
      { from: 'a', to: 'p', kind: 'home' },
    ],
  });
  const part = createGraphParts({
    graph,
    steps: [{ value: 2, name: 'Year Two' }],
    href: path => '/site/' + path + '/',
    words: { since: step => 'Seen from ' + step },
    parts: { chip: node => `<button data-node="${node.id}">my own ${node.name}</button>` },
  });
  const html = part.card(graph.nodes[0], { shown: graph.shown({ step: 3 }) });
  assert.ok(html.includes('<h3>Ann &lt;the bold&gt;</h3>') && html.includes('A &quot;sailor&quot;.'), 'words escaped');
  assert.ok(html.includes('Seen from Year Two') && html.includes('my own Port'), "a world's words, and its part among the others");
  assert.ok(html.includes('href="/site/person/ann/"'));
  assert.ok(html.includes('<li><b>Bo</b> serves <b>Ann &lt;the bold&gt;</b> <small>C2 14</small></li>'), 'a link read from its own end');
  assert.equal(graph.links[1].source, '', 'no source when none is given');
  assert.ok(html.indexOf('People · 1') < html.indexOf('Places · 1'), "neighbours grouped in the kinds' order");
  const legend = part.legend(new Map([['person', 2]]), new Set(['person']));
  assert.ok(legend.includes('aria-pressed="false"') && !legend.includes('Places'), 'a kind with no nodes has no button');
  assert.ok(part.results([], 0).includes('Nothing here'));
  assert.ok(part.results(graph.find('bo'), 0).includes('class="is-picked"'));
});

test('namesakes join: one node a name, the most tied keeping its kind, every page kept, every link moved, some kept apart', () => {
  const nodes = [
    { id: 'person:dark', kind: 'person', name: 'The Dark One', path: 'person/dark', since: 2 },
    { id: 'god:dark', kind: 'god', name: 'dark one', path: 'wiki/gods/dark', since: 1 },
    { id: 'person:x', kind: 'person', name: 'X' },
    { id: 'person:y', kind: 'person', name: 'Y' },
    { id: 'place:harbour', kind: 'place', name: 'Harbour', path: 'location/harbour' },
    { id: 'order:harbour', kind: 'order', name: 'Harbour', path: 'wiki/orders/harbour' },
  ];
  const links = [
    { from: 'person:x', to: 'god:dark', kind: 'faith' },
    { from: 'person:y', to: 'god:dark', kind: 'faith' },
    { from: 'person:dark', to: 'person:x', kind: 'tie', says: 'serves' },
    { from: 'person:dark', to: 'god:dark', kind: 'named' },
  ];
  const joined = joinNamesakes({ nodes, links }, { apart: ['harbour'] });
  assert.equal(nodes.length, 6, 'the lists given are left as they were');
  const dark = joined.nodes.filter(n => /dark/i.test(n.name));
  assert.equal(dark.length, 1, 'one node for the two pages');
  assert.equal(dark[0].kind, 'god', 'the one with more ties keeps its kind');
  assert.equal(dark[0].since, 1, 'the earliest part');
  assert.deepEqual(dark[0].pages, [
    { kind: 'god', path: 'wiki/gods/dark' },
    { kind: 'person', path: 'person/dark' },
  ]);
  assert.equal(joined.nodes.filter(n => n.name === 'Harbour').length, 2, 'a name kept apart is two nodes');
  const preferred = joinNamesakes({ nodes, links }, { prefer: ['person'] }).nodes.find(n => /dark/i.test(n.name));
  assert.equal(preferred.kind, 'person', 'a kind preferred wins over the ties');
  assert.equal(preferred.pages[0].path, 'person/dark', 'its own page first');
  const graph = createGraph(joined);
  const god = graph.nodes[graph.indexOf.get('god:dark')];
  assert.equal(god.degree, 2, 'the moved links join, their repeat and the tie of one to the other dropped');
  assert.deepEqual(graph.nodes[graph.indexOf.get('person:x')].pages, [], 'a node with no page has none');
  const card = () => createGraphParts({ graph }).card(god);
  assert.ok(
    card().includes('Open its page · god →') && card().includes('Open its page · person →'),
    'a link to each page, named by its kind',
  );
  god.pages[0].name = 'Origin <legend>';
  assert.match(card(), /Origin &lt;legend&gt; →/);
});

test('no two modules put their stylesheet under one id, which would leave the second unstyled', () => {
  const folder = new URL('../runtime/', import.meta.url);
  const holders = new Map();
  for (const file of readdirSync(folder, { recursive: true }).filter(name => name.endsWith('.js'))) {
    const code = readFileSync(new URL(file, folder), 'utf8').replace(/^ *\/\*\*[^]*?\*\//gm, ''); // the examples in the docs add none
    // whoever adds the same sheet under its id shares it; another sheet under that id would be left out
    const ids = code.matchAll(/getElementById\('([\w-]*style)'\)|addPageStyle\([\w.]+, '([\w-]+)', (\w+)/g);
    for (const [, looked, added, sheet = file] of ids) holders.set(looked ?? added, new Set(holders.get(looked ?? added)).add(sheet));
  }
  assert.ok(holders.has('rw-wiki-style') && holders.has('kg-style'), 'both ways of adding one are read');
  for (const [id, files] of holders) assert.equal(files.size, 1, `${id}: ${[...files].join(', ')}`);
});
