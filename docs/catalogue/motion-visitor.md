---
title: motion/visitor
---

# motion/visitor

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/visitor/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A cave's or a gate's mouth that leads to another place, in something that moves or stands still

`createGateInRock` of `motion/visitor/gate-in-rock.js` ([Parts](part.md)). A gate into what is inside a rock or a wall: whether one who walks or flies has gone in at it, and where one who comes out is set down. It is asked in the gate's own frame, so it may go with a thing that moves.

```js
import { createGateInRock } from 'roamwright/motion/visitor/gate-in-rock.js';

const gate = createGateInRock({ a: 0, at: [40, 0, 0], y: 0, half: 3, height: 6, depth: 10 });
gate.enters(36, 2, 0); // false: he was there already
gate.enters(60, 2, 0); // false, and he is outside
gate.enters(35, 2, 0); // true: he has come in
```

**Gives back:** `enters` is asked each frame and says yes once, for one who was outside before; `disarm` holds whoever is in it now to be there already; `before` is where one who leaves is set down, and `facing` the way out, radians.

## A spot before each place of a world from which a visitor sees it, clear of walls and trees

`createPlaceStands` of `motion/visitor/place-stands.js` ([A world](world.md)). Where a visitor is set down at a place of a world, just over the ground and with the place before them: some metres out from the main door of a house one walks into, else beside the place where nothing stands about them and nothing hides it. The same place gives the same stand each time, so that its address opens on the same sight. Worker-safe.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createPlaceStands } from 'roamwright/motion/visitor/place-stands.js';

const spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 });
const standAt = createPlaceStands({ spaces, towards: { x: 0, z: 0 } });
standAt({ name: 'The old mill', x: 40, z: 0, reach: 8 }); // { eye: [26, 1.8, 0], look: [40, 2.4, 0] }
```

**Gives back:** Finds a place's: `[x, y, z]`, `y` the height itself; null where there is no room anywhere about it.

## A visitor set down facing what they came to see

`sceneMarkersIn` of `motion/visitor/marker-arrival.js` ([A page](page.md)). Where a visitor is set down so that they face the marker of a scene to be watched near the place they go to: a space's own way in, or a place's, is kept where its marker is already in the middle of the view, and moved round it where it is not (`arriveFacingMarker` in `runtime/visitor/marker-framing.js`).

```js
import { sceneMarkersIn } from 'roamwright/motion/visitor/marker-arrival.js';

const well = { id: 'well', ground: () => 0, origin: { x: 0, z: 0 }, group: {} },
  marks = sceneMarkersIn(well, [{ space: 'well', pos: { x: 6, z: -9 } }], { spaces: { well }, where: () => null });
console.log(marks.length); // 1: where its marker stands, on the ground of that space
```

## A visitor who flies in at a door

`createCloseQuarters` of `motion/visitor/close-quarters.js` ([Parts](part.md)). Flying into a building and about in it: how near a flyer is to going in at a door, or that they are within, and which way that door draws them, so that one who flies at it goes through it and not against the wall beside. `createPlayer` asks it as `quarters` of its space: near a door and indoors it flies slowly and closer to the walls than under the open sky.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { createCloseQuarters } from 'roamwright/motion/visitor/close-quarters.js';

const school = {
  name: 'School',
  at: [0, 0],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
};
const quarters = createCloseQuarters([readBuilding(school)]);
quarters({ x: 6.8, y: 4, z: 13, yaw: 0 }).share > 0; // true: before the door, and looking at it
quarters({ x: 6.8, y: 4, z: 13, yaw: Math.PI }).share; // 0: looking away
```

**Gives back:** Where a flyer is, `y` at their eyes: `share` is 0 under the open sky and 1 within or in a door, and the rest are the metres to the middle of the way through that door. The same object is given each time.

## A visitor who walks and flies, on a desk and on a phone

`createWalkAndFly` of `motion/visitor/walk-and-fly.js` ([A page](page.md)). Going about a world in the first person, ready made: the player (`motion/visitor/player.js`) and the bindings (`runtime/visitor/world-controls.js`) joined, on foot or on the wing. W A S D or the arrows go, the mouse looks, Shift goes faster, F or Space twice changes between flying and walking, Space jumps or rises, Q sinks, Esc or a double click frees the mouse; on a touch screen a stick comes up under the left thumb, and two buttons rise and sink while one flies. `createKeyGuide` tells these keys on the page.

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

**Gives back:** `update` moves the visitor and the camera, once a frame; `begin` sets off from where the camera is, on the wing unless told `false`; `arrive` sets them down in flight before a place, facing it, over what stands in between; `hover` sets them down in flight at an eye chosen beforehand, looking where it says; `stand` puts them on their feet at a place, `y` at their eyes; `letGo` drops every key and finger, when the page turns under them; `touch`: the stick and the buttons, for a page that puts them among its own; `where` is the visitor, or the camera while nobody goes about. **Ends:** `dispose()`.

## A visitor who walks, swims, climbs steps and flies

`createPlayer` of `motion/visitor/player.js` ([A world](world.md)). First-person walking and flight over terrain, water and raised surfaces.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createPlayer } from 'roamwright/motion/visitor/player.js';

const spaces = createSpaces(
    { id: 'meadow', bound: 500, waterLevel: -10 },
    { deckCellSize: 24, colliderCellSize: 16, maxRadius: 1 },
  ),
  player = createPlayer(spaces);
player.input.forward = 1;
player.update(1 / 60);
```

**Made of:**

- `motion/visitor/walker-drop.js`: What a walker's own height does when the ground drops away: a true fall, whatever its height, and legs that take it up.

## A world of any size held by what is near alone, which nobody sees come or go

`createWorldComers` of `motion/visitor/world-comers.js` ([Parts](part.md)). What a world holds only while somebody is near it: each thing is made as the visitor comes near or is about to, stands before it is within its reach, and is let go again behind their back, from the page and from the card. How much a world holds then depends on where one is in it, and not on how large it is.

```js
import * as THREE from 'three';
import { letGo } from 'roamwright/math/numbers/array-room.js';
import { createWorldComers } from 'roamwright/motion/visitor/world-comers.js';
import { isShown } from 'roamwright/rendering/camera/shot-sight-picture.js';

const comers = createWorldComers(),
  letGo = () => {}, // disposes of what was made
  shed = { x: 40, y: 0, z: 0, radius: 28, reach: () => 260 }, // seen from 260 m
  sheds = comers.add([{ ...shed, make: async () => new THREE.Group(), stand: group => ({ show: isShown => (group.visible = isShown), letGo }) }]);
comers.follow(1 / 60, new THREE.Vector3()); // each frame, `createWorld` does it for `world.comers`
await comers.readyBefore({ x: 900, z: -1200 }); // before somebody is set down there
sheds.drop();
```

**Gives back:** `add` takes more of them, and gives those of them that are within their reach and how to be rid of all; `near` gives those of everybody: whoever does not stand (`stands`) is late; `follow` looks what is due and makes some of it; `makeSome` works until the clock says so, true once nothing near is lacking; `readyBefore` has all made that is seen from a place, and what lies behind whoever will `look` that way right after it; null where it is; `isWithin` says whether a place lies in one of the houses; `foresee` begins with a place somebody may go to in a moment.

## An end of the world without a wall

`borderBeside` of `motion/visitor/soft-border.js` ([Matter and motion](matter.md)). The end of a land that nobody runs against: whoever goes on toward it grows slower and slower and stands before it, walking or flying, and turns back as freely as ever. It is a square or a circle about a middle, or runs beside all ways and places one may visit, as far from each (`borderBeside`).

```js
import { borderBeside, slackenAtBorder } from 'roamwright/motion/visitor/soft-border.js';

const player = { x: 460, z: 0, vx: 5, vz: 1 };
slackenAtBorder(player, { cx: 0, cz: 0, bx: 470, bz: 470 }, 40, 5); // vx is 1.25, vz as it was
const border = borderBeside({ lines: [[[0, 0], [900, 0], [900, 700]]], reach: 100 });
border.away(300, 80); // 80
```

**Gives back:** `away`: metres from a spot to the nearest of them, 0 within an outline; `out` then holds the nearest point. `extent`: the oblong all of the land within the border lies in. **Shown by:** [bilkent/around/hold.js](../../examples/bilkent/around/hold.js).

## Nobody ever seen sitting on a chair that is not there yet

`createPlacesLaid` of `motion/visitor/places-laid.js` ([Parts](part.md)). Where something people rest at is still to come: the chairs of a terrace, a counter, the furniture of a room. Whoever sits, leans or queues there is drawn only once it stands, and both come into view as one, over half a second. A world has one of these (`world.comers.places`); whatever lays things for people tells it, and a crowd asks it, so that a world itself need say nothing.

```js
import { createPlacesLaid } from 'roamwright/motion/visitor/places-laid.js';

const places = createPlacesLaid(),
  terrace = places.wait({ x: 4, z: 9, radius: 6 });
places.shareAt(4, 0, 8); // 0: nobody is drawn sitting there yet
terrace.come(places.slot()); // the chairs stand
places.follow(1); // once a frame
places.shareAt(4, 0, 8); // 1
```

**Gives back:** - `wait({ x, z, radius, holds })`: something is still to be laid within that round; `holds(x, y, z)` says of a point in it whether it belongs to it, or, as a number, how much of it is there already. It returns `come(share)`, once it stands: at once, or by a `slot`; the promise is kept when it is there whole; `again()`, when it is let go and will have to be laid anew; and `drop()`. - `keep({ x, z, radius, holds })`: a house, which stays and says by `holds` of each point how much of the furniture there is seen, 0 to 1; `come(share)` has a share grow, `changed()` tells that something was let go. `changes` counts all this: whoever asked needs not ask again until it is another number. - `slot()`: a share from 0 to 1 for what comes and for those at it alike, null where too many come at once. - `shareAt`: how much is to be seen of whoever rests there. `follow`: once a frame.

## The keys and the stick a visitor walks and flies by

`createPad` of `motion/visitor/walk-keys.js` ([Parts](part.md)). What a visitor asks for by the keys they hold and the thumbs on the glass, as `createPlayer`'s `input` takes it: which way, how fast, up or down, a jump. W A S D or the arrows go, Shift hurries, Space or E rises, Q or C sinks.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createPlayer } from 'roamwright/motion/visitor/player.js';
import { askBy, createPad } from 'roamwright/motion/visitor/walk-keys.js';

const { input, update } = createPlayer(createSpaces({ id: 'meadow', bound: 500 })),
  keys = new Set(['KeyW', 'ShiftLeft']),
  pad = createPad();
askBy(input, keys, pad); // straight on, at a run
update(1 / 60);
```

**Gives back:** The stick, -1 to 1 to the right (`x`) and downwards (`y`), the finger on it (`joyId`, -1 for none) and where that came down (`x0`, `y0`, pixels); the finger that looks about (`lookId`) and where it was last (`lx`, `ly`); `up`, the button that climbs (1) or sinks (-1); `lockFail`, whether the browser refused to hold the mouse; `mouseDown`, and where and when it was pressed (`downX`, `downY`, pixels, `downT`, milliseconds), since a short press that stays there is a click.

## To know that the visitor has stopped, before heavy work is done

`createViewerRest` of `motion/visitor/viewer-rest.js` ([Matter and motion](matter.md)). Whether a viewer has come to rest: stood within a small reach of one place for a while. What streams in by distance with a margin kept either way (so that it is not let go and asked for again at an edge) depends on the way the viewer came; once at rest, a stream can drop its margins and hold what is within reach of where the viewer stands, the same on every visit.

```js
import { createViewerRest } from 'roamwright/motion/visitor/viewer-rest.js';

const isAtRest = createViewerRest({ ms: 1500 });
const rests = isAtRest(eye.x, eye.y, eye.z, performance.now());
```

**Gives back:** `atRest(x, y, z, now)`: the viewer's place in metres and the clock in milliseconds; whether it has stood within `reach` of one place for `ms` or more.

## What lies ahead of a visitor, made ready before they are there

`createForesight` of `motion/visitor/foresight.js` ([Parts](part.md)). Where a visitor will be in a moment, from where they are and how they go: what takes long to make ready is begun for there, and stands when they come.

```js
import { createForesight } from 'roamwright/motion/visitor/foresight.js';

const foresight = createForesight();
// each frame:
const soon = foresight.follow(dt, camera.position); // the places they pass in the next seconds, the last the farthest
if (soon.some(([x, , z]) => Math.hypot(x - door.x, z - door.z) < 12)) openRoom(door);
```

**Gives back:** `soon`: the places ahead, the nearest first, written anew by each `follow`; none for one who stands or was set down just now.

## Where the visitor will be in a second, to have the ground ready

`createGroundLookahead` of `motion/visitor/ground-lookahead.js` ([Matter and motion](matter.md)). Guesses where somebody on foot will be in a moment, so that what lies there can be built before they come.

```js
import { createGroundLookahead } from 'roamwright/motion/visitor/ground-lookahead.js';

const ahead = createGroundLookahead({ seconds: 1, maxDistance: 30, smoothing: 4, jumpDistance: 20, maxGap: 0.5 });
```

**Gives back:** Gives the place for where one is now; the same point is returned every time.
