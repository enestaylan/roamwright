---
title: rendering/props
---

# rendering/props

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/props/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A camp of hundreds of tents that is light from far off and full of things near by

`stakeInstances` of `rendering/props/camp-parts.js` ([Groups and places](place.md)). Staged camp parts for large encampments: static unique props drawn as far forms beyond their near range and raised in full on approach, repeated props (tents, shelters, wagons, horses) drawn via an instanced near/far window (`createInstanceWindow`), instanced rampart stakes, and era/visibility switching with fire-site management.

```js
import * as THREE from 'three';
import { stakeInstances } from 'roamwright/rendering/props/camp-parts.js';

const stakes = [[0, 0, 0], [0.2, 1.4, 0], 0.05, 0.9, [2, 0, 0], [2.1, 1.3, 0.1], 0.05, 0.8]; // each its foot, its tip, how thick and how pale
stakeInstances(part, stakes, new THREE.Group(), { material });
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js).

## A chain between two things that both move

`createHangingChain` of `rendering/props/hanging-chain.js` ([Parts](part.md)). A chain of iron links hanging between points (`createHangingChain`): one instanced mesh of a link, drawn along every span between `begin()` and `finish()`, each link turned along the span's sagging curve and the alternate ones a quarter round, so the chain reads as links and not a rod. The caller writes a span's ends into `from` and `to` and calls `addSpan()`: nothing is made in a frame.

```js
import * as THREE from 'three';
import { createHangingChain } from 'roamwright/rendering/props/hanging-chain.js';

const chain = createHangingChain({ parent: new THREE.Group(), spans: 1 });
// each frame, between two things that move
chain.begin();
chain.from.set(0, 2, 0);
chain.to.set(1.5, 1.2, 0);
chain.addSpan();
chain.finish();
```

**Gives back:** `mesh`, `from`, `to`, `begin`, `addSpan`, `finish`, `dispose`. **Ends:** `dispose()`.

## A chain to a collar or a wrist of somebody who walks about, a hound on its chain, captives before a wagon

`createBoundChains` of `rendering/props/bound-chains.js` ([Parts](part.md)). Chains that hold somebody who walks: from a beam, a wall or a post to the collar of a captive, a hound or a mooring that moves, sagging as much as their slack lets them. Each is one instanced mesh of one link, and only a chain whose captive has moved is laid anew, so that a dozen of them cost a frame next to nothing. (One between two things that both move is `createHangingChain`, hanging-chain.js.) What stands still (irons on a wall) is `chainLinks` (geometry/shapes/chain-links.js).

```js
import * as THREE from 'three';
import { createBoundChains } from 'roamwright/rendering/props/bound-chains.js';

const yard = new THREE.Group(),
  iron = new THREE.MeshStandardMaterial({ color: 0x6c6974, metalness: 0.6, roughness: 0.5 }),
  chains = createBoundChains({ parent: yard, material: iron, bonds: [{ hold: [0, 2.2, 0], reach: 6 }] });
// each frame, with where the hound's neck is, in the yard's space
chains.bind(0, 3, 0.7, 2, { round: 0.14, tilt: 0.45 });
```

**Gives back:** `bind(i, x, y, z, collar)` lays the chain `i` to a place in `parent`'s space, its ring there turned by `collar`: `{ round, yaw, tilt }`, times a link's size and radians. `free(i)` leaves of it only what runs on behind its hold. **Ends:** `dispose()`.

## A column that crumbles to rubble where it stands

`createCrumble` of `rendering/props/crumble.js` ([Parts](part.md)). A column (or any upright round shaft) that crumbles where it stands: its stone turns to chunks that let go from the top down, fall under their weight, tumbling and wearing away to dust as they go, and settle in a low heap round its foot. One instanced mesh, built once; the frame's update writes the chunks' matrices and allocates nothing.

```js
import { createCrumble } from 'roamwright/rendering/props/crumble.js';

const column = createCrumble({ radius: 0.6, height: 7, material });
scene.add(column.mesh);
column.start();
column.update(dt); // each frame, until it lies there
```

**Gives back:** The chunks; `update` returns whether anything still moves.

## A god's or a warren's storm, chains lashing the sea or a field out of the clouds

`createChainStorm` of `rendering/props/chain-storm.js` ([Wholes](whole.md)). A storm of chains: one after another they lash down out of a cloud ahead, here and there over an arc, some near and some far, for as long as it goes on. The chains are `createLashingChains`' (lashing-chains.js), and one may be sent at a place of the world's own between them.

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

## A ploughman behind his two oxen in a field

`createPloughTeam` of `rendering/props/farm-plough.js` ([Groups and places](place.md)). Plough team and ploughman assembly: pairs two yoked oxen (`THREE.InstancedMesh`) with timber plough gear (`geometry/props/prop-plough.js`) and lazily sculpts and poses the ploughman behind the stilts when the camera first approaches within visibility range.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createLivestockCache } from 'roamwright/rendering/animals/farm-livestock.js';
import { createPloughTeam } from 'roamwright/rendering/props/farm-plough.js';

const ox = await createLivestockCache().cattleGeometry(false, 0, 'ox');
const team = createPloughTeam({ oxen: ox, camera, random: mulberry32(42), buildFigure: () => actor });
scene.add(team);
```

## A prop that is moved by a scene's cues: lifted, tipped, opened, set down again

`createPosedProp` of `rendering/props/posed-prop.js` ([Wholes](whole.md)). A prop whose parts go from one place to another when they are told to, and not by the clock: a box that is lifted, tipped and set down as a scene's cues say so, a lid somebody takes off, a gate that is let fall. The places have names; a part goes to a named one in its own time, from wherever it is.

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

`createMovingProp` of `rendering/props/moving-prop.js` ([Wholes](whole.md)). A prop some parts of which move by themselves while it is seen: a door that opens and is slammed, a ship's ramp run out and let fall, a lid, a drawer, what hangs and swings. Each part is a list of things or a shape of its own, and the way it goes is rows of data.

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

## A roof or a wall that falls in, beam by beam and stone by stone

`createLoosePieces` of `rendering/props/loose-pieces.js` ([Parts](part.md)). Things put together of many parts that come down in those parts: the beams and boards of a roof, the courses of a wall, the tiles over them. Each part is let go when its turn comes, falls and tumbles as the box it fills, strikes and stays where it comes to lie, and what lies bears what comes after it (motion/physics/broken-fall.js). The frame's step allocates nothing.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createLoosePieces } from 'roamwright/rendering/props/loose-pieces.js';

const beams = [0, 1, 2].map(z => new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 0.2).translate(0, 3, z), material));
scene.add(...beams);
const roof = createLoosePieces({ meshes: beams, ground: groundAt });
roof.go(i => ({ after: 0.1 * i, spin: [0.6, 0, 0] }));
roof.step(dt); // each frame
```

**Gives back:** `go` lets them fall: `how` says of each part how many seconds after the first it goes (0), and at what speed (x, y, z in metres a second) and spin (radians a second); `step` moves them on and answers whether any still moves; `settle` lays them as they would come to lie; `reset` puts them back.

## A roof, a floor or a bridge that gives way under someone

`createBreakingFloor` of `rendering/props/breaking-floor.js` ([Parts](part.md)). A floor or a flat roof that opens along a fissure and goes down into what is under it: it sags, and the pieces nearest the fissure fall first.

```js
import * as THREE from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBreakingFloor } from 'roamwright/rendering/props/breaking-floor.js';

const { group, update } = createBreakingFloor({
  x: [-2, 2],
  z: [-3, 3],
  drop: 2.4,
  material: new THREE.MeshStandardMaterial({ vertexColors: true }),
  random: mulberry32(8),
  piece: (builder, wide, deep) => builder.box(0, -0.2, 0, wide, 0.2, deep, [0.4, 0.34, 0.28]),
});
scene.add(group);
update(seconds); // from when it begins to give way
```

**Gives back:** The floor, and what puts its pieces where they are so long after it began to go.

## A scaffold, a gallows or a stage of planks that is kicked away and falls over

`createDroppingScaffold` of `rendering/props/dropping-scaffold.js` ([Wholes](whole.md)). A timber platform with a ladder that is knocked away from under somebody: it slides off, goes over its ladder's foot, strikes, springs a little and lies there. Worked by a stage: it stands, it falls, it is gone, and can be shown again from the beginning.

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

## A sheet of cloth the wind has torn loose

`createLooseCloth` of `rendering/props/loose-cloth.js` ([Parts](part.md)). A sheet of cloth torn loose and carried by the wind: a tent off its pegs, a sail out of its bolt-ropes, a shawl. It bellies out and ripples, trailing what is left of its cords.

```js
import { createLooseCloth } from 'roamwright/rendering/props/loose-cloth.js';

const { group, update } = createLooseCloth({ wide: 3.4, high: 2.6, color: 0xa8926c });
scene.add(group);
update(1 / 60);
```

**Gives back:** Its group, and what moves it: called each frame with the seconds since the last.

## A spiders' lair, or someone wrapped in web

`createSilkFall` of `rendering/props/spider-silk.js` ([Parts](part.md)). Spiders' silk: threads let down out of the dark by the hundred, each settling to its own length and swaying a little; and a web that draws itself on over whatever lies there, from the middle outwards, under a skin of finer stuff.

```js
import * as THREE from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { LYING_PERSON, createSilkFall, createWebOver, overLying } from 'roamwright/rendering/props/spider-silk.js';

const material = new THREE.MeshBasicMaterial({ color: 0xdde6f6, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
const silk = createSilkFall({ count: 170, material, random: mulberry32(250) });
const web = createWebOver({
  over: overLying(LYING_PERSON),
  material,
  random: mulberry32(256),
});
scene.add(silk.mesh, web.mesh);
silk.update(seconds);
web.update(0.5); // half spun
```

**Gives back:** The threads, and what moves them, to be called each frame.

## A statue or a jar that breaks with dust and noise where the pieces land

`createDustyBreaking` of `rendering/props/breaking-dust.js` ([Wholes](whole.md)). The dust, the spray and the sound of a thing that breaks (breaking-thing.js): each blow raises them as hard as it strikes and as much as what struck is big, the whole pieces more than their stones, and stones that strike together raise one cloud between them.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createDustyBreaking } from 'roamwright/rendering/props/breaking-dust.js';

const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.2, 12, 6), material);
scene.add(jar);
const breaking = createDustyBreaking({ burst() {}, sound() {} }); // a page's own bursts and sounds
const broken = breaking({ meshes: [jar], parent: scene, ground: groundAt, material });
```

**Gives back:** Makes ready one thing. It takes what `createBreakingThing` takes but `struck`, and: `water`, the height in the world of the water it may fall into, none by default; `dust` and `spray`, the kinds of burst it raises on land and in water, 'stoneDust' and 'spray' by default. Its `step(dt)` is called each frame.

## A street dug up for repair

`createPropDig` of `rendering/props/prop-dig.js` ([Groups and places](place.md)). A street dug up for repair: a dark hollow ringed by a lip of thrown earth, spoil heaps, the lifted cobbles stacked by the hole, crates, a plank, a shovel, a pick and a barrow. Its centre is the hole; it is built round the origin, as meshes.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createPropDig } from 'roamwright/rendering/props/prop-dig.js';
import { createHouseKitMaterials, createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';

const shapes = createUnitShapes(),
  { vnoise } = createNoise(5),
  houses = createHouseKit({ shapes }),
  meshes = createHouseKitMeshes({ materials: createHouseKitMaterials() }),
  { propCrates } = createProps({ houseKit: houses, shapes, vnoise, hash: createHash(5) });
const { propDig } = createPropDig({
  shapes,
  vnoise,
  materials: { rock: material, stone: material, wood: material },
  kitNew: houses.kitNew,
  kitAt: houses.kitAt,
  kitStatic: meshes.kitStatic,
  propCrates,
});
scene.add(propDig(mulberry32(5)));
```

**Gives back:** `propDig(R)`: the dig as a THREE.Group of its earth, stone and woodwork.

## A tower, a statue or a wall that breaks and comes down in pieces

`createBreakingThing` of `rendering/props/breaking-thing.js` ([Wholes](whole.md)). A standing thing of stone that comes down: it leans, breaks across where it is weak, its pieces turn over as they fall, strike, go to blocks and rubble by size, and what lies bears what comes after it. It heaps up and stays. How long that takes is its height's doing (motion/physics/topple.js, motion/physics/broken-fall.js); the stones are the one maker's (geometry/stones/stones.js).

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createBreakingThing } from 'roamwright/rendering/props/breaking-thing.js';

const tower = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3).translate(0, 6, 0).toNonIndexed(), material);
scene.add(tower);
const fall = createBreakingThing({ meshes: [tower], parent: scene, ground: groundAt, material });
fall.go({ way: [0, 1] });
fall.step(dt); // each frame, false once it lies
```

**Gives back:** `ready` cuts it beforehand, some tens of milliseconds that the first `go` else takes; `go` lets it lean toward `way` (x, z), `from` radians out of balance, sent over at `push` radians a second and thrown up at `lift` metres a second as it breaks; `step` moves it on and answers whether it still moves; `settle` lays it down as it would come to lie; `carry` moves a point that stood on its top, given as it was in the parent's frame, to where that is now, and answers false once the top has gone to stones; `reset` stands it up again; `phase` is 'stands', 'leans', 'falls' or 'lies'. **Ends:** `dispose()`.

## A watch, scent, a shoe or a burger for an advertisement on a screen

`screenGood` of `rendering/props/screen-goods.js` ([Wholes](whole.md)). Something for sale that turns before a camera in a studio, to be filmed for screens (`rendering/light/screen-cast.js`), and the stuff it is drawn with: it mirrors the studio's great soft lamps, so glass, metal and lacquer look as they do in advertisements, and no picture of surroundings is needed.

```js
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
import { screenGood } from 'roamwright/rendering/props/screen-goods.js';

const cast = createScreenCast({ things: [screenGood('watch'), screenGood('scent', { colour: 0xd05a7a }), screenGood('trainer', { swings: 0 })] });
onFrame(seconds => cast.update(renderer, seconds)); // and `screens.setCast(cast)`
```

**Shown by:** [times-square/actors.js](../../examples/times-square/actors.js).

## A wave of mist or magic that comes down a passage, or a gate of light adrift

`createVeilSheets` of `rendering/props/veil-sheets.js` ([Wholes](whole.md)). Several sheets of mist as one: a wave of raw power that fills a passage and curls over, sheets one behind the other to give it depth, or a gate adrift with a dim way through its middle. Each sheet is a `createPortalVeil` with a place and a sway of its own.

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

## A well whose bucket goes up and down

`createWellGear` of `rendering/props/well-gear.js` ([Parts](part.md)). What moves at a well: the crank on its windlass, the bucket and the rope it hangs by, in step with whoever of a crowd turns the crank (`windlass`, motion/crowds/crowd-pose.js). The well itself is a still thing (`propWell`, or the `well` of the things); this hangs its gear in it. All the wells of a place share their shapes, and a well out of sight is neither drawn nor moved.

```js
import { Group, MeshStandardMaterial } from 'three';
import { createWellGear } from 'roamwright/rendering/props/well-gear.js';

const square = new Group(),
  wells = createWellGear({ parent: square, material: new MeshStandardMaterial({ vertexColors: true }) });
wells.add({ x: 4, z: -2 });
wells.add({ x: 30, z: 11, phase: 5 }); // so far on in its turn: the `phase` of the one who turns it
wells.tick(12.5, { x: 0, z: 0 }); // each frame: the seconds gone by, and the place it is seen from
```

**Gives back:** `add` hangs a well's gear, its foot at `x`, `y`, `z`; `tick` moves what is near the eye, making nothing. **Ends:** `dispose()`.

## An army's camp with its lines of tents, its cookfires and its rampart, in props of my own

`createCampLines` of `rendering/props/camp-lines.js` ([Groups and places](place.md)). An army's camp in a world's own props: its tents in a few looks, its cookfires, some of them brighter and seen from farther off, its woodpiles and gate fires, and the bank with its posts and stakes round a fortified one. Laid out by `buildArmyCamp` and put into the parts of a camp (`createCampPart`).

```js
import { createCampLines } from 'roamwright/rendering/props/camp-lines.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

// the props are a world's own: `cookfire` and `woodpile` build into the camp's part, `earth` and `timber` draw its bank and posts, `stakes` its stakes
const lines = createCampLines({ cookfire, woodpile, earth: material, timber: material, stakes: drawStakes }),
  works = lines.worksOf(part), // the camp's part, with its `bank`, `posts` and `stakes`
  at = { x0: 0, z0: 0, Y: groundAt, ry: 0, world: (x, z) => [x, z] }; // the camp's place in the world
lines.rampart(works, { at, camp: { width: 60, depth: 40 }, gates: ['front'], random: mulberry32(7) }); // the bank round a fortified camp
await lines.raiseWorks(works, part.group, async () => {});
```

## Chains that strike down out of the sky

`createLashingChains` of `rendering/props/lashing-chains.js` ([Parts](part.md)). Chains that lash down out of a sky (`createLashingChains`): each a line of huge iron links that snaps down from a point in the clouds to strike a point below, cracks there, and draws back up whipping as it goes, as a god's storm, a spell's bonds or a titan's flail would. All the chains are one instanced mesh of a link; a chain at rest draws nothing. The caller sends each strike (`strike`) and is told when it lands (`onStrike`), to raise its spray, dust or thunder; `update(seconds)` moves them.

```js
import { createLashingChains } from 'roamwright/rendering/props/lashing-chains.js';

const chains = createLashingChains({ parent: scene });
chains.strike([0, 60, 0], [4, 0, 2]);
chains.update(seconds); // each frame
```

**Gives back:** `strike` returns false when every chain is already lashing. **Ends:** `dispose()`.

## Dice or coins cast, that must fall as told

`createThrownThings` of `rendering/props/thrown-things.js` ([Parts](part.md)). Small things thrown out of a hand on to a table or a floor: they fall, bounce twice, lower each time, then spin and skid to where they lie. Dice, knucklebones, coins, stones of a game. Where each comes to rest is given, so that what was thrown can be read.

```js
import * as THREE from 'three';
import { createThrownThings } from 'roamwright/rendering/props/thrown-things.js';

const dice = [new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material)];
const { group, update } = createThrownThings(
  dice.map((thing, i) => ({ thing, x: 0.75 + i * 0.13, z: 1.5, yaw: i })),
  { lift: 0.014 },
);
scene.add(group);
update(seconds); // from the throw on
```

**Gives back:** The things, and what puts them where they are so long after the throw began.

## Draught beasts that have dropped along the road of an army or a caravan

`placeFallenBeasts` of `rendering/props/camp-layout.js` ([Groups and places](place.md)). Camp and road-march rendering helpers: instanced fallen draught beasts rolled onto their sides along a route or halt using `placeInstances`.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createLivestockCache } from 'roamwright/rendering/animals/farm-livestock.js';
import { placeFallenBeasts } from 'roamwright/rendering/props/camp-layout.js';

const ox = await createLivestockCache().cattleGeometry(false, 0, 'ox', true);
placeFallenBeasts({ geometry: ox, material, parent: scene, spot: { x0: 0, z0: 0, Y: groundAt }, spots: [[1, 2, 0.4], [9, 3, 2.1]] });
```

## Labels for goods, tins, jars and boxes, without a picture file

`createLabelSheet` of `rendering/props/label-sheet.js` ([Matter and motion](matter.md)). The labels of a shop's goods, drawn by code from words and colours on one sheet: made-up brands, prices on a shelf's edge, the skin of a fruit.

```js
import { createLabelSheet } from 'roamwright/rendering/props/label-sheet.js';

const sheet = createLabelSheet({
  honey: { title: 'Dere', words: 'Çam balı', ground: 0xf2c14e, ink: 0x3b2412, picture: 'drop' },
  apple: { skin: [0xb3261e, 0xe0a83a] },
  price: { price: '24,90' },
});
sheet.indexOf('honey'); // 1: the first of a sheet is plain
```

**Gives back:** The sheet is `across` cells wide and high; cell 0 is plain. **Ends:** `dispose()`.

## Many dead or sleeping beasts over hilly ground

`layBodies` of `rendering/props/fallen-bodies.js` ([Parts](part.md)). The dead of an old battlefield, or beasts asleep, as copies of one posed body: each lies as it fell, on its own bearing, tipped with the slope of the ground it lies on, no two of one size or shade. One draw for all that share a shape. (`strewFallen` of geometry/props/remains.js lays a field of bodies built one by one; a crowd that moves is another matter.)

```js
import { BoxGeometry, MeshLambertMaterial } from 'three';
import { mulberry32 } from 'roamwright';
import { layBodies } from 'roamwright/rendering/props/fallen-bodies.js';

layBodies({
  parent: scene,
  geometry: new BoxGeometry(1, 0.5, 4), // a posed body, lying along z
  material: new MeshLambertMaterial({ vertexColors: true }),
  places: [[0, 0], [9, 4]],
  ground: (x, z) => 0.1 * x,
  random: mulberry32(4),
});
```

## Market stalls that are covered at night and opened in the morning

`createMarketHours` of `rendering/props/market-hours.js` ([Groups and places](place.md)). Market stall hours: covers each market stall's wares with a roped canvas overnight and uncovers them in the morning, each stall on its own deterministic rank of the day. Stalls flip only while out of view or when the clock jumps, and nearby covered stalls are drawn in instanced meshes pre-allocated with their space so shader programs warm behind the loading bar.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createMarketHours } from 'roamwright/rendering/props/market-hours.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';

const { kitNew, kitAt } = createHouseKit({ shapes: createUnitShapes() }),
  { kitStatic, instancedOf } = createHouseKitMeshes();
const { addStalls, updateMarkets } = createMarketHours({
  ...{ camera, getFrame: () => frame, clockTurned: () => false, isOpen: rank => rank < 0.4 },
  ...{ kitNew, kitAt, kitStatic, instancedOf },
});
addStalls([[10, 0, -10, 0.2], [25, 0, -12, -0.4]], { id: 'town', group: scene }); // x, y, z and the way each faces
updateMarkets(); // each frame
```

**Gives back:** `addStalls`, `updateMarkets`, `markets`. **Shown by:** [small-world.js](../../examples/small-world.js).

## Shelves full of goods in a supermarket or a shop at sixty frames a second

`createGoodsStock` of `rendering/props/goods-stock.js` ([Matter and motion](matter.md)). The goods of a shop, thousands of them, for a handful of draws. The rows a room's shelves tell (`geometry/props/stock-rows.js`) are blocks whose fronts are painted with goods, all of one room in one draw; within an arm's few lengths of the eye the first of each row stand there as shapes, with a block of the others behind them. Both come from one outline and one sheet of labels, so that nothing changes as one comes near.

```js
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
import { createGoodsStock } from 'roamwright/rendering/props/goods-stock.js';

const stock = createGoodsStock({ labels: { honey: { title: 'Dere', words: 'Çam balı', ground: 0xf2c14e } } }),
  kit = createWalkInKit({ mirrored: skyTexture, stock }); // the rooms of its buildings are now filled by it
```

**Gives back:** `dress` is told those materials once a kit has made them read a room's light. `stand` gives a set of rows: its `mesh`, drawn in the frame `matrix` leaves them in; `corners`, where and how their light is asked; `light(sky, lamp)`, told what came of it; `dispose`. `near` is the group of the shapes, in the world's frame, and `world` leads there from the frame of the mesh. **Ends:** `dispose()`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

**Made of:**

- `rendering/props/book-rows.js`: Draws the books of a shelf on the one block that stands for them (`shelveBooks`, geometry/props/shelved-books.js): each look is followed past the edge of the block into the shelf, to the back, the pages or the cover it meets there, or on through a gap.
- `rendering/props/stock-materials.js`: What the goods of a room's shelves are drawn with: the blocks that stand for whole rows, their fronts painted with goods from one table of outlines, and the shapes of the first of them near by.

## Something dragged on a chain behind a horse, a cart or a person

`createDraggedLoads` of `rendering/props/dragged-loads.js` ([Wholes](whole.md)). Loads dragged over the ground on chains behind whatever pulls them: a log behind a horse, a sledge's stones, a carcass, a boat's anchor. Each lies on its own underside, rocks from side to side with the way it has come, and stands on the ground under it, however that slopes.

```js
import * as THREE from 'three';
import { createDraggedLoads } from 'roamwright/rendering/props/dragged-loads.js';

const horse = new THREE.Group(),
  log = new THREE.CylinderGeometry(0.2, 0.25, 2, 10).rotateX(Math.PI / 2),
  drawn = createDraggedLoads({ parent: horse, geometry: log, material: new THREE.MeshStandardMaterial({ color: 0x5a4632 }), many: 1, hitch: [0.3, 1, -0.6] });
// each frame, once the horse stands where it is going
drawn.drag(horse.position.x, horse.position.z, (x, z) => 0);
```

## The pages of a broken book, letters or feathers that fly out and settle on the floor

`createScatteredLeaves` of `rendering/props/scattered-leaves.js` ([Parts](part.md)). Loose leaves flung out from one place: the pages of a book that breaks on the floor, letters thrown down, cards, feathers out of a burst pillow. They lift, slide on the air as they turn, and lie where they come down.

```js
import { MeshStandardMaterial } from 'three';
import { createScatteredLeaves } from 'roamwright/rendering/props/scattered-leaves.js';

const material = new MeshStandardMaterial({ vertexColors: true });
const { mesh, update } = createScatteredLeaves({ count: 40, color: 0xe8dcc0, far: [0.4, 2], material });
scene.add(mesh);
update(0.6); // seconds after they were let go
```

**Gives back:** The leaves, and what puts them where they are so long after they were let go.

## Things and houses from rows of data in one group that is shown, hidden or moved as one

`createStoodGroup` of `rendering/props/stood-group.js` ([Groups and places](place.md)). What rows of data stand on a set, in one group of its own: houses and things together, made a few at a time so that frames can be drawn between them. For a scene's set to show, to hide and to hang where it will.

```js
import { GeometryBuilder } from 'roamwright';
import { createStoodGroup } from 'roamwright/rendering/props/stood-group.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';

const set = createSetFrame({ space: { ground: groundAt }, origin: { x: 0, z: 0 }, createKit: () => ({ rock: new GeometryBuilder() }) }), // a set's frame on a space's ground, with a builder for what its things are made of
  group = await createStoodGroup(set, { name: 'the camp', things: [{ kind: 'cairn' }, { kind: 'cairn', x: 1.6 }] }); // kinds a world has told
```

**Gives back:** The group, hung nowhere yet.

## Thousands of bones and skulls on an old battlefield, in a few draws

`remainsMeshes` of `rendering/props/remains.js` ([Groups and places](place.md)). Draws remains gathered by `createRemains` (`geometry/props/remains.js`): one `THREE.InstancedMesh` to a shape, each piece an instance with its own colour, so a field or a trench of thousands of bones is a few draw calls and a few kilobytes of instances instead of a merged mesh of every vertex.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createRemains } from 'roamwright/geometry/props/remains.js';
import { remainsMeshes } from 'roamwright/rendering/props/remains.js';

const remains = createRemains(),
  tone = [0.8, 0.78, 0.72];
femur(remains, createUnitShapes(), [0, 0.05, 0], [0.5, 0.05, 0.3], { radius: 0.03, tone });
skull(remains, createUnitShapes(), { x: 0, y: 0.1, z: -1, scale: 0.15, yaw: 2.1, tone, dark: [0.05, 0.04, 0.04] });
remainsMeshes(remains, { parent: scene, material });
```
