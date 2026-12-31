---
title: geometry/towns, g-l
---

# geometry/towns, g-l

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/towns/` whose name begins with g to l, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bare pergola or a slatted roof over a walk that bends or climbs, from a car park to a door

`buildLathWalk` of `geometry/towns/lath-walk.js` ([Parts](part.md)). A walk under laths: two rows of slender posts along any line, a beam over each row and thin laths across, bare or for a climber to come. It follows the ground, up a slope or beside steps, and turns with its line. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildLathWalk } from 'roamwright/geometry/towns/lath-walk.js';

const faces = new CityFaces();
const { solids } = buildLathWalk(faces, { line: [[0, 0], [12, 0], [12, 9]], heightAt: (x, z) => z * 0.1 });
```

**Gives back:** Its posts, for whoever walks there. **Shown by:** [bilkent/lojmans/show.js](../../examples/bilkent/lojmans/show.js).

## A bicycle rack of loops on one rail

`LOOP_RACKS` of `geometry/towns/loop-rack.js` ([Parts](part.md)). A stand for bicycles of one low rail with narrow loops bent up over it, a wheel to each, as they stand beside schools and offices. A kind of `buildFitting`; the row of single hoops is `bicycles` (parked-cycles.js). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { LOOP_RACKS } from 'roamwright/geometry/towns/loop-rack.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces();
buildFitting(faces, { kind: 'loopRack', x: 0, y: 0, z: 0, ax: 1, az: 0 });
buildFitting(faces, { kind: 'loopRack', x: 4, y: 0, z: 0, ax: 1, az: 0, loops: 5, apart: 0.5, colour: 0x3b5f8a, painted: true });
LOOP_RACKS.loopRack(faces, { loops: 4 }); // the same in the frame the faces stand in
```

**In `LOOP_RACKS`:** `loopRack`.

## A cabin, a store or a shrine of logs or driftwood, and a walk of branches laid over mud

`logWalls` of `geometry/towns/log-parts.js` ([Parts](part.md)). What is laid up of round logs and branches: the walls of a cabin, crossed at their corners, with an opening cut through them, and the beams over it; and a walk of branches side by side over mud. Both are parts of a recipe. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { branchWalk, logWalls } from 'roamwright/geometry/towns/log-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
logWalls(into, { wide: 6, deep: 9, high: 3, door: 1.9, doorHigh: 2.1, round: 1, beams: 9 });
branchWalk(into, { ahead: 4.6, long: 9.5, onGround: true });
```

## A camp of huts in rows with lanes between, for slaves, miners or soldiers

`hutRanks` of `geometry/towns/hut-ranks.js` ([Groups and places](place.md)). Huts in ranks with lanes between them, as a camp of slaves, miners or soldiers is laid out by whoever orders it and built by whoever must live there: none quite in line, none quite the size of the next, and here and there one missing. Worker-safe: it needs no Three.js.

```js
import { hutRanks } from 'roamwright/geometry/towns/hut-ranks.js';

const huts = hutRanks({ x: -40, z: -30, ranks: 6, columns: 9, apart: [9, 13] }, { clear: (x, z) => Math.hypot(x, z) > 12 });
// each { x, z, wide, deep, high, turn, rank, column, roll }
```

**Gives back:** Metres and radians; `roll`, 0 to 1, is each one's own number, for what it is built of.

## A carved pillar

`incisedColumnArrays` of `geometry/towns/incised-column.js` ([Parts](part.md)). A round column of worked earth or soft stone with helical incisions cut round it (a burial post, a carved pillar, a twisted ritual shaft): one geometry, made once and drawn as many instances. The grooves are cut into the surface itself, the vertices of each sitting inside the column and their normals following its walls, so they catch the light as a cut does; the girth is irregular and a little swollen, the foot flared and darkened, and the top worn round or broken off. Plain typed arrays, worker-safe.

```js
import { incisedColumnArrays } from 'roamwright/geometry/towns/incised-column.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
const post = geometryOf(incisedColumnArrays({ height: 3.4, grooves: 3, seed: 7 }));
```

**Gives back:** `position`, `normal`, `color`, `index`.

## A church with a gabled roof and a bell over its door, a barn, a school or a guildhall

`gabledHall` of `geometry/towns/gabled-hall.js` ([Wholes](whole.md)). A long hall under a gabled roof of tiles, as most places that hold a crowd have been: with an arched gable for a bell over its door and a round end it is a church of the Latin rite; without them a barn, a guildhall or a school. It is a recipe of public parts. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { gabledHall } from 'roamwright/geometry/towns/gabled-hall.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 4 });
gabledHall(into, { wide: 9, deep: 20, high: 7.5, bells: 1, apse: true }); // a small church of friars
gabledHall(into, { aside: 24, wide: 11, deep: 26, high: 4, pitch: 0.75, stuff: 'wood', wall: 0x6b5844, doorWide: 3.6, doorHigh: 3.4, courses: null }); // a barn
gabledHall(into, { aside: 48, wide: 12, deep: 16, high: 7, storeys: 2, bells: 2, ends: 'vane', roof: 0x565a60 }); // a guildhall
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A crash barrier along the outside of a bend, a bank or a bridge

`guardRail` of `geometry/towns/guard-rail.js` ([Parts](part.md)). A guard rail beside a road: a galvanised beam rolled in two waves, on posts of folded steel, over any slope and round any bend, with small red reflectors that a car's lamps find. Fifty metres are about thirteen hundred faces. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { guardRail } from 'roamwright/geometry/towns/guard-rail.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const faces = new CityFaces(),
  { solids } = guardRail(faces, { line: [[0, 0], [30, 0], [50, 8]], bolts: true, lip: 0xe7ebec }); // the road to its right as the line runs
scene.add(cityMesh(faces, kit.outside));
```

**Gives back:** What nobody walks through, for `addHouses`. **Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

## A dome on a building, with ribs, a drum and windows under it

`builtDomeForm` of `geometry/towns/house-kit-dome.js` ([Parts](part.md)). A house kit's dome over a building: its cap (the surface, and ribs from its foot to its crown where it has them), and the built dome a style asks for: a drum with lights under a collar, the cap laid in gores of sheet or stone or as one shell of glazed tile or limewashed plaster, and a lantern or finial at the crown. A look may make its smaller domes a house's low saucer. Shared by the courtyard house's roof dome (house-kit-courtyard-roof.js), the domed building (house-kit-forms.js) and the round house (house-parts.js's `domeRoof`); a town's far houses read the same form (town-houses.js). Worker-safe.

```js
import { builtDomeForm } from 'roamwright/geometry/towns/house-kit-dome.js';

const { rise, drum } = builtDomeForm({}, 4); // metres, of one four metres in radius
```

**Gives back:** Its rise over its radius, its drum's height in metres (0 for none), what its cap is laid in, and whether a lantern stands at its crown.

## A footbridge that hangs over a river

`buildSuspensionBridge` of `geometry/towns/landmark-bridge.js` ([Wholes](whole.md)). A suspension bridge for who goes on foot, for a town of today: a slender deck that rises a little to its middle, hung by thin rods from two cables over a pair of towers that stand in the water. A maker for `planQuarter({ landmarks })`. Worker-safe.

```js
import { buildSuspensionBridge } from 'roamwright/geometry/towns/landmark-bridge.js';

const faces = buildSuspensionBridge({ x: 0, y: 2, z: 60, yaw: 0, size: [120, 6], height: 16 });
faces.walls.position; // plain arrays
```

**Gives back:** Its faces; it has no panes. **Shown by:** [modern-town/place.js](../../examples/modern-town/place.js).

## A gangway from a quay up to a ship, to walk over

`buildGangway` of `geometry/towns/harbour-gangway.js` ([Parts](part.md)). Timber boarding ramps between a quay and a vessel.

```js
import { buildGangway } from 'roamwright/geometry/towns/harbour-gangway.js';

const frame = { world: (u, v) => [u, -v] },
  decks = []; // what one walks on, for the place's own
buildGangway(into, frame, decks, { x: 2, width: 2.1, profile: [[0, 2], [8, 4], [11, 3]], boards: [0.4, 0.3, 0.2], rail: [0.2, 0.2, 0.2] });
```

## A glasshouse, a greenhouse, a hothouse or a nursery one sees into

`buildGlasshouse` of `geometry/towns/glasshouse.js` ([Parts](part.md)). A glasshouse, as a nursery, a park's gardeners or a botanic garden have: one or more gabled spans side by side on a low foot of concrete, with thin bars between the panes, timber or iron at the eaves, the ridges and half-way up, and vents hung at the top that stand open. The frame is faces of the town; the panes are told as panels, which `createSheetGlass` (rendering/towns/sheet-glass.js) draws, so that one sees what grows inside. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildGlasshouse, glasshouseBeds } from 'roamwright/geometry/towns/glasshouse.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createSheetGlass } from 'roamwright/rendering/towns/sheet-glass.js';

const faces = new CityFaces(),
  form = { at: [40, -12], turn: 0.1, spans: 2, long: 28 },
  { panes, solids } = buildGlasshouse(faces, form),
  rows = glasshouseBeds(form); // where plants grow in it
scene.add(cityMesh(faces, kit.outside), createSheetGlass(panes, { uniforms }));
```

**Gives back:** Its glass, and what one cannot walk through (`addHouses`). **Shown by:** [bilkent/lojmans/slope.js](../../examples/bilkent/lojmans/slope.js).

## A great domed hall in a town of today

`buildDomedHall` of `geometry/towns/landmark-hall.js` ([Wholes](whole.md)). A great domed hall for a town of today: a square of tall windows, half domes leaning on it from four sides, a ring of small windows under the great dome, and four slender towers with galleries. A maker for `planQuarter({ landmarks })`. Worker-safe.

```js
import { buildDomedHall } from 'roamwright/geometry/towns/landmark-hall.js';

const { walls, glass } = buildDomedHall({ x: 0, z: 0, size: [60, 50], height: 42 }); // or a maker for `planQuarter({ landmarks })`
```

**Gives back:** Its faces, the panes apart, as `buildHouse` gives a house's. **Shown by:** [modern-town/place.js](../../examples/modern-town/place.js).

## A great mosque or cathedral: a dome on half-domes, with a court and minarets

`greatDomedHall` of `geometry/towns/great-domed-hall.js` ([Wholes](whole.md)). A great hall that is a hill of domes: one dome high over a square on a ring of windows, held before and behind by half-domes, or on all four sides, or by none; where no half-dome leans, a wall under a great arch with its rows of windows between stepped piers; small domes over the aisles and the corners, turrets that weigh the corners down, a court with its walk under domes, and slender towers wherever they are told. It is a recipe of public parts: with other words it is an emperor's mosque, the old cathedral of an eastern city, or a parliament. A village's hall under one dome is `domedHall` (domed-hall.js). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { greatDomedHall } from 'roamwright/geometry/towns/great-domed-hall.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 4 });
greatDomedHall(into, { dome: 26, high: 53, court: 46, towers: [{ at: 'court', high: 42, balconies: [0.8, 1] }, { at: 'door', high: 56, balconies: [0.64, 0.82, 1] }] }); // an emperor's mosque
greatDomedHall(into, { aside: 120, dome: 31, high: 55, domeRise: 0.42, drum: 0.12, windows: 40, buttresses: { wide: 9, deep: 14 }, turrets: false, wall: 0xb98a6c, ends: 'cross' }); // a cathedral
greatDomedHall(into, { aside: 230, dome: 18, high: 40, halves: [], drum: 0.5, windows: 16, low: 0.45, roof: 0x5f8a78, ends: 'ball', wall: 0xd8d2c4, stuff: 'stone' }); // a parliament
```

## A great stone tower over a town, with a gallery, a pointed lead roof and a stair to its door

`greatTower` of `geometry/towns/great-tower.js` ([Wholes](whole.md)). A great round tower in one call: the pierced shaft with its bands of brick, a gallery thrust out near its head, a drum of windows set back over it, a tall cone of lead, and a stair to a door high above the ground. It is a recipe of public parts: any of them is changed or left out by its name, so the same call gives a town's watchtower, a lighthouse, a keep or a water tower. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { greatTower } from 'roamwright/geometry/towns/great-tower.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
greatTower(into, { wide: 16, high: 45, cone: 18 });
greatTower(into, { aside: 40, wide: 7, high: 22, drum: 3.5, setBack: 1, parapet: 'rail', cone: 2.4, wall: 0xe6e0d2 }); // a lighthouse
greatTower(into, { aside: 70, wide: 13, high: 17, cone: 0, drum: 0, parts: { stair: null } }); // a squat keep, open to the sky
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A guard house with a name board at the gate of a campus or a works, and the cabinets of its barriers

`GUARD_HOUSE` of `geometry/towns/guard-house.js` ([Parts](part.md)). The guard house at the gate of a campus, a hospital, a works or an estate of today, and the cabinets its barriers turn in. Unlike the glazed `porterHut` it is a small building: walls of render or of stone in courses with bands, windows and a door where they are told, a broad board over the front with the name and a shield, a roof that falls to the back, and a platform with steps if it stands higher than its drive. Each is a fitting, made by its name with `buildFitting` (street-fittings.js). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { GUARD_HOUSE } from 'roamwright/geometry/towns/guard-house.js';

const faces = new CityFaces();
GUARD_HOUSE.guardHouse(faces, { windows: { front: [[0.1, 0.9]] }, doors: { left: [[0.1, 0.3]] }, board: { text: 'North Campus', badge: 'shield' } });
// or by its name, where it stands: buildFitting(faces, { kind: 'barrierCabinet', x: 4, y: 0, z: 0, ax: 1, az: 0, pick: 0.5, beacon: 0xd8281c });
```

**In `GUARD_HOUSE`:** `guardHouse`, `barrierCabinet`.

## A hearth for the middle of a hall

`buildLonghouseHearth` of `geometry/towns/longhouse-hearth.js` ([Parts](part.md)). A long hearth of kerbed stone, for the middle of a hall or a longhouse: ash, embers, logs, and firedogs with their spit. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { buildLonghouseHearth } from 'roamwright/geometry/towns/longhouse-hearth.js';

const stone = new GeometryBuilder(),
  wood = new GeometryBuilder();
const { fireSite } = buildLonghouseHearth({ stone, wood }, { x: 2, z: -1 }); // where its fire and its smoke are
```

**Gives back:** `bounds`, `fireSite`. **Shown by:** [camps-longhouse.js](../../examples/camps-longhouse.js).

## A house number, steps to a raised door, struts under an eave, a rain pipe, loose cables, an aerial or solar panels on a house of flats

`stepFloors` of `geometry/towns/house-fittings.js` ([Parts](part.md)). What hangs on the walls of a house of flats and stands at its door, once the house itself is built: its number, steps with a railing up to a raised door, a tiled porch on columns, struts under a broad eave, rain pipes with a bend at the gutter, cables gone slack, an aerial or a dish on the roof, rows of solar panels on its slope. `buildFitting` (street-fittings.js) makes each by its name, in the frame of its wall. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { stepFloors } from 'roamwright/geometry/towns/house-fittings.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  wall = { x: 0, z: 0, ax: 1, az: 0, pick: 0.4 }; // its left end, and the way along it: it looks to +z
buildFitting(faces, { ...wall, kind: 'houseNumber', y: 5, text: '22' });
const steps = { ...wall, kind: 'doorSteps', y: 1.2, x: 4, drop: 1.2 };
buildFitting(faces, steps);
stepFloors(steps); // the prisms one stands on, for `heightOnFloors`
buildFitting(faces, { ...wall, kind: 'rainPipe', y: 0.2, x: 6, high: 8, reach: 0.7 });
buildFitting(faces, { ...wall, kind: 'slopePanels', y: 9, slope: 0.4, rows: [{ along: 1, up: 0.3, count: 9 }, { along: 2, up: 2, count: 7 }] });
```

**Gives back:** Prisms, the landing first, then each step. **Shown by:** [bilkent/bodies.js](../../examples/bilkent/bodies.js).

## A house of long ago from a line of data

`createHouseKit` of `geometry/towns/house-kit.js` ([Wholes](whole.md)). The house kit: buildings assembled from real parts (window frames and glass, sills, shutters, doors and steps, jettied storeys, timber framing, eaved roofs, dormers, chimneys; and the flat-roofed courtyard house of a hot land) from plain specs, into one geometry builder per material. A world makes one with its unit shapes, its styles and palette, and the builds and extras of its own it adds. Worker-safe: a worker that builds houses makes the same kit as the page.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes(), styles: { farm: { material: 'wall', storey: 2.8, door: 0x35241a } } });
const kit = houses.kitNew(); // a builder for each material: wall, wood, stone, roof, glass ...
houses.genHouse(kit, { x: 0, y: 0, z: 0, w: 9, d: 7, h: 5.6, rot: 0, form: 'gable', style: 'farm', col: [0.7, 0.6, 0.5], rc: [0.3, 0.1, 0.1], seed: 3 });
```

**Gives back:** The kit's frame (`kitFrame`, `kitPush`, `kitPop`, `kitNew`, `kitAt`, `facePut`, `HOUSE_KEYS`, `KIT_KEYS`, `kitCounts`); `genHouse(kit, spec)`, builds one house into a kit; `buildInto(builder, name, { seed, parts, ...words })`, a kind made of parts into one builder, where it stands, for a prop that is drawn in one piece and one material, and gives back its joints: the words go to whichever parts take them, and `parts` says something of one by its name; `site(kit, spec)`, where parts are built by themselves (house-parts.js); `farShape(town, spec, place)`, tells a town's far version the blocks of a kind made of parts and gives their ids, null for any other house, and `farDome(spec)`, the blocks a domed hall is seen as from afar over its walls (`farHallDome`, roof-parts.js); `builtInForm(spec)`, the form whose far shape that has; `knowsForm(form)`, whether it is one of the kit's or of the kinds told by now; `footprint(spec)`, how `wide`, `deep` and `high` it stands and whether `round`; `movingParts(spec)`, those of its parts that move, each with its frame; `farDress(spec, part, floor)`, the window dressing of a far part of it (the numbers of `packFarDress`, window-dress.js: its far version shows the windows it builds near), null for none; `housesFromSpecs(specs, frames, build)`, builds many into a fresh kit as a worker would; `tagKit(kit, spec)`; its lit windows (`takeLitWindows`, `litWindowCount`, `addLitWindows`, `litAt`); and every part, to build with outside a house (`kitWindow`, `kitDoor`, `kitBarrel`, `kitShop`, `kitGable`, `kitChimney`, `kitFinial`, `kitBody`, `propWashing`, the courtyard parts, `forms`, `builds`, `extras`, `palette`, `courtyard`). **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [from-map-town.js](../../examples/from-map-town.js).

**Made of:**

- `geometry/towns/house-kit-boards.js`: A boarded-up front: planks nailed across a body house's ground-storey door and across a share of its front's windows, each window by its own roll (window-dress.js's BOARDS and DRESS_SALT.board), so that the far facade boards the same ones.
- `geometry/towns/house-kit-body.js`: The body of a house kit's building: its storeys, jetties, carriage arch, openings, timber framing and balcony.
- `geometry/towns/house-kit-extras.js`: What some houses of a house kit carry beside the common run, and the clutter of streets a kit builds near the viewer like a house.
- `geometry/towns/house-kit-forms.js`: The forms of a house kit's buildings: the gabled house, the hipped and corniced bodies, the flat-roofed house, the round and square towers, the low round house, the domed building and the ruin.
- `geometry/towns/house-kit-openings.js`: The openings of a house kit's walls: windows (and which lit ones throw light on the street), doors, shop fronts; a barrel by a wall.
- `geometry/towns/house-kit-roofs.js`: A house kit's roofs: pitched roofs with eaves, barge boards and ridges, dormers, chimneys and their soot, finials.
- `geometry/towns/house-measures.js`: The measures of a house of the house kit where its style says none: a plain house, and which of a style's words are lengths.
- `geometry/towns/house-shapes.js`: A house of a recipe in all the ways it is asked for: built near, told as a few blocks for the distance, measured where it stands on the ground, and with its moving parts by themselves.
- `geometry/towns/house-site.js`: Where the parts of a house are built: a house kit's builders by what they hold (`into.wall`, `into.wood`, `into.roof`), with the house they are for (its style, colors and chance), the kit's unit shapes, and the kit's own windows, doors and chimneys as tools.
- `geometry/towns/roof-age.js`: What the years do to a pitched roof: a ridge that has settled between its gables, slopes hollowed where the rafters gave, eaves that wander, and here and there a tile slipped or gone.

## A house round a court, with its door where I want it

`middleDoor` of `geometry/towns/house-kit-courtyard.js` ([Wholes](whole.md)). A courtyard house (form `courtyard` of the house kit): a flat-roofed block of mud brick under render, a tower of six faces, or four wings round an open court; storeys marked by the ends of their floor beams; small windows low down and screened ones above; a carved door; the parapet with its spouts; and on the roof a terrace with a room, a wind tower, a ribbed dome, an awning, washing and jars, reached by a stair up the outside. What a far version shows (the blocks, the room, the tower and the dome) is in the spec, so near and far are the same house. Worker-safe. Its spec, beside the kit's (x, z, w, d, h, ry): `n` storeys; `col` the render's colour and `brick` the brick's; `fired`, the plinth's and sills' colours if not the palette's; `bare` (0..1), how much render has fallen away (over a half: bare brick); `party` [back, +x, -x], how high neighbours cover those faces; `found`, metres of foundation; `doorK`, the front's bay with the door (`doorAlong`); `shop`, `loadingBay`, `screens` (the share of upper windows screened), `awning` (the terrace's share), `buttress`, `stair` (the face, 2 or 3, of a stair up the outside), `crenel`; `hex` for a six-faced tower; `court` [w, d] for wings round a court; and on the roof `gallery` ({x, z, w, h, d, cap}), `up` [x, z, w, d, height] (a room), `wind` [x, z, base] and `windH` (a wind tower; `WIND_TOWER_HEIGHT` when left out), `dome` [x, z, r, base, drum] and `rc` (its colour), with `domeLook` (house-kit-dome.js's BUILT_DOME keys) a built dome and with `domeStone` laid in stone; `watchTower` (a roof kept clear).

```js
import { middleDoor } from 'roamwright/geometry/towns/house-kit-courtyard.js';

const house = { form: 'courtyard', x: 0, z: 0, w: 9, d: 8, h: 6, n: 2, doorK: middleDoor(9) }; // the spec of a house kit's house
```

## A kind of house of my own, from our walls and roofs

`buildHouse` of `geometry/towns/house-kinds.js` ([Wholes](whole.md)). Houses as recipes: the house kit's own that are made of parts, to change one part of or to begin a kind of your own from, and how a recipe meets the place a house stands in. A kind with a recipe is one of the kit's houses in all things: built near and in the middle distance, drawn as a few blocks far away, solid as wide as its walls are.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { HOUSES, buildHouse } from 'roamwright/geometry/towns/house-kinds.js';
import { coneRoof } from 'roamwright/geometry/towns/house-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'witchTower', { title: 'Witch tower', recipe: { ...HOUSES.tower.recipe, roof: { part: coneRoof, on: 'head.top', rise: 9 } } });
const houses = createHouseKit({ shapes: createUnitShapes() }); // in a street: { form: 'witchTower', x: 10, z: 4, w: 6, d: 6, h: 9, seed: 3 }
buildHouse(houses.site(houses.kitNew(), { seed: 3 }), HOUSES.gable.recipe, { w: 8, d: 6, h: 5, rise: 3, seed: 3 }); // or with no kind at all
```

**Gives back:** The joints of each part by its name.

**In `HOUSES`:** `gable`, `hip`, `tower`, `round`, `roundCone`, `flat`, `dome`, `roundDome`, `courtyard`.

## A landing on piles reached by a railed footbridge

`landingDeck` of `geometry/towns/landing-deck.js` ([Wholes](whole.md)). A footbridge ending in a timber landing on piles. Boarded strips, rails and collision footprints use the same openings. Dimensions are in metres along the bridge and to its right.

```js
import { landingDeck } from 'roamwright/geometry/towns/landing-deck.js';

const { walls, solids } = landingDeck({ approach: 12, openings: [[[14,18],[-1,1]]] });
```

**Gives back:** One batch of faces, walking surfaces and obstructions in world coordinates. **Shown by:** [bilkent/estates/pond-deck.js](../../examples/bilkent/estates/pond-deck.js).

## A lattice girder, a truss, a steel arch over a stage or a stand, a lattice mast, a beam for stage lamps

`archLine` of `geometry/towns/lattice-truss.js` ([Parts](part.md)). A lattice of steel tubes along any line: two chords or three, laced to one another from bay to bay. Straight it is a beam that lamps hang from, bent an arch over a hall, upright a mast. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { archLine, layTruss } from 'roamwright/geometry/towns/lattice-truss.js';

const faces = new CityFaces();
layTruss(faces, { line: archLine({ from: [-20, 0, 0], to: [20, 0, 0], rise: 9 }), wide: 1.6, deep: 1.8, bay: 2 });
```

**Gives back:** `parts + 1` points. **Shown by:** [bilkent/odeon/roof.js](../../examples/bilkent/odeon/roof.js).

## A lighting rig over a stage, spotlights on a truss, a grid of lamps and loudspeakers that hangs on cables

`layLampRig` of `geometry/towns/lamp-rig.js` ([Parts](part.md)). Girders that hang over a stage or a hall with the lamps on them: one to each side of any outline, lamps in pairs that look where they are told, black loudspeaker boxes, and the cables it all hangs from. What it lights is the world's; `lamps` tells where each hangs. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layLampRig } from 'roamwright/geometry/towns/lamp-rig.js';

const faces = new CityFaces(),
  { lamps } = layLampRig(faces, { corners: [[-5, -6], [-5, 6], [5, 6], [5, -6]], y: 9, looksTo: [0, 1, 0], hangsFrom: ([x, z]) => [x, 16, z], boxes: [0] });
console.log(lamps.length, lamps[0].from, lamps[0].way);
```

**Gives back:** The front of each lamp and which way it shines. **Shown by:** [bilkent/odeon/roof.js](../../examples/bilkent/odeon/roof.js).

## A longhouse, a keep, a hut of reeds or a round house under turf

`tellLandHouses` of `geometry/towns/land-houses.js` ([Wholes](whole.md)). Houses that belong to one kind of land: a longhouse, a keep, a hut of reeds, a round house under turf. The house kit does not know them by itself, so that a page which stands none does not load them: a world tells the ones it wants, and names them in a house's `form` from then on. What a spec says of such a house in words of its own (`keep`, `hangings`, `doorWidth`) its row hands to the parts. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { KEEP, tellLandHouses } from 'roamwright/geometry/towns/land-houses.js';
import { createKindList, defineKind, kindOf } from 'roamwright/runtime/kinds/kinds.js';

tellLandHouses(['longhouse']); // in a module that the page and its workers both import
defineKind('house', 'gatehouse', { ...KEEP, title: 'Gatehouse', recipe: { ...KEEP.recipe, foot: null } }); // a kind of one's own, from one of them

const houses = createHouseKit({ shapes: createUnitShapes() });
const hall = { form: 'longhouse', x: 0, y: 0, z: 0, w: 8, d: 20, h: 3.2, rise: 3.6, rot: 0, seed: 4, hangings: 'shields' };
const { kits } = houses.housesFromSpecs([hall]);
```

**Shown by:** [camps-longhouse.js](../../examples/camps-longhouse.js).

**In `KEEP`:** `title`, `oneStream`, `recipe`, `words`.

## A niche for bins, a roof over parked cars or a kiosk at the edge of a quiet street, and any of a street's things turned to a place

`lookingAt` of `geometry/towns/lane-fittings.js` ([Parts](part.md)). What stands at the edge of a quiet street among houses: a niche of concrete with the bins of a house in it, a roof on posts for cars, a transformer's kiosk, the square of earth round a tree. `buildFitting` (street-fittings.js) makes each by its name; both open to the way the thing looks. `lookingAt` turns any fitting to a place.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { lookingAt } from 'roamwright/geometry/towns/lane-fittings.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces();
buildFitting(faces, lookingAt({ kind: 'binNiche', x: 4, z: 2, y: 0, to: [0, 0] })); // open to the street at `to`
```

**Gives back:** The row with its way, `ax` and `az`. **Shown by:** [bilkent/lojmans/street-things.js](../../examples/bilkent/lojmans/street-things.js).

## A piece of an old town wall left standing between houses, broken and grown over, or an old garden's wall

`buildOldWall` of `geometry/towns/landmark-old-wall.js` ([Wholes](whole.md)). An old town wall in a town of today: what was left standing when the town outgrew it. Rough stones on both faces, their holes where beams once stood, a top that has fallen in or still has its battlements, blocks lying at its foot, weeds on its head and ivy up its sides. It follows its line over any ground, and is made of a town's own faces, so that it is wet, dirty and lit as the houses about it are. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { OLD_WALLS, buildOldWall } from 'roamwright/geometry/towns/landmark-old-wall.js';

const faces = new CityFaces(),
  line = [[0, 0], [9, 2], [16, 9]];
const { solids } = buildOldWall(faces, { line }); // a remnant with a broken head and ivy
buildOldWall(faces, { ...OLD_WALLS.kept, line: [[0, 30], [40, 30]] }); // whole, its battlements mended
buildOldWall(faces, { ...OLD_WALLS.garden, line: [[0, 50], [24, 50]], heightAt: x => x * 0.05 }); // a low one of brick round a garden, up a slope
```

**Gives back:** What one cannot walk through, for `addHouses`. **Shown by:** [istanbul-today/garden.js](../../examples/istanbul-today/garden.js).

**In `OLD_WALLS`:** `remnant`, `kept`, `garden`.

## A poor or a shunned house, stained and damp, with a mark on its door

`createHouseNeglect` of `geometry/towns/house-kit-neglect.js` ([Parts](part.md)). What years without care, and people who mean a house ill, leave on it: a cross daubed on its front, a faded canopy sagging over an upper window, a timber balcony that has dropped at one end, stains run down from its eaves and damp climbing from its foot; and a row of iron spikes driven into a wall. Extras for a house kit (`createHouseKit`'s `extras`): each is added to its house once built, in the house's own frame, and draws all its chances from the house's seed. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseNeglect } from 'roamwright/geometry/towns/house-kit-neglect.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const shapes = createUnitShapes(),
  { neglect } = createHouseNeglect({ shapes });
const shunned = (kit, house, spec) => neglect(kit, house, spec, { mark: true, stains: true, damp: true });
const { genHouse, kitNew } = createHouseKit({ shapes, extras: { shunned } }); // a house's spec asks for it by `extra: 'shunned'`
```

**Gives back:** `neglect(kit, house, spec, { mark, board, canopy, balcony, stains, damp })`: the marks asked for, on the house's front. `ironSpikes(kit, house, spec, { face, n, down, out })`: a row of spikes in one of its walls.

## A road bridge over a harbour or a broad river of today

`buildRoadBridge` of `geometry/towns/landmark-road-bridge.js` ([Wholes](whole.md)). A long low bridge for a street of today over broad water: a carriageway with its lanes and tram rails between two walks, on piers or columns, level or humped, with rails that people lean and fish from, lamps, a row of glazed rooms under the deck along both sides where it has them, and a stretch that can be lifted between four keepers' towers. A maker for `planQuarter({ landmarks })`. Worker-safe.

```js
import { buildRoadBridge } from 'roamwright/geometry/towns/landmark-road-bridge.js';

// wide, with trams in the middle, cafes under its deck, a stretch that opens, and rods along its rails
const long = { x: -83, y: 5, z: 620, yaw: 2.07, size: [460, 42] };
buildRoadBridge(long, { trams: true, rooms: true, opens: 60, rods: 60 });
// two lanes on slim columns, humped, without a room or a tower
buildRoadBridge({ x: 0, y: 3, z: 0, size: [90, 11] }, { rise: 2.4, span: 15, piers: 'columns' });
// a broad one of many piers, level, its lamps in the middle
buildRoadBridge({ x: 0, y: 6, z: 0, size: [300, 25] }, { span: 30, lampsAt: 'middle' });
```

**Gives back:** Its faces, and the panes of its rooms. **Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A sleeping gallery on a flat roof

`galleryParts` of `geometry/towns/house-kit-courtyard-roof.js` ([Parts](part.md)). What stands on a courtyard house's roof: a wind tower, a ribbed dome on its drum (or a built one, in a look of its town's), a room set back from the front, an open sleeping gallery, and the terrace's awning, washing, jars and pigeon cote. Worker-safe.

```js
import { galleryParts } from 'roamwright/geometry/towns/house-kit-courtyard-roof.js';

const [wall, cap] = [[0.42, 0.34, 0.24], [0.3, 0.24, 0.17]];
galleryParts({ x: 0, z: 0, w: 4, h: 2.4, d: 3, cap }, wall, (x, y, z, w, h, d, colour) => into.box(x, y, z, w, h, d, colour));
```

## A slender tower or a minaret among a town's houses

`createKitTowers` of `geometry/towns/house-kit-towers.js` ([Wholes](whole.md)). A house kit's slender towers: a minaret or a spire tower (town-minaret.js) built in place of a house, so a town's quarter draws it in detail near the viewer and the caller's far parts stand in for it beyond. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createKitTowers } from 'roamwright/geometry/towns/house-kit-towers.js';

const { minaret } = createKitTowers({ U: createUnitShapes() });
```

**Gives back:** `minaret`, called as (kit, random, spec) in place of a house: the tower `spec.tower` gives (`towerParts`'s options: `form` `minaret` or `spire`, its height, radius or width, balconies, cap and colours), its foot's middle at the spec's origin, turned by the spec's `rot`, laid in the kit's stone.

## A stepped tower with a mast in a town of today

`buildSteppedTower` of `geometry/towns/landmark-tower.js` ([Wholes](whole.md)). A tower of the first age of tall houses for a town of today: it steps back as it rises, ribs of stone run up between its windows from the street to each step, and a crown of smaller steps carries a mast. A maker for `planQuarter({ landmarks })`. Worker-safe.

```js
import { buildSteppedTower } from 'roamwright/geometry/towns/landmark-tower.js';

const { walls, glass } = buildSteppedTower({ x: 0, z: 0, size: [38, 34], height: 180 }); // or a maker for `planQuarter({ landmarks })`
```

**Gives back:** Its faces, the panes apart, as `buildHouse` gives a house's. **Shown by:** [modern-town/place.js](../../examples/modern-town/place.js).

## A stone quay with bollards, piers, cranes and warehouses

`createHarbourKit` of `geometry/towns/harbour-kit.js` ([Groups and places](place.md)). Procedural harbour works kit beside the ship kit and breakwater seawall: stone quayside aprons, coping, bollards, mooring rings and water stairs (`quayside`), straight waterfront walls with bollards (`quayWall`), walkable quay decks (`quayDeck`), timber piers on piles (`pier`), working harbour gear with cranes, cargo, drying nets and moored/anchored craft (`harbourGear`), waterfront warehouse and shop rows with passages and landed cargo stacks (`harbourStores`), quay approach furniture including gate, toll booth, standards, drying nets, carved stone loads and palms (`harbourLanding`), fortified naval fleet dockyards with moored warships, gangways, spare-spar ricks, outer anchorage and dividing yard wall (`navalYard`), plus curving breakwater moles and beacon lighthouses (`seawall`, `mole`, `moleLight` via `createSeawall`). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHarbourKit } from 'roamwright/geometry/towns/harbour-kit.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { quayWall } = createHarbourKit({ shapes: createUnitShapes() });
quayWall(into, mulberry32(31), { width: 120, level: () => 3, stone: 0xb7ae98, bollards: { half: 50, step: 10, at: 3.5 } });
```

**Gives back:** Harbour works builders.

## A timber hall, a roof of shingles or bark, or shields and bones under its eaves

`timberHall` of `geometry/towns/longhouse-parts.js` ([Parts](part.md)). The parts of a longhouse: a hall of posts and planks on a sill of stone, its boarded gables, a roof laid in tiers of shingle or bark far out over the walls, the louvre its smoke leaves by, and what hangs under its eaves. Parts of a house as those of house-parts.js. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { tieredRoof, timberHall } from 'roamwright/geometry/towns/longhouse-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 6 });
const { eaves } = timberHall(into, { wide: 7, deep: 16, high: 3, wall: 0x7a6248 }); // its door is to be at the end, to +z
tieredRoof(into, { at: eaves.at, fits: eaves, rise: 3, laid: 'bark' });
```

## A tower that leans over the roofs of its town

`addLeaningTower` of `geometry/towns/leaning-tower.js` ([Parts](part.md)). A tall round tower that leans as its foot sinks: a battered plinth, a slender shaft with a string course every second storey, paired windows under hoods, a door raised so that its sill lies level with the ground once all has tilted, a ring of merlons and a pointed cap. It leans towards its door, along +z of the builder's frame, and gives back what a visitor bumps into. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { addLeaningTower } from 'roamwright/geometry/towns/leaning-tower.js';

const stone = new GeometryBuilder();
const { rounds, porch } = addLeaningTower(stone, { x: 0, z: 0, radius: 2.5, height: 44, lean: 0.17 });
```

**Gives back:** What a visitor bumps into, in the builder's frame: the sunk plinth and its overhang at a walker's height, and the door's jambs.

## A town's houses cut into squares of the ground, for each to be drawn by itself

`cutKit` of `geometry/towns/house-kit-cut.js` ([Matter and motion](matter.md)). A filled house kit cut into cells of the ground, so a renderer can cull and batch each cell: a cell's arrays per kind, its bounding sphere, and whether it holds only small parts. Worker-safe.

```js
import { KIT_KEYS } from 'roamwright/geometry/builder/house-kit-palette.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { cutKit } from 'roamwright/geometry/towns/house-kit-cut.js';
import { kitWear } from 'roamwright/geometry/towns/house-kit-marks.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  kit = houses.kitNew();
for (const kind of KIT_KEYS) kit[kind].pb = []; // each part's start is noted, so that the kit can be cut
kitWear(kit, 3, 2);
const cells = cutKit(kit, 16); // squares of sixteen metres: a list to each kind
```

**Gives back:** A list of cells to each of `KIT_KEYS`.

## A village's houses along its roads, each with its front to the road

`standHousesAlong` of `geometry/towns/house-plots.js` ([Groups and places](place.md)). The rule by which houses stand along roads that nobody planned: plots on both sides of each road, nearest the middle of the place first, each house with its front to its road, a little out of line with the next, and clear of its neighbours, the roads and the water. Villages are laid by it (`layVillage`), and so are the houses a map leaves out (`fillStreets`). Worker-safe: it needs no Three.js.

```js
import { standHousesAlong } from 'roamwright/geometry/towns/house-plots.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const houses = [],
  road = Array.from({ length: 60 }, (_, i) => [i * 3 - 90, 0]);
standHousesAlong({
  ...{ centre: { x: 0, z: 0, r: 80, houses: 9 }, roads: [{ fine: road, w: 4 }], random: mulberry32(3) },
  ...{ ground: () => 5, waterLevel: 0, roadDistance: (x, z) => Math.abs(z), riverDistance: () => Infinity },
  ...{ free: (x, z, r) => houses.every(one => Math.hypot(one.x - x, one.z - z) > one.r + r), build: house => houses.push(house) },
});
```

**Gives back:** How many houses were stood.

## A wall, a roof, a door or a chimney for a house of my own kind

`drumWall` of `geometry/towns/house-parts.js` ([Parts](part.md)). The parts of a house: walls round a box or a drum, a gabled, hipped, coned or domed roof, a cornice, a corbelled head, a chimney, a door and a window. The house kit's own houses are made of these, and a kind of your own takes them too. A part stands upright on its joint, its front to +z, and is built into a house's site (`houseKit.site`). Whatever it is not told, it takes from the house's style. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coneRoof, drumWall } from 'roamwright/geometry/towns/house-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const kit = houses.kitNew();
const into = houses.site(kit, { seed: 4 }); // a tower with no house and no recipe round it
const { eaves } = drumWall(into, { high: 7, wide: 5, narrows: 0.8, wall: 0xb9ae98 });
coneRoof(into, { at: eaves.at, fits: eaves, rise: 3, roof: 0x8c4c38 });
```

**Shown by:** [small-world-mill.js](../../examples/small-world-mill.js).

## A wooden landing stage with goods on it, a fishermen's jetty, a small harbour's pier in use

`landingStage` of `geometry/towns/landing-stage.js` ([Wholes](whole.md)). A landing stage at the edge of a town, whole: a jetty of planks on piles out over the water, what has been unloaded on it and on the shore behind, nets hung up to dry and rope in coils, with a way kept free for whoever carries. Tell it the goods, or let chance take them. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { landingStage } from 'roamwright/geometry/towns/landing-stage.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { hands } = landingStage(into, { long: 16, wide: 4, goods: ['casks', 'sacks', 'jars'], ashore: 3 }); // joints: a porter for each
landingStage(into, { aside: 14, long: 7, wide: 1.6, goods: ['nets'], racks: 2, ashore: 0 }); // a fisherman's
landingStage(into, { aside: 30, long: 22, wide: 6, goods: ['crates', 'crates', 'kegs'], ashore: 0, water: 2 }); // a lake steamer's pier
```

**Costs:** some 47,000 triangles with its goods, racks and ropes; with `detail: 1` a third

## A yard behind a house with a well, a vine, washing, a vegetable bed, firewood and hens

`houseYard` of `geometry/towns/house-yard.js` ([Wholes](whole.md)). The yard of a house in an old town, whole: its wall of stones or fence of boards, a path trodden to the door, and what the people of the house have in it: a well, a vine on a trellis, a bed of greens, washing on a line, firewood with its block, a lean-to, jars and baskets, hens, and the places of its trees. Tell it what it holds, or let chance take it by how `likely` each is. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { houseYard } from 'roamwright/geometry/towns/house-yard.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { trees } = houseYard(into, { wide: 9, deep: 8, seed: 5 }); // joints: plant what you like there
houseYard(into, { aside: 14, wide: 12, deep: 7, bound: 'boards', holds: ['bed', 'bed', 'bed', 'tree', 'hens'] }); // a kitchen garden
// its greens and its vine stand only on a site with a list of plants: `createWorldGarden`
houseYard(into, { aside: 30, wide: 7, deep: 7, bound: 'none', holds: ['well', 'washing', 'store'] }); // a common yard
```

**Costs:** some 1,500 triangles near by without its plants; with `detail: 1` a fifth

## An iron fence round a garden, a park or a monument in a town of today

`buildIronFence` of `geometry/towns/iron-fence.js` ([Parts](part.md)). A fence of iron bars round a garden, a yard or a monument in a town of today, as the town's own faces: posts with their knobs, two rails, upright bars between them with points, rings, both or nothing on their heads, on a low wall, closed at its bends, or on the ground. It follows its line round any corner and over any slope, and leaves open what it is told to. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { IRON_FENCES, buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';

const faces = new CityFaces();
buildIronFence(faces, { line: [[0, 0], [9, 0], [12, 5]] }); // knee-high round a planted bed
buildIronFence(faces, { ...IRON_FENCES.park, line: [[0, 20], [30, 20]], open: [[13, 16]] }); // tall and pointed on a low wall, with a way in
buildIronFence(faces, { ...IRON_FENCES.park, heads: 'ringedPoints', line: [[0, 30], [9, 30]] }); // rings between the pointed bars
buildIronFence(faces, { ...IRON_FENCES.hoops, line: [[0, 40], [14, 40]], heightAt: x => x * 0.06 }); // bent hoops along a lawn, up a slope
// one railing of green tube on both sides of a path, bent down into the ground at each end
buildIronFence(faces, { ...IRON_FENCES.bent, colour: 0x2f5b45, runs: [{ line: [[0, 50], [8, 50]] }, { line: [[11, 50], [20, 52]] }] });
buildIronFence(faces, { heads: 'none', rails: 0, wall: { high: 0.9, thick: 0.2, stuff: ['concrete', 0xb5b2a6, 0.5] }, line: [[0, 60], [30, 60]] }); // a low wall and no iron
```

**Gives back:** What one cannot walk through, for `addHouses`. **Shown by:** [bilkent/dorms/things.js](../../examples/bilkent/dorms/things.js), [bilkent/gates.js](../../examples/bilkent/gates.js).

**In `IRON_FENCES`:** `bed`, `park`, `tube`, `bent`, `hoops`.

## An old round tower among the houses of a town of today, with lit windows, a gallery and a stair to its door

`buildRoundTower` of `geometry/towns/landmark-round-tower.js` ([Wholes](whole.md)). An old round tower in a town of today: a tapering shaft with bands, small openings and a door at the head of a stair that climbs round it, a gallery on corbels with its rail, a drum of windows behind which rooms are lit, and a roof of sheet metal with its seams and finial. The sister of `greatTower` (which is built with the house kit), made of a town's faces, so that it has panes with rooms, dirt, wet and lamps as the houses about it. Every part is told by numbers and can be left out. Worker-safe.

```js
import { ROUND_TOWERS, buildRoundTower } from 'roamwright/geometry/towns/landmark-round-tower.js';

const { walls, glass } = buildRoundTower({ x: 0, y: 0, z: 0 }); // a town's old watchtower
// a water tower of brick, its tank thrown out over the shaft, no stair
buildRoundTower({ x: 60, y: 0, z: 0 }, { ...ROUND_TOWERS.water, shaft: { radius: 4.2, high: 24, stuff: ['brick', 0x8a4b37, 0.6] } });
// a lighthouse: slender, white, with a lamp room of glass
buildRoundTower({ x: 120, y: 0, z: 0 }, ROUND_TOWERS.light);
```

**Gives back:** Its faces, for `cityMesh`, and how high over its foot the gallery's floor, the foot of its roof and its highest point are. **Shown by:** [istanbul-today/tower.js](../../examples/istanbul-today/tower.js).

**In `ROUND_TOWERS`:** `watch`, `water`, `light`.

## An old street fountain of carved stone in a town of today, against a wall or by itself

`buildFountain` of `geometry/towns/landmark-fountain.js` ([Wholes](whole.md)). A drinking fountain in the streets of a town of today that is older than the town about it: a front of dressed stone with a niche under an arch, a tablet of gilt writing over it, spouts, a trough, pilasters at its ends, a cornice and a flat eave. The sister of `wallFountain` (which is built with the house kit), made of a town's own faces, so that it is wet, dirty and lit as the houses about it are. Every part is told by numbers and can be left out. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { FOUNTAINS, buildFountain } from 'roamwright/geometry/towns/landmark-fountain.js';

const faces = new CityFaces();
buildFountain(faces, { x: 0, z: 0, yaw: 0 }); // of carved marble, with writing and an eave
buildFountain(faces, { x: 8, z: 0, yaw: 0 }, FOUNTAINS.plain); // a small one of the street's own stone
buildFountain(faces, { x: 18, z: 0, yaw: 0 }, { ...FOUNTAINS.trough, spouts: 3 }); // long and low, for beasts
```

**Gives back:** Where water may run from and where it stands, `[x, y, z]`, and what one cannot walk through, for `addHouses`. **Shown by:** [istanbul-today/garden.js](../../examples/istanbul-today/garden.js).

**In `FOUNTAINS`:** `carved`, `plain`, `trough`.

## Houses along my roads without saying where each stands

`planHomes` of `geometry/towns/home-rows.js` ([Groups and places](place.md)). The houses of a small place from as little as its author cares to say: a number of them along the roads, or rows of data in which only the place is needed. What a row leaves out is drawn from the seed, and a house that is given no turn faces the nearest road. The rows made are what `createHouseKit` builds from. Worker-safe: it needs no Three.js.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { planHomes } from 'roamwright/geometry/towns/home-rows.js';

const roads = [{ name: 'The street', line: [[-50, 0], [50, 0]], width: 6 }];
const row = planHomes({ houses: 10, roads, ground: groundAt, seed: 7 }), // ten along the street
  two = planHomes({ houses: [{ x: 4, z: 12 }, { x: 20, z: 12, storeys: 3, style: 'stone', roof: 0x5c686a }], roads, ground: groundAt, seed: 7 });
```

**Gives back:** Specs for `housesFromSpecs` of the house kit. **Shown by:** [istanbul-1580/harbour.js](../../examples/istanbul-1580/harbour.js), [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js).

## Houses burnt out: broken walls, black beams, a roof half gone

`createCharredForms` of `geometry/towns/house-kit-charred.js` ([Wholes](whole.md)). What a fire leaves of a house. A roofless shell: broken walls, fallen beams and rubble (the house kit's form `ruin`, built for any spec whose `ruin` is under 1). Or a house whose pitched roof burned: charred rafters over the bare wall heads, with the house open to the sky under them. A spec asks for that with `charred: true` (town-burned.js's `burnHouse` sets it), in the forms `gable`, `hip` and `tower`. Near they are built with the house kit, far as instanced blocks. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createCharredForms } from 'roamwright/geometry/towns/house-kit-charred.js';

const { kitRuin } = createCharredForms({ U: createUnitShapes(), kitPush() {}, kitPop() {}, black: [0.01, 0.01, 0.01] });
```

**Gives back:** `kitRuin(kit, house, spec)`, the shell; and the roofs over walls `w` by `d` whose heads are at `y`: `charredHip(kit, spec, y, w, d)`, its ridge along the longer side, and `charredGable(kit, spec, y, w, d, gable)`, its ridge along the front for a spec's `turn`, its gable walls of the part `gable`.

## Ivy up a wall, weeds by a path, reeds by the water, plants in tubs or in walled beds beside a house, a clipped hedge, weeds or flowers over a piece of ground

`climber` of `geometry/towns/garden-parts.js` ([Parts](part.md)). What grows about a building, as parts of its recipe: a creeper up its wall, weeds along a path, reeds at the water's edge, tubs with small trees and bushes on a roof, fruit trees in tubs on a terrace, beds walled in stone, a clipped hedge, weeds and flowers over a piece of ground. The plants themselves go into the site's `plant`, a list of plants (`createPlantList`, geometry/plants/plant-garden.js) that the world grows with its others; without one the stems, tubs and walls stand alone. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
import { climber, clippedHedge, fruitTub, grownPlants, planter, reedClumps, tubPlant, weedTufts } from 'roamwright/geometry/towns/garden-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const plant = createPlantList({ frame: houses.kitFrame });
const into = houses.site({ ...houses.kitNew(), plant }, { seed: 2 });
climber(into, { wide: 5, high: 6, runners: 9 });
weedTufts(into, { ahead: 2, wide: 6, deep: 2, count: 30 });
reedClumps(into, { ahead: 3, wide: 6, deep: 1, count: 9 });
tubPlant(into, { ahead: 5, row: 4, gap: 1.8 });
planter(into, { ahead: 8, wide: 2.3, deep: 5 });
fruitTub(into, { ahead: 11, aside: 2, pair: true });
clippedHedge(into, { ahead: 13, long: 6 });
grownPlants(into, { ahead: 18, wide: 6, round: true, grows: ['nettle', 'sedge'], count: 30 });
const orders = plant.orders(); // for the world's plants
```

## Lamp light on walls as geometry

`lampWashArrays` of `geometry/towns/lamp-wash.js` ([Matter and motion](matter.md)). Lamp light on walls, as geometry: each spot a fan of triangles on a wall's face, brightest at the lamp and none at its edge, in rings that fall off fast and then slowly. Drawn added to what is there (`createLampWashMaterial`). Worker-safe.

```js
import { lampWashArrays } from 'roamwright/geometry/towns/lamp-wash.js';

const spots = [0, 2, 0, 1, 0, 3, 1, 0.5, 1]; // a lamp two metres up a wall that faces +x, its light three metres wide
lampWashArrays(spots, [1, 0.5, 0.25]);
```

**Gives back:** Unindexed triangles, three numbers to a vertex each.

## Landing stages along a town's shore, and porters between them and the gates

`planLandings` of `geometry/towns/landing-plan.js` ([Wholes](whole.md)). Where the landing stages of a town stand along its shore, which vessel lies alongside to be unloaded, and where people are at work about them, as numbers alone: each runs straight out from the water's edge wherever that lies, its planks above the water and the ground. `standLandings` builds them (`landingStage`), and the planks to the vessels. Worker-safe.

```js
import { aboutLandings, planLandings } from 'roamwright/geometry/towns/landing-plan.js';

const stages = planLandings({
  stages: [{ x: -40, long: 12, wide: 2.4 }, { x: 10, long: 20, wide: 4, goods: ['casks'] }],
  shoreAt: (x, z) => 50 + x / 10 - z, // land to the north
  heightAt: (x, z) => (50 + x / 10 - z) / 8,
  out: () => 200, isNorth: true,
});
aboutLandings(stages, { gates: [[0, 20]], about: [{ aside: -4, ahead: -5, faces: 1.2, look: 'merchant', does: 'talk' }] }); // rows of people
```

**Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Parts of a house of my own placed on its walls, one builder for each material

`createKitFrame` of `geometry/towns/house-kit-frame.js` ([Matter and motion](matter.md)). The house kit's builders, one per material, and the frame its parts are placed in: kitPush and kitPop move it, facePut places on a wall. Worker-safe: no DOM, no WebGL.

```js
import { createKitFrame } from 'roamwright/geometry/towns/house-kit-frame.js';

const { kitNew, kitPush, kitPop } = createKitFrame(),
  kit = kitNew();
kitPush(12, 0, 4, 0.6); // the house stands there, turned
kit.wall.box(0, 1.5, 0, 6, 3, 5, [0.6, 0.55, 0.45]);
kitPop();
```

**Gives back:** `kitFrame`, the frame's matrix (stable, read by every builder); `kitPush`, moves it by a translation in metres and turns about y then z in radians, remembering the old one; `kitTilt`, the same but tipped about x; `kitPop`, puts the old one back; `kitNew(lean, kinds)`, a fresh kit of builders, one per kind (`lean`: built for the middle distance, where a house that knows how gives its rounded and finer parts fewer faces; `kinds`: a bit each, `EVERY_KIND`'s, the others keep nothing); `kitAt(kit, x, y, z, ry, streetLit, fn, random)`, calls fn(kit, random) with the frame at (x, y, z) turned by ry, its glass lit by street light at height y when `streetLit`; `kitAtPaced`, the same for a prop made in steps (`work(kit, random)`, runtime/frames/in-steps.js) with a breath between two, the frame and the ground's height given back for as long as each breath lasts.

## Recycling bins in several colours, a wooden hut and bowls for street cats and dogs

`RECYCLED` of `geometry/towns/kind-things.js` ([Parts](part.md)). What the people of a street put out for one another and for its animals: a point for what is used again, a bin for each kind with its slot and its words, and a small wooden house for the cats or the dogs that live there, with two bowls before it. Kinds of `buildFitting`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { RECYCLED } from 'roamwright/geometry/towns/kind-things.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  at = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...at, kind: 'recyclingPoint', x: 0 });
buildFitting(faces, { ...at, kind: 'recyclingPoint', x: 4, bins: [...RECYCLED, { name: 'BATTERIES', colour: 0xb04a2c, slot: 'round' }] });
buildFitting(faces, { ...at, kind: 'animalHut', x: 7 });
```

## Stains, soot and wear on walls and before doors

`kitWear` of `geometry/towns/house-kit-marks.js` ([Matter and motion](matter.md)). Weathering on a house kit's walls: stains run down from sills and eaves, soot above openings, wear and tilled earth on the ground, all as see-through decals in the kit's `stain` builder. Each decal's vertex colour is not a colour: it carries (across, down, pattern) for the material that draws the kit's stains. Worker-safe and stateless.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { kitTilled, kitWear } from 'roamwright/geometry/towns/house-kit-marks.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
kitWear(kit, 3, 2); // where boots have passed: three metres by two
kitTilled(kit, 1, 0.05, 6, 5, 1.2); // a bed of dug earth
```

## The great buildings of a town from a list, with their guards, lamps, steps and gardens

`createLandmarks` of `geometry/towns/landmarks.js` ([Wholes](whole.md)). Raises the great buildings of a town from rows of data: each a kind of house on a plot, turned as its row says, built into the town's batches, and what comes of it told to the town: what stops a visitor, the steps and floors that carry one, who waits before it, the lamps and fires, the trees of its garden, and how it has sunk since it was built. A world gives its kit, its plots and its own props once. Worker-safe.

```js
import { GeometryBuilder, createHouseKit, createUnitShapes } from 'roamwright';
import { gableRoof } from 'roamwright/geometry/towns/house-parts.js';
import { createLandmarks } from 'roamwright/geometry/towns/landmarks.js';
import { doorSteps, wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'countingHouse', {
  title: 'Counting house',
  recipe: {
    hall: { part: wallMass, wide: 12, deep: 9, high: 7 },
    roof: { part: gableRoof, on: 'hall.top', rise: 3 },
    steps: { part: doorSteps, on: 'hall.front' },
  },
});
const houses = createHouseKit({ shapes: createUnitShapes() });
const { raise } = createLandmarks({ houses, plots: { market: { u: 40, v: 25 } } });
const solids = [];
const town = {
  kit: houses.kitNew(), // small things, for near by
  grey: new GeometryBuilder(), // stone that is seen from as far as the town is
  f: { world: (u, v) => [u, -v] },
  Y: () => 0,
  solid: (...solid) => solids.push(solid),
  sp: { decks: [] },
  doors: [],
  workers: [],
  orders: [],
};
const waiting = [{ aside: 2, ahead: 8 }];
raise(town, [{ plot: 'market', kind: 'countingHouse', seed: 4, turn: Math.PI / 2, waiting, lamps: [[1.4, 3, 5, 0]] }], mulberry32(9));
```

**Gives back:** Raises a list of them, in its order; `random` is the stream their people are drawn from. It refuses, before anything is built, a row with a word that is not one of a landmark's.

## The great gate of a palace or a hall, with its fanlight and arch

`greatGate` of `geometry/towns/gate-parts.js` ([Parts](part.md)). The gate of a palace, a college or a bank as one part: two tall leaves bound with metal, jambs with their heads, a glazed fanlight with its bars and the ring of stones over it. It is a recipe of the parts of front-parts.js and stonework-parts.js (`GREAT_GATE` gives it for a size), and any row of it can be changed or left out by its name. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { archLeaf, archway, greatGate } from 'roamwright/geometry/towns/gate-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 16, deep: 12, high: 10 });
greatGate(into, { at: front.at });
greatGate(into, { at: front.at, aside: 5.4, wide: 2, high: 2.8, parts: { bars: null, plates: null } }); // a plainer one beside it
archLeaf(into, { ahead: 26, aside: 6, pair: true, wide: 6, spring: 6, rise: 2, ajar: -1.4 }); // the leaves of a wider gate under a flat arch, thrown open
archway(into, { ahead: 20, wide: 8, deep: 4, high: 9, clear: 6 }); // the way in through the wall before it
```

## The ground of a walled town: its streets' level, its quay, its gates' aprons

`createTownGround` of `geometry/towns/land-town-ground.js` ([Parts](part.md)). A walled town's ground, in the town's own frame: `u` along its front (a port's waterfront), `v` inland from it.

```js
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createTownGround } from 'roamwright/geometry/towns/land-town-ground.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { fbm, vnoise } = createNoise(7),
  keep = { u: -90, v: 170, w: 40, d: 40, terrace: 2 },
  plan = { yaw: 0, half: 160, depth: 220, quayHalf: 90, quay: 3, rise: 10, gates: [], keep },
  frame = townFrame({ id: 'port', x: 0, z: 0, water: 0, plan }),
  ground = createTownGround({ fbm, vnoise, site: createLandSite() });
ground.groundAt(frame, ...frame.world(0, 80), 6); // metres, a street behind the quay
```

**Made of:**

- `geometry/towns/gate-tracks.js`: The tracks worn into the ground out of a town's gates by feet, hooves and carts (land-town-ground.js): a fan of them from a point just out of the gate, or a gate's own, each leaving the way out along it where it says, as a path meets a road.

## The houses of a town built on other cores while the page goes on

`createPooledKit` of `geometry/towns/house-kit-pool.js` ([Wholes](whole.md)). Houses of a house kit built by a pool of workers, for a builder that fills a kit and makes it meshes whole. The builder fills the pooled kit as it would any (genHouse included): a plain house is noted with where it goes instead and built on another core meanwhile; `mesh` then makes the kit's meshes with every house in its place, and its lit windows in theirs, as the page alone would have built them.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createPooledKit } from 'roamwright/geometry/towns/house-kit-pool.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';

const houseKit = createHouseKit({ shapes: createUnitShapes() }),
  pool = { pooled: () => false, ready() {}, runOrHere() {} }; // a page's own is `createWorkerPool`'s
const PooledKit = createPooledKit({ houseKit, pool, kitMeshes: createHouseKitMeshes().kitMeshes });
const pooled = new PooledKit();
houseKit.genHouse(pooled.kit, { x: 0, y: 0, z: 0, w: 8, d: 7, h: 6, rot: 0, form: 'gable', rise: 2, col: [0.6, 0.5, 0.4], rc: [0.3, 0.1, 0.05], seed: 4 });
```

**Gives back:** The PooledKit class: `new PooledKit()` holds a fresh `kit`; `mesh(parent, breathe)` promises its meshes under parent; `parts(breathe)` promises each kind's arrays with the pool's houses in their places, and what it has of `EXTRA_KEYS` last (the kit is let go).

## The walls, the battlements or the great door of a castle

`deepWall` of `geometry/towns/keep-parts.js` ([Parts](part.md)). The parts of a keep, the great tower of an old stronghold: thick walls between buttresses with few openings set deep in them, a battered foot, a crenellated head on corbels, a walk of leads, and a great arched door over low steps. Parts of a house as those of house-parts.js; a wall or a gatehouse of your own takes the head and the door as well. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { crenellatedHead, deepWall } from 'roamwright/geometry/towns/keep-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 9 });
const { eaves } = deepWall(into, { wide: 12, deep: 9, high: 14, doorway: false, wall: 0x8f8a7e });
crenellatedHead(into, { at: eaves.at, fits: eaves, broken: 0.2 }); // a fifth of its merlons have fallen
```

## Where cranes, bollards and moored boats go along a quay

`craneX` of `geometry/towns/harbour-front.js` ([Parts](part.md)). Where things stand along a harbour's front, as numbers alone: the edge of its quay, its cranes, its bollards, the rings in its wall and the deck one walks on. Worker-safe.

```js
import { bollardsAlong, craneX } from 'roamwright/geometry/towns/harbour-front.js';

const bollards = bollardsAlong(90), // along a quay of 180 m
  crane = craneX(22, 90); // the nearest place to 22 that no bollard is in the way of
```

**Gives back:** Snapped along-quay coordinate in metres.

## Inner parts that several share

- `geometry/towns/house-kit-courtyard-parts.js`: The parts of a courtyard house, placed on a wall face (`facePut`): windows in deep reveals behind wooden screens, carved doors in arched surrounds, the benches and jars by them, a shop's counter and awning, water spouts and the ends of roof beams. house-kit-courtyard.js puts them together.
- `geometry/towns/house-kit-doorstep.js`: What people keep against the front of the house they live in: firewood under the window, a bench, pots of herbs, jars, a broom, a ladder hung along the wall, baskets.
- `geometry/towns/house-kit-wear.js`: Where a house's render has gone and the masonry under it shows: ragged patches on a wall, and corners knocked off by carts, barrows and a few hundred winters.
