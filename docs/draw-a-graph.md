# Draw a graph

A graph is a list of things and a list of what is between them: people and who they serve, streets and where they lead, whatever your world has. You write both as plain data. One call gives you a page to walk through them: a drawing that lays itself out, a search that forgives a slip, a legend, and a card for the thing chosen.

## In one call

This is a whole page.

```html
<!doctype html>
<meta charset="utf-8" />
<title>The canal</title>
<script type="importmap">
  { "imports": { "roamwright/": "./node_modules/roamwright/" } }
</script>
<div id="graph" style="height: 90vh"></div>
<script type="module">
  import { createGraphPage } from 'roamwright/runtime/graph/graph-page.js';

  createGraphPage({
    root: document.querySelector('#graph'),
    kinds: [
      { id: 'boat', name: 'Boat', plural: 'Boats' },
      { id: 'lock', name: 'Lock', plural: 'Locks' },
      { id: 'keeper', name: 'Keeper', plural: 'Keepers' },
    ],
    nodes: [
      { id: 'heron', kind: 'boat', name: 'Heron', text: 'Carries bricks.' },
      { id: 'top', kind: 'lock', name: 'Top Lock' },
      { id: 'low', kind: 'lock', name: 'Low Lock' },
      { id: 'ines', kind: 'keeper', name: 'Ines Vale' },
    ],
    links: [
      { from: 'ines', says: 'keeps', to: 'top' },
      { from: 'heron', says: 'waits at', to: 'top' },
      { from: 'top', to: 'low' },
    ],
  });
</script>
```

- A node has an `id`, a `name` and a `kind`; `text` is a sentence for its card, `path` its own page.
- A link goes `from` a node `to` a node. What it `says` is written on the card as a sentence, with its `source` after it.
- A kind may bring its `color`. Kinds without one take the engine's, which can be told apart by those who see fewer colours too.

## From a wiki

A [wiki](make-a-wiki.md) is a graph already: each article a node, each article named in a text a link.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
import { graphOfWiki } from 'roamwright/runtime/graph/graph-of-wiki.js';

const catalog = createWikiCatalog({
  kinds: [{ id: 'shop', name: 'Shop' }],
  articles: [
    { name: 'Corner Bakery', kind: 'shop', lede: 'Its flour comes from [[The Mill]].' },
    { name: 'The Mill', kind: 'shop', lede: 'Grinds for the whole street.' },
  ],
});
const graph = createGraph(graphOfWiki(catalog)); // createGraphPage({ root, ...graphOfWiki(catalog) })
console.assert(graph.links.length === 1);
```

## Who knows whom

A few people in their groups, with words along the lines, read better standing still. `createTies` puts each group in a box, seeks the places where the fewest lines cross, and lists every tie under the drawing. On a narrow page it lays them out again.

```js
import { createTies } from 'roamwright/runtime/graph/ties.js';

createTies({
  root: document.body,
  kinds: [
    { id: 'crew', name: 'The crew' },
    { id: 'shore', name: 'On the shore' },
  ],
  nodes: [
    { id: 'ada', kind: 'crew', name: 'Ada' },
    { id: 'tom', kind: 'crew', name: 'Tom' },
    { id: 'ines', kind: 'shore', name: 'Ines' },
  ],
  links: [
    { from: 'ada', says: 'taught', to: 'tom' },
    { from: 'tom', says: 'writes to', to: 'ines' },
  ],
});
```

`face` draws a portrait for each, and `reach` gives the attributes of a link to their page.

## A family tree, an organisation

`createTree` puts whoever a link comes `from` over whom it goes `to`. With `isUnder` it is the other way round, for words like "is a child of" or "serves". With `isBeside` the two stand side by side, as a couple does, and their children hang under both.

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
    { from: 'wren', says: 'is a child of', to: 'tam', isUnder: true },
    { from: 'isa', says: 'is the mother of', to: 'wren' },
  ],
  chosen: 'wren',
});
```

It grows down where there is room and to the side where there is not; `direction` settles it. `line` writes the small words under a name, `box` sets the size of each. Somebody with two families is drawn once, and a link that would close a circle is left to the list under the drawing.

## A timeline, in your world's own years

A node with an `at` stands on a timeline, and with an `until` it lasts. A date is a number, or a list from the largest unit down, as exact as it is known. `createCalendar` says what the units are and how a date is written.

```js
import { createCalendar } from 'roamwright/runtime/graph/calendar.js';
import { createTimeline } from 'roamwright/runtime/graph/timeline.js';

const calendar = createCalendar({
  units: [{ id: 'year' }, { id: 'moon', of: 3, names: ['Low', 'High', 'Storm'] }, { id: 'day', of: 40 }],
  write: ([year, , day], { names }) => [day, names.moon, `Year ${year}`].filter(Boolean).join(' '),
});
createTimeline({
  root: document.body,
  calendar,
  kinds: [
    { id: 'work', name: 'Works' },
    { id: 'storm', name: 'Storms' },
  ],
  nodes: [
    { id: 'wall', kind: 'work', name: 'The wall is built', at: 21, until: 26 },
    { id: 'flood', kind: 'storm', name: 'The great flood', at: [24, 3, 7], text: 'The lower town stood in water.' },
  ],
});
console.assert(calendar.say([24, 3, 7]) === '7 Storm Year 24');
```

The reader drags it, comes closer with the buttons, a pinch or Ctrl and the wheel, and leaves out a kind by its colour. What has no room is a mark until one comes closer. A narrow page shows a list from the first to the last. For the stops of a journey in their order there is `journeyHtml` in [`timeline-markup.js`](../runtime/graph/timeline-markup.js).

## Bars, shares and lines

A node with a `value` can be measured. `as` says how: `bars` for how much each is, `shares` for what each is of the whole, `lines` for how it went, with an `at` for each and a line for each kind.

```js
import { createChart } from 'roamwright/runtime/graph/chart.js';

const crates = [310, 280, 120, 190].map((value, i) => ({ id: `h${i}`, kind: 'herring', at: 20 + i, value }));
createChart({ root: document.body, as: 'lines', kinds: [{ id: 'herring', name: 'Herring' }], nodes: crates, say: value => `${value} crates` });
createChart({
  root: document.body,
  as: 'shares',
  nodes: [
    { id: 'flour', name: 'Flour', value: 40 },
    { id: 'salt', name: 'Salt', value: 12 },
  ],
});
```

`say` writes a value with its unit, `isSorted` puts the largest first, and `most` puts the smallest together. The numbers stand under the chart as a table.

## A small map

A node with a `place` (`{ x, z }` in metres, x to the east, z to the south) lies on the world's own land. `chosen` puts one in the middle under a pin, with its nearest neighbours round it. `links` draws the way of a journey, stop by stop. With neither it shows all places. Each name on it is a link, and the same stands under it in words: how far, and which way.

```js
import { createPlaceMap } from 'roamwright/rendering/maps/place-map.js';

const land = {
  ground: (x, z) => 12 - z / 14 + 3 * Math.sin(x / 40), // the height of your ground
  ...{ waterLevel: 0, x0: -200, z0: -200, size: 400 },
  roads: [{ line: [[-150, -60], [0, 20], [160, 30]] }],
};
const nodes = [
  { id: 'mill', name: 'The Old Mill', place: { x: -120, z: -50 } },
  { id: 'inn', name: 'The Crown', place: { x: 10, z: 12 } },
  { id: 'quay', name: 'The Quay', place: { x: 120, z: 120 } },
];
createPlaceMap({ root: document.body, land, nodes, chosen: 'inn' });
createPlaceMap({ root: document.body, land, nodes, links: [{ from: 'mill', says: 'by cart', to: 'inn' }, { from: 'inn', to: 'quay' }] });
```

- `land` is what `createWorldMap` takes for its land. All small maps of one land share its sheet; `land: () => map.state.land` takes the one your large map has painted.
- `within` says how many metres it shows from the middle to the nearer edge, `most` how many other places. By itself it reaches as far as the three nearest.
- `words` gives the compass, the distances and the rest in your language (`PLACE_MAP_WORDS`, and `WAY_WORDS` of [`near-places.js`](../runtime/maps/near-places.js)).
- `paint` draws a sheet of your own in place of the land's, such as an atlas of several lands: give its `bounds`, and `whereOf` for where a node lies on it. It is told the place whose pin it draws, and tells which places it marked, so that each can be pressed.

## In a wiki

Each of these has a form for a [wiki](make-a-wiki.md): `treeFigure`, `timelineFigure`, `chartFigure`, `tiesFigure`, `journeyFigure` and `placeMapFigure`. It is a list of a tab, or a row under an article, and takes names, faces and addresses from the articles. A link names them as a text does. The pages a build writes show the same drawing as text.

```js
import { createWiki } from 'roamwright/runtime/wiki/wiki.js';
import { timelineFigure } from 'roamwright/runtime/graph/timeline.js';
import { treeFigure } from 'roamwright/runtime/graph/tree.js';

const links = [{ from: 'Maud Venn', says: 'is the mother of', to: 'Tam Venn' }];
createWiki({
  kinds: [
    {
      id: 'person',
      name: 'Person',
      plural: 'People',
      lists: [
        { id: 'all', name: 'Everyone' },
        { id: 'family', name: 'The Venns', ...treeFigure({ links }) },
        { id: 'years', name: 'Year by year', ...timelineFigure() },
      ],
    },
  ],
  articles: [
    { name: 'Maud Venn', kind: 'person', at: 0 },
    { name: 'Tam Venn', kind: 'person', at: 14 },
  ],
  rows: ({ name }) => [{ name: 'Family', ...treeFigure({ links, chosen: name }) }],
}).open();
```

A figure takes a function in place of its options where they are only known later: `treeFigure(catalog => ({ links: … }))`. `figureOf` in [`wiki-figure.js`](../runtime/wiki/wiki-figure.js) makes one of a drawing of your own, and `fetchedFigure` one whose code comes only when an article shows it.

## Choose what is shown

- `steps` lets the reader go through a tale: `[{ value: 1, name: 'Year 1' }, { value: 2, name: 'Year 2' }]`. A node or a link with `since: 2` is not there in year 1.
- `labelsFrom` is the smallest radius that is named, and `labelsApart` the room round a name with the whole graph in view: more names come as one comes closer, the most linked first, and none covers another.
- `kindsOff` names the kinds that are hidden at first; `linkWeights` says how strongly the links of a kind pull.
- `onOpen` is given the path of the page the reader follows. Return false and the browser follows it.
- `words` changes what the page says of itself ([`graph-words.js`](../runtime/graph/graph-words.js) has them all), `theme` its colours and fonts, by the names a [wiki's](make-a-wiki.md) has, and `look` what is on the canvas: `link`, `label`, `halo`, `font`.
- `parts` puts markup of yours in place of the engine's: the `card`, a `chip`, the `legend`, the `results`.
- `mark` and `line` draw a node and a link on the canvas in your way.

## Each layer alone

| You want                                     | Use                                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------------------- |
| what is linked to what, no page              | `createGraph` in [`graph-data.js`](../runtime/graph/graph-data.js)                  |
| places for the nodes                         | `layOutGraph` in [`graph-layout.js`](../runtime/graph/graph-layout.js)              |
| a drawing on a canvas of yours               | `createGraphPainter` in [`graph-paint.js`](../runtime/graph/graph-paint.js)         |
| that drawing, to drag and zoom               | `createGraphView` in [`graph-view.js`](../runtime/graph/graph-view.js)              |
| the card or legend as HTML                   | `createGraphParts` in [`graph-markup.js`](../runtime/graph/graph-markup.js)         |
| ties as an SVG in a string                   | `tiesHtml` in [`ties-markup.js`](../runtime/graph/ties-markup.js)                   |
| who stands where in a tree                   | `layOutTree` in [`tree-layout.js`](../runtime/graph/tree-layout.js)                 |
| a tree as HTML                               | `treeHtml` in [`tree-markup.js`](../runtime/graph/tree-markup.js)                   |
| when things were, side by side               | `layOutTimeline` in [`timeline-layout.js`](../runtime/graph/timeline-layout.js)     |
| a chart as HTML                              | `chartHtml` in [`chart-markup.js`](../runtime/graph/chart-markup.js)                |
| what a small map shows, as numbers           | `layOutPlaceMap` in [`place-map.js`](../rendering/maps/place-map.js)                |
| what lies near a place, in words             | `nearPlaces` and `wayBetween` in [`near-places.js`](../runtime/maps/near-places.js) |
| marks of a map that open their places        | `linkCharts` in [`chart-links.js`](../runtime/maps/chart-links.js)                  |
| a drawing of yours, as wide as there is room | `createPageDrawing` in [`page-drawing.js`](../runtime/pages/page-drawing.js)        |

```js
import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
import { layOutGraph } from 'roamwright/runtime/graph/graph-layout.js';

const graph = createGraph({
  kinds: [{ id: 'stop', name: 'Stop' }],
  nodes: ['Quay', 'Market', 'Mill'].map(name => ({ id: name, kind: 'stop', name })),
  links: [
    { from: 'Quay', to: 'Market' },
    { from: 'Market', to: 'Mill' },
  ],
});
const { x, y } = layOutGraph(graph.layoutInput().input);
console.assert(x.length === 3 && Number.isFinite(y[0]));
console.assert(graph.neighbours(graph.indexOf.get('Market'))[0].items.length === 2);
```

## When it is large

A thousand nodes are laid out while the page is open, a slice a frame. For several thousand, lay them out when you build and send the places along: `packGraph(graph, layOutGraph(…))` in [`graph-pack.js`](../runtime/graph/graph-pack.js) writes a small file, `unpackGraph` reads it, and `places` hands them to the page, which then opens at once.
