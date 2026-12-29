---
title: motion/crowds
---

# motion/crowds

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/crowds/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A crowd that makes way for the visitor and looks up as he passes

`createCrowdCompany` of `motion/crowds/crowd-company.js` ([Groups and places](place.md)). How the people of a crowd share a street: they step round one another and round the visitor instead of through them, look at whoever comes near, and beasts at graze lift their heads as someone walks up and give way. Those who go together (crowd-companions.js) keep their places beside each other as they do, and look at one another now and then.

```js
import { createCrowdCompany } from 'roamwright/motion/crowds/crowd-company.js';

const company = createCrowdCompany();
company.begin(seconds, dt, eye.x, eye.z, true); // each frame, before its people are placed
```

**Gives back:** `begin` opens a step at a clock: where the eye is, and whether it is a visitor on foot whom people can see (not a film's camera, nor one in the air); `above` are the metres over the ground of one who goes over as a bird, whom they look up at, 0 for none. `meet` moves a member's place `at` ({ x, z, yaw, speed }) aside of whoever is in their way and leaves there where they look: `heed` (0 to 1), `heedYaw` and `heedPitch` from where they face; one an alarm or a surge drives (`driven`) minds nobody. `graze` lets a beast's lowered head (`at.head`) come up, and walks it out of the way of the visitor and of whoever goes by, and back.

## A dense crowd round a stage or in deep ranks that is cheap where nobody looks

`markCrowdPress` of `motion/crowds/crowd-press.js` ([Groups and places](place.md)). Press-depth classification for dense, packed crowds (gatherings around a ring, spectators in an arena, or deep army ranks). Marks each member's `press` depth (`0` open/front, `1` front gathering rank, `2` deep packed press) and `pressShadow` flag so figures standing deep inside a crowd draw in the lightweight baked `'press'` silhouette regardless of camera distance, while outer/front ranks keep close detail and cast shadows onto the surrounding ground. Worker-safe.

```js
import { markCrowdPress } from 'roamwright/motion/crowds/crowd-press.js';

const folk = Array.from({ length: 200 }, (_, i) => ({ ax: Math.cos(i) * i * 0.15, az: Math.sin(i) * i * 0.15 }));
markCrowdPress(folk, { center: [0, 0], frontRadius: 8, deepRadius: 15 }); // who stands in front, and who deep within
```

**Gives back:** The mutated `list`.

## A flag or a lance that stays in the hand of somebody of a crowd

`crowdHold` of `motion/crowds/crowd-hold.js` ([Parts](part.md)). Standard-bearer arm hold and world-space pole grip tracking for instanced crowd figures. Sets the right arm around a carried pole over any underlying pose, and records the posed fist position and upright axis in world space each frame so standard meshes align cleanly.

```js
import { crowdHold } from 'roamwright/motion/crowds/crowd-hold.js';

const lance = crowdHold(); // for `held` of whoever bears it
const [gx, gy, gz] = [lance.fx, lance.fy, lance.fz]; // where the hand has it
```

**Gives back:** `fx`, `fy`, `fz`, `ux`, `uy`, `uz`, `x`, `y`, `z`, `ax`, `ay`, `az`, `floor`, `frame`.

## A market that empties in the evening and guards who stay all night

`createHoursAway` of `motion/crowds/crowd-hours.js` ([Groups and places](place.md)). The hours a crowd keeps, by names a world gives. A crowd keeps the hours it is registered with (`hours`, `''` for everybody's own) and a member may keep another's besides, as those who sell and buy keep a market's. A world answers one question, what share of those who keep the hours of a name has gone in by now, and a feast, a watch or a noon rest is one more name.

```js
import { createHoursAway } from 'roamwright/motion/crowds/crowd-hours.js';

const hours = createHoursAway(name => (name === 'market' ? 0.9 : 0)); // the share of each that is away now
hours.begin(); // each frame
const away = hours.awayOf('market');
```

**Gives back:** `begin()` starts a frame; `awayOf(hours)` is the share in it.

## A people of my own in a crowd: what they wear, carry and do

`peopleOf` of `motion/crowds/crowd-kinds.js` ([Parts](part.md)). The peoples: what each kind of person is, as one table a world adds its own to with one call. Its row says what its people wear, who bears their standard, their skin and hair, what sets their bodies apart, whether they stand to arms, how they walk and how they answer what happens near them. A crowd, a host and a street name a people and read its row here; the looks it names are in the table of looks (geometry/people/crowd-looks.js).

```js
import { peopleOf } from 'roamwright/motion/crowds/crowd-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'rangers', { title: 'Rangers', looks: ['soldier'], armed: true });
const { looks } = peopleOf('rangers'); // and any crowd may name them
```

## A sentry who stands at his post or paces to and fro

`stander` of `motion/crowds/crowd-stander.js` ([Parts](part.md)). A crowd figure's first record for one who stands where it is put (a sentry, a camp's folk about their fires, a clan massed round a clearing) or paces between two points: the record a crowd kit takes (`crowd-figure.js`), its ground looked up once where it stands. Its gait's phase and its size are drawn from the stream in that order, after whatever the caller drew for its facing.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { pacer, stander } from 'roamwright/motion/crowds/crowd-stander.js';

const sentry = stander(4, -2, 1.6, mulberry32(3), { role: 'guard' });
const watch = pacer([0, 0], [14, 0], { pace: 0.8, halt: 4, random: mulberry32(4) });
```

**Gives back:** `ax`, `az`, `bx`, `bz`, `sp`, `yaw`, `role`, `ph`, `s`, `home`, `ground`, `fall`, `steady`.

## A thousand people who walk, sit, trade and fight, posed without a skeleton each

`crowdMotion` of `motion/crowds/crowd-pose.js` ([Groups and places](place.md)). Instanced crowd poser: computes full 17-bone pose-texture rows for walking, running, idling, trading, sitting, riding, combat, kneeling, hanging, bearer holds, and directional crowd attention/agitation with zero per-frame allocations.

```js
import { createHash } from 'roamwright/math/numbers/random.js';
import { createCrowdPoser, crowdMotion } from 'roamwright/motion/crowds/crowd-pose.js';

const pose = createCrowdPoser({ hash: createHash(3), busy: focus => focus === 'fight' }); // who pays no heed to what goes on near them
const motion = crowdMotion(); // written afresh for each of them; `pose(member, look, row, motion, texels)`
```

**Gives back:** A new record.

**Made of:**

- `motion/crowds/crowd-attention.js`: Where the people of a crowd look: at whoever passes close, at what is loud, at each other.
- `motion/crowds/crowd-bones.js`: The bones of a crowd's rig in the world, from the turns a pose gave them: worked out by plain numbers, without a scene, for the rows of the pose texture (crowd-pose.js).
- `motion/crowds/crowd-guard.js`: How one of the many fights and stands ready, near enough to be read and cheap enough for an army: the feet through the same stride as a walker's (biped-cycle.js), so that they hold the ground, the trunk and arms over them.
- `motion/crowds/crowd-pastimes.js`: What a crowd's people do with their hands as they rest or stand: a member's `at` (`read`, `write`, `type`, `eat`, `listen`, `chat`) laid over how they rest, and where the thing they do it with is by then, for whoever draws it (rendering/people/things-at-hand.js).
- `motion/crowds/crowd-play-pose.js`: The arms of people at a ball game, or at an easel or a bench on their feet, over the walk and the run of a crowd's rig (`crowd-pose.js`): ready, with the ball before the breast, bouncing it, up for it or for a throw, and out to both sides before somebody who has it; with a brush, and with both hands at what lies before them.

## Hands of a stout or heavily dressed person that do not go through the clothes

`armsOut` of `motion/crowds/habits-clear.js` ([Parts](part.md)). The habits of the hands of people who stand about (crowd-idle.js) for one body: they are set down as an arm's angles, which bring the hands before or behind a slim one. Where a body or what it wears stands out farther, the hands are moved clear of it here, once, when the look is made: the wrist is put off its surface and the arm bent anew to reach it, its elbow kept to the side it was on.

```js
import { armsOut } from 'roamwright/motion/crowds/habits-clear.js';

const padded = { position: [-0.3, 0.8, 0, 0.3, 0.8, 0], aJoints: [0, 0, 0, 0] }; // a body's points and bones
const [left, right] = armsOut(padded, 0.2); // how far out each arm hangs
```

**Gives back:** Radians, for the arm at -x and the one at +x.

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

## People in a scene who do not walk through one another

`createBodySpacing` of `motion/crowds/body-spacing.js` ([Groups and places](place.md)). Bodies in a scene that do not pass through each other: each frame, people on their feet (and riders, with their horses' length) who have come closer than their bodies allow are eased apart, the lighter more than the heavier, so a fighter driven at another, a walker crossing another's line or a horse ridden through a crowd meets them instead of passing inside them. Only those a scene stages are spaced (`inScene`); a body that is carried or carries another, lies on the ground, or holds another in its arms is left out; one that sits, kneels or is bound stays where the scene put it, though one on its feet is still eased away from it. Lengths are metres; a person's radius scales with the figure.

```js
import { createBodySpacing } from 'roamwright/motion/crowds/body-spacing.js';

const spacing = createBodySpacing();
spacing.space([{ x: 0, z: 0, active: true }, { x: 0.2, z: 0, active: true }], dt); // each frame
```

**Gives back:** space(actors, dt) eases apart the bodies among `actors` that a scene stages and that overlap, by `dt` seconds' worth; returns how many pairs it eased.

## People of a crowd who blink and look at who talks to them

`blinkOf` of `motion/crowds/crowd-face.js` ([Parts](part.md)). The face of one of a crowd seen from near by: the blink, the eyes that go to what is looked at before the head does and rest on one point of it after another, and the mouth of whoever's turn it is to speak (crowd-idle.js). All from the clock and the figure's own phase `ph`, so that nothing is kept between frames. Plain numbers.

```js
import { blinkOf } from 'roamwright/motion/crowds/crowd-face.js';

const shut = blinkOf({ ph: 0.7 }, seconds);
```

**Gives back:** 0 to 1.

## People of a town who walk in twos and families and stop together to talk

`gatherCompanions` of `motion/crowds/crowd-companions.js` ([Parts](part.md)). People out in a town seldom walk alone: about half of them go in twos, threes and families, side by side at one pace, stop together to talk, and their children run ahead and wait. This pass takes a planner's plain crowd records (`crowd-stander.js`, `crowd-routine.js`) and draws some of its walkers together onto one way, from a stream of its own seed, so that the planner's own draws are unchanged and a place looks the same on every visit.

```js
import { gatherCompanions } from 'roamwright/motion/crowds/crowd-companions.js';

const folk = Array.from({ length: 40 }, (_, i) => ({ ax: (i % 8) * 5, az: i, bx: (i % 8) * 5 + 20, bz: i, sp: 1.2, ph: i * 0.7, s: 1 })); // each to and fro
const groups = gatherCompanions(folk, 9); // so many of them go together now
```

**Gives back:** How many groups were made.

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

## People who run from an explosion, or crowd round a fight

`createCrowdAlarms` of `motion/crowds/crowd-alarms.js` ([Groups and places](place.md)). What startles a crowd and what draws it: people run from an alarm, press towards a ring, turn to a stage, and go back to what they did.

```js
import { createCrowdAlarms } from 'roamwright/motion/crowds/crowd-alarms.js';

const alarms = createCrowdAlarms({ steer: (x, z, way) => way });
alarms.raise(0, 0, seconds, 20); // at (0, 0), felt for 20 m
```

**Gives back:** `raise`, `startle`, `surge` and `watch` begin one, `expire` ends what is over, and the rest are asked for each person each frame.

## People who stand in knots and talk, turned to one another

`gatherKnots` of `motion/crowds/crowd-gather.js` ([Parts](part.md)). People about a town do not stand alone at even spaces facing nowhere: they stop in knots of two to four to talk, turned to one another, and the rest stand at their business, or stop on their way a while. These passes take a planner's plain crowd records (`crowd-stander.js`, `crowd-routine.js`) and draw its idle standers together into knots and give some of its pacers halts, each from a stream of its own seed, so the planner's own draws (and all it lays after) are unchanged and a place looks the same on every visit.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { gatherKnots } from 'roamwright/motion/crowds/crowd-gather.js';

const folk = Array.from({ length: 30 }, (_, i) => stander((i % 6) * 5, i * 2, 0, mulberry32(i + 1), { role: 'talk' }));
const knots = gatherKnots(folk, 4); // so many of them stand together now
```

**Gives back:** How many knots were made.

## People who walk with a cup, an umbrella, a stick or a phone at the ear

`holdsOf` of `motion/crowds/held-things.js` ([Parts](part.md)). Things people of a crowd truly hold as they stand and walk: a cup that is drunk from, a telephone at the ear, an umbrella, a stick that goes to the ground with every other step, a child's carriage pushed by its bar, a dog's lead, a tray with glasses, the strap of a pack, a long-necked lute that is played, a fishing rod. The arms are brought to what they hold once for each look (`holdsOf`, arm-to-place.js); each frame they are set to that (`holdThings`), and what stands on a bone of its own, on the ground or between two places, is put where the hand is by then (`placeThing`).

```js
import { holdsOf } from 'roamwright/motion/crowds/held-things.js';

const holds = holdsOf({ has: ['cup'] }, 0.2, [0.03, 1.66, 0.1]);
```

**Gives back:** For `holdThings` and `placeThing`; null for a look whose hands are free.

## People with a phone in the hand, taking pictures, waving or on a bicycle

`SNAP_MANNERS` of `motion/crowds/crowd-today-poses.js` ([Parts](part.md)). What people of today do that others did not, as poses of the crowd's rig (`crowd-pose.js`): look at a telephone, take a picture with it, wave to who goes by, and ride a bicycle.

```js
import { SNAP_MANNERS } from 'roamwright/motion/crowds/crowd-today-poses.js';

const { length } = SNAP_MANNERS; // so many ways of taking a picture
```

## Porters who carry goods from the harbour, and travellers through a town's gates

`giveSettlementErrands` of `motion/crowds/crowd-errands.js` ([Groups and places](place.md)). A settlement's errands: a few of its walkers sent through its gates in pairs that pass each other, and porters carrying loads between a waterfront's goods and its stores. They change a planner's plain records in place (`crowd-routine.js`).

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { giveSettlementErrands } from 'roamwright/motion/crowds/crowd-errands.js';

const folk = Array.from({ length: 24 }, (_, i) => ({ ...pacer([(i - 12) * 4, 10], [(i - 12) * 4 + 6, 10], { pace: 1, random: mulberry32(i + 1) }), role: 'walk' }));
giveSettlementErrands({
  ...{ folk, frame: { world: (u, v) => [u, v], u: x => x, v: (x, z) => z }, isBlocked: () => false },
  ...{ gates: [{ side: 'back', u: 0, ajar: true }], gateFrame: () => ({ x: 0, z: 40, nx: 0, nz: 1 }), storeGoods: [] },
});
```

## Soldiers in a camp who sit at the fires and walk between the tents

`createCampGrid` of `motion/crowds/crowd-camp.js` ([Groups and places](place.md)). Camp walk-grid setup and soldier/camp-dweller routine planner: builds a walk grid around tents, cookfires, and colliders, partitions a camp between main and detached divisions, and compiles standing, sitting, fire-tending, and path-found walking routines.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createCampGrid, planCampWalkers, shareCamp, sharedFields } from 'roamwright/motion/crowds/crowd-camp.js';

const camp = { x: 0, z: 0, r: 40, tents: [], fires: [{ x: 0, z: 0 }], seats: [] };
const grid = sharedFields(createCampGrid(camp));
const parts = shareCamp(camp, { fires: [], lines: [4, 25, -20, 20], walkers: 3, idle: 1 }, [], { hostWalkers: 6 });
const folk = planCampWalkers(camp, grid, mulberry32(4), parts.host); // for a page's `addCrowd`
```

## Somebody who walks from place to place all day and waits at each

`walkRound` of `motion/crowds/crowd-routine.js` ([Parts](part.md)). The daily round of somebody in a crowd: a walk from place to place with a wait at each, always where it should be at any time asked for.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { walkRound } from 'roamwright/motion/crowds/crowd-routine.js';

const round = walkRound([{ x: 0, z: 0, w: 5 }, { x: 12, z: 0, w: 8 }, { x: 12, z: 9, w: 3 }], 1.2, { rng: mulberry32(2) }); // `w`: seconds he waits there
```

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

## The record of one person of a crowd, with all it can say

`CrowdFigure` of `motion/crowds/crowd-figure.js` ([Groups and places](place.md)). Monomorphic record for a person or beast belonging to an instanced crowd. Every crowd builder initializes its members through `CrowdFigure` so hot per-frame loops read and write fields in place with a single V8 hidden class and zero allocation.

```js
import { CrowdFigure } from 'roamwright/motion/crowds/crowd-figure.js';

const porter = new CrowdFigure({ ax: 0, az: 0, bx: 20, bz: 4, sp: 1.1, role: 'carry' });
```

## Walkers who slow down before a corner and speed up after it

`PACING` of `motion/crowds/crowd-pace.js` ([Parts](part.md)). How a crowd's walkers go along the ways laid out for them (`crowd-routine.js`): they gather pace and slow down over a step or two, round their corners, turn on their feet before they set off again (a beast goes round in a curve: motion/animals/beast-way.js), and a child runs ahead of its people and waits. All of it is worked out from the clock alone, and a way takes as long as it was laid out to take.

```js
import { PACING } from 'roamwright/motion/crowds/crowd-pace.js';

const { most } = PACING;
```

**In `PACING`:** `ramp`, `turn`, `corner`, `most`.

## Inner parts that several share

- `motion/crowds/crowd-start.js`: How the many start at a blast: each a moment after it, by their own quickness, they duck with their knees giving, the shoulders up and the arms before them, and are soon themselves again.
