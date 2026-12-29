---
title: motion/rooms
---

# motion/rooms

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/rooms/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A door that opens as somebody walks through and falls shut behind him

`createDoorSwing` of `motion/rooms/door-swing.js` ([Parts](part.md)). How a door swings for whoever comes to it: a leaf on its hinge, pushed ahead of a body that walks through (or drawn open before it, where the leaf can only come towards it), held while anyone is in its way, and falling to behind them. The leaf is never where a body is. Pure: no meshes, no world; it is told who is near and says how far the leaf stands open.

```js
import { createDoorSwing } from 'roamwright/motion/rooms/door-swing.js';

const door = createDoorSwing({ x: 9.5, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width: 1, height: 2 });
door.step(dt, [{ x: 10, y: 0, z: -0.8, vx: 0, vz: 1.2, radius: 0.3 }]); // each frame, with whoever is near
const { angle } = door;
```

**Gives back:** `angle` is how far the leaf stands open now; `by` who it opens for, `side` the way it goes for them (1 or -1). `step` moves it and answers whether it moved. `hold(angle)` keeps it open for a script, `hold(null)` lets it go. `settle` puts it back as it was built, at once. `crosses` says whether a straight step from one point to another goes through the leaf, `bars` whether a circle at a point touches it where it stands.

## A door that revolves, pushed by whoever walks through it or driven by a motor, or a turnstile

`createDoorRevolving` of `motion/rooms/door-revolving.js` ([Parts](part.md)). How a door of wings about a shaft turns for whoever goes through it: pushed on by the one who walks in it, or driven slowly as somebody comes, never into the back of anyone, and left to run down until its wings close both its mouths again. It is asked and answers as a leaf on a hinge does (`door-swing.js`), so whatever hangs the one can hang the other. Pure: no meshes, no world.

```js
import { createDoorRevolving } from 'roamwright/motion/rooms/door-revolving.js';

const door = createDoorRevolving({ x: 0, z: 0, y: 0, nx: 0, nz: 1, radius: 1.1, height: 2.2 }),
  walker = { x: 0.6, y: 0, z: 1, vx: 0, vz: -1.1, radius: 0.24 };
door.carry(walker, walker); // in the drum one goes round with the door, and not against its shaft
door.step(0.016, [walker]); // each frame; then turn what is drawn by `door.angle` about the upright
```

**Gives back:** `angle` is how far its wings are turned about the upright, `rate` how fast they go. `step` moves them and answers whether they moved; `hold(angle)` keeps them at an angle for a script, `hold(null)` lets them go; `settle` closes its mouths at once. `crosses` says whether a straight step goes through a wing, `bars` whether a circle at a point touches one. `carry` writes into `out.vx` and `out.vz` how one in the drum goes round with it, or on its threshold steps clear of a wing, in place of straight on, and answers whether it did. `passage` gives the line of a walk through it, `[x, z]` each, in by the mouth at `side` (1 at `nx, nz`, -1 opposite) and out by the other, for people who go by a route.

## A door that slides open for whoever comes, as a shop's or a station's

`createDoorSliding` of `motion/rooms/door-sliding.js` ([Parts](part.md)). How a door slides for whoever comes to it: its leaves draw apart as soon as somebody is near and going its way, stay open while anyone is in it, and close behind them. It keeps to the contract of `createDoorSwing` (door-swing.js), so that what drives doors need not know which it has. Pure: no meshes, no world.

```js
import { createDoorSliding } from 'roamwright/motion/rooms/door-sliding.js';

const door = createDoorSliding({ x: 0, z: 0, y: 0, nx: 0, nz: 1, width: 1.8, height: 2.3 });
door.step(1 / 60, [{ x: 0, y: 0, z: 1.5, vx: 0, vz: -1.2, radius: 0.3 }]);
door.angle; // how far it stands open, 0 shut to 1
```

**Gives back:** `angle` is the share of its way that is open, 0 to 1; the rest as `createDoorSwing` has it.

## A door, a gate or a shutter that opens and shuts on a cue

`createCalledDoor` of `motion/rooms/called-door.js` ([Parts](part.md)). A door that a script opens and shuts, with nobody's hand on it: the leaf of a house that lets in whom it chooses, a gate a guard has open in a film. It gathers way, slows before it is as far as it goes and comes to its frame softly, and a wide leaf goes more slowly than a narrow one, as every door of the engine's (`door-swing.js`). It is told by a share, so a cue needs no angle. Pure: it says how far the leaf stands open, and whoever drew it turns it.

```js
import { Group } from 'three';
import { createCalledDoor } from 'roamwright/motion/rooms/called-door.js';

const hinge = new Group(); // the leaf hangs in it
const door = createCalledDoor({ width: 1.2 }, angle => (hinge.rotation.y = angle));
door.open(); // on a cue; `door.open(0.4)` leaves it ajar, `door.open(0)` lets it fall to
door.tick(0.016); // each frame, the seconds since the last
door.reset(); // shut at once, for a scene that starts again
```

**Gives back:** `open` says how far it is to stand open from then on, 0 to 1; `tick` moves it and answers whether it moved; `reset` shuts it at once.

## A file of people led through a tunnel, one behind the other

`createPassageTravel` of `motion/rooms/passage-travel.js` ([Groups and places](place.md)). Swept, seekable movement through connected cuts.

```js
import { createPassageTravel } from 'roamwright/motion/rooms/passage-travel.js';

const trip = createPassageTravel(route, [{ actor, from: 3 }], [{ upright: false, seconds: 2 }, { advance: 2, seconds: 3 }], { upright: true });
trip.seek(3.5); // at any second, forward or back
```

**Made of:**

- `motion/rooms/passage-plants.js`: Fits each loaded patch once per plant.
- `motion/rooms/passage-rise.js`: Roll from knees to soles over the last two planted toes.

## A lift called by whoever comes to it, on a phone as with keys, and told its storey by a look at the button

`createLiftCallers` of `motion/rooms/lift-callers.js` ([Parts](part.md)). Who calls a lift, and where to, with no key to press: whoever comes to its doors or waits before them calls it, and one within chooses a storey by looking at its button. Pure: no meshes, no world.

```js
import { createLiftCallers } from 'roamwright/motion/rooms/lift-callers.js';
import { createLiftRun } from 'roamwright/motion/rooms/lift-run.js';

const stops = [0, 3.6],
  run = createLiftRun({ stops }),
  callers = createLiftCallers({ run, stops, wide: 1.4, deep: 1.4, front: 0.95, door: 0.9 });
callers.step(1 / 60, [{ off: 0, out: 2, up: 3.6, comes: 1.2 }]); // somebody walks towards its door on the upper floor
console.log(run.calls.has(1)); // true
```

**Gives back:** `step` takes each of the people about as `off` and `out`, metres across from the cabin's middle and out from it through its door, `up`, the height of their feet, and `comes`, metres a second towards it; and the `gaze` of one within as a ray in the same frame, from the cabin's floor. `gazed` is the button looked at now, `share` how much of the time it takes has gone.

## A lift that comes when it is called and carries whoever stands in it

`createLiftRun` of `motion/rooms/lift-run.js` ([Parts](part.md)). How a lift runs: it comes where it is called, draws its doors apart, waits, shuts them behind whoever went in and carries them on, to the storey they choose, or from one to the next if they choose none. Pure: no meshes, no world.

```js
import { createLiftRun } from 'roamwright/motion/rooms/lift-run.js';

const lift = createLiftRun({ stops: [0, 3.6, 7.2] }); // metres
lift.call(2);
for (let i = 0; i < 1200; i++) lift.step(1 / 60);
console.log(lift.y); // 7.2
```

**Gives back:** `y` is the height of its floor now, `open` the share its doors stand apart, 0 to 1, and `at` the stop it stands at or left last; `goal` is the one it goes to. `call` has it come to a stop, or go to it for one who `isAboard`. `step` is told whether somebody is `aboard` and whether somebody stands in the doors, and says whether anything moved.

## A visitor who asks at a doorway to go out by it

`createRoomExits` of `motion/rooms/room-exits.js` ([Groups and places](place.md)). The ways out of a room or any other place entered from outside. A visitor leaves when they ask to, never by walking: one who asks at a doorway goes out by that door, to where it leads, and one who asks anywhere else goes back the way they came. Pure: no meshes and no page; it is told who the visitor is and says by which door they go.

```js
import { createRoomExits } from 'roamwright/motion/rooms/room-exits.js';

const { leave, roomExits } = createRoomExits({ visitor: player, eye: () => 1.6, space: () => 'cellar', playing: () => false, back() {} });
leave(); // the key or the button that leaves a place
```

**Gives back:** `leave()`: what the key or button that leaves a place calls. `roomExits(origin, doors, go)`: one room's ways out. `doors` are `{ x, z, y }` in the frame of `origin` (`y` the door's floor, 0 if left out) with whatever else `go(door)` needs to take the visitor out by one. It gives `arrive()`, for when the visitor comes in, `tick()`, every frame they are inside, and `leave(door)`, for a room that sends them out by itself. They go once: no door is offered again before the next `arrive`.

## A visitor who flies through a room without passing through its furniture

`measureRoomAir` of `motion/rooms/room-air.js` ([Groups and places](place.md)). The free air of a room, measured from what stands in it: a visitor who flies indoors passes over a table, under a lintel and up into a dome, and is stopped by a wall, a lamp or a shelf, as each really stands. Nothing is set by hand for a room.

```js
import * as THREE from 'three';
import { measureRoomAir } from 'roamwright/motion/rooms/room-air.js';

const room = new THREE.Group();
room.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), material));
room.updateMatrixWorld(true);
const air = measureRoomAir(room, { cx: 0, cz: 0, bx: 3, bz: 3 });
const isTaken = air.filled(1, 0.3, 0); // at the table's side
```

**Gives back:** - `filled`: whether something stands at a point. What lies beyond the measured room counts as filled. - `pressed`: how many cells of a flyer's body, with the eye at the point, are filled. - `fly(from, to)`: brings `to` back to where a flyer coming from `from` gets, sliding along what is in the way. True if stopped.

## Doors that open for the people of the world too, their hand on the handle

`createDoorBodies` of `motion/rooms/door-people.js` ([Groups and places](place.md)). The people of a world as its doors know them: who is in the room and where their walk takes them (`createDoorBodies`), for the doors' swing (`door-swing.js`), and the hand a person lays on the leaf that opens for them (`createDoorHands`). Neither makes anything in a frame once each person has been met.

```js
import { createDoorBodies } from 'roamwright/motion/rooms/door-people.js';

const bodies = createDoorBodies({ actors: [actor], space: () => 'hall', visitor: () => eye });
const { list, count } = bodies(dt); // each frame, for the doors that swing
```

**Gives back:** The bodies in the space now, in a list kept from frame to frame.

## People who wait in line before a narrow stair or a gate

`createPassageQueue` of `motion/rooms/passage-queue.js` ([Groups and places](place.md)). Single-file movement through a narrow passage, in metres along its floor.

```js
import { createPassageQueue } from 'roamwright/motion/rooms/passage-queue.js';

const queue = createPassageQueue({ count: 6, start: 0, end: 20, barrier: 8 });
```

## Somebody who crawls or walks through a tunnel, his hands on its floor

`createPassageSurface` of `motion/rooms/passage-route.js` ([Groups and places](place.md)). Contacts and routes over cuts made with buildPassage.

```js
import { buildPassage } from 'roamwright/geometry/towns/passage-cut.js';
import { createPassageRoute, createPassageSurface } from 'roamwright/motion/rooms/passage-route.js';

const half = 1.3,
  cut = buildPassage({ stations: [{ x: 0, z: 0, floor: 0, half }, { x: 0, z: 10, floor: 1.2, half }] });
const way = createPassageRoute([createPassageSurface(cut)]);
```

**Gives back:** The passage's line, and the heights of its floor and its roof.
