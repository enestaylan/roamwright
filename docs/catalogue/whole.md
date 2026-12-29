---
title: Wholes
---

# Wholes

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

One thing by itself: a person, a horse, a house, a ship, a tree. Take it as it is, or vary it by its options.

Level 3 of 6; made of: [Parts](part.md); goes into: [Groups and places](place.md). [All needs](README.md).

## A beast bound to a cross or a rack, alive

`createBoundFigure` of `rendering/animals/bound-figure.js`. A beast that hangs bound to a frame of timber, a cross or a rack, and still breathes (motion/acting/stirring.js moves it): one figure for a film's cast.

```js
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { createBoundFigure } from 'roamwright/rendering/animals/bound-figure.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';

const beast = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) }),
  captive = createBoundFigure(beast, { frame: geometry, lean: -0.3, lift: 4, height: 12, ribs: 'chest', gives: ['neck', 'head'], stiff: 1, kind: 'captive' });
scene.add(captive.group);
```

**Gives back:** The figure: its `group`, `hi` and `lo`, its `height` and `kind`.

## A boat at a quay that fries fish, or sells fruit or flowers, lit all evening

`sellingBoat` of `geometry/vehicles/selling-boat.js`. Boats that lie at a quay and sell from their decks: a broad hull with a counter towards the land, a roof over it and strings of bulbs from bow to stern. One that fries fish, one heaped with fruit, one with flowers; any goods, colours and name. A row of `sellingBoat` is one of `createMooredBoats`.

```js
import { SELLING_BOATS, sellingBoat, sellingFolk, sellingGlows, sellingQueue } from 'roamwright/geometry/vehicles/selling-boat.js';

const quay = [[0, 0], [60, 4]]; // its edge, the water to the right of it
const boats = [
  sellingBoat('fryer', { on: quay, at: 8, name: 'FISH & BREAD', hull: 0x20497a }),
  sellingBoat('fruit', { on: quay, at: 24, name: 'ORANGES', paint: 0x2f6a3a }),
  sellingBoat({ ...SELLING_BOATS.flowers, long: 6 }, { on: quay, at: 40, paint: 0x8a3a5a }),
];
const glows = boats.flatMap(boat => sellingGlows(boat)); // her light on the paving, for `lightStreets`
const folk = boats.flatMap(boat => sellingFolk(boat, { buyers: 5 })); // who sells, who is served and who eats, for `createStreetLife`'s `stayers`
const queues = boats.map(boat => sellingQueue(boat)); // the lines of who queues, for `waitingLine` (geometry/towns/who-waits.js)
```

**Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A car, a bus, a lorry, a tram of today or a vehicle of my own

`buildVehicle` of `geometry/vehicles/vehicle-build.js`. Builds a vehicle of today from the recipe of its kind (`vehicle-kinds.js`): its body, cut into panels, with all that is fixed to it and seen in it, at five levels of detail, ready to be drawn many times over; and tells its shape: where its axles and its seats are. Worker-safe.

```js
import { buildVehicle } from 'roamwright/geometry/vehicles/vehicle-build.js';

buildVehicle('saloon', 0).triangles; // near, in full
buildVehicle('saloon', 2).triangles; // far off
```

**Gives back:** Its corners about the middle of its length on the road, facing +z. `face`: what each belongs to (`VEHICLE_FACE`); `wheel`: `[z, y, x]` of the axle a wheel's corner turns about, `y` 0 for all else and `x` 0 where the wheel does not steer; `mark`: as `VehicleMesh#corner` takes it; `glass`: the same of the panes and lenses one sees through, near by only.

## A cart, a barrow or a wagon of one's own to sell from in a street

`cartForm` of `geometry/towns/cart-forms.js`. The forms of a cart that sells in a street of today, as rows of numbers: `CART_FORMS` has the engine's own, `defineKind('cart', name, row)` adds a world's. `buildStreetCart` (`geometry/towns/street-cart.js`) builds any of them. Worker-safe.

```js
import { cartForm } from 'roamwright/geometry/towns/cart-forms.js';

cartForm({ base: 'barrow', long: 3 }).counter; // 0.86: what is not said comes from the base
```

**Gives back:** All that is said of it.

## A cart, a wagon or a coach, of the engine or of my own parts

`buildCart` of `geometry/vehicles/cart-kinds.js`. The engine's carts, wagons and coaches, each a recipe of the parts in this folder, and the one call that builds one: one of these, or a world's own.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildCart } from 'roamwright/geometry/vehicles/cart-kinds.js';

const yard = new GeometryBuilder();
buildCart(yard, 'tiltWagon', { wood: 0x6f4a35, tilt: { cloth: 0x7f9a8a } });
```

**Gives back:** The joints of each part.

## A cask, a crate, a stall, a tent or a torch on open ground, in a page's first load

`standInStreet` of `geometry/props/street-kinds.js`. The recipes of what stands in streets, markets and camps: casks, crates, a stall and its goods, sacks, tents, a cookfire, a brazier, a torch on a pole. The builders of towns take them from this short list, which is in a page's first load; `THINGS` (thing-kinds.js) has them among all the others, fetched with the first room that has any.

```js
import { standInStreet } from 'roamwright/geometry/props/street-kinds.js';

standInStreet(kit, 'poleTorch', { x: 2, z: -1, long: 3 });
```

**Gives back:** The joints of its parts.

## A cast whose people have homes: on the ground, in a room, or aboard what moves

`actorNameSeed` of `motion/films/cast-actors.js`. Pure cast actor records, deterministic name seeding, home placement (ground anchors, interior spaces, moving reference frames and orbits), and scene-state transitions. Free of Three.js so workers and Node tests can evaluate actor placement directly.

```js
import { actorNameSeed, homesOf, placeCastActor } from 'roamwright/motion/films/cast-actors.js';

const homes = homesOf({ home: [{ at: 'mill' }, { in: 'cellar', d: [1, 0] }] }); // two: whoever has more than one is met at each
const mira = { home: homes[0], x: 0, z: 0, yaw: 0 };
placeCastActor(mira, 4, 9, Math.PI);
console.log(mira.x, mira.z, actorNameSeed('mira')); // 4 9, and the number her looks are drawn from, the same each time
```

**Gives back:** Unsigned 32-bit integer seed.

## A church with a gabled roof and a bell over its door, a barn, a school or a guildhall

`gabledHall` of `geometry/towns/gabled-hall.js`. A long hall under a gabled roof of tiles, as most places that hold a crowd have been: with an arched gable for a bell over its door and a round end it is a church of the Latin rite; without them a barn, a guildhall or a school. It is a recipe of public parts. Worker-safe.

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

## A crane, a gate, a drawbridge, a lift or an engine of war, of the engine or of my own parts

`buildMachine` of `geometry/machines/machine-kinds.js`. The engine's machines, each a recipe of the parts in this folder with how those move and what they do by themselves, and the one call that builds one where it stands: one of these, or a world's own. What draws them working is `createMachines` (rendering/machines/machines.js), and `createMovingWhole` (rendering/vehicles/moving-whole.js) for one alone.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildMachine } from 'roamwright/geometry/machines/machine-kinds.js';

const yard = new GeometryBuilder();
buildMachine(yard, 'crane', { legs: { high: 5 }, burden: { of: 'crate' } });
buildMachine(yard, 'drawbridge', { wood: 0x6f4a35 }, { state: { open: 0.4 } }); // half drawn up
```

**Gives back:** The joints of each part, where they then are. **Shown by:** [small-world-crane.js](../../examples/small-world-crane.js).

## A creature of my own among the people of a film

`createCastCreatures` of `rendering/animals/cast-creatures.js`. The creatures among a film's cast: what builds the figure of each kind and what moves it, fetched when one of the kind is first wanted, so that a page whose films have a dog in them loads no dragon. A creature told once by its name is there with nothing more said: it has the engine's body and motions (creature-actor.js). A row's `cast` names others.

```js
import { createCastStage } from 'roamwright';
import { createCastCreatures } from 'roamwright/rendering/animals/cast-creatures.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'ice wyvern', { title: 'Ice wyvern', like: 'wyvern', told: { hide: { back: 0xa8b4bc } } });
defineKind('creature', 'kite', { title: 'Paper kite', high: 0.8, cast: () => import('./kites.js').then(module => module.kite) });

const creatures = createCastCreatures({ ground: (x, z) => 0 });
const stage = createCastStage({ scene, creatures }); // and buildFigure for its people; createFigurePose({ creatures: creatures.motions, … })
```

**Gives back:** `motions`: how each kind moves, by its name, filled as they come: hand it to `createFigurePose` as `creatures`. `fetch(kind)`: gets a kind ahead of need. The rest is for the stage (`createCastStage`): `order(look, seed, fromWorkers)` asks for all that one of the cast is built from, as an order for a body is asked for (runtime/workers/figure-orders.js), null where nothing is wanted; `canBuild(kind, order)` tells whether it has come, and `build(look, seed, bodies)` gives the figure.

## A dragon of my own from a few numbers

`drakeBuild` of `geometry/animals/drake-breeds.js`. Breeds of the drake (drake-build.js): a winged beast told by what makes it another one, as a dog or a horse is. A dragon of a world's own is a row of these numbers; one that needs other parts altogether is a recipe (reptile-kinds.js). A kind may be told so by its name (`breed: { like: 'drake', … }` of `defineKind`); `drakeBuild` gives the same beast as numbers, for a figure that is put together by hand.

```js
import { drakeBuild } from 'roamwright/geometry/animals/drake-breeds.js';
import { DRAKE_MANNER } from 'roamwright/geometry/animals/drake-build.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createLimbedFigure } from 'roamwright/rendering/animals/limbed-figure.js';

const build = drakeBuild({ hip: 1.4, neck: 1.3, span: 0.8, legs: 'hind', hide: { back: 0x33402a } });
const drake = createLimbedFigure({ build, manner: DRAKE_MANNER, material: creatureMaterial(true) });
scene.add(drake.group);
```

**Gives back:** The beast as numbers, and in `dress` its horns, for `limbedWork`.

## A dragon's head, wing, neck, tail or leg by itself

`creaturePart` of `geometry/animals/creature-cut.js`. One part of a creature of parts by itself, cut from its skin: a dragon's head for a wall, a wing for a sail, a claw. It keeps its hide, its horns and its teeth, and the cut is closed. `createCreature(kind, { only: 'wing' })` gives the same part alive, moved by all the creature does.

```js
import * as THREE from 'three';
import { creaturePart } from 'roamwright/geometry/animals/creature-cut.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const trophy = new THREE.Mesh(geometryOf(creaturePart('dragon', 'head', { hide: { back: 0x30382c } })), creatureMaterial(true));
```

**Gives back:** The arrays for `geometryOf` (geometry/builder/builder.js), in metres.

## A ferry or a harbour steamer of today

`layFerry` of `geometry/vehicles/ferry.js`. The ferries of a town of today and the landing they lie at, made of a town's own faces (`city-surface.js`): double-ended hulls with one saloon or two over each other, windows all round that are alight by night, an open upper deck with a rail and seats, a wheelhouse in the middle or one at each end, a funnel, a mast. They have no name and no mark. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { FERRY, FERRY_FORMS, layFerry } from 'roamwright/geometry/vehicles/ferry.js';

const faces = new CityFaces(),
  frame = { x: 40, y: 0, z: 12, ax: 1, az: 0, nx: 0, nz: 1 }; // at the water, her bow along `ax`, `az`
layFerry(faces.place(frame)); // a river's: one saloon under an open deck, a wheelhouse in the middle
layFerry(faces.place(frame), FERRY_FORMS.harbour); // a harbour's steamer: two saloons, a wheelhouse at each end, a tall funnel
layFerry(faces.place(frame), { ...FERRY, length: 14, beam: 4.4, seats: 2, wheelhouses: 'fore', colours: { hull: 0xe6e2d6, house: 0x8a5a34 } });
```

**Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A ferry terminal, a landing hall or a pier with a waiting room

`buildFerryHall` of `geometry/towns/ferry-hall.js`. The hall one waits in for a ferry of today: a long low house on a landing of its own that floats before the quay or stands there on piles, glazed between slim posts, under a roof that reaches far over, with its name along the edge, the gates one goes aboard by and the bridges that lead to it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { FERRY_HALLS, buildFerryHall } from 'roamwright/geometry/towns/ferry-hall.js';

const faces = new CityFaces(), glass = new CityFaces(),
  quay = { x: 0, y: 0, z: 10, ax: 1, az: 0, nx: 0, nz: 1 }; // y the water's level, the quay behind it, open water before it
buildFerryHall(faces, glass, { ...quay, up: 1.5 }, { ...FERRY_HALLS.hall, name: 'OLD QUAY' }); // hipped tiles and wood
buildFerryHall(faces, glass, { ...quay, x: 60, up: 1.5 }, { ...FERRY_HALLS.pavilion, name: 'NORTH PIER', length: 24 }); // a flat roof and glass
buildFerryHall(faces, glass, { ...quay, x: 110, up: 1.5 }, FERRY_HALLS.stop); // a roof on posts on a small float
```

**Gives back:** How high its floor is over the water, its outline on the map, `[x, z]`, and its floors and bridges as `createSpaces` takes them, for who walks on it. **Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A few people who stand together and talk, seen from close by

`createTalk` of `motion/people/people-talking.js`. People who stand together and talk: two to five, each a person of their own (`createPerson`). One speaks and the others look at them, nod and now and then laugh with them; whoever speaks looks from one to the other and away while they think, and tells it with their hands; the word goes on to another. Meanwhile each stands on one leg and then on the other, takes a small step, drinks of their coffee, looks at their telephone or shows it. Whoever comes near is looked up at and greeted, by one sooner than by another, and the talk goes on.

```js
import { createTalk } from 'roamwright/motion/people/people-talking.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const friends = [0, 2.1, 4.2].map((turn, i) => {
    const friend = createPerson({ seed: i + 1, grip: true, leftGrip: true });
    friend.group.position.set(Math.sin(turn) * 0.75, 0, Math.cos(turn) * 0.75);
    friend.group.rotation.y = turn + Math.PI; // to the middle
    return friend;
  }),
  talk = createTalk(friends.map(person => ({ person })), { seed: 0.3 });
// each frame: talk.update(seconds, { visitor: camera.position });
```

**Gives back:** `update` poses them all: `visitor` is where the visitor's eyes are, `others` whoever moves about, `eye` where they are seen from, if that is another place. `turns` says who speaks. `begin` has them stand as they do in this talk again, where one of them has been elsewhere meanwhile.

## A floating mountain of basalt columns that a visitor flies round and lands on

`createTornRock` of `geometry/land/torn-rock.js`. A mountain that hangs free, of basalt columns: the leaning blocks of columns that fill its outline (torn-rock-shape.js), its loose stone, its colours, and what keeps a flyer out of it. It draws nothing and may be built on workers, each block by one of its own; `columnRockMaterial` draws it, and its small stones are `createLooseStones`.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';

const profile = [[-60, 0], [-30, 22], [0, 34], [25, 24], [40, 6]],
  crown = { from: 22, base: 24, rise: 12, foot: 28, bench: { at: [0, 0], half: [8, 8], level: [30, 0, 0] } };
const { whole } = createTornRock({
  shape: { low: -60, high: 40, profile, crown },
  blocks: [{ at: [0, 30, 0], lean: [0, 0], across: 2 }, { at: [0, -20, 0], lean: [0.1, 0.1], across: 3 }],
}, { noise: createNoise(7), seed: 7 });
const { position, normal, color, face, field } = whole(); // its corners, and the field a flyer is kept out by
```

**Gives back:** `block` lays the n'th block and asks nothing of the others; `whole` joins them (laid there, if none are given): `position`, `normal`, `color` and `face` of its corners, the keep-out's `field`, the `grit` and the kinds of `stones` it is made of, the `hollows`, the `perches` (x, y, z and the way out, four numbers each) and the `gate`.

## A food cart, a baker's or a fruit seller's barrow, an ice cream chest, a coffee wagon in a street

`buildStreetCart` of `geometry/towns/street-cart.js`. A cart that sells in a street of today: a body on wheels with a counter, a case, a grill or a brazier with its flue, a roof of its own, goods set out, a name on it. Its forms come from numbers alone (`geometry/towns/cart-forms.js`): a steel cart with a grill, a baker's red case on spoked wheels, a roaster's barrow, a chest of ice cream, a wagon somebody stands in. It tells where who sells stands and who buys, where smoke rises, and where a parasol goes. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildStreetCart } from 'roamwright/geometry/towns/street-cart.js';

const faces = new CityFaces();
const { smoke } = buildStreetCart(faces, 'grill', { x: 4, z: -2, turn: 0.3 }); // steel, with cans and a flue
buildStreetCart(faces, 'rings', { x: 9, z: -2 }); // a red case full of rings of bread
buildStreetCart(faces, { base: 'barrow', paint: 0x2f5d3a, goods: [{ what: 'fruit', high: 3 }] }, { x: 14, z: -2 });
smoke.length; // 1: where to let it rise
```

**Gives back:** In the world: where who sells stands and who buys (`turn` as here), where smoke rises, where the pole of a parasol goes, where its lamp is, and how much ground it takes, `[along, across]`. **Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A football pitch, a tennis or a basketball court in the open, fenced and lit

`ballCourt` of `geometry/towns/ball-court.js`. A playing court or field in the open: its level floor and the lines of its game as areas of a laid ground (`layGround`), and what stands on it as a town's faces: goals with their nets, hoops on posts or a net across, a high wire fence with its gates, floodlights on masts. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { ballCourt } from 'roamwright/geometry/towns/ball-court.js';

const faces = new CityFaces();
const pitch = ballCourt({ game: 'football', at: [0, 0], long: 42, wide: 24, lights: 4, fence: { gates: [[60, 63]] } }); // a small one of artificial turf
const tennis = ballCourt({ game: 'tennis', at: [50, 0], turn: Math.PI / 2, y: 1.2, fence: {} });
const { lamps, solids } = pitch.build(faces); // and pitch.level, pitch.areas for the ground
```

**Gives back:** `level`: the ground it wants flat; `areas`: its floor and lines, for a laid ground. `lamps` are where light comes from, `{ x, y, z }`. **Shown by:** [bilkent/dorms/sports-ground.js](../../examples/bilkent/dorms/sports-ground.js).

## A footbridge that hangs over a river

`buildSuspensionBridge` of `geometry/towns/landmark-bridge.js`. A suspension bridge for who goes on foot, for a town of today: a slender deck that rises a little to its middle, hung by thin rods from two cables over a pair of towers that stand in the water. A maker for `planQuarter({ landmarks })`. Worker-safe.

```js
import { buildSuspensionBridge } from 'roamwright/geometry/towns/landmark-bridge.js';

const faces = buildSuspensionBridge({ x: 0, y: 2, z: 60, yaw: 0, size: [120, 6] });
faces.walls.position; // plain arrays
```

**Gives back:** Its faces; it has no panes. **Shown by:** [modern-town/place.js](../../examples/modern-town/place.js).

## A giant shape seen for a moment in a storm of dust, with the ground cracking and glowing before it

`createStormShape` of `rendering/world/storm-shape.js`. A vast shape that comes for a few breaths out of a storm of dust, more felt than seen, while the ground before it splits in cracks that glow as they run and then go dark: a god dragged into the world, a giant behind the weather. The cracks (`rendering/land/ground-cracks.js`), the curtains of dust (`rendering/sky/curtain-sheets.js`) and the air over the shape (`rendering/sky/storm-silhouette.js`) are drawn by their own modules; this one says when each of them shows.

```js
import { Color, Scene } from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createStormShape } from 'roamwright/rendering/world/storm-shape.js';

const shape = createStormShape(new Scene(), {
  from: { x: 0, z: 0 },
  storm: { x: 140, z: -90 },
  ground: () => 0,
  random: mulberry32(7),
  look: { kind: 'hound', breed: 'boar', h: 1, c1: 0x3f3222, c2: 0x201810 },
  options: { rock: null }, // what `stillBeastWork` takes of a game: its shapes, colours and noise
});
shape.begin();
shape.update(1 / 60, new Color(1, 0.84, 0.66));
```

**Gives back:** `light` is the colour the dust holds, linear.

## A god's or a warren's storm, chains lashing the sea or a field out of the clouds

`createChainStorm` of `rendering/props/chain-storm.js`. A storm of chains: one after another they lash down out of a cloud ahead, here and there over an arc, some near and some far, for as long as it goes on. The chains are `createLashingChains`' (lashing-chains.js), and one may be sent at a place of the world's own between them.

```js
import { Object3D } from 'three';
import { createChainStorm } from 'roamwright/rendering/props/chain-storm.js';

const sea = new Object3D(), storm = createChainStorm({ parent: sea, arc: 0.8, near: 145, far: 400 });
storm.rage(0); // from the clock's 0 s on
storm.update(0.5, 0.016); // every frame: the clock's seconds, and since the last
storm.chains.strike([0, 300, -90], [0, 0, -40]); // one of my own
storm.still();
```

**Gives back:** `chains`, `rage`, `still`, `update`.

## A great domed hall in a town of today

`buildDomedHall` of `geometry/towns/landmark-hall.js`. A great domed hall for a town of today: a square of tall windows, half domes leaning on it from four sides, a ring of small windows under the great dome, and four slender towers with galleries. A maker for `planQuarter({ landmarks })`. Worker-safe.

```js
import { buildDomedHall } from 'roamwright/geometry/towns/landmark-hall.js';

const { walls, glass } = buildDomedHall({ x: 0, z: 0, size: [60, 50], height: 42 }); // or a maker for `planQuarter({ landmarks })`
```

**Gives back:** Its faces, the panes apart, as `buildHouse` gives a house's. **Shown by:** [modern-town/place.js](../../examples/modern-town/place.js).

## A great mosque or cathedral: a dome on half-domes, with a court and minarets

`greatDomedHall` of `geometry/towns/great-domed-hall.js`. A great hall that is a hill of domes: one dome high over a square on a ring of windows, held before and behind by half-domes, or on all four sides, or by none; where no half-dome leans, a wall under a great arch with its rows of windows between stepped piers; small domes over the aisles and the corners, turrets that weigh the corners down, a court with its walk under domes, and slender towers wherever they are told. It is a recipe of public parts: with other words it is an emperor's mosque, the old cathedral of an eastern city, or a parliament. A village's hall under one dome is `domedHall` (domed-hall.js). Worker-safe.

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

`greatTower` of `geometry/towns/great-tower.js`. A great round tower in one call: the pierced shaft with its bands of brick, a gallery thrust out near its head, a drum of windows set back over it, a tall cone of lead, and a stair to a door high above the ground. It is a recipe of public parts: any of them is changed or left out by its name, so the same call gives a town's watchtower, a lighthouse, a keep or a water tower. Worker-safe.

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

## A guide, a teacher or a keeper with a few people about them who talk with them

`gather` of `rendering/people/company.js`. The people somebody stands with: they are set down about them, each facing the middle of all, are given what they hold, and talk (motion/people/people-talking.js).

```js
import { gather } from 'roamwright/rendering/people/company.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const hands = { grip: true, leftGrip: true },
  [guide, one, other] = [4, 5, 6].map(seed => createPerson({ seed, ...hands }));
guide.group.position.set(3, 0, 2); // where the first of them stands and faces is kept
const talk = gather(guide, [
  { person: one, at: [-0.7, 0.9], holds: { right: 'cup' } }, // metres to their left (or under 0 their right) and ahead of them
  { person: other, at: [0.6, 1], holds: { left: ['telephone', { colour: 0x2b3a55 }] }, rests: ['pocket', 'hang'] },
]);
// each frame: talk.update(seconds, { visitor: camera.position });
```

**Gives back:** The talk.

## A heap of casks, crates, sacks, jars or bales on a quay, in a market or beside a cart

`cargoLot` of `geometry/towns/cargo-lot.js`. Goods put down in a heap by one merchant: casks, crates, sacks, jars, bales, firewood or nets, as they lie on a quay, in a market's corner, in the yard of an inn or beside a cart. Say what is in it and how much ground it has; how many there are and how they lie comes from that. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { cargoLot } from 'roamwright/geometry/towns/cargo-lot.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
cargoLot(into, { of: 'casks', wide: 3, deep: 2 }); // for a ship that waits
cargoLot(into, { aside: 5, of: 'sacks', wide: 1.4, deep: 1, high: 3 }); // corn, three deep
cargoLot(into, { aside: 9, of: 'jars', wide: 2, deep: 2, high: 1, full: 0.5 }); // half of them sold
cargoLot(into, { aside: 13, of: 'casks', wide: 3, deep: 2, covered: true }); // under a sail, against the rain
```

**Costs:** some 800 to 1,700 triangles a square metre, by what lies there; casks with `detail: 1` a fifth **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A horn, an ear or a hoof by itself

`beastPart` of `geometry/animals/breed-parts.js`. Parts of a four-legged beast to be had alone, cut from the beast itself: an ear, a horn, a hoof. Any breed's, or one's told by a world: a ram's horn to blow, a bull's horns over a door, a horse's hoof for a farrier. Each comes about the place where it was cut, in metres, the beast's nose to +z.

```js
import * as THREE from 'three';
import { beastPart } from 'roamwright/geometry/animals/breed-parts.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const horn = new THREE.Mesh(geometryOf(beastPart('goat', 'horn')), creatureMaterial());
```

**Gives back:** Its arrays, for `geometryOf`, without an index.

## A horse for an advertisement on a screen

`screenHorse` of `rendering/animals/screen-horse.js`. A horse that goes at any pace before a camera, to be filmed for screens (`rendering/light/screen-cast.js`).

```js
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
import { screenHorse } from 'roamwright/rendering/animals/screen-horse.js';

const cast = createScreenCast({ things: [screenHorse({ hex: 0x5a3420 }), screenHorse({ hex: 0xd8d2c6, speed: 1.5 })] });
onFrame(seconds => cast.update(renderer, seconds));
```

**Shown by:** [times-square/actors.js](../../examples/times-square/actors.js).

## A horse that stands, grazes and walks

`rigHorseAtOnce` of `rendering/animals/animal-horse-figure.js`. Horses, with or without their tack, as figures that stand near the visitor: skinned meshes on a skeleton that a gait or a pose can move.

```js
import { horsePose } from 'roamwright/motion/animals/animal-bearing.js';
import { rigHorseAtOnce } from 'roamwright/rendering/animals/animal-horse-figure.js';

const horse = rigHorseAtOnce(material, { hex: 0x6e4326, build: 'horse', tack: false, marked: true, detail: [2, 0] });
scene.add(horse.mesh);
horsePose(horse, 1 / 60, seconds, 0); // once a frame: the seconds since the last, the clock, and how fast it goes
```

**Gives back:** What `rigHorse` returns.

## A house of long ago from a line of data

`createHouseKit` of `geometry/towns/house-kit.js`. The house kit: buildings assembled from real parts (window frames and glass, sills, shutters, doors and steps, jettied storeys, timber framing, eaved roofs, dormers, chimneys; and the flat-roofed courtyard house of a hot land) from plain specs, into one geometry builder per material. A world makes one with its unit shapes, its styles and palette, and the builds and extras of its own it adds. Worker-safe: a worker that builds houses makes the same kit as the page.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes(), styles: { farm: { material: 'wall', storey: 2.8, door: 0x35241a } } });
const kit = houses.kitNew(); // a builder for each material: wall, wood, stone, roof, glass ...
houses.genHouse(kit, { x: 0, y: 0, z: 0, w: 9, d: 7, h: 5.6, rot: 0, form: 'gable', style: 'farm', col: [0.7, 0.6, 0.5], rc: [0.3, 0.1, 0.1], seed: 3 });
```

**Gives back:** The kit's frame (`kitFrame`, `kitPush`, `kitPop`, `kitNew`, `kitAt`, `facePut`, `HOUSE_KEYS`, `KIT_KEYS`, `kitCounts`); `genHouse(kit, spec)`, builds one house into a kit; `buildInto(builder, name, { seed, parts, ...words })`, a kind made of parts into one builder, where it stands, for a prop that is drawn in one piece and one material, and gives back its joints: the words go to whichever parts take them, and `parts` says something of one by its name; `site(kit, spec)`, where parts are built by themselves (house-parts.js); `farShape(town, spec, place)`, tells a town's far version the blocks of a kind made of parts and gives their ids, null for any other house, and `farDome(spec)`, the blocks a domed hall is seen as from afar over its walls (`farHallDome`, roof-parts.js); `builtInForm(spec)`, the form whose far shape that has; `knowsForm(form)`, whether it is one of the kit's or of the kinds told by now; `footprint(spec)`, how `wide`, `deep` and `high` it stands and whether `round`; `movingParts(spec)`, those of its parts that move, each with its frame; `farDress(spec, part, floor)`, the window dressing of a far part of it (the numbers of `packFarDress`, window-dress.js: its far version shows the windows it builds near), null for none; `housesFromSpecs(specs, frames, build)`, builds many into a fresh kit as a worker would; `tagKit(kit, spec)`; its lit windows (`takeLitWindows`, `litWindowCount`, `addLitWindows`, `litAt`); and every part, to build with outside a house (`kitWindow`, `kitDoor`, `kitBarrel`, `kitShop`, `kitGable`, `kitChimney`, `kitFinial`, `kitBody`, `propWashing`, the courtyard parts, `forms`, `builds`, `extras`, `palette`, `courtyard`). **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [from-map-town.js](../../examples/from-map-town.js).

## A house round a court, with its door where I want it

`middleDoor` of `geometry/towns/house-kit-courtyard.js`. A courtyard house (form `courtyard` of the house kit): a flat-roofed block of mud brick under render, a tower of six faces, or four wings round an open court; storeys marked by the ends of their floor beams; small windows low down and screened ones above; a carved door; the parapet with its spouts; and on the roof a terrace with a room, a wind tower, a ribbed dome, an awning, washing and jars, reached by a stair up the outside. What a far version shows (the blocks, the room, the tower and the dome) is in the spec, so near and far are the same house. Worker-safe. Its spec, beside the kit's (x, z, w, d, h, ry): `n` storeys; `col` the render's colour and `brick` the brick's; `fired`, the plinth's and sills' colours if not the palette's; `bare` (0..1), how much render has fallen away (over a half: bare brick); `party` [back, +x, -x], how high neighbours cover those faces; `found`, metres of foundation; `doorK`, the front's bay with the door (`doorAlong`); `shop`, `loadingBay`, `screens` (the share of upper windows screened), `awning` (the terrace's share), `buttress`, `stair` (the face, 2 or 3, of a stair up the outside), `crenel`; `hex` for a six-faced tower; `court` [w, d] for wings round a court; and on the roof `gallery` ({x, z, w, h, d, cap}), `up` [x, z, w, d, height] (a room), `wind` [x, z, base] and `windH` (a wind tower; `WIND_TOWER_HEIGHT` when left out), `dome` [x, z, r, base, drum] and `rc` (its colour), with `domeLook` (house-kit-dome.js's BUILT_DOME keys) a built dome and with `domeStone` laid in stone; `watchTower` (a roof kept clear).

```js
import { middleDoor } from 'roamwright/geometry/towns/house-kit-courtyard.js';

const house = { form: 'courtyard', x: 0, z: 0, w: 9, d: 8, h: 6, n: 2, doorK: middleDoor(9) }; // the spec of a house kit's house
```

## A house, a shop, an office or a tower of today from its footprint

`buildHouse` of `geometry/towns/city-building.js`. Builds a house of a town of today by rule, from its footprint, its height, its use and its age: a terrace, a walk-up, an apartment block, a shop with flats over it, an office or a tower that steps back as it rises. The same description gives the same house, at three levels of detail that agree. Worker-safe.

```js
import { buildHouse } from 'roamwright/geometry/towns/city-building.js';

const footprint = [[0, 0], [12, 0], [12, -14], [0, -14]], // counter-clockwise seen from above; the first side is the front
  sides = ['street', 'party', 'court', 'party'];
const house = buildHouse({ footprint, sides, height: 21, use: 'home', age: 110, seed: 7 });
house.walls.position; // arrays for rendering/towns/city-material.js, house.glass for rendering/towns/city-glass.js

// a way of building by its name, with what is to be otherwise: closed bays three windows wide, arched windows, a tiled roof
const flats = { like: 'apartment', roof: 'hip', walling: { arch: 1, over: ['surround'], quoins: 0.5 }, extras: { oriels: 1 } };
buildHouse({ footprint, sides, height: 20, style: { ...flats, bays: { windows: [3], at: 'middle', depth: 0.9, foot: 'brackets' } } });
// narrow bays of boards at both ends of a lower house
buildHouse({ footprint, sides, height: 13, style: { ...flats, bays: { windows: [1], at: 'ends', timber: true } } });
// on a street that falls by 1.2 m along the front and on round the corner
buildHouse({ footprint, sides, height: 18, style: 'apartment', falls: [[0, -0.5, -1.2], [-1.2, -1.6], [-1.6, 0], [0, 0]] });
// one of several masses: a broad foot with shops, a slab of glass on it that ends in a lower and a higher part
const [slab, crown] = [[[1, -2], [9, -2], [9, -12], [1, -12]], [[1, -2], [5, -2], [5, -12], [1, -12]]];
buildHouse({ footprint, height: 12, style: 'ribbon', tiers: [{ top: 12 }, { outline: slab, top: 60, style: 'glass' }, { outline: crown, top: 74, style: 'glass' }] });
```

**Gives back:** Its faces as arrays, the panes apart from all else, and the name of its row. **Shown by:** [times-square/towers.js](../../examples/times-square/towers.js).

## A kind of house of my own, from our walls and roofs

`buildHouse` of `geometry/towns/house-kinds.js`. Houses as recipes: the house kit's own that are made of parts, to change one part of or to begin a kind of your own from, and how a recipe meets the place a house stands in. A kind with a recipe is one of the kit's houses in all things: built near and in the middle distance, drawn as a few blocks far away, solid as wide as its walls are.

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

## A kind of tree, stump or mushroom of my own, or one of the engine's on open ground

`standGrown` of `geometry/props/growth-kinds.js`. The recipes of what a wood is strewn with: stumps, dead and fallen trees, driftwood, roots, mushrooms, tufts of grass, dry palm fronds and the nests of ants, each a row of parts.

```js
import { standGrown } from 'roamwright/geometry/props/growth-kinds.js';

standGrown(kit, 'snag', { x: 4, z: 2, high: 5 }); // what grows, and no beds or shelves fetched with it
```

**Gives back:** The joints of its parts.

## A longhouse, a keep, a hut of reeds or a round house under turf

`tellLandHouses` of `geometry/towns/land-houses.js`. Houses that belong to one kind of land: a longhouse, a keep, a hut of reeds, a round house under turf. The house kit does not know them by itself, so that a page which stands none does not load them: a world tells the ones it wants, and names them in a house's `form` from then on. What a spec says of such a house in words of its own (`keep`, `hangings`, `doorWidth`) its row hands to the parts. Worker-safe.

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

## A person who sits in a vehicle, seen through its windows

`seatPerson` of `geometry/people/seated-person.js`. People of today as they sit: a figure of the crowd (`crowd-today.js`) bent into a seat once and for all, its hands on a steering wheel or in its lap, with its clothes, skin and hair dyed. A still thing of a few thousand triangles, for who sits in a vehicle and is seen through its windows. Worker-safe.

```js
import { seatPerson } from 'roamwright/geometry/people/seated-person.js';

const driver = seatPerson(0, { hands: [0.46, 0.34] });
driver.position; // metres from the hip joints, facing +z
```

**Gives back:** A figure facing +z with its hip joints at the origin, metres; its colours are linear.

## A piece of an old town wall left standing between houses, broken and grown over, or an old garden's wall

`buildOldWall` of `geometry/towns/landmark-old-wall.js`. An old town wall in a town of today: what was left standing when the town outgrew it. Rough stones on both faces, their holes where beams once stood, a top that has fallen in or still has its battlements, blocks lying at its foot, weeds on its head and ivy up its sides. It follows its line over any ground, and is made of a town's own faces, so that it is wet, dirty and lit as the houses about it are. Worker-safe.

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

## A potter's kiln, or a bread oven in a yard

`buildClayKiln` of `geometry/towns/clay-kiln.js`. Ovens of clay: a potter's kiln, a round shell with its fire hole and an open top, and the low domed oven a household bakes its bread in.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { buildClayKiln, buildClayOven } from 'roamwright/geometry/towns/clay-kiln.js';

const rubble = new GB(),
  soot = new GB();
buildClayKiln({ rubble }, { radius: 2, height: 2.5 });
buildClayOven({ clay: rubble, soot }, { x: 6, z: 2, colour: [0.5, 0.36, 0.22] });
```

## A prop of a film or a play from rows of data, one that changes while it is seen, or a light with no body

`createStageProps` of `geometry/props/stage-props.js`. The props a scene brings with it: a thing built once each time it is asked for, a thing that changes by itself while it is on stage, and a light that stands or is carried without a body of its own. Each is a group with what a stage reads of it in its `userData`: `tick(dt)` called every frame it is seen, `light` the light it sheds, and whatever a hand wants to know of it.

```js
import { createStageProps } from 'roamwright/geometry/props/stage-props.js';
import { createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';
import { MeshStandardMaterial } from 'three';

const plain = new MeshStandardMaterial({ vertexColors: true }),
  unlit = createUnlitMaterial(),
  { solid } = createStageProps({ material: () => plain, glow: () => unlit }),
  // rows of things and tools, as `buildGroup` takes them; what burns in them shines by itself
  supper = solid('Bread and a light', [{ thing: 'loaf' }, { thing: 'lantern', at: [0.3, 0, 0] }]);
scene.add(supper());
```

**Gives back:** `solid(name, build, meta)`: a maker of a prop in one piece. `since(group, step)`: a prop that changes with the seconds it has been shown. `shed(name, light)`: a maker of a light with no body. `moving(name, make, how)`: a maker of a prop that has an `update` of its own. `sinceCue(name)`: how long ago a scene cued something.

## A prop that is moved by a scene's cues: lifted, tipped, opened, set down again

`createPosedProp` of `rendering/props/posed-prop.js`. A prop whose parts go from one place to another when they are told to, and not by the clock: a box that is lifted, tipped and set down as a scene's cues say so, a lid somebody takes off, a gate that is let fall. The places have names; a part goes to a named one in its own time, from wherever it is.

```js
import { MeshStandardMaterial, Scene } from 'three';
import { createPosedProp } from 'roamwright/rendering/props/posed-prop.js';

const box = createPosedProp(
  [
    { name: 'box', build: [{ thing: 'crate' }], poses: { up: { y: 0.8 }, tipped: { y: 0.8, roll: 2 } }, takes: 0.7 },
    { name: 'lid', build: [{ thing: 'mapSheet' }], at: [0, 0.5, 0], poses: { off: { x: 0.9, y: -0.5 } }, takes: 0.5, arcs: 0.2 },
  ],
  { material: new MeshStandardMaterial({ vertexColors: true }) },
);
new Scene().add(box.group);
box.go('off', 'lid'); // when its cue comes
box.update(1 / 60); // every frame
box.set('rest'); // as it stood
```

**Gives back:** `go` sends a part to a pose, every part that has it if none is named; `set` puts it there at once; `update` moves them, and makes nothing.

## A prop that opens, slides or drops by itself in a scene: a door, a lid, a ramp

`createMovingProp` of `rendering/props/moving-prop.js`. A prop some parts of which move by themselves while it is seen: a door that opens and is slammed, a ship's ramp run out and let fall, a lid, a drawer, what hangs and swings. Each part is a list of things or a shape of its own, and the way it goes is rows of data.

```js
import { MeshStandardMaterial } from 'three';
import { lid } from 'roamwright/geometry/props/box-parts.js';
import { createMovingProp } from 'roamwright/rendering/props/moving-prop.js';

const material = new MeshStandardMaterial({ vertexColors: true });
const { group, update } = createMovingProp(
  [
    { build: [{ thing: 'chest', lid: null }] },
    { build: into => lid(into, { wide: 0.95, deep: 0.52 }), at: [0, 0.46, -0.26], track: [[0, {}], [1.2, { tip: -1.4 }], [6, {}], [6.3, { tip: 0 }]] },
  ],
  { material },
);
scene.add(group);
update(3); // seconds from its beginning
```

**Gives back:** The prop, its parts in their order, and what puts them where they are so long after its beginning; any moment may be asked for, in any order.

## A road bridge over a harbour or a broad river of today

`buildRoadBridge` of `geometry/towns/landmark-road-bridge.js`. A long low bridge for a street of today over broad water: a carriageway with its lanes and tram rails between two walks, on piers or columns, level or humped, with rails that people lean and fish from, lamps, a row of glazed rooms under the deck along both sides where it has them, and a stretch that can be lifted between four keepers' towers. A maker for `planQuarter({ landmarks })`. Worker-safe.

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

## A scaffold, a gallows or a stage of planks that is kicked away and falls over

`createDroppingScaffold` of `rendering/props/dropping-scaffold.js`. A timber platform with a ladder that is knocked away from under somebody: it slides off, goes over its ladder's foot, strikes, springs a little and lies there. Worked by a stage: it stands, it falls, it is gone, and can be shown again from the beginning.

```js
import { MeshStandardMaterial, Scene } from 'three';
import { createDroppingScaffold } from 'roamwright/rendering/props/dropping-scaffold.js';

const scene = new Scene(),
  scaffold = createDroppingScaffold({ width: 1.7, depth: 1.6, height: 1.8, material: new MeshStandardMaterial({ vertexColors: true }), parent: scene });
scaffold.stand();
scaffold.drop(); // then, each frame, with the seconds gone by
scaffold.tick(1 / 60);
```

**Gives back:** `stand` shows it whole, `drop` has it fall, `clear` takes it away, and `tick` moves it by the seconds since the frame before.

## A scimitar, a billhook, a stone axe or a war hammer with my own measures

`sweptKind` of `geometry/props/weapon-kinds.js`. Rows of weapons that are made alike and differ in their measures: blades that sweep back or hook over on a wound grip, an axe of two stones, a great hammer. Each gives a row for `defineKind('tool', name, row)`, or for `buildTool` as it is (geometry/props/build-tool.js).

```js
import { buildTool } from 'roamwright/geometry/props/build-tool.js';
import { hookedKind, sweptKind } from 'roamwright/geometry/props/weapon-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('tool', 'corsairBlade', sweptKind('A corsair’s blade', { belly: 0.04, steel: 0x6a6d72 }));
defineKind('tool', 'billhook', hookedKind('A billhook', { long: 0.3, wide: 0.05 }));
buildTool(into, 'corsairBlade');
```

**Gives back:** The row.

## A severed head, a mask or an oracle's head that looks about and blinks

`createBlinkingHead` of `rendering/people/blinking-head.js`. A cut-off head that has not stopped living: it blinks in its own time, wherever it is carried or has come to rest. The shape is `severHead`'s (geometry/people/severed-head.js) and is made once for all of the same `name`.

```js
import { createBlinkingHead } from 'roamwright/rendering/people/blinking-head.js';

const head = createBlinkingHead({ skin: 0x8a7a70, hair: 0x2a2220 }, { name: 'the oracle', eyes: 0xc9c3ae, smile: 0xcfc8b4, material, nth: 2 });
scene.add(head.group);
head.update(seconds); // since it was shown
```

**Gives back:** `update` is told how long it has been seen.

## A ship or a boat of my own, built from parts

`buildShip` of `geometry/ships/ship-kinds.js`. The kinds of ship and boat, and how one is built. A kind is a recipe of parts (`{ recipe }`: ship-hull.js, ship-decks.js, ship-rig.js, ship-fittings.js and the rest of this folder), or a row of numbers like those of `SHIP_PRESETS`, which are put to the same parts. A world tells its own with `defineKind('ship', ...)`; from then on the kit, the meshes, the moorings and the fleet know it by its name as they know the engine's. How she floats, heels, rolls and is rowed follows from her parts.

```js
import { GeometryBuilder } from 'roamwright';
import { boatInside } from 'roamwright/geometry/ships/ship-decks.js';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { buildShip } from 'roamwright/geometry/ships/ship-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const boat = new GeometryBuilder();
defineKind('ship', 'ferry', {
  recipe: { hull: { part: hull, long: 9, wide: 3, open: true }, inside: { part: boatInside, on: 'hull.deck', thwarts: [2, 0, -2] } },
});
buildShip(boat, 'ferry');
```

**Gives back:** The joints of each part.

## A ship with her rigging and her sails

`createShipMeshes` of `rendering/ships/ship-meshes.js`. A ship of the kit as meshes on the page: her timber, rigging and canvas set or furled, a lateen yard built apart in both its poses, her riding light, and oars instanced to pull in time.

```js
import { createShipKit } from 'roamwright/geometry/ships/ship-kit.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createShipMeshes } from 'roamwright/rendering/ships/ship-meshes.js';

const ships = createShipMeshes({ kit: createShipKit({ hash: createHash(7) }) });
const cog = ships.buildShip('cog', { riding: true }); // at anchor, her sail furled
scene.add(cog.group);
```

**Gives back:** buildShip(spec, options) a ship now, her `spec` the name of a kind, a row, or a kind with other words beside it (`Ship`, geometry/ships/ship-kinds.js); orderShip(spec, options) the promise of her, built by the pool; shipOf(spec, options, parts) one from her arrays; raiseOars(parent, spec, lines) her oars to pull. A ship is `{ group, set, setOther, furl, yard, stow, half, lines, ridingLight, deckAt? }`: her canvas set either way or furled (meshes, null where none), a lateen yard's two poses (groups), half(z) half her breadth, deckAt(x, z) a decked ship's deck height. Options: `far` (the light hull, which casts no shadow), `moving` (oars left out, to be rowed), `tacks` (lateen sails set on both sides), `yardApart` (the lateen yard built apart, hoisted or stowed), `riding` (the riding light, a group to take in when she puts out). `splitMast` builds a square mast above its break as `mast`, with a pivoted group and hull-connected stays that can be hidden. **Shown by:** [from-map-town.js](../../examples/from-map-town.js), [small-world-life.js](../../examples/small-world-life.js).

## A small boat of today: a dinghy, a fishing boat, a launch with an awning

`layWorkBoat` of `geometry/vehicles/work-boat.js`. A small boat of today that is worked or hired: an open dinghy, a fishing boat with her little wheelhouse, a launch with benches under an awning. Her hull is one round from the stem to the stern, sharp below at the bow, with her frames and boards inside; what lies about in her comes with her. By one form she is made broad or fine, sharp at both ends or cut off square.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { WORK_BOATS, layWorkBoat } from 'roamwright/geometry/vehicles/work-boat.js';

const faces = new CityFaces();
faces.place({ x: 0, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }); // her bow to +z, the water at y = 0
layWorkBoat(faces, WORK_BOATS.fishing);
layWorkBoat(faces.place({ x: 6, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }), WORK_BOATS.dinghy);
layWorkBoat(faces.place({ x: 14, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }), { ...WORK_BOATS.launch, awning: 0x2f6a5a, colours: { hull: 0x1f3a5a } });
```

## A small mosque with its porch and minaret, a domed church, a bathhouse or a tomb

`domedHall` of `geometry/towns/domed-hall.js`. A hall under one dome, as people have built it for a dozen faiths and uses: four walls of rubble, a drum pierced by windows, a dome of lead sheets, and where it has them a porch of arches under small domes and a slender tower with a gallery. It is a recipe of public parts: with other words it is a small mosque, a church of a village by the sea, a bathhouse lit by the holes of its dome, or a tomb. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 4 });
domedHall(into, { wide: 10, porch: 3, tower: 19 }); // a small mosque
domedHall(into, { aside: 30, wide: 9, deep: 14, drumHigh: 3.4, ends: 'cross', tower: 0, wall: 0xd8cdb8 }); // a church
domedHall(into, { aside: 60, wide: 13, high: 4, drumHigh: 0, lights: 40, tower: 0, ends: 'none', parts: { walls: { windowWide: 0.3, windowHigh: 0.4 } } }); // a bathhouse
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A spear, an axe or a staff left standing against a wall or lying about, in a house's or a yard's own recipe

`placedTool` of `geometry/towns/placed-tool.js`. Any tool or weapon by its kind's name (a spear, a broom, an axe, one of the world's own) as a part of a larger recipe: leaning on a wall, laid on a table, hung over a hearth. What is hung on the pegs of a rack is `hungTool` (geometry/props/hung-tools.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { placedTool } from 'roamwright/geometry/towns/placed-tool.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
placedTool(into, { kind: 'spear', tip: -0.1, row: 5, gap: 0.28 }); // five in a row, each leaning back
placedTool(into, { kind: 'knife', up: 0.8, ahead: 1, lies: true, told: { leather: 0x3a2a1c } }); // on a table
```

## A square, a pavement or a yard that is used: leaves, gum, scraps and stains on its paving

`createStrewnPaving` of `rendering/land/strewn-paving.js`. Draws what lies on paving people use (`strewPaving`): leaves, gum, cigarette ends and scraps as they lie, stains as films that darken the stone under them.

```js
import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';

const strewn = createStrewnPaving({ groundAt: () => 0, leaves: [{ x: 0, z: 0, reach: 4, count: 150 }] });
scene.add(strewn.group);
createStrewnPaving({ groundAt: () => 0, weeds: [{ line: [[-900, 9], [900, 9]], each: 0.3 }], square: 50, seenTo: 90 }); // along a whole road
```

**Gives back:** `count` is how many things lie there. **Ends:** `dispose()`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## A statue of somebody or of a beast, in bronze, marble or stone, on its base with words

`createStatue` of `rendering/people/statue.js`. A statue: a person of `createPerson` in their clothes, or any figure of yours, a beast, a group, cast in bronze or hewn in stone, at any height, with what stands beside it, on a base of its own parts with words cut into it. The years are on it: rain, green, dirt in its folds, places that hands have rubbed bright.

```js
import * as THREE from 'three';
import { createStatue } from 'roamwright/rendering/people/statue.js';

const poet = createStatue({
  person: { age: 70, hairStyle: 'short', wears: ['shoes', 'trousers', 'buttoned shirt', 'blazer'].map(cut => ({ cut })) },
  people: { kinds: todaysGarments() }, // from geometry/people/wardrobe-today.js
  move: ['reach', { to: [0.42, 0.9, 0.12], hand: 'right' }],
  beside: [{ thing: 'stonePillar', at: [0.45, 0, 0.12], high: 0.85 }], // under that hand
  tall: 2.6,
  base: { steps: { count: 2, wide: 3 }, name: { text: 'THE POET' } },
});
scene.add(poet.group);

const carvedLion = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.2).translate(0, 1, 0)); // any shape of yours
const lion = createStatue({ figure: carvedLion, stuff: 'marble', tall: 1.8, base: { sides: 4, slab: null }, age: 0.9 });
```

**Gives back:** `stands` is how high its feet are over the ground, `high` the whole of it; `solids` as `addHouses` takes them; `ready`, once the figure is on its base. **Ends:** `dispose()`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## A stepped tower with a mast in a town of today

`buildSteppedTower` of `geometry/towns/landmark-tower.js`. A tower of the first age of tall houses for a town of today: it steps back as it rises, ribs of stone run up between its windows from the street to each step, and a crown of smaller steps carries a mast. A maker for `planQuarter({ landmarks })`. Worker-safe.

```js
import { buildSteppedTower } from 'roamwright/geometry/towns/landmark-tower.js';

const { walls, glass } = buildSteppedTower({ x: 0, z: 0, size: [38, 34], height: 180 }); // or a maker for `planQuarter({ landmarks })`
```

**Gives back:** Its faces, the panes apart, as `buildHouse` gives a house's. **Shown by:** [modern-town/place.js](../../examples/modern-town/place.js).

## A stick doll, a charm of twigs, a scarecrow no longer than a hand

`buildTwigDoll` of `geometry/props/twig-doll.js`. A doll of twigs bound with twine: crossed ribs, jointed limbs, every joint knotted, and a head with two dark loops for eyes.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildTwigDoll } from 'roamwright/geometry/props/twig-doll.js';

const doll = new GeometryBuilder();
buildTwigDoll(doll, { twig: 0x8a6a44 });
scene.add(new THREE.Mesh(doll.build(true), material));
```

## A stool, a bed or a jar standing in a house's own recipe

`placedThing` of `geometry/towns/placed-thing.js`. Any thing by its kind's name (a stool, a bed, a cauldron, one of the world's own) as a part of a larger recipe, so that a house or a yard names what stands in it beside its walls. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { placedThing } from 'roamwright/geometry/towns/placed-thing.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
placedThing(into, { kind: 'stool', aside: 0.8, pair: true, told: { high: 0.44, wood: 0x6b4a2c }, solid: [0.4, 0.4] });
```

## A swarm of butterflies or wasps among the cast of a film

`createSwarmActor` of `rendering/animals/swarm-actor.js`. A whole swarm as one actor of a film's cast (motion/acting/swarm-acting.js moves it): it goes where the actor is sent, and shows from the moment its small bodies are made.

```js
import * as THREE from 'three';
import { createSwarmActor } from 'roamwright/rendering/animals/swarm-actor.js';

const mesh = new THREE.Mesh(geometry, material); // stands for createInsectSwarm of rendering/animals/insect-swarm.js, which gives the same two
const swarm = { mesh, update: (seconds, settled) => mesh.position.setY(settled ? 0 : Math.sin(seconds)) };
const wasps = createSwarmActor(() => swarm, { kind: 'wasps', height: 0.5, settled: 0.93 });
scene.add(wasps.group);
```

**Gives back:** The figure.

## A sword on a table, a spear leaning on a wall, tools on their pegs

`looseTool` of `geometry/props/hung-tools.js`. Tools and weapons out of their owners' hands: hung up by their guards on the pegs of a rack or a rail (`armsFrame`, arms-parts.js), lying on a table or the ground, or leaning on a wall.

```js
import { GeometryBuilder } from 'roamwright';
import { looseTool } from 'roamwright/geometry/props/hung-tools.js';

const into = new GeometryBuilder();
looseTool(into, { tool: 'axe' }); // lying flat
looseTool(into, { tool: 'spear', leans: 1.3 }); // its butt on the ground, its head on what is before it
looseTool(into, { tool: 'sword', leans: 1.2, down: 'head' }); // on its point
```

## A table, a chest, a jug: any furniture or small thing, as it is or with a part changed

`buildThing` of `geometry/props/thing-kinds.js`. The engine's things by name, and the one call that builds one of them, or a world's own. Their recipes are in furniture-kinds.js, gathering-kinds.js, stall-kinds.js, vessel-kinds.js, small-kinds.js, goods-kinds.js, light-kinds.js, camp-kinds.js, carried-kinds.js, cookshop-kinds.js, hall-kinds.js, street-kinds.js, cloth-kinds.js, remains-kinds.js, ruin-kinds.js, rock-kinds.js, growth-kinds.js, tube-kinds.js, desk-kinds.js, door-kinds.js, corridor-kinds.js, service-kinds.js, lab-kinds.js, sickroom-kinds.js, hall-room-kinds.js, left-kinds.js and premises-kinds.js, made of the parts in the `-parts.js` modules beside them.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

const into = new GeometryBuilder();
buildThing(into, 'table', { wide: 1.6, wood: 0x6b4a2c, legs: { shape: 'turned' } });
const table = into.build();
```

**Gives back:** The joints of its parts, by which more can be set on it. **Shown by:** [bilkent/dress.js](../../examples/bilkent/dress.js), [camps-shelters.js](../../examples/camps-shelters.js).

## A tall lit sign with a name from top to foot that stands out from a house, as a theatre's, a diner's or a hotel's

`buildTallSign` of `geometry/towns/tall-sign.js`. Tall signs that stand out from the front of a house and are read by who comes along the street: a case of painted sheet on brackets, a name in glass tubes from top to foot on both its sides, bulbs round its edge, and an arrow, a disc or a star over it. `makes one, {@link tallSigns` hangs them along the fronts of a town. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { buildTallSign, tallSigns } from 'roamwright/geometry/towns/tall-sign.js';

const faces = new CityFaces();
buildTallSign(faces, { name: 'DINER', high: 5, crown: 'arrow' }); // local: it stands out along +u from the wall at u = 0
buildTallSign(faces, { name: 'HOTEL', high: 9, wide: 1.3, paint: 0x1c2a3a, light: 0x59d0ff, bulbs: 0, crown: 'none' }); // plain and tall, one colour of light
const rows = tallSigns(planQuarter({ seed: 7 }).houses, { names: ['DINER', 'HATS', 'JAZZ'], every: 24 }); // rows for `placeThings`
```

**Shown by:** [times-square/signs.js](../../examples/times-square/signs.js).

## A thing built from a few recipes, in a page that is not to load all of them

`buildFrom` of `geometry/props/barrel-kind.js`. The barrel's recipe, and the call that builds a thing from a few recipes. A house kit stands barrels by its walls and is in a page's first load: it takes these two, and the furniture, vessels and lamps of `thing-kinds.js` are fetched with the first place that has any.

```js
import { BARREL, buildFrom } from 'roamwright/geometry/props/barrel-kind.js';

buildFrom({ ...BARREL, tun: { title: 'Tun', usual: { wide: 1.4, high: 1.7 }, recipe: BARREL.barrel.recipe } }, into, 'tun');
```

**Gives back:** The joints of its parts, by which more can be set on it.

## A tool or a weapon, as it is or with a part changed

`buildTool` of `geometry/props/build-tool.js`. The calls that build a tool or a weapon: one of the engine's (tool-kinds.js) or a world's own, its sheath, and one that lies on a table.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const into = new GeometryBuilder();
buildTool(into, 'hammer', { wood: 0x3f6fae, head: { size: 1.4 } });
const hammer = into.build();
```

**Gives back:** The joints of each part. **Shown by:** [scenes-bench.js](../../examples/scenes-bench.js), [scenes-tailor.js](../../examples/scenes-tailor.js).

## A town's houses built without holding a frame

`cityHouseJobs` of `geometry/towns/city-house-jobs.js`. The houses of a town of today built on workers, one form of one house at a time: a finely made house is some tens of milliseconds' work, which no frame has when one walks into a street.

```js
import { cityHouseJobs, orderCityHouses } from 'roamwright/geometry/towns/city-house-jobs.js';
import { createPool } from 'roamwright/runtime/workers/pool.js';

// the worker: attachWorker({ port: self, jobs: cityHouseJobs() });
const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
const makeHouse = orderCityHouses(pool); // the `makeHouse` of `createCityQuarterView`; without workers the page builds them itself
```

**Gives back:** The job by its name, for `attachWorker`. **Shown by:** [istanbul-today/worker.js](../../examples/istanbul-today/worker.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A town's vehicles, my own among them, made without holding up the page

`vehicleJobs` of `geometry/vehicles/vehicle-jobs.js`. A town's vehicles and those who sit in them, made on workers: all kinds together are over a second's work, which no frame has. The worker of a page without a bundler is told where the packages are that this imports (runtime/workers/worker-imports.js).

```js
import { orderVehicles, vehicleJobs } from 'roamwright/geometry/vehicles/vehicle-jobs.js';

// the worker hands these to `attachWorker` (runtime/workers/worker.js)
const jobs = vehicleJobs();

// the page asks as early as it can, while the town's streets are laid out; `pool` is that of `createPool` (runtime/workers/pool.js)
const pool = { run: async (job, input) => jobs[job](input) };
const made = await orderVehicles(pool, { names: ['taxi', 'bus'] });
```

**Gives back:** The jobs by name, for `attachWorker`. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-today/worker.js](../../examples/istanbul-today/worker.js).

## A watch, scent, a shoe or a burger for an advertisement on a screen

`screenGood` of `rendering/props/screen-goods.js`. Something for sale that turns before a camera in a studio, to be filmed for screens (`rendering/light/screen-cast.js`), and the stuff it is drawn with: it mirrors the studio's great soft lamps, so glass, metal and lacquer look as they do in advertisements, and no picture of surroundings is needed.

```js
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
import { screenGood } from 'roamwright/rendering/props/screen-goods.js';

const cast = createScreenCast({ things: [screenGood('watch'), screenGood('scent', { colour: 0xd05a7a }), screenGood('trainer', { swings: 0 })] });
onFrame(seconds => cast.update(renderer, seconds)); // and `screens.setCast(cast)`
```

**Shown by:** [times-square/actors.js](../../examples/times-square/actors.js).

## A wave of mist or magic that comes down a passage, or a gate of light adrift

`createVeilSheets` of `rendering/props/veil-sheets.js`. Several sheets of mist as one: a wave of raw power that fills a passage and curls over, sheets one behind the other to give it depth, or a gate adrift with a dim way through its middle. Each sheet is a `createPortalVeil` with a place and a sway of its own.

```js
import { createVeilSheets } from 'roamwright/rendering/props/veil-sheets.js';

const look = { width: 3, color: [0.78, 0.83, 0.92], deep: [0.16, 0.18, 0.24], glow: 0.5, turn: 0.9 },
  { group, update } = createVeilSheets([
    { look: { ...look, height: 2.7, curl: 1.15 } },
    { at: [0, 0, -0.5], look: { ...look, height: 2.4, curl: 0.9, opacity: 0.7 }, sways: { x: [0.05, 0.9] } },
  ]);
scene.add(group);
update(seconds);
```

**Gives back:** `group`, `update`.

## A white tent hall over courts, an ice rink or a store

`buildMembraneHall` of `geometry/towns/membrane-hall.js`. A hall of white cloth stretched over arches of steel, as a town puts up over courts for the winter: its arch, its two ends, the seams at its arches, the skirt it is held down by, and a door in an end. As a town's faces. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildMembraneHall } from 'roamwright/geometry/towns/membrane-hall.js';

const faces = new CityFaces();
const { solids } = buildMembraneHall(faces, { x: 0, z: 0, wide: 36, long: 38, high: 9 });
buildMembraneHall(faces, { x: 60, z: 0, turn: Math.PI / 2, wide: 18, long: 36, high: 8, bays: 6, cloth: 0xc9d6dc });
```

**Gives back:** What one cannot walk through. **Shown by:** [bilkent/dorms/sports-ground.js](../../examples/bilkent/dorms/sports-ground.js).

## A whole city on the horizon in one mesh

`buildPlainHouse` of `geometry/towns/city-plain.js`. The houses of a city a kilometre off and farther: each part of a house is four fronts of one face, a roof and what is largest on it, so that ten thousand of them are one mesh. They have the same colours, set-backs and windows as `buildHouse` gives them near by. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildPlainHouse } from 'roamwright/geometry/towns/city-plain.js';
import { planSkyline } from 'roamwright/geometry/towns/skyline.js';

const walls = new CityFaces(), glass = new CityFaces();
for (const house of planSkyline({ seed: 2, reach: 900 })) buildPlainHouse(house, { walls, glass });
```

## A windmill or a watermill

`tellMills` of `geometry/towns/mill-kinds.js`. Mills: a tower whose sails the wind turns, and a house over a stream whose wheel the water does. The house kit does not know them by itself, so that a page which stands none does not load them: a world tells the ones it wants, and names them in a house's `form` from then on. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { tellMills } from 'roamwright/geometry/towns/mill-kinds.js';

tellMills(['waterMill']); // in a module that the page and its workers both import
const houses = createHouseKit({ shapes: createUnitShapes() });
const mill = { form: 'waterMill', x: 0, y: 0, z: 0, w: 7, d: 9, h: 5, rise: 3, rot: 0, seed: 2, parts: { bearing: { high: 5 } } };
const { kits } = houses.housesFromSpecs([mill]); // its wheel to its right, over the stream
```

## A wooden landing stage with goods on it, a fishermen's jetty, a small harbour's pier in use

`landingStage` of `geometry/towns/landing-stage.js`. A landing stage at the edge of a town, whole: a jetty of planks on piles out over the water, what has been unloaded on it and on the shore behind, nets hung up to dry and rope in coils, with a way kept free for whoever carries. Tell it the goods, or let chance take them. Worker-safe.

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

`houseYard` of `geometry/towns/house-yard.js`. The yard of a house in an old town, whole: its wall of stones or fence of boards, a path trodden to the door, and what the people of the house have in it: a well, a vine on a trellis, a bed of greens, washing on a line, firewood with its block, a lean-to, jars and baskets, hens, and the places of its trees. Tell it what it holds, or let chance take it by how `likely` each is. Worker-safe.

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

## An animal, a monster or a breed of my own that walks, grazes and fights

`createCreature` of `rendering/animals/creature-figure.js`. A creature of any kind (geometry/animals/creature-names.js) as something to put in a scene: one call from its name to a figure that moves.

```js
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'marsh hound', { title: 'Marsh hound', breed: { like: 'hound', leg: 0.6 }, coat: { color: 0x6f6a66 } });
const beast = await createCreature('marsh hound'); // or one that is there: 'grazer', 'wolf', 'cat', 'horse', 'cow'
scene.add(beast.group);
beast.group.position.z += 0.02;
beast.move(1 / 60, { watch: { x: 4, y: 1.6, z: 9 } }); // once a frame: the seconds since the last, and what it does
```

**Gives back:** Its `group`, its `height` in metres and what else its body has, and `move(dt, act, ground)`: `dt` seconds since the last frame, `act` what it does now (`LimbedAct` of motion/animals/limbed-pose.js: `{ graze: true }`, `{ strike: true }`, `{ dead: true }`), `ground` the ground's height at x and z. **Shown by:** [scenes-hound.js](../../examples/scenes-hound.js), [small-world-life.js](../../examples/small-world-life.js).

## An ape that holds something in its fist

`createPrimateFigure` of `rendering/animals/primate-figure.js`. An ape near the visitor, with a fist that holds things, for a film's cast (motion/acting/primate-acting.js moves it).

```js
import * as THREE from 'three';
import { canineBodies } from 'roamwright/geometry/animals/canine-body.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createPrimateFigure } from 'roamwright/rendering/animals/primate-figure.js';

const look = { kind: 'ape', breed: 'ape', h: 1 },
  ape = createPrimateFigure(look, { material: creatureMaterial(), bodies: canineBodies(look, 1) });
ape.handR.add(new THREE.Mesh(geometry)); // what it holds
scene.add(ape.group);
```

**Gives back:** The figure for a cast: its `group`, its near and far mesh `hi` and `lo`, `handR`, the place in its fist, its `height`, `kind` and `rig`.

## An arch or a gate of bones, bundles of them twisted round one another

`archLine` of `geometry/props/bone-arch.js`. An arch of bones that twist together as they climb and meet at its crown, heaped at its feet: a gate of the dead, a hall of tusks, a bridge's end in a charnel land. Its bones go into a sink one by one, so that a world draws them as copies (`createRemains`) or into one mesh. `archLine` says where along it a thing stands: a face that looks out of it, a lamp, a hanging; `archSeat` how a thing lies on it: a body, a vine.

```js
import { archLine, buildBoneArch } from 'roamwright/geometry/props/bone-arch.js';
import { createRemains } from 'roamwright/geometry/props/remains.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const bones = createRemains(), shape = { radius: 2.5, spring: 3.7 };
buildBoneArch(bones, { ...shape, random: mulberry32(7) });
const { long, at } = archLine(shape), crown = at(long / 2, 0.6, 0); // [x, y, z] metres
```

**Gives back:** How long it is, and the place `s` metres along it, `out` metres outside the line and `depth` towards +z.

## An engine on a wall or a crane on a quay in a building's own recipe

`placedMachine` of `geometry/machines/placed-machine.js`. Any machine by its kind's name (a great bow, a crane, one of the world's own) as a part of a larger recipe, standing still: so a wall names the engines on it, and a quay its cranes, beside their stones. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { placedMachine } from 'roamwright/geometry/machines/placed-machine.js';
import { LOOSED } from 'roamwright/motion/machines/machine-work.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
placedMachine(into, { kind: 'ballista', up: 6, row: 3, gap: 12, state: LOOSED, told: { detail: 1 } });
```

## An oak for woods and meadows, near and far

`createBroadleaf` of `geometry/plants/plant-broadleaf.js`. An oak-like broadleaf about eight metres tall, near and far, and its arrays for a worker to hand over. Worker-safe.

```js
import { partsGeometry } from 'roamwright/geometry/plants/foliage.js';
import { createBroadleaf } from 'roamwright/geometry/plants/plant-broadleaf.js';

const { broadleaf } = createBroadleaf(),
  { near, far } = broadleaf(1); // one of its forms, as parts
partsGeometry(near);
```

**Gives back:** `broadleaf(variant = 0)`: `{ near, far }` parts for `partsGeometry`, its foot at the origin; `broadleafArrays(variant = 0)`: the near tree as transferable arrays (`partsArrays`). Each variant grows from its own seed in one of the species' forms.

## An old round tower among the houses of a town of today, with lit windows, a gallery and a stair to its door

`buildRoundTower` of `geometry/towns/landmark-round-tower.js`. An old round tower in a town of today: a tapering shaft with bands, small openings and a door at the head of a stair that climbs round it, a gallery on corbels with its rail, a drum of windows behind which rooms are lit, and a roof of sheet metal with its seams and finial. The sister of `greatTower` (which is built with the house kit), made of a town's faces, so that it has panes with rooms, dirt, wet and lamps as the houses about it. Every part is told by numbers and can be left out. Worker-safe.

```js
import { ROUND_TOWERS, buildRoundTower } from 'roamwright/geometry/towns/landmark-round-tower.js';

const { walls, glass } = buildRoundTower({ x: 0, y: 0, z: 0 }); // a town's old watchtower
// a water tower of brick, its tank thrown out over the shaft, no stair
buildRoundTower({ x: 60, y: 0, z: 0 }, { ...ROUND_TOWERS.water, shaft: { radius: 4.2, high: 24, stuff: ['brick', 0x8a4b37, 0.6] } });
// a lighthouse: slender, white, with a lamp room of glass
buildRoundTower({ x: 120, y: 0, z: 0 }, ROUND_TOWERS.light);
```

**Gives back:** Its faces, for `cityMesh`, and how high over its foot the gallery's floor, the foot of its roof and its highest point are. **Shown by:** [istanbul-today/tower.js](../../examples/istanbul-today/tower.js).

## An old street fountain of carved stone in a town of today, against a wall or by itself

`buildFountain` of `geometry/towns/landmark-fountain.js`. A drinking fountain in the streets of a town of today that is older than the town about it: a front of dressed stone with a niche under an arch, a tablet of gilt writing over it, spouts, a trough, pilasters at its ends, a cornice and a flat eave. The sister of `wallFountain` (which is built with the house kit), made of a town's own faces, so that it is wet, dirty and lit as the houses about it are. Every part is told by numbers and can be left out. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { FOUNTAINS, buildFountain } from 'roamwright/geometry/towns/landmark-fountain.js';

const faces = new CityFaces();
buildFountain(faces, { x: 0, z: 0, yaw: 0 }); // of carved marble, with writing and an eave
buildFountain(faces, { x: 8, z: 0, yaw: 0 }, FOUNTAINS.plain); // a small one of the street's own stone
buildFountain(faces, { x: 18, z: 0, yaw: 0 }, { ...FOUNTAINS.trough, spouts: 3 }); // long and low, for beasts
```

**Gives back:** Where water may run from and where it stands, `[x, y, z]`, and what one cannot walk through, for `addHouses`. **Shown by:** [istanbul-today/garden.js](../../examples/istanbul-today/garden.js).

## An old town's houses of timber and stone, whose upper floors lean over the street

`oldTownHouse` of `geometry/towns/overhung-houses.js`. The houses of an old hill town as kinds: timber floors thrust out over a stone ground floor, a tall narrow house of rubble and brick, and a low one of a single room. A world tells them to its kit under their names, or takes one's recipe for a kind of its own; `parts` in a house's row changes any of them by its name. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { OVERHUNG_HOUSES, oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 3 });
oldTownHouse(into, { aside: -4, turn: 0.1, parts: { upper: { storeys: 2, wall: 0x8c4a36, bay: { wide: 2.6, out: 0.6 } } } });
oldTownHouse(into, { kind: 'tallStone', aside: 4, wide: 7.5, seed: 9 });
for (const [name, kind] of Object.entries(OVERHUNG_HOUSES)) defineKind('house', name, kind); // then: { form: 'overhung', x: 4, z: 9, w: 7, d: 8 }
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## An owl or a hawk that stoops on a mouse and carries it off

`createHuntingBird` of `rendering/animals/hunting-bird.js`. A bird of prey that hunts across a picture once: it leaves its perch on a few beats, glides down without a sound, strikes with its feet before it, and climbs away with what it caught.

```js
import { MeshLambertMaterial } from 'three';
import { createHuntingBird } from 'roamwright/rendering/animals/hunting-bird.js';

const material = new MeshLambertMaterial({ vertexColors: true }); // or the world's own for figures (createFigureMaterial)
const { group, update } = createHuntingBird({ kind: 'owl', material, far: 24 });
scene.add(group);
update(3.4); // seconds since it left; it goes along +z
```

**Gives back:** The bird, what puts it where it is so long after it left, and whether it is out of the picture by then.

## Boats moored along a quay, rocked by the water

`boatsAlong` of `rendering/vehicles/moored-boats.js`. Boats that lie at a quay or at anchor and are rocked by the water, each in its own time: small ones quicker than large ones, all of them more in a wind. Any forms of `work-boat.js`, or any other faces built round a hull.

```js
import { WORK_BOATS } from 'roamwright/geometry/vehicles/work-boat.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { boatsAlong, createMooredBoats } from 'roamwright/rendering/vehicles/moored-boats.js';

const boats = createMooredBoats({
  group: scene,
  uniforms: cityUniforms(),
  boats: [
    { form: 'fishing', x: 0, z: 4, yaw: 1.57 },
    { form: 'dinghy', x: 6, z: 3.4, yaw: 1.5, colours: { hull: 0x2f6a5a }, line: [6, 1.4, 1] }, // made fast to a post on the quay
    // one that sells from her deck, under strings of bulbs
    {
      ...{ form: { ...WORK_BOATS.launch, house: undefined, awning: undefined, deck: 0.7 }, x: 24, z: 6, yaw: 1.57 },
      aboard: [{ form: { base: 'grill', wheels: { count: 0 }, clear: 0, name: 'FISH' }, y: 0.7, turn: Math.PI / 2 }],
      strings: [{ from: [0, 3.4, -5], to: [0, 3.4, 5], posts: 2.7 }],
    },
    ...boatsAlong([[10, 4], [60, 9]], { out: 2.4, forms: ['fishing', 'fishing', 'launch'], every: 13, seed: 3 }),
  ],
});
boats.update(seconds); // each frame
boats.smoke; // [[x, y, z]]: over whose grills it rises, for `createSteam`
```

**Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## Dead fish or other small animals that lie where they were put

`layFish` of `rendering/animals/laid-beasts.js`. Small animals that do not move: a catch of fish on a bank, spiders hung to dry, a dead toad. Many of a kind are one draw.

```js
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { layFish } from 'roamwright/rendering/animals/laid-beasts.js';

scene.add(layFish([[0, 0, 0, 0.4, 0.3], [0.2, 0, 0.1, 1.2, 0.25]], { material: creatureMaterial(true) }));
```

**Gives back:** The group.

## Dust, sparks, blood and smoke in a film, with nothing else set up

`createFilmEffects` of `rendering/films/film-effects.js`. All that a film throws into the air and leaves on the ground: bursts of dust, sparks, blood and fire, columns of smoke, the stains and prints they leave, and the shake of the camera, in one call over the engine's particles.

```js
import { createFilmEffects } from 'roamwright/rendering/films/film-effects.js';

const effects = createFilmEffects({ parent: scene, camera, groundAt });
effects.burst('sparks', 2, 1, 0, 20, 0.08, 4);
effects.sites.push({ type: 'smoke', x: 4, y: 0, z: 0, size: 1, rate: 6 }); // a column, for as long as it is there
effects.update(1 / 60); // each frame, after the camera stands
```

**Gives back:** `burst(kind, x, y, z, count, size, speed)`; `scar`, what a burst of a kind leaves on the ground there; `marks` (`createGroundMarks`); `sites`, the smokes and fires that go on; `shaken`, the record a shake of the camera is written into; `motes`, for `createFightEffects`.

## Figures of my world's people for a cast or a crowd, from my own builder of bodies

`createFigureMaker` of `rendering/people/figure-maker.js`. People's figures from whatever builds their bodies and whatever puts them on bones: a body for near by and one for far off on one skeleton, made here or by a worker beforehand, and the near one later where it was left out.

```js
import * as THREE from 'three';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { createFigureMaker } from 'roamwright/rendering/people/figure-maker.js';
import { createFigureAssembler } from 'roamwright/rendering/people/figure-skeleton.js';

const cloth = new THREE.MeshStandardMaterial({ vertexColors: true });
const { buildFigure, nearBody } = createFigureMaker({ ...createFigureBuilder(), ...createFigureAssembler({ material: cloth }) });
const ferryman = buildFigure({ garb: 'tunic', c1: 0x4a5a66 }, 5, false); // for now only the body seen from afar
scene.add(ferryman.group);
nearBody({ garb: 'tunic', c1: 0x4a5a66 }, 5).attributes.position.count > ferryman.lo.geometry.attributes.position.count; // true
```

**Gives back:** `buildFigure` makes a figure: `near` false leaves the near body for later, and `bodies` are those a worker has made already, the far one first; what is not among them is built here. `nearBody` gives the near body's geometry for a figure that was made without it, from what a worker `built` or built here. **Shown by:** [scenes.js](../../examples/scenes.js).

## Flowers planted in beds, tubs or round trees, drawn in one call

`createFlowerBeds` of `rendering/plants/flower-beds.js`. Draws beds of bedding flowers (`flowerBed`), all of them as one mesh.

```js
import { createFlowerBeds } from 'roamwright/rendering/plants/flower-beds.js';

const beds = createFlowerBeds([{ points: [[0, 0], [0, 2], [3, 2], [3, 0]], groundAt: () => 0, blossoms: [0xe0b52f] }]);
scene.add(beds.mesh);
```

**Gives back:** `count` plants. **Ends:** `dispose()`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Gulls, pigeons or crows that stand on the roofs of a town

`perchesOnRoofs` of `geometry/towns/roof-perches.js`. Where birds stand on the roofs of a town: along the edge of a flat one, on the ridge and the chimneys of a pitched one, as places for the `perches` of `createBirdFlock` (rendering/animals/bird-flock.js). Worker-safe.

```js
import { perchesOnRoofs } from 'roamwright/geometry/towns/roof-perches.js';

const house = { footprint: [[0, 0], [12, 0], [12, -14], [0, -14]], height: 13, seed: 7, style: { like: 'apartment', roof: 'hip' } },
  places = perchesOnRoofs([house], { often: 1, together: 4 });
console.log(places.length, places.every(({ y }) => y > 13)); // 4 true: on the ridge
```

**Gives back:** Metres in the world, and the way each looks, radians from +z towards +x: most out over the street. **Shown by:** [istanbul-today/birds.js](../../examples/istanbul-today/birds.js).

## How high a creature of my own stands in a film, how far it is seen and how fast it goes

`statureOf` of `motion/bodies/cast-kinds.js`. What a cast has to know of a kind of creature to place it, move it and draw it: how high it stands, from how far it is seen, what shade it throws, how fast it goes. All of it is words of the kind's one row, beside those its body is made from, so a creature told once stands in a film, is seen, shaded and paced there with nothing said again. Its body and its motions are fetched when one of it is first wanted (rendering/animals/cast-creatures.js).

```js
import { createCastKinds, statureOf } from 'roamwright/motion/bodies/cast-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'heron', { title: 'Heron', high: 0.95, sight: 160, rest: 'perch', footShade: 'none' });
statureOf({ kind: 'heron', h: 1.2 }, createCastKinds()).height; // 1.14
```

**Gives back:** Metres to its crown, and what its body is scaled by.

## Landing stages along a town's shore, and porters between them and the gates

`planLandings` of `geometry/towns/landing-plan.js`. Where the landing stages of a town stand along its shore, which vessel lies alongside to be unloaded, and where people are at work about them, as numbers alone: each runs straight out from the water's edge wherever that lies, its planks above the water and the ground. `standLandings` builds them (`landingStage`), and the planks to the vessels. Worker-safe.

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

## Many tables outside a cafe or in a square, with people at them

`tableGroups` of `geometry/towns/table-groups.js`. Groups of tables in a square or before a cafe: rows that people have pushed out of line, a parasol over some, and who sits at them. Rows for `placeThings` and places for `fillCityStreets`. Worker-safe.

```js
import { tableGroups, tableGuests } from 'roamwright/geometry/towns/table-groups.js';

const { tables, parasols } = tableGroups([{ x: 0, z: 0, wide: 7, deep: 11, count: 15, shade: 5 }], { turn: 0.4, set: { chair: 'slats', colour: 0xc01f24 } }),
  guests = tableGuests(tables, { taken: 0.6, heightAt: () => 0 }); // where they sit, and the way they look
```

**Gives back:** Things for `placeThings`. **Shown by:** [times-square/crowd.js](../../examples/times-square/crowd.js).

## One cart, coach or machine of my own that moves by its parts

`createMovingWhole` of `rendering/vehicles/moving-whole.js`. One vehicle or machine that moves, drawn by itself: each of its moving parts a node under the one it stands on, so that a scene can hang its own things on them, light them and take a wheel away. For many of one kind, `createVehicleTrains` (rendering/vehicles/vehicle-train.js) draws them all together.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';
import { createMovingWhole } from 'roamwright/rendering/vehicles/moving-whole.js';

const paint = new THREE.MeshStandardMaterial({ vertexColors: true });
const cart = createMovingWhole(CARTS.cart, {
  newInto: () => new GeometryBuilder(),
  meshesOf: (into, parent) => into.mesh(paint, parent),
});
cart.follow(ahead => ({ x: 0, y: 0, z: 12 + ahead }), 12); // twelve metres on, its wheels turned by as much
```

## One great fish close up, or one of a film's cast with somebody on its back

`createFishFigure` of `rendering/animals/fish-figure.js`. One great fish near the visitor, on a skeleton; a shoal of small ones is `rendering/animals/fish-shoal.js`.

```js
import { fishKind } from 'roamwright/geometry/animals/fish-kinds.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createFishFigure } from 'roamwright/rendering/animals/fish-figure.js';

scene.add(createFishFigure({ ...fishKind('shark'), long: 6 }, creatureMaterial(true)).group);
```

**Gives back:** The jointed figure with its near mesh `hi`, its far one `lo` (hidden), and `rig`, which `swimFish` moves.

## One person of my own making, whose head, hands or feet may be another's, and who moves

`createPerson` of `rendering/people/person.js`. One person in one call, put together from the engine's parts: a trunk with a head, arms, hands, legs and feet on its joints, clothes on them, and bones a movement turns. Every part is given back by its name with its joints, and each may be another one, one of yours among them.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';

const smith = createPerson({ skin: 0x8a5a3c, age: 55, build: 1.2, wears: [{ cut: 'tunic', colour: 0x6a4a3a }, { cut: 'hose', colour: 0x2c2a28 }] });
scene.add(smith.group);
smith.move('walk');
// each frame: smith.update(seconds, camera.position); told where the eye is, they go over to a plain body from afar
```

**Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js), [bilkent/graduate.js](../../examples/bilkent/graduate.js).

## One person, of any build, face and dress, as a body on bones

`createFigureBuilder` of `geometry/people/figure-body.js`. A person's body as one skinned geometry from their look (createFigureBuilder): the trunk, the head, the arms and hands, the legs and boots, with what they wear and carry, in a near version and a far one of about a sixth of the triangles.

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const people = createFigureBuilder();
const smith = people.buildBody({ person: {}, age: 0.5, garb: 'smith', c1: 0x884422 }, 5, 0);
```

**Gives back:** buildBody(look, seed, lod): lod 1 is the far version, of about a sixth of the triangles, 2 one lighter yet, and for a look with a `person` 3 one between the near and the far; it returns the geometry's arrays (`parts`, GB.parts) and what the skeleton needs of them (rendering/people/figure-skeleton.js). **Shown by:** [scenes.js](../../examples/scenes.js).

## One scorpion close up, or two locked together

`createScorpionFigure` of `rendering/animals/scorpion-figure.js`. One scorpion on its own skeleton, for a near view.

```js
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createScorpionFigure } from 'roamwright/rendering/animals/scorpion-figure.js';

scene.add(createScorpionFigure({ length: 0.1, shell: 0x715336, plate: 0x866941, legs: 0x9f7844, seam: 0x55432c }, creatureMaterial(true)).group);
```

**Gives back:** The jointed figure with its near mesh `hi`, its far one `lo` (hidden), and `step`, which walks it.

## Rocks or things strewn over whatever ground a scene is shown on

`thingsOnGround` of `rendering/land/things-on-ground.js`. Things and stones strewn over ground that is not known when they are made, as a film's are that is shown on any land: rows of data, all in one draw, each thing brought to the height of the ground under it whenever the whole is moved.

```js
import { thingsOnGround } from 'roamwright/rendering/land/things-on-ground.js';

const clearing = thingsOnGround(
  [
    { thing: 'rock', at: [-5, 0, -1], turn: 0.4, made: 'wind', wide: 2.6, high: 2.3 },
    { thing: 'boulder', at: [4, 0, 2], wide: 1.4 },
  ],
  { material, groundAt },
);
clearing.position.set(120, groundAt(120, 40), 40);
clearing.userData.tick(); // each frame it is shown
```

**Gives back:** With its `userData.tick`.

## Several things as one: an armful, a load on a back, a laid table, a hoard

`buildGroup` of `geometry/props/thing-group.js`. Several things and tools as one: what somebody carries in their arms or on their back, a laid table, what is thrown into a pit. Each is a row of data that names it, says where it is and what differs of it.

```js
import { GeometryBuilder } from 'roamwright';
import { buildGroup } from 'roamwright/geometry/props/thing-group.js';

const into = new GeometryBuilder();
const [plate, bread, sword] = buildGroup(into, [
  { thing: 'plate', wide: 0.28 },
  { thing: 'loaf', at: [0.02, 0.03, 0], turn: 0.4, size: 0.7 },
  { tool: 'sword', at: [0.4, 0.9, 0], towards: [0, -1, 0], sheathed: true }, // hanging by its hilt, in its scabbard
]);
```

**Gives back:** The joints of each one's parts, by their names, in the rows' order.

## Smoke out of a town's chimneys, or a camp's fires, with nothing else set up

`createSiteEffects` of `rendering/effects/site-effects.js`. The smokes, fires and mists of a place that go on by themselves, in one call over the engine's particles: a town's chimneys at the hour its people cook, a camp's fires, mist on a marsh.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createSiteEffects } from 'roamwright/rendering/effects/site-effects.js';
import { hearthsLit } from 'roamwright/runtime/towns/effect-sites.js';

const effects = createSiteEffects({ fxScene, camera, groundAt, lit: () => hearthsLit(18) });
effects.sites.push({ type: 'smoke', x: 4, y: 7, z: 0, size: 0.8, rate: 3, hearth: true }); // a chimney, for as long as it is there
effects.update(1 / 60); // each frame, after the camera stands
```

**Gives back:** `sites`: what goes on, `{ type: 'smoke' | 'fire' | 'mist', x, y, z, size, rate }` as `createParticleEmitters` reads them, to be added to and taken from; `spawn`, `put` and `pools`, for bursts of one's own; `shaken`, the record a shake of the camera is written into. **Costs:** two draws, and nothing for a place out of range **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## Somebody for an advertisement, a poster or a film on a screen

`createScreenActor` of `rendering/people/screen-actors.js`. People to be on screens (`rendering/light/screen-cast.js`): each made as `createPerson` makes one, in the clothes of today, moving as asked, and filmed twice, once whole and once close, where they look into the camera, turn, smile and blink.

```js
import { createScreenActor } from 'roamwright/rendering/people/screen-actors.js';
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';

const singer = createScreenActor({ fem: true, hairStyle: 'wavy', skin: 0x8a5a3c, does: ['cheer', 'stand'], wears: [{ cut: 'dress', colour: 0xc02040 }] }),
  walker = createScreenActor({ hairStyle: 'fade', does: ['walk'], mood: 'proud', turned: 0.4, wears: [{ cut: 'jeans', colour: 0x2a3850 }] }),
  elder = createScreenActor({ age: 0.9, hairStyle: 'combed', smiles: 1, does: ['nod', 'stand'] });
const cast = createScreenCast({ faces: [singer.face, elder.face], figures: [singer.figure, walker.figure] });
```

**Gives back:** `face`, `figure`, `person`.

## Somebody of my own making who comes into my world without the page standing still

`personJobs` of `rendering/people/person-jobs.js`. The bodies of people a page knows by name, built on a worker: somebody in clothes of their own takes some seconds, which no page has while it is looked at.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { personJobs } from 'roamwright/rendering/people/person-jobs.js';

// what they are made of, in a module that the page and its worker both read
const people = { smith: { person: { seed: 3, age: 55, build: 1.2 } } };
// the worker does it with the rest of its work: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
const jobs = personJobs(people);
// and the page asks for it by `world.workers.run('person bodies', { name: 'smith' })`
const smith = createPerson(people.smith.person, { bodies: jobs['person bodies']({ name: 'smith' }) });
```

**Gives back:** The jobs, for `attachWorker`. The first gives `{ near, far }`, the `bodies` `createPerson` takes. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js).

## Somebody with a coffee, a telephone or a thing of mine in the hand

`holdInHand` of `rendering/people/held-in-hand.js`. A thing put into somebody's hand, in its own size whatever theirs is, with the fingers closed on it: a paper cup, a telephone, or a thing of one's own that is round or flat. It goes with the hand from then on; what the arm does with it is another's (motion/people/standing-hands.js), who takes what this gives back.

```js
import { holdInHand } from 'roamwright/rendering/people/held-in-hand.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const friend = createPerson({ seed: 4, grip: true, leftGrip: true }), // fingers that bend
  coffee = holdInHand(friend, 'cup', { hand: 'right', sleeve: { color: 0x2f5a46 } });
coffee.name; // 'cup': for `createStandingHands` and `createTalk`, as `holds: { right: coffee }`
```

**Gives back:** `thick`: half its thickness, `rim` and where their `lips` are, in the figure's own metres. **Ends:** `dispose()`.

## Something dragged on a chain behind a horse, a cart or a person

`createDraggedLoads` of `rendering/props/dragged-loads.js`. Loads dragged over the ground on chains behind whatever pulls them: a log behind a horse, a sledge's stones, a carcass, a boat's anchor. Each lies on its own underside, rocks from side to side with the way it has come, and stands on the ground under it, however that slopes.

```js
import * as THREE from 'three';
import { createDraggedLoads } from 'roamwright/rendering/props/dragged-loads.js';

const horse = new THREE.Group(),
  log = new THREE.CylinderGeometry(0.2, 0.25, 2, 10).rotateX(Math.PI / 2),
  drawn = createDraggedLoads({ parent: horse, geometry: log, material: new THREE.MeshStandardMaterial({ color: 0x5a4632 }), many: 1, hitch: [0.3, 1, -0.6] });
// each frame, once the horse stands where it is going
drawn.drag(horse.position.x, horse.position.z, (x, z) => 0);
```

## Something for sale: scent, a watch, headphones, a shoe, a cup, an ice cream, glasses, a handbag, a ring, a burger

`shopGood` of `geometry/props/shop-goods.js`. Goods that a shop shows or a screen advertises, each made to be looked at close by: a flask of scent, a wrist watch, headphones, a trainer, a paper cup, an ice cream, sunglasses, a handbag, a ring with a stone, a burger. Each stands on the ground at the middle, about a metre high whatever it is, and looks along +z, so a picture or a stand takes them all alike; scale it down for a window. Worker-safe.

```js
import * as THREE from 'three';
import { shopGood } from 'roamwright/geometry/props/shop-goods.js';

const geometry = shopGood('watch', { colour: 0x2a3a5c, second: 0xd8b36a });
const watch = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }));
watch.scale.setScalar(0.12);
```

**Gives back:** One shape with `color` to a corner, and `shine`: how much of a metal it is there and how smooth, each 0 to 1.

## Straps, blades or a pendant on a person's breast

`chestStrap` of `geometry/people/chest-gear.js`. What is worn before the breast: straps across it that follow the clothes, tools slung there with or without their sheaths, a pendant on a cord. Each is built onto a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { chestStrap, pendant, slungAtChest } from 'roamwright/geometry/people/chest-gear.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const { buildBody } = createFigureBuilder({
  worn(figure) {
    for (const side of [-1, 1]) chestStrap(figure, { side, off: side < 0 ? 0.008 : 0.005 });
    slungAtChest(figure, 'knife', { side: 1 });
    pendant(figure, { colour: 0xc4b393 });
  },
});
```

## The bodies of a city's houses, for a shadow or a small model

`prismsOf` of `geometry/towns/city-prisms.js`. The houses of a town as bare bodies: every part of each as its walls and its flat top, nothing more. For a shadow of a whole city, or a picture of it so small that nobody sees a window. Worker-safe.

```js
import { prismsOf } from 'roamwright/geometry/towns/city-prisms.js';

const corners = prismsOf([{ footprint: [[0, 0], [20, 0], [20, -20], [0, -20]], height: 90, age: 90, seed: 4 }]);
corners.length / 9; // triangles, three corners of x, y and z each
```

**Gives back:** Triangles, `x, y, z` of each corner, metres; they look outward.

## The bodies of who is on a screen are built on a worker

`screenActorJobs` of `geometry/people/screen-actor-jobs.js`. The bodies of people who are filmed for screens (`rendering/people/screen-actors.js`), built on workers: one in the clothes of today takes some tenths of a second near by, which no page that is drawn has to spare.

```js
import { screenActorJobs } from 'roamwright/geometry/people/screen-actor-jobs.js';

// a world's worker: attachWorker({ port: self, jobs: { ...worldJobs(), ...screenActorJobs() } })
const [far, near] = screenActorJobs()['screen person']({ look: { person: {}, wears: [] }, seed: 3 });
```

**Gives back:** The job by name, for `attachWorker`: `'screen person'` gives the far body and the near one of `{ look, seed }`.

## The body of a horse on a screen is built on a worker

`screenHorseJobs` of `geometry/animals/screen-horse-jobs.js`. The skins of a horse that is filmed for screens (`rendering/animals/screen-horse.js`), built on workers: near by it takes some tenths of a second, which no page that is drawn has to spare.

```js
import { screenHorseJobs } from 'roamwright/geometry/animals/screen-horse-jobs.js';

// a world's worker: attachWorker({ port: self, jobs: { ...worldJobs(), ...screenHorseJobs() } })
const [near, far] = screenHorseJobs()['screen horse']({ hex: 0x5a3420 });
```

**Gives back:** The job by name, for `attachWorker`: `'screen horse'` gives the two skins of `{ hex }`.

## The clothes of a world's people hung when it is built, not when they are first seen

`clothesAhead` of `geometry/people/clothes-ahead.js`. Everything the clothes of a world's people hang from, and the nets of their heads, sorted into parts a world makes when it is built and a worker fetches when somebody who wears them is first made: the bodies' meshes and all the garments seen far off by the sex they are cut for, and each garment seen near by itself (garment-data.js reads them).

```js
import { clothesAhead, createClothesFetch } from 'roamwright/geometry/people/clothes-ahead.js';
import { DEFAULT_CROWD_LOOKS } from 'roamwright/geometry/people/crowd-looks.js';

const parts = clothesAhead(DEFAULT_CROWD_LOOKS); // when the world is built: what makes each part, by its name
const fetchClothes = createClothesFetch(async () => parts); // in a worker, for `crowdJobs({ fetches: [fetchClothes] })`
```

**Gives back:** What makes each part: texts by name, for garment-data.js's keepMade.

## The great buildings of a town from a list, with their guards, lamps, steps and gardens

`createLandmarks` of `geometry/towns/landmarks.js`. Raises the great buildings of a town from rows of data: each a kind of house on a plot, turned as its row says, built into the town's batches, and what comes of it told to the town: what stops a visitor, the steps and floors that carry one, who waits before it, the lamps and fires, the trees of its garden, and how it has sunk since it was built. A world gives its kit, its plots and its own props once. Worker-safe.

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

## The gutters, gratings, lids, plates and litter of a city's streets, laid by its kerbs and lanes

`wornStreets` of `geometry/towns/worn-streets.js`. The ground of a street as years of use leave it, in one call: the gutter along every kerb with its silt and scraps, lids and gratings and cellar doors in the pavements, plates and paint and patches on the road, and what fell from somebody's hand. Areas for `layGround` and rows for `placeThings`; each part is one of the engine's own, by itself.

```js
import { wornStreets } from 'roamwright/geometry/towns/worn-streets.js';

const square = [[0, 0], [40, 0], [40, 24], [0, 24]];
const { areas, things } = wornStreets({ pavements: [square], roads: [{ line: [[-20, -7], [60, -7]], width: 12 }], isPavement: (x, z) => x > 0 && x < 40 && z > 0 && z < 24, seed: 3 });
const quiet = wornStreets({ pavements: [square], every: { grating: 0, roadPlate: 0, sprayed: 0 }, litter: 30, gutter: { width: 0.7 } }); // a village: no railway under it
```

**Gives back:** `areas` go before the pavements, under whose edges one half of them lies, and before what is painted on the road; `kerbs` are the sides of the pavements along which a road runs. **Shown by:** [times-square/pavement.js](../../examples/times-square/pavement.js).

## The head of a killed beast, or its skin with the head on

`createBeastSkin` of `rendering/animals/beast-remains.js`. What is left of a beast somebody has killed: its head, held or thrown down, and its skin with the head still on it (geometry/animals/pelt.js).

```js
import { createBeastSkin, createBeastTrophy } from 'roamwright/rendering/animals/beast-remains.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';
import { beastHeadWork } from 'roamwright/rendering/animals/still-beast.js';

const head = atOnce(beastHeadWork({ look: { kind: 'hound', breed: 'bear', h: 1 }, long: 0.42, detail: 1 }));
scene.add(createBeastSkin(head, { sleepers: [0] }));
```

**Gives back:** The group, as `peltGeometry` lies.

## The kinds of tree in a park, a campus or a garden, each told from the others

`treeForms` of `geometry/plants/park-tree-kinds.js`. The trees of a park, a campus or a garden by name: plane, linden, maple, crimson maple, ash, birch, white poplar, purple plum, blue spruce, black pine and cedar, and two bushes, spreading juniper and privet, each with its own habit, bark and green. They are told as the trees of a street are, so that the same work grows them on a page or on its workers (`growStreetTrees`, `orderStreetTrees`).

```js
import { PARK_TREES, treeForms } from 'roamwright/geometry/plants/park-tree-kinds.js';
import { growStreetTrees } from 'roamwright/geometry/plants/street-tree-kinds.js';

const { forms, pick } = treeForms();
const form = forms[Math.floor(pick('linden', 0.6) * forms.length)]; // name and index within the kind
const { linden } = growStreetTrees(['linden'], { kinds: PARK_TREES, seed: 7 });
const { near, far } = linden[form.index]; // for `geometryOfParts`
```

**Gives back:** `forms` in drawing order and `pick(name, share)` for the fifth number of a tree, given a share from 0 up to 1. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

## The kinds of tree in a town of today, grown without holding the page

`streetTreeJobs` of `geometry/plants/street-tree-kinds.js`. The trees of a town of today by name, a plane pruned high over the walk, a tall weedy one, a light locust, a small round one, a cypress, and how a town's are grown: on its workers before it is shown, for a crown is some tens of milliseconds' work. `rendering/towns/street-trees.js` plants them. Worker-safe.

```js
import { orderStreetTrees, streetTreeJobs } from 'roamwright/geometry/plants/street-tree-kinds.js';
import { createPool } from 'roamwright/runtime/workers/pool.js';
// the worker: attachWorker({ port: self, jobs: streetTreeJobs() });
const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
const models = await orderStreetTrees(pool, { species: ['plane', 'locust'], seed: 7 }); // for `createStreetTrees`
```

**Gives back:** The job by its name, for `attachWorker`. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js), [bilkent/worker.js](../../examples/bilkent/worker.js).

## The looks a crowd's people are picked from, by their kind

`createCrowdDresser` of `geometry/people/crowd-dresser.js`. Who wears what in a crowd: for each people (motion/crowds/crowd-kinds.js) in its dress or another's, the looks its members are picked from, and its skin, hair and cloth. Looks a people brings with it, and those it changes, join the crowd's table of looks after the ones that are there, so that no look that stands is given another seed.

```js
import { createCrowdDresser } from 'roamwright/geometry/people/crowd-dresser.js';
import { DEFAULT_CROWD_LOOKS } from 'roamwright/geometry/people/crowd-looks.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'pilots', { title: 'Pilots', looks: [{ garb: 'tunic', item: 'torch' }] });
const { looks, dress } = createCrowdDresser({ looks: DEFAULT_CROWD_LOOKS });
const place = dress({ kind: 'pilots' }).lookOf({}, 0, (index, salt, list) => list[index % list.length]);
looks[place][1].gear; // ['torch']
```

**Gives back:** `looks` is the table, a seed after the look of each that joined it; `dress` gives what a crowd is dressed by, and is asked before a crowd's rows are planned. A crowd with a `uniform` wears the looks of the people so named, and stays its own people in the words of its row's `look`. Of the looks named in `without` nobody in it is given one by chance; whose row names one has it still.

## The pitched roofs and chimneys of a town that nobody flies through

`solidsOfHouse` of `geometry/towns/city-solids.js`. The houses of a town of today as they stop who flies: their walls up to the eaves, and over them every slope, chimney, parapet, dormer and tank as one plain shape, told by the same roof builders that draw them. A dozen shapes to a house, no triangle among them. Worker-safe.

```js
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { standingHouse } from 'roamwright/geometry/towns/city-solids.js';

const spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 }),
  footprint = [[0, 0], [12, 0], [12, -14], [0, -14]],
  house = { footprint, height: 13, seed: 7, style: { like: 'apartment', roof: 'hip' } };
addHouses(spaces, [standingHouse(house)]); // worked out when somebody first comes near; `solidsOfHouse(house)` tells it at once
console.log(spaces.overhead.ground(6, -7, 40) > 13); // true: the ridge, over the walls
```

**Gives back:** Its parts one over another, for `addHouses`: the outline of each, the foot and the top of its walls in the world, and `over`: what stands on them, for `solidUnder`. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## The severed head of a person of my own

`severHead` of `geometry/people/severed-head.js`. The head of somebody of the cast, cut off: his own face, sculpted from his own look, its sockets empty or its eyes dull, and its hair as he wore it. A nameless one, for a heap or a spike, is `severedHead` of geometry/props/remains.js.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { severHead } from 'roamwright/geometry/people/severed-head.js';

const head = new GeometryBuilder();
severHead(head, { head: { preset: 'skull' }, skin: 0x6b4e35, hair: 0x7a5a3c }, { name: 'the hunter' });
// cut off a while ago, its eyes half open
severHead(new GeometryBuilder(), { skin: 0x8a7a70, hair: 0x2a2220 }, { name: 'the sailor', preset: 'long', eyes: 0x9a9a92, lips: 0x6a5550 });
```

## The shape of a statue, or of any figure at rest, made on a worker as one still mesh

`statueJobs` of `rendering/people/statue-shape.js`. The shape of a statue before it is cast: a person in their clothes, or any figure, at rest, with what stands beside it, as one still shape. A dressed person takes seconds to make, so a page has it made on a worker.

```js
import * as THREE from 'three';
import { statueJobs } from 'roamwright/rendering/people/statue-shape.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';

// the statues of a world by names of your own; most have a `person` in place of a `figure`
const statues = { sage: { figure: new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1).translate(0, 0.85, 0)), stuff: 'marble', tall: 2 } };
// the world's worker does it with the rest of its work: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
const jobs = statueJobs(statues);
// and the page asks for it by `world.workers.run('statue shape', { name: 'sage' })`: the base stands at once, the figure on it as soon as it is made
const statue = createStatue({ ...statues.sage, shape: Promise.resolve(jobs['statue shape']({ name: 'sage' })) });
await statue.ready;
```

**Gives back:** The job, for `attachWorker`. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js).

## The vehicles of a street of today, and one of my own among them

`vehicleKind` of `geometry/vehicles/vehicle-kinds.js`. The vehicles of a town of today, each a recipe of parts: cars (`vehicle-cars.js`), a van, a lorry, a bus and the cars of a tram (`vehicle-large.js`), and a bicycle. They are of no maker and carry no name. A world tells of its own with `defineKind`; from then on the streets, the bays and the fleet know them as they know these. Worker-safe.

```js
import { vehicleKind } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const saloon = vehicleKind('saloon');
defineKind('vehicle', 'longSaloon', { ...saloon, recipe: { ...saloon.recipe, body: { ...saloon.recipe.body, long: 5.4 } } });
```

**Gives back:** Its row. **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js), [times-square/streets.js](../../examples/times-square/streets.js).

## To change one part of a ship there is, or to know a ship of parts by her measures

`shipRecipe` of `geometry/ships/ship-recipe.js`. The recipe of parts behind a row of a ship's numbers, and the numbers behind a recipe. A ship is built from parts, as a cart is; but most ships are the same parts in other measures, and a row of numbers (`SHIP_PRESETS`) can be sent to a worker, which a recipe cannot. What floats, moors, rows and mans a ship asks for her numbers: they are read from a recipe here, so that it need tell nothing twice. Worker-safe.

```js
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { numbersOf, shipRecipe } from 'roamwright/geometry/ships/ship-recipe.js';

const cog = shipRecipe(SHIP_PRESETS.cog);
numbersOf({ recipe: { ...cog, hull: { ...cog.hull, wide: 5 } } }).beam; // 2.5, half her breadth
```

**Gives back:** The recipe, as `assemble` (geometry/builder/assemble.js) takes it.

## To stop a visitor at the walls and pillars of a building and let them up its steps

`standingGround` of `geometry/ground/standing-ground.js`. What a visitor bumps into and what they stand on, gathered from the joints of a whole: a part of a building gives back a joint for each block that stops a walker (`solids`) and for each level that carries one (`treads`), and a world hands them to its own colliders. A part touches no collider itself.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standingGround } from 'roamwright/geometry/ground/standing-ground.js';
import { doorSteps } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const steps = doorSteps(houses.site(houses.kitNew()), { count: 5 });
for (const { x, y, z, halfWide, halfDeep } of standingGround(steps).treads) console.log(x, y, z, halfWide, halfDeep); // to the world's floors
```

**Gives back:** In the order they were built.

## Water that takes the light of the hour, the rain and the wind

`lightInWater` of `rendering/water/water-light.js`. The day on a land's waters, once a frame: the sun and the sky they mirror, the rain and the gusts on them, and the light within them.

```js
import { lightInWater, lightWaters } from 'roamwright/rendering/water/water-light.js';

const within = lightInWater(0, 0.3); // by night, under a moon that gives open ground 0.3 of a clear noon's light
const eachFrame = (waters, light) => lightWaters(waters, { ...light, within });
```
