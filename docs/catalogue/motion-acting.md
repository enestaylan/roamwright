---
title: motion/acting
---

# motion/acting

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/acting/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A beast of a film that carries somebody in its claw or its jaws

`createClawHold` of `motion/acting/held-by-beast.js` ([Parts](part.md)) places somebody in a beast's claw. Give it to `createLimbedActing` as `holds`.

```js
import { createClawHold } from 'roamwright/motion/acting/held-by-beast.js';
import { createLimbedActing } from 'roamwright/motion/acting/limbed-acting.js';

const caught = new Map(); // whom each beast holds
const holds = createClawHold({ whom: beast => caught.get(beast), palm: beast => beast.rig.bones.forePalmR });
const acting = createLimbedActing({ ground: (x, z) => 0, holds });
```

For a jaw hold, give the carrier's built figure a `carrySocket` on its jaw and the subject's built figure a `carryPoint` at the part its teeth hold. The `jaw` coupling keeps these points together after both figures pose. The subject keeps its initial heading relative to the carrier and stays awake. A limbed subject takes its hanging pose from the coupling.

```js
const hold = [12, 'couple', 'prey', 'carrier', 'jaw', 0.2];
const release = [16, 'uncouple', 'prey'];
const land = [16, 'move', 'prey', 5, 3, 0.6, ['ground', 0.02], 'ride'];
```

The final `couple` parameter is the number of seconds to close the hold. On release the subject keeps its last body transform. An immediate `ride` takes its velocity from the hold and eases to the authored landing.

**Gives back:** Called each frame before the beast moves: puts him in his place, and tells whether it holds him.

## A bound beast that still breathes, or a thing that stirs by itself

`breatheBound` of `motion/acting/stirring.js` ([Parts](part.md)). What hardly moves and yet lives, as one of a film's cast: a beast that hangs bound and breathes, its head and the end of its tail giving a little; a doll with something in it, which shifts its slight weight.

```js
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { breatheBound, createBoundActing } from 'roamwright/motion/acting/stirring.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';

const { group, rig } = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) });
breatheBound(group, { ribs: rig.bones.chest, gives: [rig.bones.neck, rig.bones.head] }); // once it hangs as it hangs
const { poseActor } = createFigurePose({ creatures: { captive: createBoundActing() } });
```

## A dog, a wolf or a great cat of my own that acts in a film

`createCanineActing` of `motion/acting/canine-acting.js` ([Parts](part.md)). An animal on the four-legged skeleton (rendering/animals/animal-canine-figure.js) as one of a film's cast: a dog, a wolf, a great cat, a bear. Its body rises and falls on its own legs, it prowls, guards, sits, cowers and strikes as a scene asks, and dead it lies on its side.

```js
import { createCanineActing } from 'roamwright/motion/acting/canine-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { wolf: createCanineActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `flees`, `bearing`, `place`.

## A dragon that flies, lands and fights in a film

`createWingedActing` of `motion/acting/winged-acting.js` ([Parts](part.md)). A great winged beast of limbs, a dragon, as one of a film's cast. A scene gives it a place for the middle of its body, in the air or on the ground; near the ground it stands on it. What it is asked by a pose: `strike`, it strikes with what it has, from the air with its talons; `guard`, `point` and `roar`; `skim`, it keeps the wing however low it goes; `carry`; `lie` and `dead`: killed in the air it falls, on the ground it goes over. It comes down feet first.

```js
import { createWingedActing } from 'roamwright/motion/acting/winged-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { dragon: createWingedActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `flier`, `motion`, `bearing`, `place`.

## A great reptile that fights, carries and flies in a film

`createSaurianActing` of `motion/acting/saurian-acting.js` ([Parts](part.md)). A great reptile on two legs (rendering/animals/saurian-figure.js), with arms or with wings, as one of a film's cast. What a scene asks by a person's pose: `guard` and `strike` (after `carry` it hurls what it held); `reach`, a hand goes out and closes; `carry`, it holds up what it has seized; `restrain`, something has hold of it and it staggers and claws; `prone`, thrown down and fighting to rise; `point`, it roars; `dead`. In the mood `pain` one arm hangs broken.

```js
import { createSaurianActing } from 'roamwright/motion/acting/saurian-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { raptor: createSaurianActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** One with wings needs `flier: true` beside them.

## A many-legged beast of my own that acts in a film

`createLimbedActing` of `motion/acting/limbed-acting.js` ([Parts](part.md)). A beast of any count of limbs (rendering/animals/limbed-figure.js) as one of a film's cast: it goes on its own legs where it is sent and does what a scene asks by a person's pose. `guard` and `strike`; `reach`, a hand goes out and closes; `carry`, it holds up what it has seized; `restrain`, it is held and rakes about it; `point` and `roar`; `prowl` and `crouch`, it slinks; `climb`, it goes up what is before it; `prone`, thrown down and fighting to rise; `lie` and `dead`.

```js
import { createLimbedActing } from 'roamwright/motion/acting/limbed-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { troll: createLimbedActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `motion`, `bearing`, `place`.

## A scorpion near the camera that walks and stings

`createScorpionActing` of `motion/acting/scorpion-acting.js` ([Parts](part.md)). A scorpion on its own skeleton (rendering/animals/scorpion-figure.js), or two locked together, as one of a film's cast: its legs step as far as it has gone, and in the pose `strike` its tail comes over.

```js
import { createScorpionActing } from 'roamwright/motion/acting/scorpion-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { scorpion: createScorpionActing() } });
```

**Gives back:** `motion`, `place`.

## A shark or a great fish that swims and strikes in a film

`createSwimmerActing` of `motion/acting/swimmer-acting.js` ([Parts](part.md)). A great fish on its skeleton (rendering/animals/fish-figure.js) as one of a film's cast: its strokes follow how far it is sent, it comes round no faster than a body in water can, and in the poses `strike` and `carry` it opens its jaws and tips up to feed.

```js
import { createSwimmerActing } from 'roamwright/motion/acting/swimmer-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { shark: createSwimmerActing({ kinds: { shark: { tips: 1.17, shakes: 0.15 } } }) } });
```

**Gives back:** `motion`, `place`.

## A swarm that settles, rises and follows in a film

`createSwarmActing` of `motion/acting/swarm-acting.js` ([Parts](part.md)). A swarm of small fliers as one of a film's cast: one actor is the whole swarm (rendering/animals/swarm-actor.js), which goes where the actor is sent. It is on the wing, or, of a kind that settles, down on its places until it is sent or told to `fly`.

```js
import { createSwarmActing } from 'roamwright/motion/acting/swarm-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { wasps: createSwarmActing({ settles: () => true }) } });
```

**Gives back:** `motion`, `place`.

## An ape that beckons, roars, climbs and shows what it holds

`createPrimateActing` of `motion/acting/primate-acting.js` ([Parts](part.md)). An ape (rendering/animals/primate-figure.js) as one of a film's cast. It walks on its knuckles, sits and strikes as its body does of itself; what else a scene asks by a pose is here: `reach`, it lifts one knuckle and beckons; `roar`; `climb`; lying down, it lies on its belly, and one that lies awake and is told whom to `watch` turns its head to them, waits, and then holds up what is in its fist for them to see. Dead, it lies on its side.

```js
import { createPrimateActing } from 'roamwright/motion/acting/primate-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { ape: createPrimateActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `bearing`, `place`.

## An ox or a sheep that grazes, tosses its horns, goes down and dies in a film

`createCattleActing` of `motion/acting/cattle-acting.js` ([Parts](part.md)). An ox, a sheep, a goat (rendering/animals/animal-cattle-figure.js `buildCattleFigure`) as one of a film's cast. It walks and grazes of itself, and takes a person's poses in its own way: `search`, its head down at the grass; `strike`, its head flung up as at a blow it gives with its horns; `crawl`, its hindquarters down, dragged by the rest; `kneel`, its forelegs gone too, down on its brisket; `dead`, over on its side.

```js
import { createCattleActing } from 'roamwright/motion/acting/cattle-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { ox: createCattleActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `bearing`, `place`.

## My beast to understand the poses my films ask of people

`createPoseWords` of `motion/acting/pose-words.js` ([Parts](part.md)). What a film asks of its people by a pose, told to a creature in its own words: a scene says `strike`, `lie` or `restrain` of whoever stands in it, and a beast's motion knows `strike`, `dead` and `held`.

```js
import { createPoseWords } from 'roamwright/motion/acting/pose-words.js';

const tell = createPoseWords({ strike: ['strike', 'bite'], dead: ['dead', 'lie'] });
tell({}, 'bite'); // { strike: true, dead: false }
```

**Gives back:** Sets every one of the words on `act`, true where the pose means it, and gives `act` back.
