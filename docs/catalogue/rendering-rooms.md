---
title: rendering/rooms
---

# rendering/rooms

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/rooms/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A painting on a wall, flat or bent to a round one

`paintedPanels` of `rendering/rooms/painted-panels.js` ([Matter and motion](matter.md)). Paintings laid on the walls of a room or a court, as one mesh: frescoes, painted tiles, hangings drawn flat. Each is a flat panel, or one that follows a round wall, and shows the whole of one picture or a part of a sheet of several.

```js
import { paintedPanels } from 'roamwright/rendering/rooms/painted-panels.js';

const frescoes = paintedPanels([{ at: [0, 1, -3.96], yaw: 0, wide: 3, high: 2 }], { map: texture });
scene.add(frescoes);
```

**Gives back:** One mesh, that takes shadows and casts none.

## A room that can be walked into: its walls, lamps and light finished and ready

`finishRoom` of `rendering/rooms/room-space.js` ([Groups and places](place.md)). Finishing a room laid out with the room kit (`createRoomKit`): its builders meshed with the room's light baked in, its glass and flames, the dust in its air, and the space a visitor enters (where they may walk and fly, its floors and ceilings, its ways in, what bars the way, and the room's light following the hour while it is ticked), handed to the world to register.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createRoomMaterials } from 'roamwright/rendering/rooms/room-materials.js';
import { finishRoom } from 'roamwright/rendering/rooms/room-space.js';

const kit = createRoomKit({ shapes: createUnitShapes(), hash: createHash(5) });
const cell = kit.startRoom('cell', { x: 100, z: -40 });
kit.boards(cell, -2, 2, -2, 2);
kit.wallRun(cell, [-2, -2], [2, -2], 3);
const world = { materials: createRoomMaterials(), register: space => space, warm: async () => {}, updateLight() {} };
const space = await finishRoom(cell, { name: 'A cell', spawn: { x: 0, z: 1, yaw: 0 }, bx: 2, bz: 2, ceiling: () => 3 }, world);
```

**Gives back:** The registered space, once its light is baked and its shaders are warm, so entering never stalls.

## A room whose lamps go out, and are lit again

`lampsCanGoOut` of `rendering/rooms/lamps-out.js` ([Groups and places](place.md)). A room whose lamps can be put out, for a story that finds it dark or a visitor who blows them out: its flames are hidden, their lights taken from the world, and the glow baked into its walls falls to almost nothing, so that the windows' light is left.

```js
import * as THREE from 'three';
import { createRoomMaterials } from 'roamwright/rendering/rooms/room-materials.js';
import { lampsCanGoOut } from 'roamwright/rendering/rooms/lamps-out.js';

const group = new THREE.Group(),
  space = { id: 'cellar', group, tick() {} }, // as `finishRoom` gives it
  sites = []; // the world's lights
lampsCanGoOut(space, { materials: createRoomMaterials(), sites }).setState('dark');
```

**Gives back:** The room.

## A room whose light follows the hour outside, with dust that drifts in the sunbeams

`createRoomLightRuntime` of `rendering/rooms/room-light.js` ([Groups and places](place.md)). The light of an interior built as a space of its own: baked into the vertices of its meshes when it is built (`bakeInteriorLight`: how much of the sky reaches each vertex by the windows, how much of the lamps' and hearths' glow, and how shut-in a corner it is), then blended afresh each frame for the hour (window light against lamp light), so a room keeps its world's hour without ever being lit twice. Dust hangs in its air and shows only where the sun comes in by a window (`createSunbeamMotes`), parted by whoever walks through it.

```js
import { createRoomLightRuntime } from 'roamwright/rendering/rooms/room-light.js';
import { createRoomMaterials } from 'roamwright/rendering/rooms/room-materials.js';

const bounds = { x0: -3, x1: 3, y0: 0, y1: 3, z0: -2.5, z1: 2.5 };
const light = createRoomLightRuntime({ id: 'cellar', bounds, uniforms: createRoomMaterials().uniforms }); // `updateRoomLight` takes it each frame
```

**Gives back:** The runtime, which `updateRoomLight` takes each frame (its `motes`, if any, has `points` to add to the room's group).

**Made of:**

- `rendering/rooms/sunbeam-motes-shaders.js`: The shaders of the dust in a room's sunbeams (`createSunbeamMotes`), and how many windows, occluders and actors they hold.
- `rendering/rooms/sunbeam-motes.js`: Procedural dust motes suspended inside architectural sun shafts.

## Daylight falling through a hole in a roof, seen in the air

`createLightShaft` of `rendering/rooms/light-shaft.js` ([Parts](part.md)). Daylight that falls through a rift, a skylight or a hole in a roof into a dim place below: the bright opening itself, and the shaft of lit air under it, wider towards the floor. It lights nothing by itself; a world sets its own light where it falls.

```js
import { Group } from 'three';
import { createLightShaft } from 'roamwright/rendering/rooms/light-shaft.js';

const cavern = new Group();
const shaft = createLightShaft({ parent: cavern, at: { x: 4, y: 0, z: -2 }, high: 11, opening: 1.5, spread: 3.4 });
shaft.air.material.opacity = 0.02; // as the day outside goes
```

**Gives back:** `air`, `opening`, `dispose`. **Ends:** `dispose()`.

## The doors of a room that open for whoever comes

`createRoomDoors` of `rendering/rooms/room-doors.js` ([Parts](part.md)). A room's doors at work: every leaf its builders hung (`R.doors`) swings for whoever comes to it (`motion/rooms/door-swing.js`), and is drawn where it stands. A leaf is built into the room's own meshes, so while every door is as it was built nothing is drawn, uploaded or placed for them that the room does not draw anyway. While one stands elsewhere, the meshes it is part of are drawn as what lies before and after it, still, and the leaf on its hinge, all from the same buffers and with the same materials: nothing is made on the card and no shader is compiled.

```js
import { createRoomDoors } from 'roamwright/rendering/rooms/room-doors.js';

const door = { x: 0, y: 0, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, width: 1, height: 2, parts: {} }; // as `R.doors` holds them
const here = { list: [], count: 0 }; // who is about: `{ x, y, z, vx, vz, radius }` each
const doors = createRoomDoors({ doors: [door], meshes: {}, bodies: () => here });
doors.step(dt); // each frame
```

**Gives back:** The doors' swings, the one nearest a place (which a script may `hold`), whether a leaf is in the way of a body that opens none, what moves them each frame, and what puts them all back as they were built, at once (a scene's cut, an arrival). Null for a room without a door.

## The inside of a building of an open place, lit by its own lamps and windows

`createIndoorKit` of `rendering/rooms/indoor-kit.js` ([Matter and motion](matter.md)). What a world's own building kit needs to build indoors, in a house that stands in the open: copies of its materials that read a room's baked light (`createIndoorKit`), and a sheet of darkness that hides what sits behind it (`darkVeil`). A room that is a space of its own is finished by `finishRoom` (rendering/rooms/room-space.js) instead.

```js
import { createIndoorKit } from 'roamwright/rendering/rooms/indoor-kit.js';
import { bakeRoomMeshesAsync } from 'roamwright/rendering/rooms/room-light.js';

const bounds = { x0: -4, x1: 4, y0: 0, y1: 3, z0: -6, z1: 6 }; // the room's, in the frame its walls are built in
const indoors = createIndoorKit({ stone: material, wood: material });
// its light by the hour: createRoomLightRuntime({ id: 'keep', bounds, uniforms: indoors.uniforms }), of room-light.js
// and once its walls and furniture are built into `kit`:
await bakeRoomMeshesAsync(indoors.entries(kit), worldGroup, { bounds, lamps: [{ x: 0, y: 2, z: 0 }] });
```

**Gives back:** `entries` turns the kit's filled builders into what `bakeRoomMeshesAsync` takes, a mesh to a material.

## The wood, plaster, cloth, metal and window glass of a room, all under its own light

`createRoomMaterials` of `rendering/rooms/room-materials.js` ([Matter and motion](matter.md)). The materials a room's surfaces are drawn with (`ROOM_SURFACES`), each reading the room's baked light: stone, timber, cloth and plain surfaces (copies of a world's own, so that what is built out of doors is never changed by a room), limewashed plaster, polished stone, metal, the leaded glass of a window lit by the sky beyond it, and the flame of a candle or a lamp.

```js
import { createRoomMaterials } from 'roamwright/rendering/rooms/room-materials.js';

const { uniforms, wood, plaster, glass } = createRoomMaterials(); // one set for all the rooms of a world
```

**Gives back:** `{ uniforms, stone, rock, wood, cloth, plain, plaster, polished, metal, glass, flame }`: `uniforms` what every one of them reads of the room's light (`createInteriorLightUniforms`), written each frame by `updateRoomLight`.
