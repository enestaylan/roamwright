---
title: motion/solids
---

# motion/solids

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/solids/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A building of several storeys that one walks and flies through, held by its own floors, walls and doors

`createPrismField` of `motion/solids/prism-field.js` ([Parts](part.md)). The floors, walls, stairs and furniture of a building of several storeys, for whoever walks or flies through it: each an upright prism over a convex outline. A walker stands on the highest floor under them, goes up what is no higher than a step and is pushed out of all that stands in their way between foot and head; a flyer is kept out of everything, and comes through whatever door a walker does. Pure arithmetic.

```js
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';

const field = createPrismField([
  { points: [[0, 0], [0, 8], [6, 8], [6, 0]], y0: 2.7, y1: 3, floor: true }, // an upper floor
  { points: [[0, 0], [0, 0.2], [6, 0.2], [6, 0]], y0: 3, y1: 5.7 }, // the wall along its edge
]);
const takeAway = spaces.addOverhead(field); // walkers
spaces.solids.add(field); // flyers
```

**Gives back:** `ground` and `push` as `spaces.addOverhead` takes them, `clear` whether a walker has room at a point; the rest a solid for `createKeepOut`. **Shown by:** [bilkent/odeon/life.js](../../examples/bilkent/odeon/life.js), [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## A camera that does not film into a tree

`createInstanceSight` of `motion/solids/instance-sight.js` ([Parts](part.md)). Tells whether trees or rocks drawn as instances stand between the camera and what it films.

```js
import { createInstanceSight } from 'roamwright/motion/solids/instance-sight.js';

const sight = createInstanceSight();
```

**Gives back:** `add` a mesh, `obstructed` for a line of sight, `around` for a camera's own place, and `clear` for a place that is left.

## A floor with walls that carries whoever stands on it up and down

`liftedField` of `motion/solids/lifted-field.js` ([Parts](part.md)). A field of solids that goes up and down as one: the cabin of a lift, the platform of a stage. What stands on it is borne at its height now.

```js
import { liftedField } from 'roamwright/motion/solids/lifted-field.js';
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';

const floor = createPrismField([{ points: [[0, 0], [0, 2], [2, 2], [2, 0]], y0: -0.1, y1: 0, floor: true }]),
  cabin = liftedField(floor, { up: () => 3.2, low: 0, high: 7.2 });
console.log(cabin.ground(1, 1, 5)); // 3.2
```

**Gives back:** For `spaces.addOverhead` and `spaces.solids.add`.

## A flying camera or a bird that does not go through towers and mountains

`createKeepOut` of `motion/solids/keep-out.js` ([Matter and motion](matter.md)). Keeps what moves out of solids: a mountain, a tower, a floating mass that drifts and turns. A move is swept along its whole way, so that no speed jumps through a face, and goes on along the face it meets. Among buildings (`motion/solids/solid-shell.js`) a slow body comes as near as its own breadth, and so through a door; a fast one keeps further off.

```js
import { createKeepOut } from 'roamwright/motion/solids/keep-out.js';

const solids = createKeepOut();
```

## A flying visitor who rises in time before a cliff

`createReliefField` of `motion/solids/flight-relief.js` ([Matter and motion](matter.md)). The highest ground within a reach of any point of a land's height grid, as a coarse field of maxima. A flyable space hands it to the flyer as `flight.relief` (`resolveFlightCeiling` in `motion/solids/spaces.js`), so down in a gorge the flight ceiling clears the gorge's walls and the place can be seen whole, while over open country far from high ground the ceiling stays where it was. Pure and worker-safe: plain arithmetic over typed arrays.

```js
import { createReliefField } from 'roamwright/motion/solids/flight-relief.js';

const heights = Float32Array.from({ length: 21 * 21 }, (_, i) => (i % 21 > 14 ? 90 : 0));
const relief = createReliefField({ heights, stride: 21, x0: -500, z0: -500, spacing: 50, reach: 200 });
const highest = relief(100, 0); // within 200 m of there
```

**Gives back:** The highest ground within about `reach` of (x, z), in metres.

## A lying dragon, a wreck or a fallen tree that nobody walks through

`bodySolids` of `motion/solids/body-solids.js` ([Parts](part.md)). What of a great shape stops a walker: a dragon asleep, a fallen tree, a wreck. It is read from the shape's own corners, a row of boxes at a time, so that one can walk between a leg and a wing and under a raised neck.

```js
import { BoxGeometry } from 'three';
import { bodySolids } from 'roamwright/motion/solids/body-solids.js';

const log = new BoxGeometry(1.2, 1, 9, 2, 2, 18).translate(3, 0.5, 0);
for (const { x, z, hx, hz } of bodySolids(log.attributes.position.array)) console.log(x, z, hx, hz);
```

**Gives back:** The middle of each, and half its breadth and depth.

## A visitor or people standing on something that moves and turns under them

`createMovingGround` of `motion/solids/moving-ground.js` ([Parts](part.md)). Ground that drifts and turns: what a visitor walks on and is stopped by on a flying rock, a great raft or a beast's back. The ground is known in the thing's own frame; here it is asked in the world's.

```js
import { createMovingGround } from 'roamwright/motion/solids/moving-ground.js';

const raft = { position: { x: 100, y: 2, z: 0 }, rotation: { y: 0.4 } }, // a mesh or a group
  ground = createMovingGround(raft, { reach: 10, below: -1, above: 6, on: () => ({ heightAt: () => 0.3, blocked: () => false }) });
ground.at(101, 0, Infinity); // 2.3
```

**Gives back:** `at(x, z, ceiling)`, the height of its ground under a ceiling, or -Infinity; `wallBetween(x, z, toX, toZ, feet)`; and `point([x, z])`, a place of its own in the world.

## A way on foot round the stalls and wells of a square

`createWalkGrid` of `motion/solids/walk-grid.js` ([Matter and motion](matter.md)). Finds ways round what stands in a place, on a grid of cells one can walk on: for crowds that go to a gate, a well, a door.

```js
import { createWalkGrid } from 'roamwright/motion/solids/walk-grid.js';

const grid = createWalkGrid({ x: 0, z: 0, cells: 80, discs: [{ x: 4, z: 0, r: 2 }] });
```

## A whole town that hides what is behind it and that no flyer goes through

`blockField` of `motion/solids/block-field.js` ([A world](world.md)). A town's walls and houses for the eye and for whoever flies, as upright blocks: thousands of them make one solid that is asked in no time, because only the few about a point are looked at. The blocks are what `standingGround` tells of a building that says how `high` it is; walkers are stopped by the space's own colliders and feel nothing of these.

```js
import { createSpaces } from 'roamwright';
import { blockField } from 'roamwright/motion/solids/block-field.js';

const spaces = createSpaces({ id: 'town' });
spaces.solids.add(blockField([{ x: 4, y: 0, z: -9, halfWide: 3, halfDeep: 4, turn: 0.3, high: 7 }]));
```

**Gives back:** A solid for `createKeepOut` (`spaces.solids`). Its distance is never more than the true one, and right within twelve metres.

## Buildings that stop a flier exactly where they are drawn, their doors and arches open

`bakeSolidShell` of `motion/solids/solid-shell.js` ([Parts](part.md)). Buildings as they are drawn, for whoever flies among them: the faces of their own meshes, kept in squares of the ground, and how far a point is from the nearest. What is drawn stops a flier and nothing else does, so a door, an arch, a lane and a gate are open and a wall or a roof is not, without a number set by hand. For rock, whose broken face is best met at a distance, a baked field is the lighter way (`motion/solids/solid-field.js`). Pure arithmetic, worker-safe.

```js
import * as THREE from 'three';
import { bakeSolidShell, createSolidShell } from 'roamwright/motion/solids/solid-shell.js';

const { attributes, index } = new THREE.BoxGeometry(10, 10, 10),
  shell = createSolidShell(bakeSolidShell({ meshes: [{ position: attributes.position.array, index: index.array }] }));
```

**Gives back:** The middle and the step corners are told in; the squares, their first corner, how many each way, the faces in each (`starts` into `faces`) and the heights those lie between. Null where no face is large enough.

## Ground to stand on, decks, walls and the edge of the world

`createSpaces` of `motion/solids/spaces.js` ([A world](world.md)). Keep terrain heights, raised decks and collision queries together for each space the player can enter.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 });
spaces.space.ground(10, 20); // metres
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [small-world.js](../../examples/small-world.js).

## Halls, towers and walls that nobody flies through and that one can land on

`addDrawn` of `motion/solids/drawn-solids.js` ([A world](world.md)). Great buildings that stop who flies with the very faces they are drawn of, and carry who comes down on them: a hall with its domes and its porch, a tower, a town's wall, a landing stage. Their arches, gates and porches stay open. For the many houses of a town a few plain shapes each are the lighter way (`addHouses`).

```js
import { addDrawn } from 'roamwright/motion/solids/drawn-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'harbour', flyable: true, ground: () => 0 }),
  roof = new Float32Array([0, 6, 0, 0, 6, 9, 9, 6, 0]); // three corners to a face
const takeAway = addDrawn(spaces, [{ position: roof }]);
spaces.overhead.ground(2, 2, 50); // 6: one stands on it
```

**Gives back:** Takes them away again.

## Houses that nobody walks or flies through

`addHouses` of `motion/solids/house-solids.js` ([A world](world.md)). Houses that hold whoever goes about among them, from their footprints and a few plain shapes over them: a flyer is stopped at their walls, roofs and chimneys and set on them, and a walker walks round them, or over the roof they came down on.

```js
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'valley' });
const points = [[0, 0], [8, 0], [8, 6], [0, 6]],
  ridge = { points, y0: 7, slopes: [[0, 0.5, 7], [0, -0.5, 10]] }; // up from both long sides, half a metre to a metre
const takeAway = addHouses(spaces, [{ points, y0: 0, y1: 7, over: [ridge] }]);
```

**Gives back:** Takes them all away again. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js).

## How far a point is from a crag, a tower or a wall, for whatever must not fly into it

`solidRound` of `motion/solids/solid-field.js` ([Matter and motion](matter.md)). How far a point lies from a solid, inside or out: a signed distance baked from the solid's own closed mesh onto a grid, and plain shapes for towers and walls. What moves among solids is kept out of them by it (`motion/solids/keep-out.js`). Pure arithmetic, worker-safe.

```js
import { solidRound } from 'roamwright/motion/solids/solid-field.js';

const tower = solidRound({ x: 0, z: 0, r: 6, y0: 0, y1: 30 });
tower.distance(10, 5, 0); // four metres off
```

**Gives back:** The solid, for `createSolidField`.

## Roofs, chimneys and wedges that nobody flies through, cheaper than their faces

`solidUnder` of `motion/solids/sloped-solid.js` ([Matter and motion](matter.md)). Solids whose head slopes: a pitched roof, a wedge, a chimney, a ramp of earth. Each is what lies under some planes within a convex outline, so that a hipped roof is one shape and a distance to it a few multiplications; and many of them told as one, as a house is with all that stands on it.

```js
import { solidUnder, solidsTogether } from 'roamwright/motion/solids/sloped-solid.js';

const outline = [[0, 0], [8, 0], [8, 6], [0, 6]], // a gable: up from one long side and from the other, a metre to two
  gable = solidUnder({ points: outline, y0: 5, slopes: [[0, 0.5, 5], [0, -0.5, 8]] }),
  flue = solidUnder({ points: [[1, 1], [2, 1], [2, 2], [1, 2]], y0: 5, y1: 8 }),
  roof = solidsTogether([gable, flue]);
console.log(roof.topAt(4, 3), roof.topAt(1.5, 1.5)); // 6.5 on the ridge, 8 on the chimney
console.log(roof.distance(4, 8.5, 3) < 2); // true
```

**Gives back:** The solid, for `createKeepOut`, with `topAt(x, z)`: the height of its head there, -Infinity beside it. Its `distance` is exact over a face and a little short off a corner.

## The floor underfoot and the sounds about, the same question in a land and in a room

`stoneUnder` of `motion/solids/space-conditions.js` ([Parts](part.md)). What it is like at a point of a space: the floor underfoot and the sounds about. A land asks its own samplers; a room or a set says it of the whole of itself.

```js
import { heardAt, stoneUnder } from 'roamwright/motion/solids/space-conditions.js';

const cellar = { id: 'cellar', paved: true, surf: 0 },
  coast = { id: 'coast', pavedAt: (x, z) => x > 40, ambienceAt: (x, z, out) => Object.assign(out, { shore: 1, city: 0 }) };
stoneUnder(cellar, 0, 0); // true
heardAt(coast, 0, 0, {}).shore; // 1
```

**Gives back:** True on paving and rock.

## The height one stands at on bridges, quays and stairs over the ground

`createDeckSurface` of `motion/solids/deck-surface.js` ([Matter and motion](matter.md)). How high one stands where there may be floors over the ground: bridges, quays, stairs, platforms.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createDeckSurface } from 'roamwright/motion/solids/deck-surface.js';

const decks = [{ x: 0, z: 0, hx: 3, hz: 7, y: 3, k: 0, c: 1, s: 0 }]; // a bridge three metres up
const heightAt = createDeckSurface(decks, groundAt, { x0: -20, z0: -20, size: 40, cellSize: 4 });
heightAt(1, -2); // 3
```

## To fly among the houses of a town without going through them

`createTownSolid` of `motion/solids/town-solid.js` ([Groups and places](place.md)). The houses of a town as solids for whoever flies among them, from the parts the town is drawn of from afar (a wall, a roof, a dome: `createTowns`). Only the squares about the flier are made into faces, as they come near, and let go again behind them: a town of thousands of houses holds next to nothing for it.

```js
import { createTownSolid } from 'roamwright/motion/solids/town-solid.js';

const town = createTownSolid({ box: [] }, { box: geometry });
```

**Gives back:** As `createSolidShell` gives; null for a town without a part.

## To walk on a mesh as it is: a bridge, a ruin, a ship's deck

`createTriangleHeightField` of `motion/solids/triangle-height-field.js` ([Matter and motion](matter.md)). A walkable height field over a triangle soup, for a solid the player can walk on and be stopped by, a moving one included (query it in the solid's own frame). Faces are sorted into floors and cliffs by how steeply they stand, kept packed ten numbers each, and listed by the cells of a square grid they cover, so a query reads only the faces near it.

```js
import { createTriangleHeightField } from 'roamwright/motion/solids/triangle-height-field.js';

const deck = createTriangleHeightField();
deck.add([0, 2, 0, 0, 2, 10, 10, 2, 0, 10, 2, 0, 0, 2, 10, 10, 2, 10]); // the corners of its triangles
deck.seal();
const floor = deck.at(5, 5, 3); // what is under a foot three metres up
```

**Gives back:** `add` takes non-indexed triangle positions (nine numbers a face) from `start`; `seal` lets go of unused room once every face is in; `at` is the highest floor under (x, z) no higher than `limit`, or -Infinity; `blocked` says whether a step from (x, z) to (toX, toZ) with the feet at `feet` runs into a cliff facing it.

## Walls that stop a visitor only while the camp or the barricade stands

`createPassingSolids` of `motion/solids/passing-solids.js` ([Parts](part.md)). Walls that are there for a time only: of a camp that is struck, a barricade, a town before it burned. While they are not, nobody walks into them, and they stay in the space's list of what stops a visitor, so that nothing has to be looked for when they come back.

```js
import { createPassingSolids } from 'roamwright/motion/solids/passing-solids.js';

const colliders = [];
const walls = createPassingSolids(box => colliders.push(box));
walls.file([{ x: 4, z: 0, hx: 3, hz: 0.4, rot: 0.2 }]);
walls.show(false); // struck
```

**Gives back:** `file` adds walls, now or later, half their breadth and depth and their turn in radians; `show` says whether all of them stand.

## Which parts of a floor somebody can get to on foot

`floodFloor` of `motion/solids/floor-flood.js` ([Matter and motion](matter.md)). How much of a floor a walker comes to, by their own steps.

```js
import { floodFloor } from 'roamwright/motion/solids/floor-flood.js';

const reached = floodFloor((at, x, z) => 1.6, { x: 0, y: 1.6, z: 0 }, { cx: 0, cz: 0, bx: 4, bz: 3 }, { cell: 0.5 });
```

## Which sounds of a town, a harbour, a river or the sea are heard at a place in the open, and where a town's paving lies

`landPaving` of `motion/solids/land-conditions.js` ([A world](world.md)). What a land with towns, rivers and a coast is like at any point of it: whether paving lies underfoot, and how much of a stream, the shore, a town and its harbour is heard there. These are the samplers `stoneUnder` and `heardAt` ask of a land (motion/solids/space-conditions.js).

```js
import { landPaving, landSounds } from 'roamwright/motion/solids/land-conditions.js';

const pavedAt = landPaving({ decks: [], frames: [], onRoad: (x, z) => Math.abs(x) < 3 });
pavedAt(1, 40); // true
const heard = landSounds({ frames: [], bank: x => Math.abs(x - 30), shore: () => 500, waterside: () => 0 })(31, 0, {});
heard.stream; // 1, by the river at x 30
```
