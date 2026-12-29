---
title: motion/walking
---

# motion/walking

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/walking/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A foot that stays on its spot and turns only as it is lifted

`footNow` of `motion/walking/biped-foot-path.js` ([Matter and motion](matter.md)). Where a biped's foot goes in a frame: planted it stays on its spot of the ground, in the air it swings as people's feet were measured to (human-gait.js), turning on the spot it steps round, and standing it steps home once the weight is off it. `actor.feet` is what an actor keeps of its feet (biped-stride.js).

```js
import { footNow } from 'roamwright/motion/walking/biped-foot-path.js';

const foot = footNow(0); // what the left one goes by
```

**Gives back:** A new record.

## A knee bent so that the foot stands on the step

`bentLegLength` of `motion/walking/biped-leg.js` ([Matter and motion](matter.md)). Bends a person's leg so that the foot comes to a place, and lifts the heel of a leg left behind.

```js
import { bentLegLength } from 'roamwright/motion/walking/biped-leg.js';

const far = bentLegLength({ thigh: 0.45, shin: 0.44 }, 0.6); // from the hip to the ankle
```

**Gives back:** In the lengths' own measure.

## A pose of a figure that sits, kneels, rides, hangs or lies

`sitPose` of `motion/walking/body-poses.js` ([Parts](part.md)). What a body does that stays where it is, as poses of any skeleton (geometry/bodies/skeleton.js): sit on a seat or on the ground, kneel and tend a fire, ride, hang, turn a crank, go down on the knees and lie fallen. A pose writes the turns of the bones and the root's place; lengths and places are the body's own. The crowd's people and a movement had alone (movement.js) are posed by the same functions.

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { sitPose } from 'roamwright/motion/walking/body-poses.js';

const body = bindBody(skeletonOf({ high: 4 })); // a giant
sitPose(body, 0, 0.5); // breath at rest, looking half to one side
```

## A rider on foot who goes round the horse and not through it

`horseByRider` of `motion/walking/figure-round-horse.js` ([Parts](part.md)). A rider on foot goes round their horse, never through it: before its head to the left side it is mounted from, or past whichever end is nearer on the way to somewhere beyond it. What is left of the way waits meanwhile (figure-locomotion.js).

```js
import { horseByRider } from 'roamwright/motion/walking/figure-round-horse.js';

const horse = horseByRider({ x: 0, z: 0, yaw: 0 }); // where it stands beside him
```

**Gives back:** Metres and radians.

## How a person's hip, knee and ankle bend through a step

`gaitSpeed` of `motion/walking/human-gait.js` ([Matter and motion](matter.md)). How people were measured to walk and run: the angles of the hip, the knee and the ankle over a stride, by speed, and what a stride solver needs of them (biped-stride.js near by, biped-cycle.js for a crowd), so that near and far people walk alike.

```js
import { gaitSpeed, measuredGait } from 'roamwright/motion/walking/human-gait.js';

const { stance } = measuredGait(gaitSpeed(1.4)); // the share of a stride a foot is on the ground
```

**Gives back:** The speed: equal numbers walk alike, a child and a giant.

## How long the step of somebody of a crowd is at a speed

`crowdStride` of `motion/walking/crowd-stride.js` ([Matter and motion](matter.md)). How far the many go with each stride: the near figures' own rule (figure-stride.js), so that a street, a marching company and the cast keep the same step at the same pace.

```js
import { crowdStride } from 'roamwright/motion/walking/crowd-stride.js';

const metres = crowdStride(1.4);
```

**Gives back:** Metres.

## Somebody who marches, limps, shuffles or walks stately

`createGait` of `motion/walking/gait-styles.js` ([Matter and motion](matter.md)). Gait styles: how one person walks unlike another. A style is a set of shares of the engine's plain walk (and two angles), which the stride solver (biped-stride.js), the legs (figure-legs.js), the arms (figure-arms.js) and the head (figure-head.js) take in: a soldier marches with a long, firm, level step and a straight arm; a priest keeps a short, measured pace with the hands still; a giant lopes, rolling over a long stride; the spent trudge, head down. Each person's own draw (its `seed`) then varies the style a little, so that no two of a crowd walk alike, and a robe caps the stride as cloth about the legs does.

```js
import { GAIT_STYLES, createGait, resolveGait } from 'roamwright/motion/walking/gait-styles.js';

const gait = resolveGait(createGait(), GAIT_STYLES.stately, 0.4);
```

## The hips and feet at any share of a stride, for people in number

`bipedCycleStride` of `motion/walking/biped-cycle.js` ([Matter and motion](matter.md)). A person's stride without memory, for the many: each frame is worked out from the share of the stride alone, by the same measured curves as a near figure's (human-gait.js, biped-stride.js), so that near and far people walk alike.

```js
import { bipedCycleStride, createBipedCycle } from 'roamwright/motion/walking/biped-cycle.js';

const rig = { hipHeight: 1.03, thigh: 0.5, shin: 0.46, ankleHeight: 0.08, heelOffset: 0.06, ballOffset: 0.18, rigidSole: true };
const sample = createBipedCycle({ rig });
const { left, right } = sample(0.25, Object.assign(bipedCycleStride(), { stride: 1.35, speed: 0.45, hipHeight: 1.03 }));
```

**Gives back:** `stride`, `speed`, `run`, `going`, `lift`, `grade`, `hipHeight`, `stagger`, `wide`, `aside`, `shift`, `sway`, `turn`, `list`, `stance`, `half`, `tread`.

## The length and height of a person's steps, walking and running

`FIGURE_STRIDE` of `motion/walking/figure-stride.js` ([Matter and motion](matter.md)). The numbers of a person's walk and run.

```js
import { FIGURE_STRIDE } from 'roamwright/motion/walking/figure-stride.js';

const { foot, pace } = FIGURE_STRIDE;
```

## To bring the hand of my own skeleton to a place

`leanFor` of `motion/walking/body-reach.js` ([Parts](part.md)). A hand of any skeleton brought to a place (geometry/bodies/skeleton.js): the elbow falls out and down as an arm's does, the palm comes to the place and not the wrist, and a place too far or too low has the back and the knees go with it. Numbers only, and nothing new made in a frame. A near figure's hand, on bones of three.js in the world, is `createArmReach` (figure-reach.js).

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { leanFor, reachTo } from 'roamwright/motion/walking/body-reach.js';

const body = bindBody(skeletonOf({ high: 1.9 })),
  cup = [0.25, 0.9, 0.5]; // metres from where it stands
body.chest.rotation.x += leanFor(body, body.right, cup);
reachTo(body, body.right, cup);
```

**Gives back:** Radians forward.

## To send somebody to a place and have him be there in time

`createFigureLocomotion` of `motion/walking/figure-locomotion.js` ([Wholes](whole.md)). Locomotion: how a person (or a beast) goes over the ground. A walk is asked for as a place and a time to be there (newMove); this module curves the path gently out of the actor's initial heading, skirts stationary people within personal space while still arriving on exact mark and duration, turns them at the rate a person turns, measures the ground they really covered (their speed along and across their facing, and the slope underfoot), and gives the stride solver (biped-stride.js) the figure's rig, which banks into turns, dips on push-off and settles on halts, and plants feet across flat ground, stairs, and slopes. Lengths in the stride are figure units (a figure of full size is 1.9 high; multiply by its scale for metres); places and speeds are metres and metres a second.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createFigureLocomotion } from 'roamwright/motion/walking/figure-locomotion.js';

const { newMove } = createFigureLocomotion({ ground: groundAt });
```

**Gives back:** newMove(a, x, z, dur, y, how): a move for actor a to (x, z), to be there in dur seconds (at height y if given), to set as `a.move`; how.back: without turning to face the way (a step back, a sidestep); how.on: another walk follows at once, so this one does not slow to a halt; how.after: seconds before it begins; how.ride: carried there by something that moves (a boat, a wagon), keeping time with it and standing still. travel(a, dt): each frame, takes a along its move and through its turn, sets its height and measures the ground it covered. faceTo(a, yaw): turns it to face a heading, at the rate a person turns. setCarrier(a, position): attach a human to a planar translation, or detach with null, between moves. motionOf(a): steering, momentum and cloak state. stride(a, dt, size, lean, sink, hipZ, stanceL, stanceR, free, list): the stride solver for its legs (biped-stride.js). gaitOf(a): its gait (gait-styles.js), resolved once. gaitChanged(a): read its style again from options.gaitOf.

**Made of:**

- `motion/walking/biped-foot-ground.js`: The ground under a walker's feet: its height kept from frame to frame, and the treads of the stair it is on.
- `motion/walking/biped-foot-weight.js`: Which leg a biped's weight is on, and the rule that it goes there before the other foot lifts.
- `motion/walking/biped-reach.js`: How a two-legged walker's leg reaches the ground: the pitch of its sole and toes through a stride, how high it carries the hips, how its heel comes up and its knee folds in the air, and its joints for an ankle at a place.
- `motion/walking/biped-step.js`: What a two-legged walker's legs do in one frame, as its stride tells the rest of the body.
- `motion/walking/biped-stride.js`: Stateful foot placement and leg poses for bipeds moving over sampled ground.
- `motion/walking/uneven-gait.js`: A walk that is not the same on both legs: a limp, a stiff knee, a body that dips over a short or a weak leg; and the longer time on both feet of someone unsure of their balance.

## To walk many figures of my own skeleton, told how fast each goes and where in its stride it is

`walkManner` of `motion/walking/body-walk.js` ([Parts](part.md)). The walk and the run of any skeleton (geometry/bodies/skeleton.js), standing still between them: from how fast it goes and the share of the stride it is in, the hips over the bearing foot, the measured legs (biped-cycle.js), the shoulders against the hips and every arm against its leg. It keeps nothing between frames, so a scene can be wound back, and makes nothing new in one. The crowd's people walk by it (crowd-pose.js), and so does a movement had alone (movement.js); a near figure's feet, which remember where they stand, are the stride of biped-stride.js on the same curves.

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { createBodyWalk, walkManner, walkNow } from 'roamwright/motion/walking/body-walk.js';

const body = bindBody(skeletonOf({ high: 1 })), // a child
  walk = createBodyWalk(body.rig),
  manner = walkManner(),
  go = Object.assign(walkNow(), { speed: 0.9, stride: 1 });
go.phase = ((go.speed * seconds) / go.stride) % 1; // each frame
walk.begin(go, manner, body);
walk.go(body, go, manner);
```

## Whether somebody stands in the way of a walker

`isStationaryObstacle` of `motion/walking/walk-sums.js` ([Matter and motion](matter.md)). What a walk is reckoned with: how far along it is at a moment, the smallest turn between two headings, how heavy what a walker carries is, and who stands in the way, and how fast nobody is sent.

```js
import { isStationaryObstacle, paced } from 'roamwright/motion/walking/walk-sums.js';

const other = { active: true, space: actor.space, speed: 0, pose: 'idle' };
const isInTheWay = isStationaryObstacle(other, actor);
const share = paced(0.5, 0.1, 0.1); // how far along a walk is halfway through its time
```

## Which hand and knee move next when somebody crawls

`createCrawlContacts` of `motion/walking/crawl-contacts.js` ([Parts](part.md)). Four independent supports. One limb swings at a time, the diagonal knee following the reaching hand. A plant is a station on the path, so that pausing, retreating or jumping into a beat needs no history.

```js
import { createCrawlContacts } from 'roamwright/motion/walking/crawl-contacts.js';

const crawl = createCrawlContacts((distance, out) => Object.assign(out, { x: 0, z: distance, yaw: 0 }), 4, 1);
```

**Gives back:** `hands` and `knees`, each with its place, and `update(distance)`.

## Inner parts that several share

- `motion/walking/biped-foot-phase.js`: Where each foot of a biped is in its stride: on the ground or how far through its swing, and how far to the side it steps.
- `motion/walking/path-steering.js`: Curved path planning, local personal-space skirting, centripetal turn banking, and longitudinal push-off / braking momentum for characters and mounts.
