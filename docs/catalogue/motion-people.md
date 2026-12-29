---
title: motion/people
---

# motion/people

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/people/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A dead beast that lies on the ground, neither sunk in it nor over it

`layOnSide` of `motion/people/figure-rest.js` ([Parts](part.md)). Where a figure rests on its side. A body turned over about the line it stands on would sink or float by whatever its lowest point comes to: how far that lies below the figure's origin once it is rolled belongs to the body (a paw's reach to the side, a flank's depth), so it is read from the figure's own points, as it stands, and kept for its geometry.

```js
import * as THREE from 'three';
import { layOnSide } from 'roamwright/motion/people/figure-rest.js';

const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.3)),
  group = new THREE.Group().add(body);
layOnSide({ seed: 0.7, yaw: 0, hi: body }, { lean: 0, size: 1 }, group, 1); // over on its side, its lowest point on the ground
```

## A few people who stand together and talk, seen from close by

`createTalk` of `motion/people/people-talking.js` ([Wholes](whole.md)). People who stand together and talk: two to five, each a person of their own (`createPerson`). One speaks and the others look at them, nod and now and then laugh with them; whoever speaks looks from one to the other and away while they think, and tells it with their hands; the word goes on to another. Meanwhile each stands on one leg and then on the other, takes a small step, drinks of their coffee, looks at their telephone or shows it. Whoever comes near is looked up at and greeted, by one sooner than by another, and the talk goes on.

```js
import { createTalk } from 'roamwright/motion/people/people-talking.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const friends = [0, 2.1, 4.2].map((turn, i) => {
    const friend = createPerson({ seed: i + 1, grip: true, leftGrip: true });
    friend.group.position.set(Math.sin(turn) * 0.75, 0, Math.cos(turn) * 0.75);
    friend.group.rotation.y = turn + Math.PI; // to the middle
    return friend;
  }),
  talk = createTalk(friends.map(person => ({ person })), { seed: 0.3 });
// each frame: talk.update(seconds, { visitor: camera.position });
```

**Gives back:** `update` poses them all: `visitor` is where the visitor's eyes are, `others` whoever moves about, `eye` where they are seen from, if that is another place. `turns` says who speaks. `begin` has them stand as they do in this talk again, where one of them has been elsewhere meanwhile.

## A gesture of my own that a person does once

`defineAct` of `motion/people/define-act.js` ([Parts](part.md)). A one-off gesture or blow passes through moments with anticipation, follow-through, and shoulder-to-elbow-to-wrist lag while keeping exact cue, sheath, and grasp timing. Its moments name the parts of a gesture (figure-gestures.js): angles in radians, the hips' sink and shift in figure units.

```js
import { defineAct } from 'roamwright/motion/people/define-act.js';

const nod = defineAct(1.2, 'right', [[0.4, { nod: 0.3 }]]);
// a person does it by its name, in a film and alone: defineKind('movement', 'nod', { title: 'Nod', act: nod })
```

**Gives back:** The act.

## A musician who plays a fiddle, a viol or a rebec under the chin

`createFiddlePlaying` of `motion/people/fiddle-playing.js` ([Parts](part.md)). Someone who plays the fiddle: where the fiddle and its bow are from moment to moment, and where the two hands have to be. The body sits on the collarbone under the chin, the left hand closes at the head of the neck, and the bow goes over the strings in long strokes, a little uneven, as a player's are.

```js
import { createFiddlePlaying } from 'roamwright/motion/people/fiddle-playing.js';

const playing = createFiddlePlaying({ stroke: 2.5 });
playing.set(seconds, { left: 1, high: 1.43 }); // his left is +x here, and his shoulders are so high
// by the chest's own matrix: `playing.fiddle` lays a `fiddle` whose foot is at its origin, `playing.bow` a `fiddleBow`; the right hand goes to
// `playing.bowHand` and the left to `playing.neckHand`
```

**Gives back:** Where both are and where the palms go, all kept and filled anew by `set`, which is told the moment, on which side the left is (1 for +x, -1 for -x) and how high the shoulders are.

## A page that turns, a cup that goes to the mouth, a book looked for on its shelf

`setArm` of `motion/people/pastime-moves.js` ([Parts](part.md)). What goes on while people pass the time: a page turns, a hand goes to the mouth, to the back of a book on its shelf or along a broom, a head nods. Each by the figure's own clock, over the arms and the head as `poseHands` (pastimes.js) has set them. A world adds a row for what it adds to `HANDS` (pastime-places.js).

```js
import { DOING, setArm } from 'roamwright/motion/people/pastime-moves.js';

DOING.wave = ({ right }, { turns }, { t }) => setArm(right, turns, 0.5 + 0.5 * Math.sin(t * 6));
```

## A person does one of the known acts by its name

`actOf` of `motion/people/figure-acts.js` ([Parts](part.md)). The acts any person can do, by name, and how one is begun and followed as it goes: what is under way passes into what comes after it. How an act is made is define-act.js.

```js
import { actOf, startAct } from 'roamwright/motion/people/figure-acts.js';

startAct(actor, 'halt');
const parts = actOf(actor, 1 / 60); // each frame, by the seconds gone: the parts of the act (gesture-parts.js), or null when none is under way
```

**Gives back:** Its parts as an array of ACT_PARTS values (the arms' as values to take, as far as HAS_LEFT and HAS_RIGHT say; the rest as amounts to add; GRASP the radius of what the right hand holds), shared by every call; or null if it is over or has not begun.

**Made of:**

- `motion/people/figure-body-acts.js`: One-shot actions which use the legs or put a palm on a moving part of the body.
- `motion/people/figure-thing-acts.js`: The acts by which people put away what they carry in the hand, and have it again: slung on the back, laid on the ground, taken up, let fall.

## A person who walks, sits, talks and looks round, from one call a frame

`createFigurePose` of `motion/people/figure-pose.js` ([Wholes](whole.md)). The pose pipeline of a world's people: one call makes everything that moves a person's figure (geometry/bodies/figure-bones.js, built by geometry/people/figure-body.js and rendering/people/figure-skeleton.js) frame by frame: the pose it eases into (figure-pose-table.js), the gestures of its hands (figure-gestures.js), what it does once (figure-acts.js), a seat, a knee, a slope under a body on the ground (figure-seat.js), its arms and what they hold (figure-arms.js), a blade drawn along its sheath (figure-blade-slide.js), a bow (figure-bow-draw.js), its legs and stride (figure-legs.js, figure-locomotion.js), its face, head and breath (figure-head.js) turned to whoever holds the stage (figure-gaze.js), a horse ridden, mounted and left (figure-mount.js, figure-mount-up.js), its whole figure placed and its cloak swung (figure-body-place.js), what hangs from it swung (figure-sway.js), and two people linked (figure-links.js): one carried, one riding pillion, one held back, a small creature up an arm.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createFigurePose, figureActor } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ ground: groundAt });
const walker = Object.assign(figureActor(actor, { id: 'walker', look: {} }), { active: true, space: 'world', pose: 'idle', seed: 0.4 });
poseActor(walker, 0, dt, seconds);
```

**Gives back:** poseActor(a, i, dt, t): moves, poses and animates one visible actor (the i-th of the cast: its index keys what the pipeline keeps for it) for a frame of dt seconds at the page's time t, after travel(a, dt) has moved it; applyActorLinks(dt): once a frame after the whole cast is posed; keepClear(a, dt): for each last of all, its arms kept out of the furniture. And what a world's scenes ask of its people: newMove, travel, faceTo, gaitChanged, motionOf (figure-locomotion.js); takePose; startAct(a, name, delay) and acts (the table); gaze, heed, setGaze, lookOf, blast (figure-gaze.js); setAfoot, getUp, getDown (figure-mount.js, figure-mount-up.js); horseCue(a, kind, options): direct a scene mount. Kinds are 'rear', 'buck', 'toss', 'stamp', 'shy', 'founder', 'bolt', 'lead', 'hold', 'throw' and 'body'. Bolt, throw and body take world x/z and may specify peak speed (metres per second). Lead takes an actor and optional across offset (metres). Hold releases the lead. Throw and body wait for a lethal strike unless the rider is already dead or a recovery pose is supplied. Throw and founder take side (-1 or 1) and outcome (the rider's landing pose, or the one they get up into). A founder also takes `killed` (the horse lies dead: when the rider dies, by default) and `fallen` (it lies from the start), and both may take `landed`, as a fall does. Body may take headless. Link the figures with linkActors, setDown, unlinkActor, clearActorLinks, and hold a fixed point with both hands with gripAt, releaseGrip (figure-links.js); closeHand, openHand, inHand, takeGear, giveGear (figure-arms.js); reachArm, which leaves an arm a link poses to the link. fall(a, how): someone falls, or leaps down (figure-fall.js createFigureFall). **Shown by:** [scenes.js](../../examples/scenes.js).

**Made of:**

- `motion/people/arm-over-ground.js`: Keeps the arms of somebody on the ground out of it: a hand that reaches down, hangs beside a body crouched on a slope or lies beside one stretched out on it rests on the ground there and goes no deeper; of one who lies it stays out of the stones too.
- `motion/people/at-ease.js`: What the hands of someone who stands about do.
- `motion/people/bend-at-edge.js`: How far somebody may bend forward beside a table, a counter or a rail that is high for them: a child who gets up from one, or is pulled toward it, keeps the breast and the head before its edge until they are over it.
- `motion/people/figure-arms.js`: The arms and hands of a person's figure, and what they hold: a recoil, a gesture, an act done once and a blow taken shape them in turn; then they swing against the stride, bend at the elbow, turn at the wrist, draw and sheathe a blade, keep an upright thing upright, and drop what they held when their owner dies.
- `motion/people/figure-at-furniture.js`: People at a table, a bench, a counter, a bed or a rail: the trunk stands off its edge, and an arm lies on it, hangs before it or goes over it, but never through it.
- `motion/people/figure-blade-slide.js`: A blade drawn out of its sheath along its length, and put back the same way, as the acts draw and sheathe do it (figure-acts.js, an act's `slide`).
- `motion/people/figure-body-place.js`: Where a person's whole figure stands and how it leans, and the cloak that hangs from its shoulders: an upright figure on the ground at its place (banking gently into fast turns), a falling body buckling through its knees before meeting the slope under it, a creature as its own motion has it.
- `motion/people/figure-bow-draw.js`: An archer's bow in the hands.
- `motion/people/figure-gestures.js`: Gestures: what the arms, the trunk and the head of a person's figure do in a pose beyond holding it.
- `motion/people/figure-legs.js`: The legs and the hips of a person's figure: a figure on its feet strides from hip to planted sole (figure-locomotion.js), takes alternating pivot steps when turning in place, shifts its weight from one leg to the other where it stands, or buckles asymmetrically through its knees when collapsing; one seated, kneeling or climbing bends its knees as its pose has solved them (figure-seat.js); the hips go over the bearing foot, and the trunk turns with the shoulders against the leading leg.
- `motion/people/figure-links.js`: Coupled physical attachments between two people's figures in a scene: - 'carry': `host` cradles an unconscious `subject` across both forearms.
- `motion/people/figure-own-gear.js`: A figure's own gear in its hands: a blade drawn for a fight and put away after it, kept through a fall, let fall by a dead hand and taken up again on rising, and what a scene takes from it and gives back.
- `motion/people/figure-pose-frame.js`: One person's frame, from the pose it eases to down to where its whole figure stands: the steps below run in this order, each in the module of its concern, and hand what they work out to the next through one work record.
- `motion/people/figure-saddle-link.js`: A limp body laid across a horse behind its rider, belly down over the croup.
- `motion/people/figure-sway.js`: What hangs from a person swings with their motion and the outdoor wind: the hair that falls below the nape, on one bone at the nape, and what is worn at the belt (a scabbard, a sheath at each hip, a satchel), on the belt's.
- `motion/people/hand-hold.js`: What a scene puts in a figure's hands: a hand closes round it, opens again, and says where the middle of its grip is, unless it holds its owner's own gear (figure-own-gear.js).
- `motion/people/legs-over-ground.js`: Legs kept over the ground while a body goes from one posture to another.
- `motion/people/lying-floor.js`: What somebody who lies has under and beside their arms: the ground, or the floor, deck or bed they lie on, and on it what stands about their shoulders.
- `motion/people/lying-room.js`: Which way a body goes down where walls and furniture stand about it: on the side it was given, unless something too high to lie on stands there within its length and nothing does on the other side.
- `motion/people/pose-work.js`: What the steps of one person's frame hand on to each other (figure-pose-frame.js): one record, filled anew for each person, and whether a body is between two postures.
- `motion/people/speech-gesture.js`: What the hands of someone speaking do.

## A rider who gets down from the horse

`createDismount` of `motion/people/dismount.js` ([Parts](part.md)). A rider getting down from a horse: a leg over, a drop, the knees taking it.

```js
import { createDismount } from 'roamwright/motion/people/dismount.js';

const down = createDismount({ x: 0, y: 1.5, z: 0, rx: 0, ry: 0, rz: 0 }, { x: 0.8, z: 0, ry: 0, negativeY: 0, positiveY: 0 }, 1);
const hip = down(0.5); // half way: the hip's place and lean, how far the legs are drawn up
```

**Gives back:** Sample 0 (seated) to 1 (ready). Blend the seated pose toward tucked limbs by tuck, and to a leg reach of negative or positive metres by the fraction unfold. Both soles stay planted while load shifts the torso into the final stance. **Shown by:** [scenes-flight.js](../../examples/scenes-flight.js).

## A skirt or a dress on somebody who sits

`foldSkirt` of `motion/people/seated-skirt.js` ([Parts](part.md)). How the back of a skirt goes with whoever sits down or walks. Before, a skirt lies on the thighs and goes with them; behind, it hangs from the seat on a bone of its own. As the thighs come up that bone turns with them, so that the cloth lies flat under them, pressed on the seat, instead of standing out behind. Of one who walks the leg that is behind pushes it back.

```js
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { restPose } from 'roamwright/motion/people/pastimes.js';
import { foldSkirt } from 'roamwright/motion/people/seated-skirt.js';

const body = bindBody(),
  back = { rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } }; // the bone, which turns where the thighs do
restPose(body, 'sit', { t: 0, own: 0, rest: 0, shift: 0 });
foldSkirt(back, body);
```

**Gives back:** How far it lies, 0 hanging to 1 pressed on the seat.

## An arm that never jumps nor stops short when it is told to do something else

`createArmTravel` of `motion/people/arm-travels.js` ([Matter and motion](matter.md)). An arm that goes from one thing it does to the next: the angles of its joints leave with the speed they have, whatever they were at, and come to rest at the new ones, the elbow a little after the shoulder and the wrist after the elbow. What it goes to may itself move, as an arm does that hangs.

```js
import { createArmTravel } from 'roamwright/motion/people/arm-travels.js';

const arm = createArmTravel([0, 0, 0.1, -0.2, 0, 0, 0]); // the row it hangs by
arm.goTo([-0.3, -0.2, 0.2, -1.5, 0, 0, 0], 0.7);
arm.step(1 / 60); // arm.row: its angles now
```

**Gives back:** `goTo` sets it on its way, `step` moves it on and gives its row, `put` has it there at once; `left` are the seconds until it is there.

## Fingers that close round a cup, a sword hilt or a book

`heldAt` of `motion/people/hand-grasp.js` ([Parts](part.md)). A hand closed on something, as a hand closes: the thing lies against the palm, each finger bends joint by joint until its flesh meets it, and the thumb goes round the other way until it meets the thing or the fingers that have come round to it. So nothing of the hand is in what it holds, however thick that is or whatever its form.

```js
import { heldAt } from 'roamwright/motion/people/hand-grasp.js';

const [x, y, z] = heldAt(0.2, 1, 0.016); // where the middle of a rod 32 mm thick lies in a left hand that hangs
```

## Hands that hold a book, a cup, a telephone, a ring of bread, a pen

`fingersAbout` of `motion/people/pastime-grasps.js` ([Parts](part.md)). How a hand holds what somebody reads, drinks or eats: told once for a kind of thing, it says where the arm brings the hand for the thing to be in its place, where the thing hangs on a hand that carries it away, and how each finger lies: a book's cover on the fingers and the thumb on its page, a telephone in the palm, a cup in the fist, the fingers' ends on the keys. So hand and thing are never told apart, and never come apart.

```js
import { GRASPS, fingersAbout } from 'roamwright/motion/people/pastime-grasps.js';
import { handOf } from 'roamwright/motion/people/figure-fingers.js';

const pose = fingersAbout(handOf(), GRASPS.page, 0.4); // the hand at the edge of an open book
```

**Gives back:** The pose.

## Hands that hold a cup, show a telephone, read a watch or tell something

`rowsOf` of `motion/people/hand-places.js` ([Parts](part.md)). Where the hands of somebody who stands go for what they do with them: a cup held before them and at the mouth, a telephone looked at or shown, a wrist whose watch is read, the strap of a pack, and the gestures of one who speaks. Each is a place, the way the thumb's side of the hand points and the way its back looks, in metres on the figure as it is modelled, told for a hand at x > 0; `rowsOf` brings the arms of one body to them, once.

```js
import { rowsOf } from 'roamwright/motion/people/hand-places.js';

const rows = rowsOf({ breadth: 0.17, eyes: [0, 1.6, 0.08] }, ['cup', 'sip']);
rows.sip[1]; // the seven angles of the arm at x > 0 with the cup at the lips
```

**Gives back:** By name the row of the arm at x < 0 and that of the one at x > 0, in the order of `HABITS` (crowd-idle.js).

## My own skeleton to nod, bow, wave, throw or do an act of my own

`gestureAt` of `motion/people/body-gesture.js` ([Parts](part.md)). An act of the hands and the back (figure-acts.js: a nod, a bow, a throw, a drink, or a world's own) laid on any skeleton (geometry/bodies/skeleton.js). What it says of the left and the right arm, the first pair does, and each further pair after it a moment later. A near figure's muscles have the same acts for themselves, with what is in the hands (figure-pose.js, startAct).

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { gestureAt, gesturePose } from 'roamwright/motion/people/body-gesture.js';
import { FIGURE_ACTS } from 'roamwright/motion/people/figure-acts.js';

const body = bindBody(skeletonOf({ shoulders: [1.43, 1.2] })), // four arms
  parts = gestureAt(FIGURE_ACTS.bow, 0.6);
if (parts) gesturePose(body, FIGURE_ACTS.bow, 0.6, parts, 1); // 0.6 s into a bow
```

**Gives back:** Shared by every call; none before it begins and after its end.

## One person who looks at whoever comes near, greets them, and looks about while nobody does

`createAttention` of `motion/people/person-attention.js` ([Parts](part.md)). What one person who stands somewhere heeds, laid over a movement had alone (movement.js): they breathe and blink, look at one thing and then another, follow whoever passes, and give their attention to a visitor who comes near: the eyes go first, the head after them and the shoulders last, with a nod for whoever has just come and a smile while they stay. The eyes keep to what is looked at while the head nods or the movement bows it, and to somebody lower they go down more than the head does, so that a brow or the frame of a pair of glasses does not hide them. One who is in a talk minds whom they talk with: a visitor is looked up at and greeted, and the talk goes on, with a look at them now and then (people-talking.js tells whom they mind). Only the bones of a figure are turned, so it goes with `createPerson` and with any figure of the same skeleton.

```js
import { createAttention } from 'roamwright/motion/people/person-attention.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const guide = createPerson({ seed: 4 }),
  heeds = createAttention(guide.figure, { seed: 0.4, near: 4, sights: [{ x: 3, y: 5, z: 9 }] });
// each frame, after the movement: guide.update(seconds); heeds.update(seconds, { visitor: camera.position, others: people.bodies });
```

**Gives back:** `update` is called after the movement has posed them: `visitor` is where the visitor's eyes are, `others` whoever moves about, their places at their feet and how fast they go. `minds`: whether a visitor has their attention.

## People at work with their hands: hammering at a boat, mending a net, stirring a pot

`tellTrades` of `motion/people/trade-movements.js` ([Parts](part.md)). What people do at their work with their hands, kneeling, sitting on the ground or standing: a caulker who drives oakum into a seam, a fisherman who mends his net, one who stirs a pot. A world tells of them once, and then any row of its people `does` them by name.

```js
import { tellTrades } from 'roamwright/motion/people/trade-movements.js';

tellTrades(); // before `createWorld`
// people: { list: [{ x: 4, z: 2, rot: 1.6, does: 'caulk' }, { x: 9, z: 2, does: 'mend' }] }
```

**Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## People round a fire who talk with one another, without a crowd or a film

`settleToTalk` of `motion/people/fireside-talk.js` ([Parts](part.md)). People who sit in a round and talk: each looks from one to another, nods, and raises a hand when it is their turn. For figures that sit there already and do nothing else, as those far off round a camp's hearth; one that a crowd or a film moves has its own ways.

```js
import { Object3D } from 'three';
import { settleToTalk, talkInTurn } from 'roamwright/motion/people/fireside-talk.js';

const part = () => new Object3D();
const sitter = { group: part(), head: part(), chest: part(), armL: part(), armR: part(), foreL: part(), foreR: part() };
settleToTalk(sitter, { phase: 1.2 });
talkInTurn(sitter, 12.5, { phase: 1.2 }); // each frame, with the seconds of the scene
```

## People who float where nothing has weight

`createWeightless` of `motion/people/weightless.js` ([Parts](part.md)). A person where nothing has weight (`createWeightless`): laid over the figure's pose each frame, after the pose has been set. The whole body turns about its own middle instead of standing on its soles, wherever a driver takes it (motion/physics/drift-path.js). Its limbs come away from its sides into the half-bent rest a body falls into when no muscle holds it, and each trails by its own inertia: pushed on, turned or stopped, the trunk goes first and the arms, legs, head, hair and cloth come after and swing past. Hands can hold on: to a rail, a ledge, another's foot. Units are metres, seconds and radians.

```js
import { createWeightless } from 'roamwright/motion/people/weightless.js';

const afloat = createWeightless({ reachArm() {} }); // `createFigurePose(...).reachArm` for whoever pushes off or holds on
afloat.float(actor, (t, out) => Object.assign(out, { x: 0, y: 2, z: t * 0.1, yaw: 0.2 * t, pitch: 0, roll: 0 }));
```

**Gives back:** `float(actor, driver, { posture, ease, clock })` hands an actor to a driver, `ease` seconds to come off its feet, `clock` the driver's time now; `posture(actor, name, seconds)`; `flail(actor, share, seconds)` sets its arms wheeling (0 stops them); `hold(actor, side, target, { seconds, radius })` puts its left (-1) or right (1) hand to a point, a function that writes the point into a vector, or a bone; `letGo(actor, side, seconds)`; `settle(actor, seconds, floor)` gives it back its weight and its own pose, standing on `floor` (world metres) when that is told; `state(actor)` where its driver has it now, or null; `tick(dt)`, after the figures are posed; `reset()` lets all go at once.

## People who read, write, eat, lie on the grass, sit cross-legged, lean at a wall

`restPose` of `motion/people/pastimes.js` ([Parts](part.md)). What people do who stay in a place for a while: how the body rests (cross-legged on a lawn, on the back, on the front over a book, leaning at a wall, beside the seat and the ground of body-poses.js) and what the hands are at meanwhile (reading, writing, typing, eating, talking, listening). The two are told apart, so whoever sits, lies or leans can read; what they read is drawn where the pose has it (`thingOf`). How one sits down there and gets up again is in settling-down.js. The arms are brought to their places once for a body (arm-to-place.js); a frame only sets them.

```js
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { poseHands, restPose } from 'roamwright/motion/people/pastimes.js';

const body = bindBody(),
  now = { t: 12, own: 0.4, rest: 0, shift: 0 };
restPose(body, 'prone', now); // on the front, up on the elbows
poseHands(body, 'prone', 'read', now);
```

**Made of:**

- `motion/people/pastime-places.js`: Where the hands are of people who read, write, type, eat, listen or do nothing as they rest, and what they have before them: the rows from which pastimes.js works out the arms of each body.
- `motion/people/rest-ways.js`: The ways people rest: on a seat, on the ground or a step, cross-legged, on the back, on the front, leaning at a wall.

## People who sit down, lie down and get up again

`standsBefore` of `motion/people/settling-down.js` ([Parts](part.md)). Sitting down and getting up again: on a seat, on the ground or a step, onto the back, onto the front over hands and knees, against a wall. A body goes from how it stands to how it rests (pastimes.js) and back, its feet staying where they are until its weight is off them.

```js
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { settlePose, settlesIn, standsBefore } from 'roamwright/motion/people/settling-down.js';

const body = bindBody(),
  now = { t: 12, own: 0.4, rest: 0, shift: 0 };
standsBefore('sit'); // 0.6: where one stands, metres before the seat
settlePose(body, 'sit', 0.7 / settlesIn('sit'), now); // 0.7 s into it
```

**Gives back:** Metres; less than 0 behind it, where one goes down on hands and knees first.

## Somebody who stands for a long time and does not look rooted to the ground

`createSmallSteps` of `motion/people/small-steps.js` ([Parts](part.md)). The small steps of somebody who stands: now and then the foot that bears nothing is lifted a little, set down a hand's breadth from where it was and turned a little, as people do who have stood for a while. A foot moves only while the weight is on the other, and never while it is on the ground.

```js
import { createSmallSteps } from 'roamwright/motion/people/small-steps.js';

const steps = createSmallSteps({ seed: 0.3 }),
  feet = { ahead: 0.06, moved: steps.moved }; // what `plantBothFeet` and the movement `stand` take
steps.update(12, -0.8); // each frame: the clock, and which leg bears them (standing-weight.js)
```

**Gives back:** `moved` is written by `update`, which is told the clock and where the weight is: -1 on the leg at -x to 1 on that at +x.

## The hands of a person who stands about, drinks, reads a message or talks

`createStandingHands` of `motion/people/standing-hands.js` ([Parts](part.md)). What the hands of somebody who stands do: one holds a coffee and now and then lifts it to drink, a telephone that is looked at or shown, or the strap of a pack; the other hangs, is put on the hip or in a pocket, tells what is being said, or comes up so that the watch on it is read; two that hold nothing are folded or clasped as well. One thing goes over into the next without a stop (arm-travels.js), a cup is kept level all the way to the lips, and the strokes of a hand that speaks fall on the words that are stressed (speech-cadence.js).

```js
import { createStandingHands } from 'roamwright/motion/people/standing-hands.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const friend = createPerson({ seed: 4, grip: true, leftGrip: true }),
  hands = createStandingHands(friend.figure, { seed: 0.4, holds: { right: { name: 'cup' } } });
// each frame, after `friend.update(seconds)`: whether they speak, and how loud
hands.update(12.5, { voice: 1, mine: true });
hands.now.sips; // how far the cup is at the lips, 0 to 1
```

**Gives back:** `now`: how far the cup is at the lips and whether it goes there, the bone of the hand they look at if they do, whether they show what is in it, and how far a hand is up that speaks. `update` is told whether it is their turn (`mine`), how far their voice is there, how many seconds are `left` of the turn, and how far they laugh.

## To have my own skeleton walk, run, sit, fall, reach or make a gesture

`createMovement` of `motion/people/movement.js` ([Parts](part.md)). A movement to be had alone, for any skeleton (geometry/bodies/skeleton.js): a walk, a run, a stand, a gesture, sitting, riding, a fall, a hand that reaches. It is told the skeleton's names and lengths, and how fast, how large, how heavy and in what mood; a longer leg then steps longer and slower by itself. The pose is worked out from the time alone, so it can be wound back, and nothing new is made in a frame.

```js
import * as THREE from 'three';
import { jointsOf, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { createMovement } from 'roamwright/motion/people/movement.js';

const troll = skeletonOf({ high: 3, arm: 1.3 }),
  figure = new THREE.Group(),
  bones = {}; // your own bones or groups of three.js, by the skeleton's names
for (const { name, on, at } of jointsOf(troll)) {
  bones[name] = new THREE.Group();
  bones[name].position.set(...at);
  (on ? bones[on] : figure).add(bones[name]);
}
const walk = createMovement('walk', { skeleton: troll, bones, weight: 0.6, mood: 'glad' });
// each frame: walk.pose(seconds); figure.position.z = walk.travels * seconds;
```

**Gives back:** `pose` turns the bones to a moment; `travels` is how fast it goes, metres a second, for whoever moves the figure along; `seconds` how long it takes, or Infinity. **Shown by:** [scenes-movement.js](../../examples/scenes-movement.js).

**Made of:**

- `motion/people/both-feet.js`: Both feet of somebody who stands kept flat where they stand, while the hips go from the one over to the other.

## To know who speaks, who is spoken to and who laughs in a group of people at any moment

`createTurns` of `motion/people/talk-turns.js` ([Matter and motion](matter.md)). How the word goes round among two to five who stand together: who speaks, for how long, to whom, what is asked of somebody and then answered by them, and what is laughed at. No turn is as long as the last, whoever speaks may go on, and nothing comes round again. It is worked out from the clock and a seed alone, so it can be asked for any moment and be wound back.

```js
import { createTurns } from 'roamwright/motion/people/talk-turns.js';

const turns = createTurns(3, { seed: 0.4, shares: [2, 1, 1] }), // the first of them talks as much as the other two
  now = turns.at(12.5); // { speaker: 1, to: 0, voice: 1, since: 2.1, … }
turns.laughs(2, 12.5); // how far the third is into a laugh, 0 to 1
```

**Gives back:** `at`, `laughs`.

## Public, without an example yet

- `motion/people/act-table.js`: The acts a figure can do in one world: the engine's own (figure-acts.js) and those the world has told of with `defineKind('movement', name, { act })`.
- `motion/people/arm-to-place.js`: An arm brought to something: the angles of shoulder, elbow and wrist by which a hand closes on a place, the thing it holds lying along a given way and its palm turned to a given side.
- `motion/people/biped-lie-ground.js`: How a body lying down or crawling meets the ground under it: the slope it lies along, and the steps (a wall, a parapet, a ledge) it lies beside rather than up.
- `motion/people/biped-posture.js`: How a person's trunk behaves between the great movements: the small shifts of one who sits still, the turn of one who listens, the change from one posture to another.
- `motion/people/body-attention.js`: The body after the head.
- `motion/people/contact-transition.js`: One hand gives a thing to another: reach, take it over, draw back.
- `motion/people/crowd-idle.js`: The life of a crowd's people while they stand about: nobody idle stands like a post.
- `motion/people/crowd-talk.js`: Whose turn it is to speak among people who talk together: one speaks, the others listen and look at them, and the word goes round.
- `motion/people/cup-in-hand.js`: A cup in the hand: the fingers go round its side and it stands level, the thumb uppermost, as far as the wrist can turn.
- `motion/people/fall-acting.js`: What a body tries to do as it falls: catch its balance, reach for what it lost, tread the air, put its arms out before the ground.
- `motion/people/fall-obstacles.js`: What stands beside a falling body: walls and whatever else a walker may not pass through, and other people on their feet.
  - `motion/people/body-beams.js`: The bodies a falling one may meet, as round beams: the barrel and the neck of a horse, standing or lying, and the trunk and the thighs of people who lie on the ground.
- `motion/people/figure-act-moments.js`: The parts of an act at any moment of it.
- `motion/people/figure-astride.js`: A rider's leg down the side of their horse: the thigh and the knee that put the ball of the foot on the stirrup's tread, whatever the rider's size, the length of the leathers and the lean of the trunk.
- `motion/people/figure-body-links.js`: Paired figure placement after both skeletons have been posed.
- `motion/people/figure-contact.js`: Hand contact, anticipation and timed responses between figures.
- `motion/people/figure-couplings.js`: The kinds of link two people's figures can be held together by, as `figure-links.js` carries them out and tools that check a scene's words look them up.
- `motion/people/figure-crawl.js`: Ground support on the assembled figure, after its ordinary pose.
- `motion/people/figure-fall.js`: People who fall: from the moment something takes their balance, over the edge and through the air, to rest on what stops them (`createFigureFall`).
  - `motion/people/figure-leap.js`: A leap down, by will: the knees gather, the legs drive, and the body goes the way of anything thrown, for as long as its height takes.
- `motion/people/figure-fingers.js`: How the fingers of a hand lie that holds nothing: open, slack, laid on a table, flat, spread or pointing (hand-grasp.js closes them on what a hand holds).
- `motion/people/figure-folds.js`: Optional intermediate joints in a figure's forearms and shins, as they hang and move (geometry/people/figure-folds.js binds the skin to them).
- `motion/people/figure-gaze.js`: Gaze: where people's heads turn.
- `motion/people/figure-grip.js`: A hand's grip: the fingers and thumb of a hand whose fingers bend (figure-fingers.js) close round what the hand is given, by its radius, the thumb over, and open again when it is let go, eased, never at once.
- `motion/people/figure-ground-change.js`: People who get up from the ground, or lie down on it, by their own strength: a figure's bones over the ways of motion/people/ground-change.js.
- `motion/people/figure-head.js`: The face, the head and the breath of a person's figure: the face eases into its mood, the eyes blink and wander, the jaw works while its owner speaks (to the words of the caption being shown, if any); the head turns to whoever holds the stage and the shoulders rise with each breath, harder after a run or a fight.
- `motion/people/figure-mount-up.js`: Getting into the saddle and down from it.
- `motion/people/figure-mount.js`: A rider and the horse under them: the rider sits the horse's stride, lifted by it, rocked by each beat of it, banking and turning the shoulders into rein turns, and leaning into its speed, while the horse stays on the ground under them, and the reins run to the rider's fists.
  - `motion/people/mount-actions.js`: Scene-directed movement of an existing mount and transfers out of its saddle.
- `motion/people/figure-warp.js`: A body wrenched out of its shape by a power running through it (a sorcery, a curse): the arms swell and lengthen into misshapen limbs, one more than the other, their muscles heaving, and the trunk hunches and writhes, the chest rolling one way as the hips roll the other, like a snake on hot stones.
- `motion/people/gangway-passenger.js`: Articulated footing across a rolling sill.
- `motion/people/gesture-parts.js`: The parts of a person's figure that a gesture (figure-gestures.js) and an act (figure-acts.js) move, as places in an array.
- `motion/people/ground-change.js`: How a person gets up from the ground and down to it by their own strength: the way of the hips, the trunk, the head, the hands and the feet from one pose to the other, part by part as the limbs can carry the weight.
- `motion/people/ground-paths.js`: The way a point of the body takes from the ground to its feet: a smooth line through places at given moments.
- `motion/people/ground-ways.js`: The ways between lying and standing (motion/people/ground-change.js goes them): where the hips, the trunk, the hands and the feet are at each share of the way up.
- `motion/people/hands-meet.js`: Two hands of one person that lie on one another, as clasped before the belt or behind the back, or each on the other arm: how far the one goes for them to touch and not to pass into each other.
- `motion/people/iris-moods.js`: Eyes whose colour goes with their owner's mood: a colour for each mood that has one, eased from one to the next.
- `motion/people/listener-nod.js`: The nods of someone listening.
- `motion/people/person-fall.js`: One person's fall from its cause to rest, by numbers alone: the weights of motion/people/body-fall.js, held at an edge or let go, with the strength and the aims of motion/people/fall-acting.js.
  - `motion/people/body-fall.js`: A person's body as weights on joints, for as long as no leg carries it: from the hold it loses, through the air, to rest on what stops it.
  - `motion/people/body-spin.js`: A body's middle, and the turn it has about it (body-fall.js): in the air no limb, however it works, gives it one or takes one from it.
- `motion/people/pose-shapes.js`: Where a person's head, shoulders and hips come to rest in each pose of figure-pose-table.js, measured on the posed figure (test/pose-shapes.test.js measures them again), for what has to know a body's shape without posing it: a scene's forecast.
- `motion/people/posture-change.js`: Getting up from a seat, from a knee, from the haunches and from the ground, and going down to a seat, a knee and the haunches: which part of the body moves when.
- `motion/people/prop-carry.js`: Carries a load in both hands: the thing goes between them and the hands follow its grips.
- `motion/people/prop-contact.js`: Contact-transition IK for scene props: guides one or two actors' hands to a shared handoff point, a tabletop slide elevation, or a world resting point before transferring grip ownership.
- `motion/people/speech-cadence.js`: The rhythm of a spoken line worked out from its text: when the mouth moves and when it rests, with no sound to go by.
- `motion/people/stage-reactions.js`: What happens suddenly among the people of a scene (a blow, somebody going down, a scream, a blast), and when each of the others notices it.
- `motion/people/standing-weight.js`: Which leg somebody rests on where they stand.

## Inner parts that several share

- `motion/people/arm-at-edge.js`: An arm at the edge of a table, a bench or a counter: what a pose, an act or a gesture asks of it is kept, but it goes over the edge and not through it, or hangs before it.
- `motion/people/arm-lift.js`: How what is added to an arm to bring it over an edge, or to hold it before one, comes and goes: metres and seconds.
- `motion/people/arm-over-edge.js`: An arm brought to a place with its elbow kept over a height: what a forearm laid on a table asks, or a hand put out over its edge.
- `motion/people/beam-numbers.js`: How the round beams a falling body meets are written down (motion/people/body-beams.js gathers them, motion/people/body-fall.js is held out of them).
- `motion/people/body-joints.js`: The joints of a falling body (motion/people/body-fall.js), whose points and bones are in body-segments.js: what holds them together, how they stop at the end of their bend, and the muscles that pull on them, whose strengths are estimates.
- `motion/people/body-segments.js`: A falling body by numbers: its seventeen points, the bones between them, what each weighs and how thick it is, and how far each joint goes.
- `motion/people/figure-fall-bones.js`: A person's figure read as the seventeen weights of motion/people/body-fall.js, and put back on its bones: which way each bone points and about which line each elbow and knee bends.
- `motion/people/figure-limb-drags.js`: A body dragged along the ground by a limb: by one ankle, by one arm or both wrists in one hand, or between two people.
- `motion/people/figure-link-place.js`: What every placing of a linked body shares: where a joint of it is brought to, how it is turned, and a hand laid on it.
- `motion/people/figure-put-away.js`: What a hand carries, put away: a crossbow, a staff, a spear or a cane slung on the back, laid on the ground, or let fall, and taken up again.
- `motion/people/figure-seat.js`: Sitting, kneeling and riding for a person's figure: where the hips go and how the legs and seated arms reach the floor, the seat or a table; and crawling and lying bodies fitted to the slope under them.
- `motion/people/hand-level.js`: A hand brought level however the forearm behind it lies: on its edge with the thumb uppermost, or with its back up.
