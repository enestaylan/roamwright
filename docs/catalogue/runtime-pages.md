---
title: runtime/pages
---

# runtime/pages

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/pages/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A card that says who or what I pressed

`createInfoCard` of `runtime/pages/info-card.js` ([A page](page.md)). The card that says who or what a visitor has pressed: a name, a line under it, a tag in a colour, a portrait that may come later, some words, and buttons (go there, read on). It goes by itself after a while.

```js
import { createInfoCard } from 'roamwright/runtime/pages/info-card.js';

const card = createInfoCard();
card.show({ of: 'miller', name: 'Old Peer', sub: 'The miller', tag: { text: 'Millfolk', color: '#d9a441' }, text: 'He sleeps by day.' });
card.update(1 / 60); // each frame
```

**Gives back:** `show` takes `name`, and if there are any `sub`, `tag: { text, color }` (a `text` that is a function is asked again while the card is up: how far off it is, whether one is there), `text`, `face` (a picture's address, or a function that finds one: `(isStillShown) => Promise<string | null>`), `acts` (what each button does; one that does nothing is not shown), `seconds`, and `of`, whatever says whose card it is. `of()` gives that back while the card is up; `act` presses a button, and says whether it was there to press. **Ends:** `dispose()`.

## A corner that tells the keys, or a panel that explains the controls

`createKeyGuide` of `runtime/pages/key-guide.js` ([A page](page.md)). The keys and the mouse, told in a corner of the page for those who have them: two columns, the keys and what they do. Where there is only a finger it is not shown. It brings its own style, themed through `--kg-*` custom properties, and takes no clicks.

```js
import { createControlsPanel, createKeyGuide } from 'roamwright/runtime/pages/key-guide.js';

createKeyGuide(); // the keys of `createWalkAndFly`, at the bottom left
createKeyGuide({ keys: [['Space', 'pause'], ['← · →', 'ten seconds back · on']], corner: false });
const controls = createControlsPanel({ key: 'KeyK' }); // the same in a panel, and what a finger does where there is only a finger
controls.open();
```

**Gives back:** `tell` puts other keys in its lines, as when a visitor goes from walking to a boat; hide it with `element.hidden`. **Ends:** `dispose()`.

## A drawing of my own in an article, as wide as there is room

`createPageDrawing` of `runtime/pages/page-drawing.js` ([A page](page.md)). An element that holds a drawing made for its width, and makes it again when that changes: what a family tree, a timeline, a chart and a drawing of one's own share. The drawing is text (`draw(width)`), so the same one can be written by a build.

```js
import { createPageDrawing } from 'roamwright/runtime/pages/page-drawing.js';

createPageDrawing({
  root: document.body,
  draw: width => `<svg viewBox="0 0 ${width} 40"><path d="M0 20H${width}" stroke="currentColor"/></svg>`,
  more: { name: 'In words', html: '<p>A line from side to side.</p>' },
});
```

## A legend for a chart or a family tree in a page

`legendHtml` of `runtime/pages/page-drawing-markup.js` ([A page](page.md)). What drawings in a page have in common, as text: a legend, and the same in words folded under them. Shared by family trees, timelines and charts; for a page a build writes, or a drawing of one's own.

```js
import { legendHtml } from 'roamwright/runtime/pages/page-drawing-markup.js';

const html = legendHtml([{ name: 'Nobles', color: '#a04030' }, { name: 'Traders', color: '#3060a0' }]);
```

**Gives back:** '' for less than two: the drawing's own name says what one is.

## A name with brackets or an ampersand in it put safely into a page

`escapeHtml` of `runtime/pages/html-text.js` ([Matter and motion](matter.md)). Text made safe to stand in HTML, for every page that is put together as a string (a wiki, a graph's card, a static page), so that a name with a sign in it neither breaks the page nor runs as code.

```js
import { escapeHtml } from 'roamwright/runtime/pages/html-text.js';

const safe = escapeHtml('Salt & Rope <inn>');
```

## A page for each place of a world, for readers and for search engines

`placePage` of `runtime/pages/place-page.js` ([A page](page.md)). What the pages that tell of a world's places say. Each place has the world itself for a page (`location/<its name>/`), opened there, with its words on the title and in its head: they are what a search engine finds of a world that is otherwise one drawn page. One plain page more shows them all, on a map and as a list.

```js
import { placePage } from 'roamwright/runtime/pages/place-page.js';

const mill = { slug: 'the-mill', name: 'The mill', x: 40, z: -12, desc: 'It grinds.' };
placePage({ name: 'Millbrook in 3D', places: [mill] }, mill, { address: 'https://example.com/town/' }).title; // 'The mill · Millbrook in 3D'
```

**Gives back:** `head`, the tags of its head, and `card`, the words for the title.

## A page that fits a phone held either way, and goes full screen

`createStageFrame` of `runtime/pages/stage-frame.js` ([A page](page.md)). Responsive viewport framing for mobile and tablet worlds: landscape rotation fallback when a mobile browser cannot lock orientation, safe-area inset deduplication, visual-viewport virtual keyboard adjustment, pinch/double-tap zoom suppression, scroll preservation across turns, and fullscreen toggling. Worker-safe: all browser objects enter via parameters.

```js
import { createStageFrame } from 'roamwright/runtime/pages/stage-frame.js';

const view = { rot: false, width: 0, height: 0 }, // kept by the frame, read by whoever draws
  stage = createStageFrame({ view, isTouch: true, onResize: () => console.log(view.width, view.height) });
stage.fit(); // by itself too, whenever the window changes
stage.dispose(); // when the world is taken off the page
```

**Gives back:** `fit`, `refit`, `fullScreenElement`, `requestFullScreen`, `toggleFullScreen`, `dispose`. **Ends:** `dispose()`.

## A page that the picture fills, with nothing that scrolls

`PAGE_BUTTON_CSS` of `runtime/pages/page-base.js` ([A page](page.md)). The ground every page round a world stands on: the picture fills it, nothing scrolls or zooms, lengths are measured from the page and not from the screen (`cqw`, `cqh`), so that a page turned on its side for a phone keeps its layout, and the edges a notch or a bar takes are told as `--st`, `--sr`, `--sb` and `--sl`. The classes of the body it answers to (`turned`, `framed`, `side-clear`) are those of `createStageFrame`.

```js
import { PAGE_BASE_CSS, PAGE_BUTTON_CSS } from 'roamwright/runtime/pages/page-base.js';

const style = document.createElement('style');
style.textContent = PAGE_BASE_CSS + PAGE_BUTTON_CSS;
```

## A page's own errors and warnings, kept without asking anyone

`createPageLog` of `runtime/pages/page-log.js` ([A page](page.md)). Hears everything that goes wrong on a page and keeps it for the visitor to send in: the console's errors and warnings, what nobody caught, and what the world notes itself.

```js
import { createPageLog } from 'roamwright/runtime/pages/page-log.js';

const log = createPageLog({ storageKey: 'haven:log' });
console.warn('the mill has no wheel'); // still told on the console, and written down
console.log(log.readLog('warn').at(-1).text); // the mill has no wheel
```

**Gives back:** What `createDiagnosticLog` gives, and `dispose()`, which gives the console back. **Ends:** `dispose()`.

## A panel over the world that opens with a key and shuts with Esc

`createPanelFrame` of `runtime/pages/panel-frame.js` ([A page](page.md)). The frame a page's panels stand in: a sheet over the dimmed world with a heading and a close button, a key that opens and shuts it, Esc to put it away, one open at a time, and a layout for a phone on its side. What stands in the sheet is the caller's (`createWorldMap` puts a map there).

```js
import { createPanelFrame } from 'roamwright/runtime/pages/panel-frame.js';

const notes = createPanelFrame({ title: 'Notes', sub: 'What the ferryman said.', key: 'KeyO' });
notes.body.append('The last boat goes at dusk.');
notes.open();
```

**Gives back:** `body` is the sheet, to append to; `head` holds the heading, and what a panel wants beside it. **Ends:** `dispose()`.

## A picture on the browser's tab for a page or a world

`tabIcon` of `runtime/pages/tab-icon.js` ([Parts](part.md)). The small picture on a page's tab: drawn, and written into the page as a data address, so that a browser asks the server for none.

```js
import { tabIconLink, tabIcon } from 'roamwright/runtime/pages/tab-icon.js';

const link = tabIconLink(tabIcon('tower', { ground: '#1d3b4f', ink: '#ffd577' })); // for a page's head
```

## Addresses of a world's own beside its places: scenes, panels, articles, and the old ones that lead on

`createAddressKinds` of `runtime/pages/address-kinds.js` ([A page](page.md)). What the addresses of a world mean, each kind told in a few words: what one names, what opens it, whether one comes to it through the dark and where it sets the visitor down. `scene/the-last-bell` is of the kind `scene`. An old address is read as the one it leads to now, and one that names nothing says so in the way of its kind, before a land is raised for it. Worker-safe.

```js
import { createAddressKinds } from 'roamwright/runtime/pages/address-kinds.js';

const scenes = [{ id: 'bell', title: 'The last bell' }];
const kinds = createAddressKinds(
  {
    scene: {
      find: ({ is }) => scenes.find(({ id, title }) => is(id, title)),
      open: scene => console.log(`plays ${scene.title}`),
      missing: () => console.log('no such scene'),
      isDark: true,
    },
    map: { open: ({ kind }) => console.log(`opens the ${kind}`) },
  },
  { leadsOn: path => (path === 'film/bell' ? 'scene/the-last-bell' : path) },
);
kinds.open('film/bell'); // plays The last bell
kinds.open('scene/nothing'); // no such scene
```

**Gives back:** `open` goes where an address leads, or says that it leads nowhere, and is false for one of no kind; `isMissing`: whether it names what is not there.

## An address for each place, that the browser's Back and Forward follow

`parseRoutePath` of `runtime/pages/url-router.js` ([A world](world.md)). Browser URL address bar and history router for explorable worlds: normalises paths under a site base folder, consumes `?r=<path>` fallback redirects, parses slugged route segments, defers deep link arrival behind a settle window, keeps `history` and `document.title` synchronized with the active view, and handles browser Back/Forward navigation. Worker-safe: host objects enter via parameters.

```js
import { parseRoutePath } from 'roamwright/runtime/pages/url-router.js';

const to = parseRoutePath('location/the-old-mill');
console.log(to.kind, to.id, to.is('old-mill')); // 'location' 'the-old-mill' true
```

**Gives back:** `kind`, `raw`, `id`, `term`, `is`.

## An address made from the name of each place, and the place a visitor is at

`createPlaceAddresses` of `runtime/pages/place-addresses.js` ([A world](world.md)). The address of every place of a world, made from its name: `location/the-old-mill`. The rows are read as the world names them, so that a place has its address by its name alone. Two that would share one are refused when the world starts.

```js
import { createPlaceAddresses } from 'roamwright/runtime/pages/place-addresses.js';

const places = createPlaceAddresses([
  { name: 'The old mill', x: 40, z: -12, reach: 8 },
  { name: 'Çarşı Kapısı', called: 'The market gate', x: -30, z: 6 },
]);
places.pathOf(places.rows[1]); // 'location/the-market-gate'
places.find('location/the-old-mill').name; // 'The old mill'
places.at(44, -10).name; // 'The old mill': the visitor is within its reach
```

**Gives back:** `rows`: those that have an address of their own; `find`: the place an address names, null if none does; `isPlace`: whether an address is of the places' folder at all; `rowOf`: the place that something found by a search or on a map is; `at`: the place a point is at: the smallest that reaches over it, else the nearest within `within` metres (35) of what it reaches, and still `last` until another is nearer by `keeps` metres (6); `only` says which of them count there, unless all do. **Shown by:** [bilkent/around/skyline.js](../../examples/bilkent/around/skyline.js).

## Buttons on the page for what the keys do

`pageButtonsHtml` of `runtime/pages/page-buttons.js` ([A world](world.md)). A column of small buttons at the page's left edge, one for each thing a key opens, so that a visitor with only fingers has them too. On a low page they shrink until all of them fit.

```js
import { PAGE_ICONS, pageButtonsHtml } from 'roamwright/runtime/pages/page-buttons.js';

document.body.insertAdjacentHTML('beforeend', pageButtonsHtml([{ id: 'b-settings', name: 'Settings', key: 'O', icon: PAGE_ICONS.settings }]));
```

## Esc that puts away whatever lies over the world, the topmost first

`createStepBack` of `runtime/pages/step-back.js` ([A page](page.md)). What Esc does on a page with a world: whatever lies over the world goes, the topmost first, one at each press, and with nothing left the press leaves the place. A browser keeps for itself the Esc that gives a taken mouse back; that press counts too.

```js
import { createStepBack } from 'roamwright/runtime/pages/step-back.js';

const back = createStepBack({ steps: [() => false, () => true] }); // the first that says it did something ends the press
back.step();
```

**Gives back:** `step` says whether anything went; `mouseFreed` is called each time the mouse is no longer taken.

## Know how many people come to a world, and from where

`countVisits` of `runtime/pages/count-visits.js` ([A page](page.md)). Counts who comes to a published page, with Google Analytics. Several worlds of one site share one measurement id: each visit says which world it was in, so that their figures stand apart in every report ("Content group").

```js
import { countVisits } from 'roamwright/runtime/pages/count-visits.js';

countVisits({ id: 'G-0000000000', origin: 'https://example.com', world: 'Millbrook' }); // the script for the page's <head>
```

**Gives back:** The `<script>` element.

## Links that open over the page that shows, with an address of their own

`openSiteLinks` of `runtime/pages/site-links.js` ([A page](page.md)). Opens the links of a page to other pages of its site in place, without loading anything anew: a click on "Events" over a title opens the events there, and "back" returns to it.

```js
import { openSiteLinks } from 'roamwright/runtime/pages/site-links.js';

document.body.onclick = openSiteLinks({ base: '/haven/', isPage: path => path === 'events', open: path => console.log('opens', path) });
```

**Gives back:** For a click on whatever holds the links. One that asks for a new tab or a new window is the browser's.

## Names over the world that keep clear of the buttons

`createHudRoom` of `runtime/pages/hud-room.js` ([A page](page.md)). Periodic HUD bounding-box tracker so world-space labels, nameplates, and waypoints avoid overlapping interface chrome without forcing browser layout every frame.

```js
import { createHudRoom } from 'roamwright/runtime/pages/hud-room.js';

const room = createHudRoom({ getElement: id => document.getElementById(id), rightColumn: ['minimap', 'buttons'], readEvery: 0.5 });
console.log(Object.keys(room)); // read again now and then, not in every frame
```

**Gives back:** `room`, `read`, `update`, `overlaps`, `overlapsAll`.

## One look for everything that stands round the world

`applyPageTheme` of `runtime/pages/page-theme.js` ([A world](world.md)). The look that everything round a world shares (its map, panels, title, wiki, graphs): a few colours, two typefaces, sizes and spacing. A page reads each as a custom property `--rw-<name>` with the default beside it, so that nothing has to be set, one word recolours every page, and a world's own stylesheet can set the same properties instead.

```js
import { applyPageTheme } from 'roamwright/runtime/pages/page-theme.js';

applyPageTheme(document.body, { accent: '#ffb25a', display: 'Georgia, serif' });
```

## One part of the page telling the others that something happened

`createEvents` of `runtime/pages/events.js` ([A world](world.md)). Events between the parts of a page that do not know one another: one part says that something happened, others listen for it by name.

```js
import { createEvents } from 'roamwright/runtime/pages/events.js';

const { emit, on } = createEvents();
on('land:raised', land => console.log(land + ' stands'));
emit('land:raised', 'haven');
```

**Gives back:** `on`, `onFor`, `releaseListeners`, `emit`.

## One way for tools and tests to find a world's scenes and places

`sceneInGroup` of `runtime/pages/page-contract.js` ([A page](page.md)). The small, world-neutral surface shared by a built page and Roamwright's headless tools.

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

`describePage` of `runtime/pages/page-head.js` ([A page](page.md)). What a published page says of itself to a search engine and to whoever is sent its address: its title and description, its one address, its card with a picture, and the same facts as structured data.

```js
import { pageHead, describePage } from 'roamwright/runtime/pages/page-head.js';

pageHead({
  title: 'The Mill · Millbrook',
  description: describePage('A mill.', 'A mill. It grinds the corn of four farms.'),
  url: 'https://example.com/town/the-mill/',
  siteName: 'Millbrook',
}); // the tags for the page's <head>
```

## Settings: a list of options that the visitor sets and the world remembers

`createSettings` of `runtime/pages/settings-panel.js` ([A page](page.md)). A world's settings, whole: a panel whose rows are data. A row is a switch, a slider, a choice or a button; it asks the world what holds now and tells it what the visitor set. The rows most worlds have (the hour, whether time passes, the quality, the sound) are made by one call each.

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

`createPanelGroup` of `runtime/pages/panel-group.js` ([A page](page.md)). The panels of a page, told as rows and opened by name: one open at a time, the open one shut by asking for it again, and what a page puts away first or does as one opens said once for all of them. Each stands in the frame of `runtime/pages/panel-frame.js`, and what is in it is the caller's.

```js
import { createPanelGroup } from 'roamwright/runtime/pages/panel-group.js';

const panels = createPanelGroup({ panels: [{ id: 'notes', title: 'Notes' }, { id: 'atlas', title: 'Atlas', size: 'wide' }] });
panels.frame('notes').body.append('The last boat goes at dusk.');
panels.toggle('notes');
```

**Gives back:** `toggle` opens a panel, or shuts it where it is open; `frame` is what stands round it; `whenOpens` and `beforeAny` are for the modules that own what is in a panel, or what has to go before one opens. **Ends:** `dispose()`.

## Short articles written as plain text, with links and headings

`parseArticle` of `runtime/pages/articles.js` ([A page](page.md)). The text of an article: its sections and paragraphs, the `[[links]]` in it, and the same as plain words. What a wiki does with it is in runtime/wiki/.

```js
import { parseArticle, plainArticleParagraph } from 'roamwright/runtime/pages/articles.js';

const [{ paras }] = parseArticle('It stands on [[The Downs|the downs]].');
console.log(plainArticleParagraph(paras[0])); // 'It stands on the downs.'
```

## Sizes and pointers on a page that a phone turns on its side

`createStageView` of `runtime/pages/stage-view.js` ([A page](page.md)). The page a world is drawn in, as its visitor sees it: how wide and high it is and where a finger is on it, also when it is turned on its side on a phone that is held upright (`createStageFrame`). Whatever asks for a size, a pointer or an element's box asks here, and never the browser.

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

## Something that the next page of the tab, or this one loaded again, still knows

`createTabNote` of `runtime/pages/tab-note.js` ([A page](page.md)). One thing a page keeps for its tab: for the page that comes after it, or for itself when it is loaded again. It is gone with the tab, and a browser that refuses storage only means that nothing was kept.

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

## The address bar, the tab's title and Back and Forward that follow a visitor from place to place

`createAddressBar` of `runtime/pages/address-bar.js` ([A world](world.md)). The address bar of a world: it says which place the visitor is at, all by itself. Whoever walks about has it follow them; whoever travels makes a step that the browser's Back undoes; the tab is named after the place; and a page opened at a place's address says which that is, so that the world opens there. `createWorld` has one from its places, their names and nothing else. A world with addresses of its own (a scene, a panel, an article) tells what lies over the view just now (`over`) and what its addresses do (`opens`, by `createAddressKinds`); its `panels` are steps that Back closes; and one that raises a land for the address it is opened by (`raises`) leads the visitor there once they are in.

```js
import { createAddressBar } from 'roamwright/runtime/pages/address-bar.js';
import { createPlaceAddresses } from 'roamwright/runtime/pages/place-addresses.js';

const places = createPlaceAddresses([{ name: 'The old mill', x: 40, z: -12, reach: 8 }]);
const eye = { x: 0, z: 0 };
const bar = createAddressBar({
  name: 'The valley',
  places,
  where: () => eye,
  lead: place => Object.assign(eye, { x: place.x, z: place.z }),
});
bar.start(); // once the visitor is in; `bar.opened` was the place to begin at
bar.travelled(places.rows[0]); // /valley/location/the-old-mill/, and Back leads to where they were
bar.dispose(); // it follows nobody any more
```

**Gives back:** `opened`: the place whose address the page was opened by, where the world is to begin; `missing`: the name of one there is not, or the address that names nothing; `startPath`: the address the page was opened by, as it leads now; `start`: from now on the bar follows, and leads to that address in a world that `raises` its land, unless the visitor `stands` there; `travelled`: the visitor was set down at a place, or somewhere that is none; `follow`: goes to an address and holds the bar on it while the journey settles, or once the visitor is in (`afterArrival`); `forget`: drops the address the page was opened by; `isArriving`: whether the visitor is still on the way; `sync`: writes the address now, not at the next look; `addressOf`: the whole address of a place, and of the world for null. **Ends:** `dispose()`.

## The browser's Back closing a panel instead of leaving the world

`createPanelHistory` of `runtime/pages/panel-history.js` ([A world](world.md)). The steps of browser history a panel over a running world takes, for a router that writes one address at a time (`createUrlRouter`): opening a panel is a step, so the browser's Back closes it instead of leaving the site; closing it by its own button takes that step back, so opening and closing leaves no dead steps behind; and the place under the open panel is kept for the tab, so a page reloaded with the panel open can return to it. It is kept in session storage and not in the step's own state: a server that answers a panel's address with a redirect (a folder's missing slash, a page served for every address) makes the browser drop that state on a reload. Worker-safe: the host enters via parameters.

```js
import { createPanelHistory } from 'roamwright/runtime/pages/panel-history.js';

let open = null;
const steps = createPanelHistory({ getPanel: () => open, inWorld: () => true, shownPath: () => 'location/mill' });
open = 'wiki';
console.log(steps.next().push); // true: the panel is a step of its own
```

**Gives back:** `next(stepped)` answers the router's `consumeHistoryMode`: a new step when a panel has opened over the world or the open one turned a page (`stepped`); it also takes back a closed panel's steps. The state it records is `{ over, steps, page }`: the path under the panel, how many steps the panel has taken, and whether this one is a page turned within it. `moved()`: the browser went back or forward by itself and the panels were set to match, so nothing is a new step.

## The hour, the line that says where one is, and a passing message

`formatDayClock` of `runtime/pages/hud-frame.js` ([A page](page.md)). Generic HUD frame controller: periodic whereabouts readout refresh, auto-expiring toast banner, and 24-hour day-clock formatting. Zero per-frame allocations. The card of who or what was pressed is `runtime/pages/info-card.js`.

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

## The line under a person's name

`personLine` of `runtime/pages/person-line.js` ([A page](page.md)). The line under a person's name, the same in the world and in its reading pages: their people, where they tell something of them, and what they do.

```js
import { personLine } from 'roamwright/runtime/pages/person-line.js';

const line = personLine({ plain: 'Human' });
line({ race: 'Human, islander', role: 'Fisher' }); // 'Islander · Fisher'
line({ race: 'Human', role: 'Miller' }); // 'Miller'
```

**Gives back:** `detail`: what follows the people: the role, or a faction in its place.

## To say what each key does, and when

`createKeyTable` of `runtime/pages/key-table.js` ([A world](world.md)). What the keys of a page do, as a table: a row for each key, with the moments in which it counts, so that a page says its keys in one place and none of them acts behind a film, a panel or a field that is written in.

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

## What an address of a world leads to, and where an old one leads now

`createSiteAddresses` of `runtime/pages/site-addresses.js` ([A world](world.md)). The addresses of a world's scenes, places and people, and what stands behind each: which space a page raises for an address, on which land a space stands, where the address of a room or a scene that is gone leads now, and whether an address names nothing. It reads the world's own lists as they are at that moment, so a part fetched later is found too. `createSitePages` holds one; a world that has no pages of its own can make it alone. Worker-safe.

```js
import { createSiteAddresses } from 'roamwright/runtime/pages/site-addresses.js';

const addresses = createSiteAddresses({
  getLocations: () => [{ id: 'quay', name: 'Northport Quay', space: 'valley' }],
  getVisions: () => [{ id: 'cellar', title: 'The Old Cellar' }],
  lands: ['valley'],
  movedScenes: { 'the-last-bell': { at: 'quay' } },
});
addresses.pageOfPath('location/northport-quay'); // 'valley'
addresses.pageOfPath('location/old-cellar'); // 'cellar': it stands alone
addresses.outdoors('scene/the-last-bell'); // 'location/northport-quay'
addresses.unknownPlace('location/atlantis'); // true
```

**Gives back:** The addresses.

## What went wrong on a visitor's device, kept to be read later

`createDiagnosticLog` of `runtime/pages/diagnostic-log.js` ([A page](page.md)). A log a visitor can send in: what went wrong and when, kept in the browser between visits and never longer than a set number of lines.

```js
import { createDiagnosticLog } from 'roamwright/runtime/pages/diagnostic-log.js';

const log = createDiagnosticLog({ storageKey: 'haven:log' });
log.noteLog('error', 'the mill could not be raised');
console.log(log.readLog('error').length); // kept over the next visits too
```

**Gives back:** `noteLog` adds an entry, `readLog(kind)` gives them all or those of one kind, `clearLog` empties the log, `save` writes it at once, `setLogPlace` takes a function that says where the visitor is, and `beforeLogRead` one that is called before the log is read.
