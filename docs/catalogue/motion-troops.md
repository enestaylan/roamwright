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

## Ranks of soldiers who march, meet the enemy and fall

`sendTroopMember` of `motion/troops/troop-director.js` ([Groups and places](place.md)). Worker-safe troop formation director state and timing: mustering organic staggered ranks, smooth march easing, line-on-line melee pockets, casualties and recovery, opponent engagement and volley targeting, and scene cue dispatch (`go`, `fight`, `fall`, `rise`, `role`, `show`, `hide`). Zero Three.js dependencies and zero per-frame allocations.

```js
import { sendTroopMember, standsReady } from 'roamwright/motion/troops/troop-director.js';

const member = { hx: 0, hz: 0, ax: 0, az: 0, yaw: 0 };
sendTroopMember(member, { x: 5, z: 5, start: 0, duration: 4, yawEnd: 0.5 });
const canFight = standsReady({ kind: 'trooper' });
```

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

## Public, without an example yet

- `motion/troops/formation.js`: Organic troop formations, staggered march timing, and line-on-line melee offsets.
- `motion/troops/host-muster.js`: A host called together: every troop of a set mustered where it stands, with what the whole of it needs counted: riders, lancers, cattle, wagons and a world's own beasts.
- `motion/troops/troop-cues.js`: A host's troops told what to do by a scene's timeline: march, fight, fall, rise, cheer, take a role, show, hide, or come out of a gate one by one.
- `motion/troops/troop-lift.js`: Worker-safe heights of a troop's members above the ground: a troop raised whole (on a roof or a wall's walk) or heaped into a mound.
- `motion/troops/troop-spacing.js`: Worker-safe crowd/troop body spacing: keeps upright visible members of a troop host at least a body's width apart at stand, on the march, and in melee without per-frame allocations.
- `motion/troops/troop-steps.js`: The feet of a company on foot.
- `motion/troops/troop-volleys.js`: Worker-safe ballistic volley state pool in flat typed arrays.
