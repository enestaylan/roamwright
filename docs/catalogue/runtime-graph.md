---
title: runtime/graph
---

# runtime/graph

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/graph/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A chart of a world's numbers, in an article or on a page

`createChart` of `runtime/graph/chart.js` ([A page](page.md)). A simple chart in an element: bars, shares of a whole, or lines over the world's own years. It is laid out for the width there is, has its numbers as a table under it, and on lines the values of a date are read by pointing at it.

```js
import { createChart } from 'roamwright/runtime/graph/chart.js';

createChart({
  root: document.body,
  as: 'lines', // or 'bars', 'shares'
  kinds: [{ id: 'herring', name: 'Herring' }, { id: 'cod', name: 'Cod' }],
  nodes: [
    { id: 'h1', kind: 'herring', at: 20, value: 310 },
    { id: 'h2', kind: 'herring', at: 24, value: 120 },
    { id: 'c1', kind: 'cod', at: 20, value: 90 },
    { id: 'c2', kind: 'cod', at: 24, value: 140 },
  ],
  say: value => `${value} crates`,
});
```

**Shown by:** [small-world-wiki.js](../../examples/small-world-wiki.js).

## A family tree as text a build can write

`treeHtml` of `runtime/graph/tree-markup.js` ([A page](page.md)). A family tree, or an organisation, as text: a box for each with a line to whoever stands under them. For a page of one's own or one made at a build; `tree.js` puts it in an element.

```js
import { treeHtml } from 'roamwright/runtime/graph/tree-markup.js';

document.body.innerHTML = treeHtml({
  nodes: [{ id: 'guild', name: 'The guild' }, { id: 'north', name: 'North yard' }, { id: 'south', name: 'South yard' }],
  links: [{ from: 'guild', says: 'runs', to: 'north' }, { from: 'guild', says: 'runs', to: 'south' }],
});
```

**Gives back:** HTML. What is wider than the page scrolls.

## A family tree, or an organisation, in an article or on a page

`createTree` of `runtime/graph/tree.js` ([A page](page.md)). A family tree in an element, or an organisation, or whatever has one thing under another: couples stand side by side with their children under them, it grows down where there is room and to the side where there is not, and a mouse over somebody lights the lines to their nearest. Somebody with two families, or a tree whose branches meet again, is drawn once.

```js
import { createTree } from 'roamwright/runtime/graph/tree.js';

createTree({
  root: document.body,
  nodes: [
    { id: 'maud', name: 'Maud Venn', at: 0, until: 61 },
    { id: 'tam', name: 'Tam Venn', at: 14 },
    { id: 'isa', name: 'Isa Reed', at: 15 },
    { id: 'wren', name: 'Wren Venn', at: 38 },
  ],
  links: [
    { from: 'maud', says: 'is the mother of', to: 'tam' },
    { from: 'tam', says: 'is married to', to: 'isa', isBeside: true },
    { from: 'tam', says: 'is the father of', to: 'wren' },
    { from: 'isa', says: 'is the mother of', to: 'wren' },
  ],
});
```

**Shown by:** [small-world-wiki.js](../../examples/small-world-wiki.js).

## A graph of what is already written in a wiki

`graphOfWiki` of `runtime/graph/graph-of-wiki.js` ([A page](page.md)). A wiki's articles as a graph: each article a node, each link in its text a link, so that a world which has written a wiki has its graph without writing it down again.

```js
import { graphOfWiki } from 'roamwright/runtime/graph/graph-of-wiki.js';
import { createGraphPage } from 'roamwright/runtime/graph/graph-page.js';
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';

const catalog = createWikiCatalog({
  kinds: [{ id: 'street', name: 'Street', plural: 'Streets' }, { id: 'shop', name: 'Shop', plural: 'Shops' }],
  articles: [
    { name: 'Mill Lane', kind: 'street', lede: 'Runs down to the river.', text: 'It ends at the [[Corner Bakery]].' },
    { name: 'Corner Bakery', kind: 'shop', lede: 'Bread since 1931.' },
  ],
});
createGraphPage({ root: document.body, ...graphOfWiki(catalog) });
```

**Gives back:** `kinds`, `nodes`, `links`.

## A graph on a canvas of one's own

`createGraphPainter` of `runtime/graph/graph-paint.js` ([A page](page.md)). Draws a graph that has been laid out on a 2D canvas: quiet links, nodes in their kind's colour and sized by how much is linked to them, and names, the most linked first, none over another. A node in focus lights itself, its links and what they lead to, and dims the rest. The canvas's context comes in as a parameter: nothing here asks for a document.

```js
import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
import { createGraphPainter, GRAPH_LOOK } from 'roamwright/runtime/graph/graph-paint.js';

const graph = createGraph({ nodes: [{ id: 'a' }, { id: 'b' }], links: [{ from: 'a', to: 'b' }] });
const painter = createGraphPainter(graph);
painter.draw(document.createElement('canvas').getContext('2d'), {
  width: 300,
  height: 150,
  camera: { x: 0, y: 0, scale: 1, fitScale: 1 }, // createGraphCamera
  places: { x: [-60, 60], y: [0, 0] }, // layOutGraph
  radius: [6, 6],
  shown: graph.shown(),
  look: GRAPH_LOOK,
});
```

**In `GRAPH_LOOK`:** `link`, `rim`, `label`, `labelDim`, `halo`, `ring`, `font`.

## A graph that visitors search and walk

`createGraphPage` of `runtime/graph/graph-page.js` ([A page](page.md)). A whole page of a graph: the drawing (`graph-view.js`) with a search that forgives a slip, a choice of how far into the tale to show, a legend that turns each kind on and off, and a card for the chosen node: what it is, its own page, what others are to it, its neighbours.

```js
import { createGraphPage } from 'roamwright/runtime/graph/graph-page.js';

const page = createGraphPage({
  root: document.body, // the page fills it
  kinds: [{ id: 'ship', name: 'Ship', plural: 'Ships' }, { id: 'port', name: 'Port', plural: 'Ports' }],
  nodes: [
    { id: 'lantern', kind: 'ship', name: 'Far Lantern', path: 'wiki/ship/far-lantern' },
    { id: 'ring', kind: 'port', name: 'The Ring', since: 2 },
  ],
  links: [{ from: 'lantern', says: 'was built at', to: 'ring' }],
  steps: [{ value: 1, name: 'Year 1' }, { value: 2, name: 'Year 2' }],
});
page.choose('lantern');
```

## A graph's page in another language

`GRAPH_WORDS` of `runtime/graph/graph-words.js` ([A page](page.md)). The words a graph's page says of itself, in English. A world in another language, or with other names for things, gives its own.

```js
import { GRAPH_WORDS } from 'roamwright/runtime/graph/graph-words.js';

const words = { ...GRAPH_WORDS, search: 'Suche' };
```

**In `GRAPH_WORDS`:** `search`, `nothing`, `upTo`, `since`, `open`, `openAs`, `close`, `kinds`, `drawing`, `laying`, `failed`, `zoomIn`, `zoomOut`, `fit`, `ties`, `tieList`, `tree`, `treeList`, `timeline`, `timelineList`, `more`, `undated`, `chart`, `chartTable`, `others`.

## A large graph that opens at once, laid out by the build

`packGraph` of `runtime/graph/graph-pack.js` ([A page](page.md)). A graph as a build writes it out and a page reads it: thousands of nodes, each with the place the build laid it out at (`layoutInput` and `layOutGraph`), and tens of thousands of links, whose few kinds, words and sources are named once each and pointed at by number. Plain data, for a module of its own that is fetched when the graph first opens. What the page shows of the kinds (names, colours) is not in it.

```js
import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
import { packGraph, unpackGraph } from 'roamwright/runtime/graph/graph-pack.js';

const graph = createGraph({ nodes: [{ id: 'a' }, { id: 'b' }], links: [{ from: 'a', says: 'knows', to: 'b' }] });
const written = JSON.stringify(packGraph(graph, { x: [0, 90], y: [0, 40] }));
const { places, ...read } = unpackGraph(JSON.parse(written));
createGraph(read).links.length; // 1, and `places` is what a view takes
```

**Gives back:** What `unpackGraph` reads, fit for JSON.

## A legend, a search's results or a card beside a drawing

`createGraphParts` of `runtime/graph/graph-markup.js` ([A page](page.md)). The markup of a graph's page: its frame, the legend, what the search finds and the card of the chosen node, each a function from plain data to HTML in which every word is escaped. Any of them can stand on a page of one's own, and any can be replaced: the others then use the one given.

```js
import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
import { createGraphParts } from 'roamwright/runtime/graph/graph-markup.js';

const graph = createGraph({
  kinds: [{ id: 'ship', name: 'Ship', plural: 'Ships' }],
  nodes: [{ id: 'lantern', kind: 'ship', name: 'Far Lantern' }, { id: 'wren', kind: 'ship', name: 'The Wren' }],
  links: [{ from: 'wren', says: 'sails behind', to: 'lantern' }],
});
const part = createGraphParts({ graph, parts: { chip: node => `<em>${node.name}</em>` } });
document.body.innerHTML = part.card(graph.nodes[0]); // its name, "The Wren sails behind Far Lantern", and its neighbours as given
```

## A place for each of many things, near what it is linked to

`layOutGraph` of `runtime/graph/graph-layout.js` ([A page](page.md)). A force-directed layout of a graph on typed arrays: ForceAtlas2 (Jacomy, Venturini, Heymann and Bastian, 2014), with its repulsion approximated through a Barnes-Hut quadtree. Joined nodes pull together along their links, every pair pushes apart by how connected both are, and a gravity holds loose parts near the middle; each node's step shrinks as it starts to swing, so the picture settles. Seeded and run for a fixed number of steps, it lays the same graph out the same way every time.

```js
import { layOutGraph } from 'roamwright/runtime/graph/graph-layout.js';

const { x, y } = layOutGraph({ count: 3, from: [0, 1], to: [1, 2] }); // a chain of three
console.log(x[1], y[1]);
```

**Gives back:** Each node's position.

## A timeline of a world's events, in an article or on a page

`createTimeline` of `runtime/graph/timeline.js` ([A page](page.md)). A timeline in an element: what happened, and what lasted, along the world's own years. It is drawn to scale, and one drags it, comes closer with the buttons, a pinch or Ctrl and the wheel, and leaves out a kind by its colour. On a narrow page it is a list from the first to the last.

```js
import { createCalendar } from 'roamwright/runtime/graph/calendar.js';
import { createTimeline } from 'roamwright/runtime/graph/timeline.js';

createTimeline({
  root: document.body,
  calendar: createCalendar({ units: [{ id: 'year' }], write: ([year]) => `Year ${year}` }),
  nodes: [
    { id: 'wall', name: 'The wall is built', at: 21, until: 26 },
    { id: 'flood', name: 'The great flood', at: 24, text: 'The lower town stood in water for a month.' },
  ],
});
```

**Shown by:** [small-world-wiki.js](../../examples/small-world-wiki.js).

## Names on a drawing that never cover each other

`createLabelPlacer` of `runtime/graph/graph-labels.js` ([A page](page.md)). Names on a drawing, placed so that none covers another, nor a mark that is kept clear: each goes to the right of its mark, else to its left, else under it, else it is left out. The most important is asked for first, and so always has its place.

```js
import { createLabelPlacer } from 'roamwright/runtime/graph/graph-labels.js';

const labels = createLabelPlacer();
labels.begin(0, 0, 640, 360, { lineHeight: 14, apart: 4 }); // what is in view, the height of a line, and the room round each name
labels.keepClear(130, 60, 6); // a mark that no name may cover
const side = labels.place(100, 50, 6, 80); // 2: the left, as the mark stands on its right
if (side) console.log(labels.left, labels.top); // 10, 43
labels.place(104, 50, 6, 200); // 0: no side of it is free
```

## Numbers of a world side by side, as text a build can write

`chartHtml` of `runtime/graph/chart-markup.js` ([A page](page.md)). Simple charts as text, of the same nodes a graph has: how much each is (bars), what each is of the whole (shares), how something went over time (lines). For a page of one's own or one made at a build; `chart.js` puts one in an element.

```js
import { chartHtml } from 'roamwright/runtime/graph/chart-markup.js';

document.body.innerHTML = chartHtml({
  nodes: [{ id: 'flour', name: 'Flour', value: 40 }, { id: 'salt', name: 'Salt', value: 12 }],
  say: value => `${value} sacks`,
});
```

**Gives back:** HTML; an empty chart where nothing has a value.

## The dates of a world that counts its own years

`createCalendar` of `runtime/graph/calendar.js` ([A page](page.md)). A world's own reckoning of time: which units it has, how many of one make the next, what their parts are called, and how a date is written. It gives a timeline its marks at round dates. Without one, time is a number.

```js
import { createCalendar } from 'roamwright/runtime/graph/calendar.js';

const tides = createCalendar({
  units: [{ id: 'year' }, { id: 'moon', of: 3, names: ['Low', 'High', 'Storm'] }, { id: 'day', of: 40 }],
  write: ([year, moon, day], { names }) => [day, names.moon, `Year ${year}`].filter(Boolean).join(' '),
});
tides.say([12, 3, 7]); // '7 Storm Year 12'
tides.ticks(10, 12, 6); // round dates between the years 10 and 12, at most six
```

**Shown by:** [small-world-wiki.js](../../examples/small-world-wiki.js).

## The look of a graph of people and places, drawn in a page

`addGraphViewStyle` of `runtime/graph/graph-style.js` ([A page](page.md)). The stylesheets of a graph: of the drawing alone (`graph-view.js`), and of the page round it (`graph-page.js`). They take their colours from the look every page of a world shares (`page-theme.js`), so a world recolours them with `theme`, or by setting `--rw-*`.

```js
import { addGraphViewStyle } from 'roamwright/runtime/graph/graph-style.js';

addGraphViewStyle(document);
```

## The look of the family trees, timelines and charts in a page

`FIGURE_STYLE` of `runtime/graph/figure-style.js` ([A page](page.md)). The stylesheet of the drawings that stand in a page: ties, a family tree, a timeline, a journey, a chart, a small map. It takes its colours from the look every page of a world shares (`page-theme.js`), so a world recolours them with `theme`, or by setting `--rw-*`.

```js
import { FIGURE_STYLE } from 'roamwright/runtime/graph/figure-style.js';

const { id, css } = FIGURE_STYLE;
```

**In `FIGURE_STYLE`:** `id`, `css`.

## To drag, pinch and press a drawing

`createGraphPointer` of `runtime/graph/graph-pointer.js` ([A page](page.md)). The hand on a drawing: drag to move it, the wheel, a pinch or two fingers to come closer, a tap to choose, a mouse over it to light what is there. It moves a camera (`graph-camera.js`) and says what was touched; what is drawn is not its concern, so a graph, a tree, a timeline or a small map can share it.

```js
import { createGraphCamera } from 'roamwright/runtime/graph/graph-camera.js';
import { createGraphPointer } from 'roamwright/runtime/graph/graph-pointer.js';

const canvas = document.createElement('canvas');
const camera = createGraphCamera();
createGraphPointer({
  element: canvas,
  camera,
  size: { width: 640, height: 360 },
  onMove: () => console.log(camera.x, camera.y, camera.scale), // draw it again
  onTap: (x, y) => console.log(x, y),
});
```

## To know what in a drawing was pressed

`nodeAtPoint` of `runtime/graph/graph-pick.js` ([A page](page.md)). Which node of a drawn graph is under the pointer.

```js
import { nodeAtPoint } from 'roamwright/runtime/graph/graph-pick.js';

const drawn = { x: [0, 40], y: [0, 0], radius: [6, 6], shown: [1, 1] };
nodeAtPoint(drawn, { x: 0, y: 0, scale: 1, fitScale: 1 }, { px: 142, py: 50, width: 200, height: 100 }); // 1
```

**Gives back:** The node's index, or -1.

## To move over a drawing and come closer to a part of it

`createGraphCamera` of `runtime/graph/graph-camera.js` ([A page](page.md)). A camera over a flat drawing: where it looks, how close, a frame round some points, a zoom about the pointer, a flight between two views. It knows nothing of what is drawn, so a graph, a tree, a timeline or a small map can each stand under one.

```js
import { createGraphCamera, frameGraph, zoomGraphAt } from 'roamwright/runtime/graph/graph-camera.js';

const camera = createGraphCamera();
frameGraph(camera, { across: [0, 100], down: [0, 50], indices: [0, 1], width: 640, height: 360 });
camera.fitScale = camera.scale; // the whole of it
zoomGraphAt(camera, 2, { px: 320, py: 180, width: 640, height: 360 }); // twice as close, the middle staying where it is
```

**Gives back:** `x`, `y`, `scale`, `fitScale`.

## What happened in order, or the stops of a journey, as text a build can write

`timelineListHtml` of `runtime/graph/timeline-markup.js` ([A page](page.md)). A timeline and a journey as text: what happened in order, each with its date in the world's own reckoning. For a page of one's own or one made at a build; `timeline.js` draws it to scale and lets a visitor come closer.

```js
import { journeyHtml, timelineListHtml } from 'roamwright/runtime/graph/timeline-markup.js';

document.body.innerHTML =
  timelineListHtml({ nodes: [{ id: 'flood', name: 'The great flood', at: 24 }, { id: 'wall', name: 'The wall', at: 21, until: 26 }] }) +
  journeyHtml({
    nodes: [{ id: 'quay', name: 'The quay' }, { id: 'inn', name: 'The inn' }],
    links: [{ from: 'quay', says: 'uphill, in the rain', to: 'inn' }],
  });
```

**Gives back:** A numbered list without its numbers.

## When things were, side by side

`layOutTimeline` of `runtime/graph/timeline-layout.js` ([A page](page.md)). Where everything stands on a timeline: along it by when it was, one row under the other where two would lie on each other. What finds no room in the rows there are is a mark, until one comes closer. Plain numbers, for a drawing of one's own; `timeline.js` draws it.

```js
import { layOutTimeline } from 'roamwright/runtime/graph/timeline-layout.js';

const { items, rows } = layOutTimeline({
  nodes: [{ id: 'wall', name: 'The wall is built', at: 21, until: 26 }, { id: 'flood', name: 'The great flood', at: 24 }],
  scale: 40, // pixels to a year
});
console.log(rows, items[1].x, items[1].row);
```

**Gives back:** `items`, `rows`.

## Who is linked to whom, drawn in an article or a page of one's own

`createGraphView` of `runtime/graph/graph-view.js` ([A page](page.md)). A graph drawn in an element: laid out, drawn, moved by hand, a node chosen by a tap. It has no search, legend or card, so it can stand in an article, on a card or in a page of one's own; `graph-page.js` is one such page.

```js
import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
import { createGraphView } from 'roamwright/runtime/graph/graph-view.js';

const view = createGraphView({
  root: document.body, // its size is the drawing's
  graph: createGraph({
    nodes: [{ id: 'lantern', name: 'Far Lantern' }, { id: 'ring', name: 'The Ring' }],
    links: [{ from: 'lantern', says: 'was built at', to: 'ring' }],
  }),
  free: false, // it stands in a page one scrolls
  onChoose: node => console.log(node?.name),
});
view.choose('lantern'); // flies to it and lights what it is linked to
```

## Who knows whom, as text a build can write

`tiesHtml` of `runtime/graph/ties-markup.js` ([A page](page.md)). Who knows whom, as a drawing (SVG) and as a list: people in their groups with a line for each tie, what one is to the other written along it. Text only, for a page of one's own or one made at a build; `ties.js` puts it in an element and lays it out for the width it has.

```js
import { tiesHtml, tieListHtml } from 'roamwright/runtime/graph/ties-markup.js';

const crew = {
  kinds: [{ id: 'crew', name: 'The crew', color: '#dfa98e' }],
  nodes: [{ id: 'orla', kind: 'crew', name: 'Orla Venn' }, { id: 'tam', kind: 'crew', name: 'Tam Venn' }],
  links: [{ from: 'orla', says: 'taught the trade to', short: 'taught', to: 'tam', source: 'Chapter 3' }],
};
document.body.innerHTML = tiesHtml(crew) + tieListHtml(crew);
```

**Gives back:** An `<svg>`.

## Who knows whom, in an article or on a page

`createTies` of `runtime/graph/ties.js` ([A page](page.md)). Who knows whom, in an element: people in their groups with a line and a few words for each tie, laid out for the width there is, and all the ties in a list under it. For some dozens of people; a world's whole graph is `graph-page.js`.

```js
import { createTies } from 'roamwright/runtime/graph/ties.js';

createTies({
  root: document.body,
  kinds: [{ id: 'crew', name: 'The crew' }, { id: 'port', name: 'The port' }],
  nodes: [
    { id: 'orla', kind: 'crew', name: 'Orla Venn', path: 'wiki/person/orla-venn' },
    { id: 'tam', kind: 'crew', name: 'Tam Venn' },
    { id: 'isa', kind: 'port', name: 'Isa Reed' },
  ],
  links: [{ from: 'orla', says: 'taught', to: 'tam' }, { from: 'tam', says: 'married', to: 'isa' }],
});
```

## Who or what is linked to a thing, and which things a word finds

`createGraph` of `runtime/graph/graph-data.js` ([A page](page.md)). Things and the links between them, as one graph: people and what they are to each other, streets and what stands in them, ideas and what they come from. The same nodes and links are the data of every drawing in this folder; what is here works without a document, so a build, a worker or a test can ask it too.

```js
import { createGraph } from 'roamwright/runtime/graph/graph-data.js';

const graph = createGraph({
  kinds: [{ id: 'ship', name: 'Ship', plural: 'Ships' }, { id: 'port', name: 'Port', plural: 'Ports' }],
  nodes: [
    { id: 'lantern', kind: 'ship', name: 'Far Lantern' },
    { id: 'ring', kind: 'port', name: 'The Ring', text: 'Where every ship is built.' },
  ],
  links: [{ from: 'lantern', says: 'was built at', to: 'ring', source: 'Yard book, 61' }],
});
graph.find('lantrn')[0].node.id; // 'lantern', by near spelling
graph.neighbours(0); // [{ kind: 'port', items: [{ node: The Ring, link: 'was built at' }] }]
```

## Who stands where in a drawing of who knows whom

`layOutTies` of `runtime/graph/ties-layout.js` ([A page](page.md)). Who stands where in a drawing of ties: each group in a box of its own, the boxes packed to a width, and everybody in the place of their box that keeps the lines short and apart. The same data and width always give the same places. For some hundred nodes at most: a larger graph is laid out by `graph-layout.js`.

```js
import { layOutTies } from 'roamwright/runtime/graph/ties-layout.js';

const { height, boxes, places } = layOutTies({
  kinds: [{ id: 'crew', name: 'The crew' }, { id: 'port', name: 'The port' }],
  nodes: [{ id: 'orla', kind: 'crew', name: 'Orla' }, { id: 'tam', kind: 'crew', name: 'Tam' }, { id: 'isa', kind: 'port', name: 'Isa' }],
  links: [{ from: 'orla', says: 'taught', to: 'tam' }, { from: 'tam', says: 'married', to: 'isa' }],
  width: 600,
});
console.log(height, boxes[0].kind.name, places.get('isa'));
```

**Gives back:** The boxes, and each node's middle by its id.

## Who stands where in a family tree or an organisation

`layOutTree` of `runtime/graph/tree-layout.js` ([A page](page.md)). Where everybody stands in a tree: a family with its couples, an organisation, whatever has one thing under another. Heads stand over the middle of what is under them, couples side by side, and what is under two heads at once has a line to each. The same data always give the same places. Plain numbers, for a drawing of one's own; `tree.js` draws it.

```js
import { layOutTree } from 'roamwright/runtime/graph/tree-layout.js';

const { width, height, places, lines } = layOutTree({
  nodes: [{ id: 'maud' }, { id: 'orla' }, { id: 'tam' }, { id: 'isa' }, { id: 'wren' }],
  links: [
    { from: 'maud', to: 'orla' },
    { from: 'maud', to: 'tam' },
    { from: 'tam', to: 'isa', isBeside: true },
    { from: 'tam', to: 'wren' },
    { from: 'isa', to: 'wren' },
  ],
});
console.log(width, height, places.get('wren'), lines.length);
```

**Gives back:** The size of it all, the middle of each node by its id, and the lines.

**Made of:**

- `runtime/graph/tree-rows.js`: Which row of a tree everybody stands in, and in what order, so that few lines cross: the first half of `tree-layout.js`.
