---
title: motion/troops
---

# motion/troops

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/troops/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A battle line of many like troops, and their orders, in a few rows

`troopsInLine` of `motion/troops/troop-rows.js` ([Parts](part.md)). Several troops told once: a battle line of like troops side by side, the orders they are given one after another, and the troops of one scene taken over into another. What they give are the rows a scene's data holds (`troops`, and the events of its set).

```js
import { ordersInTurn, troopsInLine, troopsLike } from 'roamwright/motion/troops/troop-rows.js';

const lanes = [-24, -8, 8, 24],
  wedges = troopsInLine('wedge', lanes, { x: -62, faceX: 300, standard: 2, like: { body: 'soldier', kind: 'trooper', n: 36, wide: 12 } }),
  events = ordersInTurn({ set: 'field', troop: 'wedge', lanes, at: 0.6, apart: 0.3, inTurn: 3, x: -18, seconds: 30, faceX: 300 }),
  hidden = troopsLike(wedges, { hide: true });
```

**Gives back:** The troops by name.

## A troop told by a film to march, fight, fall or cheer

`applyTroopCue` of `motion/troops/troop-cues.js` ([Groups and places](place.md)). A host's troops told what to do by a scene's timeline: march, fight, fall, rise, cheer, take a role, show, hide, or come out of a gate one by one. The troops' records and their stepping are troop-director.js's; this only sets them going.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { applyTroopCue } from 'roamwright/motion/troops/troop-cues.js';
import { musterTroop } from 'roamwright/motion/troops/troop-director.js';

const spec = { n: 12, wide: 4, gap: [1.1, 1.3], kind: 'spear', body: 'north', at: [0, 0], face: [0, 20] };
const line = { name: 'line', spec, ...musterTroop(spec, mulberry32(4)), at: { x: 0, z: 0 }, yaw: 0, visible: true };
applyTroopCue({ troops: { line } }, [2, 'cue', 'siege', 'go', 'line', 0, 30, 20], { x: 0, z: 0 }, 2); // to (0, 30) in 20 s
```

## An army of several troops, and how many riders and wagons it has

`musterHost` of `motion/troops/host-muster.js` ([Groups and places](place.md)). A host called together: every troop of a set mustered where it stands, with what the whole of it needs counted: riders, lancers, cattle, wagons and a world's own beasts.

```js
import { musterHost } from 'roamwright/motion/troops/host-muster.js';

const troops = { spears: { n: 28, wide: 7, gap: [1.1, 1.3], kind: 'raider', body: 'south', at: [0, 8] } };
const host = musterHost({ id: 'world' }, 'siege', [{ originX: 0, originZ: 0, troops }], {
  ...{ seed: 4, standardOf: () => null, rangedPattern: /archer/, beastKinds: {} },
});
```

**Gives back:** The host with its troops, the kinds of body in it, its middle, and how many of each it needs.

## Marching feet that go as far as the soldier was really moved

`treadTroop` of `motion/troops/troop-steps.js` ([Groups and places](place.md)). The feet of a company on foot. Its keeper moves the members by formation, melee and spacing; their steps are taken from where each body really went, so that whoever is pushed aside, gives ground or runs to catch up steps that way and as far, and no foot that bears slides over the ground.

```js
import { treadTroop } from 'roamwright/motion/troops/troop-steps.js';

const isMoving = treadTroop([], dt); // each frame, after they were moved
```

**Gives back:** Whether any of them still moves.

## Ranks of soldiers who march, meet the enemy and fall

`sendTroopMember` of `motion/troops/troop-director.js` ([Groups and places](place.md)). Worker-safe troop formation director state and timing: mustering organic staggered ranks, smooth march easing, line-on-line melee pockets, casualties and recovery, opponent engagement and volley targeting, and scene cue dispatch (`go`, `fight`, `fall`, `rise`, `role`, `show`, `hide`). Zero Three.js dependencies and zero per-frame allocations.

```js
import { sendTroopMember, standsReady } from 'roamwright/motion/troops/troop-director.js';

const member = { hx: 0, hz: 0, ax: 0, az: 0, yaw: 0 };
sendTroopMember(member, { x: 5, z: 5, start: 0, duration: 4, yawEnd: 0.5 });
const canFight = standsReady({ kind: 'trooper' });
```

## Soldiers in ranks and files that are not a chessboard

`formationSlot` of `motion/troops/formation.js` ([Groups and places](place.md)). Organic troop formations, staggered march timing, and line-on-line melee offsets. Pure scalar math with zero Three.js dependencies and zero per-frame allocations (all callers pass a reusable output record).

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { formationSlot } from 'roamwright/motion/troops/formation.js';

const place = { x: 0, z: 0 };
formationSlot(17, 120, 12, 0.9, 1.1, 0.4, mulberry32(4), place);
```

**Gives back:** The populated `out` record.

## Soldiers on a wall's walk, or bodies in a heap

`troopMemberLift` of `motion/troops/troop-lift.js` ([Groups and places](place.md)). Worker-safe heights of a troop's members above the ground: a troop raised whole (on a roof or a wall's walk) or heaped into a mound. Zero Three.js dependencies and zero allocations.

```js
import { troopMemberLift } from 'roamwright/motion/troops/troop-lift.js';

const height = troopMemberLift({ lift: 6 }, 0.2, 0.5, 0.4); // six metres up
```

**Gives back:** Metres above the ground under the member.

## Soldiers who do not stand in one another on the march or in a melee

`createTroopSpacing` of `motion/troops/troop-spacing.js` ([Groups and places](place.md)). Worker-safe crowd/troop body spacing: keeps upright visible members of a troop host at least a body's width apart at stand, on the march, and in melee without per-frame allocations. Uses a pre-allocated flat spatial hash grid and persistent per-member separation offsets `(sepX, sepZ)` so overtaking ranks slip cleanly past one another instead of snapping across centres.

```js
import { createTroopSpacing } from 'roamwright/motion/troops/troop-spacing.js';

const { space } = createTroopSpacing();
```

**Gives back:** `space(troops, dt, { stepped, snap })` separates overlapping upright visible non-beast members in place and returns the maximum displacement (metres) applied in this step (0 when already clear and settled). `snapWork(troops)` is `space(troops, 0, { snap: true })` in steps (runtime/frames/in-steps.js), a pass to each, for a large host raised while the page draws: nothing else may use the solver until it is done.

## To find the soldiers or the horses of one sort among a scene's troops

`holdsSort` of `motion/troops/troop-find.js` ([Groups and places](place.md)). Finds someone in a scene's troops: the troops that hold a body, a kind or a beast, and their members who have come on.

```js
import { TROOP_UNSEEN } from 'roamwright/motion/troops/troop-director.js';
import { holdsSort, shownMembers } from 'roamwright/motion/troops/troop-find.js';

const guard = { name: 'guard', spec: { body: 'spearman' }, list: [{ home: 0, ax: 4, az: 9 }, { home: 1, ax: 30, az: 2 }] },
  hidden = { name: 'reserve', spec: { body: 'spearman' }, list: [{ home: TROOP_UNSEEN, ax: 5, az: 9 }] };
const spearmen = [guard, hidden].filter(troop => holdsSort(troop, 'spearman'));
shownMembers(spearmen).length; // 2: the reserve has not come on
```

## Volleys of arrows between two hosts

`createVolleyState` of `motion/troops/troop-volleys.js` ([Groups and places](place.md)). Worker-safe ballistic volley state pool in flat typed arrays. Tracks arrow and javelin launches between opposing troops, volleys loosed on command (a crossbow line's quarrels, each at a man of its own), parabolic arc flight (`sampleBallisticArc`), ground-stick duration, and recycling with zero Three.js dependencies and zero per-frame allocations.

```js
import { createVolleyState } from 'roamwright/motion/troops/troop-volleys.js';

const volleys = createVolleyState({ pool: 200 });
```

**Gives back:** `reset`, `launch`, `loose`, `sample`, `getLiveCount`.
