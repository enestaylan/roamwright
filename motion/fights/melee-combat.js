/**
 * Melee combat coordinator: progressive battle wear, zero-allocation clash impulses, and frame
 * stepping for exchanges, duels, bystander reactions and blade trails. The reach it
 * measures a blow by is `melee-reach.js`, and the fight state it reads is `melee-state.js`.
 *
 * ```js
 * const fight = createSceneCombat({ actors: { one: actor }, actorList: [actor] });
 * fight.updateCombat(dt); // each frame
 * ```
 *
 * @level part
 * @need two people who fight: blows, parries, dust and blood on them as it goes on
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';
import { POSE_LIE } from '../bodies/figure-pose-table.js';
import { createStruckDown, isFalling } from './struck-down.js';
import { DEFAULT_CUTS } from './melee-cuts.js';
import { duelMeasure, strikeReach } from './melee-reach.js';
import { fightFx } from './melee-state.js';
import { createMeleeDuels } from './melee-duels.js';
import { createMeleeExchanges } from './melee-exchange.js';
import { createMeleeReactions } from './melee-reactions.js';
import { sceneImpulse as sendSceneImpulse } from '../physics/scene-impulse.js';

const LANDED = 0.92; // lie-blend share at which a falling body strikes the ground

/**
 * Accumulates progressive battle wear (`{ x: dust, y: sweat, z: blood, w: scorch }`) in place on `actor.wear`.
 * @param {object | null | undefined} actor Actor holding an optional `wear` Vector4.
 * @param {number} [dust] Dust increment.
 * @param {number} [sweat] Sweat increment.
 * @param {number} [blood] Blood increment.
 * @param {number} [scorch] Scorch increment.
 */
export function addBattleWear(actor, dust = 0, sweat = 0, blood = 0, scorch = 0) {
  const wear = actor?.wear;
  if (!wear) return;
  if (dust) wear.x = clamp(wear.x + dust, 0, 1);
  if (sweat) wear.y = clamp(wear.y + sweat, 0, 1);
  if (blood) wear.z = clamp(wear.z + blood, 0, 1);
  if (scorch) wear.w = clamp(wear.w + scorch, 0, 1);
}

/**
 * Ensures `actor.wear` exists as a `THREE.Vector4` and zeroes all four channels, and clears the actor's wounds
 * (`wounds`, rendering/materials/figure-wounds.js), if it has them.
 * @param {object | null | undefined} actor Actor record.
 */
export function resetBattleWear(actor) {
  if (!actor) return;
  if (actor.wear) actor.wear.set(0, 0, 0, 0);
  else actor.wear = new THREE.Vector4(0, 0, 0, 0);
  if (actor.wounds) actor.wounds.fill(0);
}

/**
 * Creates a complete scene combat coordinator binding exchanges, duels, reactions, blade trails,
 * and battle wear to a world's actors, collision, audio, and effects callbacks.
 * @param {object} options
 * @param {Record<string, object>} options.actors Actor map by id.
 * @param {object[]} options.actorList Live actor array.
 * @param {() => string} options.getSpaceId Returns active space id.
 * @param {() => number} options.getElapsed Returns elapsed time in seconds.
 * @param {(x: number, z: number, radius: number) => boolean} [options.collide] Obstacle check.
 * @param {(x: number, z: number) => number} [options.groundAt] Ground height sampler.
 * @param {(x: number, y: number, salt: number) => number} options.hash Deterministic `[0, 1)` hash function.
 * @param {Function} [options.reachArm] Two-bone arm IK function for parry weapon lock.
 * @param {Record<string, object>} [options.cuts] Cut keyframe table.
 * @param {(impulse: { x: number, y: number, z: number, strength: number }) => void} [options.onImpulse] Zero-allocation camera impulse emitter.
 * @param {(x: number, y: number, z: number) => void} [options.onBodyLand] Called when a dying body hits the ground.
 * @param {(actor: object, how: object) => boolean} [options.fall] The figures' own fall (figure-pose.js `fall`): who is killed on
 *   their feet or in the saddle then goes down by their weight (motion/fights/struck-down.js). Without it they are laid down by their pose.
 * @param {(actor: object, action: string, how: object) => boolean} [options.horseCue] What directs a ridden horse (figure-pose.js
 *   `horseCue`): a beast that kills a rider brings the horse down with them. Without it the horse stays on its legs.
 * @param {(dt: number) => void} [options.onUpdatePrints] Optional ground print updater.
 * @param {Function} [options.onParry] Parry impact visual/audio hook.
 * @param {Function} [options.onHit] Wound/kill impact visual/audio hook.
 * @param {Function} [options.onDodge] Dodge visual/audio hook.
 * @param {Function} [options.onScuff] Foot scuff hook.
 * @param {Function} [options.onAlarm] Crowd alarm hook.
 * @param {object} [options.trails] The light a blade draws behind it (rendering/effects/blade-trails.js, `createBladeTrailPool`): stepped, cleared and
 *   let go with the fights. Without it blades leave none.
 * @param {string} [options.wingedKind] Aerial stooping actor kind (default `'dragon'`).
 * @returns {object} Combat controller with `combat`, `startAttack`, `startDuel`, `updateCombat`, `applyMeleeContactIK`, `clearCombat`, `combatFlinch`, `throwDown`, `sceneImpulse`, `strikeReach`, `duelMeasure`, `trails`, and `dispose`.
 */
export function createSceneCombat({
  actors = {},
  actorList = [],
  getSpaceId = () => 'world',
  getElapsed = () => 0,
  collide = () => false,
  groundAt = () => 0,
  hash,
  reachArm = null,
  cuts = DEFAULT_CUTS,
  onImpulse = null,
  onBodyLand = null,
  fall = null,
  horseCue = null,
  onUpdatePrints = null,
  onParry = null,
  onHit = null,
  onDodge = null,
  onScuff = null,
  onAlarm = null,
  trails = null,
  wingedKind = 'dragon',
}) {
  function landed(actor, at) {
    addBattleWear(actor, 0.22, 0.04, 0, 0);
    onBodyLand?.(at.x, at.y, at.z);
  }
  const struckDown = createStruckDown({ fall, collide, groundAt, landed });
  const reactions = createMeleeReactions({ actorList, getSpaceId, collide, getElapsed, fightFx });
  const exchanges = createMeleeExchanges({
    actors,
    collide,
    groundAt,
    hash,
    reachArm,
    cuts,
    trails,
    fightFx,
    addWear: addBattleWear,
    onParry,
    onHit,
    onDodge,
    onScuff,
    onAlarm,
    onFlinch: reactions.combatFlinch,
    bringMountDown: horseCue && ((rider, side) => horseCue(rider, 'founder', { side, outcome: 'dead', landed })),
    bringDown: struckDown.byBlow,
    onWound: struckDown.wound,
    wingedKind,
  });
  const duelRunner = createMeleeDuels({
    startAttack: exchanges.startAttack,
    collide,
    hash,
    duelMeasure,
    addWear: addBattleWear,
  });
  const combat = { list: exchanges.list, duels: duelRunner.duels };
  const sceneImpulse = (x, y, z, strength) => sendSceneImpulse(onImpulse, x, y, z, strength);

  function clearCombat() {
    exchanges.clear();
    duelRunner.clear();
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i];
      if (a.pose === 'dead') fightFx(a).down = true;
      if (a.wear) a.wear.set(0, 0, 0, 0);
      if (a.wounds) a.wounds.fill(0);
      const effects = a.fx_;
      if (!effects) continue;
      effects.w = 0;
      effects.lean = 0;
      effects.y = 0;
      effects.die = 0;
      effects.fl = 0;
      effects.br = 0;
      effects.reach = 0;
      effects.tuck = 0;
      effects.thrown = 0;
      effects.landing = false;
    }
    trails?.clear();
  }

  function updateCombat(dt) {
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i];
      if (a.pose === 'dead' && a.inScene && a.kind === 'human' && !isFalling(a) && !(a.fx_ && a.fx_.down)) {
        // who fell is down already
        if (struckDown.byItself(a)) fightFx(a).down = true;
        else reactions.throwDown(a);
      }
      if ((a.pose === 'lie' || a.pose === 'prone') && a.inScene && a.kind === 'human') struckDown.laidDown(a);
      struckDown.watch(a, dt);
      const effects = a.fx_;
      if (!effects) continue;
      effects.busy = false;
      effects.sink = effects.shift = effects.outR = effects.outL = effects.wrist = effects.nod = effects.turn = 0;
      if (effects.die > 0 && (effects.die -= dt) <= 0 && a.pose !== 'dead') {
        a.support = null;
        a.pose = 'dead';
        effects.down = effects.landing = true;
      } else if (effects.landing && a.cur && a.cur[POSE_LIE] > LANDED) {
        effects.landing = false;
        addBattleWear(a, 0.22, 0.04, 0, 0);
        onBodyLand?.(a.x, a.y, a.z);
      } else if (effects.down && effects.die <= 0 && a.pose !== 'dead') effects.down = false;
    }
    duelRunner.updateDuels(dt);
    exchanges.updateExchanges(dt);
    reactions.updateReactions(dt);
    trails?.update(dt);
    onUpdatePrints?.(dt);
  }

  function dispose() {
    clearCombat();
    trails?.dispose();
  }

  return {
    combat,
    trails,
    startAttack: exchanges.startAttack,
    startDuel: duelRunner.startDuel,
    updateCombat,
    applyMeleeContactIK: exchanges.applyMeleeContactIK,
    clearCombat,
    combatFlinch: reactions.combatFlinch,
    throwDown: reactions.throwDown,
    updateReactions: reactions.updateReactions,
    sceneImpulse,
    strikeReach,
    duelMeasure,
    dispose,
  };
}
