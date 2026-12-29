---
title: motion/bodies
---

# motion/bodies

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/bodies/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A further arm that goes as the first two do

`FollowingBone` of `motion/bodies/arm-follow.js` ([Parts](part.md)). How the further arms of somebody with more than two go (geometry/people/more-arms.js): each does what the first arm of the other side does, less far and further out from the body. In a stride it then swings against the arm above it, and in a gesture the lower pair answers the upper one. Who poses a figure turns its first two arms alone.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { FollowingBone, armOut } from 'roamwright/motion/bodies/arm-follow.js';

const { figure } = createPerson({ garb: 'tunic' }, { detail: 1 }),
  shoulder = figure.armL.parent;
const further = shoulder.add(new FollowingBone(figure.armL)); // what hangs from it goes as the left arm does, on the other side
const lean = armOut(0); // radians out from the body, where its shoulder is a further arm's
```

## A leg or an arm that ends where I say, with its knee or elbow pointing where I say

`limbTo` of `motion/bodies/limb-to-place.js` ([Parts](part.md)). A limb of two bones brought to a place in space, its knee or elbow to a side one chooses: the turns of its first bone and the bend of its joint. For poses that lie in no one plane, as a leg folded under one who sits on the ground. Worked out once for a body, and then kept.

```js
import { limbTo } from 'roamwright/motion/bodies/limb-to-place.js';

// a left leg of a person's size, the ankle before the other knee and its own knee out to the side
const { turns, bend } = limbTo({ long: [0.46, 0.39], from: [-0.1, 0.13, 0], to: [0.1, 0.07, 0.3], joint: [-1, 0.3, 0.5] });
```

**Gives back:** The first bone's turns about x, y and z (in the order XYZ, from hanging straight down), and the second's about x.

## A limp body carried in somebody's arms, or hung by a rope

`hangBody` of `motion/bodies/hung-body.js` ([Parts](part.md)). A limp body hanging from what holds it (`hangBody`): every joint, from the held part outwards, falls towards the ground as far as it can turn, and what hangs from it falls in its turn, so a neck lolls over, a tail hangs straight and a wing droops from its shoulder. For anything built on bones; the frame it is held in is set first.

```js
import * as THREE from 'three';
import { hangBody } from 'roamwright/motion/bodies/hung-body.js';

const [arm, hand] = [new THREE.Bone(), new THREE.Bone()];
hand.position.z = 0.5;
arm.add(hand);
new THREE.Group().add(arm);
hangBody([{ bone: arm, along: [0, 0, 1], limit: 1.2 }, { bone: hand, along: [0, 0, 1] }]); // from the held part outwards
```

## How high a creature of my own stands in a film, how far it is seen and how fast it goes

`statureOf` of `motion/bodies/cast-kinds.js` ([Wholes](whole.md)). What a cast has to know of a kind of creature to place it, move it and draw it: how high it stands, from how far it is seen, what shade it throws, how fast it goes. All of it is words of the kind's one row, beside those its body is made from, so a creature told once stands in a film, is seen, shaded and paced there with nothing said again. Its body and its motions are fetched when one of it is first wanted (rendering/animals/cast-creatures.js).

```js
import { createCastKinds, statureOf } from 'roamwright/motion/bodies/cast-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'heron', { title: 'Heron', high: 0.95, sight: 160, rest: 'perch', footShade: 'none' });
statureOf({ kind: 'heron', h: 1.2 }, createCastKinds()).height; // 1.14
```

**Gives back:** Metres to its crown, and what its body is scaled by.

## Left and right not to be mixed up when a body is mirrored or turned

`armOn` of `motion/bodies/body-side.js` ([Parts](part.md)). Which hand a person's own is, and what that does to the frame their bones are posed in.

```js
import { armOn } from 'roamwright/motion/bodies/body-side.js';

const { hand, left } = armOn(actor, -1); // the arm on the side of -x as the body faces +z
```

**Gives back:** its joints, and how it is named: `side` for an arm solver, `left` for the hands. One record to each side, written anew by the next call.

## Thousands of still things whose places are worked out once

`trackWorldMatrices` of `motion/bodies/world-matrices.js` ([Matter and motion](matter.md)). Where everything stands in the world, worked out once a frame and only for what moved Update world transforms once before rendering multiple passes. Compose a local matrix when its transform changes, then propagate changes through descendants. Reparenting also invalidates the world transform. For manually managed matrices, set matrixWorldNeedsUpdate after editing the matrix directly.

```js
import { trackWorldMatrices } from 'roamwright/motion/bodies/world-matrices.js';

trackWorldMatrices(scene);
```

**Gives back:** Call it once a frame before drawing.

## Public, without an example yet

- `motion/bodies/action-dynamics.js`: Secondary biomechanical dynamics: multi-axis cloak/wind billow, anticipation and proximal-to-distal follow-through for actions and gestures, living equine head/ear/tail bearing, and knee-first asymmetric collapse mechanics.
- `motion/bodies/arm-reach.js`: Bends an arm so that its hand comes to a place, the elbow kept where a person's goes.
- `motion/bodies/figure-pose-table.js`: The poses a person's figure takes (a scene names one: `actor.pose`), as rows of nine targets, and the spring that eases a figure from one to the next (createFigurePose runs it each frame).
- `motion/bodies/figure-support.js`: Lower-body support while a figure works with its hands.
- `motion/bodies/foot-swing.js`: How a foot goes through the air from where it stood to where it will stand: it leaves the ground and comes down to it still, in its way as in its height, so that no joint over it changes its speed at a corner.
- `motion/bodies/kept-pose.js`: A body's pose noted down, and a later one mixed with it: how somebody goes over from one way of holding themselves to another without a frame's jump.
- `motion/bodies/limb-chain.js`: A limb of three lengths brought to a place in space: the root stays in the body, the palm goes where it is told, and the elbow bends in the plane it was sculpted in, however the body leans, rolls or rears.
- `motion/bodies/limb-ease.js`: Limbs that ease from where they are.
- `motion/bodies/limb-lines.js`: The lines and turns of limbs, for whoever puts a body together from its points: how a joint lies off the line of its limb, how far it goes round it, which way a shin and its foot point.
- `motion/bodies/neck-turn.js`: How a neck turns between the shoulders and the head it carries.
- `motion/bodies/pose-mix.js`: Which poses of a table (motion/bodies/pose-table.js) one body shows at this moment, and how much of each: a stride or an act is a row of poses, and between two of them the body goes on along a curve, so no frame repeats the last and no joint changes its speed at a corner.
- `motion/bodies/pose-table.js`: Many poses of one body in one table a graphics card can read: each point of each pose in two whole numbers of 32 bits, its place in three times 14 bits of the box round all the poses and the way it faces in two times 11 (folded onto an octahedron).
- `motion/bodies/skin-about-mesh.js`: Skinning that stays exact far from the world's origin.
- `motion/bodies/skin-vertices.js`: Read a skeletal pose on the CPU for static meshes and baked animation.
- `motion/bodies/wander.js`: How a body that rests still goes a little to and fro: never the way a pendulum does.
