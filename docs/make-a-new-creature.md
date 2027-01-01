---
title: Make a new creature
---

# Make a new creature

An animal, a monster or a beast of burden is told once, by its name, and then stands in a scene, walks, grazes, fights, falls, and goes in herds. You tell it in one of two ways: **a breed** is numbers over a horse, a cow, a dog, a bird, a fish, a wasp or another that is there; **a recipe** puts parts together, with two legs, four, six or none, and with wings if you like. [Make a new kind](make-a-new-kind.md) has the rules that all kinds keep.

## One that is there

```js
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';

const beast = await createCreature('grazer', { told: { trunk: { high: 1.6 }, coat: { color: 0x3a2c22 }, horns: null } });
scene.add(beast.group);

function frame(dt) {
  beast.group.position.z += 1.2 * dt; // it walks because it goes: its legs take their pace from the ground it covers
  beast.move(dt);
}
frame(1 / 60);
```

`told` changes this one alone. The name of a part leads to that part's words; `null` leaves a part out. The kinds that are there are in `CREATURE_NAMES` (`geometry/animals/creature-names.js`): `horse`, `draughtHorse`, `mule`, `cow`, `ox`, `sheep`, `goat`, `reindeer`, `bison`, `camel`, `grazer`, `wolf`, `hound`, `streetDog`, `lapdog`, `redFox`, `cat`, `tiger`, `bear`, `prowler`, `sixHanded`, `crow`, `gull`, `hen`, `duck`, `hawk`, `stork`, `shark`, `carp`, `dragon`, `wyvern`, `drake`, `snake`, `cobra`, `crocodile`, `raptor`, `bee`, `butterfly`, `spider` and more.

## A new breed of dog

```js
import { CANINE_EARS } from 'roamwright/geometry/animals/canine-ears.js';
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'river hound', {
  title: 'River hound',
  breed: { like: 'hound', leg: 0.57, girth: 0.92, ear: CANINE_EARS.streetDog, fur: 0.8 }, // only what differs
  high: 0.72, // metres to the withers
  coat: { color: 0x6f6a66, back: 0x37393d, belly: 0xb9b3a8 },
});
scene.add((await createCreature('river hound')).group);
```

`like` is any row of `CANINE_BREEDS` (`geometry/animals/animal-canine-breeds.js`), and the numbers a breed may change, with what each means, are in `CANINE_BASE` beside it. An ear is a row of `CANINE_EARS`, or one of your own like them. A wrong word is refused, and the message has the nearest right one.

## A new horse, cow or sheep

```js
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'fell pony', {
  title: 'Fell pony',
  breed: { like: 'horse', girth: 1.1, bone: 1.12, mane: 1.5, feather: 0.4 },
  high: 1.25, // metres to the withers
  coat: { color: 0x8a6a48 },
});
defineKind('creature', 'fell cow', { title: 'Fell cow', breed: { like: 'cow', horn: null, dewlap: 0.4 } });

const pony = await createCreature('fell pony', { told: { coat: { color: 0x4a3626 }, tack: { cloth: 0x6a2a26 } } }); // this one saddled
scene.add(pony.group);
```

`like` is a row of `HORSE_BUILDS` (`geometry/animals/horse-breeds.js`) or of `CATTLE_BUILDS` (`cattle-breeds.js`), or a breed of your own; the comment over each table tells its numbers. A cow, a sheep or a goat takes its colours from the `coats` of its breed, a horse from its `coat`, whose `seed` picks the white on its face and legs. The name serves everywhere a breed is asked for: `createCreature`, a herd, `rigHorse` for a rider's mount, and another breed's `like`.

## A new bird

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'cliff crow', {
  title: 'Cliff crow',
  breed: { like: 'crow', size: 1.2, tail: 0.24, bill: { length: 0.07 } }, // 1.2 times a crow, with a long tail
  coat: { color: 0x20242c, belly: 0x8d8a84, leg: 0xa8423c },
});

const crow = await createCreature('cliff crow');
crow.move(1 / 60, { graze: true }); // it pecks
crow.group.position.y = 12;
crow.move(1 / 60, { fly: true }); // move it on, turn it, and it beats its wings and leans into the turn
const flock = createBirdFlock({ count: 9, kind: 'cliff crow', lens: camera, random: mulberry32(7) });
```

What follows from a number and is not said goes with it: a larger bird is heavier, has broader wings and beats them more slowly. The numbers are those of `BirdKind` (`geometry/animals/bird-kinds.js`) with `size` and `neck`; `high` is metres as it stands. The one `color` of a coat colours all the feathers and leaves off the marks of the bird it is like; `belly`, `head`, `wing`, `flight` and the others of `PLUMAGE_WORDS` (`bird-plumage.js`) change a part. A herd of it, by `herdLook` below, pecks about a yard.

## A new fish or insect

```js
import { insectCrowd } from 'roamwright/geometry/animals/insect-kinds.js';
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import { movingHide } from 'roamwright/rendering/animals/creature-material.js';
import { createFishShoal } from 'roamwright/rendering/animals/fish-shoal.js';
import { createInsectSwarm } from 'roamwright/rendering/animals/insect-swarm.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'mud whiskerer', { title: 'Mud whiskerer', breed: { like: 'catfish', long: 2.2, deep: 1.2, barbels: 1.6 }, coat: { color: 0x6a5a3a } });
defineKind('creature', 'red dace', { title: 'Red dace', breed: { like: 'herring', long: 0.18 }, coat: { color: 0x9a5a48 } });
defineKind('creature', 'marsh hornet', { title: 'Marsh hornet', breed: { like: 'wasp', long: 0.04, stout: 1.2, wing: 1.3 }, coat: { mark: 0x9ac23a } });

const fish = await createCreature('mud whiskerer'); // its group is the middle of its body, in the water
fish.move(1 / 60, { strike: true }); // it opens its jaws
const path = (t, out) => out.splice(0, 3, 0.6 * t, -1, 0); // the shoal's middle at a time
const shoal = createFishShoal({ kind: 'red dace', count: 40, speed: 0.6, path, eye, material: movingHide }); // eye: where the viewer is
const swarm = createInsectSwarm({ ...insectCrowd('marsh hornet'), count: 30, manner: 'hover', anchors: [0, 1, 0], eye, material: movingHide });
```

Where somebody stands in the middle of it, `round: 0.35` (metres) has the swarm fly round about them and never through.

A fish's words are in `FISH_WORDS` (`geometry/animals/fish-kinds.js`), an insect's, a spider's and a crab's in `INSECT_WORDS` (`insect-kinds.js`): lengths in metres, the rest in shares of the one it is like. `insectCrowd` gives a crowd on foot its kind as well: spread it into `createCrawlerStream`, `createCrawlerMill` and the others of `rendering/animals/crawler-pack.js`.

### A great insect or a sea monster

An insect that is ridden, or seen from close by, is put together from `insect-parts.js`: `insectChest`, `insectHead`, `insectLimb`, `ringedTail` and `clearWing`. `shell-saddle.js` has seats for its riders, `shield-head.js` a flat head that is all mouth, and `barnacles.js` what grows on it. Each writes into one skin:

```js
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { clearWing, insectLimb, ringedTail } from 'roamwright/geometry/animals/insect-parts.js';
import { shellPad } from 'roamwright/geometry/animals/shell-saddle.js';

const builder = new HideBuilder();
ringedTail(builder, { from: [0, 1, 0], to: [0, 1.2, -3], thick: [0.3, 0.06], rings: 10, hues: [0x5e5030, 0x46385a], rim: 0x10161a });
for (const side of [-1, 1]) {
  insectLimb(builder, { joints: [[side * 0.2, 0.9, 0], [side * 0.7, 1.3, 0.3], [side * 0.8, 0, 0.4]], thick: [0.06, 0.04, 0.012], colour: 0x22342c, spines: 4 });
  clearWing(builder, { side, hinge: [0.25, 1.2, -0.1], long: 2.5, wide: 0.6, hues: { wing: 0xb9c4bb, knob: 0x18261f, spar: 0x22342c } });
}
shellPad(builder, { at: [0, 1.35, -0.3], long: 0.3, wide: 0.3, colour: 0x34271c, rim: 0x5a4430 });
const geometry = geometryOf(builder.parts({ skinned: false, limbs: true })); // each point of a wing carries how far out it lies, to beat it by
```

## A new dragon, snake or other reptile

A kind may be `like` another of parts, with only what is `told` otherwise:

```js
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'ice dragon', {
  title: 'Ice dragon',
  like: 'dragon',
  told: {
    neck: { long: 4.6 },
    wings: { span: 24, fingers: 6, scallop: 0.28 },
    horns: { long: 1.6, curl: -2.2 },
    cheeks: null, // no small horns at the jaw
    end: { shape: 'spikes', long: 1.2 }, // of its tail
    hide: { back: 0xa8b4bc, belly: 0xe0e6e6, mark: 0x5c6c78 },
  },
});

const dragon = await createCreature('ice dragon');
scene.add(dragon.group);
dragon.group.position.set(0, 40, 0);

function frame(dt) {
  dragon.group.position.z += 14 * dt;
  dragon.move(dt, { fly: 1 }); // it beats its wings and glides; { fly: 1, stoop: 1 } dives, { fly: 1, bank: 0.4 } leans into a turn
}
frame(1 / 60);
```

There are `dragon`, `wyvern` (two legs), `fourWinged`, `wingedSerpent` (no legs), `snake`, `cobra`, `lizard`, `crocodile` and `raptor`, all recipes (`geometry/animals/reptile-kinds.js`), so any part of one can be told, left out, or put on another beast. `drake` is one body measured as a whole, the best to see from near; it is a breed: `breed: { like: 'drake', hip: 1.4, neck: 1.3, span: 0.8, legs: 'hind', torn: 0.6, hide: { back: 0x33402a } }`. Its words are those of `DrakeBreed` (`drake-breeds.js`). `theropod` and `wingedHunter` are told whole too, and take the colours of their `hide`.

**Wings.** Put a `wings` part on `trunk.shoulders`, `trunk.middle` or `trunk.hips`; each more of them is another pair, up to eight, and beats a little after the one before (`moves: { wing: { after: 0.3 } }`).

**No legs.** `trunk: { part: trunk, pairs: 0, high: 0.1 }` is a body that lies on the ground, `high` its thickness, with a neck before it and a tail behind. It winds as it goes, and each part of it passes where the part before it has passed; it coils up to `rest`. `moves: { crawl: { waves: 2.5, bend: 0.8 }, neck: { stand: [-0.1, -0.5, -0.6, 0, 0.5, 0.9] } }` says how it winds and how it raises its neck: a turn for each bone from the root up, less than 0 for back, and the last for the head.

## A part alone

A feather for a hat, a ram's horn, a hawk's wing over a door: `birdPart(kind, part)` (`geometry/animals/bird-parts.js`) gives a bird's `head`, `wing`, `foldedWing`, `leg`, `tail` or `feather`, and `beastPart(kind, part)` (`breed-parts.js`) an `ear`, a `horn` or a `hoof` of a four-legged breed, each about the place where it was joined. `creaturePart('dragon', 'head')` (`creature-cut.js`) gives the `head`, `neck`, `headAndNeck`, `tail`, `wing`, `wings`, `foreLeg` or `hindLeg` of any beast of parts, the cut closed; `createCreature('dragon', { only: 'wing' })` gives the same part alive, moved by all the beast is told to do. `birdGeometry` and `geometryOf` make them meshes, `creatureMaterial()` draws them.

## A new beast from parts

This one has six legs.

```js
import { head, leg, neck, trunk } from 'roamwright/geometry/animals/creature-parts.js';
import { tail } from 'roamwright/geometry/animals/creature-tail.js';
import { coat, ears, horns } from 'roamwright/geometry/animals/creature-wear.js';
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'fen ox', {
  title: 'Fen ox',
  recipe: {
    trunk: { part: trunk, high: 1.5, pairs: 3, build: 1.15, hump: 0.14 },
    neck: { part: neck, on: 'trunk.neck', up: 0.3 },
    head: { part: head, on: 'neck.poll', long: 0.54 },
    hindLegs: { part: leg, on: 'trunk.hips', foot: 'cloven' },
    middleLegs: { part: leg, on: 'trunk.middle', foot: 'cloven' },
    foreLegs: { part: leg, on: 'trunk.shoulders', foot: 'cloven' },
    tail: { part: tail, on: 'trunk.dock', long: 0.9, brush: 0.2 },
    ears: { part: ears, on: 'head.brow' },
    horns: { part: horns, on: 'head.brow', long: 0.9, out: 1.2, curl: -1.4 },
    coat: { part: coat, color: 0x6b4a32, back: 0x35261c, long: 0.07 },
  },
});
scene.add((await createCreature('fen ox')).group);
```

Begin with the trunk; its size in metres sets the size of what stands on it, so most words can be left out. `trunk.middle` is a place for each pair of legs between the first and the last, and one `leg` part serves them all.

| Part      | Its joints                                                | What you will change most                                                                                                                                        |
| --------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trunk`   | `neck`, `shoulders`, `middle`, `hips`, `dock`, `back`     | `high`, `long`, `build`, `pairs` of legs, `hump`, `tuck` of the belly                                                                                            |
| `neck`    | `poll`                                                    | `long`, `up`, `arch`, `thick`, `hood`                                                                                                                            |
| `head`    | `brow`, `crown`, `nose`                                   | `long`, `wide`, `deep`, `snout`, `eyes`, `teeth`, and `shape`: `'grazer'`, `'reptile'`, `'dragon'`, `'crocodile'`, `'snake'`, `'lizard'`, or a table of your own |
| `leg`     | `foot`                                                    | `foot`: `'hoof'`, `'cloven'`, `'paw'`, `'claw'` or `'hand'`; `thick`, `toes`, `single`, `hangs` for an arm                                                       |
| `wings`   | `wrist`                                                   | `span`, `broad`, `sweep`, `fingers`, `scallop`, `torn`                                                                                                           |
| `tail`    | `tip`                                                     | `long`, `thick`, `up`, `brush`                                                                                                                                   |
| `ears`    | -                                                         | `long`, `wide`, `lift`                                                                                                                                           |
| `horns`   | - (on `head.brow` a pair, on `head.crown` or `.nose` one) | `long`, `out`, `back`, `curl`, `inward`, `rings`                                                                                                                 |
| `crest`   | -                                                         | `long`, `count`, `from` and `to` along the back                                                                                                                  |
| `tailEnd` | - (on `tail.tip`)                                         | `shape`: `'blade'`, `'club'`, `'sting'` or `'spikes'`; `long`, `wide`                                                                                            |
| `mane`    | -                                                         | `long`, `beard`, `back`                                                                                                                                          |
| `coat`    | -                                                         | `color`, `back`, `belly`, `pattern`, `long`                                                                                                                      |
| `hide`    | - (in the place of a coat)                                | `back`, `belly`, `size` and `raised` of its scales, `wrinkled`                                                                                                   |

The comment over each part, in `creature-parts.js`, `creature-wings.js` and `creature-wear.js`, tells all its words with their limits. A part of your own is made with `definePart`: it writes into a `CreatureShape` (`creature-shape.js`), which has the joints, the masses of flesh, the limbs, and a list `worn` of functions that draw what stands on the skin.

## How it moves

Nothing need be said: the legs, whatever their count, step in a wave from the hindmost on, and their stride comes from their length and from how fast the beast goes. A row's `moves` changes how: `stride`, `lift`, `sway`, `crouch`, `rear` and the others of `LimbedManner` (`motion/animals/limbed-pose.js`).

What it does is the second word of `move`:

```js
import { createCreature } from 'roamwright/rendering/animals/creature-figure.js';

const beast = await createCreature('grazer');
beast.move(1 / 60, { graze: true });
beast.move(1 / 60, { rest: true }); // it lies down, its legs under it
beast.move(1 / 60, { strike: true });
beast.move(1 / 60, { watch: { x: 4, y: 1.6, z: 9 } }); // it turns its head to a point
beast.move(1 / 60, { dead: true });
beast.move(1 / 60, {}, (x, z) => 0.1 * Math.sin(x)); // on uneven ground: its height at x and z
```

A dog or a cat also sits (`{ sit: true }`) and stands on guard (`{ guard: true }`); a horse told so stamps. To strike, a horse rears and an ox tosses its horns.

## In a film

The cast of a film takes the name as the `kind` of a look. Nothing of the creature is loaded before the film wants it.

```js
import { createCastManager, createCastStage, createFigurePose } from 'roamwright';
import { createCastCreatures } from 'roamwright/rendering/animals/cast-creatures.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'frost wyvern', { title: 'Frost wyvern', like: 'wyvern', told: { hide: { back: 0xa8b4bc, belly: 0xe0e6e6 } } });

const clock = { t: 0 };
const ground = (x, z) => 0;
const creatures = createCastCreatures({ ground });
const cast = createCastManager({
  camera,
  getElapsed: () => clock.t,
  resolvePlace: () => ({ x: 0, z: 0 }), // where a home's `at` is
  worldGround: ground,
  motion: createFigurePose({ ground, clock: () => clock.t, creatures: creatures.motions }),
  stage: createCastStage({ scene, creatures }), // and buildFigure, for its people
});
cast.buildActors({ wyrm: { look: { kind: 'frost wyvern', h: 0.6 }, home: { at: 'yard', d: [0, 8] } } }); // h: its size against its kind's
await cast.prepareCast(['wyrm']); // before the curtain rises

const { wyrm } = cast.actors;
cast.actorMoveTo(wyrm, 6, 8, 4); // it walks there in four seconds
function frame(dt) {
  clock.t += dt;
  if (clock.t > 5) wyrm.pose = 'strike';
  if (clock.t > 7) wyrm.fixY = 6 * (clock.t - 7); // a height of its own: it opens its wings
  cast.updateActors(dt);
}
frame(1 / 60);
```

A film tells it what it does by the poses it has for people: `strike`, `guard`, `sit`, `lie`, `graze`, `crouch`, `roar`, `carry`, `reach`, `restrain`, `prone`, `dead`; what a creature cannot do it leaves. The look's `told` changes this one alone.

A row whose `cast` names a module has its figure and its motions from there, fetched once, when the first of the kind is wanted: `cast: () => import('./kite.js')`. The module exports `build(look, seed, bodies)`, which gives the `group`, the `height` and the `kind`, and of `motion`, `bearing`, `place`, `flier` and `flees` what it needs (`CastCreature`, `rendering/animals/cast-creatures.js`; they are the `creatures` of `createFigurePose`). Without a `build` the engine's figure of that kind stays, and what the module does export takes the place of its motions.

A figure of your own making needs only its motions: `motion/acting/` has one for each family (`createLimbedActing`, `createWingedActing`, `createSaurianActing`, `createCanineActing`, `createPrimateActing`, `createCattleActing`, `createSwimmerActing`, `createScorpionActing`, `createSwarmActing`), each an entry for `creatures`. There too are the holds: `createClawHold` keeps somebody in a beast's fist, the `jaw` coupling keeps a built figure’s `carryPoint` in its carrier’s `carrySocket`, and `createBoundActing` lets a captive on a cross breathe (`createBoundFigure`). What a beast wears is a `dress` over its skin: `strapTrunk`, `hangBlades` and `bearTwinAxe` (`geometry/animals/beast-gear.js`), `meldBlade` for a sword grown to a forearm (`saurian-gear.js`).

Without a cast, place the creature from the scene's own time, and call `move` with what it does at that moment. `examples/scenes-hound.js` does this: a dog crosses the yard, sits down and watches a duel.

## A herd of it

A herd takes the name. Its skins and its stride are cast once and shared by all of them, so a hundred cost little more than ten.

```js
import { grazeHerd, mulberry32 } from 'roamwright';
import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';

const skins = createHerdSkins({ creatures: creatureHerd });
const members = grazeHerd(mulberry32(6), { count: 7, x: 20, z: 8, radius: 11, body: [2.2, 0.8] }); // body: its length and breadth, metres
const look = skins.herdLook('grazer');
// crowd.addCrowd(members, { tones: [0xffffff, 0xeadfd2], x: 20, z: 8, range: 340, kind: 'herd', beasts: look });
```

`addCrowd` is of `createCrowdSystem`. Give that the same `herdSkins: skins`, and `herdMaterial: () => creatureMaterial()` (`rendering/animals/creature-material.js`), by which the herd has its hair. The colours are laid over the coat: white leaves it as it is.

The herd of a horse, a cow, a sheep or a bird needs no `creatures: creatureHerd`: those are cast by what `createHerdSkins` has already.

The small world has five of its own in `examples/small-world-creatures.js`, and puts them on its shore and over its bay in `examples/small-world-life.js`.

## Off the page's thread

A skin takes a part of a second to make. A worker makes it with `atOnce(await creatureSkins(name, told))` (`geometry/animals/creature-families.js`, `runtime/frames/in-steps.js`), and `createCreature(name, { told, prepared })` takes what it sends. A worker that casts herds is handed what casts these: `herdWork(input, options, creatureHerd)`, with `creatureHerd` from `rendering/animals/creature-herd-cast.js`. Tell your kinds in one module that the page and its workers both import.

## What is not there yet

- **Scorpions, toads, seals and the small lizards and snakes that come by the hundred** are built by kits of their own, and have no name here. Those kits take rows ([How to extend a kit](architecture.md)).
- **Arms on a beast without legs** hang still: only one that has legs strikes and seizes with them.
- **Birds, fish and insects of parts.** They are breeds: numbers over one that is there. A form with fins or wings where none has them is a new table beside `CATFISH` (`fish-breeds.js`).
- **A herd in a bare hide** has its colours and its folds, and none of the scales that a figure of its own shows.
- **A herd in the air.** `creatureHerd` casts a beast's walk and its rests, not its flight; many far off fly as `createBirdFlock` or `limbedFlier` (`rendering/animals/limbed-flier.js`) have them.
- **Wings of feathers** belong to the birds; the `wings` of a recipe are of skin.
