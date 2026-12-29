---
title: motion/walking
---

# motion/walking

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/walking/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A pose of a figure that sits, kneels, rides, hangs or lies

`sitPose` of `motion/walking/body-poses.js` ([Parts](part.md)). What a body does that stays where it is, as poses of any skeleton (geometry/bodies/skeleton.js): sit on a seat or on the ground, kneel and tend a fire, ride, hang, turn a crank, go down on the knees and lie fallen. A pose writes the turns of the bones and the root's place; lengths and places are the body's own. The crowd's people and a movement had alone (movement.js) are posed by the same functions.

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { sitPose } from 'roamwright/motion/walking/body-poses.js';

const body = bindBody(skeletonOf({ high: 4 })); // a giant
sitPose(body, 0, 0.5); // breath at rest, looking half to one side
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

## Public, without an example yet

- `motion/walking/biped-cycle.js`: A person's stride without memory, for the many: each frame is worked out from the share of the stride alone, by the same measured curves as a near figure's (human-gait.js, biped-stride.js), so that near and far people walk alike.
- `motion/walking/biped-foot-path.js`: Where a biped's foot goes in a frame: planted it stays on its spot of the ground, in the air it swings as people's feet were measured to (human-gait.js), turning on the spot it steps round, and standing it steps home once the weight is off it.
- `motion/walking/biped-leg.js`: Bends a person's leg so that the foot comes to a place, and lifts the heel of a leg left behind.
- `motion/walking/crawl-contacts.js`: Four independent supports.
- `motion/walking/crowd-stride.js`: How far the many go with each stride: the near figures' own rule (figure-stride.js), so that a street, a marching company and the cast keep the same step at the same pace.
- `motion/walking/figure-locomotion.js`: Locomotion: how a person (or a beast) goes over the ground.
  - `motion/walking/biped-foot-ground.js`: The ground under a walker's feet: its height kept from frame to frame, and the treads of the stair it is on.
  - `motion/walking/biped-foot-weight.js`: Which leg a biped's weight is on, and the rule that it goes there before the other foot lifts.
  - `motion/walking/biped-reach.js`: How a two-legged walker's leg reaches the ground: the pitch of its sole and toes through a stride, how high it carries the hips, how its heel comes up and its knee folds in the air, and its joints for an ankle at a place.
  - `motion/walking/biped-step.js`: What a two-legged walker's legs do in one frame, as its stride tells the rest of the body.
  - `motion/walking/biped-stride.js`: Stateful foot placement and leg poses for bipeds moving over sampled ground.
  - `motion/walking/uneven-gait.js`: A walk that is not the same on both legs: a limp, a stiff knee, a body that dips over a short or a weak leg; and the longer time on both feet of someone unsure of their balance.
- `motion/walking/figure-round-horse.js`: A rider on foot goes round their horse, never through it: before its head to the left side it is mounted from, or past whichever end is nearer on the way to somewhere beyond it.
- `motion/walking/figure-stride.js`: The numbers of a person's walk and run.
- `motion/walking/gait-styles.js`: Gait styles: how one person walks unlike another.
- `motion/walking/human-gait.js`: How people were measured to walk and run: the angles of the hip, the knee and the ankle over a stride, by speed, and what a stride solver needs of them (biped-stride.js near by, biped-cycle.js for a crowd), so that near and far people walk alike.
- `motion/walking/walk-sums.js`: What a walk is reckoned with: how far along it is at a moment, the smallest turn between two headings, how heavy what a walker carries is, and who stands in the way, and how fast nobody is sent.

## Inner parts that several share

- `motion/walking/biped-foot-phase.js`: Where each foot of a biped is in its stride: on the ground or how far through its swing, and how far to the side it steps.
- `motion/walking/path-steering.js`: Curved path planning, local personal-space skirting, centripetal turn banking, and longitudinal push-off / braking momentum for characters and mounts.
