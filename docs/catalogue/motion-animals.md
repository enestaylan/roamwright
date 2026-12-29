---
title: motion/animals
---

# motion/animals

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/animals/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bat's or a dragon's wing that folds and beats

`bindWing` of `motion/animals/wing-beat.js` ([Parts](part.md)). A wing of skin moved as one thing: how far it is shut, and how far it has swung about the line of the body. Whoever flies says those two; here they become the turns of its bones.

```js
import * as THREE from 'three';
import { bindWing, setWing } from 'roamwright/motion/animals/wing-beat.js';

const names = ['armL', 'foreL', 'handL', 'gripL'];
const bones = Object.fromEntries(names.map(name => [name, new THREE.Bone()]));
const folds = Object.fromEntries(names.map(name => [name, { open: [0, 0, 0, 1], closed: [0, 0.7, 0, 0.7] }]));
setWing(bindWing(bones, folds, 'L'), -1, { shut: 0.3, lift: 0.5 });
```

**Gives back:** The wing, for `setWing`.

## A beast of my own build made ready to walk

`bindLimbed` of `motion/animals/limbed-binding.js` ([Parts](part.md)). What a limbed beast is measured for before it can move (limbed-pose.js): its limbs, its knuckles, its mouth, and how high it stands.

```js
import { LIMBED_MANNERS, PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';
import { bindLimbed } from 'roamwright/motion/animals/limbed-binding.js';
import { createLimbedFigure } from 'roamwright/rendering/animals/limbed-figure.js';

const beast = createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, material });
const state = bindLimbed(beast, PROWLER, { ...LIMBED_MANNERS.prowler, stride: 0.8 }); // for `limbedPose`
```

**Gives back:** The state, which `limbedPose` moves on each frame: what it does now as shares from 0 to 1, its `gait`, and its `limbs`.

**Made of:**

- `motion/animals/limbed-gait.js`: The feet of a beast of any number of limbs.

## A beast that blinks and looks from one thing to the next

`blinkAt` of `motion/animals/creature-eyes.js` ([Parts](part.md)). What the eyes of a beast do on their bones (geometry/animals/creature-eye.js draws them, geometry/animals/beast-face.js says where they turn): they go from one thing to the next in quick jumps and rest between, ahead of the head; and the lids blink, now and then slowly, as a cat at its ease does. The eyes at the sides of a hoofed beast's head also turn about the way they look, so that the bar of the pupil stays level as the head goes down to the grass. All of it is a function of the time and the beast's own seed, so a pose asked for twice is the same.

```js
import { blinkAt } from 'roamwright/motion/animals/creature-eyes.js';

const shut = blinkAt(seconds, 0.4, 0.5); // 0 open to 1 shut
```

**Gives back:** 0 open, 1 shut.

## A beast with six legs, or two, that walks over rough ground, crouches and bites

`limbedPose` of `motion/animals/limbed-pose.js` ([Parts](part.md)). How a limbed beast (geometry/animals/limbed-body.js) carries itself. Its feet stay where they are set down (limbed-gait.js) and every limb is solved to its foot (limb-chain.js), so the trunk is free above them: it sways and flexes with its pace, sinks to stalk, rears to strike with one hand and then the other, seizes and holds, clings to a wall, goes over on its side and gets up. No Three.js: only the bones' own turns and the hips' place are written.

```js
import { LIMBED_MANNERS, PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { limbedPose } from 'roamwright/motion/animals/limbed-pose.js';
import { createLimbedFigure } from 'roamwright/rendering/animals/limbed-figure.js';

const beast = createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, material });
limbedPose(beast.rig, { x: 0, z: 0, yaw: 0 }, {}, { dt, t: seconds, ground: groundAt }); // each frame
```

## A bird that flaps, glides, lands or walks as its kind does

`flapPose` of `motion/animals/bird-gaits.js` ([Parts](part.md)). What a bird does, as poses (bird-pose.js): it flaps, glides, soars, springs into the air, comes in to land on braking wings, stands and looks about, walks with its head held still between thrusts, pecks and preens. Each writes a whole pose, so that any two mix. Those of the air stand about the middle of the shoulders; those of the ground about the ground beneath it; a landing ends, and a spring begins, in the very pose of one that stands, seen from the shoulders.

```js
import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
import { birdFrame } from 'roamwright/geometry/animals/bird-frame.js';
import { flapPose } from 'roamwright/motion/animals/bird-gaits.js';
import { POSE } from 'roamwright/motion/animals/bird-pose.js';

const frame = birdFrame(birdKind('raven')),
  pose = new Float32Array(POSE.count);
flapPose(frame, pose, 0.25); // a quarter through a wingbeat
```

**Gives back:** `pose`.

## A bone of a beast by its name, to hang something on or to move

`rememberBoneRest` of `motion/animals/quadruped-rig.js` ([Matter and motion](matter.md)). The skeleton a hound and a horse share: its bones by number, a rig made of them, bound to a skin, and where each bone rests.

```js
import * as THREE from 'three';
import { BONE, QUADRUPED_BONES, rememberBoneRest, restoreBoneRest } from 'roamwright/motion/animals/quadruped-rig.js';

const bones = Array.from({ length: QUADRUPED_BONES }, () => new THREE.Bone()), // a beast's own are its rig's `bones`
  jaw = bones[BONE.jaw];
rememberBoneRest(jaw);
jaw.position.y -= 0.02; // metres
restoreBoneRest(jaw); // back to where it was
```

**Gives back:** The remembered rest position.

## A dinosaur or a dragon of my own measured so that it can walk

`bindSaurian` of `motion/animals/saurian-binding.js` ([Parts](part.md)). What a saurian is measured for before it can move (saurian-pose.js): its legs, its tail, its jaws and how high it stands.

```js
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { saurianJoints } from 'roamwright/geometry/animals/saurian-landmarks.js';
import { bindSaurian } from 'roamwright/motion/animals/saurian-binding.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';

const manner = Object.values(SAURIAN_MANNERS)[0];
const beast = createSaurianFigure({ build: THEROPOD, manner, material });
const state = bindSaurian(beast, saurianJoints(THEROPOD), { ...manner, stride: 1.1 }, THEROPOD.hip); // for `saurianPose`
```

**Gives back:** The state, which `saurianPose` moves on each frame: what it does now as shares from 0 to 1 (`fight`, `down`, `air` and the like), its gait, and the bones it turns. The caller sets `gape`, the angle in radians the jaw is sculpted open by.

## A dog that sits, lies down, pants, looks at people and springs

`caninePose` of `motion/animals/animal-canine-bearing.js` ([Parts](part.md)). A canine's bearing: what its body does on top of its gait (motion/animals/quadruped.js moves the legs). It crouches before a spring and stretches through it, sits, lies down, lies dead, is thrown on its back; its head goes to what holds its attention; its jaw pants, snarls and bites; its ears, hackles and tail say the rest.

```js
import { caninePose } from 'roamwright/motion/animals/animal-canine-bearing.js';
import { buildCanineAtOnce } from 'roamwright/rendering/animals/animal-canine-figure.js';

const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7 }, material);
const wolf = { rig: dog.rig, group: dog.group, x: 0, y: 0, z: 0, yaw: 0, seed: 0.4, pose: 'sit', fixY: 0, cur: null };
caninePose(wolf, dt, seconds, null); // each frame
```

**Gives back:** How far its group should rise: nothing, since the body rises on its own legs.

**Made of:**

- `motion/animals/bearing-parts.js`: What the bearings of the four-legged kinds share (animal-canine-bearing.js, beast-bearing.js): a foot taken off the ground to a place of its own, and the turn of a head towards what holds the animal's attention.
- `motion/animals/beast-bearing.js`: The bearing of a cat, a bear, a rat, an ape or a boar: what its body does on top of its gait (motion/animals/quadruped.js moves the legs), as animal-canine-bearing.js is a dog's.
- `motion/animals/beast-habits.js`: What a cat, a bear, an ape, a rat or a boar does by itself when it stands and nothing holds it (motion/animals/beast-bearing.js poses it): each kin has its own round of habits, and each animal its own time and order of them.
- `motion/animals/canine-habits.js`: What a canine does by itself when it stands and nothing holds it (animal-canine-bearing.js poses it): it looks about, noses at the ground, pants, shakes itself from the ears back; and one at its ease sits down for a while, scratches itself behind the ear with a hind foot, or stretches and yawns.
- `motion/animals/creature-tongue.js`: A panting animal's tongue (geometry/animals/canine-tongue.js draws it): it slides out over the lower teeth, broadens as its blood comes, hangs down over the lip and bobs with the quick shallow breath; and it is drawn in again before the mouth shuts.
- `motion/animals/habit-draw.js`: Which of its habits an animal that stands is about, and since when: its time goes in turns, and each turn draws one habit by the shares they have.
- `motion/animals/primate-bearing.js`: What an ape's hands and feet do off the ground (motion/animals/beast-bearing.js holds the rest of its body): it sits with its arms on its knees or its knuckles before it, scratches its side, eats what it has picked up; and at a scene's word it beckons, holds a thing up in its fist, or lies on its belly.

## A dragon or a dinosaur to walk heavily, roar, bite and fall

`saurianMoment` of `motion/animals/saurian-pose.js` ([Parts](part.md)). How a saurian (geometry/animals/saurian-body.js) carries itself: a heavy animal on two legs. Its feet stay where they are set down; the trunk rides over the leg that bears it, the tail swings against every step and drags behind every turn, the head is held still by the neck. It guards, strikes with either arm in turn or with its jaws, seizes with one hand and hurls what it holds, fights to keep its feet, goes over on its side, and gets up. No Three.js: only the bones' own turns are written.

```js
import { saurianSkins } from 'roamwright/geometry/animals/saurian-body.js';
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { saurianMoment } from 'roamwright/motion/animals/saurian-pose.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const beast = createSaurianFigure({ build: THEROPOD, manner: Object.values(SAURIAN_MANNERS)[0], prepared: atOnce(saurianSkins(THEROPOD, {})), material });
saurianMoment(beast.rig, 0.25, true); // a quarter round a stride, for a still picture
```

## A dragon that banks into its turns and noses down as it falls

`flightAttitude` of `motion/animals/flight-attitude.js` ([Matter and motion](matter.md)). How a great flier holds itself in its path. No Three.js: only numbers on the actor are written.

```js
import { flightAttitude } from 'roamwright/motion/animals/flight-attitude.js';

const dragon = { x: 0, y: 40, z: 0, yaw: 0, height: 4 };
flightAttitude(dragon, dt, seconds, 1); // each frame, with how far it is off the ground
```

## A fish that swims with its whole body, faster beats for a faster fish

`beatsAt` of `motion/animals/fish-swim.js` ([Parts](part.md)). How a fish swims: a wave that runs back along its body faster than it goes forward, small at the head and widest at the tail. A tail sweeps 15 to 20 parts in a hundred of the length from side to side whatever the speed, and speed comes by how often it beats: three tenths of the way it goes in a beat (a Strouhal number of 0.3), and twice that for one that swims like an eel.

```js
import { SWIMS, beatsAt } from 'roamwright/motion/animals/fish-swim.js';

const { tail } = SWIMS;
const beats = beatsAt(tail, 1.5); // a second, at one and a half lengths a second
```

## A flood of rats or locusts that pours along the ground

`createCarpetFlight` of `motion/animals/flier-carpet-flight.js` ([Groups and places](place.md)). Flowing ground-carpet swarm motion: hundreds of small creatures pouring along a heading in a tapered carpet over arbitrary terrain, weaving laterally, climbing over one another in the thick of the tide, optionally trailing and milling behind a moving lead, and bucketing each creature into its distance level of detail and stride moment. Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.

```js
import { createCarpetFlight } from 'roamwright/motion/animals/flier-carpet-flight.js';

const flood = createCarpetFlight({ count: 300, length: 30, width: 4 });
```

**Gives back:** `place` writes each creature's matrix counted from `base`, where the meshes stand.

## A four-legged beast that walks, trots and gallops as its speed asks

`stepRig` of `motion/animals/quadruped.js` ([Parts](part.md)). A four-legged body in motion: the skeleton a hound and a horse share, and what moves it. A foot is planted in the world and stays where it was put while the body passes over it; when its turn comes it is lifted, carried to where it will next be needed and set down again. Each leg is then solved back from its foot to its shoulder or hip (`quadruped-legs.js`), so no paw or hoof slides, on a slope, in a turn, or while the pace changes. Which foot's turn it is comes from the gait (`quadruped-gaits.js`): the order and timing of the four footfalls, chosen by the speed against the leg's length. The body's rise and fall, its rocking, its banking into turns, its sway over the feet that carry it, and the flexing of its back follow from which feet those are. Bones: 0 root, 1 hips, 2 chest, 3-4 neck, 5 head, 6 jaw, 7-8 ears (left, right), 9 lip, then four to a leg (upper, lower, cannon or pastern, foot) for the fore left, fore right, hind left and hind right, 26-28 the tail, 29 the crest (the tips of hackles or a mane). A creature drawn with one skin (geometry/animals/creature-skin.js) has more: the ribs, which breathe; a third to its neck; a shoulder blade each side, which its foreleg hangs from; five along the crest that hang its mane, one its forelock, and a fourth to its tail. A canine's skeleton, that of the clawed beasts on it, and those of the horses and the cattle have four more on their heads: the eyeballs and the upper lids.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { stepRig } from 'roamwright/motion/animals/quadruped.js';
import { buildCanineAtOnce } from 'roamwright/rendering/animals/animal-canine-figure.js';

const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7 }, material);
stepRig(dog.rig, { x: 0, y: 0, z: 0.05, yaw: 0, s: 1, ground: groundAt }, dt); // each frame, where it is now
```

## A frog or toad that sits, breathes and hops off

`toadPose` of `motion/animals/toad-pose.js` ([Parts](part.md)). How a toad sits, breathes and leaps.

```js
import { toadPose } from 'roamwright/motion/animals/toad-pose.js';
import { createToadFigure } from 'roamwright/rendering/animals/toad-figure.js';

const toad = createToadFigure({ h: 0.08 }, material);
const hopper = { ...toad, x: 0, z: 0, yaw: 0, speed: 0.3, seed: 0.2 };
toadPose(hopper, {}, dt, seconds); // each frame
```

## A herd drawn as copies of one mesh whose legs still move one by one

`markLegs` of `motion/animals/leg-weights.js` ([Matter and motion](matter.md)). Which leg each point of a four-legged skin goes with, and how far: what lets a beast cast in one piece move its legs one by one again (rendering/bodies/pose-legs.js). Worker-safe.

```js
import { markLegs } from 'roamwright/motion/animals/leg-weights.js';
import { buildCanineAtOnce } from 'roamwright/rendering/animals/animal-canine-figure.js';

const dog = buildCanineAtOnce({ breed: 'hound', h: 0.6 }, material);
markLegs(dog.hi.geometry); // now has `aLeg`
```

**Gives back:** The same.

## A herd whose hoofs do not slide over the ground

`herdFeet` of `motion/animals/herd-feet.js` ([Parts](part.md)). The feet of one beast of a herd, each by itself (rendering/animals/crowd-herd.js draws them): a foot on the ground stays where it was set down in the world, whatever the body does over it; it is lifted in its turn by the gait, or when it is left behind, and set down where the body will next need it. So a beast sets off, stops, turns and moves on over its grass by steps. Every foot is told as a place in its kind's cast stride, how much of that stride's pose its leg takes, and what is left between that pose's foot and the real one. Allocates nothing; worker-safe.

```js
import { herdFeet } from 'roamwright/motion/animals/herd-feet.js';

const feet = herdFeet(); // kept by each beast
```

## A horse led by the bridle, or running off without its rider

`slowsFrom` of `motion/animals/loose-horse.js` ([Parts](part.md)). How a horse goes with nobody in its saddle: led by the bridle, down and sliding on, or running out what pace it had. The figures' horses (mount-actions.js) are led by the same step as those a scene's forecast has (saddle-forecast.js). Metres, radians and seconds. Pure: no Three.js, no DOM.

```js
import { createLooseHorses, slowsFrom } from 'roamwright/motion/animals/loose-horse.js';

const horses = createLooseHorses();
const slowing = slowsFrom(9); // metres a second lost in a second
```

## A horse or an ox that walks round a bend and does not spin on the spot

`curveBetween` of `motion/animals/beast-way.js` ([Parts](part.md)). The way of a beast that turns as it walks: no four-legged animal spins on the spot, so its round of halts (motion/crowds/crowd-routine.js), laid out as straight legs, is walked in curves. Each leg leaves its halt the way the beast stands there, bends round to the next, runs straight, and bends into the way it will stand: the shortest such line of two arcs and a straight between them. Worker-safe.

```js
import { alongCurve, curveBetween } from 'roamwright/motion/animals/beast-way.js';

const curve = curveBetween(12, 4, 0, 1.2, 3); // to a place 12 m aside, there facing 1.2, no tighter than 3 m
const at = { x: 0, z: 0, yaw: 0 };
alongCurve(curve, 5, at); // five metres on
```

## A horse that is shot or stumbles and goes down

`HorseFall` of `motion/animals/horse-fall.js` ([Parts](part.md)). A horse, or another beast on four legs, that goes down by its weight: the forehand drops as its legs give, the quarters after it, the trunk goes over its folded legs like a post without a foot, strikes with the barrel and slides on with what speed it had, and the neck and the head come down last. By numbers alone: motion/animals/horse-action.js puts the legs and the neck on it, motion/people/mount-actions.js places the beast. It steps by fixed slices of time, so one fall is the same each time it is played.

```js
import { HorseFall } from 'roamwright/motion/animals/horse-fall.js';

const fall = new HorseFall(); // one for each horse
```

## A horse that nods as it walks, turns its ears, grazes and lies down

`horsePose` of `motion/animals/animal-bearing.js` ([Parts](part.md)). A horse's bearing on top of its gait (motion/animals/quadruped.js moves the legs): the neck that nods with the walk, leads rein turns and reaches out at a gallop, asynchronous ears that swivel and flick, a multi-joint tail that swishes and streams, a hind leg rested with settled hip weight at a halt; and the moments of its stride as plain geometry, for the hundreds of a troop.

```js
import { horsePose } from 'roamwright/motion/animals/animal-bearing.js';
import { rigHorseAtOnce } from 'roamwright/rendering/animals/animal-horse-figure.js';

const horse = rigHorseAtOnce(material, { hex: 0x6a4a30, build: 'horse', detail: [1, 0] });
horsePose(horse, dt, seconds, 1.4); // each frame, at a walk: metres a second
```

**Gives back:** How far the saddle has risen this frame, in metres.

## A horse that rears, stamps, bucks or shies at a noise

`standingAct` of `motion/animals/horse-action.js` ([Parts](part.md)). Scene cues laid over the ordinary quadruped gait: a rear, a founder, a stamp, a buck, a head toss and a start at a noise. Distances in a pose are relative to the horse's leg length. A buck and a toss are laid over any pace, so a running herd's stallions can buck and fling their heads as they go.

```js
import { standingAct } from 'roamwright/motion/animals/horse-action.js';

const act = standingAct(0.4, seconds); // what a horse left standing does now: it shakes itself, scratches or does nothing
```

**Gives back:** The cue for `horsePose`: one record, written again at the next call.

## A mane and a tail that swing, and shoulders that slide under the hide

`createSway` of `motion/animals/creature-sway.js` ([Parts](part.md)). What moves on a creature of one skin beside its gait and its bearing (motion/animals/quadruped.js, motion/animals/animal-bearing.js): the shoulder blades that slide over the ribs with each foreleg's reach, the ribs that breathe, and the long hair. A mane, a forelock and a tail each hang from bones of their own, which are weights on springs: they come to rest pointing at the ground whatever the neck under them does, swing on past it when it stops, lift as the body drops from under them and stream back at speed.

```js
import { createSway } from 'roamwright/motion/animals/creature-sway.js';

const horse = { sway: createSway(), maneSide: 1 }; // kept by the beast for `swayCreature`
```

**Gives back:** A new record, all hanging still.

## A perched bird to look about, preen and call

`birdBearing` of `motion/animals/bird-bearing.js` ([Parts](part.md)). How a bird that is a figure of its own bears itself (rendering/animals/bird-figure.js): it stands and looks about in quick turns of its head, pecks or preens now and then, walks when it is moved slowly and bounds when it is moved fast, springs up and comes down when its pose is changed to flight and back, beats and glides as it flies, and opens its bill as it speaks.

```js
import { birdBearing } from 'roamwright/motion/animals/bird-bearing.js';
import { createBirdFigure } from 'roamwright/rendering/animals/bird-figure.js';

const raven = createBirdFigure({ kind: 'raven', height: 0.6, material });
birdBearing({ ...raven, pose: 'perch', seed: 0.3 }, {}, dt, seconds); // each frame
```

## A scorpion or a spider that walks on eight legs

`scorpionGait` of `motion/animals/scorpion-gait.js` ([Parts](part.md)). The walk of a scorpion: eight legs that take turns, the pincers and the tail held.

```js
import { scorpionLayout } from 'roamwright/geometry/animals/scorpion.js';
import { scorpionGait } from 'roamwright/motion/animals/scorpion-gait.js';
import { createJointedFigure } from 'roamwright/rendering/bodies/jointed-figure.js';

const layout = scorpionLayout({ length: 0.1 });
const { bones } = createJointedFigure({ joints: layout.joints, geometry, material });
const walk = scorpionGait(layout, bones);
walk(seconds, 0.4, 0); // it has gone four tenths of its own length, and threatens nobody
```

**Gives back:** Seconds, the way gone since in its own lengths, how hard it threatens and how closely its claws are folded (0 to 1).

## A serpent or a worm that winds along the ground and coils up

`bindLegless` of `motion/animals/legless-pose.js` ([Parts](part.md)). How a beast without legs goes (limbed-pose.js hands it here): it winds, and every part of it passes where its neck has passed; it lies along the ground it is on, coils up to rest, raises its neck to threaten and throws it out to strike, and rolls over dead. In the air its waves run down it and its wings, if it has any, bear it. No Three.js: only the bones' own turns and the place of the hips' bone are written.

```js
import { bindLegless } from 'roamwright/motion/animals/legless-pose.js';

const joints = { hips: [0.1, 0], spine: [0.1, 0.3], chest: [0.1, 0.6], neck: [0.1, 0.8], neck2: [0.1, 0.9], poll: [0.1, 1] };
const build = { legless: true, hip: 1, joints, trunk: [[0.1, -1], [0.1, 0.9]], head: { long: 0.1 } };
const chain = bindLegless({}, build); // with the figure's bones by name
```

**Gives back:** What `leglessPose` moves on; null for a build that has legs.

## A snake whose body follows its head round every bend

`SerpentPath` of `motion/animals/serpent-path.js` ([Parts](part.md)). How a snake goes: it bends to either side and pushes from its bends, and every part of it passes where its head has passed. The head swings about the way it means to go by a wave of the distance it has gone, so the path is a winding line and the body lies on it.

```js
import { SerpentPath } from 'roamwright/motion/animals/serpent-path.js';

const path = new SerpentPath({ length: 1.6 });
```

## A troop of flying riders on a set way, with the camera beside them

`createCompanyFlight` of `motion/animals/company-flight.js` ([Groups and places](place.md)). Scripted company flight paths and ride-along camera track rows: flies a staggered company of winged mounts or craft along per-member polyline routes, skimming and decelerating smoothly to a landing slot, resting while passengers dismount, leaping skyward, and wheeling onto a common departure route. All departure paths and apexes are precomputed once at construction so per-frame `createCompanyFlight` pose evaluation allocates nothing. Worker-safe.

```js
import { createCompanyFlight } from 'roamwright/motion/animals/company-flight.js';

const company = createCompanyFlight({ ways: [{ points: [[0, 30, -160], [0, 20, -60], [40, 25, 80]] }, { points: [[8, 30, -164], [8, 20, -64], [48, 25, 76]] }] });
const pose = company.poseAt(1, 4, {}); // the second of them, at the fourth second
```

**Gives back:** `count`, `poseAt`, `landing`, `rideCamera`. **Shown by:** [scenes-flight.js](../../examples/scenes-flight.js).

## Bats, small birds or mice in number, each on a way of its own

`createSwarmFlight` of `motion/animals/flier-swarm-flight.js` ([Groups and places](place.md)). Small creatures in number: birds and bats that flap from perch to perch, and small animals that run about on the ground. It works out where each is; `rendering/animals/flier-swarm.js` draws them.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createSwarmFlight } from 'roamwright/motion/animals/flier-swarm-flight.js';

const flight = createSwarmFlight({ count: 20, anchors: [0, 4, 0, 8, 5, 2, 3, 6, 9], random: mulberry32(3) });
const matrices = new Float32Array(20 * 16);
flight.place(seconds, matrices);
```

**Gives back:** `flap` holds each flier's [phase, beat]: beat 1 beating hard, a share of it gliding, below 0 sat with its wings folded. `place(t)` writes every flier's matrix (16 numbers each) for the time t in seconds into `matrices`, counted from `base` (where their mesh stands), and its beat into `flap`.

## Butterflies by day and moths by night wherever the visitor goes

`createLandAirFlight` of `motion/animals/flier-flight-air.js` ([Groups and places](place.md)). Ambient air life across a land: grid-anchored day and night insect/hunter swarms near the viewer, site-bound flocks (harbour gulls, coastal birds) gated by distance, and a daytime soaring kettle that drifts slowly toward the viewer. Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.

```js
import { mothBody } from 'roamwright/geometry/animals/scale-winged.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createLandAirFlight } from 'roamwright/motion/animals/flier-flight-air.js';
import { bindFlierShape, createSwarm } from 'roamwright/rendering/animals/flier-swarm.js';

const anchors = new Float32Array(12),
  moths = createSwarm({ shape: bindFlierShape(mothBody()), time: { value: 0 }, count: 12, manner: 'hop', anchors, random: mulberry32(3) });
const tick = createLandAirFlight({ hash: createHash(5), ground: groundAt, swarms: [{ anchors, up: 1.2, night: true, swarm: moths }] });
tick(eye.x, eye.y, eye.z, seconds, dt, 1); // each frame: the viewer, the time and how much of the night there is
```

## Cattle and horses of a crowd that lie along the hill they stand on

`slopeUnder` of `motion/animals/beast-slope.js` ([Parts](part.md)). How a beast of a crowd lies to the ground it stands on: tipped nose up or nose down along the slope from its hind feet to its fore feet, where one drawn level would stand with its quarters in the hill and its forefeet in the air.

```js
import { slopeUnder } from 'roamwright/motion/animals/beast-slope.js';

const cow = { s: 1, dir: 0.4 };
const tip = slopeUnder(cow, { x: 4, z: 2 }, { ground: (x, z) => z * 0.2 }, seconds); // radians, nose down above 0
```

**Gives back:** Radians, nose down more than none.

## Crows that wheel over a tower, settle on it and scatter at a noise

`createFlockCloud` of `motion/animals/flier-flight-roost.js` ([Groups and places](place.md)). Roosting, orbiting, gathering, and scattering behaviours for bird flocks over landmarks, plus hearth chimney smoke selection from building roofs. Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.

```js
import * as THREE from 'three';
import { createFlockCloud } from 'roamwright/motion/animals/flier-flight-roost.js';

const flock = { mesh: new THREE.Group(), update() {}, reach: height => height }; // a page's own is `createBirdFlock`'s
const crows = createFlockCloud(flock, { start: 120, ring: 40, gathered: 6, floor: 2, low: 5, wheel: 10 });
crows.show();
crows.gather();
crows.tick(dt, 0, 0, 0, 1); // each frame: about (0, 0, 0)
```

**Gives back:** `show`, `gather`, `descend`, `scatter`, `hide`, `tick`.

## Dragons or giant birds that fly rounds over a place in a wedge

`createEchelonFlight` of `motion/animals/flier-flight-echelon.js` ([Groups and places](place.md)). Orbiting echelon flight for wings of large fliers: smooth circular rounds with slow breathing radius, vertical bob, terrain clearance, optional overhead clearance, realistic bank angle from speed and radius, and staggered beat/glide cycles. Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createEchelonFlight } from 'roamwright/motion/animals/flier-flight-echelon.js';

const rounds = createEchelonFlight({ center: { x: 0, z: 0 }, wings: [{ off: [0, 0], r: 100, up: 40, turn: 1, phase: 0 }], ground: groundAt });
const leader = rounds.poseAt(0, 0, seconds); // the first wing, its first flier
```

**Gives back:** `poseAt`, `beatAt`, `setBaseY`.

## Ears that turn to a sound and flick at flies, a nose that sniffs

`earHears` of `motion/animals/creature-face.js` ([Parts](part.md)). The small movements of a beast's face while it lives (motion/animals/creature-eyes.js has its eyes'): each ear turns by itself to what it hears and flicks at a fly, and the nose works in short bursts, the pads and their whiskers with it. All of it is a function of the time and the beast's own seed.

```js
import { earHears, noseWorks } from 'roamwright/motion/animals/creature-face.js';

const ear = earHears(seconds, 0.3, 0); // the left one, 0 to 1
const nose = noseWorks(seconds, 0.3);
```

**Gives back:** The share of its turn.

## Feet that stay put on the ground for a machine or a creature on two legs

`createPlantedGait` of `motion/animals/planted-limb.js` ([Matter and motion](matter.md)). Feet that stay where they are set down, for figures and creatures that have not a person's or a beast's own gait.

```js
import { createPlantedGait } from 'roamwright/motion/animals/planted-limb.js';

const gait = createPlantedGait({ stride: 1.2, radius: 0.2 });
```

## Flies round a head, bees at flowers, butterflies over a meadow

`createInsectFlight` of `motion/animals/insect-flight.js` ([Groups and places](place.md)). How small animals fly about a place, each in its own way and none of them leaving it. A path is two journeys laid on one another, each from one scattered point to the next: a slow one over the whole room of the swarm and a quick short one, by which flies hang and dart, moths jink and butterflies bob. Where one is at a time is worked out from the time alone, so a film may start at any moment of it.

```js
import { createInsectFlight } from 'roamwright/motion/animals/insect-flight.js';

const flies = createInsectFlight({ count: 12, manner: 'hover', anchors: [0, 1, 0], beat: { rate: 12 } });
```

## Gulls over a harbour or crows over a field that come down on the roofs

`createBirdFlight` of `motion/animals/bird-flight.js` ([Groups and places](place.md)). How a flock flies, bird by bird, about a place it is given anew each frame: gulls and crows wheel, each on a round of its own, beating a while and gliding a while; vultures ride the air on held wings and seldom beat them; pigeons and starlings keep together and turn as one. Birds with a perch each leave it one after another when the visitor comes near, and come back when it is quiet. Arithmetic only, with nothing allocated in a frame.

```js
import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBirdFlight } from 'roamwright/motion/animals/bird-flight.js';

const flock = createBirdFlight({ count: 12, kind: birdKind('raven'), size: 1, random: mulberry32(4), perches: [[4, 6, 0], [6, 6, 1]] });
```

**Gives back:** The `birds`, and what moves them on and reads their poses.

**Made of:**

- `motion/animals/bird-ground.js`: What a bird does while it stands: it looks about in quick turns of the head with a stillness between them, draws its head down and rests, pecks two or three times, or draws its bill through its feathers.

## Horses and dogs that start at an explosion or a scream

`createBeastFright` of `motion/animals/beast-fright.js` ([Parts](part.md)). How a scene's beasts take fright at a blast, a scream or somebody going down: each after a delay of its own, as the people do (stage-reactions.js). A horse under a rider, or held by one, shies on the spot with its head to the noise, throws its head up if it is on its way, and close to a blast may rear; its rider keeps it there. A dog that is nobody's fighter runs off, stands cowering for a while, and is itself again. Blows are the business of people: a horse among fighters does not mind each one.

```js
import { createHash } from 'roamwright/math/numbers/random.js';
import { createBeastFright } from 'roamwright/motion/animals/beast-fright.js';

const takeFright = createBeastFright({ noticed: () => null, mounts: { cue() {}, idle: () => true }, creatures: {}, newMove() {}, hash: createHash(3) });
takeFright(actor, dt, seconds); // each frame, for each beast
```

**Gives back:** takeFright(actor, dt, t): once a frame for each of a scene's cast, before it is posed.

## How cows, sheep, goats and bison walk, each in its own way

`CATTLE_HABITS` of `motion/animals/cattle-habits.js` ([Parts](part.md)). How the legs of cattle go and their gaits (motion/animals/quadruped-gaits.js), each kind's own, held to those measured (tools/beast-gaits.cjs): all of them walk in the order hind left, fore left, hind right, fore right. A cow trots on its diagonals; a camel paces, the two legs of a side together; a sheep, a goat and a bison go from the trot to a gallop. `quartersFirst`: they get up hind legs first; `lieDepth`: how far the back comes down when they lie, against the leg; `graze`: how far a forefoot steps out, against the leg, and the forehand is let down, radians, to reach the grass; `trunk`: how far haunch and chest roll and turn over the legs (motion/animals/trunk-sway.js); `nod`: how far the neck goes up and down with each step of a walk, radians, with the croup (`nodWith` 1) or the withers (0).

```js
import { CATTLE_HABITS } from 'roamwright/motion/animals/cattle-habits.js';

const kinds = Object.keys(CATTLE_HABITS);
```

**In `CATTLE_HABITS`:** `cattle`, `sheep`, `goat`, `bison`, `camel`.

## Hundreds of birds that each flap, soar or sit on their own

`birdRows` of `motion/animals/bird-rows.js` ([Groups and places](place.md)). Every pose a flock of a kind takes, worked out once and laid out in rows, twelve numbers to a bone (three rows of a matrix), for the graphics card to read and mix between two of them (rendering/animals/bird-flock.js). A row is asked for by a number, and one between two rows is a mixture of both.

```js
import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
import { birdFrame } from 'roamwright/geometry/animals/bird-frame.js';
import { birdRows } from 'roamwright/motion/animals/bird-rows.js';

const rows = birdRows(birdFrame(birdKind('raven'))); // twelve numbers to a bone, for a texture
```

**Gives back:** `ROW.count * ROW_LENGTH` numbers; shared, so do not change them.

## Moths round the lamps at night

`createLampSwarmFlight` of `motion/animals/flier-lamp-swarm.js` ([Groups and places](place.md)). Night-time insect swarms orbiting the nearest light points (street lamps, lanterns, torches) within reach of the viewer. Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.

```js
import * as THREE from 'three';
import { createLampSwarmFlight } from 'roamwright/motion/animals/flier-lamp-swarm.js';

const anchors = new Float32Array(12 * 3),
  moths = { mesh: new THREE.Group(), update() {}, glow: new THREE.Color() }; // a page's own is `createSwarm`'s, given these anchors
const tick = createLampSwarmFlight({ swarm: moths, anchors, points: [{ x: 0, y: 4, z: 0 }, { x: 18, y: 4, z: 2 }] });
tick(eye.x, eye.y, eye.z, seconds, 1); // each frame, by night
```

## Rats or ants that run along with somebody, or lizards that dash up a wall

`createCrawlerPackMotion` of `motion/animals/crawler-pack.js` ([Groups and places](place.md)). Pack-crawler motion solver: moves a group of ground crawlers together with a parent anchor, tracking heading and speed (ignoring teleport jumps), loosely wandering each member around its pack slot, turning smoothly into the heading, and clamping each body to the terrain below it (its steps come of the way it goes, rendering/animals/walker-crowd.js). Beside the pack, `createWallCrawlerMotion` drives crawlers that dash a little way along a vertical wall and wait. Worker-safe arithmetic only (no Three.js dependency) and zero per-frame allocations.

```js
import { createCrawlerPackMotion, createWallCrawlerMotion } from 'roamwright/motion/animals/crawler-pack.js';

const pack = createCrawlerPackMotion();
const lizards = createWallCrawlerMotion({ count: 6, height: 3 });
```

**Gives back:** `members`, `step`.

## Small fish that turn together as one shoal

`createShoal` of `motion/animals/shoal-swim.js` ([Wholes](whole.md)). How a shoal goes: as one. Every fish goes the way the shoal goes, each in a place of its own in it that does not swing about as the shoal turns: they turn where they are, the turn running through them from the fore side back, so none ever comes nearer another than when they set out. Neighbours keep about a body's length apart, as herring and minnows do (an estimate).

```js
import { createShoal } from 'roamwright/motion/animals/shoal-swim.js';

const shoal = createShoal({ count: 40, length: 0.2 });
```

**Gives back:** `fish`, one record to each; `places`, where each keeps itself; and `reach`, the shoal's half size, metres.

## Spiders, rats or beetles that burst out of one place and are gone

`createCrawlerScatterMotion` of `motion/animals/crawler-scatter.js` ([Parts](part.md)). How a crowd of crawlers runs apart: each from its own place in one small patch, every way at once, along a way that bends, until it goes to ground in some crack and is gone. The same seconds give the same places, so a scene can be wound back. No three.js in it, and no work kept from frame to frame.

```js
import { createCrawlerScatterMotion } from 'roamwright/motion/animals/crawler-scatter.js';

const scatter = createCrawlerScatterMotion({ count: 120, far: [1.4, 4.8], pace: [0.9, 2.2] });
const { x, z, yaw, share } = scatter.at(7, 1.5); // the eighth of them, a second and a half after they were let go
```

**Gives back:** Where one is: metres from the middle, the way it is headed, and how much of its size is still to be seen, 0 once it is gone. Given `into` it fills that one.

## The legs of a crab or a beetle at a moment of its walk

`legAt` of `motion/animals/crawler-legs.js` ([Parts](part.md)). Where a crawling leg's joints are at a moment of its stride, as the crowd's shader works it out (rendering/bodies/crowd-motion.js `legsMotion`): the foot goes back under the body exactly as fast as the body goes forward, so it stays where it was set down, then is carried on ahead. For animals on a skeleton of their own, and for measuring how well feet hold the ground.

```js
import { CRAB_GAIT, CRAB_LEGS } from 'roamwright/geometry/animals/crab-body.js';
import { legAt } from 'roamwright/motion/animals/crawler-legs.js';

const { hip, knee, ankle, toe } = legAt(CRAB_LEGS[0], CRAB_GAIT, 2.3); // after so many strides
```

**Gives back:** `short`: how far the leg falls short of its foot, 0 when it reaches.

## To set the wings, neck and legs of a bird myself

`poseBird` of `motion/animals/bird-pose.js` ([Parts](part.md)). A bird's bones from a pose. A pose is one short row of numbers (`POSE`), so that two of them mix by mixing their numbers: where the trunk is and how it leans, where the head is held, how the tail is spread, how each wing is opened, turned and bent, and where each foot stands. The neck runs from the shoulders to wherever the head is, and each leg from its hip to wherever its foot is, so that a head can be held still in the air, and a foot on the ground, while the trunk moves. Arithmetic only, with nothing allocated in a frame.

```js
import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
import { BIRD_BONES, birdFrame } from 'roamwright/geometry/animals/bird-frame.js';
import { POSE, poseBird, standPose } from 'roamwright/motion/animals/bird-pose.js';

const frame = birdFrame(birdKind('raven')),
  pose = standPose(frame, new Float32Array(POSE.count));
poseBird(frame, pose, new Float32Array(BIRD_BONES * 16)); // a matrix to each bone
```

**Gives back:** `out`.

**In `POSE`:** `y`, `z`, `lean`, `roll`, `yaw`, `headX`, `headY`, `headZ`, `headPitch`, `headYaw`, `headRoll`, `arrive`, `jaw`, `tailPitch`, `tailFan`, `tailRoll`, `wing`, `leg`, `count`.

## To tell a bird to fly, swim, peck, strike or look at somebody

`birdActsState` of `motion/animals/bird-acts.js` ([Parts](part.md)). What a bird is told to do, laid over how it bears itself (bird-bearing.js): it pecks about, settles on its belly, swims, strikes, turns its head to a point, calls, flies, and falls dead on its side. It goes from one to another by itself.

```js
import { birdActsState } from 'roamwright/motion/animals/bird-acts.js';
import { createBirdFigure } from 'roamwright/rendering/animals/bird-figure.js';

const raven = { ...createBirdFigure({ kind: 'raven', height: 0.6, material }), seed: 0.3, ...birdActsState() };
```

**Gives back:** A new record: how far it has gone over to each act, 0 to 1.

## Where somebody thrown out of the saddle comes down

`saddleExit` of `motion/animals/saddle-exit.js` ([Parts](part.md)). How fast a horse runs loose, shared by the figures (mount-actions.js) and the forecast of a scene (scene-forecast.js), and for the forecast alone about where a rider lands who leaves the saddle by no wish of theirs: the figures fall by their weight. Metres, radians and seconds. Pure: no Three.js, no DOM.

```js
import { exitRise, saddleExit } from 'roamwright/motion/animals/saddle-exit.js';

const flight = saddleExit({ x: 0, z: 0, yaw: 0, fwd: 8 }, 1, 1.5); // at 8 m a second, to the left
const high = exitRise(flight);
```

**Gives back:** The flight; whoever keeps it adds to `time`.

## Winged riders set down in a street, one pair behind another

`columnWays` of `motion/animals/column-landing.js` ([Parts](part.md)). A column of fliers, two abreast, that comes in by one way and settles in the streets of a town: each flier's way down to its place for `createCompanyFlight`, and where its rider stands when he has got off.

```js
import { sidedWay } from 'roamwright/math/plane/sided-way.js';
import { createCompanyFlight } from 'roamwright/motion/animals/company-flight.js';
import { columnWays, dismounts } from 'roamwright/motion/animals/column-landing.js';

const street = sidedWay([[0, 0], [0, 200]], [0, 0]),
  ways = columnWays({ count: 12, lane: 2.5, skim: 18, route: [[0, -300, 14], [0, -20, 9]], rows: [{ street, pairs: 6, first: 30, gap: 7 }] }),
  flight = createCompanyFlight({ ways: ways.map((points, i) => ({ points, start: (i >> 1) * 0.3 })), out: [[0, 40, 40], [0, 34, 400]] }),
  onFoot = dismounts(flight, { count: 12, dismount: 0.7 });
```

**Gives back:** The ways, for `points`.

## Inner parts that several share

- `motion/animals/bird-air.js`: What a bird does in the air besides flapping and gliding (`bird-gaits.js`), as poses: it hangs on the spot on quick shallow beats, folds its wings and stoops, throws them up to brake.
- `motion/animals/hoofed-ease.js`: What a horse, an ox, a sheep or a camel does as it stands, over its bearing (motion/animals/animal-bearing.js poses it): both ears go round to a sound and now and then the head after them; a fly settles on it, and the skin shivers there and the tail is slapped to that side; it crops the grass with a tug of the head to each mouthful and chews; and it blows for a while after a run.
- `motion/animals/limbed-flight.js`: How a limbed beast with wings (geometry/animals/limbed-wing.js) flies: when it beats them and when it glides, how it leans into a turn, noses up and down, folds for a stoop, flares to strike, and falls.
- `motion/animals/limbed-neck.js`: How a limbed beast carries its head: the neck, of two bones or of more, the head on it, the jaw, and the tail that answers them behind.
- `motion/animals/quadruped-gaits.js`: Which feet of a four-legged body are down when, and what its body does over them, by its speed.
- `motion/animals/quadruped-legs.js`: One leg of a four-legged body, solved from its foot up to its shoulder or hip (motion/animals/quadruped.js): four bones, whose slopes are found in the upright plane through the leg.
- `motion/animals/saurian-stance.js`: How a heavy animal on two legs stands when it stands still (saurian-pose.js): never square on both feet.
- `motion/animals/trunk-sway.js`: How the trunk of a four-legged body goes over its legs (motion/animals/quadruped.js): the haunch rolls and turns with the hind legs and the chest with the fore ones, each in its own time, so that the back passes a stride on from one to the other; the spine bends into a turn, the forehand first and the quarters after it; belly and hump come a little late, and the neck gives way under the head, which stays quiet over it all.
