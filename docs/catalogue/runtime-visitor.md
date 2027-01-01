---
title: runtime/visitor
---

# runtime/visitor

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/visitor/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A button that leads back after a journey

`createWayBack` of `runtime/visitor/way-back.js` ([A page](page.md)). Timed "way back" return offer after fast travel: remembers the visitor's prior spot, shows a temporary button when the journey moved farther than `nearDistance`, and invokes `onReturn(spot)` when clicked. Worker-safe: DOM button and timers enter via parameters.

```js
import { createWayBack } from 'roamwright/runtime/visitor/way-back.js';

const button = document.createElement('button'),
  way = createWayBack({ getButton: () => button, onReturn: spot => console.log('back to', spot.x, spot.z) });
way.offer({ land: 'haven', x: 0, z: 0 }, 'haven', 300, 400); // shown for five seconds: it was farther than 60 metres
way.trigger();
```

**Gives back:** `offer`, `hide`, `trigger`, `bind`.

## A card that says what a place is, how far off it is, and takes me there

`createPlaceCards` of `runtime/visitor/place-cards.js` ([A page](page.md)). The card of a place: what it is, how far off, the way there, and more to read. A visitor who is there already is told so and offered no way: they stand where one arrives at it, or were just set down at it.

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

## A compass at the head of the page, with the places near by on it

`compassStripHtml` of `runtime/visitor/compass-strip.js` ([A page](page.md)). Scrolling HUD compass strip with bearing-separated landmark marks, waypoint marker, and centre-aligned active mark caption. Zero per-frame allocations once built.

```js
import { compassStripHtml } from 'roamwright/runtime/visitor/compass-strip.js';

const strip = document.createElement('div');
strip.innerHTML = compassStripHtml({ pxPerDeg: 2 }); // three turns of points and ticks; `createCompassStrip` scrolls it
```

## A compass, a small map, buttons and a stick at the edges of the view, there before any script

`hudHtml` of `runtime/visitor/hud-markup.js` ([A page](page.md)). What a visitor has at the edges of the view while they walk or fly: the compass and the name of the place at the head, the column of buttons at the left, the small map and the quality at the right, the stick and the two buttons to rise and sink on a touched screen, the keys in a corner, the cross-hair, the waypoint, the ways out of a place and back from a journey, a short message and a box of numbers. All of it as text, for a page whose markup is there before any script, and one style.

```js
import { hudHtml } from 'roamwright/runtime/visitor/hud-markup.js';
import { PAGE_ICONS } from 'roamwright/runtime/pages/page-buttons.js';

const markup = hudHtml({ buttons: [{ id: 'b-map', name: 'Map', key: 'M', icon: PAGE_ICONS.map }] });
```

## A door that lets me in as I walk to it, and puts me outside again on clear ground

`findClearExit` of `runtime/visitor/doorways.js` ([Groups and places](place.md)). Pure doorway exit-spot finder and proximity re-arm/entry trigger helpers for enterable buildings. Worker-safe: imports nothing of Three.js or the DOM.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { findClearExit } from 'roamwright/runtime/visitor/doorways.js';

const { x, z, yaw } = findClearExit(4, 2, () => false, groundAt);
```

**Gives back:** `x`, `y`, `z`, `yaw`.

## A journey behind the dark, with a bar and words for each step

`createGuidedJourneys` of `runtime/visitor/guided-journey.js` ([A world](world.md)). A journey the visitor does not see the inside of: the bar says where it goes, the view darkens, the work is done step by step, they are told where they are and the dark lifts. When a step fails, the screen comes back and they are told that too.

```js
import { createGuidedJourneys } from 'roamwright/runtime/visitor/guided-journey.js';

const { journey } = createGuidedJourneys({
  curtain: { fadeTo: async share => console.log('dark', share) },
  screen: { progress: (step, steps, text) => console.log(text), done() {}, say: text => console.log(text) },
  failed: name => console.log(`The way to ${name} is closed.`),
});
journey({ name: 'the harbour', steps: [['Travelling to the harbour', () => {}]], arrived: 'You arrive at the harbour.' });
```

**Gives back:** Resolves true once the dark begins to lift. `steps` are done in turn, the first once it is dark; the bar counts `count` of them, where more follow elsewhere. `arrived` is told at the end; a function may still say that nothing need be. With `lifts: false` the last step has brought the view back itself, and the bar and the dark are left to it.

## A journey that ends face to face with someone, wherever they stand

`beforeSomeone` of `runtime/visitor/before-someone.js` ([A page](page.md)). A visitor taken to someone: the spot a few paces before them, and, once there, the look at them, from the air where they stand on a roof or a ledge that nobody can walk to.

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

`createJourneyStore` of `runtime/visitor/journey.js` ([A page](page.md)). Cross-land journey persistence and arrival-handler registry.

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

`createDaySwitch` of `runtime/visitor/visitor-switches.js` ([A page](page.md)). What a visitor turns by a key or a button: flying or walking, day or night, the numbers, the sound, the whole screen. Each knows when it may not be turned and says why in a few words, and shows on its button how it stands.

```js
import { createDaySwitch } from 'roamwright/runtime/visitor/visitor-switches.js';

const day = createDaySwitch({ hourOf: () => 0.5, turnTo: hour => console.log(hour), tell: words => console.log(words) });
day.toggle(); // Night
```

**Gives back:** `toggle` says whether it was turned; `show` brings the button to where the visitor is, each time they come to another place.

## A map, a list or a search that takes the visitor to a point, on this land or another

`createLandTravel` of `runtime/visitor/land-travel.js` ([A world](world.md)). Journeys to a point of a land: the dark, the crossing to another land where one is needed, the ground and houses made ready behind the dark, and the visitor set down facing what they came to see. A journey that crosses is noted, and taken up again on the far side.

```js
import { createLandTravel } from 'roamwright/runtime/visitor/land-travel.js';

const { travel } = createLandTravel({ page, lands, notes, stand, journey, stage, prepare });
travel({ land: 'north', x: 40, z: 12, lookX: 60, lookZ: 12, name: 'the mill' });
```

**Gives back:** `travelToMarker` ends where a scene's marker is well seen, sought from a point beside it.

## A named place that a label, a map and an address all lead to

`createPlaceTravel` of `runtime/visitor/place-travel.js` ([A world](world.md)). Journeys to a named place, wherever it stands: at a point of a land that is there, on a land that must be raised first, or inside a space of its own (a ship, a cellar, a town of a few streets), which is entered on the way. A label, a choice on the map and a shared address all end at the same spot.

```js
import { createPlaceTravel } from 'roamwright/runtime/visitor/place-travel.js';

const { travelTo } = createPlaceTravel({
  ...{ page, spaces, isBuilt, current, ensure, pageOf, pathOf, land, view, journey, stand, enter, show },
  ...{ first: 'world', beside: 2, isInside: place => place.space !== undefined },
});
travelTo({ id: 'mill', name: 'The mill', x: 40, z: 12 });
```

**Gives back:** `travelTo(place, 'place')` calls that arrival at its end; `travelInto` goes to a place in a space; `spot` is where such a place stands, in the world's metres, and `setDownAt` where the visitor is set down there, the last three only where the view was framed anew.

## A visitor who arrives in sight of the thing he came for

`projectCameraNdc` of `runtime/visitor/marker-framing.js` ([Matter and motion](matter.md)). Where one who travels to a marker stands: near enough, with the marker in the picture and nothing before it.

```js
import { projectCameraNdc } from 'roamwright/runtime/visitor/marker-framing.js';

const { depth, ndcX, ndcY } = projectCameraNdc({ x: 0, y: 1.7, z: 0 }, 0, 0, { x: 0, y: 2, z: -20 });
```

**Gives back:** `depth`, `ndcX`, `ndcY`.

## A visitor who goes through a door into a room and comes back out

`createPassage` of `runtime/visitor/passage.js` ([A world](world.md)). Takes a visitor from one space of a world to another and back, behind the dark: into a room or a vision set apart from the land, through a second room by a door, out again to where they stood, and from one land to the next.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { handOn } from 'roamwright/motion/people/figure-link-place.js';
import { createCurtain } from 'roamwright/runtime/loading/curtain.js';
import { createPassage } from 'roamwright/runtime/visitor/passage.js';

const spaces = { land: { id: 'land', ground: groundAt }, hut: { id: 'hut', ground: groundAt, spawn: { x: 0, z: 2, yaw: 0 } } };
let here = spaces.land;
const passage = createPassage({
  page: { mode: 'play', fly: false },
  places: { spaces, root: spaces.land, current: () => here, isLand: id => id === 'land', isRoom: id => id === 'hut', nameOf: id => id, ensure: async () => {}, show: to => (here = to), release() {} },
  visitor: { at: player, eye: 1.7, place: (x, z, yaw) => Object.assign(player, { x, z, yaw }), look() {}, setFly() {} },
  ...{ curtain: createCurtain({ element: () => document.createElement('div') }), screen: { clear() {}, progress() {}, done() {}, handOn() {}, say() {} } },
  stageArrival: async ({ place }) => place(),
});
await passage.enter('hut'); // behind the dark; `passage.leave()` brings him back to where he stood
```

**Gives back:** - `enter(id, { at, out, stand })` resolves when the visitor is there. `at`: another of the space's ways in (`spawns`). `out`: where leaving it sets them down instead of where they stood (`{ x, y, z, yaw }`, the eye's height for `y`): outside the doorway they went in by. `stand()`: sets them down elsewhere in the space, behind the dark, which stays until it resolves. - `enterLand(id)`: with no dark and no arrival; the caller places the visitor and has made sure the land stands. - `leave(door)`: back to where they stood. `leaveTo(x, y, z, yaw)`: to a spot of the land it was entered from. - `setSpace(space, keepFrom)`: only what is drawn and walked on changes; `keepFrom` keeps the space left standing. - `lost()`: a space could not be built. `failed(name, error)`: a journey that asked for one tells the visitor.

## A visitor who travels to a named place not to land inside a wall or a tree

`clearEyeFromObstacles` of `runtime/visitor/place-set-down.js` ([A world](world.md)). Where a visitor is set down when travelling to a named place inside a space of its own (a room in a hold, a ship's deck, a clearing in a vision), and which way they look.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { clearEyeFromObstacles } from 'roamwright/runtime/visitor/place-set-down.js';

const pose = clearEyeFromObstacles({ pose: { x: 0, y: 1.7, z: 0, yaw: 0, pitch: 0 }, ground: groundAt, blockedEye: (x, y, z) => Math.hypot(x, z) < 1 });
```

**Gives back:** `x`, `y`, `z`, `yaw`, `pitch`, `flying`, `changed`.

## Going from one land to another, each a page of its own

`createCrossing` of `runtime/visitor/crossing.js` ([A page](page.md)). Going from a page that holds one land to a page that holds another. A world too large for one page is held a land at a time: leaving for another land loads the page afresh, and a note kept for the next page says which land to raise, what to do on arriving, and what the visitor brings with them. The note stays until the visitor has arrived: a page that the browser loads again meanwhile (a phone short of memory, a picture the graphics card dropped) goes on to the same place.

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

## Setting the visitor down before a place, out of walls and facing it

`createVisitorStand` of `runtime/visitor/visitor-stand.js` ([A world](world.md)). How a visitor is stood somewhere in the world: out of any wall, facing what they came to see, on foot or in flight, at the height the view asks for. Travel, the way back, a search and the first arrival all end here, so that each stands them the same way.

```js
import { createVisitorStand } from 'roamwright/runtime/visitor/visitor-stand.js';

const player = { x: 0, y: 1.7, z: 0, yaw: 0, pitch: 0 },
  page = { fly: false },
  level = { ground: () => 0 };
const { face } = createVisitorStand({
  page,
  body: { at: player, place: (x, z, yaw) => Object.assign(player, { x, z, yaw }), look() {} },
  current: () => level,
  collide: () => null, // no wall is near
  setFly: on => (page.fly = on),
});
face({ x: 12, z: 40, lookX: 0, lookZ: 0 });
```

**Gives back:** - `stand({ x, z, yaw, y, pitch, fly })`: at a spot, as it says. `y` is the eye's own height, `fly` left out keeps how they go. - `face({ x, z, lookX, lookZ, up })`: clear of walls and turned to a point. `up`, for a flyer: metres higher, looking down at the point; or `{ y, pitch }`, the eye's own. - `spotOf(space, place, { flying, clear })`: where they stand before a place `off` from a space's origin, for `stand`; with `lookX`, `lookZ` where `frame` chose it. The place may say where to stand (`arrive`, from the origin), how high it is (`h`), whether one stands in it (`kind: 'district'`) and whether one comes flying (`fly`). - `eyeAt(space, x, z, { fly, up })`: where the eyes will be there, for whoever makes the view ready first.

## The same buttons at the left of every world

`hudButtons` of `runtime/visitor/hud-buttons.js` ([A page](page.md)). The column of buttons at the left of the view, the same in every world: each with its sign, its key and its words, in one order. A world names those it has something for.

```js
import { hudButtons } from 'roamwright/runtime/visitor/hud-buttons.js';

hudButtons({ has: ['map', 'search', 'settings', 'fly'] }).map(row => row.id); // ['b-map', 'b-search', 'b-settings', 'b-fly']
hudButtons({ has: ['wiki'], names: { wiki: 'Wiki: the people of the town' } })[0].name;
```

**Gives back:** Each with its element's `id`: `b-` before its name, `b-own-1` and on for the world's own without one.

## The whole page of a world from its words, there before any script

`worldDocument` of `runtime/visitor/world-document.js` ([A page](page.md)). The page of a world, whole, as text: its head, its title, what stands at the edges of the view, a scene's screen, the script that says it is loading, and the one style that dresses them. A build calls it and writes the two texts beside the world's script (`scripts/build.py` does, for the module the manifest names under `page:`), so that the title and the bar are seen before any script has run, and a search engine reads them. A world gives its words, its colours, its typefaces and its pictures.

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

## To show the level of quality that is drawn, and whether it follows the device

`createQualityLines` of `runtime/visitor/quality-lines.js` ([A page](page.md)). The two lines at the edge of the view that tell the quality: the level that is drawn, and which of the two is on, Automatic or a level chosen by hand.

```js
import { layWorldEdges } from 'roamwright/rendering/world/world-edges.js';
import { createQualityLines } from 'roamwright/runtime/visitor/quality-lines.js';

const { at } = layWorldEdges({ doc: document, mount: document.body, buttons: [] }), // or the ids of your own page
  quality = { chosenQuality: () => null, recommendedQuality: () => 'high', suggestedQuality: () => 'medium' }; // `createQualityFit` has them
const write = createQualityLines({ at, quality });
write('medium'); // Quality: Medium / Automatic
```

**Gives back:** Writes them for the level that is drawn: Low, Medium, High or Ultra by its name.

## Views of a world by name and number key, with a camera that drifts until somebody takes it

`createNamedViews` of `runtime/visitor/named-views.js` ([A world](world.md)). The named views of a world, without a button on the page: each has a number key, and the first is where the world opens: there the visitor is on the wing at once, just over the ground. `#view=square` behind the page's address opens it at another, for whoever makes the world and wants just that picture. There the camera drifts slowly about what it looks at until the visitor takes it, by a drag, a key or a finger, and goes on from there on foot or on the wing.

```js
import * as THREE from 'three';
import { createNamedViews } from 'roamwright/runtime/visitor/named-views.js';

const views = createNamedViews({
  views: [{ name: 'square', eye: [4, 1.7, 30], look: [0, 3, 0], hour: 18.2 }, { name: 'roofs', eye: [40, 34, 60], look: [0, 6, 0] }],
  camera: new THREE.PerspectiveCamera(50, 16 / 9),
  groundAt: (x, z) => 0,
  setHour: hour => console.log(`it is ${hour}`), // `setHour` of a `createWorldSky`
});
views.open(); // the one `#view=` names, else the first
views.hover(views.views[1]); // hold the lens here without drifting
views.update(1 / 60); // each frame, before the picture
```

**Gives back:** `standAt` tells where a view stands and what it looks at, in heights of the world; `open` goes to the view that `#view=` names, or sets off on the wing at the first (on foot if that says `fly: false`, and drifting where there is no visitor); `go` to one by its name or its number from 0, and says whether there is one; `now` is the view on show, null once the visitor moves; `hover` opens a view at a prepared destination in flight, keeping its lens until movement, without waiting again for the ground; `take` gives the camera to the visitor, `leave` to nobody; `update` says whether it has moved the camera. **Ends:** `dispose()`.

## Walking and looking by keys, mouse or thumb

`createWorldControls` of `runtime/visitor/world-controls.js` ([A world](world.md)). Generic first-person world input bindings: touch virtual joystick + look drag + tap picking, mouse drag + Pointer Lock with release cooldown + double-click escape, keyboard movement key tracking with double-Space flight toggle, and press-and-hold vertical flight buttons.

```js
import { createWorldControls } from 'roamwright/runtime/visitor/world-controls.js';

const keys = new Set(), // what is pressed, read by whoever moves the visitor
  controls = createWorldControls({
    canvas,
    keys,
    pad: { x: 0, y: 0, up: 0, joyId: -1, lookId: -1 },
    isPlaying: () => true,
    look: (across, up) => console.log('turned by', across, up),
    onTap: (x, y) => console.log('pressed at', x, y),
  });
controls.dispose();
```

**Gives back:** `dispose`, `resetDoubleSpace`. **Ends:** `dispose()`.

## Where a place of the data stands, and where one arrives at it

`placeSpot` of `runtime/visitor/place-spot.js` ([Groups and places](place.md)). Where a place written as data stands: at its own spot, or so far from an anchor; and where one who travels there is set down.

```js
import { placeSpot } from 'roamwright/runtime/visitor/place-spot.js';

placeSpot({ off: [4, -10], arrive: [4, 2] }, { x: 100, z: 200 }); // { x: 104, z: 190, ax: 104, az: 202, aup: undefined }
```

**Gives back:** Metres; null without a spot or an anchor.
