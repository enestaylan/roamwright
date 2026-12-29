---
title: motion/fights
---

# motion/fights

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/fights/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## Public, without an example yet

- `motion/fights/figure-spear-shield.js`: What a fighter's arms do with a spear and a shield: the shaft upright at rest and levelled in both hands in a fight, the board brought up before the chest.
- `motion/fights/melee-cuts.js`: Procedural melee cut keyframes: wind-up, contact, follow-through, parry, dodge, wound recoil, and death-fall direction profiles for blades and polearms.
- `motion/fights/melee-duels.js`: Running melee duels: schedules brisk flurries of exchanges between two fighters while keeping them circling, measuring weapon distance, and pressing/yielding ground without stepping into obstacles.
- `motion/fights/melee-exchange.js`: Melee exchange choreography: single blows (human cuts, mounted flank strikes, beast leaps, and winged stoops), steel-on-steel hit-stop compression, defender recoil and pushback, blade trails, and post-pose contact IK locking weapons and shields at the shared clash point.
  - `motion/fights/melee-contact.js`: Where two weapons meet, and what the blow does to whoever takes it.
  - `motion/fights/melee-exchange-creatures.js`: Winged stoop and quadruped leap kinematics used by `createMeleeExchanges`.
- `motion/fights/melee-flank.js`: On which side of a mount its rider strikes, and how a rider turns the horse side on to the mark.
- `motion/fights/melee-reactions.js`: Combat reactions for actors not directly in a melee exchange: bystander flinches away from nearby blows, asymmetric knee-buckling death collapses, and sustained bracing under beam impacts.
- `motion/fights/melee-state.js`: An actor's fight state (`actor.fx_`): the record every melee module writes a blow, a flinch or a fall into and the figure's pose solvers read.
- `motion/fights/shield-hold.js`: How a strapped-on shield sits in the hand, at the side and in the fight (rendering/people/figure-shield.js makes it).
- `motion/fights/struck-down.js`: People killed where they stand or in the saddle: which way each goes down, and the fall that takes them there (motion/people/figure-fall.js) in place of a pose they are laid into.
