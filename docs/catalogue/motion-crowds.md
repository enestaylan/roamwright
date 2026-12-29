---
title: motion/crowds
---

# motion/crowds

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/crowds/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## More than two arms on one of a crowd

`poseMoreArms` of `motion/crowds/crowd-more-arms.js` ([Parts](part.md)). The further arms of a crowd's people (geometry/people/more-arms.js), posed after everything else of them is: each does what the first arm of the other side does, as a figure's own does (arm-follow.js), so that no pose of a crowd has to know of them.

```js
import { CROWD_BONES } from 'roamwright/geometry/people/crowd-weld.js';
import { CROWD_POSE_WIDTH } from 'roamwright/geometry/people/crowd-own.js';
import { crowdRig } from 'roamwright/rendering/people/crowd-rig.js';
import { walkBones } from 'roamwright/motion/crowds/crowd-bones.js';
import { poseMoreArms } from 'roamwright/motion/crowds/crowd-more-arms.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const rig = crowdRig(createPerson({ garb: 'tunic', shoulders: [1.43, 1.24] }, { detail: 1 }).figure),
  world = new Float64Array(CROWD_BONES * 12);
walkBones(rig, world); // the seventeen that every body has
poseMoreArms(rig, world, 0, new Float32Array(2 * CROWD_POSE_WIDTH * 4)); // and those `rig.more` tells of, in two rows of the poses
```

## People walking up and down a street, thick along its market, and buyers standing at the stalls

`streetCrowd` of `motion/crowds/street-crowd.js` ([Groups and places](place.md)). Who is in a street: people going both ways along it, thicker over some stretches than over others, and those who stand at the stalls on either side.

```js
import { mulberry32 } from 'roamwright';
import { campWalker } from 'roamwright/geometry/towns/camp-primitives.js';
import { streetCrowd } from 'roamwright/motion/crowds/street-crowd.js';

const folk = streetCrowd({
  ...{ from: [0, 0], to: [120, 0], wide: 9, walker: campWalker, random: mulberry32(3) },
  spans: [[0, 40, 6], [40, 90, 2], [90, 120, 6]], // a walker for every 6 m, and one for every 2 along the market
  stands: [{ from: 40, to: 90, every: 3, out: [2.4, 3.6] }],
});
```

**Gives back:** What `walker` made, the walkers of all the spans first.

## People who keep hours, and change places at once when the visitor turns the clock

`createDailyClock` of `motion/crowds/daily-clock.js` ([Parts](part.md)). Who is out of doors at which hour, and whether the visitor has just turned the clock.

```js
import { createDailyClock } from 'roamwright/motion/crowds/daily-clock.js';

let frame = 0,
  hour = 0.3;
const clock = createDailyClock({ getFrame: () => frame, getHour: () => hour });
```

**Gives back:** `hourNow()`, `clockTurned()`, `isOut(...)` and `shareOut(...)`, who or how many are out at that hour, and `hoursApart(a, b)`.

## The people of a whole town, out in its streets, market, squares and harbour, and a garrison at drill

`townFolk` of `motion/crowds/town-folk.js` ([Parts](part.md)). The people of a town as plain data, where they walk and stand: walkers up and down its streets and lanes, knots of talkers at the corners, in the squares and in the market, porters and fishermen on the quay, some who wait at a door or sit against a wall; and the garrison at drill on its parade ground. A page makes its crowd of them, and a worker can work them out.

```js
import { layTown } from 'roamwright/geometry/towns/town-plan.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { paradeFolk, townFolk } from 'roamwright/motion/crowds/town-folk.js';

const plan = layTown({ half: 160, depth: 220, town: { margin: 6, kept: [], squares: [], streets: [{ pts: [[-80, 0], [80, 0]], w: 8 }], districts: [] } }, mulberry32(3)), // a town's ways and squares
  folk = townFolk(city, mulberry32(4), plan), // `city`, the town's kit: a frame `f` and a layout `p`
  garrison = paradeFolk(city, mulberry32(5)); // { drill, ranks }, or null
```

**Gives back:** Rows of a crowd (motion/crowds/crowd-stander.js).

## Public, without an example yet

- `motion/crowds/body-spacing.js`: Bodies in a scene that do not pass through each other: each frame, people on their feet (and riders, with their horses' length) who have come closer than their bodies allow are eased apart, the lighter more than the heavier, so a fighter driven at another, a walker crossing another's line or a horse ridden through a crowd meets them instead of passing inside them.
- `motion/crowds/crowd-alarms.js`: What startles a crowd and what draws it: people run from an alarm, press towards a ring, turn to a stage, and go back to what they did.
- `motion/crowds/crowd-camp.js`: Camp walk-grid setup and soldier/camp-dweller routine planner: builds a walk grid around tents, cookfires, and colliders, partitions a camp between main and detached divisions, and compiles standing, sitting, fire-tending, and path-found walking routines.
- `motion/crowds/crowd-companions.js`: People out in a town seldom walk alone: about half of them go in twos, threes and families, side by side at one pace, stop together to talk, and their children run ahead and wait.
- `motion/crowds/crowd-company.js`: How the people of a crowd share a street: they step round one another and round the visitor instead of through them, look at whoever comes near, and beasts at graze lift their heads as someone walks up and give way.
- `motion/crowds/crowd-errands.js`: A settlement's errands: a few of its walkers sent through its gates in pairs that pass each other, and porters carrying loads between a waterfront's goods and its stores.
- `motion/crowds/crowd-face.js`: The face of one of a crowd seen from near by: the blink, the eyes that go to what is looked at before the head does and rest on one point of it after another, and the mouth of whoever's turn it is to speak (crowd-idle.js).
- `motion/crowds/crowd-figure.js`: Monomorphic record for a person or beast belonging to an instanced crowd.
- `motion/crowds/crowd-gather.js`: People about a town do not stand alone at even spaces facing nowhere: they stop in knots of two to four to talk, turned to one another, and the rest stand at their business, or stop on their way a while.
- `motion/crowds/crowd-hold.js`: Standard-bearer arm hold and world-space pole grip tracking for instanced crowd figures.
- `motion/crowds/crowd-hours.js`: The hours a crowd keeps, by names a world gives.
- `motion/crowds/crowd-kinds.js`: The peoples: what each kind of person is, as one table a world adds its own to with one call.
- `motion/crowds/crowd-pace.js`: How a crowd's walkers go along the ways laid out for them (`crowd-routine.js`): they gather pace and slow down over a step or two, round their corners, turn on their feet before they set off again (a beast goes round in a curve: motion/animals/beast-way.js), and a child runs ahead of its people and waits.
- `motion/crowds/crowd-pose.js`: Instanced crowd poser: computes full 17-bone pose-texture rows for walking, running, idling, trading, sitting, riding, combat, kneeling, hanging, bearer holds, and directional crowd attention/agitation with zero per-frame allocations.
  - `motion/crowds/crowd-attention.js`: Where the people of a crowd look: at whoever passes close, at what is loud, at each other.
  - `motion/crowds/crowd-bones.js`: The bones of a crowd's rig in the world, from the turns a pose gave them: worked out by plain numbers, without a scene, for the rows of the pose texture (crowd-pose.js).
  - `motion/crowds/crowd-guard.js`: How one of the many fights and stands ready, near enough to be read and cheap enough for an army: the feet through the same stride as a walker's (biped-cycle.js), so that they hold the ground, the trunk and arms over them.
  - `motion/crowds/crowd-pastimes.js`: What a crowd's people do with their hands as they rest or stand: a member's `at` (`read`, `write`, `type`, `eat`, `listen`, `chat`) laid over how they rest, and where the thing they do it with is by then, for whoever draws it (rendering/people/things-at-hand.js).
  - `motion/crowds/crowd-play-pose.js`: The arms of people at a ball game, or at an easel or a bench on their feet, over the walk and the run of a crowd's rig (`crowd-pose.js`): ready, with the ball before the breast, bouncing it, up for it or for a throw, and out to both sides before somebody who has it; with a brush, and with both hands at what lies before them.
- `motion/crowds/crowd-press.js`: Press-depth classification for dense, packed crowds (gatherings around a ring, spectators in an arena, or deep army ranks).
- `motion/crowds/crowd-routine.js`: The daily round of somebody in a crowd: a walk from place to place with a wait at each, always where it should be at any time asked for.
- `motion/crowds/crowd-stander.js`: A crowd figure's first record for one who stands where it is put (a sentry, a camp's folk about their fires, a clan massed round a clearing) or paces between two points: the record a crowd kit takes (`crowd-figure.js`), its ground looked up once where it stands.
- `motion/crowds/crowd-today-poses.js`: What people of today do that others did not, as poses of the crowd's rig (`crowd-pose.js`): look at a telephone, take a picture with it, wave to who goes by, and ride a bicycle.
- `motion/crowds/habits-clear.js`: The habits of the hands of people who stand about (crowd-idle.js) for one body: they are set down as an arm's angles, which bring the hands before or behind a slim one.
- `motion/crowds/held-things.js`: Things people of a crowd truly hold as they stand and walk: a cup that is drunk from, a telephone at the ear, an umbrella, a stick that goes to the ground with every other step, a child's carriage pushed by its bar, a dog's lead, a tray with glasses, the strap of a pack, a long-necked lute that is played, a fishing rod.

## Inner parts that several share

- `motion/crowds/crowd-start.js`: How the many start at a blast: each a moment after it, by their own quickness, they duck with their knees giving, the shoulders up and the arms before them, and are soon themselves again.
