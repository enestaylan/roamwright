---
title: A page
---

# A page

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

What stands round the world on the screen: its keys, its search, its panels.

Level 6 of 6; made of: [A world](world.md). [All needs](README.md).

## A button that leads back after a journey

`createWayBack` of `runtime/visitor/way-back.js`. Timed "way back" return offer after fast travel: remembers the visitor's prior spot, shows a temporary button when the journey moved farther than `nearDistance`, and invokes `onReturn(spot)` when clicked. Worker-safe: DOM button and timers enter via parameters.

```js
import { createWayBack } from 'roamwright/runtime/visitor/way-back.js';

const button = document.createElement('button'),
  way = createWayBack({ getButton: () => button, onReturn: spot => console.log('back to', spot.x, spot.z) });
way.offer({ land: 'haven', x: 0, z: 0 }, 'haven', 300, 400); // shown for five seconds: it was farther than 60 metres
way.trigger();
```

**Gives back:** `offer`, `hide`, `trigger`, `bind`.

## A card that says what a place is, how far off it is, and takes me there

`createPlaceCards` of `runtime/visitor/place-cards.js`. The card of a place: what it is, how far off, the way there, and more to read. A visitor who is there already is told so and offered no way: they stand where one arrives at it, or were just set down at it.

```js
import { createInfoCard } from 'roamwright/runtime/pages/info-card.js';
import { createPlaceCards } from 'roamwright/runtime/visitor/place-cards.js';

const cards = createPlaceCards({
  card: createInfoCard(),
  visitor: () => ({ space: 'haven', x: 0, z: 9 }),
  kindOf: place => (place.kind === 'mill' ? 'Mill' : 'Place'),
  travel: place => console.log('to ' + place.name),
});
cards.show({ id: 'mill', name: 'The Old Mill', kind: 'mill', desc: 'It grinds for the whole shore.', x: 40, z: -20, ax: 44, az: -12 });
// "The Old Mill · Mill · 49 paces away", with its way there
```

**Gives back:** `show` shows a place's card: `at` is where its name stands if not where it does, and `hasArrived` says that the visitor was just set down at it, whatever the distance to its middle. `arrivedAt` is the name of the place they were last set down at, until they have gone some paces: a gate can be nearer to another landmark than to the city it serves.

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

## A clear place to stand before what was looked for

`createSpotPicker` of `runtime/search/world-search-spot.js`. Non-repeating random spot picker and clear-ground stand-off viewpoint solver for world search.

```js
import { createSpotPicker, findStandSpot } from 'roamwright/runtime/search/world-search-spot.js';

const wall = (x, z, r) => Math.abs(z - 3) < r + 0.5,
  spot = findStandSpot({ target: { x: 0, z: 0 }, ground: () => 0, minDist: 4, maxDist: 8, blocked: wall });
console.log(spot.x, spot.z, spot.yaw); // dry, open, and turned to it
const picker = createSpotPicker();
console.log(picker.pick('boatman', 3).total); // 3: each once before one comes again
```

**Gives back:** `pick`, `exportState`, `importState`, `reset`.

## A compass at the head of the page, with the places near by on it

`compassStripHtml` of `runtime/visitor/compass-strip.js`. Scrolling HUD compass strip with bearing-separated landmark marks, waypoint marker, and centre-aligned active mark caption. Zero per-frame allocations once built.

```js
import { compassStripHtml } from 'roamwright/runtime/visitor/compass-strip.js';

const strip = document.createElement('div');
strip.innerHTML = compassStripHtml({ pxPerDeg: 2 }); // three turns of points and ticks; `createCompassStrip` scrolls it
```

## A compass, a scale bar or a note on a drawn map

`drawMapCompass` of `rendering/maps/map-furniture.js`. What stands at the edge of a drawn map: its compass, its scale and its notes.

```js
import { drawMapCompass } from 'roamwright/rendering/maps/map-furniture.js';

const pen = canvas.getContext('2d');
drawMapCompass(pen, 20, 20, 1);
```

## A compass, a small map, buttons and a stick at the edges of the view, there before any script

`hudHtml` of `runtime/visitor/hud-markup.js`. What a visitor has at the edges of the view while they walk or fly: the compass and the name of the place at the head, the column of buttons at the left, the small map and the quality at the right, the stick and the two buttons to rise and sink on a touched screen, the keys in a corner, the cross-hair, the waypoint, the ways out of a place and back from a journey, a short message and a box of numbers. All of it as text, for a page whose markup is there before any script, and one style.

```js
import { hudHtml } from 'roamwright/runtime/visitor/hud-markup.js';
import { PAGE_ICONS } from 'roamwright/runtime/pages/page-buttons.js';

const markup = hudHtml({ buttons: [{ id: 'b-map', name: 'Map', key: 'M', icon: PAGE_ICONS.map }] });
```

## A corner that tells the keys, or a panel that explains the controls

`createKeyGuide` of `runtime/pages/key-guide.js`. The keys and the mouse, told in a corner of the page for those who have them: two columns, the keys and what they do. Where there is only a finger it is not shown. It brings its own style, themed through `--kg-*` custom properties, and takes no clicks.

```js
import { createControlsPanel, createKeyGuide } from 'roamwright/runtime/pages/key-guide.js';

createKeyGuide(); // the keys of `createWalkAndFly`, at the bottom left
createKeyGuide({ keys: [['Space', 'pause'], ['← · →', 'ten seconds back · on']], corner: false });
const controls = createControlsPanel({ key: 'KeyK' }); // the same in a panel, and what a finger does where there is only a finger
controls.open();
```

**Gives back:** `tell` puts other keys in its lines, as when a visitor goes from walking to a boat; hide it with `element.hidden`. **Ends:** `dispose()`.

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

## A house, a camp or a bridge that stands only at some chapters of a story, with its fires, floors, walls and people

`keepToStory` of `runtime/films/story-stand.js`. What of a place comes and goes with its story. The moment a place shows is that of the film being played there, and none in the free world, which holds the whole story at once (`story-time.js`); what has an era is shown, lit, walked on and in the way only while it stands.

```js
import { keepToStory } from 'roamwright/runtime/films/story-stand.js';

const heard = { begin: [], end: [] },
  films = { onBegin: act => heard.begin.push(act), onEnd: act => heard.end.push(act) },
  bridge = { visible: true };
keepToStory({ era: { until: { book: 1, chapter: 9 } }, films, group: bridge }); // it burns in the ninth chapter
heard.begin.forEach(act => act({ id: 'the-ford', book: 1, chapter: 12 }));
console.log(bridge.visible); // false
heard.end.forEach(act => act({ id: 'the-ford' }));
console.log(bridge.visible); // true
```

## A journey that ends face to face with someone, wherever they stand

`beforeSomeone` of `runtime/visitor/before-someone.js`. A visitor taken to someone: the spot a few paces before them, and, once there, the look at them, from the air where they stand on a roof or a ledge that nobody can walk to.

```js
import { beforeSomeone, lookAtSomeone } from 'roamwright/runtime/visitor/before-someone.js';

const miller = { x: 40, z: -20, yaw: 0 }; // facing south, towards +z
beforeSomeone(miller); // { x: 40, z: -16, lookX: 40, lookZ: -20 }: where the visitor is set down, and what they look at
const eyes = { x: 40, y: 1.7, z: -16 };
lookAtSomeone(eyes, { ...miller, y: 0, height: 1.8 }, { floor: 1.7 }); // { fly: false, y: 1.7, pitch: -0.12 }
lookAtSomeone(eyes, { ...miller, y: 9, height: 1.8 }, { floor: 1.7, mayFly: true }); // y: 10.7: up at the roof they stand on
```

**Gives back:** `x`, `z`, `lookX`, `lookZ`.

## A journey that goes on after the page of another land has loaded

`createJourneyStore` of `runtime/visitor/journey.js`. Cross-land journey persistence and arrival-handler registry.

```js
import { createJourneyStore } from 'roamwright/runtime/visitor/journey.js';

const kept = new Map(),
  store = { getItem: key => kept.get(key) ?? null, setItem: (key, text) => kept.set(key, text), removeItem: key => kept.delete(key) },
  journeys = createJourneyStore({ getStorage: () => store });
journeys.onArrival('place', id => console.log('arrived at ' + id));
journeys.note({ land: 'haven', x: 40, z: -20, aim: { kind: 'place', id: 'mill' } }); // before the page is left
const journey = journeys.take('haven', 40, -20); // on the page that comes after it
if (journey?.aim) journeys.arrive(journey.aim);
```

**Gives back:** `arrive` gives back what its kind's act returned: a promise, where the place is not ready until it is kept. `isFor` says whether a journey of that aim is still on its way, so that a page fetches ahead what its end will need.

## A key and a button for flying or walking, for day or night, for the numbers, the sound and the whole screen

`createDaySwitch` of `runtime/visitor/visitor-switches.js`. What a visitor turns by a key or a button: flying or walking, day or night, the numbers, the sound, the whole screen. Each knows when it may not be turned and says why in a few words, and shows on its button how it stands.

```js
import { createDaySwitch } from 'roamwright/runtime/visitor/visitor-switches.js';

const day = createDaySwitch({ hourOf: () => 0.5, turnTo: hour => console.log(hour), tell: words => console.log(words) });
day.toggle(); // Night
```

**Gives back:** `toggle` says whether it was turned; `show` brings the button to where the visitor is, each time they come to another place.

## A land raised behind the bar, with its times kept and a failure told

`createWorldStart` of `runtime/loading/world-start.js`. The start of a world whose lands are raised one to a page: the steps of the chosen land done behind the bar, each timed and the slow ones written down, a failure told, and what the visitor came for done once they are in.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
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

## A map in a panel, panned, pinched and tapped, with a small one beside the world

`createMapPanel` of `rendering/maps/map-panel.js`. A map panel: a world sheet (an atlas of the known lands), the sheet of the land the visitor can fly, and a list of places, behind three tabs; a canvas that pans, pinches, zooms and is tapped; a card for what was picked; and the mini-map drawn while the panel is shut. The panel owns its record and its view and decides what each gesture does; the world paints its sheets, names its places and says what a pick is, through hooks.

```js
import { createMapPanel } from 'roamwright/rendering/maps/map-panel.js';

const map = createMapPanel({ worldSheet: { w: 2000, h: 1300 }, firstView: 'region' });
map.state.layers.roads = true; // its record: which sheet, where, how near, what is picked and what is shown
console.log(map.view, map.state.zoom);
```

**Gives back:** The panel: `state`, `view`, `attach`, `bind`, `setView`, `fit`, `predictWorldView`, `open`, `opened`, `update`, `tap`, `select`, `zoom`, `pan`, `resetView` and `dispose`; `showWorld(x, y, zoom)` opens the world's sheet about a point of it, and `showLand(land, place, zoom)` a land's about a place (`{ x, z, kind }`), as near as its kind is looked at unless `zoom` says. **Ends:** `dispose()`.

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

**Gives back:** `show` picks a place on its sheet; `setDay` tells it how light the day is, 0 to 1; `opened` is called by a page that opens a frame of its own; `key` works a key pressed while it is open, for a page that hears them itself. **Ends:** `dispose()`. **Costs:** One sheet of at most 512 x 512 points, painted while loading; the small map eight times a second; the open one each frame. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-1580/map.js](../../examples/istanbul-1580/map.js).

## A map's card that says what was picked and offers the way there

`pickOfPlace` of `runtime/maps/map-picks.js`. What a visitor picked on a map, as the map's card tells it: a place of a land, a mark of the sheet that shows the whole world, or a bare spot of ground; whether there is a way there, what its button says, and how near the sheet opens on it.

```js
import { leadsThere, pickOfMark, pickOfPlace, wayWords } from 'roamwright/runtime/maps/map-picks.js';

const mill = { name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, ax: 44, az: -12, desc: 'It grinds for the whole shore.' },
  picked = pickOfPlace(mill, 'haven', 'Landmark');
leadsThere(picked); // true: the place says where one arrives
wayWords(picked); // 'Travel here'
const isle = pickOfMark({ x: 310, y: 120, name: 'The Far Isle', kind: 'Island', go: 'farIsle' });
leadsThere(isle); // true: it leads to a place
```

## A map's place, zoom and layers as plain data

`createMapState` of `runtime/maps/map-state.js`. The record a map panel keeps, and the rules that move it: which view is open, where each sheet is centred and how far it is zoomed, what is picked, and which layers are shown. Plain data, so a world's tests and tools can read it.

```js
import { createMapState, panMap, showMapLayers, toggleMapLayer, zoomMap } from 'roamwright/runtime/maps/map-state.js';

const map = Object.assign(createMapState({ view: 'region', land: { id: 'haven', x0: -200, z0: -200, size: 400 } }), { w: 600, h: 400 });
showMapLayers(map, ['roads', 'cities']);
zoomMap(map, 1.6);
panMap(map, 30, 0);
console.log(map.zoom, map.cx, toggleMapLayer(map, 'roads')); // the last: false, they are hidden now
```

**Gives back:** The panel's record.

## A note of each time the world stood still, and what held it

`formatLongFrameMessage` of `runtime/frames/perf-watch.js`. Watches a world while somebody visits it and writes down when it stalled, for how long and what held it.

```js
import { createPerfWatch, formatLongFrameMessage } from 'roamwright/runtime/frames/perf-watch.js';

const watch = createPerfWatch({ noteLog: (kind, text) => console.log(kind, text) });
console.log(formatLongFrameMessage(2, 340, 'paintMap 280 ms'));
watch.stop?.();
```

## A page for each place of a world, for readers and for search engines

`placePageHtml` of `runtime/pages/place-page.js`. The pages that tell of a world's places, one for each and one for all of them: plain pages that are there at once, with a picture taken from the world, a few true words, a small map, and a way into the world at that very spot. They are what a search engine finds of a world that is otherwise one drawn page.

```js
import { placePageHtml } from 'roamwright/runtime/pages/place-page.js';

const mill = { slug: 'mill', view: 'mill', at: [40, -12], name: 'The Mill', title: 'The mill of Millbrook in 3D', description: 'A mill.', text: ['It grinds.'] };
placePageHtml({ name: 'Millbrook in 3D', places: [mill], index: { name: 'Places' } }, mill, { address: 'https://example.com/town/', box: [0, -50, 90, 40] });
```

**Gives back:** The page.

## A page of its own for every place, scene and person of a world

`createSitePages` of `runtime/wiki/site-pages.js`. Site page catalog, slugification, inter-page link graph, fast tab-title lookup, and path-to-land resolution for explorable worlds and their static-site generator.

```js
import { createSitePages } from 'roamwright/runtime/wiki/site-pages.js';

const site = createSitePages({
  site: 'Haven',
  siteTitle: 'Haven, a shore to walk',
  siteDesc: 'Ten houses and a quay.',
  getEvents: () => [],
  getCharacters: () => ({}),
  getLocations: () => [{ id: 'mill', name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, desc: 'It grinds for the whole shore.' }],
  lands: ['world'],
  defaultLand: 'world',
});
console.log(site.pageTitle('location/the-old-mill')); // 'The Old Mill · Haven'
```

## A page of text or a map that opens at once, with the world raised only when it is needed

`createPageFirst` of `runtime/loading/page-first.js`. Lets a page of text, a map or a list open at once, while the world behind it waits to be built until something asks for it.

```js
import { createPageFirst } from 'roamwright/runtime/loading/page-first.js';

const pages = createPageFirst({
  pageKinds: ['map', 'wiki'],
  raise: async (land, path) => (console.log('raising ' + land, path), true),
});
console.log(pages.isPage('map'), pages.isPage('location/mill')); // true false: the map needs no world behind it
```

**Gives back:** `isPage(path)`: the address is a page; `opens(path)`: it can be followed as things stand (a page, or any address once a land stands); `stands()`: a land has been raised; `need(land, path)`: raises `land` for `path` unless a land stands or rises, resolving true once one stands and false if the raise failed; `landRaised()`: records a land the world raised its own way (a button on its title, an address of a place), so no need raises another.

## A page that fits a phone held either way, and goes full screen

`createStageFrame` of `runtime/pages/stage-frame.js`. Responsive viewport framing for mobile and tablet worlds: landscape rotation fallback when a mobile browser cannot lock orientation, safe-area inset deduplication, visual-viewport virtual keyboard adjustment, pinch/double-tap zoom suppression, scroll preservation across turns, and fullscreen toggling. Worker-safe: all browser objects enter via parameters.

```js
import { createStageFrame } from 'roamwright/runtime/pages/stage-frame.js';

const view = { rot: false, width: 0, height: 0 }, // kept by the frame, read by whoever draws
  stage = createStageFrame({ view, isTouch: true, onResize: () => console.log(view.width, view.height) });
stage.fit(); // by itself too, whenever the window changes
stage.dispose(); // when the world is taken off the page
```

**Gives back:** `fit`, `refit`, `fullScreenElement`, `requestFullScreen`, `toggleFullScreen`, `dispose`. **Ends:** `dispose()`.

## A page that measures itself on a phone, or wherever no tool reaches

`runSelfProbe` of `rendering/measure/perf-probe.js`. Lets a page measure itself, when its address asks for it, on a device no tool can be attached to; what it finds is logged.

```js
import { runSelfProbe } from 'roamwright/rendering/measure/perf-probe.js';

let shown = 0; // counted by the page's own loop
const loop = setInterval(() => shown++, 16);
await runSelfProbe({
  query: new URLSearchParams('probe=count'), // the page's address
  state: { mode: 'play', quality: 'high' },
  getFrame: () => shown,
  post: { on: true },
  noteLog: (kind, text) => console.log(text), // "probe at high, through the passes: 60 60 60 frames shown"
  ...{ holdQuality() {}, holdPace() {} }, // keep the preset and the pace while it counts
  ...{ settleMs: 0, loopMs: 40 }, // 12 seconds, and 3, unless said
});
clearInterval(loop);
```

## A page that says it is loading, and helps itself when a script does not come

`bootScripts` of `runtime/loading/page-boot.js`. The first script of a page, written into it and run before the world's own has arrived: it shows the loading bar at once for an address inside the world or a crossing from another part of it, and a moment later on the title where the world's script is still on its way. If that script, or a part of it, does not come (a build was replaced while the page loaded, the browser held an old one that asks for parts no longer there, or there is no network), the page is loaded afresh once, past the browser's own copies; if that fails too it says so instead of waiting forever. It also starts one of the world's workers, so that its code is there when the world asks for it.

```js
import { bootScripts } from 'roamwright/runtime/loading/page-boot.js';

const { first, last } = bootScripts({ keep: 'haven', ready: 'haven', panels: ['map', 'wiki'] }); // for the head, and the end of the body
```

**Gives back:** `first` is for the page's head, `last` for the end of its body, before the world's script.

## A page with map, search, settings and controls, all at once

`createWorldPage` of `rendering/world/world-page.js`. What stands on the page of a world: the edges of the view (`world-edges.js`: the column of buttons, the compass, the name of the place, the quality, the numbers), its map, its search, its settings and its controls, each the engine's own unless its author says otherwise, all shut until the visitor is in.

```js
import { createWorldPage } from 'roamwright/rendering/world/world-page.js';

const page = createWorldPage({ name: 'The valley', camera, places, roads, homes, spaces, visitor, land, sky, quality });
page.show(); // the visitor is in
page.update(1 / 60, sky.env.day); // each frame, and how light the day is
```

**Gives back:** `element`, hidden until `show()`; `edges`, what stands round the view (`joinWorldEdges`), with `at(id)`, which finds a part of it; `keys`, all that are told, line by line; `map`, `search`, `settings`, `controls`, `guide` and `buttons`, the column, null where there is none; `mouseFreed()` for a mouse the browser gave back, which counts as Esc; `press(event)`, which says whether a key was the page's; `readOut(reading)` for the frame loop's `onReadout`; `update(seconds)`; `dispose()`. **Ends:** `dispose()`.

## A page's own errors and warnings, kept without asking anyone

`createPageLog` of `runtime/pages/page-log.js`. Hears everything that goes wrong on a page and keeps it for the visitor to send in: the console's errors and warnings, what nobody caught, and what the world notes itself.

```js
import { createPageLog } from 'roamwright/runtime/pages/page-log.js';

const log = createPageLog({ storageKey: 'haven:log' });
console.warn('the mill has no wheel'); // still told on the console, and written down
console.log(log.readLog('warn').at(-1).text); // the mill has no wheel
```

**Gives back:** What `createDiagnosticLog` gives, and `dispose()`, which gives the console back. **Ends:** `dispose()`.

## A panel over the world that opens with a key and shuts with Esc

`createPanelFrame` of `runtime/pages/panel-frame.js`. The frame a page's panels stand in: a sheet over the dimmed world with a heading and a close button, a key that opens and shuts it, Esc to put it away, one open at a time, and a layout for a phone on its side. What stands in the sheet is the caller's (`createWorldMap` puts a map there).

```js
import { createPanelFrame } from 'roamwright/runtime/pages/panel-frame.js';

const notes = createPanelFrame({ title: 'Notes', sub: 'What the ferryman said.', key: 'KeyO' });
notes.body.append('The last boat goes at dusk.');
notes.open();
```

**Gives back:** `body` is the sheet, to append to; `head` holds the heading, and what a panel wants beside it. **Ends:** `dispose()`.

## A panel that is fetched when it first opens, with the wait told and a failure too

`createFetchedPanel` of `runtime/loading/fetched-panel.js`. A panel whose contents are a part of their own (a wiki, a graph, a map, a long list), fetched when the panel first opens: the bar over it while they are on their way, a line in it where they did not come, and the drawing told too where the first one takes a moment.

```js
import { createFetchedPanel } from 'roamwright/runtime/loading/fetched-panel.js';
import { createLoadingBar } from 'roamwright/runtime/loading/loading-page.js';
import { createPanelFrame } from 'roamwright/runtime/pages/panel-frame.js';

const frame = createPanelFrame({ title: 'What happened here', onOpen: () => stories.open() }),
  stories = createFetchedPanel({
    frame,
    fetch: async () => ['The flood', 'The long night'], // a module of its own, by `import()`
    draw: list => frame.body.replaceChildren(list.join(', ')),
    bar: createLoadingBar(),
    words: { loading: 'Loading the stories', failed: 'The stories did not arrive. Close this and open it to try again.' },
  });
frame.open();
```

**Gives back:** `open` is what the panel does as it opens; `use` does something else with what stands in it, once it is here and the panel is still open; `isHere` tells whether it is.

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

`createTitleWays` of `runtime/loading/title-ways.js`. The ways into a world from a title that stands in the page's own markup (`titleHtml`), where it is seen before any script has run: its buttons, the bar that shows the world being made once one is pressed, and the title's end. `createWorldTitle` makes a title and gives it these.

```js
import { titleHtml } from 'roamwright/runtime/loading/title-markup.js';
import { createTitleWays } from 'roamwright/runtime/loading/title-ways.js';

document.body.insertAdjacentHTML('beforeend', titleHtml({ name: 'Haven', ways: [{ name: 'Enter' }] }));
const title = createTitleWays({ element: document.getElementById('title'), ways: [{ name: 'Enter', steps: [['The land', () => {}]] }] });
title.choose('Enter'); // what a click on the button does
```

**Gives back:** `choose` takes a way by its name and resolves true once the visitor is in; `offer` puts other ways in place of these; `leave` fades the title away without one. Once it is out of the page its element hears `gone`. **Ends:** `dispose()`.

## A title page in the page's own markup, there before any script

`titleHtml` of `runtime/loading/title-markup.js`. The title page as text and one style: the world's name with a line over it and one under it, the parts it has in a numbered column, the ways in, its search, what is to be credited, the keys, and the bar that tells how far the world has come. A build writes it into the page, where it is seen before any script has run and read by a search engine; `layTitle` writes the same into a page that has none.

```js
import { titleHtml } from 'roamwright/runtime/loading/title-markup.js';

const markup = titleHtml({ name: 'Haven', sub: 'A small town by the water', ways: [{ id: 'enter', name: 'Enter' }] });
```

## A title that offers several lands and brings the visitor into the one they choose

`createTitleLands` of `runtime/loading/title-lands.js`. A title that offers several lands, of which a page raises one: nothing is built until the visitor chooses, or an address or a journey from another land has chosen for them; then the land is raised behind the bar, the first view settles under the title, and the visitor is in it.

```js
import { loadingBarHtml } from 'roamwright/runtime/loading/loading-page.js';
import { createPageProgress } from 'roamwright/runtime/loading/page-progress.js';
import { createTitleLands } from 'roamwright/runtime/loading/title-lands.js';
import { titleHtml } from 'roamwright/runtime/loading/title-markup.js';

const page = { mode: 'title' },
  ways = [{ name: 'The North', value: 'north', land: 'north' }];
document.body.innerHTML = titleHtml({ name: 'Haven', ways }) + loadingBarHtml() + '<div id="hud" hidden></div>'; // or in the page's own markup
const lands = createTitleLands({
  element: document.querySelector('.tt-page'),
  hud: document.getElementById('hud'),
  page,
  ways,
  progress: createPageProgress({ element: () => document.getElementById('load') }),
  pick: ({ land }) => ({ land, arrival: { kind: 'opening' } }),
  raise: async spot => true, // the steps of the land, behind the bar
  enter: () => (page.mode = 'play'),
  arrive: ({ land }) => console.log('stands in', land),
});
lands.offer(Promise.resolve());
```

**Gives back:** `offer` offers the ways, or goes `straight` to the address; `prepared` is what every land needs. `cross` ends a journey from another land, with no title. `failed` says that a land could not be raised: the ways are offered again, or, where it was half built, the page is loaded afresh. `travel` goes to an address of a land from a page that lies over the title.

## A title that tells how the world is made and goes over into it

`createWorldTitle` of `rendering/world/world-title.js`. The title of a world that `createWorld` makes: the one its page opened on (`openTitle`), or one laid now. It tells step by step on its bar how the world is made, over its drawn background, and fades over the first finished picture by itself, or waits for the visitor to come in.

```js
import { createWorldTitle } from 'roamwright/rendering/world/world-title.js';

const title = createWorldTitle({ name: 'Haven', sub: 'A small town by the water', enter: 'Enter', go: async bar => bar.show(1, 1, 'Raising the houses') });
title.isOpen(); // true until the world stands
title.joinSearch(null); // there is none here; given that of `createWorldSearch` its button opens it over the title, and what is found there is gone to as the visitor comes in
```

**Gives back:** As `createTitleWays` gives it, and `tellKeys(rows)`, which puts the rows of the page's corner on it once the world knows them all; `joinSearch(search)`, which gives its search button the world's search (`createWorldSearch`), or takes the button away where there is none: pressed earlier it waits for it, and the title stays as long as the search is open; `over()`, for that search's own `over`.

## A tool or a journey that goes on once something else has happened

`until` of `runtime/frames/wait-until.js`. Waits until something is so, looking now and then, and no longer than it is told.

```js
import { until } from 'roamwright/runtime/frames/wait-until.js';

let isOpen = false;
setTimeout(() => (isOpen = true), 30);
await until(() => isOpen, { every: 10 }); // true, some 30 milliseconds on
await until(() => false, { every: 10, most: 50 }); // false: it never came
```

**Gives back:** Whether it was so in the end.

## A visitor set down facing what they came to see

`sceneMarkersIn` of `motion/visitor/marker-arrival.js`. Where a visitor is set down so that they face the marker of a scene to be watched near the place they go to: a space's own way in, or a place's, is kept where its marker is already in the middle of the view, and moved round it where it is not (`arriveFacingMarker` in `runtime/visitor/marker-framing.js`).

```js
import { sceneMarkersIn } from 'roamwright/motion/visitor/marker-arrival.js';

const well = { id: 'well', ground: () => 0, origin: { x: 0, z: 0 }, group: {} },
  marks = sceneMarkersIn(well, [{ space: 'well', pos: { x: 6, z: -9 } }], { spaces: { well }, where: () => null });
console.log(marks.length); // 1: where its marker stands, on the ground of that space
```

## A visitor who walks and flies, on a desk and on a phone

`createWalkAndFly` of `motion/visitor/walk-and-fly.js`. Going about a world in the first person, ready made: the player (`motion/visitor/player.js`) and the bindings (`runtime/visitor/world-controls.js`) joined, on foot or on the wing. W A S D or the arrows go, the mouse looks, Shift goes faster, F or Space twice changes between flying and walking, Space jumps or rises, Q sinks, Esc or a double click frees the mouse; on a touch screen a stick comes up under the left thumb, and two buttons rise and sink while one flies. `createKeyGuide` tells these keys on the page.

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

**Gives back:** `update` moves the visitor and the camera, once a frame; `begin` sets off from where the camera is, on the wing unless told `false`; `arrive` sets them down in flight before a place, facing it, over what stands in between; `stand` puts them on their feet at a place, `y` at their eyes; `letGo` drops every key and finger, when the page turns under them; `touch`: the stick and the buttons, for a page that puts them among its own; `where` is the visitor, or the camera while nobody goes about. **Ends:** `dispose()`.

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

**Gives back:** Once the world stands, whether the visitor is in or not: `renderer`, `scene`, `camera`, `worldGroup`, `canvas`, `kinds` as it was given, `spaces`, `homes`, each part by its name (null where there is none), `page`, `ground(x, z)`, `tellRaised(parts)`, `followLevel(parts, told, crowds)` and `crowdsAbout()` (`createWorldLevels`), `free`, what is kept free of people as it opens (`keptBefore`), `nearby`, who walks near the lens, `took`, how many milliseconds each step of making it lasted (your own `build` and the `waiting` for textures and workers among them), `loop` and `dispose()`. **Ends:** `dispose()`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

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

## A world's page on a phone, held either way

`standOnStage` of `rendering/world/world-stage.js`. The page a world has to itself, on any device: turned on its side on a phone that is held upright, clear of its notch, filling the screen when asked, and marked for the style with what it is worked by. The sizes and the pointers of a turned page are told by its view.

```js
import { standOnStage } from 'roamwright/rendering/world/world-stage.js';
import { readDevice } from 'roamwright/runtime/device/device.js';

const stage = standOnStage({ device: readDevice(), onResize: () => console.log('draw it in another size') });
console.log(stage.view.width(), stage.view.height()); // as the visitor sees it, however the phone is held
```

**Gives back:** `view`, `frame`, `dispose`. **Ends:** `dispose()`.

## A world's title and its drawn background, there before the world's script

`openTitle` of `rendering/pages/open-title.js`. The title that a world's page opens on: its words, its drawn background and the bar, there before the world's own script has come. A page calls it in a script of its own, ahead of the world's, with the data of the title; a build of the site writes that script and the words into the page itself, so that they are seen with its first bytes. `createWorld` then tells its steps on that title and fades it over the finished picture.

```js
import { openTitle } from 'roamwright/rendering/pages/open-title.js';

openTitle({
  name: 'Haven',
  sub: 'A small town by the water',
  backdrop: { layers: [{ kind: 'sky' }, { kind: 'water' }, { kind: 'skyline', of: [{ form: 'houses' }, { form: 'tower', x: 0.8 }] }] },
});
```

**Gives back:** The title.

## An arrival whose first view is whole when the dark lifts

`stageArrival` of `runtime/loading/arrival-stage.js`. Arriving in a place behind a dark curtain: everything the first view needs is built and drawn once before the curtain lifts, spread over frames so that none of them holds the page.

```js
import { stageArrival } from 'roamwright/runtime/loading/arrival-stage.js';

await stageArrival({
  prepare: [() => console.log('the near houses'), () => console.log('the ground in full')],
  place: () => console.log('the visitor stands there'),
  settleFrames: 2,
  yieldFrame: async () => {},
}); // now the curtain may lift
```

**Gives back:** Number of settle frames yielded after `place()`.

## An even rate of frames at any level of quality

`createLevelPace` of `rendering/picture/level-pace.js`. Holds an even rate on a phone that is a little short of sixty frames at its level: the world is drawn smaller inside the picture, down to the least its level allows, and where even that is uneven every other refresh is drawn.

```js
import { createLevelPace } from 'roamwright/rendering/picture/level-pace.js';

const pace = createLevelPace({ levels, fit, post, state, figures, resize, noteLog: console.log });
if (pace.frame(performance.now())) console.log('this refresh is drawn'); // asked at each refresh
pace.presetChanged(); // after each change of the level
```

**Gives back:** What `createSteadyFrames` gives. A desk and a tablet draw every refresh at their own size.

## An even rate of frames on a device that cannot always keep up

`createSteadyFrames` of `runtime/frames/steady-frames.js`. Holds an even rate of frames on a device that cannot always keep up: an even 30 looks smoother than an uneven 45.

```js
import { createSteadyFrames } from 'roamwright/runtime/frames/steady-frames.js';

let scale = 1;
const steady = createSteadyFrames({
  ownScale: () => 1,
  leastScale: () => 0.7,
  setScale: to => (scale = to), // the world is drawn smaller inside the same picture
  judged: () => true,
});
if (steady.frame(performance.now())) console.log('this refresh is drawn'); // asked at each refresh
```

**Gives back:** `pace` is its state, to read: `halved`, `scale` (0 while the preset's own).

## An open page that takes up a new build without disturbing the visitor

`extractBuildId` of `runtime/loading/build-freshness.js`. Published build freshness watcher: reads the build's id from the page, registers the service worker once settled, polls `version.json`, and renews open tabs without interrupting active exploration (renews immediately on the title screen, or on return from a long background stay; notifies once otherwise). An open page of an old build whose parts have left the site is offered the renewal at once. Worker-safe: host enters via parameters.

```js
import { extractBuildId } from 'roamwright/runtime/loading/build-freshness.js';

console.log(extractBuildId('https://haven.example/app-1a2b3c4d5e/main.js')); // '1a2b3c4d5e'
console.log(extractBuildId('http://localhost:8000/src/main.js')); // null: a page under work is not watched
```

## Coasts, mountains and woods on the sheet of a whole world

`createAtlasRelief` of `rendering/maps/map-relief.js`. Cached 2D cartographic atlas relief painter and baked terrain-sheet renderer. Builds vector relief once from pure data (`buildAtlasMarks`) and repaints an offscreen canvas whenever the map view changes, keeping coastlines, peaks, trees, dunes, and routes crisp at any zoom. Supports off-thread pre-rendering (`warm`) via a one-shot `OffscreenCanvas` Web Worker so the first map opening draws a ready `ImageBitmap` without stalling main-thread or GPU frames.

```js
import { createAtlasRelief } from 'roamwright/rendering/maps/map-relief.js';

const relief = createAtlasRelief({
  sheetWidth: 400,
  sheetHeight: 300,
  lands: () => [{ poly: [[40, 40], [300, 60], [260, 240], [60, 200]] }],
  relief: () => [{ kind: 'range', pts: [[90, 90], [200, 120]], w: 20 }],
});
console.log(typeof relief.warm); // paints it ahead, away from the page's own thread
```

**Gives back:** `getCanvas`, `getVoyages`, `getMarks`, `warm`, `clearCache`.

## Coasts, ranges and woods of a drawn map as plain points, for a worker or a test

`routeLength` of `runtime/maps/map-relief.js`. Pure cartographic relief generation and terrain-sheet pixel shading: coastline fractalisation, mountain-range peak placement, forest/dune scatter, route midpoints, and hillshaded or parchment terrain-grid colours. Worker-safe: imports nothing of Three.js or the DOM.

```js
import { buildAtlasMarks, routeLength } from 'roamwright/runtime/maps/map-relief.js';

const marks = buildAtlasMarks({
  lands: [{ poly: [[40, 40], [300, 60], [260, 240], [60, 200]] }],
  relief: [{ kind: 'range', pts: [[90, 90], [200, 120]], w: 20 }],
});
console.log(Object.keys(marks), routeLength([[0, 0], [30, 40]])); // 50
```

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
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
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

## Know how many people come to a world, and from where

`countVisits` of `runtime/pages/count-visits.js`. Counts who comes to a published page, with Google Analytics. Several worlds of one site share one measurement id: each visit says which world it was in, so that their figures stand apart in every report ("Content group").

```js
import { countVisits } from 'roamwright/runtime/pages/count-visits.js';

countVisits({ id: 'G-0000000000', origin: 'https://example.com', world: 'Millbrook' }); // the script for the page's <head>
```

**Gives back:** The `<script>` element.

## Links that open over the page that shows, with an address of their own

`openSiteLinks` of `runtime/pages/site-links.js`. Opens the links of a page to other pages of its site in place, without loading anything anew: a click on "Events" over a title opens the events there, and "back" returns to it.

```js
import { openSiteLinks } from 'roamwright/runtime/pages/site-links.js';

document.body.onclick = openSiteLinks({ base: '/haven/', isPage: path => path === 'events', open: path => console.log('opens', path) });
```

**Gives back:** For a click on whatever holds the links. One that asks for a new tab or a new window is the browser's.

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

**Gives back:** `show` moves the bar to a job's step, counted from 1, with `over` over a panel that is about to open; `isLast` is the count's (`createArrivalCount`): the job that ends an arrival; `full`, how full the bar is, for a job that knows, and `until`, how full it is at the step's end, which it nears by itself while the step runs, by the `within` milliseconds the step is thought to take; `lift` puts one that is shown over the page before its column fades; `handOn` ends a job that another may follow, and `hideHanded` takes the bar away where none did; `hideOver` hides one that stands over a panel, for when that panel shuts; `run` does the steps in turn, each after its words can be seen, and hands the bar on, or says which step failed and throws its error. **Ends:** `dispose()`.

## Long texts that are fetched after the page has shown

`holdBack` of `runtime/loading/held-back.js`. Data whose bulk is left out of a page's first scripts and fetched when it is asked for. A module of values exports the whole of its data and, beside it, a `holdBack` of what may come later: the build (`scripts/bundle.mjs`) writes the data out without those fields, puts them into a part of their own, and exports in the hold's place one that fetches the part and puts the fields back into the very objects everybody holds. Read from its source, the data is whole from the start.

```js
import { holdBack } from 'roamwright/runtime/loading/held-back.js';

const places = { mill: { name: 'The Old Mill', desc: 'It grinds for the whole shore.' } },
  texts = holdBack(places, ['*.desc']); // exported beside `places`: the build puts these fields into a part of their own
await texts.load(); // everything is there, whether it was held or not
console.log(places.mill.desc, texts.whole);
```

**Gives back:** The hold: whether everything is there, and the promise of it.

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

## Names found though they are misspelt or half typed

`createWorldSearchIndex` of `runtime/search/world-search.js`. Generic world search index and fuzzy matcher with typo, accent, and apostrophe tolerance.

```js
import { createWorldSearchIndex } from 'roamwright/runtime/search/world-search.js';

const index = createWorldSearchIndex([
  { id: 'mill', name: 'The Old Mill', kind: 'Mill', aliases: [], spots: [{ x: 40, z: -20 }] },
  { id: 'inn', name: 'The Grey Goose', kind: 'Inn', aliases: ['tavern'], spots: [{ x: 4, z: 9 }] },
]);
console.log(index.search('tavrn').matches.length + index.search('mil').matches.length);
```

**Gives back:** `entries`, `byId`, `search`.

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

## Names on a drawn map that keep clear of one another

`spacedCaps` of `rendering/maps/map-labels.js`. Collision-avoiding 2D map label placement. Offer names in descending priority order: each takes the first candidate spot clear of reserved marks and previously placed names, or is skipped (unless `must: true`, in which case it takes the least-overlapping in-bounds spot, over marks before over another name).

```js
import { createMapLabelSet, spacedCaps } from 'roamwright/rendering/maps/map-labels.js';

const names = createMapLabelSet(canvas.getContext('2d'), 600, 400, 1);
names.keep(120, 90, 8); // a mark that no name may cover
names.beside('Low Haven', 120, 90, 13, { must: true });
names.on(spacedCaps('The Downs'), 300, 200, 15); // "T H E  D O W N S"
names.flush(); // last, over all that was painted
```

## Names over people and places that cost no frame when the first is seen

`namesToWarm` of `rendering/loading/name-warmup.js`. A hidden name of each kind (one that shrinks with distance, as over a person, and one that does not, as over a place), so that both of their programs and pipelines are made with the rest while a page starts, and not on the frame the first name is seen.

```js
import { namesToWarm } from 'roamwright/rendering/loading/name-warmup.js';

for (const name of namesToWarm()) scene.add(name);
```

**Gives back:** To be put where the names are drawn: never seen, marked `userData.warmWhenEmpty` for the warm-up.

## Names over the world that keep clear of the buttons

`createHudRoom` of `runtime/pages/hud-room.js`. Periodic HUD bounding-box tracker so world-space labels, nameplates, and waypoints avoid overlapping interface chrome without forcing browser layout every frame.

```js
import { createHudRoom } from 'roamwright/runtime/pages/hud-room.js';

const room = createHudRoom({ getElement: id => document.getElementById(id), rightColumn: ['minimap', 'buttons'], readEvery: 0.5 });
console.log(Object.keys(room)); // read again now and then, not in every frame
```

**Gives back:** `room`, `read`, `update`, `overlaps`, `overlapsAll`.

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

**Gives back:** - `step` takes a job's own count and gives the arrival's: the step, how many there are, and how full the bar is, from 0 to 1. The same words again are the same step. Where a job needs more steps than are left, their number grows and the bar goes on from where it stands; with `isLast` the job is the arrival's last, and the count goes on to where only its steps are left. A job that knows how full the bar is, from 0 to 1, tells it as `full`; its words may then change within a step. - `told` keeps the line the visitor reads, for the next page to begin with; `end` closes the count: the next step is the first of another.

## One loading bar for all the jobs of an arrival

`createPageProgress` of `runtime/loading/page-progress.js`. The one loading bar of a page whose jobs follow each other, from the choice of a land to the moment the visitor stands there: whoever does a part of the way tells its own steps, and the bar counts them as one.

```js
import { createPageProgress } from 'roamwright/runtime/loading/page-progress.js';

const progress = createPageProgress({ element: () => document.getElementById('load'), key: 'haven:arrival', stepsTo: () => 6 });
progress.begin('Preparing the north', 'north'); // 1 of 6 · Preparing the north
progress.show(1, 2, 'Raising the towns'); // 2 of 6: another job, the same count
progress.handOn(); // the next job takes the bar over, with no blank between
```

**Gives back:** `show(step, steps, text, { over, isLast })` shows the bar or moves it on: the step under way, from 1, and how many the job has; `over` lays it over a panel that is about to open; `isLast` says that the visitor stands there once this job is done, and `showLast(step, steps, text)` says it for a journey or a scene made ready. `begin(text, land, { before, last })` shows the first step of a way, with all that are to come; without the two this is the last step on the page that is left, and a journey ends the way. `lift()` moves the bar out of a title that fades; `fail(text)` gives its place to a word that the job could not be done; `hide()` takes it away at once, `handOn()` ends a job that another may follow, `hideHanded()` takes it away where none did, and `hideOver()` where it stands over a panel that shuts. `waitOver(text)` gives a function that shows a wait over a panel, or hides it.

## One way for tools and tests to find a world's scenes and places

`sceneInGroup` of `runtime/pages/page-contract.js`. The small, world-neutral surface shared by a built page and Roamwright's headless tools.

```js
import { createPageContract, sceneInGroup } from 'roamwright/runtime/pages/page-contract.js';

const contract = createPageContract({
  scenes: [{ id: 'flood', space: 'haven', duration: 40, label: 'The flood', group: 'story:1' }],
  places: [{ id: 'mill', at: { x: 40, z: -20 }, label: 'The Old Mill' }],
  startScene: scene => console.log('playing ' + scene.label),
});
console.log(contract.findPlace('mill').label, sceneInGroup(contract.findScene('flood'), 'story')); // true
```

**Gives back:** Whether the scene is in the requested group.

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

## Play, pause and a scrubber under a film

`createScenePlayerBar` of `runtime/films/scene-player-bar.js`. A scene player's bar: play and pause, ten seconds back and forward, a scrubber showing the scene's length and where it stands (a click or a drag to any moment), and the time. Mouse, touch and pen through pointer events; keys through `handleKey`, which the host calls from its own key handler (Space, the left and right arrows, Home).

```js
import { createScenePlayerBar } from 'roamwright/runtime/films/scene-player-bar.js';

let second = 0,
  isPaused = false;
const bar = createScenePlayerBar({
  root: panel,
  duration: () => 90,
  time: () => second,
  paused: () => isPaused,
  onToggle: () => (isPaused = !isPaused),
  onSeek: to => (second = to),
});
bar.update(1 / 60); // each frame
```

**Gives back:** `update`, `handleKey`, `wake`, `reset`, `dispose`. **Ends:** `dispose()`. **Shown by:** [scenes.js](../../examples/scenes.js).

## Portraits for lists and cards, taken only of who is on screen

`createPortraitGallery` of `rendering/pages/portrait-gallery.js`. Portraits for the lists and cards of a page: a painted picture where there is one, else a photograph from the portrait studio, taken one at a time and only for the cards that are on screen.

```js
import { createPortraitGallery } from 'roamwright/rendering/pages/portrait-gallery.js';

const portraits = createPortraitGallery({
  renderer,
  loadFaces: async () => ({ FACES: {}, FACE_OF: {} }), // painted pictures, where there are any
  withActor: async (id, take) => take({ group: scene, height: 1.8 }), // else a figure stands for its photograph
  painted: async () => {},
});
console.log(typeof portraits);
```

**Gives back:** Whether the painted pictures are there; their fetch; the painted picture of an id as a data URL, or ''; any picture of an id, or '' when there is none or `current` says it is no longer wanted; and the watch over the elements of `body` with `data-portrait`, each replaced by its picture once seen.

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

## Short articles written as plain text, with links and headings

`parseArticle` of `runtime/pages/articles.js`. The text of an article: its sections and paragraphs, the `[[links]]` in it, and the same as plain words. What a wiki does with it is in runtime/wiki/.

```js
import { parseArticle, plainArticleParagraph } from 'roamwright/runtime/pages/articles.js';

const [{ paras }] = parseArticle('It stands on [[The Downs|the downs]].');
console.log(plainArticleParagraph(paras[0])); // 'It stands on the downs.'
```

## Sizes and pointers on a page that a phone turns on its side

`createStageView` of `runtime/pages/stage-view.js`. The page a world is drawn in, as its visitor sees it: how wide and high it is and where a finger is on it, also when it is turned on its side on a phone that is held upright (`createStageFrame`). Whatever asks for a size, a pointer or an element's box asks here, and never the browser.

```js
import { readDevice } from 'roamwright/runtime/device/device.js';
import { createStageFrame } from 'roamwright/runtime/pages/stage-frame.js';
import { createStageView } from 'roamwright/runtime/pages/stage-view.js';

const stage = createStageView(),
  { kind, touch } = readDevice(),
  frame = createStageFrame({ view: stage.view, isPhone: kind === 'phone', isTouch: touch });
canvas.addEventListener('pointerdown', event => console.log(stage.pointOf(event), 'of', stage.width(), stage.height()));
```

**Gives back:** All in the page's own pixels. `view`: what `createStageFrame` keeps; `pointOf`: where a pointer is, from the page's left and top; `rectOf`: an element's box.

## Slow sums kept in the browser between visits

`createGridCache` of `runtime/workers/grid-cache.js`. Keeps grids of numbers that take long to work out (heights, wear, shade) in the browser between visits, and throws them away when the code that made them changes.

```js
import { createGridCache } from 'roamwright/runtime/workers/grid-cache.js';

const grids = createGridCache({ database: 'haven', store: 'grids', revisions: { heights: 'a1' }, hintPrefix: 'haven:grid:' });
console.log(grids.hasKept('heights')); // false on a first visit: work them out, then `keep` them
```

**Gives back:** `hasKept(name)` answers at once; `takeKept(name, arrays)` fills the arrays and tells whether it could; `keep` stores them. None of them throws where the browser refuses storage.

## Small birds and people that see the visitor as a bird of prey

`birdIn` of `rendering/world/world-flyer.js`. The bird a world's visitor is while they fly: its call is heard in the world's own sound, and whoever is near sees it.

```js
import { birdIn, flyerIn } from 'roamwright/rendering/world/world-flyer.js';

const world = { sound: null, bird: null, visitor: null };
birdIn(world, about => about, { parent: 'group' })({ input: { fly: true } }).parent; // 'group': what `createVisitorBird` would be given
flyerIn(world); // null: nobody flies
```

**Gives back:** The `bird` of `createWalkAndFly`. **Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js), [istanbul-today/life.js](../../examples/istanbul-today/life.js).

## Something that the next page of the tab, or this one loaded again, still knows

`createTabNote` of `runtime/pages/tab-note.js`. One thing a page keeps for its tab: for the page that comes after it, or for itself when it is loaded again. It is gone with the tab, and a browser that refuses storage only means that nothing was kept.

```js
import { createTabNote } from 'roamwright/runtime/pages/tab-note.js';

const kept = new Map(),
  store = { getItem: key => kept.get(key) ?? null, setItem: (key, text) => kept.set(key, text), removeItem: key => kept.delete(key) },
  sought = createTabNote({ key: 'haven:sought', getStorage: () => store });
sought.keep({ name: 'the mill', room: 'loft' }); // before the page is left
console.log(sought.take(({ room }) => room === 'cellar')); // null: it is for another room, and stays
console.log(sought.take(({ room }) => room === 'loft').name, sought.read()); // the mill null
```

**Gives back:** `keep` keeps what JSON can write, in the stead of what was there; `read` gives it and leaves it; `take` gives it and forgets it, but leaves what is not meant for the asker; `drop` forgets it.

## The browser's Back closing a panel instead of leaving the world

`createPanelHistory` of `runtime/pages/panel-history.js`. The steps of browser history a panel over a running world takes, for a router that writes one address at a time (`createUrlRouter`): opening a panel is a step, so the browser's Back closes it instead of leaving the site; closing it by its own button takes that step back, so opening and closing leaves no dead steps behind; and the place under the open panel is kept for the tab, so a page reloaded with the panel open can return to it. It is kept in session storage and not in the step's own state: a server that answers a panel's address with a redirect (a folder's missing slash, a page served for every address) makes the browser drop that state on a reload. Worker-safe: the host enters via parameters.

```js
import { createPanelHistory } from 'roamwright/runtime/pages/panel-history.js';

let open = null;
const steps = createPanelHistory({ getPanel: () => open, inWorld: () => true, shownPath: () => 'location/mill' });
open = 'wiki';
console.log(steps.next().push); // true: the panel is a step of its own
```

**Gives back:** `next(stepped)` answers the router's `consumeHistoryMode`: a new step when a panel has opened over the world or the open one turned a page (`stepped`); it also takes back a closed panel's steps. The state it records is `{ over, steps, page }`: the path under the panel, how many steps the panel has taken, and whether this one is a page turned within it. `moved()`: the browser went back or forward by itself and the panels were set to match, so nothing is a new step.

## The compass, the name of the place, the quality, the numbers and a message round the view of a world

`layWorldEdges` of `rendering/world/world-edges.js`. What stands at the edges of the view of every world: the compass and the name of the place at its head, the column of buttons at its left, the small map and the quality at its right with the box of numbers under them, the stick and the buttons to rise and sink by, the keys in a corner, and a short message at its foot. The markup and the style are `runtime/visitor/hud-markup.js`; this joins them to a world.

```js
import { joinWorldEdges, layWorldEdges } from 'roamwright/rendering/world/world-edges.js';
import { hudButtons } from 'roamwright/runtime/visitor/hud-buttons.js';

const edges = layWorldEdges({ doc: document, mount: document.body, buttons: hudButtons({ has: ['map', 'fly', 'metrics'] }) });
edges.at('b-map').addEventListener('click', () => map.toggle());
const live = joinWorldEdges(edges, { spaces, camera, places, visitor, sky, quality });
live.update(1 / 60); // each frame
live.say('The last boat goes at dusk.');
```

**Gives back:** `at` finds a part by its id, as the head of `hud-markup.js` names them. **Ends:** `dispose()`.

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

## The files of a part fetched side by side, before it asks for them

`createModulePreloader` of `runtime/loading/module-preload.js`. Tells the browser which modules a part of the page will want, so that they load side by side and not one after another.

```js
import { createModulePreloader } from 'roamwright/runtime/loading/module-preload.js';

const preload = createModulePreloader('https://haven.example/app/main.js');
preload(['./map.js', './map-sheets.js']); // once: asked for again, nothing is added
```

**Gives back:** Asks for the files; one asked for before is not asked for again.

## The frame rate and what it costs, in a corner of the page

`createPerfBox` of `rendering/measure/perf-box.js`. A small box in the corner of the page with the frame rate and what it costs.

```js
import { createPerfBox } from 'roamwright/rendering/measure/perf-box.js';

const box = createPerfBox({
  canvas: () => document.createElement('canvas'),
  textElement: () => document.body.appendChild(document.createElement('pre')),
  workerUrl: () => null, // without a worker it writes the lines itself
  measureMemory: () => null,
});
console.log(typeof box);
```

**Gives back:** `show`, `dispose`. **Ends:** `dispose()`.

## The hour, the line that says where one is, and a passing message

`formatDayClock` of `runtime/pages/hud-frame.js`. Generic HUD frame controller: periodic whereabouts readout refresh, auto-expiring toast banner, and 24-hour day-clock formatting. Zero per-frame allocations. The card of who or what was pressed is `runtime/pages/info-card.js`.

```js
import { createHudFrame, formatDayClock } from 'roamwright/runtime/pages/hud-frame.js';

const line = document.createElement('p'),
  hud = createHudFrame({
    getLocName: () => line,
    getLocWay: () => line,
    getToast: () => line,
    readWhereabouts: () => null,
  });
hud.toast('The last boat goes at dusk.', 3);
hud.update(1 / 60); // each frame
console.log(formatDayClock(0.75)); // '18:00'
```

**Gives back:** Zero-padded 24-hour clock string (e.g. `'09:30'`).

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

## The names of a small world's places over their roofs

`createWorldNames` of `rendering/world/world-names.js`. The names of a world's places, written over them as the visitor goes about: each stands above its own roof, is read from as far off as the thing is tall, and goes when nothing of the place itself can be seen or one stands on it; under a roof any wall between hides it. They keep clear of one another and of the page's small map and keys. `createWorld` makes them of its `places`; `names: false` leaves them out.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createWorldNames } from 'roamwright/rendering/world/world-names.js';

const names = createWorldNames({
  renderer,
  camera,
  canvas,
  spaces: createSpaces({ id: 'square', flyable: true, ground: (x, z) => 0, bound: 200 }),
  places: [{ name: 'The clock tower', x: 12, z: -40, h: 34 }],
});
names.update(1 / 60); // each frame
```

**Gives back:** `names` is what `createPlaceNames` gave; `shown`, those that are read just now. **Ends:** `dispose()`.

## The names of places over the world, clear of the page and of one another

`createPlaceNames` of `rendering/marks/place-names.js`. Floating 3D world-space place-name sprites with staggered canvas creation and next-frame GPU texture upload (preventing first-frame hitches), priority + distance sorting with zero per-frame allocations, HUD-margin and other-label avoidance, terrain/skyline occlusion, and smooth opacity fading.

```js
import { createPlaceNames } from 'roamwright/rendering/marks/place-names.js';

const names = createPlaceNames({
  camera,
  renderer,
  getLocations: () => [{ id: 'mill', name: 'The Old Mill', kind: 'landmark', x: 40, z: -20 }],
  getSpace: () => spaces.space,
  getSpaces: () => spaces.spaces,
  isBuilt: () => true,
  isShown: () => true,
  getViewport: () => ({ width: 1280, height: 720 }),
  getHudBounds: () => ({ top: 60, rightLeft: 1200, rightBottom: 300 }),
});
console.log(names.pending()); // names still to be drawn, one in a frame
```

**Gives back:** `tags`, `update`, `pending`, `refresh`, `releaseSpace`, `dispose`. **Ends:** `dispose()`.

## The same buttons at the left of every world

`hudButtons` of `runtime/visitor/hud-buttons.js`. The column of buttons at the left of the view, the same in every world: each with its sign, its key and its words, in one order. A world names those it has something for.

```js
import { hudButtons } from 'roamwright/runtime/visitor/hud-buttons.js';

hudButtons({ has: ['map', 'search', 'settings', 'fly'] }).map(row => row.id); // ['b-map', 'b-search', 'b-settings', 'b-fly']
hudButtons({ has: ['wiki'], names: { wiki: 'Wiki: the people of the town' } })[0].name;
```

**Gives back:** Each with its element's `id`: `b-` before its name, `b-own-1` and on for the world's own without one.

## The sheet of a whole world, with its places to tap and the names in their order

`atlasMark` of `rendering/maps/map-world-sheet.js`. The sheet of a whole world: painted ground under it, the lands that can be flown framed on it as one shape, routes, places' marks with something to tap on each, the visitor, and the names, the weightiest first and each lesser kind from its own zoom. What the marks and names are is the world's own: they are given as lists.

```js
import { atlasMark } from 'roamwright/rendering/maps/map-world-sheet.js';

const row = { x: 310, y: 120, desc: 'Three days by boat.', go: 'farIsle' }, // of the world's atlas
  mark = atlasMark(row, { name: 'The Far Isle', kind: 'Island' }, { glyph: 'cities', room: 6, reach: 11 });
console.log(mark.at.go, mark.reach); // what a tap on it tells, and how near the tap must be
```

## The sheet of one land: its ground, roads, houses, places and people, at any zoom

`lineMissesView` of `rendering/maps/map-land-sheet.js`. The sheet of a land that can be flown: painted from its baked ground, with its rivers and roads, the footprints of its buildings, what a world built on it, its places, its scene marks gathered where they crowd, the people in it, and the visitor. The mini-map is the same sheet, close in and bare.

```js
import { lineMissesView } from 'roamwright/rendering/maps/map-land-sheet.js';

const view = { x0: 0, z0: 0, k: 2, w: 600, h: 400 }; // its corner in metres, pixels to a metre, and its size
console.log(lineMissesView(view, [900, 900, 950, 990], 4)); // true: a road out there paints nothing on it
```

## The signs and letters of a drawn map

`drawPeak` of `rendering/maps/map-glyphs.js`. Cartographic 2D canvas glyphs and lettering shared by world sheets, land sheets, mini-maps, legends, and gazetteers. The compass, the scale and the notes are in map-furniture.js.

```js
import { drawMapGlyph, drawMapLabel, drawPeak } from 'roamwright/rendering/maps/map-glyphs.js';

const pen = canvas.getContext('2d');
drawPeak(pen, 80, 60, 14);
drawMapGlyph(pen, 'cities', 120, 90, 1.2);
drawMapLabel(pen, 'Low Haven', 120, 108, 13, { italic: true });
```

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

## To show the level of quality that is drawn, and whether it follows the device

`createQualityLines` of `runtime/visitor/quality-lines.js`. The two lines at the edge of the view that tell the quality: the level that is drawn, and which of the two is on, Automatic or a level chosen by hand.

```js
import { layWorldEdges } from 'roamwright/rendering/world/world-edges.js';
import { createQualityLines } from 'roamwright/runtime/visitor/quality-lines.js';

const { at } = layWorldEdges({ doc: document, mount: document.body, buttons: [] }), // or the ids of your own page
  quality = { chosenQuality: () => null, recommendedQuality: () => 'high', suggestedQuality: () => 'medium' }; // `createQualityFit` has them
const write = createQualityLines({ at, quality });
write('medium'); // Quality: Medium / Automatic
```

**Gives back:** Writes them for the level that is drawn: Low, Medium, High or Ultra by its name.

## To tell what a thing is when one taps it or looks at it

`createWorldTells` of `rendering/world/world-tells.js`. Says what a thing of a world is when the visitor taps it, or stands and looks at it for a moment, in a card that goes again by itself. It finds what is there by the ray from the eye to the first ground or wall, so that nothing behind a house is told of. `createWorld` makes one of `tells: true`, or of the options below.

```js
import { createWorldTells } from 'roamwright/rendering/world/world-tells.js';

const tells = createWorldTells({
  camera,
  canvas,
  groundAt: (x, z) => 0,
  places: [{ name: 'The fountain', x: 0, z: 12, reach: 5, desc: 'It has run since the square was paved.' }],
  whatAt: ({ y, on }) => (on === 'solid' && y > 20 ? { name: 'The old tower', text: 'Its bell strikes the quarters.' } : null),
});
tells.update(1 / 60); // each frame; `tells.at(640, 360)` finds what is told of a point of the canvas
```

**Gives back:** `at` finds what is under a point of the canvas, CSS pixels from its left and top; `tap` shows it too, or puts the card away where there is nothing. **Ends:** `dispose()`.

## Walls, quays, bridges and streets on a land's sheet

`roadHeadingNear` of `rendering/maps/map-works.js`. What was built on a land, drawn on its sheet: walls and towers, gates, quays, piers and moles, bridges and fords, the stepped walls of a city's tiers, streets, and an arc of storm walling a land in. A world gathers these from what its builders made (so the map and the world agree) and hands them in as a record.

```js
import { roadHeadingNear } from 'roamwright/rendering/maps/map-works.js';

const roads = [{ fine: [[0, 0], [10, 0], [20, 0], [30, 5]] }];
console.log(roadHeadingNear(roads, 10, 2)); // the way the road runs there, for a ford or a bridge drawn over it
```

**Gives back:** `dx`.

## What a bare spot of a map is, told by the place it lies near

`isOnLand` of `runtime/maps/map-spot.js`. Pure map coordinate containment, atlas-to-land lookup, and nearest-place spot descriptions.

```js
import { describeMapSpot, isOnLand } from 'roamwright/runtime/maps/map-spot.js';

const haven = { id: 'haven', name: 'The Haven', x0: -200, z0: -200, size: 400 },
  spot = describeMapSpot({ land: haven, x: 60, z: 0, namedPlaces: [{ name: 'Low Haven', x: 0, z: 0 }] });
console.log(isOnLand(haven, 60, 0), spot.where); // true, and which way from Low Haven it lies
```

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

## What went wrong on a visitor's device, kept to be read later

`createDiagnosticLog` of `runtime/pages/diagnostic-log.js`. A log a visitor can send in: what went wrong and when, kept in the browser between visits and never longer than a set number of lines.

```js
import { createDiagnosticLog } from 'roamwright/runtime/pages/diagnostic-log.js';

const log = createDiagnosticLog({ storageKey: 'haven:log' });
log.noteLog('error', 'the mill could not be raised');
console.log(log.readLog('error').length); // kept over the next visits too
```

**Gives back:** `noteLog` adds an entry, `readLog(kind)` gives them all or those of one kind, `clearLog` empties the log, `save` writes it at once, `setLogPlace` takes a function that says where the visitor is, and `beforeLogRead` one that is called before the log is read.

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

## Where the visitor is, in words

`bearingOf` of `runtime/maps/whereabouts.js`. Pure geographic whereabouts calculation: compass bearings, human-readable distance rounding, place-of-note resolution within cities, districts, landmarks, and regions, and directional descriptions ("340 m north-east of …"). Zero per-frame allocations. Worker-safe.

```js
import { bearingOf, distanceText, inSentence, roundedDistance } from 'roamwright/runtime/maps/whereabouts.js';

console.log(bearingOf(10, 0), distanceText(roundedDistance(343)), inSentence('The Old Mill')); // 90 '340 m' 'the Old Mill'
```

**Gives back:** Bearing in degrees `[0, 360)`.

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

## Who or what a visitor pressed in the world

`createScreenPicker` of `rendering/marks/screen-pick.js`. What a tap on the world meets: the nearest person whose figure is under it, else the name of a place in the air, else nothing. It goes by where each stands on the screen, so that a figure of a few pixels can still be pressed; nothing is made for a tap.

```js
import * as THREE from 'three';
import { createScreenPicker } from 'roamwright/rendering/marks/screen-pick.js';

const tap = createScreenPicker({
  camera: new THREE.PerspectiveCamera(60, 16 / 9),
  view: () => ({ width: 1280, height: 720 }),
  actors: () => [{ name: 'Old Peer', x: 0, y: 0, z: -9, dist: 9, height: 1.8, group: { visible: true } }],
  onActor: ({ name }) => console.log(name),
  onNothing: () => console.log('nobody'),
});
tap(640, 360); // "Old Peer"
tap(5, 5); // "nobody"
```

**Gives back:** Takes the tap, from the stage's left and top, and gives what it met.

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
