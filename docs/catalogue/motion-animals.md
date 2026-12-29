---
title: motion/animals
---

# motion/animals

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/animals/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## A frog or toad that sits, breathes and hops off

`toadPose` of `motion/animals/toad-pose.js` ([Parts](part.md)). How a toad sits, breathes and leaps.

```js
import { toadPose } from 'roamwright/motion/animals/toad-pose.js';
import { createToadFigure } from 'roamwright/rendering/animals/toad-figure.js';

const toad = createToadFigure({ h: 0.08 }, material);
const hopper = { ...toad, x: 0, z: 0, yaw: 0, speed: 0.3, seed: 0.2 };
toadPose(hopper, {}, dt, seconds); // each frame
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

## A perched bird to look about, preen and call

`birdBearing` of `motion/animals/bird-bearing.js` ([Parts](part.md)). How a bird that is a figure of its own bears itself (rendering/animals/bird-figure.js): it stands and looks about in quick turns of its head, pecks or preens now and then, walks when it is moved slowly and bounds when it is moved fast, springs up and comes down when its pose is changed to flight and back, beats and glides as it flies, and opens its bill as it speaks.

```js
import { birdBearing } from 'roamwright/motion/animals/bird-bearing.js';
import { createBirdFigure } from 'roamwright/rendering/animals/bird-figure.js';

const raven = createBirdFigure({ kind: 'raven', height: 0.6, material });
birdBearing({ ...raven, pose: 'perch', seed: 0.3 }, {}, dt, seconds); // each frame
```

## A troop of flying riders on a set way, with the camera beside them

`createCompanyFlight` of `motion/animals/company-flight.js` ([Groups and places](place.md)). Scripted company flight paths and ride-along camera track rows: flies a staggered company of winged mounts or craft along per-member polyline routes, skimming and decelerating smoothly to a landing slot, resting while passengers dismount, leaping skyward, and wheeling onto a common departure route. All departure paths and apexes are precomputed once at construction so per-frame `createCompanyFlight` pose evaluation allocates nothing. Worker-safe.

```js
import { createCompanyFlight } from 'roamwright/motion/animals/company-flight.js';

const company = createCompanyFlight({ ways: [{ points: [[0, 30, -160], [0, 20, -60], [40, 25, 80]] }, { points: [[8, 30, -164], [8, 20, -64], [48, 25, 76]] }] });
const pose = company.poseAt(1, 4, {}); // the second of them, at the fourth second
```

**Gives back:** `count`, `poseAt`, `landing`, `rideCamera`. **Shown by:** [scenes-flight.js](../../examples/scenes-flight.js).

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

## Spiders, rats or beetles that burst out of one place and are gone

`createCrawlerScatterMotion` of `motion/animals/crawler-scatter.js` ([Parts](part.md)). How a crowd of crawlers runs apart: each from its own place in one small patch, every way at once, along a way that bends, until it goes to ground in some crack and is gone. The same seconds give the same places, so a scene can be wound back. No three.js in it, and no work kept from frame to frame.

```js
import { createCrawlerScatterMotion } from 'roamwright/motion/animals/crawler-scatter.js';

const scatter = createCrawlerScatterMotion({ count: 120, far: [1.4, 4.8], pace: [0.9, 2.2] });
const { x, z, yaw, share } = scatter.at(7, 1.5); // the eighth of them, a second and a half after they were let go
```

**Gives back:** Where one is: metres from the middle, the way it is headed, and how much of its size is still to be seen, 0 once it is gone. Given `into` it fills that one.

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

## Public, without an example yet

- `motion/animals/animal-canine-bearing.js`: A canine's bearing: what its body does on top of its gait (motion/animals/quadruped.js moves the legs).
  - `motion/animals/bearing-parts.js`: What the bearings of the four-legged kinds share (animal-canine-bearing.js, beast-bearing.js): a foot taken off the ground to a place of its own, and the turn of a head towards what holds the animal's attention.
  - `motion/animals/beast-bearing.js`: The bearing of a cat, a bear, a rat, an ape or a boar: what its body does on top of its gait (motion/animals/quadruped.js moves the legs), as animal-canine-bearing.js is a dog's.
  - `motion/animals/beast-habits.js`: What a cat, a bear, an ape, a rat or a boar does by itself when it stands and nothing holds it (motion/animals/beast-bearing.js poses it): each kin has its own round of habits, and each animal its own time and order of them.
  - `motion/animals/canine-habits.js`: What a canine does by itself when it stands and nothing holds it (animal-canine-bearing.js poses it): it looks about, noses at the ground, pants, shakes itself from the ears back; and one at its ease sits down for a while, scratches itself behind the ear with a hind foot, or stretches and yawns.
  - `motion/animals/creature-tongue.js`: A panting animal's tongue (geometry/animals/canine-tongue.js draws it): it slides out over the lower teeth, broadens as its blood comes, hangs down over the lip and bobs with the quick shallow breath; and it is drawn in again before the mouth shuts.
  - `motion/animals/habit-draw.js`: Which of its habits an animal that stands is about, and since when: its time goes in turns, and each turn draws one habit by the shares they have.
  - `motion/animals/primate-bearing.js`: What an ape's hands and feet do off the ground (motion/animals/beast-bearing.js holds the rest of its body): it sits with its arms on its knees or its knuckles before it, scratches its side, eats what it has picked up; and at a scene's word it beckons, holds a thing up in its fist, or lies on its belly.
- `motion/animals/beast-fright.js`: How a scene's beasts take fright at a blast, a scream or somebody going down: each after a delay of its own, as the people do (stage-reactions.js).
- `motion/animals/beast-slope.js`: How a beast of a crowd lies to the ground it stands on: tipped nose up or nose down along the slope from its hind feet to its fore feet, where one drawn level would stand with its quarters in the hill and its forefeet in the air.
- `motion/animals/beast-way.js`: The way of a beast that turns as it walks: no four-legged animal spins on the spot, so its round of halts (motion/crowds/crowd-routine.js), laid out as straight legs, is walked in curves.
- `motion/animals/bird-acts.js`: What a bird is told to do, laid over how it bears itself (bird-bearing.js): it pecks about, settles on its belly, swims, strikes, turns its head to a point, calls, flies, and falls dead on its side.
- `motion/animals/bird-flight.js`: How a flock flies, bird by bird, about a place it is given anew each frame: gulls and crows wheel, each on a round of its own, beating a while and gliding a while; vultures ride the air on held wings and seldom beat them; pigeons and starlings keep together and turn as one.
  - `motion/animals/bird-ground.js`: What a bird does while it stands: it looks about in quick turns of the head with a stillness between them, draws its head down and rests, pecks two or three times, or draws its bill through its feathers.
- `motion/animals/bird-gaits.js`: What a bird does, as poses (bird-pose.js): it flaps, glides, soars, springs into the air, comes in to land on braking wings, stands and looks about, walks with its head held still between thrusts, pecks and preens.
- `motion/animals/bird-pose.js`: A bird's bones from a pose.
- `motion/animals/bird-rows.js`: Every pose a flock of a kind takes, worked out once and laid out in rows, twelve numbers to a bone (three rows of a matrix), for the graphics card to read and mix between two of them (rendering/animals/bird-flock.js).
- `motion/animals/cattle-habits.js`: How the legs of cattle go and their gaits (motion/animals/quadruped-gaits.js), each kind's own, held to those measured (tools/beast-gaits.cjs): all of them walk in the order hind left, fore left, hind right, fore right.
- `motion/animals/crawler-legs.js`: Where a crawling leg's joints are at a moment of its stride, as the crowd's shader works it out (rendering/bodies/crowd-motion.js `legsMotion`): the foot goes back under the body exactly as fast as the body goes forward, so it stays where it was set down, then is carried on ahead.
- `motion/animals/crawler-pack.js`: Pack-crawler motion solver: moves a group of ground crawlers together with a parent anchor, tracking heading and speed (ignoring teleport jumps), loosely wandering each member around its pack slot, turning smoothly into the heading, and clamping each body to the terrain below it (its steps come of the way it goes, rendering/animals/walker-crowd.js).
- `motion/animals/creature-eyes.js`: What the eyes of a beast do on their bones (geometry/animals/creature-eye.js draws them, geometry/animals/beast-face.js says where they turn): they go from one thing to the next in quick jumps and rest between, ahead of the head; and the lids blink, now and then slowly, as a cat at its ease does.
- `motion/animals/creature-face.js`: The small movements of a beast's face while it lives (motion/animals/creature-eyes.js has its eyes'): each ear turns by itself to what it hears and flicks at a fly, and the nose works in short bursts, the pads and their whiskers with it.
- `motion/animals/creature-sway.js`: What moves on a creature of one skin beside its gait and its bearing (motion/animals/quadruped.js, motion/animals/animal-bearing.js): the shoulder blades that slide over the ribs with each foreleg's reach, the ribs that breathe, and the long hair.
- `motion/animals/fish-swim.js`: How a fish swims: a wave that runs back along its body faster than it goes forward, small at the head and widest at the tail.
- `motion/animals/flier-carpet-flight.js`: Flowing ground-carpet swarm motion: hundreds of small creatures pouring along a heading in a tapered carpet over arbitrary terrain, weaving laterally, climbing over one another in the thick of the tide, optionally trailing and milling behind a moving lead, and bucketing each creature into its distance level of detail and stride moment.
- `motion/animals/flier-swarm-flight.js`: Small creatures in number: birds and bats that flap from perch to perch, and small animals that run about on the ground.
- `motion/animals/flight-attitude.js`: How a great flier holds itself in its path.
- `motion/animals/herd-feet.js`: The feet of one beast of a herd, each by itself (rendering/animals/crowd-herd.js draws them): a foot on the ground stays where it was set down in the world, whatever the body does over it; it is lifted in its turn by the gait, or when it is left behind, and set down where the body will next need it.
- `motion/animals/horse-fall.js`: A horse, or another beast on four legs, that goes down by its weight: the forehand drops as its legs give, the quarters after it, the trunk goes over its folded legs like a post without a foot, strikes with the barrel and slides on with what speed it had, and the neck and the head come down last.
- `motion/animals/insect-flight.js`: How small animals fly about a place, each in its own way and none of them leaving it.
- `motion/animals/leg-weights.js`: Which leg each point of a four-legged skin goes with, and how far: what lets a beast cast in one piece move its legs one by one again (rendering/bodies/pose-legs.js).
- `motion/animals/legless-pose.js`: How a beast without legs goes (limbed-pose.js hands it here): it winds, and every part of it passes where its neck has passed; it lies along the ground it is on, coils up to rest, raises its neck to threaten and throws it out to strike, and rolls over dead.
- `motion/animals/limbed-binding.js`: What a limbed beast is measured for before it can move (limbed-pose.js): its limbs, its knuckles, its mouth, and how high it stands.
  - `motion/animals/limbed-gait.js`: The feet of a beast of any number of limbs.
- `motion/animals/limbed-pose.js`: How a limbed beast (geometry/animals/limbed-body.js) carries itself.
- `motion/animals/loose-horse.js`: How a horse goes with nobody in its saddle: led by the bridle, down and sliding on, or running out what pace it had.
- `motion/animals/planted-limb.js`: Feet that stay where they are set down, for figures and creatures that have not a person's or a beast's own gait.
- `motion/animals/quadruped.js`: A four-legged body in motion: the skeleton a hound and a horse share, and what moves it.
- `motion/animals/saddle-exit.js`: How fast a horse runs loose, shared by the figures (mount-actions.js) and the forecast of a scene (scene-forecast.js), and for the forecast alone about where a rider lands who leaves the saddle by no wish of theirs: the figures fall by their weight.
- `motion/animals/saurian-binding.js`: What a saurian is measured for before it can move (saurian-pose.js): its legs, its tail, its jaws and how high it stands.
- `motion/animals/scorpion-gait.js`: The walk of a scorpion: eight legs that take turns, the pincers and the tail held.
- `motion/animals/serpent-path.js`: How a snake goes: it bends to either side and pushes from its bends, and every part of it passes where its head has passed.
- `motion/animals/shoal-swim.js`: How a shoal goes: as one.
- `motion/animals/wing-beat.js`: A wing of skin moved as one thing: how far it is shut, and how far it has swung about the line of the body.

## Inner parts that several share

- `motion/animals/bird-air.js`: What a bird does in the air besides flapping and gliding (`bird-gaits.js`), as poses: it hangs on the spot on quick shallow beats, folds its wings and stoops, throws them up to brake.
- `motion/animals/hoofed-ease.js`: What a horse, an ox, a sheep or a camel does as it stands, over its bearing (motion/animals/animal-bearing.js poses it): both ears go round to a sound and now and then the head after them; a fly settles on it, and the skin shivers there and the tail is slapped to that side; it crops the grass with a tug of the head to each mouthful and chews; and it blows for a while after a run.
- `motion/animals/limbed-flight.js`: How a limbed beast with wings (geometry/animals/limbed-wing.js) flies: when it beats them and when it glides, how it leans into a turn, noses up and down, folds for a stoop, flares to strike, and falls.
- `motion/animals/limbed-neck.js`: How a limbed beast carries its head: the neck, of two bones or of more, the head on it, the jaw, and the tail that answers them behind.
- `motion/animals/quadruped-gaits.js`: Which feet of a four-legged body are down when, and what its body does over them, by its speed.
- `motion/animals/quadruped-legs.js`: One leg of a four-legged body, solved from its foot up to its shoulder or hip (motion/animals/quadruped.js): four bones, whose slopes are found in the upright plane through the leg.
- `motion/animals/saurian-stance.js`: How a heavy animal on two legs stands when it stands still (saurian-pose.js): never square on both feet.
- `motion/animals/trunk-sway.js`: How the trunk of a four-legged body goes over its legs (motion/animals/quadruped.js): the haunch rolls and turns with the hind legs and the chest with the fore ones, each in its own time, so that the back passes a stride on from one to the other; the spine bends into a turn, the forehand first and the quarters after it; belly and hump come a little late, and the neck gives way under the head, which stays quiet over it all.
