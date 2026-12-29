---
title: rendering/marks
---

# rendering/marks

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/marks/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A name that is read near by and fades far off

`createLabelRange` of `rendering/marks/label-range.js` ([Matter and motion](matter.md)). From how far a name over somebody or something can be read, and which of several is the nearest.

```js
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';

const names = createLabelRange(30, 60);
```

**Gives back:** `opacity(distance, limit)`, 0 to 1; and `selection()`, which finds the nearest member of a group in view each frame. **Shown by:** [scenes.js](../../examples/scenes.js).

## A name with a smaller line under it, painted for a sign over a place

`renderNameplateCanvas` of `rendering/marks/nameplate-canvas.js` ([A world](world.md)). Two-tier nameplate canvas rendering and balanced subtitle wrapping. Shared by `nameplates.js` and headless canvas tests.

```js
import { renderNameplateCanvas } from 'roamwright/rendering/marks/nameplate-canvas.js';

const { canvas: plate, plateH } = renderNameplateCanvas('Old Harbour', 'where the salt ships land', '#d8c49a');
```

**Gives back:** `canvas`, `plateH`, `plateWide`.

## A pillar of light over a place the visitor may go to

`createWaypointBeacons` of `rendering/marks/waypoint-beacons.js` ([Parts](part.md)). Waypoint beacons: pillars of coloured light standing on the places a visitor may go to, seen from afar over roofs and trees. Each finds its own height: in the open it rises over what stands about it (read back by `heightProbe`) and over the rim of a basin it stands in, so that it shows from outside; under a roof it is as tall as it is given. Near the eye they give the place room: a beacon close by stands short, rising to its height with distance, and of those in the open near the eye only a few, apart from one another on the screen, are drawn at once, the rest narrowing away until the view moves (beacons far off, as from the air, are all drawn). A beacon may be given a look of its own, one that goes out altogether with distance and as the eye rises over its foot, so that from the air a skyline of them reads as the town.

```js
import { createWaypointBeacons } from 'roamwright/rendering/marks/waypoint-beacons.js';

const beacons = createWaypointBeacons({ camera, ground: () => 0, heightProbe: async () => 6, time: () => 0, night: () => 0 });
```

**Gives back:** `favour` names the beacon drawn first however crowded (the one the visitor is led to), or none. **Shown by:** [scenes.js](../../examples/scenes.js).

## Names that float over people's heads and never lie over one another

`createNameplates` of `rendering/marks/nameplates.js` ([A world](world.md)). Distance-faded, collision-free floating nameplates for cast actors and named crowd groups: wraps long subtitles onto two lines, renders crisp canvas textures at a paced per-frame budget, defers `renderer.initTexture` uploads by one frame to avoid GPU stalls, avoids HUD regions and neighbouring labels (with shoulder fallback), and smoothly fades opacity.

```js
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';
import { createNameplates } from 'roamwright/rendering/marks/nameplates.js';

const names = createNameplates({
  ...{ camera, renderer, labelRange: createLabelRange(5, 60), actors: [actor], getFrame: () => frame },
  ...{ getViewportWidth: () => innerWidth, getViewportHeight: () => innerHeight },
});
```

**Gives back:** `onPlates`, `updatePlates`.

**Made of:**

- `rendering/marks/label-layout.js`: Keeps names and marks on the screen from lying over each other: the first placed keeps its room, a later one is told to try elsewhere.

## One name over a troop, a crowd or a flock, held by its nearest member

`createNameplateGroups` of `rendering/marks/nameplate-groups.js` ([A world](world.md)). Shared nameplate anchors for crowds, formations, or flocks: each named group attaches one anchor record and offers its members each frame so the nearest visible standing member carries the group's single nameplate.

```js
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';
import { createNameplateGroups } from 'roamwright/rendering/marks/nameplate-groups.js';

const plates = createNameplateGroups({ labelRange: createLabelRange(5, 60), getCamera: () => camera, getFrame: () => frame });
const watch = plates.attachGroup({}, { name: 'Harbour Watch', sub: 'Third Company', color: '#88d0ff' });
```

**Gives back:** `groupList`, `attachGroup`, `considerMember`, `releaseGroup`, `clearGroups`.

## Shafts of light that show where something is to be seen

`projectWaypoint` of `rendering/marks/scene-markers.js` ([A world](world.md)). Marks a visitor can walk up to: a shaft of light with a ring on the ground and a title.

```js
import { createSceneMarkers, projectWaypoint } from 'roamwright/rendering/marks/scene-markers.js';

const labelRange = { far: 80, opacity: metres => 1 - metres / 80 };
const marks = createSceneMarkers({ camera, defaultParent: scene, labelRange, getViewport: () => ({ width: 1280, height: 720 }) });
const arrow = projectWaypoint({ x: 40, y: 0, z: -80 }, camera, { width: 1280, height: 720 }); // where on the screen it points
```

**Gives back:** `x`, `y`, `off`, `behind`.

## The films of a world to be found by walking up to them

`createStoryGuide` of `rendering/marks/story-guide.js` ([A world](world.md)). The way through a world's films: a marker stands where each is set and starts it when somebody walks in, a pointer on the page leads to the one suggested next, and a line says what to do. The markers are `createSceneMarkers`'; here is when they stand, what they start and what the page says.

```js
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';
import { createStoryGuide } from 'roamwright/rendering/marks/story-guide.js';

const valley = { id: 'valley', flyable: true, ground: groundAt },
  guide = createStoryGuide({
    films: [{ title: 'The ford at dusk', space: 'valley', marker: [2, 0] }],
    markers: { camera, defaultParent: scene, getViewport: () => ({ width: 1280, height: 720 }), labelRange: createLabelRange(4, 30) },
    space: () => valley,
    spaceOf: () => valley,
    placeOf: (film, out) => Object.assign(out, { x: 40, y: 0, z: -12 }),
    isSeen: () => false,
    begin: film => console.log(film.title), // somebody has stepped into its ring
    visitor: { player: { x: 0, y: 1.7, z: 0 }, isFlying: () => false },
  });
guide.stand();
guide.refresh();
guide.update(1 / 60, seconds); // each frame
```

**Gives back:** `stand` sets a marker at each film whose space stands and has none; `refresh` shows those that can be played; `suggest` picks the next anew; `arrived` disarms them, so that a light is stepped into and never woken in; `letGo` forgets those of a space that is gone.

## The names of places over the world, clear of the page and of one another

`createPlaceNames` of `rendering/marks/place-names.js` ([A page](page.md)). Floating 3D world-space place-name sprites with staggered canvas creation and next-frame GPU texture upload (preventing first-frame hitches), priority + distance sorting with zero per-frame allocations, HUD-margin and other-label avoidance, terrain/skyline occlusion, and smooth opacity fading.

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

## Who or what a visitor pressed in the world

`createScreenPicker` of `rendering/marks/screen-pick.js` ([A page](page.md)). What a tap on the world meets: the nearest person whose figure is under it, else the name of a place in the air, else nothing. It goes by where each stands on the screen, so that a figure of a few pixels can still be pressed; nothing is made for a tap.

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
