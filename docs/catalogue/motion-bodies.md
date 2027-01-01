---
title: motion/bodies
---

# motion/bodies

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/bodies/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A cloak that swings after its wearer, and a hand that trails the elbow

`createCloakState` of `motion/bodies/action-dynamics.js` ([Matter and motion](matter.md)). Secondary biomechanical dynamics: multi-axis cloak/wind billow, anticipation and proximal-to-distal follow-through for actions and gestures, living equine head/ear/tail bearing, and knee-first asymmetric collapse mechanics.

```js
import { createCloakState, distalLagTime } from 'roamwright/motion/bodies/action-dynamics.js';

const cloak = createCloakState(); // kept by whoever wears it
const wrist = distalLagTime(0.5, 0.1); // the hand's time in a gesture that is half over
```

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

## A gait stored for the graphics card, so that a thousand can walk

`packPoseTable` of `motion/bodies/pose-table.js` ([Matter and motion](matter.md)). Many poses of one body in one table a graphics card can read: each point of each pose in two whole numbers of 32 bits, its place in three times 14 bits of the box round all the poses and the way it faces in two times 11 (folded onto an octahedron). Half of what plain positions and normals take, and finer than a fifth of a millimetre on a beast of three metres. Worker-safe.

```js
import { packPoseTable, tablePoint } from 'roamwright/motion/bodies/pose-table.js';

const pose = lift => ({ position: new Float32Array([0, lift, 0, 1, lift, 0, 0, lift, 1]), normal: new Int8Array([0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0, 0]) });
const table = packPoseTable([pose(0), pose(0.2)]);
const [x, y, z] = tablePoint(table, 1, 0); // the second pose's first point
```

## A hand that comes to a cup, a rail or a rope with the elbow where a person's goes

`createArmReach` of `motion/bodies/arm-reach.js` ([Parts](part.md)). Bends an arm so that its hand comes to a place, the elbow kept where a person's goes.

```js
import * as THREE from 'three';
import { createArmReach } from 'roamwright/motion/bodies/arm-reach.js';

const reach = createArmReach({ elbowDirection: new THREE.Vector3(0.3, -1, -0.4) });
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

## A neck that turns with the head without a crease in the throat

`neckBetween` of `motion/bodies/neck-turn.js` ([Parts](part.md)). How a neck turns between the shoulders and the head it carries. The skull does the first half of every turn on the two bones it rests on and the seven below them share the rest, so the neck has a bone of its own (`NECK`, figure-bones.js) that goes half of whatever way the head goes from the chest, about a place inside the neck: who poses a figure turns its head alone. What of the skin follows which of the three is geometry/people/neck-follow.js's to say.

```js
import * as THREE from 'three';
import { neckBetween } from 'roamwright/motion/bodies/neck-turn.js';

const neck = neckBetween(new THREE.Matrix4(), new THREE.Matrix4().makeRotationY(0.6), new THREE.Matrix4());
```

**Gives back:** `out`.

## A step that leaves the ground and comes down without a jolt

`footOnward` of `motion/bodies/foot-swing.js` ([Matter and motion](matter.md)). How a foot goes through the air from where it stood to where it will stand: it leaves the ground and comes down to it still, in its way as in its height, so that no joint over it changes its speed at a corner. Worker-safe.

```js
import { footHeight, footOnward } from 'roamwright/motion/bodies/foot-swing.js';

const height = footHeight(0.5);
const along = footOnward(0.25);
```

**Gives back:** How far along its way, 0 to 1.

## An arm of a beast or a machine with three joints that reaches a point

`bindLimbChain` of `motion/bodies/limb-chain.js` ([Matter and motion](matter.md)). A limb of three lengths brought to a place in space: the root stays in the body, the palm goes where it is told, and the elbow bends in the plane it was sculpted in, however the body leans, rolls or rears. No Three.js: turns are quaternions [x, y, z, w], places [x, y, z] in the figure's own frame.

```js
import * as THREE from 'three';
import { bindLimbChain } from 'roamwright/motion/bodies/limb-chain.js';

const bones = [0, 1, 2, 3, 4].map(() => new THREE.Bone());
const arm = bindLimbChain([[0, 1, 0], [0.1, 0.6, -0.1], [0.1, 0.2, 0.1], [0.1, 0.1, 0.15]], bones); // as it hangs at rest
arm.solve([0, 1, 0], [0, 0, 0, 1], [0.2, 0.5, 0.4], [0, 0, 0, 1], [0, 0, 0, 1]); // the palm to a point
```

**Gives back:** `reach` is how far the wrist can be from the root. `solve` sets the bones: `root` is where the limb hangs now and `body` how the bone it hangs from is turned, `palm` where its palm goes, `hand` how the length from the wrist to the palm is turned from rest, and `digits` how the digits are. A palm out of reach is reached for with a straight limb. It gives how far the limb is drawn shut from how it stood at rest: 0 as then, towards 1 folded, less than 0 stretched.

## Arms and legs that never snap when somebody is told to do something else

`createLimbEase` of `motion/bodies/limb-ease.js` ([Parts](part.md)). Limbs that ease from where they are. A pose, a gesture, an act, a grip or a link each put a figure's joints straight to where they want them, and where one takes over from another (a gesture dropped as the body sits, a carrier's arms let go) a limb would be somewhere else from one frame to the next. Here the finished figure is compared with the frame before: a joint that has suddenly turned goes after its pose over some tenths of a second, and gathers its speed as a limb does. A body another takes up or lets go comes to its new place in the same way.

```js
import { createLimbEase } from 'roamwright/motion/bodies/limb-ease.js';

const limbs = createLimbEase();
limbs.begin(dt); // before the poses of a frame
```

**Gives back:** `begin` once a frame before anything is moved or posed, which puts the joints as their poses left them; `posed` for each figure shown, once its pose and its links have set it and before a hand is guided further; and `ease` for each figure shown, after all that turns its joints, and `leave` after what still bends them round the things about it. A figure passed over for a frame begins anew. Nothing is allocated after a figure's first frame.

## How far a knee, an ankle or an elbow is bent, from the points of a body

`angleTo` of `motion/bodies/limb-lines.js` ([Parts](part.md)). The lines and turns of limbs, for whoever puts a body together from its points: how a joint lies off the line of its limb, how far it goes round it, which way a shin and its foot point. No Three.js; points are numbers in a row, x y z each.

```js
import { angleTo } from 'roamwright/motion/bodies/limb-lines.js';

const line = [0, 0, 0];
const angle = angleTo([1, 0, 0], [0, 1, 0], 0, [0, 0, 1]); // about the third
```

**Gives back:** Radians; none where the other lies on that line.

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

## Many beasts that go from walk to trot smoothly though the card draws them

`PoseMix` of `motion/bodies/pose-mix.js` ([Matter and motion](matter.md)). Which poses of a table (motion/bodies/pose-table.js) one body shows at this moment, and how much of each: a stride or an act is a row of poses, and between two of them the body goes on along a curve, so no frame repeats the last and no joint changes its speed at a corner. Allocates nothing; worker-safe.

```js
import { PoseMix } from 'roamwright/motion/bodies/pose-mix.js';

const mix = new PoseMix(); // one for each body
```

## People far from the middle of a great world who do not tremble

`skinAboutMesh` of `motion/bodies/skin-about-mesh.js` ([Matter and motion](matter.md)). Skinning that stays exact far from the world's origin. Three.js hands the GPU each bone's matrix in world space and takes the mesh's place back out in the shader, so a skinned body's vertices pass through world coordinates in 32-bit floats: some kilometres out (a room, a vision or a land laid well apart from the others) they snap to steps of millimetres, and a face whose brows, lids, lips and hair lie a few millimetres over the skin trembles and tears as the body breathes and turns. Here each bone's matrix is taken relative to the mesh in JavaScript's doubles instead, and the bind matrices are left at identity, so the shader only ever sees the body's own metres; the mesh's place joins in the model-view matrix, which Three.js forms in doubles on the CPU. What is drawn is the same; only the rounding goes.

```js
import { skinAboutMesh } from 'roamwright/motion/bodies/skin-about-mesh.js';
import { buildCanineAtOnce } from 'roamwright/rendering/animals/animal-canine-figure.js';

const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7 }, material);
skinAboutMesh(dog.hi.skeleton, dog.hi);
```

**Gives back:** The same skeleton.

## Somebody who stands at rest and yet is never quite still

`wander` of `motion/bodies/wander.js` ([Matter and motion](matter.md)). How a body that rests still goes a little to and fro: never the way a pendulum does. A stander's sway has no beat of its own (its slow drifts are the largest and it never comes round again), so a sine, which the eye learns in two turns, is wrong for it. This is worked out from the clock and the person alone: nothing is kept between frames, and the same person does the same at every visit.

```js
import { wander } from 'roamwright/motion/bodies/wander.js';

const lean = 0.02 * wander(seconds, 41, 3); // turns about every three seconds
```

## Somebody who stays seated or kneeling while the hands do something

`supportFor` of `motion/bodies/figure-support.js` ([Matter and motion](matter.md)). Lower-body support while a figure works with its hands.

```js
import { supportFor } from 'roamwright/motion/bodies/figure-support.js';

const stays = supportFor('sit', 'write'); // null where the whole body has to change
```

**Gives back:** Support to retain.

## The points of a posed body: to freeze it, to measure it, to hang something on it

`visitSkinnedVertices` of `motion/bodies/skin-vertices.js` ([Matter and motion](matter.md)). Read a skeletal pose on the CPU for static meshes and baked animation.

```js
import { visitSkinnedVertices } from 'roamwright/motion/bodies/skin-vertices.js';
import { buildCanineAtOnce } from 'roamwright/rendering/animals/animal-canine-figure.js';

const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7 }, material);
let top = 0; // how high it reaches as it is posed now
visitSkinnedVertices(dog.hi, dog.hi.geometry, (i, x, y) => (top = Math.max(top, y)));
```

## Thousands of still things whose places are worked out once

`trackWorldMatrices` of `motion/bodies/world-matrices.js` ([Matter and motion](matter.md)). Where everything stands in the world, worked out once a frame and only for what moved Update world transforms once before rendering multiple passes. Compose a local matrix when its transform changes, then propagate changes through descendants. Reparenting also invalidates the world transform. For manually managed matrices, set matrixWorldNeedsUpdate after editing the matrix directly.

```js
import { trackWorldMatrices } from 'roamwright/motion/bodies/world-matrices.js';

trackWorldMatrices(scene);
```

**Gives back:** Call it once a frame before drawing.

## To blend from one pose to the next without a jump

`keepPose` of `motion/bodies/kept-pose.js` ([Parts](part.md)). A body's pose noted down, and a later one mixed with it: how somebody goes over from one way of holding themselves to another without a frame's jump.

```js
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { keepPose, mixFrom } from 'roamwright/motion/bodies/kept-pose.js';

const body = bindBody(),
  stood = keepPose(body); // as it is now
body.chest.rotation.x = 0.6;
mixFrom(stood, body, 0.25); // a quarter of the way to the bow
```

## To know which poses a person has, or how fast they go from one to another

`easeRateOf` of `motion/bodies/figure-pose-table.js` ([Matter and motion](matter.md)). The poses a person's figure takes (a scene names one: `actor.pose`), as rows of nine targets, and the spring that eases a figure from one to the next (createFigurePose runs it each frame).

```js
import { FIGURE_POSES, easeRateOf } from 'roamwright/motion/bodies/figure-pose-table.js';

const poses = Object.keys(FIGURE_POSES);
const rate = easeRateOf('idle', 'sit');
```

**Gives back:** Its rate, a second.

## Two posed bodies joined by a jaw coupling

`startJawHold` of `motion/bodies/jaw-hold.js` ([Parts](part.md)). Pose and release for a jaw coupling between two bodies. Both contact points are read after the bodies take their poses.

```js
import { Group } from 'three';
import { placeJawHold, startJawHold } from 'roamwright/motion/bodies/jaw-hold.js';

const host = { yaw: 0, carrySocket: new Group() };
const subject = { yaw: 0, group: new Group(), carryPoint: new Group() };
subject.group.add(subject.carryPoint);
const link = { subject, host, elapsed: 0 };
startJawHold(link, 0);
placeJawHold(link, 1 / 60);
```
