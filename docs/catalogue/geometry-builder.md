---
title: geometry/builder
---

# geometry/builder

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/builder/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A box with rounded corners among a town's faces: a cabinet, a machine, a crate

`softBox` of `geometry/builder/city-soft.js` ([Matter and motion](matter.md)). Boxes of a town's faces with soft edges: sheet metal bent round, cast plastic, a crate worn at its corners. Nothing people make and use for years keeps a sharp edge. Worker-safe.

```js
import { softBox } from 'roamwright/geometry/builder/city-soft.js';
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';

const faces = new CityFaces();
faces.use(SURFACE.metal, [0.2, 0.24, 0.2], 0.5);
softBox(faces, { wide: 1.2, deep: 0.4, from: 0.1, to: 1.3, round: 0.03 });
```

## A color for a part, or a stuff with its wear

`paint` of `geometry/builder/stuff.js` ([Matter and motion](matter.md)). The colour of a part, and what it is made of where that is said.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { paint } from 'roamwright/geometry/builder/stuff.js';

const into = new GeometryBuilder();
const leather = paint(into, { color: 0x69493d, of: 'leather', worn: 0.4 }); // the color a shape of this builder takes
```

**Gives back:** The linear colour. **Shown by:** [scenes.js](../../examples/scenes.js).

## A floor, rows of seats, a stage, a market or a platform under a broad roof that are lit as if under it

`roofed` of `geometry/builder/roofed-faces.js` ([Parts](part.md)). Faces that lie under a wide roof: they see less of the sky than faces in the open, so the light on them is that which comes back off what stands round them, warmer and dimmer. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { roofed } from 'roamwright/geometry/builder/roofed-faces.js';

const faces = new CityFaces();
roofed(faces, 0.4, () => faces.ground([[0, 0, 0], [4, 0, 0], [0, 0, 4], [4, 0, 4]], [[0, 0], [4, 0], [0, 4], [4, 4]]));
```

**Gives back:** What `lay` returned. **Shown by:** [bilkent/odeon/body.js](../../examples/bilkent/odeon/body.js), [bilkent/odeon/ends.js](../../examples/bilkent/odeon/ends.js).

## A low wall or a rail that follows a slope between two posts

`leaningSlab` of `geometry/builder/city-lean.js` ([Matter and motion](matter.md)). A long box of a town's faces that leans with the ground under it, its ends upright: a low wall on a slope, the rail of a fence from post to post. Worker-safe.

```js
import { leaningSlab } from 'roamwright/geometry/builder/city-lean.js';
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';

const faces = new CityFaces();
faces.use(SURFACE.stone, [0.4, 0.36, 0.3], 0.5);
leaningSlab(faces, { long: 6, rise: 0.5, low: -0.35, over: 0.7, half: 0.17 });
```

## A machine that stands still, half open or let down, in one shape with what is round it

`assembleAs` of `geometry/builder/posed-build.js` ([Parts](part.md)). A whole whose parts can move, built as it stands at one moment: a bridge half drawn up, an engine wound, a hook let down. For what never moves in a picture; it is then part of what it is built into, and costs nothing of its own. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { GATES } from 'roamwright/geometry/machines/gate-kinds.js';
import { assembleAs } from 'roamwright/geometry/builder/posed-build.js';

const { recipe, moves } = GATES.barrier;
assembleAs(new GeometryBuilder(), recipe, moves, {}, { open: 0.5 });
```

**Gives back:** The joints of each part, where they then are.

## A model put together from coloured parts, as one mesh

`GeometryBuilder` of `geometry/builder/builder.js` ([Matter and motion](matter.md)). Build static or skinned triangle geometry from coloured parts. Workers can produce attribute arrays for a renderer on the main thread.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';

const b = new GeometryBuilder();
b.box(0, 0, 0, 4, 2.4, 3, [0.3, 0.24, 0.16]); // four metres by three, on the ground
b.box(0, 2.4, 0, 4.4, 0.2, 3.4, [0.16, 0.1, 0.07]);
const hut = b.mesh(new THREE.MeshStandardMaterial({ vertexColors: true }), scene);
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [camps-longhouse.js](../../examples/camps-longhouse.js).

**Made of:**

- `geometry/builder/clip-sculpt.js`: Puts a sculpted shape into a builder, clipped where part of it is to be left out: a hairline, a beard or a hood's edge.
- `geometry/builder/filled-parts.js`: The arrays a builder's numbers are handed over in: right-sized copies, the triangles that share corners, and the bones, seams and paint of the vertices that have them.

## A part of my own, and a whole put together from parts

`definePart` of `geometry/builder/assemble.js` ([Parts](part.md)). Parts, and wholes put together from them. A part is a plain function that writes its shape into a builder at the place it is told, and gives back its joints: the places where other parts stand on it. A recipe is a table of parts by name, each with the joint it stands on, and `assemble` builds a whole from one. Both run in a worker as on the page, and nothing of them is alive in a frame.

```js
import * as THREE from 'three';
import { assemble, definePart, jointAt } from 'roamwright/geometry/builder/assemble.js';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';

const knob = definePart('knob', { size: [0.05, 0.01, 1, 'm'], wood: [0x6b5236] }, (into, { at, size, wood }) => {
  into.M = at;
  into.box(0, 0, size / 2, size, size, size, new THREE.Color(wood).toArray());
  into.M = null;
  return { top: jointAt({ at }, size, size, size) };
});
const into = new GeometryBuilder();
assemble(into, { foot: { part: knob, size: 0.2 }, knob: { part: knob, on: 'foot.top' } }, { wood: 0x3f6fae });
```

**Gives back:** `(into, options) => joints`. Its parameters can be read from its `takes`. **Shown by:** [scenes-bench.js](../../examples/scenes-bench.js), [scenes-tailor.js](../../examples/scenes-tailor.js).

## A part put in place with everything on it, turned as one

`createBuilderFrame` of `geometry/builder/builder-frame.js` ([Matter and motion](matter.md)). Where a builder puts what is added to it: a stack of frames one inside another, the frame of a part, and the four faces of a box.

```js
import * as THREE from 'three';
import { createBuilderFrame } from 'roamwright/geometry/builder/builder-frame.js';

const frame = createBuilderFrame();
frame.push(new THREE.Matrix4().makeTranslation(4, 0, 2)); // from here on all is told from there
frame.pop();
```

**Gives back:** The frame in force, and what enters one and leaves it.

## A round bar that bends without a kink: a handrail round a turn, a pipe, a bent frame

`roundLine` of `geometry/builder/city-tube.js` ([Matter and motion](matter.md)). Round bars that bend: a handrail that runs on round the turn of a stair, a pipe, the frame of a chair; boards with rounded edges, straight or along a bend; and the line one follows, its corners rounded. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { layTube, roundLine } from 'roamwright/geometry/builder/city-tube.js';

const faces = new CityFaces().use(SURFACE.wood, [0.4, 0.2, 0.1]);
layTube(faces, roundLine([[0, 0.9, 0], [3, 2.4, 0], [3, 2.4, 0.4], [6, 3.9, 0.4]], 0.15), 0.024);
```

**Shown by:** [bilkent/odeon/ends.js](../../examples/bilkent/odeon/ends.js), [bilkent/odeon/house.js](../../examples/bilkent/odeon/house.js).

## A rounded thing among a street's boxes: a sack, a scooter, a lamp's shade

`loftFaces` of `geometry/builder/city-loft.js` ([Matter and motion](matter.md)). Rounded bodies of a town's faces: a skin drawn over rings along a line, for what is neither a box nor turned on a lathe: a scooter's tail, a sack, a seat, a boat's fender; and a ring of round section, for a tyre or a hoop. Shaded as one round surface. Worker-safe.

```js
import { hoop, loftFaces } from 'roamwright/geometry/builder/city-loft.js';
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';

const faces = new CityFaces();
faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
faces.use(SURFACE.paint, C(0x9fc4c0), 0.2);
loftFaces(faces, [{ at: [-0.5, 0.6], wide: 0.02, high: 0.04 }, { at: [-0.2, 0.6], wide: 0.16, high: 0.2 }, { at: [0.3, 0.5], wide: 0.1, high: 0.08 }]);
hoop(faces, [0.7, 0.24, 0], { radius: 0.19, thick: 0.05 }); // a small wheel's tyre
```

## A surface wider than what one sees at once, with few triangles drawn for what lies out of sight

`facesInSquares` of `geometry/builder/faces-in-squares.js` ([Matter and motion](matter.md)). The faces of something wide, a campus's walls and fences, taken apart by the squares of the ground they stand on, so that what draws them can leave out the squares nobody sees.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { facesInSquares } from 'roamwright/geometry/builder/faces-in-squares.js';

const faces = new CityFaces(); // … with what is built into it
const squares = facesInSquares(faces.parts(), 120); // each again as `cityGeometry` takes it
```

**Gives back:** The same faces, each in the one square its middle lies in, with the box and the sphere of that square's own.

## A thousand copies of one model in a single draw

`placeInstances` of `geometry/builder/instances.js` ([Matter and motion](matter.md)). Copies of one model: the arrays that say where each stands and its tint, filled on a worker of the pool or on the page (instanceArrays, putInstance), and the instanced meshes the page draws from them (instancedMesh, instancedTwin).

```js
import * as THREE from 'three';
import { placeInstances } from 'roamwright/geometry/builder/instances.js';

const stones = placeInstances({
  geometry,
  material,
  capacity: 1000,
  place: put => {
    for (let i = 0; i < 1000; i++) put(new THREE.Matrix4().makeTranslation(i % 40, 0, Math.floor(i / 40)), 0x9a948a);
  },
});
scene.add(stones);
```

## A wall of brick, granite, slate, setts, pantiles or any other stuff of a town

`CityFaces` of `geometry/builder/city-surface.js` ([Matter and motion](matter.md)). Builds the faces of a town of today: walls, panes, kerbs, roads. Every face has four corners and says what it is made of, how many metres along and up it each corner lies, how worn it is and how much of the sky it sees, and the materials that draw them (`rendering/towns/city-material.js`, `rendering/towns/city-glass.js`) work out bricks, joints, dirt, rooms and reflections from that. So one draw holds brick, stone, concrete, render, metal and asphalt together. Worker-safe.

```js
import { CityFaces, GRASS_LITTER, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { tileSeed } from 'roamwright/geometry/builder/stuff-seeds.js';

const faces = new CityFaces(),
  { frame, length } = wallFrame([0, 0], [8, 0], 0); // from one corner of the house to the next
faces.place(frame).use(SURFACE.travertinePanels, [0.72, 0.64, 0.51], 0.15); // aligned panels of vein-cut stone, their colour and wear
faces.panel(0, 0, length, 3); // three metres high
faces.use(SURFACE.mottledTravertine, [0.8, 0.74, 0.68], 0.1).panel(0, 3, length, 6); // long staggered slabs with open pores
faces.use(SURFACE.parquet, [0.55, 0.38, 0.22], 0.15, tileSeed(0.19)); // a floor of lacquered boards 19 cm broad
faces.use(SURFACE.terrazzo, [0.22, 0.22, 0.23], 0.12); // continuous polished stone chips, dulled by foot traffic
faces.use(SURFACE.grass, [0.22, 0.16, 0.09], 0.5, GRASS_LITTER.needles); // a pine wood's floor
```

**Shown by:** [bilkent/ankuva/hall.js](../../examples/bilkent/ankuva/hall.js), [bilkent/around/masts.js](../../examples/bilkent/around/masts.js).

**In `SURFACE`:** `paint`, `brick`, `stone`, `concrete`, `render`, `metal`, `asphalt`, `flags`, `setts`, `granite`, `terrazzo`, `marking`, `felt`, `slate`, `wood`, `soil`, `panel`, `grass`, `gravel`, `lamp`, `signal`, `quay`, `cloth`, `tile`, `steel`, `pantiles`, `rubble`, `precast`, `grate`, `chequer`, `drain`, `travertinePanels`, `cladding`, `parquet`, `veneer`, `travertine`, `mottledTravertine`, `tactile`, `seamed`, `gutter`, `slabPanels`, `marble`, `honedTravertine`.

**In `GRASS_LITTER`:** `leaves`, `needles`.

## A wheel, a pipe, a can, a hoop or a loaf among the faces of a town

`layRound` of `geometry/builder/city-round.js` ([Matter and motion](matter.md)). Round bodies among the faces of a town of today, lying, leaning or standing: a wheel, a can, a pipe on its side, a ring. (What stands upright and is large, a dome or a baluster, is `CityFaces.turned`.) Worker-safe.

```js
import { layRing, layRound } from 'roamwright/geometry/builder/city-round.js';
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';

const faces = new CityFaces().use(SURFACE.steel, [0.7, 0.7, 0.7]);
layRound(faces, [0, 1, 0], [1, 0, 0], [[0.05, 0], [0.05, 2]]); // a pipe two metres long, lying a metre up
layRing(faces, [0, 0.3, 0.5], [0, 0, 1], { radius: 0.3, thick: 0.03 }); // a hoop that looks at who stands before it
faces.faces; // 92
```

## A wide place cut into squares, so that what lies behind the visitor is not drawn

`cutBuilderCells` of `geometry/builder/builder-cells.js` ([Matter and motion](matter.md)). Cuts what a builder holds into squares of the ground, so that each can be left out of the picture by itself.

```js
import { cutBuilderCells } from 'roamwright/geometry/builder/builder-cells.js';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';

const builder = new GeometryBuilder();
builder.pb = []; // it notes where each part begins
for (let i = 0; i < 20; i++) builder.box(i * 12, 0.5, 0, 1, 1, 1, [0.4, 0.4, 0.38]);
const cells = cutBuilderCells(builder, 60); // a set of arrays for each square of 60 m
```

**Gives back:** One set of arrays to each cell that holds anything.

## A wide surface of many small faces that weighs less on the card

`sharedCorners` of `geometry/builder/shared-corners.js` ([Matter and motion](matter.md)). The corners of a surface's faces, each once: where faces of one stuff lie side by side they meet in the same corners, and the card then holds, and moves, less than half of them. What is drawn is the same to the last bit, for only corners that are alike in everything are taken as one.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { sharedCorners } from 'roamwright/geometry/builder/shared-corners.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const faces = new CityFaces(); // … with what is built into it
scene.add(cityMesh(sharedCorners(faces.parts()), material));
```

**Gives back:** The same with every corner once and an `index`, as `cityMesh` takes it. The face count `faces`, the `panes` flag and the enclosing `box` and `sphere` stay as they were.

## Copies with no tint drawn by the program of tinted ones

`whiteInstanceColor` of `geometry/builder/instance-color.js` ([Matter and motion](matter.md)). The colours of instances: a white one for a batch that has none of its own.

```js
import * as THREE from 'three';
import { whiteInstanceColor } from 'roamwright/geometry/builder/instance-color.js';

const posts = whiteInstanceColor(new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 12));
```

## Litter, bones or stones strewn everywhere but on the way people walk

`keptSink` of `geometry/builder/kept-sink.js` ([Matter and motion](matter.md)). A builder that leaves out what falls where nothing may lie: a way kept clear through litter, a floor kept free of stones. It is handed to whatever strews or lays, in place of the builder itself.

```js
import * as THREE from 'three';
import { keptSink } from 'roamwright/geometry/builder/kept-sink.js';

const kept = keptSink(into, (x, z) => Math.abs(x) > 1.2); // a way 2.4 m wide stays free
for (let i = -6; i < 6; i++) kept.add(geometry, [0.4, 0.38, 0.35], new THREE.Matrix4().makeTranslation(i / 2, 0.1, 0));
```

**Gives back:** The one to hand on.

## One part many times: a pair, a row, or wherever a list says

`placedPart` of `geometry/builder/placed-part.js` ([Parts](part.md)). Parts that stand anywhere on a joint, once or many times over: a shift and a turn from the joint, a mirrored pair, a row, a ring, or a list of places. So a front takes four pillars, a rotunda sixteen, a street six lamps and a wall its windows from one line of a recipe, with no loop round it.

```js
import { GeometryBuilder } from 'roamwright';
import { jointAt } from 'roamwright/geometry/builder/assemble.js';
import { placedPart } from 'roamwright/geometry/builder/placed-part.js';

const bollard = placedPart('bollard', { high: [0.9, 0.2, 3, 'm'] }, (into, own) => {
  into.M = own.at;
  into.box(0, 0, 0, 0.3, own.high, 0.3, [0.4, 0.4, 0.38]);
  into.M = null;
  return { top: jointAt(own, 0) };
});
const quay = new GeometryBuilder();
bollard(quay, { row: 5, gap: 2.4 }); // five in a row, their middle on the joint
bollard(quay, { aside: 3, ahead: 4, pair: true }); // and one on either side
bollard(quay, { ring: 12, ahead: 6 }); // twelve in a circle, 6 m from the middle, each facing out
```

**Gives back:** `(into, options) => joints`: a list where it was built more than once.

## Several things of a town's faces side by side, each turned its own way

`standTurned` of `geometry/builder/city-frame.js` ([Matter and motion](matter.md)). A smaller frame within that of a town's faces: whatever is made of several things that stand each its own way (bicycles at their stand, chairs about a table) is built one by one, each about its own middle. Worker-safe.

```js
import { standTurned } from 'roamwright/geometry/builder/city-frame.js';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';

const faces = new CityFaces();
for (const u of [-1, 1]) standTurned(faces, { u, turn: u * 0.4 }, () => faces.slab([-0.2, 0.2], [0, 0.5], [-0.2, 0.2]));
```

## Tents, huts or beasts of a few triangles where they are far away

`farFormArrays` of `geometry/builder/far-forms.js` ([Parts](part.md)). Far forms: the stand-in of a model a few triangles strong, drawn where the model is too far for its detail to read (a tent, a shelter, a yurt or a horse a few pixels across), so that a camp of a thousand of them costs a few thousand triangles beyond its near ground and not millions. A form is unit-sized (x and z from -0.5 to 0.5, y from 0 to 1) and fitted to its model's bounds and colour (`fitFarForm`, `farFormMatrix`). Pure arrays, no renderer.

```js
import { farFormArrays, farFormMatrix, fitFarForm } from 'roamwright/geometry/builder/far-forms.js';

const fit = fitFarForm([{ position: [0, 0, 0, 3, 0, 0, 3, 2, 2, 0, 2, 2], vertices: 4 }]);
const at = farFormMatrix(fit); // lays the form `farFormArrays('ridge')` over it
```

**Gives back:** Three numbers a vertex, three vertices a triangle, no index.

## The box, cylinder, cone and stone that everything is put together from

`createUnitShapes` of `geometry/builder/primitives.js` ([Matter and motion](matter.md)). Unit meshes, transforms and colour helpers for assembling models with a geometry builder.

```js
import { box, createUnitShapes } from 'roamwright/geometry/builder/primitives.js';

const { box, cyl } = createUnitShapes(); // each one metre across, to be stretched
```

**Gives back:** The shapes by name. `rock` is one stone of a family: a builder and the instanced placers lay, at each place, the one that belongs there. `jamb`, `lintel` and `sill` stand against a wall like `boxF`, with a rounded lip. **Shown by:** [bilkent/green/things.js](../../examples/bilkent/green/things.js), [bilkent/lojmans/school.js](../../examples/bilkent/lojmans/school.js).

## The faces of one building out of a kit that holds a whole street

`facesSince` of `geometry/builder/faces-since.js` ([Matter and motion](matter.md)). The faces that a building adds to a kit which many things share, for whoever wants that one alone: to stop a flyer by what is drawn, to weigh it, to draw it again apart.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { facesSince } from 'roamwright/geometry/builder/faces-since.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  kit = houses.kitNew(),
  since = facesSince(kit);
domedHall(houses.site(kit), { wide: 9 });
since().length; // a list of corners for each stuff the hall is made of
```

**Gives back:** Asked later, a copy of the corners put in since, three numbers each and three to a face, for each stuff that has any: what `bakeSolidShell` (motion/solids/solid-shell.js) takes. Faces that share their corners (`triangles` of a builder) are left out.

## The kinds of stuff a house is made of, to give each a material

`tagGround` of `geometry/builder/house-kit-palette.js` ([Matter and motion](matter.md)). The colours a house kit dresses its houses in, as a world gives them (each has a default): window light, curtains, timber, shutters, awnings and washing; the courtyard house's colours, and the kinds of stuff a house is made of. Colours are linear [r, g, b] or sRGB hex numbers, as noted.

```js
import { KIT_KEYS, tagGround } from 'roamwright/geometry/builder/house-kit-palette.js';

tagGround(kit, 2.5); // its walls stand on ground 2.5 m high
const colors = Object.fromEntries(KIT_KEYS.map(key => [key, key === 'roof' ? 0x8a4a34 : 0xcdbfa4])); // for a material each, sRGB hex
```

## The parts of a machine that move, each apart, round the axis it turns on

`splitMoving` of `geometry/builder/moving-parts.js` ([Parts](part.md)). A whole whose parts move, taken apart along its joints: what stands still in one builder, and each part that moves in one of its own, built round the axis it turns on. What stands on a moving part goes with it, as the pole with an axle that steers. A renderer draws each as one instanced mesh for all wholes of a kind; nothing of this runs in a frame. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { splitMoving } from 'roamwright/geometry/builder/moving-parts.js';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';

const parts = splitMoving(() => new GeometryBuilder(), CARTS.cart.recipe, { wheels: 'rolls' });
const [still, wheels] = parts; // `wheels.places`, where each is put back
```

**Gives back:** What stands still first, then each moving part after the one it stands on, and the ropes last.

## The size of a floor's slabs, tiles or boards

`slabSeed` of `geometry/builder/stuff-seeds.js` ([Matter and motion](matter.md)). How large the slabs, tiles and boards of a stuff are: told in metres, and carried by its faces as one byte, their seed. A stuff that has none of its own size refuses to be told one.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { slabSeed, stuffOver, stuffSeed, tileSeed } from 'roamwright/geometry/builder/stuff-seeds.js';

const faces = new CityFaces();
faces.use(SURFACE.marble, [0.6, 0.55, 0.46], 0.05, slabSeed([0.6, 0.3]));
faces.use(SURFACE.tile, [0.9, 0.9, 0.9], 0.1, tileSeed(0.15));
stuffSeed({ surface: 'parquet', tile: 0.19 }); // 19
// stuffSeed({ surface: 'paint', slab: [1.2, 0.6] }) throws: paint has no slabs
stuffOver({ surface: 'marble', slab: [0.6, 0.3], wear: 0.1 }, { surface: 'paint' }); // { surface: 'paint', wear: 0.1 }
```

**Gives back:** 17 to 255. **Shown by:** [bilkent/ankuva/hall.js](../../examples/bilkent/ankuva/hall.js).

## To hide one tree, crate or person of a thousand that are drawn together

`createInstanceVisibility` of `geometry/builder/instance-visibility.js` ([Matter and motion](matter.md)). Shows and hides single copies of an instanced mesh, so that the hidden ones cost nothing.

```js
import * as THREE from 'three';
import { createInstanceVisibility } from 'roamwright/geometry/builder/instance-visibility.js';

const crates = new THREE.InstancedMesh(geometry, material, 40);
const show = createInstanceVisibility(crates);
show(12, false);
```

**Gives back:** Shows or hides the copy made as number `id`.

## To lay a thing along a line, one side of it turned as you want

`aimedFrame` of `geometry/builder/aimed-frame.js` ([Matter and motion](matter.md)). A frame that points along something: a blade by the way it hangs, a crest by the way it stands.

```js
import { aimedFrame } from 'roamwright/geometry/builder/aimed-frame.js';

const hanging = aimedFrame([0.2, 1, 0], [0, -1, 0.1], [1, 0, 0]); // from the hip down and a little forward
```

**Gives back:** The frame.

## To move thousands of copies every frame without a matrix object for each

`placeBankedAt` of `geometry/builder/placement.js` ([Matter and motion](matter.md)). An instance's matrix written straight into an instanced mesh's matrices (16 numbers starting at `offset`), for code that places thousands of instances a frame (crowds, herds, flocks). The transform places each instance at (x, y, z), of size s, turned by ry about the vertical and then rx and rz in Three.js's 'YXZ' order, as TRS(x, y, z, s, s, s, ry, rx, rz) composes it, without its Euler angles and quaternion on the way. The placement is an object the caller makes once and fills in for each instance: numbers handed over one by one to a function the engine does not take into its caller whole are made anew at every call.

```js
import { placeBankedAt, placement } from 'roamwright/geometry/builder/placement.js';

const matrices = new Float32Array(16 * 100),
  at = placement();
for (let i = 0; i < 100; i++) placeBankedAt(matrices, i * 16, Object.assign(at, { x: i * 2, y: 30, ry: 0.4, rz: 0.2 }));
```

**Shown by:** [scenes-flight.js](../../examples/scenes-flight.js).

## Uneven shades and rough edges on what I build, with no noise of my own

`defaultValueNoise` of `geometry/builder/defaults.js` ([Matter and motion](matter.md)). The noise a builder shades and roughens with where its world gives none of its own. One for all of them, made when it is first asked for (its table takes a moment). The shapes they stand in are `defaultUnitShapes` of `primitives.js`.

```js
import { defaultValueNoise } from 'roamwright/geometry/builder/defaults.js';

const shade = 0.9 + 0.2 * defaultValueNoise()(2.4, 1.1, 0);
```

**Gives back:** Reads it at a place, 0 to 1.
