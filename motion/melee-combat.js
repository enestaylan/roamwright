/**
 * Melee combat coordinator: progressive battle wear, zero-allocation clash impulses, and frame
 * stepping for exchanges, duels, bystander reactions, blade trails, and fallen mounts. The reach it
 * measures a blow by is `melee-reach.js`, and the fight state it reads is `melee-state.js`.
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../math/scalar.js';
import { LIE } from './figure-pose-table.js';
import { fellMount, raiseFallenMount, updateFallenMount } from './fallen-mount.js';
import { createBladeTrailPool } from '../rendering/blade-trails.js';
import { DEFAULT_CUTS, DEFAULT_CUT_STYLES } from './melee-cuts.js';
import { DEFAULT_WEAPON_LENGTHS, duelMeasure, strikeReach } from './melee-reach.js';
import { fightFx } from './melee-state.js';
import { createMeleeDuels } from './melee-duels.js';
import { createMeleeExchanges } from './melee-exchange.js';
import { createMeleeReactions } from './melee-reactions.js';
import { sceneImpulse as sendSceneImpulse } from './scene-impulse.js';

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
 * (`wounds`, rendering/figure-wounds.js), if it has them.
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
 * fallen mounts, and battle wear to a world's actors, collision, audio, and effects callbacks.
 * @param {object} options
 * @param {THREE.Object3D} [options.scene] Scene receiving blade trail meshes.
 * @param {Record<string, object>} options.actors Actor map by id.
 * @param {object[]} options.actorList Live actor array.
 * @param {() => string} options.getSpaceId Returns active space id.
 * @param {() => number} options.getElapsed Returns elapsed time in seconds.
 * @param {(x: number, z: number, radius: number) => boolean} [options.collide] Obstacle check.
 * @param {(x: number, z: number) => number} [options.groundAt] Ground height sampler.
 * @param {(x: number, y: number, salt: number) => number} options.hash Deterministic `[0, 1)` hash function.
 * @param {Function} [options.reachArm] Two-bone arm IK function for parry weapon lock.
 * @param {Record<string, number>} [options.weaponLengths] Effective weapon lengths in metres.
 * @param {Record<string, readonly string[]>} [options.cutStyles] Weapon-to-cut preference table.
 * @param {Record<string, object>} [options.cuts] Cut keyframe table.
 * @param {(impulse: { x: number, y: number, z: number, strength: number }) => void} [options.onImpulse] Zero-allocation camera impulse emitter.
 * @param {(x: number, y: number, z: number) => void} [options.onBodyLand] Called when a dying body hits the ground.
 * @param {(dt: number) => void} [options.onUpdatePrints] Optional ground print updater.
 * @param {Function} [options.onParry] Parry impact visual/audio hook.
 * @param {Function} [options.onHit] Wound/kill impact visual/audio hook.
 * @param {Function} [options.onDodge] Dodge visual/audio hook.
 * @param {Function} [options.onScuff] Foot scuff hook.
 * @param {Function} [options.onAlarm] Crowd alarm hook.
 * @param {number} [options.trailLayer] Render layer for blade trails (default `1`).
 * @param {string} [options.wingedKind] Aerial stooping actor kind (default `'dragon'`).
 * @returns {object} Combat controller with `combat`, `startAttack`, `startDuel`, `updateCombat`, `applyMeleeContactIK`, `clearCombat`, `combatFlinch`, `throwDown`, `sceneImpulse`, `strikeReach`, `duelMeasure`, `trails`, and `dispose`.
 */
export function createSceneCombat({
  scene = null,
  actors = {},
  actorList = [],
  getSpaceId = () => 'world',
  getElapsed = () => 0,
  collide = () => false,
  groundAt = () => 0,
  hash,
  reachArm = null,
  weaponLengths = DEFAULT_WEAPON_LENGTHS,
  cutStyles = DEFAULT_CUT_STYLES,
  cuts = DEFAULT_CUTS,
  onImpulse = null,
  onBodyLand = null,
  onUpdatePrints = null,
  onParry = null,
  onHit = null,
  onDodge = null,
  onScuff = null,
  onAlarm = null,
  trailLayer = 1,
  wingedKind = 'dragon',
}) {
  const trails = scene ? createBladeTrailPool({ scene, layer: trailLayer }) : null;
  const reactions = createMeleeReactions({ actorList, getSpaceId, collide, getElapsed, fightFx });
  const exchanges = createMeleeExchanges({
    actors,
    collide,
    groundAt,
    hash,
    reachArm,
    weaponLengths,
    cutStyles,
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
    onFellMount: fellMount,
    wingedKind,
  });
  const duelRunner = createMeleeDuels({
    startAttack: exchanges.startAttack,
    collide,
    hash,
    duelMeasure: (a, b) => duelMeasure(a, b, weaponLengths),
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
      const X = a.fx_;
      if (!X) continue;
      if (X.fell) raiseFallenMount(X);
      X.w = 0;
      X.lean = 0;
      X.y = 0;
      X.die = 0;
      X.fl = 0;
      X.br = 0;
      X.reach = 0;
      X.tuck = 0;
      X.thrown = 0;
      X.landing = false;
    }
    trails?.clear();
  }

  function updateCombat(dt) {
    for (let i = 0; i < actorList.length; i++) {
      const a = actorList[i];
      if (a.pose === 'dead' && a.inScene && a.kind === 'human' && !(a.fx_ && a.fx_.down)) reactions.throwDown(a);
      const X = a.fx_;
      if (!X) continue;
      if (X.fell) updateFallenMount(a, X, dt);
      X.busy = false;
      X.sink = X.shift = X.outR = X.outL = X.wrist = X.nod = X.turn = 0;
      if (X.die > 0 && (X.die -= dt) <= 0 && a.pose !== 'dead') {
        a.pose = 'dead';
        X.down = X.landing = true;
      } else if (X.landing && a.cur && a.cur[LIE] > LANDED) {
        X.landing = false;
        addBattleWear(a, 0.22, 0.04, 0, 0);
        onBodyLand?.(a.x, a.y, a.z);
      } else if (X.down && X.die <= 0 && a.pose !== 'dead') X.down = false;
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
    strikeReach: (a, d, kind) => strikeReach(a, d, kind, weaponLengths),
    duelMeasure: (a, b) => duelMeasure(a, b, weaponLengths),
    dispose,
  };
}
