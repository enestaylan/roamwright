---
title: rendering/animals
---

# rendering/animals

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/animals/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A beast bound to a cross or a rack, alive

`createBoundFigure` of `rendering/animals/bound-figure.js` ([Wholes](whole.md)). A beast that hangs bound to a frame of timber, a cross or a rack, and still breathes (motion/acting/stirring.js moves it): one figure for a film's cast.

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

## A creature of my own among the people of a film

`createCastCreatures` of `rendering/animals/cast-creatures.js` ([Wholes](whole.md)). The creatures among a film's cast: what builds the figure of each kind and what moves it, fetched when one of the kind is first wanted, so that a page whose films have a dog in them loads no dragon. A creature told once by its name is there with nothing more said: it has the engine's body and motions (creature-actor.js). A row's `cast` names others.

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

**Made of:**

- `rendering/animals/creature-actor.js`: A creature of any kind as one of a film's cast: what a film asks of its people by a pose and by where it sends them (`strike`, `sit`, `dead`, a height over the ground), told to the creature in its own words.

## A dead bear, a rat on a shelf, a trophy head: an animal as plain geometry

`layStillBeast` of `rendering/animals/still-beast.js` ([Wholes](whole.md)). A beast of the four-legged skeleton (a rat, a cat, a bear, an ape) as one plain geometry in the pose it is asked for, to be drawn many times over or laid into a builder; and its head alone, cut from the same body. In steps (runtime/frames/in-steps.js), since the body is sculpted.

```js
import * as THREE from 'three';
import { layStillBeast, stillBeastWork } from 'roamwright/rendering/animals/still-beast.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const bear = atOnce(stillBeastWork({ look: { breed: 'bear', h: 1.2, c1: 0x4a3626, c2: 0x33251a }, pose: 'idle', detail: 0 }));
layStillBeast(into, bear, new THREE.Matrix4().setPosition(2, 0, 0));
```

## A dead or frozen beast of a scene, in a pose of its own

`settleActing` of `rendering/animals/acting-still.js` ([Parts](part.md)). A beast in the middle of what it does, and still: thrown dead on a path, frozen at a blow, turned to stone. Its own acting (motion/acting/) brings it there; then it is drawn where it stands, or as plain geometry without its bones, one or a hundred.

```js
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { createSaurianActing } from 'roamwright/motion/acting/saurian-acting.js';
import { settleActing } from 'roamwright/rendering/animals/acting-still.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';

const beast = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) }),
  fallen = settleActing(beast, createSaurianActing({ ground: (x, z) => 0 }), { pose: 'dead', x: 2, z: 5 });
scene.add(fallen.group);
```

**Gives back:** The figure as the actor that has moved: all it had, and where it stands.

## A dinosaur or a dragon on bones that walks and bites

`createSaurianFigure` of `rendering/animals/saurian-figure.js` ([Wholes](whole.md)). A saurian as something to put in a scene: its far and near skins on one skeleton, and the state it is moved from. The skins are geometry/animals/saurian-body.js's, the movement motion/animals/saurian-pose.js's.

```js
import { saurianSkins } from 'roamwright/geometry/animals/saurian-body.js';
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const beast = createSaurianFigure({ build: THEROPOD, manner: Object.values(SAURIAN_MANNERS)[0], prepared: atOnce(saurianSkins(THEROPOD, {})), material });
scene.add(beast.group);
```

## A dog, a wolf or a fox near the visitor that walks, sits and lies down

`buildCanineAtOnce` of `rendering/animals/animal-canine-figure.js` ([Wholes](whole.md)). Dogs, wolves, foxes and their kin as figures that stand near the visitor: skinned meshes on a skeleton that a gait or a pose can move.

```js
import { buildCanineAtOnce } from 'roamwright/rendering/animals/animal-canine-figure.js';

const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.9 }, material);
scene.add(dog.group); // `dog.rig` is what a gait or a pose moves
```

**Gives back:** What `buildCanine` returns. Shaping takes long enough to be seen as a stutter, so a page that is being walked through takes `buildCanine` with bodies a worker made.

## A dragon far off that costs next to nothing

`wearRemoteSkin` of `rendering/animals/remote-skin.js` ([Parts](part.md)). A third, lightest skin for a great beast, worn while it is a small thing in the picture.

```js
import * as THREE from 'three';
import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { wearRemoteSkin } from 'roamwright/rendering/animals/remote-skin.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';

const beast = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) });
const wear = wearRemoteSkin(beast.lo, async () => saurianAtOnce(THEROPOD, { level: 0 })); // asked for once, when it is first that far
wear(camera.position.distanceTo(beast.group.position), beast.group.scale.y); // each frame
```

**Gives back:** Called each frame with how far the beast is and how much nearer the lens brings it.

## A few still poses of a horse to draw a whole picket line or battlefield from

`stillWork` of `rendering/animals/animal-still-cast.js` ([Groups and places](place.md)). Casts a small stock of horses that do not move, for places where many stand or lie: one skin that says what part of a coat each corner is (geometry/animals/coat-shares.js), in a few poses, as arrays a worker can hand over. Each horse drawn from it wears a coat of its own (rendering/animals/still-herd.js). One horse alone is cast into its place's builder instead (animal-horse-still.js).

```js
import { stillWork } from 'roamwright/rendering/animals/animal-still-cast.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const { poses } = atOnce(stillWork({ lod: 0, stances: ['standing', 'grazing', 'fallen'] }));
```

**Gives back:** In steps (runtime/frames/in-steps.js): what the poses share (`color`, `aTag`, `aRest`, `index`) and `poses`, each its `position`, `normal` and `sphere`.

## A galloping horse baked into poses for a stampede of thousands

`runWork` of `rendering/animals/animal-run-cast.js` ([Groups and places](place.md)). A running herd's horse (motion/herds/herd-run.js moves the herd, rendering/animals/herd-run.js draws it) as the poses it is drawn from: an unsaddled horse standing, at the moments of each of its paces, and through each cue it plays as it runs (a buck, a toss of the head), at each level of detail the herd draws, cast as arrays on a pool's workers or, where there are none, on the page. The full figure for the few nearest the eye is a live horse on its bones; its skins come with the poses, so the page builds none.

```js
import { runWork } from 'roamwright/rendering/animals/animal-run-cast.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const cast = atOnce(runWork({ coat: 'shared', paces: [[10, 2]], levels: [{ skin: 1, from: 0 }] }));
```

## A herd killed at a cliff's foot, or beasts dead on a field

`onItsSide` of `rendering/animals/fallen-herd.js` ([Groups and places](place.md)). A herd that lies dead where it fell: many of one beast over on their sides at the foot of a cliff or over a field, each in its own shade of the coat, its full skin near the lens and plainer ones farther off.

```js
import { createFallenHerd, onItsSide } from 'roamwright/rendering/animals/fallen-herd.js';

const herd = createFallenHerd({
  skins: { mid: onItsSide(geometry) }, // a standing beast's; `far` and `near` tell a plainer and a fuller one
  lying: { count: 84, x: [-12, -5], z: [-24, 25], groundAt }, // as `fallenDrift` takes it
  color: 0x674e3b,
  coat: 'bison',
  material,
  camera,
  parent: scene,
});
herd.update(); // each frame it is shown
```

**Gives back:** The same.

## A herd of a creature of my own kind

`creatureHerd` of `rendering/animals/creature-herd-cast.js` ([Groups and places](place.md)). A creature of any kind (geometry/animals/creature-kinds.js) cast for a herd (rendering/animals/animal-herd-cast.js): its skins posed as it stands, as it bends to graze, as it lies down, and through one stride of its walk, whatever its count of legs. Worker-safe.

```js
import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';

const { herdLook } = createHerdSkins({ creatures: creatureHerd }), // whose herds are cast on the page
  { input } = herdLook('grazer');
const cast = creatureHerd(input, {}); // the work itself, in steps, as a worker does it
```

**Gives back:** Its value at the end: `skins`, `skin`, and the rests and the walk. **Shown by:** [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js), [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## A herd or a pack of any creature that has a name

`createHerdSkins` of `rendering/animals/crowd-herd.js` ([Groups and places](place.md)). Herds of livestock, camels, dogs, cats and poultry, and of any other creature by its name: their skins are cast once in a few poses, on a worker or a little in each frame, and drawn as instances, lighter ones farther off.

```js
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';
import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';

const herdSkins = createHerdSkins({ creatures: creatureHerd });
const look = herdSkins.herdLook('grazer'); // any kind of creature, by its name: `addCrowd(members, { tones, x, z, range, kind: 'herd', beasts: look })`
```

**Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js), [small-world-life.js](../../examples/small-world-life.js).

## A horse for an advertisement on a screen

`screenHorse` of `rendering/animals/screen-horse.js` ([Wholes](whole.md)). A horse that goes at any pace before a camera, to be filmed for screens (`rendering/light/screen-cast.js`).

```js
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
import { screenHorse } from 'roamwright/rendering/animals/screen-horse.js';

const cast = createScreenCast({ things: [screenHorse({ hex: 0x5a3420 }), screenHorse({ hex: 0xd8d2c6, speed: 1.5 })] });
onFrame(seconds => cast.update(renderer, seconds));
```

**Shown by:** [times-square/actors.js](../../examples/times-square/actors.js).

## A horse that stands still in a camp or lies dead on a battlefield, laid into a builder

`stillHorses` of `rendering/animals/animal-horse-still.js` ([Wholes](whole.md)). A horse that does not move, written into a builder of plain geometry (a camp's, a battlefield's): the same horse a rider sits, posed on its skeleton and cast. At a picket line it stands as horses stand: a hind leg rested, an ear turned, its head up or down at its fodder; on a battlefield it lies on its side.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { stillHorses } from 'roamwright/rendering/animals/animal-horse-still.js';

const horses = await stillHorses({ lod: 0 });
horses.standing(into, 0, 0, 0, 0.4, [0.3, 0.2, 0.1], mulberry32(4)); // x, y, z, the way it faces, its coat
horses.fallen(into, 4, 0, 0, 1.2, [0.2, 0.14, 0.1], mulberry32(5));
```

## A horse that stands, grazes and walks

`rigHorseAtOnce` of `rendering/animals/animal-horse-figure.js` ([Wholes](whole.md)). Horses, with or without their tack, as figures that stand near the visitor: skinned meshes on a skeleton that a gait or a pose can move.

```js
import { horsePose } from 'roamwright/motion/animals/animal-bearing.js';
import { rigHorseAtOnce } from 'roamwright/rendering/animals/animal-horse-figure.js';

const horse = rigHorseAtOnce(material, { hex: 0x6e4326, build: 'horse', tack: false, marked: true, detail: [2, 0] });
scene.add(horse.mesh);
horsePose(horse, 1 / 60, seconds, 0); // once a frame: the seconds since the last, the clock, and how fast it goes
```

**Gives back:** What `rigHorse` returns.

## A material for a creature, its hair or its scales

`creatureMaterial` of `rendering/animals/creature-material.js` ([Parts](part.md)). What creatures are drawn with where a world has no surface material of its own: hair, a bare hide, and the hide of small animals that move their own bodies.

```js
import * as THREE from 'three';
import { creaturePart } from 'roamwright/geometry/animals/creature-cut.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const head = new THREE.Mesh(geometryOf(creaturePart('wyvern', 'head')), creatureMaterial(true)); // true: a bare hide
```

**Gives back:** The material. **Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js), [small-world-life.js](../../examples/small-world-life.js).

## A monster that lies dead, sleeps or hangs in chains

`posedBeast` of `rendering/animals/limbed-still.js` ([Wholes](whole.md)). A limbed beast held in one pose and drawn without its bones: bound, asleep, or dead where it fell. What moves by itself is motion/animals/limbed-pose.js's.

```js
import { limbedSkins } from 'roamwright/geometry/animals/limbed-body.js';
import { LIMBED_MANNERS, PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';
import { createLimbedFigure } from 'roamwright/rendering/animals/limbed-figure.js';
import { posedBeast, stillLimbed } from 'roamwright/rendering/animals/limbed-still.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const beast = createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, prepared: atOnce(limbedSkins(PROWLER, {})), material });
const dead = posedBeast(stillLimbed(beast, { turns: { neck: [0.6, 0, 0] } })); // plain geometry, its bones gone
```

**Gives back:** The skin's arrays by name, for `geometryOf`, where the figure's group puts it; a worker may hand them over.

## A monster with arms and claws, on bones that a film can move

`createLimbedFigure` of `rendering/animals/limbed-figure.js` ([Wholes](whole.md)). A limbed beast as something to put in a scene: its far and near skins on one skeleton, and the state it is moved from. The skins are geometry/animals/limbed-body.js's, the movement motion/animals/limbed-pose.js's.

```js
import { limbedSkins } from 'roamwright/geometry/animals/limbed-body.js';
import { LIMBED_MANNERS, PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';
import { createLimbedFigure } from 'roamwright/rendering/animals/limbed-figure.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const beast = createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, prepared: atOnce(limbedSkins(PROWLER, {})), material });
scene.add(beast.group);
```

**Gives back:** What `createJointedFigure` gives, with `hi` and `lo`, the near and the far skin, its `front` (melee-reach.js), and `rig`, the state `limbedPose` moves.

## A nest of snakes that wind over the ground after somebody

`createSerpentSwarm` of `rendering/animals/serpent-crowd.js` ([Groups and places](place.md)). A crowd of snakes, each on a path of its own that its whole body follows: told where to go, it winds its way there; told to rise, it lifts its neck and looks. And a swarm of them that pours after a moving place.

```js
import * as THREE from 'three';
import { SNAKES, serpentBody } from 'roamwright/geometry/animals/serpent-body.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createSerpentSwarm } from 'roamwright/rendering/animals/serpent-crowd.js';

const snakes = createSerpentSwarm({ bodies: { near: serpentBody(SNAKES.viper) }, count: 8, length: 0.9, spread: 2, eye, material: () => new THREE.MeshStandardMaterial() });
scene.add(snakes.mesh);
snakes.flow(seconds, 0, 0, 0, groundAt);
```

**Gives back:** `mesh` to add to the scene, and `flow`.

## A running herd's look, shared by several herds

`bindRunLook` of `rendering/animals/herd-run-poses.js` ([Groups and places](place.md)). What a running herd's look is drawn from: its cast poses put on the card, a table a level (rendering/bodies/pose-table.js).

```js
import { bindRunLook } from 'roamwright/rendering/animals/herd-run-poses.js';

const lookOf = arrays => bindRunLook(arrays); // `arrays` from a worker's `runArrays`: bound once, however many herds draw from it
```

**Gives back:** Each level's standing geometry (`stand`, and in `stands` how many ways it stands: the first poses of its table), the table itself and its rows of poses for the paces and the cues.

## A sea serpent, a giant worm or a centipede as long as a ship, whose body follows the way its head has gone

`createTrailingBeast` of `rendering/animals/trailing-beast.js` ([Parts](part.md)). A great beast of many segments that follows its own head: wherever the head is moved, each segment lies where the head was when it had come that much less far, so it winds after it through the water, over the ground or in the air, and slides under after it; where the head has not yet been, the body lies straight behind. Over that its back rises and falls in humps that run down its length, it winds from side to side, its limbs row in waves, and its head does what its mood has it do: it tosses, rears, gapes and snaps.

```js
import { BoxGeometry, Float32BufferAttribute, Group, MeshStandardMaterial, Uint16BufferAttribute } from 'three';
import { createTrailingBeast } from 'roamwright/rendering/animals/trailing-beast.js';

// a skin whose corners hang on the bones: 0 the head, 1 the jaw, then a bone for each segment, then each limb's two
const skin = new BoxGeometry(2, 1, 12).translate(0, 0, -6),
  { count } = skin.attributes.position;
skin.setAttribute('skinIndex', new Uint16BufferAttribute(new Uint16Array(count * 4).fill(2), 4));
skin.setAttribute('skinWeight', new Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
const worm = new Group(),
  { update } = createTrailingBeast(worm, skin, new MeshStandardMaterial(), { head: 4, hinge: 1, middles: [-3, -5, -7], rides: [0, 0, 0] });
worm.position.set(10, 0, 40);
update(1 / 60, 0);
```

**Gives back:** `update` is called each frame while it is shown, `hide` once when it is not: it forgets the way it came.

## A shoal of small fish that swims along a path

`createFishShoal` of `rendering/animals/fish-shoal.js` ([Wholes](whole.md)). Small fish that swim in the vertex shader: a crowd of them wherever they are put, and a shoal that goes as one along a path.

```js
import * as THREE from 'three';
import { createFishShoal } from 'roamwright/rendering/animals/fish-shoal.js';

const herring = createFishShoal({
  ...{ kind: 'herring', count: 60, speed: 1, eye, material: () => new THREE.MeshStandardMaterial() },
  path: (t, out) => ((out[0] = Math.sin(t / 9) * 8), (out[1] = -2), (out[2] = Math.cos(t / 9) * 8)),
});
scene.add(herring.mesh);
herring.update(seconds);
```

**Gives back:** `mesh` to add to the scene, `reach` its half size in metres, and `update`.

## A stampede: thousands of horses that gallop past the visitor

`createHerdRunRenderer` of `rendering/animals/herd-run.js` ([Groups and places](place.md)). Draws a running herd (motion/herds/herd-run.js) of thousands of beasts cheaply: the few nearest the eye as live full figures on their bones, the next nearest from the middle skin's baked poses, and the rest of the herd from the far skin's, gathered light on a grid (rendering/animals/animal-run-cast.js casts them). Each moving beast goes between the poses of its level's table in every frame (motion/herds/pace-step.js).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { planHerdRun } from 'roamwright/motion/herds/herd-run.js';
import { runWork } from 'roamwright/rendering/animals/animal-run-cast.js';
import { bindRunLook } from 'roamwright/rendering/animals/herd-run-poses.js';
import { createHerdRunRenderer } from 'roamwright/rendering/animals/herd-run.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const run = planHerdRun({ seed: 7, centre: [0, 0], count: 30, ring: { inner: 40, depth: 20 }, from: [{ bearing: 0, pull: 1 }], start: 200, haltAt: 30, pace: [10, 13] });
const cast = atOnce(runWork({ coat: 'shared', paces: [[11, 2]], levels: [{ skin: 1, from: 0 }] }));
const horse = { look: bindRunLook(cast), size: 1, spread: 0.1, figure: null };
const herd = createHerdRunRenderer({ run, looks: [horse, horse, horse], material, ground: groundAt }); // mares, stallions, foals
scene.add(herd.group);
herd.update(12, dt, eye); // the run's second
```

**Gives back:** `group`, `state`, `update`, `dispose`, `figuresShown`, `prepareFigures`. **Ends:** `dispose()`.

**Made of:**

- `rendering/animals/herd-run-stills.js`: The beasts of a running herd that have come to a halt, each kept at the place it will stop so that nothing jumps when it does.

## A stone lion or a bronze dog on a plinth

`createBeastStatue` of `rendering/animals/beast-statue.js` ([Wholes](whole.md)). Animals cut in stone or cast in bronze: the living kits' bodies in one still pose, without coat or colour of their own.

```js
import * as THREE from 'three';
import { createBeastStatue } from 'roamwright/rendering/animals/beast-statue.js';

const statue = createBeastStatue({ look: { breed: 'hound' }, bearing: 'sit', height: 3, detail: 0 });
scene.add(new THREE.Mesh(statue, new THREE.MeshStandardMaterial({ vertexColors: true })));
```

**Gives back:** The statue, as `beastStatueWork` ends with.

## A swarm of butterflies or wasps among the cast of a film

`createSwarmActor` of `rendering/animals/swarm-actor.js` ([Wholes](whole.md)). A whole swarm as one actor of a film's cast (motion/acting/swarm-acting.js moves it): it goes where the actor is sent, and shows from the moment its small bodies are made.

```js
import * as THREE from 'three';
import { createSwarmActor } from 'roamwright/rendering/animals/swarm-actor.js';

const mesh = new THREE.Mesh(geometry, material); // stands for createInsectSwarm of rendering/animals/insect-swarm.js, which gives the same two
const swarm = { mesh, update: (seconds, settled) => mesh.position.setY(settled ? 0 : Math.sin(seconds)) };
const wasps = createSwarmActor(() => swarm, { kind: 'wasps', height: 0.5, settled: 0.93 });
scene.add(wasps.group);
```

**Gives back:** The figure.

## A toad that squats, breathes and hops near the visitor

`createToadFigure` of `rendering/animals/toad-figure.js` ([Wholes](whole.md)). One toad on its own skeleton, for a near view.

```js
import { createToadFigure } from 'roamwright/rendering/animals/toad-figure.js';

const toad = createToadFigure({ h: 0.08 }, material);
scene.add(toad.group);
```

**Gives back:** Its `group`, its near mesh `hi`, its far one `lo` (hidden), and what moves it.

## A visitor who flies as a bird and sees a little of it

`createVisitorBird` of `rendering/animals/visitor-bird.js` ([A world](world.md)). The bird a visitor is while they fly: they look out of its eyes, as they do on foot, and of itself they see only the small head with its bill, at the foot of the picture. The camera is `createPlayer`'s and is never touched. The head lies still in the view whichever way one looks, and does nothing by itself. On foot, in a room, and in a film that has taken the camera there is none.

```js
import { createPlayer } from 'roamwright/motion/visitor/player.js';
import { createVisitorBird } from 'roamwright/rendering/animals/visitor-bird.js';

const { player, input, update, applyCamera } = createPlayer(spaces, { fly: 24, flyFast: 70 }),
  bird = createVisitorBird({ parent: scene, spaces, input });
// each frame
update(1 / 60);
bird.update(1 / 60);
applyCamera(camera); // of createPlayer: the visitor's own eyes
bird.applyTo(camera);
bird.carriedIn(temporalAA.carryHistory); // the smoothed picture is told that it goes along
```

**Gives back:** `update` once a frame, and `applyTo` once the camera stands at the visitor's eyes; `carriedIn` tells a smoothed picture (`carryHistory`) what goes along with it; `hide` takes it out of the picture until `applyTo` is called again, as for a film; `rest` ends the flight at once; `settle` has it in its place at once, where the visitor has been put. **Ends:** `dispose()`.

## A yoked ox, a grazing cow or a dead sheep that stays as it is

`createLivestockCache` of `rendering/animals/farm-livestock.js` ([Wholes](whole.md)). Beasts of the cattle kind as still geometries in their poses, standing, grazing or fallen, near and far, for a yoked team, a carcass or a picture (living herds are motion/herds/pen-flocks.js and rendering/animals/crowd-herd.js): cast by a pool's workers, or over the page's frames where no pool is given, never while a frame waits. A land that knows what its farms want orders them while it loads (`castFarmBeasts`); whatever else is asked for is cast when it is asked for.

```js
import { createLivestockCache } from 'roamwright/rendering/animals/farm-livestock.js';

const livestock = createLivestockCache();
const cow = await livestock.cattleGeometry(true, 0, 'cow'); // grazing, seen from far
```

**Gives back:** `castFarmBeasts`, `cattleGeometry`, `clear`.

## An animal, a monster or a breed of my own that walks, grazes and fights

`createCreature` of `rendering/animals/creature-figure.js` ([Wholes](whole.md)). A creature of any kind (geometry/animals/creature-names.js) as something to put in a scene: one call from its name to a figure that moves.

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

**Made of:**

- `rendering/animals/bird-creature.js`: A bird of any kind as a creature that is told in words what it does (`createCreature` of creature-figure.js): it walks or hops because it is moved, pecks, settles, swims, strikes, flies with its body laid into its turns, and falls.
- `rendering/animals/canine-creature.js`: A dog, a cat or another of their kin as a creature that is told in words what it does (`createCreature` of creature-figure.js): it walks, trots and runs by how fast it is moved, sniffs the ground, sits, lies, stands on guard, bites and falls.
- `rendering/animals/fish-creature.js`: A fish of any kind as a creature that is told in words what it does (`createCreature` of creature-figure.js): it swims because it is moved, bends into its turns, noses down where it feeds, opens its jaws, and goes limp and rolls on its side.
- `rendering/animals/hoofed-creature.js`: A horse, a cow or another hoofed beast of a breed as a figure that is told in words what it does: it walks, trots and gallops by how fast it is moved, grazes, lies down and gets up, rears or tosses its horns, turns its head to a point, and falls by its own weight.
- `rendering/animals/insect-creature.js`: An insect, a spider or a crab as a creature that is told in words what it does (`createCreature` of creature-figure.js): on foot its steps hold the ground however it is moved; one with wings beats them while it flies, leans into its way and folds them when it sits; dead, it lies on its back.
- `rendering/animals/limbed-creature.js`: A beast of parts, or one told whole as numbers, as a creature that is told in words what it does (`createCreature` of creature-figure.js), whatever its count of legs, arms and wings.
- `rendering/animals/saurian-creature.js`: A reptile on two legs told whole, as a creature that is told in words what it does (`createCreature` of creature-figure.js).

## An ape that holds something in its fist

`createPrimateFigure` of `rendering/animals/primate-figure.js` ([Wholes](whole.md)). An ape near the visitor, with a fist that holds things, for a film's cast (motion/acting/primate-acting.js moves it).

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

## An army or a herd of great beasts, hundreds of them

`createStrideHerd` of `rendering/animals/stride-herd.js` ([Groups and places](place.md)). Hundreds of one beast in a few draws, each as fine as its distance asks: a figure is baked standing and at the moments of its stride in every one of its skins, and each of the herd is an instance of one of them (rendering/animals/frame-beasts.js).

```js
import * as THREE from 'three';
import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { saurianMoment } from 'roamwright/motion/animals/saurian-pose.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
import { createStrideHerd } from 'roamwright/rendering/animals/stride-herd.js';

const herd = createStrideHerd({
  skins: async () => [2, 1].map(level => saurianAtOnce(THEROPOD, { level })), // from the finest to the lightest
  figureOf: (far, near) =>
    createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, prepared: [far, near], material: creatureMaterial(true) }),
  momentOf: ({ rig }, phase, moving) => saurianMoment(rig, phase, moving),
  stride: 3.1,
  from: [0, 12],
  camera,
  warmShaders: () => Promise.resolve(),
  material: () => creatureMaterial(true),
});
await herd.ready();
const herdOf800 = herd.make(new THREE.Group(), 800); // rendering/animals/frame-beasts.js says how each is put in its place
```

**Gives back:** `ready` bakes it, once, a step at a time, with `breathe` between them; `make` then puts `count` of them into a group and gives what moves each.

## An army's camels or oxen by the hundred, from one body posed a few times

`createFrameBeasts` of `rendering/animals/frame-beasts.js` ([Groups and places](place.md)). Beasts of a host baked standing and at the moments of one stride (`bakeStrideFrames` of rendering/bodies/posed-skin.js), drawn from a table of those poses by rendering/animals/pose-beasts.js: any skinned creature, by the hundred, in a few draws.

```js
import { createFrameBeasts } from 'roamwright/rendering/animals/frame-beasts.js';

const makeBeasts = createFrameBeasts({
  ...{ camera, material: () => material },
  levels: [{ stand: geometry, walk: [], stride: 2, from: 0 }], // nearest first
});
const herd = makeBeasts(scene, 60); // room for sixty
```

## An owl or a hawk that stoops on a mouse and carries it off

`createHuntingBird` of `rendering/animals/hunting-bird.js` ([Wholes](whole.md)). A bird of prey that hunts across a picture once: it leaves its perch on a few beats, glides down without a sound, strikes with its feet before it, and climbs away with what it caught.

```js
import { MeshLambertMaterial } from 'three';
import { createHuntingBird } from 'roamwright/rendering/animals/hunting-bird.js';

const material = new MeshLambertMaterial({ vertexColors: true }); // or the world's own for figures (createFigureMaterial)
const { group, update } = createHuntingBird({ kind: 'owl', material, far: 24 });
scene.add(group);
update(3.4); // seconds since it left; it goes along +z
```

**Gives back:** The bird, what puts it where it is so long after it left, and whether it is out of the picture by then.

## An ox, a sheep or a camel near the visitor that walks and grazes

`buildCattleFigure` of `rendering/animals/animal-cattle-figure.js` ([Parts](part.md)). Cattle, sheep and camels as figures that stand near the visitor: skinned meshes on a skeleton that a gait or a pose can move.

```js
import { cattleSkinsWork } from 'roamwright/geometry/animals/cattle-body.js';
import { buildCattleFigure } from 'roamwright/rendering/animals/animal-cattle-figure.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const ox = buildCattleFigure({ build: 'ox' }, { material, skins: atOnce(cattleSkinsWork('ox', [1, 0])) });
scene.add(ox.group);
```

**Gives back:** The figure: its `group`, `hi` and `lo`, its `height` and `kind`, and `rig`, the beast (`H`) with how far each half of it is down.

## Animals frozen into the ice of a glacier or a crevasse

`buildFrozenBeast` of `rendering/animals/ice-herds.js` ([Groups and places](place.md)). Beasts caught in ice: the living ones' own bodies (geometry/animals/cattle-body.js, canine-body.js) stopped in their stride or fallen on their side, laid into a builder as still geometry, their coats dimmed to the ice's colour as deep as they lie. Touches no page, so a worker can do it.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { buildFrozenBeast } from 'roamwright/rendering/animals/ice-herds.js';

buildFrozenBeast(into, mulberry32(11), { x: 0, y: 2, z: 0, colour: [0.1, 0.14, 0.18], look: { kind: 'deer', detail: 0 } });
```

## Bees, hornets or bats that hover and dart about a place

`createInsectSwarm` of `rendering/animals/insect-swarm.js` ([Groups and places](place.md)). A swarm of insects, bats or other small fliers on their own wings: near ones with every leg, far ones a light body with four wings.

```js
import * as THREE from 'three';
import { insectCrowd } from 'roamwright/geometry/animals/insect-kinds.js';
import { createInsectSwarm } from 'roamwright/rendering/animals/insect-swarm.js';

const swarm = createInsectSwarm({ ...insectCrowd('wasp'), count: 20, manner: 'hover', anchors: [0, 1.5, 0], eye, material: () => new THREE.MeshStandardMaterial() });
scene.add(swarm.mesh);
swarm.update(seconds);
```

**Gives back:** `mesh`, `update`, `glow`, `dispose`. **Ends:** `dispose()`.

## Birds over a harbour or a field

`createBirdFlock` of `rendering/animals/bird-flock.js` ([Groups and places](place.md)). Flocks of birds of a kind (geometry/animals/bird-kinds.js): feathered and near, or a speck in the sky, each instance by how far off it is. Every bird is skinned on the graphics card from two rows of its kind's poses (motion/animals/bird-rows.js) and flown by motion/animals/bird-flight.js.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';

const gulls = createBirdFlock({ count: 9, kind: 'gull', lens: camera, random: mulberry32(7) });
scene.add(gulls.mesh);
gulls.update(0, 26, 0, 40, 8, seconds, 9); // round (0, 26, 0), 40 m wide and 8 m deep, at 9 m a second
```

**Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js), [istanbul-today/birds.js](../../examples/istanbul-today/birds.js).

## Butterflies or moths that hop from perch to perch

`bindFlierShape` of `rendering/animals/flier-swarm.js` ([Groups and places](place.md)). A swarm of small fliers or ground crawlers as one instanced mesh: flying manners beat wings in the vertex shader via `createSwarmFlight`, while `manner: 'crawl'` drives ground-following instanced loops via `createCrawlFlight`; and the binding of a flier's shape to the graphics card, shared by every swarm of a kind. A shape is handed over as its arrays: nose to +z, in metres, wings spread level, `aW` at each corner how far out along its wing it lies from the hinge (0 on the body).

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { bindFlierShape, createSwarm } from 'roamwright/rendering/animals/flier-swarm.js';

const wing = { position: new Float32Array([0, 0, 0, 0.1, 0, 0.05, 0.1, 0, -0.05]), normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), color: new Float32Array(9).fill(0.6), aW: new Float32Array(9) };
const swarm = createSwarm({ shape: bindFlierShape(wing), time: { value: 0 }, count: 12, manner: 'hop', anchors: [0, 1, 0, 2, 1.4, 1], random: mulberry32(3) });
scene.add(swarm.mesh);
```

**Gives back:** The bound attributes, and `sphere`.

## Cattle and sheep that stand still as cattle do, in one draw

`castArrays` of `rendering/animals/animal-cattle-cast.js` ([Parts](part.md)). Cattle and sheep as plain geometry, cast from a beast on its skeleton (rendering/animals/animal-cattle-figure.js) after a few moments of standing or grazing, so that it stands as cattle stand: weight off a hind leg, ears and tail at rest. One model of each build is made where it is first wanted (a worker casting a land's herds, or the page a little a frame), for each world's options: its near skin for the beasts close by, its middle and its far one for the rest. Nothing here touches the page, so a worker can do all of it.

```js
import { castArrays } from 'roamwright/rendering/animals/animal-cattle-cast.js';

const [cow] = castArrays({ build: 'cow', casts: [[true]] }); // one that grazes, as arrays, on the page or on a worker
```

## Crabs, shore birds, lizards or mice that stand, dart and keep out of one's way

`createSkittering` of `rendering/animals/skittering.js` ([Parts](part.md)). Small beasts that go about one place each: crabs over a wreck, sandpipers on a beach, mice in a barn. Each stands a while, runs a hand's breadth or two, stands again, and gives way before whoever comes near, and is back when they have gone. What it is and how it moves its legs are the crowd's own (`createWalkerCrowd`): this says only where each is.

```js
import { mulberry32 } from 'roamwright';
import { createSkittering } from 'roamwright/rendering/animals/skittering.js';

const random = mulberry32(5),
  places = Array.from({ length: 40 }, () => ({ x: 20 * random(), z: 6 * random(), size: 0.1 }));
const step = createSkittering({ crowd: beetles, places, ground: () => 0, eye: camera.position, random }); // `beetles`: a `createWalkerCrowd` of 40
onFrame(seconds => step(seconds));
```

**Gives back:** Draws them as they are at the second `t`; called once a frame. It allocates nothing.

## Crabs, snakes or small fish by the hundred that crawl and swim in one draw

`createMovingCrowd` of `rendering/animals/moving-crowd.js` ([Wholes](whole.md)). A crowd of small animals that move their own bodies (rendering/bodies/crowd-motion.js): the near ones drawn from the full skin, the far ones from a light one, the farthest from a speck, each kind one draw. Every frame the caller begins, puts down each animal that is to be seen, and ends.

```js
import { smallFish } from 'roamwright/geometry/animals/fish-body.js';
import { fishKind } from 'roamwright/geometry/animals/fish-kinds.js';
import { SWIMS } from 'roamwright/motion/animals/fish-swim.js';
import { createMovingCrowd } from 'roamwright/rendering/animals/moving-crowd.js';
import { swimMotion } from 'roamwright/rendering/bodies/crowd-motion.js';

const motion = swimMotion(SWIMS.tail),
  { form, colours } = fishKind('herring');
const fish = createMovingCrowd({ bodies: { near: smallFish(form, false, colours) }, material, motion, values: { aSwim: 4 }, count: 80 });
```

## Dead fish or other small animals that lie where they were put

`layFish` of `rendering/animals/laid-beasts.js` ([Wholes](whole.md)). Small animals that do not move: a catch of fish on a bank, spiders hung to dry, a dead toad. Many of a kind are one draw.

```js
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { layFish } from 'roamwright/rendering/animals/laid-beasts.js';

scene.add(layFish([[0, 0, 0, 0.4, 0.3], [0.2, 0, 0.1, 1.2, 0.25]], { material: creatureMaterial(true) }));
```

**Gives back:** The group.

## Dragons or winged lizards far off in the sky

`createFlock` of `rendering/animals/flocks.js` ([Groups and places](place.md)). Flocks of winged things that are no birds, on wings of skin and seen from afar (dragons, winged lizards; birds are rendering/animals/bird-flock.js's): one instanced mesh a flock, the wings beaten in the vertex shader. Each beats while it climbs or holds its height and glides on held wings as it comes down, and banks into its turn as far as its speed round it asks.

```js
import { DRAKE, DRAKE_MANNER } from 'roamwright/geometry/animals/drake-build.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createFlock } from 'roamwright/rendering/animals/flocks.js';
import { limbedFlier } from 'roamwright/rendering/animals/limbed-flier.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const shape = atOnce(limbedFlier(DRAKE, { manner: DRAKE_MANNER, level: 3 })), // the engine's drake, seen from afar
  flock = createFlock({ count: 6, size: 2, look: { shape, beat: 0.8, soar: true }, time: { value: 0 }, lens: camera, random: mulberry32(3) });
scene.add(flock.mesh);
flock.update(0, 50, 0, 20, 4, seconds); // each frame: round what they fly, how wide, and how much they climb
```

**Gives back:** `mesh` to add to the scene, and what sends the flock on its way (`flockFlight`).

## Geese or cranes flying over in a V

`createBirdSkeins` of `rendering/animals/bird-skeins.js` ([Groups and places](place.md)). Long-necked birds that pass over in arrowheads, high and far off: cranes, geese, swans on their way. Each is a handful of triangles, seen from below as from above, and all the skeins of a sky are one draw. (Birds that wheel or perch: `createBirdFlock`, `bird-flock.js`.)

```js
import * as THREE from 'three';
import { createBirdSkeins } from 'roamwright/rendering/animals/bird-skeins.js';

const { update } = createBirdSkeins({ parent: new THREE.Group(), skeins: [{ x: 0, y: 60, z: -200, count: 11 }] });
update(12.5); // each frame, the seconds that have passed
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## Horses at a picket line that are detailed only near the visitor

`createStaticBeastLod` of `rendering/animals/static-beast-lod.js` ([Groups and places](place.md)). Three-tier static instanced beast LOD (near full-body `q=2`, middle `q=1`, optional far `q=0`) for standing, picketed, harnessed or fallen beasts placed once in a set or scene: shares one nearest-K cap across multiple coat groups, switches with a hysteresis band so none flickers, loads and warms the near skin lazily without blocking a frame (drawing the middle skin meanwhile), and skips matrix uploads on frames where the near set is unchanged.

```js
import * as THREE from 'three';
import { createStaticBeastLod } from 'roamwright/rendering/animals/static-beast-lod.js';

const skin = new THREE.BoxGeometry(0.5, 1.5, 2);
const line = createStaticBeastLod({
  groups: [{ matrices: [0, 2, 4].map(x => new THREE.Matrix4().setPosition(x, 0.75, 0)), material, near: async () => skin, mid: skin, far: skin }],
  ...{ camera, parent: scene },
});
line.update(); // each frame
```

**Gives back:** `group`, `update`, `dispose`, `nearCount`. **Ends:** `dispose()`.

## Hundreds of horses that walk and gallop, fine near by and plain far off

`createPoseBeasts` of `rendering/animals/pose-beasts.js` ([Groups and places](place.md)). Many beasts of a kind (a host's horses, its oxen, a brood) drawn from tables of poses, one draw a level of detail: the few nearest in the finest skin, the rest in ever lighter ones, each beast going between its poses in every frame (motion/herds/pace-step.js).

```js
import { createPoseBeasts } from 'roamwright/rendering/animals/pose-beasts.js';

const level = { from: 0, material: () => material, cast: () => null }; // null while its body is being made
const horses = createPoseBeasts({
  ...{ group: worldGroup, room: 200, name: 'horses', levels: [level], camera, warmShaders: async () => {} },
  ...{ upTo: [2, 5, Infinity], still: 0.1, bound: [2, 2.5] }, // it walks to 2 m a second, trots to 5
});
```

**Gives back:** `back` is how the back of the beast placed last stands and where in its stride it is, for its rider.

## Lizards on a sunny wall that dart away

`createWallLizards` of `rendering/animals/wall-lizards.js` ([Groups and places](place.md)). Small lizards that bask on sunny walls and dash off a little way, all drawn at once. They are there by day and near the visitor only, on the perches found by `geometry/animals/wall-lizard-perches.js`.

```js
import * as THREE from 'three';
import { lizardBody } from 'roamwright/geometry/animals/lizard-body.js';
import { createWallLizards } from 'roamwright/rendering/animals/wall-lizards.js';

const lizards = createWallLizards(
  { bodies: { near: lizardBody() }, perches: new Float32Array([0, 1, 0, 1, 0, 0, 0.18, 0.4, 0, 0]) }, // a place on the wall, the way out of it, a length, a dash
  () => new THREE.MeshStandardMaterial(),
);
scene.add(lizards.mesh);
lizards.update(eye, 1, seconds);
```

**Gives back:** `mesh`, `update`.

## Many beetles or crabs whose legs step true wherever I move them

`createWalkerCrowd` of `rendering/animals/walker-crowd.js` ([Groups and places](place.md)). A crowd of small animals on legs (spiders, beetles, ants, scorpions, lizards) that are only told where they are: each one's steps come of how far it has gone since it was last put down, so its feet hold the ground however it is moved, and it stands when it stops.

```js
import * as THREE from 'three';
import { insectCrowd } from 'roamwright/geometry/animals/insect-kinds.js';
import { createWalkerCrowd } from 'roamwright/rendering/animals/walker-crowd.js';

const beetles = createWalkerCrowd({ ...insectCrowd('beetle'), count: 3, eye, material: () => new THREE.MeshStandardMaterial() });
scene.add(beetles.mesh);
beetles.begin(seconds); // each frame
for (let i = 0; i < 3; i++) beetles.place(i, i, 0, seconds * 0.2, 0, 0.1); // x, y, z, the way it faces, its length
beetles.end();
```

## Monkeys on a roof, a cliff or a ship

`createPrimateTroop` of `rendering/animals/primate-troop.js` ([Groups and places](place.md)). A troop of small apes that live where a place puts them, on a ledge, a roof or a ship's rail: each sits, scratches and looks about by itself, in a coat as fine as its distance asks.

```js
import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createPrimateTroop } from 'roamwright/rendering/animals/primate-troop.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const look = { breed: 'ape', h: 0.4 },
  [far, near] = atOnce(canineWork(look, 1)).map(geometryOf);
const troop = createPrimateTroop([[0, 2, 0, 0], [1.5, 2, 0.3, 1]], { look, skins: Promise.resolve([near, near, far]), material: creatureMaterial(), random: mulberry32(3) });
scene.add(troop.mesh);
troop.shift({ x: 0, z: 0 }, 0, camera.position); // each frame
```

**Gives back:** What is drawn of them, and what sets each in its place and lets it live. On a moving deck the eye and the spots share the hull's frame.

## One bird close by: a raven on a sill, a hawk on a glove

`createBirdFigure` of `rendering/animals/bird-figure.js` ([Wholes](whole.md)). One bird near the visitor (a hawk on a glove, a crow on a sill), with a bearing and a voice of its own; a flock is `rendering/animals/flocks.js`.

```js
import { createBirdFigure } from 'roamwright/rendering/animals/bird-figure.js';

const raven = createBirdFigure({ kind: 'raven', height: 0.6, material });
scene.add(raven.group);
```

**Gives back:** `group`, `body`, `hi`, `lo`, `height`, `bird`, `armL`, `armR`.

**Made of:**

- `rendering/animals/bird-skeleton.js`: The bones of a bird as one array of matrices, and the mesh they move.

## One great fish close up, or one of a film's cast with somebody on its back

`createFishFigure` of `rendering/animals/fish-figure.js` ([Wholes](whole.md)). One great fish near the visitor, on a skeleton; a shoal of small ones is `rendering/animals/fish-shoal.js`.

```js
import { fishKind } from 'roamwright/geometry/animals/fish-kinds.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createFishFigure } from 'roamwright/rendering/animals/fish-figure.js';

scene.add(createFishFigure({ ...fishKind('shark'), long: 6 }, creatureMaterial(true)).group);
```

**Gives back:** The jointed figure with its near mesh `hi`, its far one `lo` (hidden), and `rig`, which `swimFish` moves.

## One scorpion close up, or two locked together

`createScorpionFigure` of `rendering/animals/scorpion-figure.js` ([Wholes](whole.md)). One scorpion on its own skeleton, for a near view.

```js
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createScorpionFigure } from 'roamwright/rendering/animals/scorpion-figure.js';

scene.add(createScorpionFigure({ length: 0.1, shell: 0x715336, plate: 0x866941, legs: 0x9f7844, seam: 0x55432c }, creatureMaterial(true)).group);
```

**Gives back:** The jointed figure with its near mesh `hi`, its far one `lo` (hidden), and `step`, which walks it.

## Pigeons in a square that fly up when somebody walks through them

`createStandingFlocks` of `rendering/animals/standing-flocks.js` ([Groups and places](place.md)). Birds that stand about where people leave crumbs, pigeons in a square or sparrows by the tables: each flock pecks round its place until someone comes too near, goes up all together, turns once or twice over the roofs' foot and comes down again. By night most of them are at roost.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createStandingFlocks } from 'roamwright/rendering/animals/standing-flocks.js';

const flocks = createStandingFlocks([{ x: 4, z: 12, count: 24, reach: 5, on: [[8, 12, 3.4]] }], { heightAt: () => 0, lens: camera, random: mulberry32(7) });
scene.add(flocks.group);
flocks.update(1 / 60, 1); // each frame: its seconds, and how much of a day it is
```

**Gives back:** `update` once a frame: its seconds, and `day`, 0 by night to 1. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Rats that pour over the ground like a carpet

`createCarpetSwarm` of `rendering/animals/flier-carpet.js` ([Groups and places](place.md)). Multi-LOD instanced carpet swarms (flowing tides of rats, ants, snakes, spiders or other small ground creatures) and stepped stride casting for quadruped swarm creatures so sets raised live never hold a frame.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCarpetSwarm } from 'roamwright/rendering/animals/flier-carpet.js';

const rat = new THREE.BoxGeometry(0.05, 0.05, 0.2);
const rats = createCarpetSwarm({ parent: scene, count: 300, geometry: rat, material, camera });
rats.flow(seconds, 0, 0, 0.4, groundAt); // where the swarm's head is, and which way it goes
```

**Gives back:** `mesh`, `flow`, `update`.

## Riders on giant winged insects that fly in formation

`createRiddenFlierCompany` of `rendering/animals/flier-company.js` ([Groups and places](place.md)). A company of large fliers with riders (great insects, moths, anything a world gives clear wings), drawn together from the near to the far.

```js
import * as THREE from 'three';
import { limbedSkins } from 'roamwright/geometry/animals/limbed-body.js';
import { PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';
import { createRiddenFlierCompany } from 'roamwright/rendering/animals/flier-company.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const riders = createRiddenFlierCompany({
  ...{ count: 4, bodies: [atOnce(limbedSkins(PROWLER, {}))[0]], tailRoot: -0.5, time: { value: 0 } }, // a body with its rider and wings in one skin
  material: () => new THREE.MeshStandardMaterial(),
});
scene.add(riders.group);
```

**Gives back:** `place(i, pose, beat)` sets flier i for this frame (pose: { x, y, z, ry, rx, rz, curl? }: turned by ry, tipped by rx, rolled by rz, its tail curled by so many radians to a metre; beat: 0 gliding to 1 beating hard); `draw(camera)` hands the frame's places to the card once every flier is placed. **Ends:** `dispose()`.

## Saddled horses for a column of riders baked into the moments of their paces

`troopWork` of `rendering/animals/animal-troop-cast.js` ([Groups and places](place.md)). A marching troop's beasts (a column of riders, its baggage oxen) as the moments they are drawn from, cast as arrays on a pool's workers or, where there are none, on the page: its saddled horse standing, fallen and at the moments of each pace, or its ox standing and at the moments of its walk, from the skin of detail q (0 the far one, 1 the middle one, 2 the near one, whose poses are packed into one texture).

```js
import { troopWork } from 'roamwright/rendering/animals/animal-troop-cast.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const cast = atOnce(troopWork({ beast: 'horse', q: 0, paces: [[1.6, 2]] }));
```

**Gives back:** In steps (runtime/frames/in-steps.js).

## Scales on the skin of a dragon, a crocodile or a snake

`restHide` of `rendering/animals/scaled-hide.js` ([Matter and motion](matter.md)). The scales of a great reptile, laid over any lit material: rounded plates packed unevenly, each a little proud of the crease round it and of its own shade, larger along the body than across it. They are cut in the body as it stands at rest, so a neck that bends or a leg that folds carries its scales with it. An old carcass shows its ribs under them. One material draws both hide and bare skin: a skin has its scales shallow and small. Units are metres.

```js
import * as THREE from 'three';
import { restHide, scaledHide } from 'roamwright/rendering/animals/scaled-hide.js';

const hide = scaledHide(new THREE.MeshStandardMaterial({ color: 0x4a5a3a }));
const body = new THREE.Mesh(restHide(new THREE.SphereGeometry(1, 24, 16)), hide);
```

**Gives back:** `geometry`; a point of either without a normal is lent its neighbours'.

## Seals or cattle that lie on a beach, breathe and now and then look up

`createRestingCrowd` of `rendering/animals/resting-crowd.js` ([Groups and places](place.md)). Animals that lie where they lie (seals on a beach), each breathing in its own time and now and then turning its head to look about.

```js
import * as THREE from 'three';
import { SEAL_REST, sealAtOnce } from 'roamwright/geometry/animals/seal-body.js';
import { createRestingCrowd } from 'roamwright/rendering/animals/resting-crowd.js';

const [far, near] = sealAtOnce({ kind: 'seal' });
const seals = createRestingCrowd({
  ...{ bodies: { near, far }, rest: SEAL_REST, eye, material: () => new THREE.MeshStandardMaterial() },
  animals: [0, 3, 7].map(x => ({ matrix: new THREE.Matrix4().setPosition(x, 0, -4) })),
});
scene.add(seals.mesh);
seals.update(seconds);
```

**Gives back:** Add `mesh` to the scene and call `update` each frame with the clock, seconds.

## Spiders, ants or beetles that swarm over the ground and up the walls

`createCrawlerMill` of `rendering/animals/crawler-pack.js` ([Groups and places](place.md)). Crowds of small crawlers and how they go: a pack that runs about a moving place (`createCrawlerPack`), a stream that pours along a heading (`createCrawlerStream`), a crowd that mills on a patch of ground (`createCrawlerMill`), some that dash along the walls of a passage and wait (`createWallCrawlers`), and a crowd that bursts apart and goes to ground (`createCrawlerScatter`). All are drawn by one crowd of walkers (rendering/animals/walker-crowd.js), which steps their legs.

```js
import * as THREE from 'three';
import { insectCrowd } from 'roamwright/geometry/animals/insect-kinds.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCrawlerMill } from 'roamwright/rendering/animals/crawler-pack.js';

const ants = createCrawlerMill({ ...insectCrowd('ant'), count: 40, material: () => new THREE.MeshStandardMaterial(), eye });
scene.add(ants.mesh);
ants.update(seconds, 0, 0, 0.6, groundAt); // about (0, 0), within 0.6 m
```

**Gives back:** `mesh` to add to the scene and `update` to call each frame; other options go to `createCrawlFlight`.

## The head of a killed beast, or its skin with the head on

`createBeastSkin` of `rendering/animals/beast-remains.js` ([Wholes](whole.md)). What is left of a beast somebody has killed: its head, held or thrown down, and its skin with the head still on it (geometry/animals/pelt.js).

```js
import { createBeastSkin, createBeastTrophy } from 'roamwright/rendering/animals/beast-remains.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';
import { beastHeadWork } from 'roamwright/rendering/animals/still-beast.js';

const head = atOnce(beastHeadWork({ look: { kind: 'hound', breed: 'bear', h: 1 }, long: 0.42, detail: 1 }));
scene.add(createBeastSkin(head, { sleepers: [0] }));
```

**Gives back:** The group, as `peltGeometry` lies.

## The horses of an army's camp that stand at their lines or lie on a battlefield

`createStillHerds` of `rendering/animals/still-herd.js` ([Groups and places](place.md)). Horses that stand or lie in numbers at a place (a camp's lines, a battlefield), drawn from a small stock of poses (rendering/animals/animal-still-cast.js) as instances, each with its own coat on the one skin they share. A builder puts them down one by one as it would cast them (rendering/animals/animal-horse-still.js), and nothing of a horse is shaped on the page: a camp of a hundred costs the frame a hundred matrices. Near the eye they are the full body, further off lighter skins (rendering/animals/static-beast-lod.js).

```js
import * as THREE from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createStillHerds } from 'roamwright/rendering/animals/still-herd.js';

const herds = createStillHerds({ camera, material: () => new THREE.MeshStandardMaterial() });
const herd = herds({ ticks: [] }); // the space the camp stands in
herd.standing(0, 0, -6, 1, [0.3, 0.2, 0.1], mulberry32(5), true); // x, y, z, the way it faces, its coat, and whether it grazes
await herd.raise(scene);
```

**Gives back:** Starts a herd in a space, whose `ticks` run every frame; its skins are not chosen while the space is `holding` what is raised in it back (rendering/batches/set-raise.js), for whoever holds it shows it.

## The poses of a grazing beast baked on another core for a herd of hundreds

`herdWork` of `rendering/animals/animal-herd-cast.js` ([Groups and places](place.md)). Casts a beast's poses for a grazing herd: its skin standing, its head at several heights, and the moments of its walk, as arrays a worker can hand over.

```js
import { herdWork } from 'roamwright/rendering/animals/animal-herd-cast.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const cow = { build: 'cow', coat: 0x6b4a30, size: 1, speed: 1, moments: 2, rests: ['graze'] };
const beast = atOnce(herdWork({ ...cow, levels: [{ skin: 1, cell: 0, from: 0 }] }));
```

**Gives back:** In steps (runtime/frames/in-steps.js). **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-today/worker.js](../../examples/istanbul-today/worker.js).

**Made of:**

- `rendering/animals/bird-cast.js`: A walking bird cast in still poses for an instanced herd (animal-herd-cast.js), as a yard's hens are: its skin put through its bones at each moment.

## Winged monkeys, or an ape with a bat's wings

`primateFlierWork` of `rendering/animals/primate-flier.js` ([Parts](part.md)). The shape of an ape on the wing, for a swarm of them (`createSwarm`): its own light body hung under a bat's open wings, its arms drawn up and its legs trailing.

```js
import { createFlierShapes, createSwarm } from 'roamwright/rendering/animals/flier-swarm.js';
import { primateFlierWork } from 'roamwright/rendering/animals/primate-flier.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const shape = createFlierShapes({ build: () => atOnce(primateFlierWork({ breed: 'ape', h: 0.4 })) })('ape');
```

**Gives back:** The arrays, as `createFlierShapes` binds them.

## Winged monsters far off in the sky, light enough for a whole flock

`limbedFlier` of `rendering/animals/limbed-flier.js` ([Groups and places](place.md)). A limbed beast with wings (geometry/animals/limbed-wing.js) as one of a flock seen from afar (rendering/animals/flocks.js): its own skin, light, with its wings spread and its legs laid back, in place of a shape drawn for the distance.

```js
import { DRAKE, DRAKE_MANNER } from 'roamwright/geometry/animals/drake-build.js';
import { limbedFlier } from 'roamwright/rendering/animals/limbed-flier.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const shape = atOnce(limbedFlier(DRAKE, { manner: DRAKE_MANNER })); // for a flock: `createFlock`
```

**Gives back:** Gives at its end what a flock's look takes as its `shape`: the arrays, as wide across the wings as every bird of a flock, and how far out its shoulders and its wrists are. A worker may hand them over.

## Inner parts that several share

- `rendering/animals/animal-canine-cast.js`: A herd's canine (a street dog, a cat: a breed on the four-legged skeleton, geometry/animals/canine-body.js) cast as still poses for the crowds (animal-herd-cast.js), as the rats of a swarm are: its walk at the herd's pace caught at even moments, and its rests at a halt, each a series from standing to the full of it: nosing at the ground, sitting, lying upright, asleep on its side or curled up.
- `rendering/animals/bird-geometry.js`: Turns a bird's plain arrays, which a worker can make, into the geometry the graphics card draws.
- `rendering/animals/wing-fold.js`: How a wing of skin lies when it is shut.
