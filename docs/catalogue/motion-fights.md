---
title: motion/fights
---

# motion/fights

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/fights/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A rider who strikes on the side the enemy is on

`flankOf` of `motion/fights/melee-flank.js` ([Matter and motion](matter.md)). On which side of a mount its rider strikes, and how a rider turns the horse side on to the mark.

```js
import { flankOf } from 'roamwright/motion/fights/melee-flank.js';

const side = flankOf({ x: 0, z: 0, yaw: 0 }, { x: 2, z: 1 });
```

**Gives back:** Side sign (`-1` if left/negative turn, `1` otherwise).

## A shield carried at the side that comes up in a fight

`shieldHeld` of `motion/fights/shield-hold.js` ([Parts](part.md)). How a strapped-on shield sits in the hand, at the side and in the fight (rendering/people/figure-shield.js makes it).

```js
import * as THREE from 'three';
import { shieldHeld } from 'roamwright/motion/fights/shield-hold.js';

const bearer = { shield: new THREE.Object3D() };
shieldHeld(bearer, 0.5); // halfway up
```

## A spearman who levels the spear in both hands and raises the shield

`shieldArm` of `motion/fights/figure-spear-shield.js` ([Parts](part.md)). What a fighter's arms do with a spear and a shield: the shaft upright at rest and levelled in both hands in a fight, the board brought up before the chest. Each step reads and writes the frame's work record (figure-pose.js), as figure-arms.js, which calls them, does. Angles are radians, lengths figure units.

```js
import * as THREE from 'three';
import { SPEAR_GUARD, shieldArm } from 'roamwright/motion/fights/figure-spear-shield.js';

const { length } = SPEAR_GUARD;
const bearer = { shield: new THREE.Object3D(), shieldUp: 0, foreL: actor.foreL, pose: 'idle' };
shieldArm(bearer, { blow: null, easeK: 0.2, armL: 0, outL: 0, foreL: 0 }); // each frame
```

## A sword's blow from above, from the side or a thrust, and how it is dodged

`deathOf` of `motion/fights/melee-cuts.js` ([Parts](part.md)). Procedural melee cut keyframes: wind-up, contact, follow-through, parry, dodge, wound recoil, and death-fall direction profiles for blades and polearms. Writes directly into a figure's fight-state object with zero per-frame allocation.

```js
import { deathOf, dodgeOf } from 'roamwright/motion/fights/melee-cuts.js';

const kind = dodgeOf('overhead');
const [isForward, kneels] = deathOf('thrust'); // how whoever it kills goes down
```

**Gives back:** Whether the body folds forward and seconds before collapsing.

## One blow that meets the other's blade, throws him back and ends in the right place

`createMeleeExchanges` of `motion/fights/melee-exchange.js` ([Parts](part.md)). Melee exchange choreography: single blows (human cuts, mounted flank strikes, beast leaps, and winged stoops), steel-on-steel hit-stop compression, defender recoil and pushback, blade trails, and post-pose contact IK locking weapons and shields at the shared clash point.

```js
import { createHash } from 'roamwright/math/numbers/random.js';
import { createMeleeExchanges } from 'roamwright/motion/fights/melee-exchange.js';

const exchanges = createMeleeExchanges({ hash: createHash(3) });
```

**Gives back:** `list`, `startAttack`, `updateExchanges`, `applyMeleeContactIK`, `clear`.

**Made of:**

- `motion/fights/melee-contact.js`: Where two weapons meet, and what the blow does to whoever takes it.
- `motion/fights/melee-exchange-creatures.js`: Winged stoop and quadruped leap kinematics used by `createMeleeExchanges`.

## People near a fight who flinch, and one who is hit and goes to his knees

`createMeleeReactions` of `motion/fights/melee-reactions.js` ([Parts](part.md)). Combat reactions for actors not directly in a melee exchange: bystander flinches away from nearby blows, asymmetric knee-buckling death collapses, and sustained bracing under beam impacts.

```js
import { createMeleeReactions } from 'roamwright/motion/fights/melee-reactions.js';
import { fightFx } from 'roamwright/motion/fights/melee-state.js';

const reactions = createMeleeReactions({ actorList: [actor], getSpaceId: () => 'world', getElapsed: () => seconds, fightFx });
```

**Gives back:** `combatFlinch`, `throwDown`, `updateReactions`.

## Somebody killed by a blow, a shot or a fall from the saddle who goes down the right way

`isFalling` of `motion/fights/struck-down.js` ([Parts](part.md)). People killed where they stand or in the saddle: which way each goes down, and the fall that takes them there (motion/people/figure-fall.js) in place of a pose they are laid into. A blow that folds the body brings it down forward over the wound, any other takes it back the way the blow went; and nobody is sent into a wall while there is room on another side. Who lies down within a moment of a blow, a wound or a slip, or out of a fighter's stance, goes down by the same fall, and lives. No Three.js; metres, seconds and radians.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createStruckDown, isFalling } from 'roamwright/motion/fights/struck-down.js';

const deaths = createStruckDown({ groundAt });
const isDown = isFalling(actor);
```

## To see or set what a fighter is in the middle of

`fightFx` of `motion/fights/melee-state.js` ([Parts](part.md)). An actor's fight state (`actor.fx_`): the record every melee module writes a blow, a flinch or a fall into and the figure's pose solvers read. A leaf every melee module reads, so an exchange and the coordinator that runs it do not import each other.

```js
import { fightFx } from 'roamwright/motion/fights/melee-state.js';

const state = fightFx(actor);
```

**Gives back:** Mutable fight-state object read by figure pose solvers.

## To stand two fighters just far enough apart for a blow to land

`weaponReach` of `motion/fights/melee-reach.js` ([Matter and motion](matter.md)). Melee reach: how far apart two fighters stand for a blow to land, on foot or mounted, and the lengths of the generic weapons. A leaf every melee module reads, so an exchange and the coordinator that runs it do not import each other.

```js
import { weaponReach } from 'roamwright/motion/fights/melee-reach.js';

const reach = weaponReach({ hold: { reach: 1.2 } }); // metres, of a long blade
```

**Gives back:** Metres at size 1.

## Two people who fight: blows, parries, dust and blood on them as it goes on

`createSceneCombat` of `motion/fights/melee-combat.js` ([Parts](part.md)). Melee combat coordinator: progressive battle wear, zero-allocation clash impulses, and frame stepping for exchanges, duels, bystander reactions and blade trails. The reach it measures a blow by is `melee-reach.js`, and the fight state it reads is `melee-state.js`.

```js
import { createSceneCombat } from 'roamwright/motion/fights/melee-combat.js';

const fight = createSceneCombat({ actors: { one: actor }, actorList: [actor] });
fight.updateCombat(dt); // each frame
```

**Gives back:** Combat controller with `combat`, `startAttack`, `startDuel`, `updateCombat`, `applyMeleeContactIK`, `clearCombat`, `combatFlinch`, `throwDown`, `sceneImpulse`, `strikeReach`, `duelMeasure`, `trails`, and `dispose`. **Ends:** `dispose()`. **Shown by:** [scenes.js](../../examples/scenes.js).

## Two swordsmen who circle, close in and trade blows for as long as I like

`createMeleeDuels` of `motion/fights/melee-duels.js` ([Parts](part.md)). Running melee duels: schedules brisk flurries of exchanges between two fighters while keeping them circling, measuring weapon distance, and pressing/yielding ground without stepping into obstacles.

```js
import { createHash } from 'roamwright/math/numbers/random.js';
import { createMeleeDuels } from 'roamwright/motion/fights/melee-duels.js';

const { startDuel, updateDuels } = createMeleeDuels({ startAttack() {}, hash: createHash(3), duelMeasure: () => 1.6 });
```

**Gives back:** `duels`, `startDuel`, `updateDuels`, `clear`.
