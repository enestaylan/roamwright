---
title: runtime/loading
---

# runtime/loading

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/loading/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A land or a place raised in a fixed order, part of it by workers

`inTurn` of `runtime/loading/in-turn.js` ([Parts](part.md)). A long arrival told as a list: what is raised one after another, each waited for before the next begins, while what was put to the workers goes on beside it.

```js
import { inTurn } from 'roamwright/runtime/loading/in-turn.js';

const coming = {},
  raise = inTurn([
    () => 'the ground',
    () => void (coming.woods = Promise.resolve('the woods')), // begun, and not waited for
    () => 'the town',
    () => coming.woods, // now it is
  ]);
await raise();
```

**Gives back:** Runs them in their order, each after the last has settled; it fails with the first that does.

## A land raised behind the bar, with its times kept and a failure told

`createWorldStart` of `runtime/loading/world-start.js` ([A page](page.md)). The start of a world whose lands are raised one to a page: the steps of the chosen land done behind the bar, each timed and the slow ones written down, a failure told, and what the visitor came for done once they are in.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { openingView } from 'roamwright/rendering/world/open-ground.js';
import { nextFrame } from 'roamwright/runtime/frames/frame-yield.js';
import { arriveBy, createWorldStart } from 'roamwright/runtime/loading/world-start.js';

const start = createWorldStart({ stepsOf: land => [['Laying the land', () => layGround(land)]], progress: bar.show, drawn: nextFrame });
if (await start.raise('north')) arriveBy({ city: ({ id }) => goTo(id) }, arrival, 'north', openingView);
start.times; // [['Laying the land', 412], …], and `ready`, the whole wait
```

**Gives back:** `raise` resolves false where the land could not be raised; the wait is told from `since` on.

## A loading bar that says what is being made now

`runLoadingSteps` of `runtime/loading/loading-steps.js` ([A page](page.md)). Runs the named steps of a long job in turn, the loading bar saying which one runs.

```js
import { runLoadingSteps } from 'roamwright/runtime/loading/loading-steps.js';

const steps = [['Raising the hills', () => {}], ['Building the town', () => {}]];
await runLoadingSteps(steps, { progress: (step, words) => {}, drawn: async () => {} });
```

**Gives back:** Rejects with the first step that fails; those after it do not run.

## A page of text or a map that opens at once, with the world raised only when it is needed

`createPageFirst` of `runtime/loading/page-first.js` ([A page](page.md)). Lets a page of text, a map or a list open at once, while the world behind it waits to be built until something asks for it.

```js
import { createPageFirst } from 'roamwright/runtime/loading/page-first.js';

const pages = createPageFirst({
  pageKinds: ['map', 'wiki'],
  raise: async (land, path) => (console.log('raising ' + land, path), true),
});
console.log(pages.isPage('map'), pages.isPage('location/mill')); // true false: the map needs no world behind it
```

**Gives back:** `isPage(path)`: the address is a page; `opens(path)`: it can be followed as things stand (a page, or any address once a land stands); `stands()`: a land has been raised; `need(land, path)`: raises `land` for `path` unless a land stands or rises, resolving true once one stands and false if the raise failed; `landRaised()`: records a land the world raised its own way (a button on its title, an address of a place), so no need raises another.

## A page that says it is loading, and helps itself when a script does not come

`bootScripts` of `runtime/loading/page-boot.js` ([A page](page.md)). The first script of a page, written into it and run before the world's own has arrived: it shows the loading bar at once for an address inside the world or a crossing from another part of it, and a moment later on the title where the world's script is still on its way. If that script, or a part of it, does not come (a build was replaced while the page loaded, the browser held an old one that asks for parts no longer there, or there is no network), the page is loaded afresh once, past the browser's own copies; if that fails too it says so instead of waiting forever. It also starts one of the world's workers, so that its code is there when the world asks for it.

```js
import { bootScripts } from 'roamwright/runtime/loading/page-boot.js';

const { first, last } = bootScripts({ keep: 'haven', ready: 'haven', panels: ['map', 'wiki'] }); // for the head, and the end of the body
```

**Gives back:** `first` is for the page's head, `last` for the end of its body, before the world's script.

## A panel that is fetched when it first opens, with the wait told and a failure too

`createFetchedPanel` of `runtime/loading/fetched-panel.js` ([A page](page.md)). A panel whose contents are a part of their own (a wiki, a graph, a map, a long list), fetched when the panel first opens: the bar over it while they are on their way, a line in it where they did not come, and the drawing told too where the first one takes a moment.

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

`createFetchedPart` of `runtime/loading/fetched-part.js` ([A page](page.md)). A part of a page that is fetched when the visitor first asks for it: a wiki, a graph, an editor. The page's first load does not carry it.

```js
import { createFetchedPart } from 'roamwright/runtime/loading/fetched-part.js';

const wiki = createFetchedPart({ fetch: () => import('./my-wiki.js').then(({ makeWiki }) => makeWiki()) });
const openWiki = () => wiki.use(page => page.open()); // for a button
```

**Gives back:** `isHere`: whether the part has come. `use`: does something with it, at once when it is here.

## A set that is built only when the visitor comes near, a slice to a frame

`createSetFrame` of `runtime/loading/lazy-sets.js` ([Groups and places](place.md)). Pieces of a place that are not built until somebody comes near or a scene needs them, and then in slices, so that no frame waits for them.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';

const set = createSetFrame({ space: { ground: groundAt }, origin: { x: 100, z: 40 } }); // its own metres begin there
const height = set.Y(2, 3); // of the ground, 2 m along and 3 on
```

**Gives back:** `floor` lays a deck in `decks`, a step or a floor that carries a visitor, in the set's own metres as `block` takes a collider. `build` within a `build` draws in the same frame: what is told a set may stand rows on it (`raiseHouses`, `standThings`) while it is built. `drawnBy` gives the same set drawn by another chance: what is built with it neither moves what comes after nor is moved by what came before. `finishPaced` is `finish` for a set raised in a world that is being drawn: a breath (`createBreather`) between the kit's kinds, the rock and the colliders, where the whole set's meshes made at once would hold a frame.

## A title in dark letters on a day's sky, or bright ones on a night's

`titleLight` of `runtime/loading/title-lights.js` ([A page](page.md)). The two lights a title is read in: dark letters on a day's sky, and bright ones on an evening's or a night's. Each is the letters' colours, the halo that keeps them clear of what is drawn behind them, and the soft light or dark laid round them on the picture.

```js
import { titleLight } from 'roamwright/runtime/loading/title-lights.js';

const { theme, look } = titleLight('night');
```

**Gives back:** `theme`, `look`, `backdrop`.

## A title of the page's own markup that leads into the world

`createTitleWays` of `runtime/loading/title-ways.js` ([A page](page.md)). The ways into a world from a title that stands in the page's own markup (`titleHtml`), where it is seen before any script has run: its buttons, the bar that shows the world being made once one is pressed, and the title's end. `createWorldTitle` makes a title and gives it these.

```js
import { titleHtml } from 'roamwright/runtime/loading/title-markup.js';
import { createTitleWays } from 'roamwright/runtime/loading/title-ways.js';

document.body.insertAdjacentHTML('beforeend', titleHtml({ name: 'Haven', ways: [{ name: 'Enter' }] }));
const title = createTitleWays({ element: document.getElementById('title'), ways: [{ name: 'Enter', steps: [['The land', () => {}]] }] });
title.choose('Enter'); // what a click on the button does
```

**Gives back:** `choose` takes a way by its name and resolves true once the visitor is in; `offer` puts other ways in place of these; `leave` fades the title away without one. Once it is out of the page its element hears `gone`. **Ends:** `dispose()`.

## A title over the page while my world loads

`layTitle` of `runtime/loading/lay-title.js` ([A page](page.md)). Lays a world's title over its page: the words, their style and the bar that tells how far the world has come. A build of the site writes the same into the page itself (`scripts/make-pages.mjs`), where it is seen with the page's first bytes; there `layTitle` only finds it.

```js
import { layTitle } from 'roamwright/runtime/loading/lay-title.js';

const page = layTitle({ name: 'Harbour' });
```

## A title page in the page's own markup, there before any script

`titleHtml` of `runtime/loading/title-markup.js` ([A page](page.md)). The title page as text and one style: the world's name with a line over it and one under it, the parts it has in a numbered column, the ways in, its search, what is to be credited, the keys, and the bar that tells how far the world has come. A build writes it into the page, where it is seen before any script has run and read by a search engine; `layTitle` writes the same into a page that has none.

```js
import { titleHtml } from 'roamwright/runtime/loading/title-markup.js';

const markup = titleHtml({ name: 'Haven', sub: 'A small town by the water', ways: [{ id: 'enter', name: 'Enter' }] });
```

## A title that offers several lands and brings the visitor into the one they choose

`createTitleLands` of `runtime/loading/title-lands.js` ([A page](page.md)). A title that offers several lands, of which a page raises one: nothing is built until the visitor chooses, or an address or a journey from another land has chosen for them; then the land is raised behind the bar, the first view settles under the title, and the visitor is in it.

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

## A visitor who jumps to a place that is not ready sees that it is loading

`createArrivalWait` of `runtime/loading/arrival-wait.js` ([A page](page.md)). Tells a visitor who goes elsewhere in a world that the place is still being made: they stay where they are, and a bar over the page says so until they are set down there. What is there within a moment is not worth a bar, and none flashes by.

```js
import { createArrivalWait } from 'roamwright/runtime/loading/arrival-wait.js';

const wait = createArrivalWait({ text: 'Preparing the place' });
await wait(new Promise(resolve => setTimeout(resolve, 10))); // too soon for a bar
wait(null); // null: all stands there already
```

**Gives back:** Null for an immediate arrival. A wait resolves to true on arrival, false when another destination supersedes it or the page closes.

## An arrival whose first view is whole when the dark lifts

`stageArrival` of `runtime/loading/arrival-stage.js` ([A page](page.md)). Arriving in a place behind a dark curtain: everything the first view needs is built and drawn once before the curtain lifts, spread over frames so that none of them holds the page.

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

## An open page that takes up a new build without disturbing the visitor

`extractBuildId` of `runtime/loading/build-freshness.js` ([A page](page.md)). Published build freshness watcher: reads the build's id from the page, registers the service worker once settled, polls `version.json`, and renews open tabs without interrupting active exploration (renews immediately on the title screen, or on return from a long background stay; notifies once otherwise). An open page of an old build whose parts have left the site is offered the renewal at once. Worker-safe: host enters via parameters.

```js
import { extractBuildId } from 'roamwright/runtime/loading/build-freshness.js';

console.log(extractBuildId('https://haven.example/app-1a2b3c4d5e/main.js')); // '1a2b3c4d5e'
console.log(extractBuildId('http://localhost:8000/src/main.js')); // null: a page under work is not watched
```

## Find what holds a frame as it is built in a drawn world

`createWatchedRaise` of `runtime/loading/watched-raise.js` ([Groups and places](place.md)). Raises things in a world that is being drawn and tells of each that held a frame: it begins on a frame of its own, the frames drawn while it rises are watched, and the longest is told with its name when anyone would have seen it.

```js
import { createWatchedRaise } from 'roamwright/runtime/loading/watched-raise.js';

const raise = createWatchedRaise({ isDrawn: () => true, onHeld: (id, ms) => console.log(`${id} held a frame for ${ms} ms`) });
await raise('the mill', async () => {});
```

**Gives back:** Raises one.

## Loading: the visitor sees what is being made and how far it has come

`createLoadingBar` of `runtime/loading/loading-page.js` ([A page](page.md)). The bar that shows how far a long job has come: "2 of 5 · Raising the cities" over a line two fifths full. It stands wherever the page is waiting: in the title's column while that shows, in the middle of the page once it has gone, over a panel. A job that ends hands the bar on, so that a chain of loads leaves no blank screen between them and is told as one, with one count (`arrival-count.js`); a job that fails gives its place to one line that says so.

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

`holdBack` of `runtime/loading/held-back.js` ([A page](page.md)). Data whose bulk is left out of a page's first scripts and fetched when it is asked for. A module of values exports the whole of its data and, beside it, a `holdBack` of what may come later: the build (`scripts/bundle.mjs`) writes the data out without those fields, puts them into a part of their own, and exports in the hold's place one that fetches the part and puts the fields back into the very objects everybody holds. Read from its source, the data is whole from the start.

```js
import { holdBack } from 'roamwright/runtime/loading/held-back.js';

const places = { mill: { name: 'The Old Mill', desc: 'It grinds for the whole shore.' } },
  texts = holdBack(places, ['*.desc']); // exported beside `places`: the build puts these fields into a part of their own
await texts.load(); // everything is there, whether it was held or not
console.log(places.mill.desc, texts.whole);
```

**Gives back:** The hold: whether everything is there, and the promise of it.

## One bar and one count over all that is done until the visitor stands where they chose to go

`createArrivalCount` of `runtime/loading/arrival-count.js` ([A page](page.md)). One count for a whole arrival. Many jobs follow each other from the choice of a place to the moment the visitor stands there: a land is left, a page is loaded, the land is raised, a journey ends. Each counts its own steps from one; the visitor is told of a single row of them, "4 of 9", that only ever rises, across the load of a page and also where a page was lost and loaded again.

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

`createPageProgress` of `runtime/loading/page-progress.js` ([A page](page.md)). The one loading bar of a page whose jobs follow each other, from the choice of a land to the moment the visitor stands there: whoever does a part of the way tells its own steps, and the bar counts them as one.

```js
import { createPageProgress } from 'roamwright/runtime/loading/page-progress.js';

const progress = createPageProgress({ element: () => document.getElementById('load'), key: 'haven:arrival', stepsTo: () => 6 });
progress.begin('Preparing the north', 'north'); // 1 of 6 · Preparing the north
progress.show(1, 2, 'Raising the towns'); // 2 of 6: another job, the same count
progress.handOn(); // the next job takes the bar over, with no blank between
```

**Gives back:** `show(step, steps, text, { over, isLast })` shows the bar or moves it on: the step under way, from 1, and how many the job has; `over` lays it over a panel that is about to open; `isLast` says that the visitor stands there once this job is done, and `showLast(step, steps, text)` says it for a journey or a scene made ready. `begin(text, land, { before, last })` shows the first step of a way, with all that are to come; without the two this is the last step on the page that is left, and a journey ends the way. `lift()` moves the bar out of a title that fades; `fail(text)` gives its place to a word that the job could not be done; `hide()` takes it away at once, `handOn()` ends a job that another may follow, `hideHanded()` takes it away where none did, and `hideOver()` where it stands over a panel that shuts. `waitOver(text)` gives a function that shows a wait over a panel, or hides it.

## Rooms of a world that are built when entered and freed when left

`createSpaceKeeper` of `runtime/loading/space-keeper.js` ([A page](page.md)). Keeps the spaces of a world of which a page holds one land: a room or a vision is built when it is first gone to and let go when it is left, one at a time and behind the loading bar, and another land is a crossing to another page (`runtime/visitor/crossing.js`).

```js
import { handOn } from 'roamwright/motion/people/figure-link-place.js';
import { createSpaceKeeper } from 'roamwright/runtime/loading/space-keeper.js';

const spaces = { north: { id: 'north' } },
  built = new Set(['north']);
const keeper = createSpaceKeeper({
  registry: { spaces, current: () => spaces.north, isBuilt: id => built.has(id), markBuilt: id => built.add(id), markUnbuilt: id => built.delete(id) },
  ...{ lands: ['north'], stepsOf: id => [['Building', () => (spaces[id] = { id })]], standsAlone: () => false, hostOf: () => 'north', cross() {} },
  ...{ visitor: player, screen: { progress() {}, handOn() {}, done() {} } },
  ...{ nextFrame: async () => {}, warm: async () => {} },
});
await keeper.ensure('hut'); // it stands now
keeper.release('hut');
```

**Gives back:** - `begin(id)`: the page will hold this land, or this space alone. `alone()`: that space, on such a page. - `ground(id)`: what `shapeLand` gives of a land, shaped once and again only after a failure, for the land's own steps to wait for. - `ensure(id, arrival)` resolves once the space stands. `arrival` (`{ kind, ... }`, by default `'spawn'`) says what to do on the far side when that is another page: then the promise is never settled, nor is it when the space fails, which `onFailed` tells. - `finish(id)`: its builders have run, so it stands. `release(id)`: lets it go once left; its next `ensure` builds it afresh. - `renew()`: loads the page afresh where the visitor is (a newer build is out).

## Shaders put to use a few at a time, so that none holds a frame

`createFirstUse` of `runtime/loading/first-use.js` ([Parts](part.md)). Shader programs put to use before they are needed. A driver finishes a program only when it is first used, which can hold a frame for tens of milliseconds; here that happens a few at a time, behind other work.

```js
import { createFirstUse } from 'roamwright/runtime/loading/first-use.js';

const { useAtFrameStart } = createFirstUse({ renderer });
useAtFrameStart(); // at the head of each frame
```

**Gives back:** `useAtFrameStart()` at the start of each frame; `putToUse(programs, signal)` gives a promise kept when they have been used; `schedule`, `useProgram` and `hasWaiting` are the steps it is made of.

## The files of a part fetched side by side, before it asks for them

`createModulePreloader` of `runtime/loading/module-preload.js` ([A page](page.md)). Tells the browser which modules a part of the page will want, so that they load side by side and not one after another.

```js
import { createModulePreloader } from 'roamwright/runtime/loading/module-preload.js';

const preload = createModulePreloader('https://haven.example/app/main.js');
preload(['./map.js', './map-sheets.js']); // once: asked for again, nothing is added
```

**Gives back:** Asks for the files; one asked for before is not asked for again.

## The look of the title page, to write it into my own stylesheet

`TITLE_CSS` of `runtime/loading/title-style.js` ([A page](page.md)). How the title page looks (`titleHtml` of `title-markup.js`), and the bar and the search on it: put into the page once, or written into its stylesheet by a build.

```js
import { TITLE_CSS } from 'roamwright/runtime/loading/title-style.js';

const style = document.createElement('style');
style.textContent = TITLE_CSS;
```

## To fade the page to black, move the visitor and fade in again

`createCurtain` of `runtime/loading/curtain.js` ([A world](world.md)). The dark drawn over the page while the visitor is moved: faded in and out, or cut to at once.

```js
import { createCurtain } from 'roamwright/runtime/loading/curtain.js';

const element = document.createElement('div'); // dark and as large as the page
const curtain = createCurtain({ element: () => element });
curtain.cutToBlack();
```

**Gives back:** `fadeTo(1)` darkens and `fadeTo(0)` lifts, resolved when done. `isDark()`: the screen is dark or going dark, so what begins now is not seen to begin. `isClear()`: nothing dark is over the view or still lifting from it. `isHeld()`: the dark was cut to, and whoever cut to it brings the screen back: a fade begun earlier does not lift it.
