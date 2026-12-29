---
title: motion/fights
---

# motion/fights

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/fights/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## Public, without an example yet

- `motion/fights/figure-spear-shield.js`: What a fighter's arms do with a spear and a shield: the shaft upright at rest and levelled in both hands in a fight, the board brought up before the chest.
- `motion/fights/melee-combat.js`: Melee combat coordinator: progressive battle wear, zero-allocation clash impulses, and frame stepping for exchanges, duels, bystander reactions and blade trails.
- `motion/fights/melee-cuts.js`: Procedural melee cut keyframes: wind-up, contact, follow-through, parry, dodge, wound recoil, and death-fall direction profiles for blades and polearms.
- `motion/fights/melee-duels.js`: Running melee duels: schedules brisk flurries of exchanges between two fighters while keeping them circling, measuring weapon distance, and pressing/yielding ground without stepping into obstacles.
- `motion/fights/melee-exchange.js`: Melee exchange choreography: single blows (human cuts, mounted flank strikes, beast leaps, and winged stoops), steel-on-steel hit-stop compression, defender recoil and pushback, blade trails, and post-pose contact IK locking weapons and shields at the shared clash point.
  - `motion/fights/melee-contact.js`: Where two weapons meet, and what the blow does to whoever takes it.
  - `motion/fights/melee-exchange-creatures.js`: Winged stoop and quadruped leap kinematics used by `createMeleeExchanges`.
- `motion/fights/melee-flank.js`: On which side of a mount its rider strikes, and how a rider turns the horse side on to the mark.
- `motion/fights/melee-reach.js`: Melee reach: how far apart two fighters stand for a blow to land, on foot or mounted, and the lengths of the generic weapons.
- `motion/fights/melee-reactions.js`: Combat reactions for actors not directly in a melee exchange: bystander flinches away from nearby blows, asymmetric knee-buckling death collapses, and sustained bracing under beam impacts.
- `motion/fights/melee-state.js`: An actor's fight state (`actor.fx_`): the record every melee module writes a blow, a flinch or a fall into and the figure's pose solvers read.
- `motion/fights/shield-hold.js`: How a strapped-on shield sits in the hand, at the side and in the fight (rendering/people/figure-shield.js makes it).
- `motion/fights/struck-down.js`: People killed where they stand or in the saddle: which way each goes down, and the fall that takes them there (motion/people/figure-fall.js) in place of a pose they are laid into.
