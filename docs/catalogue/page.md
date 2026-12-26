---
title: A page
---

# A page

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

What stands round the world on the screen: its keys, its search, its panels.

Level 6 of 6; made of: [A world](world.md). [All needs](README.md).

## A card that says who or what I pressed

`createInfoCard` of `runtime/pages/info-card.js`. The card that says who or what a visitor has pressed: a name, a line under it, a tag in a colour, a portrait that may come later, some words, and buttons (go there, read on). It goes by itself after a while.

```js
import { createInfoCard } from 'roamwright/runtime/pages/info-card.js';

const card = createInfoCard();
card.show({ of: 'miller', name: 'Old Peer', sub: 'The miller', tag: { text: 'Millfolk', color: '#d9a441' }, text: 'He sleeps by day.' });
card.update(1 / 60); // each frame
```

**Gives back:** `show` takes `name`, and if there are any `sub`, `tag: { text, color }` (a `text` that is a function is asked again while the card is up: how far off it is, whether one is there), `text`, `face` (a picture's address, or a function that finds one: `(isStillShown) => Promise<string | null>`), `acts` (what each button does; one that does nothing is not shown), `seconds`, and `of`, whatever says whose card it is. `of()` gives that back while the card is up; `act` presses a button, and says whether it was there to press. **Ends:** `dispose()`.

## A card, a link or an article of a wiki in a page of my own

`createWikiParts` of `runtime/wiki/wiki-markup.js`. The parts a wiki's page is drawn from, each a function that gives HTML: a face, a chip, a link, a card, a row under an article, an article. They are made of each other, so a world that gives one of its own has it everywhere, and what it does not name stays as it is:

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
import { createWikiParts } from 'roamwright/runtime/wiki/wiki-markup.js';

const catalog = createWikiCatalog({
  kinds: [{ id: 'ship', name: 'Ship', faces: true }],
  articles: [{ name: 'Far Lantern', kind: 'ship', lede: 'Left the ring in 61.4.' }],
});
const part = createWikiParts({ catalog, parts: { face: (ship, { small }) => `<i class="hull" data-small="${small}"></i>` } });
part.card(catalog.of('Far Lantern')); // a card with that hull on it
```

## A chart of a world's numbers, in an article or on a page

`createChart` of `runtime/graph/chart.js`. A simple chart in an element: bars, shares of a whole, or lines over the world's own years. It is laid out for the width there is, has its numbers as a table under it, and on lines the values of a date are read by pointing at it.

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

## A compass, a small map, buttons and a stick at the edges of the view, there before any script

`hudHtml` of `runtime/visitor/hud-markup.js`. What a visitor has at the edges of the view while they walk or fly: the compass and the name of the place at the head, the column of buttons at the left, the small map and the quality at the right, the stick and the two buttons to rise and sink on a touched screen, the keys in a corner, the cross-hair, the waypoint, the ways out of a place and back from a journey, a short message and a box of numbers. All of it as text, for a page whose markup is there before any script, and one style.

```js
import { hudHtml } from 'roamwright/runtime/visitor/hud-markup.js';
import { PAGE_ICONS } from 'roamwright/runtime/pages/page-buttons.js';

const markup = hudHtml({ buttons: [{ id: 'b-map', name: 'Map', key: 'M', icon: PAGE_ICONS.map }] });
```

## A corner that tells the keys, or a panel that explains the controls

`createKeyGuide` of `runtime/pages/key-guide.js`. The keys and the mouse, told in a corner of the page for those who have them: two columns, the keys and what they do. It brings its own style, themed through `--kg-*` custom properties, takes no clicks, and is not shown where there is only a finger.

```js
import { createControlsPanel, createKeyGuide } from 'roamwright/runtime/pages/key-guide.js';

createKeyGuide(); // the keys of `createWalkAndFly`, at the bottom left
createKeyGuide({ keys: [['Space', 'pause'], ['← · →', 'ten seconds back · on']], corner: false });
const controls = createControlsPanel({ key: 'KeyK' }); // the same in a panel, and what a finger does where there is only a finger
controls.open();
```

**Gives back:** `tell` puts other keys in its lines, as when a visitor goes from walking to a boat; hide it with `element.hidden`. **Ends:** `dispose()`. **Shown by:** [modern-town.js](../../examples/modern-town.js).

## A drawing of my own in a wiki, in an article or as a page of a tab

`figureOf` of `runtime/wiki/wiki-figure.js`. A drawing as a part of a wiki: living in the world's page, and as text in a page a build writes. It takes the names, the addresses and the faces from the wiki's own articles, so that a world writes only the links: `...treeFigure({ links })` in a list of a tab, or in a row under an article. The engine's own are made with it (`treeFigure`, `timelineFigure`, `tiesFigure`, `journeyFigure`, `chartFigure`).

```js
import { createWiki } from 'roamwright/runtime/wiki/wiki.js';
import { figureOf } from 'roamwright/runtime/wiki/wiki-figure.js';

const namesFigure = figureOf({ html: ({ nodes }) => `<p>${nodes.map(({ name }) => name).join(' · ')}</p>` }); // a drawing of one's own

createWiki({
  kinds: [{ id: 'shop', name: 'Shop', plural: 'Shops', lists: [{ id: 'row', name: 'In a row', ...namesFigure() }] }],
  articles: [{ name: 'Mill', kind: 'shop' }, { name: 'Corner Bakery', kind: 'shop' }],
}).open();
```

**Gives back:** Takes the drawing's options, or what makes them of the wiki's articles once it is drawn.

## A drawing of my own in an article, as wide as there is room

`createPageDrawing` of `runtime/pages/page-drawing.js`. An element that holds a drawing made for its width, and makes it again when that changes: what a family tree, a timeline, a chart and a drawing of one's own share. The drawing is text (`draw(width)`), so the same one can be written by a build.

```js
import { createPageDrawing } from 'roamwright/runtime/pages/page-drawing.js';

createPageDrawing({
  root: document.body,
  draw: width => `<svg viewBox="0 0 ${width} 40"><path d="M0 20H${width}" stroke="currentColor"/></svg>`,
  more: { name: 'In words', html: '<p>A line from side to side.</p>' },
});
```

## A family tree as text a build can write

`treeHtml` of `runtime/graph/tree-markup.js`. A family tree, or an organisation, as text: a box for each with a line to whoever stands under them. For a page of one's own or one made at a build; `tree.js` puts it in an element.

```js
import { treeHtml } from 'roamwright/runtime/graph/tree-markup.js';

document.body.innerHTML = treeHtml({
  nodes: [{ id: 'guild', name: 'The guild' }, { id: 'north', name: 'North yard' }, { id: 'south', name: 'South yard' }],
  links: [{ from: 'guild', says: 'runs', to: 'north' }, { from: 'guild', says: 'runs', to: 'south' }],
});
```

**Gives back:** HTML. What is wider than the page scrolls.

## A family tree, or an organisation, in an article or on a page

`createTree` of `runtime/graph/tree.js`. A family tree in an element, or an organisation, or whatever has one thing under another: couples stand side by side with their children under them, it grows down where there is room and to the side where there is not, and a mouse over somebody lights the lines to their nearest. Somebody with two families, or a tree whose branches meet again, is drawn once.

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

## A film's caption that never lies over a face

`createCaptionKeeper` of `runtime/films/caption-keeper.js`. Keeps the words under a film clear of its people's faces: it reads where the caption stands on the page, who faces the lens and what else lies over the picture, asks `createCaptionPlacer` (`runtime/films/caption-place.js`) for the place, and moves the caption there, at once at a cut and gliding within a shot.

```js
import { createCaptionKeeper } from 'roamwright/runtime/films/caption-keeper.js';

const captions = createCaptionKeeper({ caption: () => document.querySelector('#caption'), camera, people: () => [] });
captions.update(1 / 60); // each frame of a film
captions.cut(); // when its camera cuts
```

**Gives back:** `update` makes no new object.

## A film's title card, captions, curtains, player's bar and skip button over the picture

`createSceneScreen` of `runtime/films/scene-screen.js`. What stands over the picture while a scene plays: the line that says where it comes from, its card (a mark, a name and a place), the caption, the curtain its script draws and the one its player seeks behind, the player's bar and the button that leaves it. `createSceneScreen` shows, changes and hides them. A page that is there before any script has them already, as `sceneScreenHtml` and `SCENE_SCREEN_CSS` write them (`worldDocument` puts both in); on any other page the screen puts the same markup and style in itself.

```js
import { createSceneScreen } from 'roamwright/runtime/films/scene-screen.js';

const screen = createSceneScreen({ source: film => film.tale });
screen.open({ title: 'The ford at dusk', where: 'Below the mill', tale: 'The miller’s tale' });
screen.caption('Nobody had crossed since the thaw.');
screen.close();
```

**Gives back:** `part` gives the element of one of `SCENE_SCREEN_PARTS`; `caption` changes the words after a breath, if they are `stillShowing` by then, and `showCaption` at once (a seek); `afresh` stands the card there again with no caption, as at a film's start; `fade` is the curtain of the film's own script and `setCurtain` the one it is sought behind; `dispose` leaves the page as it was. **Ends:** `dispose()`.

## A graph of what is already written in a wiki

`graphOfWiki` of `runtime/graph/graph-of-wiki.js`. A wiki's articles as a graph: each article a node, each link in its text a link, so that a world which has written a wiki has its graph without writing it down again.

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

`createGraphPainter` of `runtime/graph/graph-paint.js`. Draws a graph that has been laid out on a 2D canvas: quiet links, nodes in their kind's colour and sized by how much is linked to them, and names, the most linked first, none over another. A node in focus lights itself, its links and what they lead to, and dims the rest. The canvas's context comes in as a parameter: nothing here asks for a document.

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

## A graph that visitors search and walk

`createGraphPage` of `runtime/graph/graph-page.js`. A whole page of a graph: the drawing (`graph-view.js`) with a search that forgives a slip, a choice of how far into the tale to show, a legend that turns each kind on and off, and a card for the chosen node: what it is, its own page, what others are to it, its neighbours.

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

## A key and a button for flying or walking, and for day or night

`createDaySwitch` of `runtime/visitor/visitor-switches.js`. What a visitor turns by a key or a button: flying or walking, day or night. Each knows when it may not be turned and says why in a few words, and shows on its button how it stands.

```js
import { createDaySwitch } from 'roamwright/runtime/visitor/visitor-switches.js';

const day = createDaySwitch({ hourOf: () => 0.5, turnTo: hour => console.log(hour), tell: words => console.log(words) });
day.toggle(); // Night
```

**Gives back:** `toggle` says whether it was turned; `show` brings the button to where the visitor is, each time they come to another place.

## A land raised behind the bar, with its times kept and a failure told

`createWorldStart` of `runtime/loading/world-start.js`. The start of a world whose lands are raised one to a page: the steps of the chosen land done behind the bar, each timed and the slow ones written down, a failure told, and what the visitor came for done once they are in.

```js
import { nextFrame } from 'roamwright/runtime/frames/frame-yield.js';
import { arriveBy, createWorldStart } from 'roamwright/runtime/loading/world-start.js';

const start = createWorldStart({ stepsOf: land => [['Laying the land', () => layGround(land)]], progress: bar.show, drawn: nextFrame });
if (await start.raise('north')) arriveBy({ city: ({ id }) => goTo(id) }, arrival, 'north', openingView);
start.times; // [['Laying the land', 412], …], and `ready`, the whole wait
```

**Gives back:** `raise` resolves false where the land could not be raised; the wait is told from `since` on.

## A large graph that opens at once, laid out by the build

`packGraph` of `runtime/graph/graph-pack.js`. A graph as a build writes it out and a page reads it: thousands of nodes, each with the place the build laid it out at (`layoutInput` and `layOutGraph`), and tens of thousands of links, whose few kinds, words and sources are named once each and pointed at by number. Plain data, for a module of its own that is fetched when the graph first opens. What the page shows of the kinds (names, colours) is not in it.

```js
import { createGraph } from 'roamwright/runtime/graph/graph-data.js';
import { packGraph, unpackGraph } from 'roamwright/runtime/graph/graph-pack.js';

const graph = createGraph({ nodes: [{ id: 'a' }, { id: 'b' }], links: [{ from: 'a', says: 'knows', to: 'b' }] });
const written = JSON.stringify(packGraph(graph, { x: [0, 90], y: [0, 40] }));
const { places, ...read } = unpackGraph(JSON.parse(written));
createGraph(read).links.length; // 1, and `places` is what a view takes
```

**Gives back:** What `unpackGraph` reads, fit for JSON.

## A large search index, small on its way to the visitor

`packSearchIndex` of `runtime/search/search-index-pack.js`. The index of a world's search, packed small for the way to the visitor: gathered while the world's page is built, sent as plain numbers and words, and unpacked when the search first opens. What is said often (a space, the name of a place, a sort) stands once in a table, a spot by its distance from its space's middle.

```js
import { packSearchIndex, unpackSearchIndex } from 'roamwright/runtime/search/search-index-pack.js';

const mill = { name: 'The Mill', kind: 'building', spots: [{ space: 'vale', place: 'Millbrook', x: 112, z: 40, target: 'place' }] };
const packed = packSearchIndex([mill], { originOf: () => [100, 0] }); // as the page is built; it can be written as JSON
const entries = unpackSearchIndex(packed); // on the page: what createWorldSearch takes
```

**Gives back:** Tables of the spaces (`s`), their middles (`o`), places (`p`), kinds (`k`), targets (`t`) and references (`r`), the spots (`u`) and the entries (`e`): plain data.

## A legend, a search's results or a card beside a drawing

`createGraphParts` of `runtime/graph/graph-markup.js`. The markup of a graph's page: its frame, the legend, what the search finds and the card of the chosen node, each a function from plain data to HTML in which every word is escaped. Any of them can stand on a page of one's own, and any can be replaced: the others then use the one given.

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

## A line or two from an article beside a thing or on a door

`openingWords` of `runtime/wiki/opening-words.js`. The first words of an article for a small space: the sign a visitor reads on coming into a room, a card on a map. One or two whole sentences, that name what they are of.

```js
import { openingWords } from 'roamwright/runtime/wiki/opening-words.js';

openingWords('Inside the Mill', ['# History\n\nThe [[mill|Mill]] grinds the corn of four farms. It burned down once; the wheel is new.']);
// 'The Mill grinds the corn of four farms. It burned down once; the wheel is new.'
```

## A list of a world's places, found by name, each with a way there

`createPlaceList` of `rendering/maps/map-list.js`. A map's list of places: a card for each, in groups under headings, with a way there and a way to its mark on the sheet, and a field that finds them by near spelling and half-typed words. `createWorldMap` holds one; it can stand in any panel of a page's own.

```js
import { createPlaceList } from 'roamwright/rendering/maps/map-list.js';

const element = document.body.appendChild(document.createElement('div'));
const list = createPlaceList({
  element,
  groups: () => [{ title: 'By the water', places: [{ name: 'The Old Mill', kind: 'Mill', glyph: 'landmarks', go: 'Fly here' }] }],
  onGo: place => console.log('to', place.name),
});
list.render();
```

**Gives back:** `render` writes the list anew from the top, `find` hides what does not match. **Ends:** `dispose()`.

## A list of films to watch, by their groups

`createFilmList` of `runtime/films/film-list.js`. The list of a world's films, or of whatever else is watched or gone to: filed under groups that fold away, found by any word of them, each with its place, what happens in it, and a button to watch it or go there.

```js
import { createFilmList } from 'roamwright/runtime/films/film-list.js';

const list = createFilmList({
  films: [{ id: 'race', name: 'The boat race', where: 'The harbour', group: 'Summer', text: 'Two crews and one buoy.' }],
  watch: film => console.log(film.name),
});
list.draw();
```

**Gives back:** `draw` writes the list and brings the film of now into sight, each time it opens; `say` puts a line where the count stands.

## A living sky behind the title: clouds, mountains, ships, beasts

`createTitleBackdrop` of `rendering/pages/title-backdrop.js`. The sky behind a title, painted on a canvas and alive: clouds, ships and beasts go over it, mountains and shores stand in it. What is in it is a list of rows; without one it is a clear morning over two ranges, with clouds.

```js
import { createTitleBackdrop } from 'roamwright/rendering/pages/title-backdrop.js';

const sky = createTitleBackdrop(canvas, {
  layers: [{ kind: 'sky' }, { kind: 'range', rock: '#8a7f92' }, { kind: 'shore' }, { kind: 'ships', count: 3 }, { kind: 'clouds' }],
});
sky.stop(url => (curtain.style.backgroundImage = `url(${url})`)); // its last frame stays as a picture
```

**Gives back:** `freeze`, `stop`.

## A log a visitor can send in when something went wrong

`createDiagnosticLog` of `runtime/pages/diagnostic-log.js`. A log a visitor can send in: what went wrong and when, kept in the browser between visits and never longer than a set number of lines.

```js
import { createDiagnosticLog } from 'roamwright/runtime/pages/diagnostic-log.js';

const { noteLog, readLog } = createDiagnosticLog({ storageKey: 'my-world-log' });
noteLog('warn', 'the light was slow to come');
readLog('warn'); // from this visit and those before
```

**Gives back:** `noteLog` adds an entry, `readLog(kind)` gives them all or those of one kind, `clearLog` empties the log, `save` writes it at once, `setLogPlace` takes a function that says where the visitor is, and `beforeLogRead` one that is called before the log is read.

## A map with search, legend, ways to every place and a small one in the corner

`createWorldMap` of `rendering/maps/world-map.js`. A world's map, whole: the sheet of its land that is dragged, pinched and tapped, a card for whatever was picked with a way there, a legend whose rows are switches, a list of places found by name, and a small round map in the corner that turns with the visitor. A world gives it its land, its places and its visitor.

```js
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';

const map = createWorldMap({
  land: { name: 'Low Haven', ground: (x, z) => Math.sin(x / 60) * 4 + 3, waterLevel: 0, x0: -300, z0: -300, size: 600 },
  places: [{ name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, desc: 'It grinds for the whole shore.' }],
  visitor: () => ({ x: 0, z: 0, yaw: 0 }),
  travel: ({ x, z }) => console.log('to', x, z),
});
map.update(seconds); // once a frame
```

**Gives back:** `show` picks a place on its sheet; `setDay` tells it how light the day is, 0 to 1; `opened` is called by a page that opens a frame of its own; `key` works a key pressed while it is open, for a page that hears them itself. **Ends:** `dispose()`. **Costs:** One sheet of at most 512 x 512 points, painted while loading; the small map eight times a second; the open one each frame. **Shown by:** [modern-town.js](../../examples/modern-town.js).

## A page that says it is loading, and helps itself when a script does not come

`bootScripts` of `runtime/loading/page-boot.js`. The first script of a page, written into it and run before the world's own has arrived: it shows the loading bar at once for an address inside the world or a crossing from another part of it, and a moment later on the title where the world's script is still on its way. If that script, or a part of it, does not come (a build was replaced while the page loaded, the browser held an old one that asks for parts no longer there, or there is no network), the page is loaded afresh once, past the browser's own copies; if that fails too it says so instead of waiting forever. It also starts one of the world's workers, so that its code is there when the world asks for it.

```js
import { bootScripts } from 'roamwright/runtime/loading/page-boot.js';

const { first, last } = bootScripts({ keep: 'haven', ready: 'haven', panels: ['map', 'wiki'] }); // for the head, and the end of the body
```

**Gives back:** `first` is for the page's head, `last` for the end of its body, before the world's script.

## A page with map, search, settings and controls, all at once

`createWorldPage` of `rendering/world/world-page.js`. What stands on the page of a world: its map, its search, its settings, its controls and the buttons that open them, each the engine's own unless its author says otherwise, all shut until the visitor is in.

```js
import { createWorldPage } from 'roamwright/rendering/world/world-page.js';

const page = createWorldPage({ name: 'The valley', places, roads, homes, spaces, visitor, land, sky, quality });
page.show(); // the visitor is in
page.update(1 / 60, sky.env.day); // each frame, and how light the day is
```

**Gives back:** `element`, hidden until `show()`; `map`, `search`, `settings`, `controls`, `guide` and `buttons`, null where there is none; `update(seconds)`; `dispose()`. **Ends:** `dispose()`.

## A panel over the world that opens with a key and shuts with Esc

`createPanelFrame` of `runtime/pages/panel-frame.js`. The frame a page's panels stand in: a sheet over the dimmed world with a heading and a close button, a key that opens and shuts it, Esc to put it away, one open at a time, and a layout for a phone on its side. What stands in the sheet is the caller's (`createWorldMap` puts a map there).

```js
import { createPanelFrame } from 'roamwright/runtime/pages/panel-frame.js';

const notes = createPanelFrame({ title: 'Notes', sub: 'What the ferryman said.', key: 'KeyO' });
notes.body.append('The last boat goes at dusk.');
notes.open();
```

**Gives back:** `body` is the sheet, to append to; `head` holds the heading, and what a panel wants beside it. **Ends:** `dispose()`.

## A part of the page that is fetched when it is first used

`createFetchedPart` of `runtime/loading/fetched-part.js`. A part of a page that is fetched when the visitor first asks for it: a wiki, a graph, an editor. The page's first load does not carry it.

```js
import { createFetchedPart } from 'roamwright/runtime/loading/fetched-part.js';

const wiki = createFetchedPart({ fetch: () => import('./my-wiki.js').then(({ makeWiki }) => makeWiki()) });
const openWiki = () => wiki.use(page => page.open()); // for a button
```

**Gives back:** `isHere`: whether the part has come. `use`: does something with it, at once when it is here.

## A place for each of many things, near what it is linked to

`layOutGraph` of `runtime/graph/graph-layout.js`. A force-directed layout of a graph on typed arrays: ForceAtlas2 (Jacomy, Venturini, Heymann and Bastian, 2014), with its repulsion approximated through a Barnes-Hut quadtree. Joined nodes pull together along their links, every pair pushes apart by how connected both are, and a gravity holds loose parts near the middle; each node's step shrinks as it starts to swing, so the picture settles. Seeded and run for a fixed number of steps, it lays the same graph out the same way every time.

```js
import { layOutGraph } from 'roamwright/runtime/graph/graph-layout.js';

const { x, y } = layOutGraph({ count: 3, from: [0, 1], to: [1, 2] }); // a chain of three
console.log(x[1], y[1]);
```

**Gives back:** Each node's position.

## A plain page for each article, for search engines and without WebGL

`wikiPages` of `runtime/wiki/wiki-pages.js`. A wiki as plain pages, one for each article and list: for search engines, and for whoever has no WebGL or no script. The same parts draw them as in the world, so an article reads the same in both.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';
import { wikiPages } from 'roamwright/runtime/wiki/wiki-pages.js';

const catalog = createWikiCatalog({ kinds: [{ id: 'shop', name: 'Shop' }], articles: [{ name: 'Corner Bakery', kind: 'shop', lede: 'Bread.' }] });
wikiPages({ catalog, site: 'Millbrook', base: '/town/' }).map(({ path }) => path); // ['wiki', 'wiki/shop/corner-bakery']
```

**Gives back:** `path` has no slash at either end; `canonical` is the path of the page to be found, its own or that of the one it repeats; `html` is a whole document.

## A search index gathered from the world's data, each name and each spot once

`createSearchGatherer` of `runtime/search/search-index-gather.js`. Gathers the entries of a world's search from the world's own data: one entry for a name however often it is met, and one spot for whoever stands together. For the build of a page, whose index `packSearchIndex` (`runtime/search/search-index-pack.js`) then packs.

```js
import { createSearchGatherer } from 'roamwright/runtime/search/search-index-gather.js';

const { entry, addSpot, entries } = createSearchGatherer({ placeOf: () => 'Millbrook' });
addSpot(entry('mill', 'The Mill', 'building'), { space: 'vale', x: 12, z: 40 });
addSpot(entry('ann', 'Ann', 'person', { aliases: ['the miller'] }), { space: 'vale', x: 14, z: 41, target: 'person', ref: 'ann' });
entries(); // what packSearchIndex takes
```

**Gives back:** - `entry(key, name, kind, { aliases, large, fly })`: the entry of a key, made if it is not there yet; what is said of it again is added. - `addSpot(entry, { space, x, z, place, target, ref, book, chapter }, { standing, apart })`: a spot of it. `standing` (true): it is there whenever one comes, not only in a scene; an entry's `standing` counts them. - `entries()`: what `packSearchIndex` takes. Who stands in the world is looked for where they stand; the spots of scenes are only those of a name found nowhere else.

## A search that finds a name in the world and takes the visitor there

`createWorldSearch` of `runtime/search/world-search-page.js`. A world's search, whole: a magnifying glass and a key that open a box over the world, names found by near spelling and half-typed words, the way to whatever was picked, and a line at the page's lower edge that says where one is, with "Another" for a name that stands in more places than one. A world gives it its names and its visitor.

```js
import { createWorldSearch } from 'roamwright/runtime/search/world-search-page.js';

const search = createWorldSearch({
  entries: [
    { name: 'The Old Mill', kind: 'Mill', x: 60, z: -40 },
    { name: 'Bram the ferryman', kind: 'Person', aliases: ['boatman'], spots: [{ x: 4, z: 9, place: 'The quay' }, { x: 50, z: -38, place: 'The mill' }] },
  ],
  travel: to => console.log(to.name, to.x, to.z),
});
search.open('mill');
```

**Gives back:** `box` is what `createWorldSearchBox` gave; `go` leads to an entry as if picked, or to one spot of it; `arrived` shows the line. **Ends:** `dispose()`. **Costs:** Nothing per frame; the names are put in order when it is made.

## A search that forgives a slip of the finger

`fuzzyScore` of `runtime/search/search.js`. Search by near spelling: a word with a letter wrong, missing or swapped still finds its text.

```js
import { fuzzyScore, searchWords } from 'roamwright/runtime/search/search.js';

const query = searchWords('harbor');
fuzzyScore(query, searchWords('The Old Harbour'), searchWords('Where the ships lie')); // above 0: it matches
```

**Gives back:** 0 for no match; the larger, the better.

## A search that is fetched when it is first opened, and loses no letter typed meanwhile

`createSearchDoor` of `runtime/search/search-door.js`. The way to a search that is not there yet. The page starts with this alone; the search itself, with its index, is fetched when the visitor first asks for it. What they type meanwhile is kept for it, and kept from the world's own keys.

```js
import { createSearchDoor } from 'roamwright/runtime/search/search-door.js';

const door = createSearchDoor({
  fetch: () => import('./my-search.js').then(({ makeSearch }) => makeSearch()), // gives what createWorldSearch gives
  button: document.querySelector('#search'),
});
door.open();
```

**Gives back:** `close` and `hideBanner` say whether there was anything to put away, `clear` does both. `get` fetches the search with nobody waiting for it; `search` is it once it is here.

## A small map of a place or a journey, in an article

`createPlaceMap` of `rendering/maps/place-map.js`. A small map in an article: the land round a place, or the way of a journey, with what lies there named and linked. It is a picture of the world's own land, painted once by the parts the large map is painted by, and the same stands under it in words.

```js
import { createPlaceMap } from 'roamwright/rendering/maps/place-map.js';

createPlaceMap({
  root: document.body,
  land: { ground: (x, z) => Math.sin(x / 60) * 4 + 3, waterLevel: 0, x0: -300, z0: -300, size: 600 },
  nodes: [
    { id: 'mill', name: 'The Old Mill', place: { x: 40, z: -20 } },
    { id: 'inn', name: 'The Inn', place: { x: -30, z: 35 } },
  ],
  chosen: 'mill', // the place it is of; `links: [{ from: 'inn', to: 'mill' }]` draws a journey
});
```

**Gives back:** `painted`: when the picture stands. **Costs:** One picture, painted when it is shown; the land's sheet of at most 512 x 512 points is made once for all of them. **Shown by:** [small-world-wiki.js](../../examples/small-world-wiki.js).

## A timeline of a world's events, in an article or on a page

`createTimeline` of `runtime/graph/timeline.js`. A timeline in an element: what happened, and what lasted, along the world's own years. It is drawn to scale, and one drags it, comes closer with the buttons, a pinch or Ctrl and the wheel, and leaves out a kind by its colour. On a narrow page it is a list from the first to the last.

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

## A title of the page's own markup that leads into the world

`createTitleWays` of `runtime/loading/title-ways.js`. The ways into a world from a title that stands in the page's own markup (`titleHtml`), where it is seen before any script has run: its buttons, the bar that shows the world being made once one is pressed, and the title's end. `createTitlePage` makes a title and gives it these.

```js
import { titleHtml } from 'roamwright/runtime/loading/title-markup.js';
import { createTitleWays } from 'roamwright/runtime/loading/title-ways.js';

document.body.insertAdjacentHTML('beforeend', titleHtml({ name: 'Haven', ways: [{ name: 'Enter' }] }));
const title = createTitleWays({ element: document.getElementById('title'), ways: [{ name: 'Enter', steps: [['The land', () => {}]] }] });
title.choose('Enter'); // what a click on the button does
```

**Gives back:** `choose` takes a way by its name and resolves true once the visitor is in; `offer` puts other ways in place of these; `leave` fades the title away without one. **Ends:** `dispose()`.

## A title page in the page's own markup, there before any script

`titleHtml` of `runtime/loading/title-markup.js`. The title page as text and one style: the world's name with a line over it and one under it, the parts it has in a numbered column, the ways in, its search, what is to be credited, the keys, and the bar that tells how far the world has come. A build writes it into the page, where it is seen before any script has run and read by a search engine; `createTitlePage` writes the same into a page that has none.

```js
import { titleHtml } from 'roamwright/runtime/loading/title-markup.js';

const markup = titleHtml({ name: 'Haven', sub: 'A small town by the water', ways: [{ id: 'enter', name: 'Enter' }] });
```

## A title: the first page, with the way into the world

`createTitlePage` of `runtime/loading/title-page.js`. The page a world begins on: its name, the ways into it, and the bar that shows the world being made once one is chosen. When it stands, the title fades away; when it could not be made, the title says so and offers its ways again.

```js
import { createTitlePage } from 'roamwright/runtime/loading/title-page.js';

const title = createTitlePage({
  title: 'Haven',
  sub: 'A small town by the water',
  ways: [{ name: 'Enter', steps: [['Laying the land', () => {}], ['Raising the houses', () => {}]] }],
});
title.choose('Enter'); // what a click on the button does
```

**Gives back:** As `createTitleWays` gives it: `choose` takes a way by its name and resolves true once the visitor is in; `offer` puts other ways in place of these; `leave` fades the title away without one. **Ends:** `dispose()`.

## A visitor who walks and flies, on a desk and on a phone

`createWalkAndFly` of `motion/visitor/walk-and-fly.js`. Going about a world in the first person, ready made: the player (`motion/visitor/player.js`) and the bindings (`runtime/visitor/world-controls.js`) joined, on foot or on the wing. W A S D or the arrows go, the mouse looks, Shift goes faster, F or Space twice changes between flying and walking, Space jumps or rises, Q sinks, Esc or a double click frees the mouse; on a touch screen a stick comes up under the left thumb; one button takes off and rises, another sinks and, at the ground, lands. `createKeyGuide` tells these keys on the page.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createWalkAndFly } from 'roamwright/motion/visitor/walk-and-fly.js';
import { createKeyGuide } from 'roamwright/runtime/pages/key-guide.js';

const spaces = createSpaces({ id: 'town', flyable: true, ground: (x, z) => 0, bound: 400 });
const visitor = createWalkAndFly({ camera, canvas, spaces });
createKeyGuide();
visitor.begin();
visitor.update(1 / 60); // once a frame, the seconds since the last
```

**Gives back:** `update` moves the visitor and the camera, once a frame; `begin` sets off from where the camera is, on the wing unless told `false`; `arrive` sets them down in flight before a place, facing it, over what stands in between; `where` is the visitor, or the camera while nobody goes about. **Ends:** `dispose()`. **Shown by:** [modern-town.js](../../examples/modern-town.js).

## A whole world from its data, in one call

`createWorld` of `rendering/world/world.js`. A whole world in one call: from the data of a place its land, houses, trees and people, a sky with day, night and weather, the picture, someone to walk and fly there, sound, films, the page round it, and what keeps it fast (work on workers, a quality that fits the device, programs made ready before they are seen, frames that rest while nobody looks).

```js
import { createWorld } from 'roamwright/rendering/world/world.js';

const world = await createWorld({
  name: 'The valley',
  seed: 7,
  roads: [{ name: 'The street', line: [[-50, 0], [50, 0]] }],
  houses: 10,
  people: 20,
});
world.sky.setHour(21);
```

**Gives back:** Once the world stands, whether the visitor is in or not: `renderer`, `scene`, `camera`, `worldGroup`, `canvas`, `kinds` as it was given, `spaces`, `homes`, each part by its name (null where there is none), `page`, `ground(x, z)`, `loop` and `dispose()`. **Ends:** `dispose()`. **Shown by:** [small-place/world.js](../../examples/small-place/world.js).

## A wiki of a world, whose articles know their places

`createWorldWiki` of `runtime/wiki/world-wiki.js`. A world's wiki, joined to the world: its articles know where they are by the names of the world's places and people, lead there and are found by the world's search, and the wiki itself is fetched only when somebody opens it. What it shows and how is `createWiki`'s (`runtime/wiki/wiki.js`).

```js
import { createWorldWiki } from 'roamwright/runtime/wiki/world-wiki.js';

const wiki = createWorldWiki({
  kinds: [{ id: 'place', name: 'Place', plural: 'Places' }],
  articles: [{ name: 'The Old Mill', kind: 'place', lede: 'It grinds for the whole valley.' }],
  places: [{ name: 'The Old Mill', x: 60, z: -40 }],
  travel: to => console.log(to.x, to.z),
});
wiki.has('The Old Mill'); // true, before anything is fetched
wiki.open('The Old Mill');
```

**Gives back:** `open` shows an article by its name, or the lists; `openAddress` shows what the page's address names, where it names an article. **Ends:** `dispose()`. **Costs:** Nothing until it is opened: its page and its style are fetched then.

## A wiki of a world: its people, places and things, linked both ways

`createWiki` of `runtime/wiki/wiki.js`. A wiki for a world, in one call: articles of the world's own kinds with links between them, lists, a search by near spelling, an address for each article, and a way from an article to its place. It lies over the world until it is shut.

```js
import { createWiki } from 'roamwright/runtime/wiki/wiki.js';

const wiki = createWiki({
  kinds: [{ id: 'person', name: 'Person', plural: 'People', faces: true }, { id: 'place', name: 'Place', plural: 'Places' }],
  articles: [
    { name: 'Ada Moss', kind: 'person', lede: 'Keeps the [[Mill]] turning.', facts: { Born: '1961' } },
    { name: 'Mill', kind: 'place', lede: 'By the weir.', text: 'Bought by [[Ada Moss]] in 1990.', place: { x: 40, z: -12 } },
  ],
  travel: article => console.log('to', article.place), // sets the visitor down there
});
wiki.open(); // the first list; `wiki.open('wiki/person/ada-moss')` opens an article, as the page's address `#wiki/person/ada-moss` does
```

**Shown by:** [small-world.js](../../examples/small-world.js).

## A word in the log where a broken light would draw the world black

`createLightWatch` of `rendering/light/light-watch.js`. A light left NaN draws every lit surface black, with no error of its own: this says so, once, so that a page's checks fail on it rather than ship a black world.

```js
import { createLightWatch } from 'roamwright/rendering/light/light-watch.js';

const sun = { intensity: 2 }; // or a light of Three.js
const watch = createLightWatch({ sun });
watch(); // each frame, after the lights are set
```

**Gives back:** Asked once a frame, after the lights are set.

## Buttons on the page for what the keys do

`createPageButtons` of `runtime/pages/page-buttons.js`. A column of small buttons at the page's left edge, one for each thing a key opens, so that a visitor with only fingers has them too. On a low page they shrink until all of them fit.

```js
import { PAGE_ICONS, createPageButtons } from 'roamwright/runtime/pages/page-buttons.js';

createPageButtons({ buttons: [{ name: 'Settings', icon: PAGE_ICONS.settings, press: () => {} }] });
```

**Gives back:** Hide it with `element.hidden`. **Ends:** `dispose()`.

## Esc that puts away whatever lies over the world, the topmost first

`createStepBack` of `runtime/pages/step-back.js`. What Esc does on a page with a world: whatever lies over the world goes, the topmost first, one at each press, and with nothing left the press leaves the place. A browser keeps for itself the Esc that gives a taken mouse back; that press counts too.

```js
import { createStepBack } from 'roamwright/runtime/pages/step-back.js';

const back = createStepBack({ steps: [() => false, () => true] }); // the first that says it did something ends the press
back.step();
```

**Gives back:** `step` says whether anything went; `mouseFreed` is called each time the mouse is no longer taken.

## Figures on the screen that cost the page nothing to draw

`attachPerfBoxWorker` of `rendering/measure/perf-box-worker.js`. Draws the performance box on a worker, so that measuring costs the page as little as it can.

```js
import { attachPerfBoxWorker } from 'roamwright/rendering/measure/perf-box-worker.js';

attachPerfBoxWorker({ port: self }); // the whole of the worker's module
```

## Films: the camera flies its own way while lines are read

`createWorldFilms` of `rendering/world/world-films.js`. Short films in a world: the camera flies a way of its own round a place while a few lines are read, between two dark curtains, and the visitor is then where they were. A film is data: rows for the camera and rows for the lines, and in one with people who act, who they are (`cast`), what they do (`steps`) and what they handle (`things`), all as `createFilmStage` (`rendering/films/film-stage.js`) takes it.

```js
import { createWorldFilms } from 'roamwright/rendering/world/world-films.js';

const films = createWorldFilms({
  camera,
  groundAt,
  films: [
    {
      name: 'Morning in the street',
      x: 0,
      z: 0,
      camera: [[0, -60, 14, 20, 0, 3, 0], [9, 40, 6, 12, 0, 3, 0]],
      lines: [[1, 8, 'The street wakes before the hills do.']],
    },
  ],
});
films.play('Morning in the street');
films.update(1 / 60); // each frame, after the visitor's
```

**Gives back:** `ready` is kept once the stage of those with a cast stands; `play` resolves when the film is over; `update` moves the camera and answers whether a film has it. **Ends:** `dispose()`.

## Going from one land to another, each a page of its own

`createCrossing` of `runtime/visitor/crossing.js`. Going from a page that holds one land to a page that holds another. A world too large for one page is held a land at a time: leaving for another land loads the page afresh, and a note kept for the next page says which land to raise, what to do on arriving, and what the visitor brings with them. The note stays until the visitor has arrived: a page that the browser loads again meanwhile (a phone short of memory, a picture the graphics card dropped) goes on to the same place.

```js
import { createCrossing } from 'roamwright/runtime/visitor/crossing.js';

const crossing = createCrossing({
  key: 'crossing',
  carry: () => ({ seen: 3 }),
  whereabouts: () => ({ land: 'coast' }),
  open: land => location.assign(`/${land}/`),
});
```

**Gives back:** `hold(land, arrival)`: leaves the note for this same page, which raises the land itself, should it be loaded again. `take()`: the note left for this page, with `tried`, how many pages began with it before. `arrived()`: the visitor stands in the world, and the note goes. `recall(note)`: remembers where the visitor stood on the lands they left. `stoodOn(land)`: that spot, if they have been there on this visit.

## How much memory a page holds, on it and on the graphics card

`estimateMemory` of `rendering/gpu/memory-estimate.js`. Reckons what a page holds in memory, on the page and on the graphics card, for a report from a phone that cannot be looked into.

```js
import { estimateMemory } from 'roamwright/rendering/gpu/memory-estimate.js';

const { meshes, textures, targets } = estimateMemory(scene); // bytes, in idle time
```

**Gives back:** `script`, `meshes`, `textures`, `targets`.

## Loading: the visitor sees what is being made and how far it has come

`createLoadingBar` of `runtime/loading/loading-page.js`. The bar that shows how far a long job has come: "2 of 5 · Raising the cities" over a line two fifths full. It stands wherever the page is waiting: in the title's column while that shows, in the middle of the page once it has gone, over a panel. A job that ends hands the bar on, so that a chain of loads leaves no blank screen between them and is told as one, with one count (`arrival-count.js`); a job that fails gives its place to one line that says so.

```js
import { createLoadingBar } from 'roamwright/runtime/loading/loading-page.js';

const loading = createLoadingBar();
await loading.run([
  ['Laying the land', () => new Promise(done => setTimeout(done, 20))],
  ['Raising the houses', () => {}],
]);
```

**Gives back:** `show` moves the bar to a job's step, counted from 1, with `over` over a panel that is about to open; `isLast` is the count's (`createArrivalCount`): the job that ends an arrival; `lift` puts one that is shown over the page before its column fades; `handOn` ends a job that another may follow, and `hideHanded` takes the bar away where none did; `hideOver` hides one that stands over a panel, for when that panel shuts; `run` does the steps in turn, each after its words can be seen, and hands the bar on, or says which step failed and throws its error. **Ends:** `dispose()`.

## Meeting the one who was looked for: from how far, past whom, on a roof or in the air

`standRange` of `runtime/search/search-arrival.js`. What a visitor needs at the end of a search, when the one they looked for may have moved, stands among others, sits on a roof or flies: which of several is nearest, from how far each sort of thing is seen well, who stands in the way, and where one meets a flyer. The spot itself is found by `findStandSpot`.

```js
import { othersAbout, standRange } from 'roamwright/runtime/search/search-arrival.js';
import { findStandSpot } from 'roamwright/runtime/search/world-search-spot.js';

const people = [{ x: 4, z: 9 }, { x: 5, z: 11 }];
const { minDist, maxDist, targetHeight } = standRange('ship'); // from 7 to 14 metres off, looking 3.2 metres up it
const others = othersAbout(people, people[0], 12);
findStandSpot({ target: people[0], ground: () => 0, minDist, maxDist, targetHeight, sightBlocked: others.between });
```

**Gives back:** For `findStandSpot`.

## Names on a drawing that never cover each other

`createLabelPlacer` of `runtime/graph/graph-labels.js`. Names on a drawing, placed so that none covers another, nor a mark that is kept clear: each goes to the right of its mark, else to its left, else under it, else it is left out. The most important is asked for first, and so always has its place.

```js
import { createLabelPlacer } from 'roamwright/runtime/graph/graph-labels.js';

const labels = createLabelPlacer();
labels.begin(0, 0, 640, 360, { lineHeight: 14, apart: 4 }); // what is in view, the height of a line, and the room round each name
labels.keepClear(130, 60, 6); // a mark that no name may cover
const side = labels.place(100, 50, 6, 80); // 2: the left, as the mark stands on its right
if (side) console.log(labels.left, labels.top); // 10, 43
labels.place(104, 50, 6, 200); // 0: no side of it is free
```

## Names over people and places that cost no frame when the first is seen

`namesToWarm` of `rendering/loading/name-warmup.js`. A hidden name of each kind (one that shrinks with distance, as over a person, and one that does not, as over a place), so that both of their programs and pipelines are made with the rest while a page starts, and not on the frame the first name is seen.

```js
import { namesToWarm } from 'roamwright/rendering/loading/name-warmup.js';

for (const name of namesToWarm()) scene.add(name);
```

**Gives back:** To be put where the names are drawn: never seen, marked `userData.warmWhenEmpty` for the warm-up.

## Numbers of a world side by side, as text a build can write

`chartHtml` of `runtime/graph/chart-markup.js`. Simple charts as text, of the same nodes a graph has: how much each is (bars), what each is of the whole (shares), how something went over time (lines). For a page of one's own or one made at a build; `chart.js` puts one in an element.

```js
import { chartHtml } from 'roamwright/runtime/graph/chart-markup.js';

document.body.innerHTML = chartHtml({
  nodes: [{ id: 'flour', name: 'Flour', value: 40 }, { id: 'salt', name: 'Salt', value: 12 }],
  say: value => `${value} sacks`,
});
```

**Gives back:** HTML; an empty chart where nothing has a value.

## One bar and one count over all that is done until the visitor stands where they chose to go

`createArrivalCount` of `runtime/loading/arrival-count.js`. One count for a whole arrival. Many jobs follow each other from the choice of a place to the moment the visitor stands there: a land is left, a page is loaded, the land is raised, a journey ends. Each counts its own steps from one; the visitor is told of a single row of them, "4 of 9", that only ever rises, across the load of a page and also where a page was lost and loaded again.

```js
import { createArrivalCount } from 'roamwright/runtime/loading/arrival-count.js';

const count = createArrivalCount();
count.step(1, 6, 'Crossing the sea'); // { step: 1, steps: 6, share: 0.17 }: whoever begins an arrival says how many it takes
count.step(1, 2, 'Laying the land'); // { step: 2, steps: 6, share: 0.33 }: another job, the same count
count.step(2, 2, 'Raising the town'); // step 3
count.step(1, 2, 'Going to the quay', { isLast: true }); // step 5: the last job ends the row, whatever was left out
```

**Gives back:** - `step` takes a job's own count and gives the arrival's: the step, how many there are, and how full the bar is, from 0 to 1. The same words again are the same step. Where a job needs more steps than are left, their number grows and the bar goes on from where it stands; with `isLast` the job is the arrival's last, and the count goes on to where only its steps are left. - `told` keeps the line the visitor reads, for the next page to begin with; `end` closes the count: the next step is the first of another.

## One look for everything that stands round the world

`applyPageTheme` of `runtime/pages/page-theme.js`. The look that everything round a world shares (its map, panels, title, wiki, graphs): a few colours, two typefaces, sizes and spacing. A page reads each as a custom property `--rw-<name>` with the default beside it, so that nothing has to be set, one word recolours every page, and a world's own stylesheet can set the same properties instead.

```js
import { applyPageTheme } from 'roamwright/runtime/pages/page-theme.js';

applyPageTheme(document.body, { accent: '#ffb25a', display: 'Georgia, serif' });
```

## Pages that a search engine finds and describes

`describePage` of `runtime/pages/page-head.js`. What a published page says of itself to a search engine and to whoever is sent its address: its title and description, its one address, its card with a picture, and the same facts as structured data.

```js
import { pageHead, describePage } from 'roamwright/runtime/pages/page-head.js';

pageHead({
  title: 'The Mill · Millbrook',
  description: describePage('A mill.', 'A mill. It grinds the corn of four farms.'),
  url: 'https://example.com/town/the-mill/',
  siteName: 'Millbrook',
}); // the tags for the page's <head>
```

## Places that stand only at some chapters of a story

`standsAt` of `runtime/films/story-time.js`. What of a world stands at a moment of its story. A moment is a book and a chapter of it; the free world has none, and holds the whole story at once.

```js
import { standsAt } from 'roamwright/runtime/films/story-time.js';

const inn = { from: { book: 1, chapter: 4 }, until: { book: 2, chapter: 9 } };
standsAt(inn, { book: 1, chapter: 7 }); // true
```

## Settings: a list of options that the visitor sets and the world remembers

`createSettings` of `runtime/pages/settings-panel.js`. A world's settings, whole: a panel whose rows are data. A row is a switch, a slider, a choice or a button; it asks the world what holds now and tells it what the visitor set. The rows most worlds have (the hour, whether time passes, the quality, the sound) are made by one call each.

```js
import { createSettings } from 'roamwright/runtime/pages/settings-panel.js';

let volume = 0.6;
const settings = createSettings({
  key: 'KeyO',
  rows: [
    { name: 'Sound', kind: 'slider', min: 0, max: 1, step: 0.05, get: () => volume, set: value => (volume = value) },
    { name: 'Names over places', note: 'Written over every house.', kind: 'switch', start: true, keep: 'names' },
  ],
});
settings.value('Names over places'); // true, until the visitor switches it off
```

**Gives back:** `value` and `set` go by a row's `id`, its name unless given; `sync` writes anew what the world says, for a value that changed by itself while the panel is open. **Ends:** `dispose()`.

## Several panels, of which one is open at a time

`createPanelGroup` of `runtime/pages/panel-group.js`. The panels of a page, told as rows and opened by name: one open at a time, the open one shut by asking for it again, and what a page puts away first or does as one opens said once for all of them. Each stands in the frame of `runtime/pages/panel-frame.js`, and what is in it is the caller's.

```js
import { createPanelGroup } from 'roamwright/runtime/pages/panel-group.js';

const panels = createPanelGroup({ panels: [{ id: 'notes', title: 'Notes' }, { id: 'atlas', title: 'Atlas', size: 'wide' }] });
panels.frame('notes').body.append('The last boat goes at dusk.');
panels.toggle('notes');
```

**Gives back:** `toggle` opens a panel, or shuts it where it is open; `frame` is what stands round it; `whenOpens` and `beforeAny` are for the modules that own what is in a panel, or what has to go before one opens. **Ends:** `dispose()`.

## The dates of a world that counts its own years

`createCalendar` of `runtime/graph/calendar.js`. A world's own reckoning of time: which units it has, how many of one make the next, what their parts are called, and how a date is written. It gives a timeline its marks at round dates. Without one, time is a number.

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

## The houses of a town on a map

`townPlots` of `rendering/maps/map-plots.js`. The footprints of a town's buildings for the sheet of its land (`paintLandSheet`'s `plots`), read from the parts the town was built of.

```js
import { townPlots } from 'roamwright/rendering/maps/map-plots.js';

const house = { x: 4, z: 8, sx: 9, sy: 6, sz: 7, col: [0.6, 0.5, 0.4] }; // a part of a town that createTowns built
const plots = townPlots({ items: { box: [house] } }); // for paintLandSheet
```

## The line under a person's name

`personLine` of `runtime/pages/person-line.js`. The line under a person's name, the same in the world and in its reading pages: their people, where they tell something of them, and what they do.

```js
import { personLine } from 'roamwright/runtime/pages/person-line.js';

const line = personLine({ plain: 'Human' });
line({ race: 'Human, islander', role: 'Fisher' }); // 'Islander · Fisher'
line({ race: 'Human', role: 'Miller' }); // 'Miller'
```

**Gives back:** `detail`: what follows the people: the role, or a faction in its place.

## The whole page of a world from its words, there before any script

`worldDocument` of `runtime/visitor/world-document.js`. The page of a world, whole, as text: its head, its title, what stands at the edges of the view, a scene's screen, the script that says it is loading, and the one style that dresses them. A build calls it and writes the two texts beside the world's script (`scripts/build.py` does, for the module the manifest names under `page:`), so that the title and the bar are seen before any script has run, and a search engine reads them. A world gives its words, its colours, its typefaces and its pictures.

```js
import { PAGE_ICONS } from 'roamwright/runtime/pages/page-buttons.js';
import { worldDocument } from 'roamwright/runtime/visitor/world-document.js';

const { html, css } = worldDocument({
  name: 'Haven',
  theme: { accent: '#ffb25a' },
  title: { sub: 'A small town by the water', ways: [{ id: 'enter', name: 'Enter' }] },
  hud: { buttons: [{ id: 'b-map', name: 'Map', key: 'M', icon: PAGE_ICONS.map }] },
  boot: { keep: 'haven', ready: 'haven' },
});
```

**Gives back:** `html`, `css`.

## To drag, pinch and press a drawing

`createGraphPointer` of `runtime/graph/graph-pointer.js`. The hand on a drawing: drag to move it, the wheel, a pinch or two fingers to come closer, a tap to choose, a mouse over it to light what is there. It moves a camera (`graph-camera.js`) and says what was touched; what is drawn is not its concern, so a graph, a tree, a timeline or a small map can share it.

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

`nodeAtPoint` of `runtime/graph/graph-pick.js`. Which node of a drawn graph is under the pointer.

```js
import { nodeAtPoint } from 'roamwright/runtime/graph/graph-pick.js';

const drawn = { x: [0, 40], y: [0, 0], radius: [6, 6], shown: [1, 1] };
nodeAtPoint(drawn, { x: 0, y: 0, scale: 1, fitScale: 1 }, { px: 142, py: 50, width: 200, height: 100 }); // 1
```

**Gives back:** The node's index, or -1.

## To move over a drawing and come closer to a part of it

`createGraphCamera` of `runtime/graph/graph-camera.js`. A camera over a flat drawing: where it looks, how close, a frame round some points, a zoom about the pointer, a flight between two views. It knows nothing of what is drawn, so a graph, a tree, a timeline or a small map can each stand under one.

```js
import { createGraphCamera, frameGraph, zoomGraphAt } from 'roamwright/runtime/graph/graph-camera.js';

const camera = createGraphCamera();
frameGraph(camera, { across: [0, 100], down: [0, 50], indices: [0, 1], width: 640, height: 360 });
camera.fitScale = camera.scale; // the whole of it
zoomGraphAt(camera, 2, { px: 320, py: 180, width: 640, height: 360 }); // twice as close, the middle staying where it is
```

**Gives back:** `x`, `y`, `scale`, `fitScale`.

## To say what each key does, and when

`createKeyTable` of `runtime/pages/key-table.js`. What the keys of a page do, as a table: a row for each key, with the moments in which it counts, so that a page says its keys in one place and none of them acts behind a film, a panel or a field that is written in.

```js
import { createKeyTable } from 'roamwright/runtime/pages/key-table.js';

const keys = createKeyTable({
  now: () => 'world',
  rows: [
    { key: 'KeyM', in: 'world panel', does: () => console.log('the map') },
    { key: '/', in: 'world', does: () => console.log('the search') },
  ],
});
addEventListener('keydown', keys.press);
```

**Gives back:** `press` says whether a row took the key; the browser then does nothing with it. A key held down counts once, unless its row `repeats`. Keys pressed in a field, or with Ctrl, Alt or Meta, are the field's and the browser's.

## What happened in order, or the stops of a journey, as text a build can write

`timelineListHtml` of `runtime/graph/timeline-markup.js`. A timeline and a journey as text: what happened in order, each with its date in the world's own reckoning. For a page of one's own or one made at a build; `timeline.js` draws it to scale and lets a visitor come closer.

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

## What is written of a name, what links to it and which links are dead

`createWikiCatalog` of `runtime/wiki/wiki-catalog.js`. What a wiki knows, apart from how it is drawn: its articles by kind, the links between them both ways, their search and a check that names every dead link. It works without a document: in Node, in a worker, for the static pages, for a graph.

```js
import { createWikiCatalog } from 'roamwright/runtime/wiki/wiki-catalog.js';

const catalog = createWikiCatalog({
  kinds: [{ id: 'street', name: 'Street', plural: 'Streets' }, { id: 'shop', name: 'Shop', plural: 'Shops' }],
  articles: [
    { name: 'Mill Lane', kind: 'street', lede: 'Runs down to the river.', text: 'It ends at the [[Corner Bakery|bakery]].' },
    { name: 'Corner Bakery', kind: 'shop', lede: 'Bread since 1931.', also: ['The Bakery'], facts: { Opens: '6:00' } },
  ],
});
catalog.links(catalog.find('wiki/street/mill-lane')); // the bakery
catalog.search('bakry'); // the bakery, by near spelling
catalog.check(); // [], or a line for each dead link
```

## What lies near a place, in words

`wayBetween` of `runtime/maps/near-places.js`. What lies near a place, and how far and which way it is: for a small map's words, a card, or a guide's answer. Plain numbers in, words of the world's own language out.

```js
import { nearPlaces, wayBetween } from 'roamwright/runtime/maps/near-places.js';

const quay = { id: 'quay', name: 'The Quay', place: { x: 0, z: 26 } },
  square = { id: 'square', name: 'Market Square', place: { x: 0, z: -18 } };
wayBetween(quay.place, square.place); // '44 m north'
nearPlaces({ nodes: [quay, square], at: quay.place, apart: [quay] }); // [{ node: square, at: { x: 0, z: -18 }, distance: 44 }]
```

**Gives back:** Such as `44 m north-west`.

## When things were, side by side

`layOutTimeline` of `runtime/graph/timeline-layout.js`. Where everything stands on a timeline: along it by when it was, one row under the other where two would lie on each other. What finds no room in the rows there are is a mark, until one comes closer. Plain numbers, for a drawing of one's own; `timeline.js` draws it.

```js
import { layOutTimeline } from 'roamwright/runtime/graph/timeline-layout.js';

const { items, rows } = layOutTimeline({
  nodes: [{ id: 'wall', name: 'The wall is built', at: 21, until: 26 }, { id: 'flood', name: 'The great flood', at: 24 }],
  scale: 40, // pixels to a year
});
console.log(rows, items[1].x, items[1].row);
```

**Gives back:** `items`, `rows`.

## Which part of a picture costs the most time

`leastFrame` of `rendering/measure/part-costs.js`. What each part of a drawn scene costs the frame: the frame is measured whole, then again with one part hidden at a time, and each part's figure is what the frame gains without it. The parts need not add up to the whole (what one hides, another may have covered), and a gain no larger than the smallest parts read is the measurement's own noise. For finding what to make cheaper before anything is thinned: the dearest part is seldom the one that looks busiest.

```js
import { leastFrame, partCosts } from 'roamwright/rendering/measure/part-costs.js';

const measure = leastFrame(async frames => ({ ms: 12 })); // in place of this, `bench` of `createFrameBench`
const { whole, parts } = await partCosts(scene, measure); // the dearest first, with what the frame gains without each
```

**Gives back:** Milliseconds.

## Who is linked to whom, drawn in an article or a page of one's own

`createGraphView` of `runtime/graph/graph-view.js`. A graph drawn in an element: laid out, drawn, moved by hand, a node chosen by a tap. It has no search, legend or card, so it can stand in an article, on a card or in a page of one's own; `graph-page.js` is one such page.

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

`tiesHtml` of `runtime/graph/ties-markup.js`. Who knows whom, as a drawing (SVG) and as a list: people in their groups with a line for each tie, what one is to the other written along it. Text only, for a page of one's own or one made at a build; `ties.js` puts it in an element and lays it out for the width it has.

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

`createTies` of `runtime/graph/ties.js`. Who knows whom, in an element: people in their groups with a line and a few words for each tie, laid out for the width there is, and all the ties in a list under it. For some dozens of people; a world's whole graph is `graph-page.js`.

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

`createGraph` of `runtime/graph/graph-data.js`. Things and the links between them, as one graph: people and what they are to each other, streets and what stands in them, ideas and what they come from. The same nodes and links are the data of every drawing in this folder; what is here works without a document, so a build, a worker or a test can ask it too.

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

`layOutTies` of `runtime/graph/ties-layout.js`. Who stands where in a drawing of ties: each group in a box of its own, the boxes packed to a width, and everybody in the place of their box that keeps the lines short and apart. The same data and width always give the same places. For some hundred nodes at most: a larger graph is laid out by `graph-layout.js`.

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

`layOutTree` of `runtime/graph/tree-layout.js`. Where everybody stands in a tree: a family with its couples, an organisation, whatever has one thing under another. Heads stand over the middle of what is under them, couples side by side, and what is under two heads at once has a line to each. The same data always give the same places. Plain numbers, for a drawing of one's own; `tree.js` draws it.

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
