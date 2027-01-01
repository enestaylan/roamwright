---
title: rendering/premises
---

# rendering/premises

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/premises/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A building one walks into through its own door, with rooms, stairs and furniture

`createWalkInBuilding` of `rendering/premises/walk-in-building.js` ([Groups and places](place.md)). A building one walks into, out of a plan as data: its outside stands at once, made by a worker where there is one; the plan of its rooms is read and they are built as somebody comes near, behind the very doors and windows one sees them by, and only those that can be seen are drawn. There is no loading and no other scene: a walker goes in at the door.

```js
import { createWalkInBuilding } from 'roamwright/rendering/premises/walk-in-building.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const plan = {
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
};
const kit = createWalkInKit({ mirrored: skyTexture }),
  building = createWalkInBuilding({ plan, kit, parent: scene, spaces });
// each frame:
kit.update(dt, daylight); // the sky's light now, as `updateRoomLight` takes it
building.update(dt, { camera, bodies: [visitor] });
```

**Gives back:** `ready` once its outside stands and bars the way: at once without workers. `building` is what is known of it: from then on what is `told` of a `houseShell`, and once somebody has come near the building as `readBuilding` gives it, which `whole` reads there and then for whoever cannot wait. `update` takes who is near its doors as `bodies` (`{ x, y, z, vx, vz, radius }`, y their feet), and as `visitor` the one of them whose `vx` and `vz` a revolving door may turn, whose `y` a lift raises, as it does that of all who stand in it, and whose look the camera's is, and as `lightDir` where the sun or moon stands, a unit; `soon` tells where the eye will be in a moment (`createForesight`), and what one is making for is built before they are there; `settle` waits for the rooms begun; `told` counts the rooms drawn now, those built, those whose walls had to be built in the frame that showed them, whether the eye is in one of them and whether the first rooms seen on this approach have been furnished. An arrival waits for the furniture and baked light of the rooms in sight. From outside, painted panes cover unfinished rooms. From inside, the view out stays clear. **Ends:** `dispose()`.

**Made of:**

- `rendering/premises/drawn-cell.js`: One room of a building as meshes, with what lies open over it: its walls at once, under an even light, then its furniture and the light its windows and lamps give, piece by piece over the next frames.
- `rendering/premises/drawn-door.js`: A door of a building as meshes, moved by whoever comes to it: hinged, sliding or revolving.
- `rendering/premises/drawn-lift.js`: A lift of a building as meshes: its cabin with its own doors, going up and down in its shaft; the name of the storey it is at, within and beside each landing's doors; and the doors of the landings, which open where it stands and nowhere else.
- `rendering/premises/drawn-shell.js`: The outside of a building one walks into, as meshes, with a pane in every window: painted, or clear where the room behind it is there.
- `rendering/premises/late-light.js`: What a light worked out some frames after a mesh was drawn needs of it: its corners, and its light turned as the building stands.
- `rendering/premises/walk-in-rooms.js`: The rooms of a building one walks into, with their doors and lifts: built as somebody comes near, behind the very doors and windows one sees them by, and only those that can be seen are drawn.

## A hedge, a green wall or a heap of leaves that costs less from afar

`thinWithDistance` of `rendering/premises/thin-with-distance.js` ([Parts](part.md)). Draws less of a thing made of many alike pieces the farther one stands from it: a wall of plants with half its leaves from across a hall. Its pieces must lie in the geometry so that every first part of them is spread over the whole, as `plantWall` lays its leaves.

```js
import { BoxGeometry, Mesh } from 'three';
import { shareAt, thinWithDistance } from 'roamwright/rendering/premises/thin-with-distance.js';

const leaves = new BoxGeometry(4, 3, 0.2, 40, 30); // in its place what `plantWall` lays
thinWithDistance(new Mesh(leaves)); // all of it up to 6 m, a third of it from 30 m
```

**Gives back:** The same. A mirror or a second eye draws it by its own distance; its shadow is that of the least share.

## A marble floor that mirrors the lamps over it at next to no cost

`gleamMaterial` of `rendering/premises/gleam-material.js` ([Matter and motion](matter.md)). Lamps mirrored in a polished floor. Nothing is drawn twice for it: each lamp has one flat piece that is laid where the look to it meets the floor, as large as the lamp is seen there and as soft as the floor is smooth, drawn out towards whoever looks, the brighter the flatter they look along the floor. What stands on the floor hides it.

```js
import * as THREE from 'three';
import { floorGleams } from 'roamwright/geometry/premises/floor-gleams.js';
import { gleamMaterial, gleamMesh } from 'roamwright/rendering/premises/gleam-material.js';

const lamp = { x: 2, z: 3, up: 3.2, long: 0.2, wide: 0.2, isRound: true, y: 0, sheen: 0.011, room: [0, 0, 6, 8] },
  material = gleamMaterial({ light: new THREE.Color(1, 0.9, 0.76) }),
  mesh = gleamMesh(floorGleams([lamp]), material); // null where no floor is polished
```

## Buildings of a plan's kind that nobody goes into: neighbours, a skyline of a campus, what is not told from within yet

`standClosedHouses` of `rendering/premises/closed-houses.js` ([A world](world.md)). Buildings that stand closed: only their outsides, out of the same plans as those one walks into (`createWalkInBuilding`), with a painted room behind every window. Many of them are a few draws, for what lies near one another is one mesh.

```js
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const kit = createWalkInKit({ mirrored: skyTexture }),
  shed = {
    name: 'Shed',
    at: [30, -12],
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8, barred: true }] } }],
  };
standClosedHouses({ plans: [shed], kit, parent: scene });
```

**Gives back:** `houses` as `addHouses` takes them, their outlines in the world; `ready` once the shells stand. Call `update(camera, level.reach)` each frame. Infinity keeps every fitting. Await `settled()` for a still. **Ends:** `dispose()`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## The materials of buildings one walks into, lit by their windows and lamps

`createWalkInKit` of `rendering/premises/walk-in-kit.js` ([Groups and places](place.md)). What all buildings that are walked into share: their materials out of doors and indoors, the glass, and the one light of their rooms by the hour. Made once for a page: each material is a shader of its own.

```js
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const kit = createWalkInKit({ mirrored: skyTexture });
kit.update(dt, daylight); // once a frame: the sky's light now, as `updateRoomLight` takes it
```

**Gives back:** `inside.city` for what is built of `CityFaces`, the others for `GeometryBuilder`s; `glass` the uniforms of the painted panes and the clear exterior windows; `lampLight` the colour of the rooms' lamps, as bright as they burn now. `samples` gives what the card links their outsides by before they are made; `awaited` has the houses somebody waits to look into, whose rooms go before all else; `turns`, `furnisher` and `bakeWorker` are for who builds rooms with it. **Ends:** `dispose()`.

## The sun's shadows in a hall of many things without drawing every one of them

`isLitBy` of `rendering/premises/sunlit-things.js` ([Groups and places](place.md)). Which things of a room throw a shadow now: those the sun, or the moon, can reach by a window, an open side, a door or a roof light. All others stand in the shade of the house itself, and drawing them once more into the sun's shadow changes nothing one sees: in a hall of a hundred tables they were half of what a frame cost.

```js
import * as THREE from 'three';
import { isLitBy } from 'roamwright/rendering/premises/sunlit-things.js';

const table = new THREE.Box3(new THREE.Vector3(-0.5, 0, 1), new THREE.Vector3(0.5, 0.8, 2)),
  opening = { x: 0, y: 1.5, z: 0, w: 1.2, h: 1.4, nx: 0, nz: 1 };
isLitBy(opening, table, { x: 0, y: 0.6, z: -0.8 }); // true: its shadow is worth drawing
```

**Gives back:** Whether light that comes in by the opening may fall on something of the box: never false where it does.

## Inner parts that several share

- `rendering/premises/coming-in.js`: Has things come into view whole and at once with whoever rests at them: sent to the card and linked unseen, then dissolved in over half a second.
- `rendering/premises/drawn-around.js`: What stands outside a building and belongs to it, as meshes: its porches, decks, colonnades and bridges, drawn at once with its walls, and its things (canopies, letters, lamps, tables and their chairs), which the workers make and which come whole, with whoever sits at them.
- `rendering/premises/read-in-turns.js`: Reads the plan of a house on the page a little in each frame, among all else that the houses' kit is making: a great house takes a tenth of a second.
