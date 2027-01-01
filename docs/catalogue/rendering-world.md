---
title: rendering/world
---

# rendering/world

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/world/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A campus, a quarter or a harbour full of life: people out of doors and in the houses, those who work there, beasts and a bus

`createPlaceLife` of `rendering/world/place-life.js` ([Groups and places](place.md)). All the life of a place in one: who comes, stays and goes out of doors, who is in its houses, who works there, its cats and dogs, and the buses of a line that people get on and off. Each part is told by itself and may be left out.

```js
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createPlaceLife } from 'roamwright/rendering/world/place-life.js';

const life = createPlaceLife({
  ...{ hour: 10, crowds: { looks: STUDENT_LOOKS } },
  outdoors: groundAt => [{ // options of `createPlacePeople`, a part of the place each
    ...{ count: 30, ways: [{ line: [[-20, 0], [20, 0]] }], heightAt: groundAt },
    doors: [{ x: -20, z: 0, yaw: 1.6 }, { x: 20, z: 0, yaw: -1.6 }],
  }],
  posts: [{ posts: [{ look: 'gardener', spots: [[3, 4, 0], [5, 6, 1]], at: { rake: 1 } }] }],
});
const { people } = life; // of `createWorld`; its `build` calls `life.show(world, glass)`, its `onFrame` `life.update(world.camera, seconds)`
```

**Gives back:** `people` for that of `createWorld`; `sounds({ strikes, levels })` for `life` of `createWorldSound` after the movers have been made. Give it the land's fountain strikes and a multiplier for voices by house name. `show` once its world is there, with what its windows share: `line` is what `startLine` gave, whose `traffic` `createLineRoad` draws; `update` once a frame, with whether lamps are lit. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## A few houses set down where I say, built and lit

`standHomes` of `rendering/world/world-homes.js` ([Groups and places](place.md)). The houses of a small world, drawn: planned homes (`planHomes`) built by the house kit of weathered stuffs (`createBuildingStuffs`), put together by where they stand so that those out of sight are not drawn, with windows that light up at dusk, and the sails and vanes of those that have some turning in the wind.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { planHomes } from 'roamwright/geometry/towns/home-rows.js';
import { standHomes } from 'roamwright/rendering/world/world-homes.js';

const homes = planHomes({ houses: [{ x: 0, z: 0, w: 12, d: 10, form: 'gable' }], ground: groundAt });
const { light } = standHomes({ parent: scene, homes });
light(1); // night: the windows glow
```

**Gives back:** `meshes`, `light`, `update`.

## A frame drawn through its passes, with mirrors and far shadows before it and names over it

`createFramePicture` of `rendering/world/frame-picture.js` ([A world](world.md)). One frame of a world on the screen: what stands is placed, mirrors and far shadows are drawn, then the scene through its passes, and the names over it. In the hidden frames of an arrival only the one heavy pass whose turn it is.

```js
import { createFramePicture } from 'roamwright/rendering/world/frame-picture.js';

const draw = createFramePicture({
  renderer,
  scene,
  camera,
  post: { on: false }, // or createPostProcessing's
  page: { elapsed: 0, arrivalFrame: -1 },
  before: [() => scene.updateMatrixWorld()],
});
draw(1 / 60);
```

**Gives back:** Draws a frame, told the seconds since the last.

## A giant shape seen for a moment in a storm of dust, with the ground cracking and glowing before it

`createStormShape` of `rendering/world/storm-shape.js` ([Wholes](whole.md)). A vast shape that comes for a few breaths out of a storm of dust, more felt than seen, while the ground before it splits in cracks that glow as they run and then go dark: a god dragged into the world, a giant behind the weather. The cracks (`rendering/land/ground-cracks.js`), the curtains of dust (`rendering/sky/curtain-sheets.js`) and the air over the shape (`rendering/sky/storm-silhouette.js`) are drawn by their own modules; this one says when each of them shows.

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

## A harbour full of ships, boats along a shore, ferries that cross and coasters that pass

`raiseShips` of `rendering/world/world-harbour.js` ([Groups and places](place.md)). The ships of a world's harbour from rows of data: those at anchor, those that lie beside one another with their bows to a shore, and those under way on courses of their own, with people aboard where they are told. It moors them, raises them on the world's workers and moves them.

```js
import { raiseShips } from 'roamwright/rendering/world/world-harbour.js';

const sail = await raiseShips({
  world, // what `createWorld` gives `build`
  shoreAt: (x, z) => 100 - z, // metres from the water's edge, less than 0 out on it
  out: () => 400,
  moored: [['threeMaster', 20, 180, 1.2]],
  rows: [{ ship: 'waterSkiff', span: [-80, 80], every: 9, off: 4, isNorth: true }],
  courses: [{ ship: 'lateenCoaster', speed: 1.6, line: [[-300, 260], [300, 260], [0, 340]], count: 2 }],
});
sail(seconds); // each frame
```

**Gives back:** What moves them, once a frame, told how long the world has stood. **Shown by:** [istanbul-1580/harbour.js](../../examples/istanbul-1580/harbour.js).

## A key that takes the visitor out of a building

`createWayOut` of `rendering/world/way-out.js` ([Groups and places](place.md)). The way out of the buildings of a world one walks into: which of them the visitor is in, by which door they came, and where they stand once they have left it at a key, before that door with the house behind them.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { createWayOut } from 'roamwright/rendering/world/way-out.js';

const school = {
  name: 'School',
  at: [0, 0],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
};
const out = createWayOut([{ plan: school, building: readBuilding(school) }]);
out.follow([6, 0, 7]); // each frame: where the visitor's feet are
out.isIn(); // true
out.spot().z > 8; // true: out of doors, before the door
```

**Gives back:** `home` is the plan of the house they are in, null for one out of doors; `spot` is the place to stand at, `y` at its sill or on the court steps below, and the way one looks there, away from the house; null for a visitor who is in none.

## A land of kilometres whose far roads are laid finely only where somebody comes near

`createLandNearby` of `rendering/world/land-nearby.js` ([Groups and places](place.md)). The parts of a large land that are laid finely as somebody comes near: until then its roads lie there plainly, in their own colours, so that nobody ever sees bare air where the ground should be. What is nearest, and what one makes for, comes first; what one has left far behind lies plainly again, and its fine form is let go of.

```js
import { layCountry } from 'roamwright/geometry/ground/laid-country.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createLandNearby } from 'roamwright/rendering/world/land-nearby.js';

const country = layCountry({ rect: { x0: -40, z0: -40, x1: 40, z1: 40 }, base: { surface: 'grass', colour: 0x586046 } }),
  fine = new Map(),
  show = (faces, tile) => void (scene.add(fine.set(tile, cityMesh(faces)).get(tile)), (plain[tile].visible = false)),
  take = tile => void (fine.get(tile).removeFromParent(), (plain[tile].visible = true)); // what lies there plainly
const nearby = createLandNearby({ country, show, take, reach: 900 }); // with `builders: world.workers` the page itself does nothing
nearby.follow(1 / 60, camera.position); // once a frame
await nearby.laidBefore({ x: 1010, z: -1662 }); // before somebody is set down there
```

**Gives back:** `laidBefore` gives null where all lies already; `foresee` has the workers begin with a place one may be set down at soon; `settled`: when what was near at first lies; `waiting`: the numbers of those that still lie plainly. **Ends:** `dispose()`.

## A lit square of a city of today with its people, cars, things and screens, by one call

`standCitySquare` of `rendering/world/city-square.js` ([A world](world.md)). Sets a square of a city of today into a world of `createWorld`, as one call from its `build`: its quarter (`standCityQuarter`), what stands and lies about in it, posts with signals at its crossings, steps to sit on, screens that light it, steam, the city as far as one sees, and all who walk and drive. The place brings rows and numbers; every part may be left out.

```js
import { createWorld } from 'roamwright';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { standCitySquare } from 'roamwright/rendering/world/city-square.js';

const { plan, houses } = planQuarter({ seed: 7 });
let square = null;
await createWorld({
  name: 'The square',
  build: world => void (square = standCitySquare({ world, plan, houses, things: [{ kind: 'bin', x: 4, z: 9 }], sirens: [[90, 3, -30]] })),
  onFrame: dt => square?.update(dt),
});
```

**Gives back:** `sound` lets its streets be heard, as `also` of `createWorldSound`; `update` once a frame with its seconds; true once all in reach stands and walks. **Shown by:** [times-square/world.js](../../examples/times-square/world.js).

## A loading bar that moves with the time a world really takes

`createWorldProgress` of `rendering/world/world-progress.js` ([Parts](part.md)). How far a world is while it is made: its steps in their words on the loading bar, the bar as full as the time they really take and never at a stand while one of them runs, and how long each took. A device that is slower than thought is seen to be so by its first steps. The times are kept in the browser, so that the next visit's bar goes by those of this device.

```js
import { createWorldProgress } from 'roamwright/rendering/world/world-progress.js';

const progress = createWorldProgress({ steps: ['land', 'build', 'settling'], words: { land: 'Laying the land', build: 'Building the place' } });
progress.show({ show: (step, steps, text, { full, until }) => console.log(`${step} of ${steps}, ${text}: ${full} to ${until}`) });
progress.tell();
```

**Gives back:** `show(bar)`: where it is told, as `createLoadingBar` makes one; `begin(step)`, a promise; `tell(text)`: other words for the step it is at; `clock(step)`: the time goes to that one from here; `everyOne(parts)`: waits for them all, by name; `raised(parts)`: how much stands of what the world goes on raising, by the words for each, 0 to 1 or `{ all, inSight }`, true once all does; `isRaising()`: whether what is in sight is still waited for, as it is while more of it comes; `end()`: all stands, and the bar is full; `took`: the times.

## A page with map, search, settings and controls, all at once

`createWorldPage` of `rendering/world/world-page.js` ([A page](page.md)). What stands on the page of a world: the edges of the view (`world-edges.js`: the column of buttons, the compass, the name of the place, the quality, the numbers), its map, its search, its settings and its controls, each the engine's own unless its author says otherwise, all shut until the visitor is in.

```js
import { createWorldPage } from 'roamwright/rendering/world/world-page.js';

const page = createWorldPage({ name: 'The valley', camera, places, roads, homes, spaces, visitor, land, sky, quality });
page.show(); // the visitor is in
page.update(1 / 60, sky.env.day); // each frame, and how light the day is
```

**Gives back:** `element`, hidden until `show()`; `edges`, what stands round the view (`joinWorldEdges`), with `at(id)`, which finds a part of it; `keys`, all that are told, line by line; `map`, `search`, `settings`, `controls`, `guide` and `buttons`, the column, null where there is none; `mouseFreed()` for a mouse the browser gave back, which counts as Esc; `press(event)`, which says whether a key was the page's; `readOut(reading)` for the frame loop's `onReadout`; `update(seconds)`; `dispose()`. **Ends:** `dispose()`.

## A page's textures painted by its workers while it starts

`createWorldTextures` of `rendering/world/world-textures.js` ([A world](world.md)). All the textures a page paints as it starts, made by its workers in one go: the world's own fills, the skins' grain and lines, and the plants' leaves and barks. Each is empty until its pixels come, and the first frame waits for those asked for by then.

```js
import { createWorldTextures } from 'roamwright/rendering/world/world-textures.js';

const paints = { stone: () => new Uint8Array(256 * 256 * 4).fill(180) }, // the world's own fills by name
  textures = createWorldTextures({ workers: pool, definitions: { stone: { size: 256 } }, fillPixels: name => paints[name]() }),
  stone = textures.filledTexture('stone'); // as the materials are made
textures.fillTextures(); // the workers begin
await textures.texturesFilled(); // before the first frame
```

**Gives back:** `filledTexture(name, options)` is a texture the first frame waits for and `filledLater(name, options)` one that is only needed later; `fillTextures()` sends what was asked for so far to the workers, and all that follows at once; `texturesFilled()` is kept when everything asked for so far has its pixels.

## A park, a wood or an orchard inside an outline, or trees among a far town's houses

`standGroves` of `rendering/world/world-groves.js` ([Groups and places](place.md)). Woods, parks and orchards by their outlines, each of its own kinds and as thick as asked: a palace's garden, the cypresses among a city's roofs, an orchard behind a village. Each is a stand of trees of its own (`standWorldTrees`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { standGroves } from 'roamwright/rendering/world/world-groves.js';

const groves = standGroves({
  parent: worldGroup, camera, groundAt,
  groves: [
    { points: [[100, 100], [400, 120], [300, 380]], count: 300, kinds: ['cypress', 'broadleaf'], clear: [[250, 200, 30]] },
    { points: [[-400, 0], [-200, 0], [-200, 200], [-400, 200]], count: 120, kinds: ['fruitTree'] },
  ],
});
groves.update(seconds); // each frame
```

**Gives back:** `update`, once a frame; `follow`, for `world.followLevel`, takes a level of quality; `ready`, with how many stand; `places`, where. **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## A scene of thousands of things that stand still

`settlePlaces` of `rendering/world/settled-places.js` ([A world](world.md)). Brings the places of a scene up to date where something has moved, and goes past what stands still. Three.js works the place of every object out anew for every picture, and with a mirror there are two pictures a frame, while of the thousands of things in a town a few dozen move. Nothing else changes: an object is moved, turned, sized and hung under another as ever, or has its `matrix` written by hand (`matrixAutoUpdate = false`). One that has an `updateMatrixWorld` of its own is left to it, with all it holds. `createWorld` has it for its scene.

```js
import { settlePlaces } from 'roamwright/rendering/world/settled-places.js';

settlePlaces(scene); // from now on, whenever it is drawn
```

**Gives back:** Gives three.js's own back. **Costs:** ten or sixteen numbers kept of each object and compared for each picture

## A sky with its day and night, clouds, haze, wind and rain in one call

`createWorldSky` of `rendering/world/world-sky.js` ([A world](world.md)). The whole sky of a world as one part: sun, moon and stars, drifting clouds, the haze over the land, wind, weather and the rain it brings, all by one clock. Made of `createDayCycle`, `createSky`, `createCloudDome`, `installHeightHaze`, `createWeather` and `createRainStreaks`, each of which can be had by itself.

```js
import { createWorldSky } from 'roamwright/rendering/world/world-sky.js';

const sky = createWorldSky({ scene, camera, renderer, space: spaces.worldSpace, hour: 17 });
await sky.ready; // the clouds have their tiles
sky.update(1 / 60); // each frame
sky.setHour(23); // the visitor asks for the night
```

**Gives back:** `env`, the sky's state (`createDayCycle`), with `sun`, `hemi`, `wind` and `skyMask`; `update(seconds)`, once a drawn frame; `getHour()` and `setHour(hour)`, `turnTo(hour)`, which lets the sky run there; `isPassing()` and `letPass(passes)`; `setClouds(level)`, `holdRain(rain)`, which lets it rain so hard (0 to 1) at once, or keeps it dry with 0, until it is given null; `setRain(density)`, how thickly rain is drawn; `skyPicture(width)`, the sky as it is now in one picture, for what mirrors it by itself (`createSkyPMREM`), and `lightOfSky()`, how strongly it lights the scene; `ready`, a promise kept when the clouds can be drawn; `cycle`, all `createDayCycle` gave; `dispose()`. **Ends:** `dispose()`.

## A sky, a storm on the horizon, a bank of cloud or a gateway of a realm unlike the land

`createRealmAir` of `rendering/world/realm-air.js` ([Groups and places](place.md)). What stands in the air of a place that is not of this world: a sky of strange stars, a ring of storm or fire on every horizon, a heavy bank of cloud, the veil of mist in a gateway. Each is the engine's own (`star-sphere`, `storm-wall`, `cloud-bank`, `portal-veil`), bound once to a world's camera, clock and light, so that a place says only what is its own.

```js
import { PerspectiveCamera } from 'three';
import { createRealmAir } from 'roamwright/rendering/world/realm-air.js';

const air = createRealmAir({ camera: new PerspectiveCamera(), clock: () => seconds, day: () => 1, light: () => 1 }),
  stars = air.strangeSky(worldGroup, { stars: 400 }),
  veil = air.gatewayVeil(worldGroup, { x: 0, y: 0, z: -8, yaw: 0 });
stars();
veil();
```

## A small world of its own: a square of ground, the land that runs on round it to the horizon, and its waters

`createCountryside` of `rendering/world/countryside.js` ([Groups and places](place.md)). The open country of a place that is a small world of its own, far from any other: its square of ground, the land that runs on round it into the haze, finer ground where a small thing needs it, and its waters.

```js
import { Group, MeshStandardMaterial } from 'three';
import { createCountryside } from 'roamwright/rendering/world/countryside.js';

const island = new Group(),
  sand = new MeshStandardMaterial({ vertexColors: true }),
  country = createCountryside({ ground: sand, water: () => material });
country.ground(island, { x: 0, z: 0, size: 160, cells: 32, heightAt: groundAt, tint: () => [170, 150, 110], reach: 2000 });
country.sea(island, { x: 0, z: -900, width: 1800, depth: 900, y: 0.4 });
```

## A title that tells how the world is made and goes over into it

`createWorldTitle` of `rendering/world/world-title.js` ([A page](page.md)). The title of a world that `createWorld` makes: the one its page opened on (`openTitle`), or one laid now. It tells step by step on its bar how the world is made, over its drawn background, and fades over the first finished picture by itself, or waits for the visitor to come in.

```js
import { createWorldTitle } from 'roamwright/rendering/world/world-title.js';

const title = createWorldTitle({ name: 'Haven', sub: 'A small town by the water', enter: 'Enter', go: async bar => bar.show(1, 1, 'Raising the houses') });
title.isOpen(); // true until the world stands
title.joinSearch(null); // there is none here; given that of `createWorldSearch` its button opens it over the title, and what is found there is gone to as the visitor comes in
```

**Gives back:** As `createTitleWays` gives it, and `tellKeys(rows)`, which puts the rows of the page's corner on it once the world knows them all; `joinSearch(search)`, which gives its search button the world's search (`createWorldSearch`), or takes the button away where there is none: pressed earlier it waits for it, and the title stays as long as the search is open; `over()`, for that search's own `over`.

## A town of a thousand kerbs that one walks through without a hitch

`createEdgesAhead` of `rendering/world/edges-ahead.js` ([Groups and places](place.md)). The kerbs and edges of a laid land worked out before somebody treads there. A height on the ground is asked for wherever one stands, and the first who asks near a square has all its stones laid: tens of milliseconds, which no frame has. Here they are laid one stretch after another in what a frame has to spare, the nearest first, round the visitor and where they go.

```js
import { createEdgesAhead } from 'roamwright/rendering/world/edges-ahead.js';

const edges = createEdgesAhead({ edgesAhead: (x, z) => false }); // as `layCountry` and `layGround` have it: whether there was anything to lay
edges.follow(1 / 60, camera.position); // once a frame
```

**Gives back:** `follow`.

## A town of many buildings that stops walkers, hides what is behind it and is drawn a square at a time

`createTownSite` of `rendering/world/town-site.js` ([A world](world.md)). Where a world is built upon: gives every part of a town its site by its place, gathers what is built in squares of the plan that are drawn or left out as one, keeps what stops a walker and what hides the view, and hands it all to the world. What the first picture does not show can be built after it, a step at a time.

```js
import * as THREE from 'three';
import { cargoLot } from 'roamwright/geometry/towns/cargo-lot.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { createTownSite } from 'roamwright/rendering/world/town-site.js';
import { createWorld } from 'roamwright/rendering/world/world.js';
import { overFrames } from 'roamwright/runtime/frames/in-steps.js';

let goods;
await createWorld({
  name: 'The storehouse',
  houses: false,
  build(world) {
    const site = createTownSite(world, { seed: 4 });
    const at = (x, z) => new THREE.Matrix4().makeTranslation(x, site.ground(x, z), z);
    site.stand(oldTownHouse(site.siteAt(4, -9), { at: at(4, -9) }));
    site.done();
    const lots = [{ x: 12, z: -9, of: 'crates' }];
    goods = site.later(lots, ({ x, z, of }) => cargoLot(site.siteAt(x, z), { at: at(x, z), of }));
  },
});
await overFrames(goods); // the first picture need not wait for the cargo
```

**Gives back:** `siteAt`, the kit's site for a part there; `stand`, keeps what a part tells it stands on, including its exact roof and chimney where it gives `stands` for `addHouses`, and its sheds where it gives `roofs`; `standDrawn`, the same of what is great or has domes and arches: `build` is given the site for that place, and what it draws there stops who flies and carries who lands, face by face; `stop`, more of the kind, `{ x, z, halfWide, halfDeep, turn, round, y, high }`; `done` hands over all there is since the last time; `later`, the steps of building more, for `overFrames`. **Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A valley, an island or a land of your own height function, with its roads

`createWorldLand` of `rendering/world/world-land.js` ([Groups and places](place.md)). The land of a small world in one call: its ground, the roads that lie on it, and a sea if it has one. Without a word about it, a green valley: hills round a level middle as wide as what stands there. Its ground is natural (`createNaturalGround`): a `country`, `areas` that are wet, dry, stony or worn, and `ways` that feet have trodden; it lies bare round what is built and along the roads, and `growGrass` plants it.

```js
import { createWorldLand } from 'roamwright/rendering/world/world-land.js';

const land = createWorldLand({ parent: worldGroup, roads: [{ line: [[-50, 0], [50, 0]], width: 6 }], seed: 7 });
const y = land.groundAt(12, -4); // the height people, houses and the visitor stand at
```

**Gives back:** `groundAt` reads the ground as it is drawn; `cover()` is what lies on it (`createNaturalCover`), null where it is painted by hand; `settle`, once what is built there is known, lays that ground bare and paints it all; `update`, once a frame, moves the sea.

## A whole world from its data, in one call

`createWorld` of `rendering/world/world.js` ([A page](page.md)). A whole world in one call: from the data of a place its land, houses, trees and people, a sky with day, night and weather, the picture, someone to walk and fly there, sound, films, the page round it, and what keeps it fast (work on workers, a quality that fits the device, programs made ready before they are seen, frames that rest while nobody looks).

```js
import { createWorld } from 'roamwright/rendering/world/world.js';

const world = await createWorld({
  name: 'The valley',
  seed: 7,
  roads: [{ name: 'The street', line: [[-50, 0], [50, 0]] }],
  houses: 10,
  people: 20,
});
world.sky.setHour(21);
```

**Gives back:** Once the world stands, whether the visitor is in or not: `renderer`, `scene`, `camera`, `worldGroup`, `canvas`, `kinds` as it was given, `spaces`, `homes`, each part by its name (null where there is none), `page`, `ground(x, z)`, `tellRaised(parts)`, `comers` (`createWorldComers`: what is held only while somebody is near it), `readyBefore(at)`, a promise of all that is made only near the visitor made round a place before they are set down there, null where it is, `comeTo(at)`, the same with a bar over the page if it takes longer than a moment (resolves to false when superseded), `followLevel(parts, told, crowds)` and `crowdsAbout()` (`createWorldLevels`), `farLand`, for a `build` that adds a `createFarCountry` to set: a visit to a place with a `sight` waits for that country, as does its name, `free`, what is kept free of people as it opens (`keptBefore`), `nearby`, who walks near the lens, `took`, how many milliseconds each step of making it lasted (your own `build` and the `waiting` for textures and workers among them), `waitNear({ x, z, radius, ready, group })` to hold arrivals beside a landmark until it can be drawn (`createWorldArrivals`), `breathe()`, to be awaited between the steps of long work (`createBreather`), `opensWith(promise)`, for a `build` that has something made meanwhile which the first picture shall wait for, `loop` and `dispose()`. **Ends:** `dispose()`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

**Made of:**

- `rendering/world/open-ground.js`: Where the trees and the grass of a whole world may stand (world.js).
- `rendering/world/world-contract.js`: What a ready tool finds a whole world by (`npx roamwright tool`, world.js): its page's `ROAMWRIGHT`.
- `rendering/world/world-data.js`: The data of a whole world as its author writes it (world.js): what is left out filled in, and what is wrong told in one line.
- `rendering/world/world-machines.js`: The machines of a world: `createMachines` (machines.js), fetched only by a world that has some.
- `rendering/world/world-steps.js`: What the parts of `createWorld` do in each frame, in order, as rows for `createWorldLoop`: the visitor or the film, the sky, the land, what the wind and the hour move and light, the people, the page and the sound.

## A world whose ground is a square, a campus, a park or streets, with levels, steps and pools

`createLaidLand` of `rendering/world/laid-land.js` ([Groups and places](place.md)). The land of a world laid out in areas (`layGround`): a square, a campus, a park or a town's streets, with its levels, its steps and its basins, in place of the green valley a world has of itself.

```js
import { createWorld } from 'roamwright/rendering/world/world.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';

await createWorld({
  name: 'The square',
  land: given =>
    createLaidLand({
      ...given,
      size: 192,
      heightAt: (x, z) => z * 0.02,
      areas: [{ points: [[-20, -20], [-20, 20], [20, 20], [20, -20]], y: 0, surface: 'setts', colour: 0x9a948a, edge: { width: 0.3 } }],
    }),
});
```

**Gives back:** What `createWorldLand` gives, and `solids`, the steps' rails for `spaces.addSolids`; `strikes`, where the fountains fall, for their sound; `pools`, its basins as `basinArea` gives them, for `createBasinMirror`; `bareAt` and `map.ground` sample the surface without raised rims for the relief and plants; `farther`: when what of `round.later` was near the visitor at first lies finely; `laidBefore`: lays it finely round a place before somebody is set down there, null where it lies so already; `foresee` has the workers begin with a place somebody may go to in a moment; `update` needs their `eye` and the `seconds` since the last frame for it. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## A world whose steps of quality can be measured

`createWorldTable` of `rendering/world/world-table.js` ([A world](world.md)). What `tools/quality-table.cjs` asks of a world of `createWorld`: the steps of its quality, how to draw with any of them, who is near, and what the page holds in memory. A tool fetches it; a visitor never does.

```js
import { createWorldTable } from 'roamwright/rendering/world/world-table.js';

const { qualitySteps, memory } = createWorldTable(world);
const { steps, start, use } = qualitySteps();
use({ ...start, shadow: 0 }); // the sun's shadows whole, from the next frame on
memory().textures; // bytes
```

**Gives back:** `qualitySteps`: `steps`, `start`, `full`, `use(place, share)`, `people()` and `busy()`, as the head of `tools/quality-table.cjs` says of them; `memory`: bytes, as `estimateMemory` reckons them.

## A world's page on a phone, held either way

`standOnStage` of `rendering/world/world-stage.js` ([A page](page.md)). The page a world has to itself, on any device: turned on its side on a phone that is held upright, clear of its notch, filling the screen when asked, and marked for the style with what it is worked by. The sizes and the pointers of a turned page are told by its view.

```js
import { standOnStage } from 'roamwright/rendering/world/world-stage.js';
import { readDevice } from 'roamwright/runtime/device/device.js';

const stage = standOnStage({ device: readDevice(), onResize: () => console.log('draw it in another size') });
console.log(stage.view.width(), stage.view.height()); // as the visitor sees it, however the phone is held
```

**Gives back:** `view`, `frame`, `dispose`. **Ends:** `dispose()`.

## A world's slow work done by workers

`createWorldWorkers` of `rendering/world/world-workers.js` ([A world](world.md)). The workers of a world made with `createWorld`: people's bodies and the clouds' tiles come from them, and the page draws on meanwhile.

```js
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';
import { createWorldWorkers } from 'roamwright/rendering/world/world-workers.js';
import { createBodyOrders } from 'roamwright/runtime/workers/figure-orders.js';

const workers = await createWorldWorkers();
createCrowdSystem({ scene, camera, orderCrowdLook: createBodyOrders(workers).orderCrowdLook });
```

**Gives back:** The pool of `createPool`, whose `pooled()` says whether there are workers. **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## A world's workers do work of its own besides

`worldJobs` of `rendering/world/world-jobs.js` ([A world](world.md)). What the workers of a world do: people's bodies, the tiles of the clouds and of what is built, the cover of the ground, the pictures of trees seen from afar, the light in rooms. A world that has more for them to do writes a worker of its own round these, and names it to `createWorldWorkers`.

```js
// the world's own worker
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';

attachWorker({ port: self, jobs: { ...worldJobs(), 'my town': ({ seed }) => ({ seed }) } });
```

**Gives back:** The jobs by name, for `attachWorker`. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Buildings of a world that one walks into

`standWorldPremises` of `rendering/world/world-premises.js` ([Groups and places](place.md)). The buildings of a world that are walked into, in that world's own light: its sky by the hour in their panes and their rooms, its visitor at their doors.

```js
import { createWorld } from 'roamwright/rendering/world/world.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';

const school = {
  name: 'School',
  at: [0, 0],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
};
let premises;
await createWorld({
  name: 'The square',
  build: world => (premises = standWorldPremises(world, { plans: [school] })),
  onFrame: seconds => premises?.update(seconds),
});
```

**Gives back:** `ready` once their outsides stand, which workers make and the world's title waits for; `update` once a frame, with whoever else may come to a door (`{ x, y, z, vx, vz, radius }`, `y` at their feet); `floor` is the floor the visitor stands on, null out of doors, for the world's map. `home` gives the plan around the visitor or a fixed camera, null outside. `furnished` tells a plan with `peopleAtDoors` when its first rooms are ready for their occupants. For the map use `map: { sheet: { floor: () => premises?.floor() } }`; `isIn` says whether the visitor is in one of them, and `leave` sets them before the door they came in by, and says whether there was any to leave; `doorOf` is the main door (one of `doorsOut`) of the house a place of the world is, null for one that is none of them, and `isOf` whether the visitor is in that house just now: Esc and the button of the world's page ask for it, for the world keeps this as `world.premises`. Whoever comes out, by a door or by `leave`, goes on in flight close over the ground, in a world whose visitor can fly. **Ends:** `dispose()`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Doors one can enter by, told from the others by light

`createDoorLights` of `rendering/world/door-lights.js` ([Parts](part.md)). The doors one can go in by, told by light: a warm glow along the case of the leaves that open and on the ground before it, and one pillar of light for each building at its main door, which is seen from afar and from the air. Close by both are faint, so that the door is a door. A building with no light on it is not entered.

```js
import * as THREE from 'three';
import { createDoorLights } from 'roamwright/rendering/world/door-lights.js';

const lights = createDoorLights({
  parent: new THREE.Group(),
  camera: new THREE.PerspectiveCamera(),
  doors: [{ x: 4, y: 0, z: 8, nx: 0, nz: 1, wide: 1.8, high: 2.3, isMain: true }],
});
lights.update(1 / 60, { night: 0 }); // each frame
```

**Gives back:** `night` is 0 by day and 1 by night; not shown, as to one who is indoors, there is no light at all. **Ends:** `dispose()`.

## Films: the camera flies its own way while lines are read

`createWorldFilms` of `rendering/world/world-films.js` ([A page](page.md)). Short films in a world: the camera flies a way of its own round a place while a few lines are read, between two dark curtains, and the visitor is then where they were. A film is data: rows for the camera and rows for the lines, and in one with people who act, who they are (`cast`), what they do (`steps`) and what they handle (`things`), all as `createFilmStage` (`rendering/films/film-stage.js`) takes it.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createWorldFilms } from 'roamwright/rendering/world/world-films.js';

const films = createWorldFilms({
  camera,
  groundAt,
  films: [
    {
      name: 'Morning in the street',
      x: 0,
      z: 0,
      camera: [[0, -60, 14, 20, 0, 3, 0], [9, 40, 6, 12, 0, 3, 0]],
      lines: [[1, 8, 'The street wakes before the hills do.']],
    },
  ],
});
films.play('Morning in the street');
films.update(1 / 60); // each frame, after the visitor's
```

**Gives back:** `ready` is kept once the stage of those with a cast stands; `play` resolves when the film is over; `update` moves the camera and answers whether a film has it. **Ends:** `dispose()`.

## Glow, soft shadows in the corners and an eye that grows used to the dark

`createWorldPicture` of `rendering/world/world-picture.js` ([A world](world.md)). The picture of a world, from the drawn scene to the screen: contact shadows, bloom, shafts of sunlight, an eye that grows used to the dark, edges smoothed over time and the grade, with the figures a sky gives them each frame. It is `createPostProcessing` set up for a land under an open sky.

```js
import * as THREE from 'three';
import { createWorldPicture } from 'roamwright/rendering/world/world-picture.js';

const picture = createWorldPicture({ renderer, scene, camera, fxScene: new THREE.Scene(), sky });
```

**Gives back:** `use(preset, pixelRatio)` turns the passes on as a quality preset says (`post`, `samples`, `taa`, `contact`); `size(width, height, pixelRatio)`; `draw(seconds)`; `shade(share)`, how strongly corners darken from now on: 1, and less in a room whose own light is dimmer in its corners already; `materials()`, for warming; `post`, whose `scale` is the share of the screen's side the scene is drawn at; `pipeline`, all that `createPostProcessing` gave; `memory()`, the bytes the page holds, as `estimateMemory` reckons them; `dispose()`. **Ends:** `dispose()`.

## Goats on a slope, a pack mule by a market, street dogs and cats, all in a world told by its data

`bringHerds` of `rendering/world/world-herds.js` ([A world](world.md)). The beasts of a world told by rows: herds that graze about a place, and dogs and cats that go about among its people. What it gives is the `bring` of the world's people, for a crowd draws only who is in it when it is raised.

```js
import { bringHerds } from 'roamwright/rendering/world/world-herds.js';

const people = {
  count: 20,
  bring: bringHerds({ herds: [{ kind: 'goat', x: -34, z: -92, radius: 16, count: 11 }], strays: [{ about: [0, 20], reach: 90, dog: 6, cat: 7 }], seed: 4 }),
};
```

**Gives back:** For `people.bring` of `createWorld`. **Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js).

## Keep a visitor at the previous view until the new one can be drawn

`createWorldArrivals` of `rendering/world/world-arrivals.js` ([A world](world.md)). Prepare what a visitor will see on arrival. A jump waits for the ground and nearby rooms. A lookout also needs the distant land and its materials.

```js
import * as THREE from 'three';
import { createWorldArrivals } from 'roamwright/rendering/world/world-arrivals.js';

const world = { comers: { readyBefore: () => null, foresee: () => {} } };
const arrivals = createWorldArrivals(world, { places: [], isOpening: () => false });
arrivals.waitNear({ x: 0, z: 0, radius: 90, ready: Promise.resolve(), group: new THREE.Group() });
arrivals.foresee({ x: 3, y: 2, z: 8 });
await arrivals.readyBefore({ x: 3, y: 2, z: 8 });
```

**Gives back:** `foresee(at)` starts work in advance. `first()` and `readyBefore(at)` give a promise or null when ready. In a world's build, `world.waitNear({ x, z, radius, ready, group })` holds arrivals within that many metres until a landmark's construction promise resolves and the materials in its group are linked. Other arrivals go on as usual.

## No shader is made in the middle of a world's first picture

`createWorldWarmup` of `rendering/world/world-warmup.js` ([Parts](part.md)). All that a world's first picture is drawn with, linked before it is drawn: what stands in the scene, its shadows, the passes over the picture, the mask its shafts of light are cast from and the names over it. `createWorld` asks for it twice: as soon as all is built, while textures and trees are still on their way from the workers, and again when they are there; what is linked by then costs nothing the second time.

```js
import * as THREE from 'three';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';
import { createWorldWarmup } from 'roamwright/rendering/world/world-warmup.js';

const options = { renderer, scene, camera, make: createShaderWarmup };
const plain = createWorldWarmup(options);
await plain.all(); // a landscape drawn straight to the screen
plain.dispose();
const lit = createWorldWarmup({ ...options, picture }); // a street with shafts of light and names over the shops
await lit.all();
const shop = new THREE.Mesh(geometry, material); // a single object added to the scene later
scene.add(shop);
await lit.link(shop);
lit.dispose();
```

**Gives back:** `link` has the programs of some things linked, with their shadows; `all` those of everything there is. Both promise when the card has done so. `levels` makes a function that prepares a new quality level with the same compiler. **Ends:** `dispose()`.

## One list of all that a world names, for its map, its search and its addresses

`knownPlaces` of `rendering/world/world-places.js` ([A world](world.md)). The places a world names, read from what its author wrote: its `places`, its named roads, the streets it writes names along, and what its search finds besides. The map, the search and the addresses are made of the same rows. Worker-safe.

```js
import { knownPlaces } from 'roamwright/rendering/world/world-places.js';

const road = { name: 'Mill lane', line: [[-50, 0], [50, 0]] };
knownPlaces({ places: [{ name: 'The old mill', x: 40, z: -12 }], roads: [road] }).map(({ name, x }) => [name, x]); // [['The old mill', 40], ['Mill lane', 0]]
```

## People about a place in clothes of another time, told piece by piece

`dressedPeople` of `rendering/world/dressed-people.js` ([Groups and places](place.md)). The people of a small world in clothes a world tells itself, piece by piece: rows of looks (`TodayLook`, geometry/people/looks-today.js) with what they wear, what is on their heads and in their hands, of any time and any people. Their clothes are drawn by how they are sewn, and the few nearest the eye get a face of their own. It is given to a world as the maker of its crowds; the worker of that world does `todayJobs()` beside `worldJobs()`.

```js
import { CROWD_DYE } from 'roamwright/geometry/people/crowd-weld.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';

const looks = [
  { name: 'porter', does: ['walk', 'wait'], wears: [{ cut: 'hose', colour: 0x5a5148 }, { cut: 'tunic', colour: CROWD_DYE }], has: [['skullcap', 0x7d1f1b]] },
  { name: 'merchant', does: ['walk', 'talk'], wears: [{ cut: 'robe', colour: CROWD_DYE }], has: [['turban', 0xe4ddcc]] },
];
const people = { list: [{ x: 4, z: 7, look: 'merchant' }], createCrowds: dressedPeople({ looks }) }; // `people` of createWorld
```

**Gives back:** What `standWorldPeople` takes as `createCrowds`; its `looks` are those its rows may name, and `sendAhead(workers, kinds)` sends for the first of their bodies before there is a crowd. **Shown by:** [bilkent/life/one-house.js](../../examples/bilkent/life/one-house.js), [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## People about a place, without planning each

`standWorldPeople` of `rendering/world/world-people.js` ([Groups and places](place.md)). The people of a small world in one call: who is about, some told one by one (`planPeople`) and as many more as are asked for (`planRoadWalkers`), drawn and moved by the engine's crowds, their bodies made by workers so that the page goes on meanwhile.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { standWorldPeople } from 'roamwright/rendering/world/world-people.js';

const people = standWorldPeople({ parent: worldGroup, camera, renderer, spaces, groundAt, roads, homes, count: 20, workers });
await people.ready; // their bodies have come from the workers
people.update(1 / 60, sky.env.lightDir); // each frame
```

**Gives back:** `raised`, how much of them stands, for the title of the world; `ready` is kept once they stand, those near only as their own bodies come from the workers, the nearest first, and `whole` once all have: until `ready` `update` does nothing; by its hour of the day most of those along the roads go in at night, and those of the list stay. `follow` takes a level of `createWorldQuality`: the share of the people shown, and how far out they keep their detail.

## Quality for phone and desk that fits itself to the device

`createWorldQuality` of `rendering/world/world-quality.js` ([Parts](part.md)). How finely a world is drawn on the device it is shown on: three levels with everything they change, a first guess from the device, the frames timed on its graphics card and the level moved until they hold, and the visitor's own choice, kept for the next visit.

```js
import { createWorldQuality } from 'roamwright/rendering/world/world-quality.js';
import { createFrameLoop } from 'roamwright/runtime/frames/frame-loop.js';

const quality = createWorldQuality({ renderer, sky, picture, resize, name: 'harbour' });
quality.start(); // before the first picture
quality.settle(); // once the first pictures have been drawn: from here the frames are timed
const loop = createFrameLoop({ step, render, fit: quality.timing });
```

**Gives back:** `start()`, `settle()`, `rest()` after a resize; `timing` for `createFrameLoop`; `getName()`, `getLevel()` with its figures, and `levelNow()`, which names a ladder's too; `suggestedQuality()`, `recommendedQuality()`, `chosenQuality()`, `chooseQuality(name | null)` and `reducedNow()`, for `qualitySetting`; `cardTime()`; `hold(who, held)`; `store`; `byHand`, as `createLevelFit` gives it, for a tool that measures what each part gains and loses (`createWorldTable`).

## Small birds and people that see the visitor as a bird of prey

`birdIn` of `rendering/world/world-flyer.js` ([A page](page.md)). The bird a world's visitor is while they fly: its call is heard in the world's own sound, and whoever is near sees it.

```js
import { birdIn, flyerIn } from 'roamwright/rendering/world/world-flyer.js';

const world = { sound: null, bird: null, visitor: null };
birdIn(world, about => about, { parent: 'group' })({ input: { fly: true } }).parent; // 'group': what `createVisitorBird` would be given
flyerIn(world); // null: nobody flies
```

**Gives back:** The `bird` of `createWalkAndFly`. **Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js), [istanbul-today/life.js](../../examples/istanbul-today/life.js).

## Street lamps at night, whose light falls on what is about them

`standWorldLamps` of `rendering/world/world-lamps.js` ([Groups and places](place.md)). The street lamps of a small world: posts along its roads, or where its author wants them, that are lit at dusk and light the ground, the houses and the people about them. Their light lies in one small picture of the ground that all these read, so ten lamps cost what one does.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { standWorldLamps } from 'roamwright/rendering/world/world-lamps.js';

const lamps = standWorldLamps({ parent: worldGroup, camera, renderer, roads, groundAt, homes });
lamps.shineOn(worldGroup); // once all stands there, before it is first drawn
lamps.update(1 / 60, 1 - sky.env.day); // each frame
// the light alone, for lanterns that hang on the houses (`planDoorLanterns`)
standWorldLamps({ parent: worldGroup, camera, renderer, groundAt, list: [{ x: 4, z: 2, up: 2 }], posts: false, reach: 8, light: 2.5 });
```

**Gives back:** `lamps`: where the flames are; `outlines`: the posts, for `addHouses`; `under` lets a material take their light before it is first drawn, and `shineOn` all lit materials below an object; `update` is told how dark it is, 0 by day to 1. **Ends:** `dispose()`. **Costs:** three draws and the points of light, however many lamps; one read of a texture for each point of a lit surface

## The address of every place of a world, and the way to a place from wherever it was asked for

`createWorldAddresses` of `rendering/world/world-addresses.js` ([A world](world.md)). The addresses of a world that `createWorld` makes: each of its places at `location/<its name>/` behind the page's own folder, the bar that follows the visitor there, and the way to a place, which is one and the same from an address, the search, the map, a number key and the browser's Back and Forward.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createWorldAddresses } from 'roamwright/rendering/world/world-addresses.js';

const mill = { name: 'The old mill', x: 40, z: -12, reach: 8 },
  spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 }),
  world = { spaces, visitor: { hover: ({ eye }) => console.log(eye) } }, // `createWorld` hands itself
  addresses = createWorldAddresses(world, {
    given: { places: [mill] },
    name: 'The valley',
    start: { x: 0, z: 0, look: [0, 1] },
    isIn: () => true,
    host: { location: { pathname: '/valley.html' } }, // the browser's window
  });
addresses.list.pathOf(addresses.list.rows[0]); // 'location/the-old-mill'
addresses.isFree(26, -12, 2.6, 0); // no tree about the eye
addresses.goTo(mill); // before it, just over the ground, and the bar says so
```

**Gives back:** `goTo` leads to whatever was found or picked, a place or not; `view`: the name of the view the page opens at, where the place its address says has one; `isFree` checks a point along another view against the same trees as an arrival; `free`: the ground before a place the page opens at, kept free of people for its first seconds as the people are about to come, null where its view keeps it or there is no such place; `begin` sets the visitor down where the page's address says, once by the bare land and again when all stands; `seen` is told of a view gone to by its key; `start` lets the bar follow. `bar` is null for a page behind which no address can stand (`worldFolder`). **Ends:** `dispose()`.

## The compass, the name of the place, the quality, the numbers and a message round the view of a world

`layWorldEdges` of `rendering/world/world-edges.js` ([A page](page.md)). What stands at the edges of the view of every world: the compass and the name of the place at its head, the column of buttons at its left, the small map and the quality at its right with the box of numbers under them, the stick and the buttons to rise and sink by, the keys in a corner, and a short message at its foot. The markup and the style are `runtime/visitor/hud-markup.js`; this joins them to a world.

```js
import { joinWorldEdges, layWorldEdges } from 'roamwright/rendering/world/world-edges.js';
import { hudButtons } from 'roamwright/runtime/visitor/hud-buttons.js';

const edges = layWorldEdges({ doc: document, mount: document.body, buttons: hudButtons({ has: ['map', 'fly', 'metrics'] }) });
edges.at('b-map').addEventListener('click', () => map.toggle());
const live = joinWorldEdges(edges, { spaces, camera, places, visitor, sky, quality });
live.update(1 / 60); // each frame
live.say('The last boat goes at dusk.');
```

**Gives back:** `at` finds a part by its id, as the head of `hud-markup.js` names them. **Ends:** `dispose()`.

## The houses, streets and people of a world follow its level of quality

`createWorldLevels` of `rendering/world/world-levels.js` ([Parts](part.md)). What of a world follows its level of quality: whoever raises a part of it says which steps of the ladder the part has something to give up for, and is told each level from then on. A step that nothing in the view would feel is no answer to a slow frame, and Automatic passes it over.

```js
import { createWorldLevels } from 'roamwright/rendering/world/world-levels.js';

const levels = createWorldLevels();
levels.follow({ houses: true, mirror: () => env.wet > 0 }, ({ reach }) => view.setReach(reach));
levels.tell({ reach: 0.7, mirror: false }); // the level that was taken
levels.idle(); // ['people', 'crowd', 'mirror']: nobody walks here, and no street shines now
```

**Gives back:** `follow`: `parts` by the names of the steps, each true or a function that says whether there is something to give up now; `told` gets the figures of the level (`QUALITY_LEVELS`), at once and at each change; `crowds`: whom it has in the streets (`createCrowdSystem`), for a tool that weighs what the eye loses; what comes back ends it. `crowds()`: those of all. `idle`: the steps of `FOLLOWED_STEPS`, and others that were followed, with nothing to give up now.

## The names of a small world's places over their roofs

`createWorldNames` of `rendering/world/world-names.js` ([A page](page.md)). The names of a world's places, written over them as the visitor goes about: each stands above its own roof, is read from as far off as the thing is tall, and goes when nothing of the place itself can be seen or one stands on it; under a roof any wall between hides it. They keep clear of one another and of the page's small map and keys. `createWorld` makes them of its `places`; `names: false` leaves them out.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createWorldNames } from 'roamwright/rendering/world/world-names.js';

const names = createWorldNames({
  renderer,
  camera,
  canvas,
  spaces: createSpaces({ id: 'square', flyable: true, ground: (x, z) => 0, bound: 200 }),
  places: [{ name: 'The clock tower', x: 12, z: -40, h: 34 }],
});
names.update(1 / 60); // each frame
```

**Gives back:** `names` is what `createPlaceNames` gave; `shown`, those that are read just now. **Ends:** `dispose()`.

## The performance numbers of a whole world

`createWorldReadout` of `rendering/world/world-readout.js` ([A world](world.md)). What the box of numbers of a world reads (`world-edges.js`): the frames its loop counts, the card's own clock while the box is on show, the size of the picture, the memory and the workers.

```js
import { createWorldReadout } from 'roamwright/rendering/world/world-readout.js';
import { createWorldLoop } from 'roamwright/runtime/frames/world-loop.js';

const readout = createWorldReadout(world);
const loop = createWorldLoop({ page, steps: [seconds => console.log(seconds)], render, ...readout.loop });
```

**Gives back:** `page`: for the `numbers` of `createWorldPage`; `loop`: for `createWorldLoop`.

## To tell what a thing is when one taps it or looks at it

`createWorldTells` of `rendering/world/world-tells.js` ([A page](page.md)). Says what a thing of a world is when the visitor taps it, or stands and looks at it for a moment, in a card that goes again by itself. It finds what is there by the ray from the eye to the first ground or wall, so that nothing behind a house is told of. `createWorld` makes one of `tells: true`, or of the options below.

```js
import { createWorldTells } from 'roamwright/rendering/world/world-tells.js';

const tells = createWorldTells({
  camera,
  canvas,
  groundAt: (x, z) => 0,
  places: [{ name: 'The fountain', x: 0, z: 12, reach: 5, desc: 'It has run since the square was paved.' }],
  whatAt: ({ y, on }) => (on === 'solid' && y > 20 ? { name: 'The old tower', text: 'Its bell strikes the quarters.' } : null),
});
tells.update(1 / 60); // each frame; `tells.at(640, 360)` finds what is told of a point of the canvas
```

**Gives back:** `at` finds what is under a point of the canvas, CSS pixels from its left and top; `tap` shows it too, or puts the card away where there is nothing. **Ends:** `dispose()`.

## Trees over a land, near and far

`standWorldTrees` of `rendering/world/world-trees.js` ([Groups and places](place.md)). Trees over a small world's open ground in one call: in groves with single trees between them, off the roads and clear of the houses, each drawn by how far off it stands (`standPlaceTrees`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { standWorldTrees } from 'roamwright/rendering/world/world-trees.js';

const trees = standWorldTrees({ parent: worldGroup, camera, groundAt, size: 900, count: 500 });
trees.update(seconds); // each frame
```

**Gives back:** `update`, once a frame; `follow` takes a level of `createWorldQuality`; `ready`, with how many stand; `places`, where. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## Vines, vegetables and bushes that the parts of a town plant, drawn in a world

`createWorldGarden` of `rendering/world/world-garden.js` ([Groups and places](place.md)). What grows in a world's gardens, yards and courts: the plants the parts of a town set by name (`grownPlants`, `pergola`, `climber`, `plantTub`) are gathered while it is built, and stood in one go. A site takes `plant`; without it those parts stay bare.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { houseYard } from 'roamwright/geometry/towns/house-yard.js';
import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const garden = createWorldGarden({ parent: worldGroup, frame: houses.kitFrame }); // and `wind`, the sky's
const into = houses.site({ ...houses.kitNew(), plant: garden.plant }, { seed: 3 });
houseYard(into, { holds: ['bed', 'vine'] });
garden.stand(); // once all is built
garden.update(2.5); // each frame, with the seconds the world has stood
```

**Gives back:** `plant(name, tone, matrix)`, for a site; `stand`, once, when everything has been planted; `update`, each frame, with how long the world has stood. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Which parts a world is made of, to take one of them alone

`WORLD_PARTS` of `rendering/world/world-parts.js` ([A world](world.md)). The parts `createWorld` makes a world of: the call that makes each, by which it can be had without the whole, and the options it takes there. What a part is given by the world itself (the scene, the ground, the visitor ...) is not among them.

```js
import { WORLD_PARTS } from 'roamwright/rendering/world/world-parts.js';

WORLD_PARTS.sky.call; // 'createWorldSky'
WORLD_PARTS.sky.options.includes('dayMinutes'); // true
```

**In `WORLD_PARTS`:** `context`, `workers`, `land`, `stuffs`, `houses`, `machines`, `lamps`, `trees`, `grass`, `people`, `sky`, `picture`, `quality`, `visitor`, `bird`, `views`, `tells`, `names`, `sound`, `films`, `title`, `map`, `search`, `wiki`, `settings`, `controls`, `guide`, `buttons`, `warm`.

## Inner parts that several share

- `rendering/world/world-worker.js`: The worker of a world made with `createWorld`: it builds people's bodies, fills the tiles of the clouds and of what is built, paints the ground and takes the pictures of trees seen from afar, which no frame has time for.
