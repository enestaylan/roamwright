---
title: Movement
---

# Movement

A walk, a run, a gesture, sitting, riding, a fall and a hand that reaches can each be had alone, for any skeleton: a child, a giant, a puppet, somebody with four arms. You tell the skeleton's names and lengths. The people of a crowd are posed by the same code.

## At which level you use it

| You have                                    | You do                                                                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| a crowd (`createCrowdSystem`)               | nothing: they walk and stand by themselves; a member's `focus` is a movement by its name                                     |
| a film's people (`createFigurePose`)        | `motion.startAct(actor, 'bow')`                                                                                              |
| a skeleton of your own                      | `createMovement(name, { skeleton, bones })` (`motion/people/movement.js`)                                                    |
| a movement that the engine does not have    | `defineKind('movement', name, row)`, and then any of the three above                                                         |
| one step, one pose or one reach and no more | `createBodyWalk` (`motion/walking/body-walk.js`), `motion/walking/body-poses.js`, `reachTo` (`motion/walking/body-reach.js`) |

## The smallest call

```js
import * as THREE from 'three';
import { jointsOf, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { createMovement } from 'roamwright/motion/people/movement.js';

const figure = new THREE.Group(),
  skeleton = skeletonOf({ high: 3, arm: 1.3 }), // three metres high, with long arms
  bones = {};
for (const { name, on, at } of jointsOf(skeleton)) {
  bones[name] = new THREE.Group(); // hang your own meshes in these
  bones[name].position.set(...at);
  (on ? bones[on] : figure).add(bones[name]);
}
const walk = createMovement('walk', { skeleton, bones });

function frame(seconds) {
  walk.pose(seconds);
  figure.position.z = walk.travels * seconds; // as far as its feet carry it
}
```

A pose follows from the time alone: the same second gives the same pose, so a scene can be wound back. Nothing is made in a frame.

If your bones have names of their own, say so with `named`: `skeletonOf({ named: name => 'Rig_' + name })`. A skeleton whose right hand is toward +x is `mirrored: true`.

## What it takes

| Word       | Notes                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------- |
| `skeleton` | its names and lengths, from `skeletonOf`; a grown person's left out                                           |
| `bones`    | your bones by those names; left out, read the turns from `movement.body`                                      |
| `pace`     | how fast, a share of the pace its own legs choose: longer legs step longer and slower by themselves           |
| `reach`    | how large: the step, the swing of the arms, a gesture                                                         |
| `weight`   | 0 to 1, how heavy it is or what it bears: slower, lower and wider                                             |
| `mood`     | `calm`, `glad`, `sad`, `proud`, `afraid`, `angry`, a style of walking such as `limping`, or a row of your own |
| `seed`     | 0 to 1, so that no two do it together                                                                         |
| `to`       | for `reach` the place, in metres from where the figure stands; for `fall` 1 on the back, -1 on the face       |
| `hand`     | the hand that reaches; left out, the nearer one                                                               |
| `arms`     | which pair of arms reaches, where there are more                                                              |

The movements are `walk`, `run`, `stand`, `sit`, `ground`, `kneel`, `ride`, `hang`, `fall` and `reach`, and every act of a film: `bow`, `beckon`, `cheer` and the others in `motion/people/figure-acts.js`.

## Somebody who stands and heeds you

For one who stands where a visitor comes close, `feet` keeps both feet flat on their places while the weight goes from the one leg to the other, `rests` says how far over onto that leg they rest (1 as people do on the whole, 1.5 at their ease), and `createAttention` (`motion/people/person-attention.js`) lays over the movement what they mind: breath, blinks, a look at one thing and another and after whoever passes, and for a visitor who comes near the eyes, then the head, then the shoulders, with a nod and a smile. The eyes stay on them through the nod, and go down further than the head does to somebody lower, so that no brow or frame of glasses hides them.

```js
import { createAttention } from 'roamwright/motion/people/person-attention.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const guide = createPerson({ seed: 4 }),
  heeds = createAttention(guide.figure, { near: 4, sights: [{ x: 3, y: 5, z: 9 }] });
guide.move('stand', { feet: { ahead: 0.06 }, rests: 1.3 });

function frame(seconds, eye, others) {
  guide.update(seconds, eye);
  heeds.update(seconds, { visitor: eye, others }); // others: { x, y, z, vx, vz } each
}
```

Somebody in clothes of their own takes seconds to make. `personJobs` (`rendering/people/person-jobs.js`) has a worker do it, so that the page goes on. `standPerson` (`rendering/people/standing-person.js`) puts them in a place of a world of `createWorld`: `at` says where and which way they face, `make` who they are and how they stand, `heeds` what they look at, and `room` how far round them nobody walks. The worker paints their skin and their shapes go to the card a part in each frame, so no frame is held as they arrive.

By night they are lit by the lamps they stand beside, each from its own side, so that a face has a bright cheek and a dark one: `lamps: { uniforms, beside: [{ x: 2, y: 3.5, z: 1 }] }`, with the uniforms of a town (`cityUniforms`), whose map of lamps falls on them too. Without a town `lampsBeside` (`rendering/light/lamps-beside.js`) does it for any object:

```js
import * as THREE from 'three';
import { lampsBeside } from 'roamwright/rendering/light/lamps-beside.js';

const uNight = { value: 0 }, // 0 by day to 1: yours to turn as it grows dark
  stall = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), new THREE.MeshStandardMaterial());
lampsBeside([{ x: 1.5, y: 2.6, z: 1, colour: 0xffd9a6, light: 14, reach: 12 }], { uNight }).shineOn(stall);
```

Only what is told stands in that light: it is no light of the scene, which every surface would pay for.

## A movement of your own

One that is done once is a table of moments, as in [Make a new kind](make-a-new-kind.md#change-how-it-behaves). One that goes on is a function that turns the bones, over a body standing at ease:

```js
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
import { createMovement } from 'roamwright/motion/people/movement.js';

defineKind('movement', 'flap', {
  title: 'Flap the arms',
  pose(body, { t, pace, reach }) {
    for (const arm of body.arms) arm.upper.rotation.z = arm.side * reach * (0.8 + 0.5 * Math.sin(6 * pace * t));
  },
});
const flap = createMovement('flap', { reach: 1.2 });
flap.pose(0.5);
```

With a `speed`, in metres a second for a grown person's legs, it walks under what `pose` adds.

## What it does not do

- It keeps to level ground. The people of a film and those near in a crowd have their feet set on slopes and stairs by the engine's own figures; a skeleton of your own does not.
- `reach` brings the palm to a place and does not close the fingers.
- A film's actor takes a movement told as an `act`, not one told as a `pose`.
- The far people of a crowd are drawn from ready steps, so a movement of your own shows only on those who are near.
- Two arms and two legs move by themselves. A further pair of arms follows the first a little later. More legs than two are a creature's ([Make a new creature](make-a-new-creature.md)).
