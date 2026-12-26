/**
 * Melee exchange choreography: single blows (human cuts, mounted flank strikes, beast leaps, and
 * winged stoops), steel-on-steel hit-stop compression, defender recoil and pushback, blade trails,
 * and post-pose contact IK locking weapons and shields at the shared clash point.
 * @module
 */

import * as THREE from 'three';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { compressHitStopPhase, meleeContactWeight, sampleMeleeRecoil, solveMeleeContactPoint } from './melee-contact.js';
import { turnBetween } from '../walking/figure-locomotion.js';
import {
  DEFAULT_CUTS,
  DEFAULT_DODGE_STEP,
  MELEE_MEET,
  MELEE_THRU,
  deathOf,
  dodgeBody,
  dodgeOf,
  parryBody,
  pickCut,
  swingBody,
  woundBody,
  woundDrive,
} from './melee-cuts.js';
import {
  BODY_GAP,
  bodiesGap,
  strikesHeavily,
  weaponReach,
  RIDE_ON,
  foeNear,
  horseGap,
  standingApart,
  strikeReach,
  turnFighter,
} from './melee-reach.js';
import { fightFx as defaultFightFx } from './melee-state.js';
import { STOOP_HIT, beastAttackSeconds, stepBeastLeap, stepWingedStoop } from './melee-exchange-creatures.js';
import { acrossOf } from '../bodies/body-side.js';

/** How a blow can end: turned aside, stepped away from, a wound, or a death. */
export const STRIKE_ENDS = Object.freeze(['parry', 'dodge', 'hit', 'kill']);

// the way from an attacker to who it goes for, for the leap of a beast
const _way = { dist: 0, nx: 0, nz: 0 },
  toward = (dist, nx, nz) => {
    _way.dist = dist;
    _way.nx = nx;
    _way.nz = nz;
    return _way;
  };

const GIVE_GROUND = 0.42, // m/s defender yields while bracing before impact
  STOOP_MIN = 2.4, // minimum seconds for a winged stoop
  LUNGE = 4.6, // m/s maximum lunge closing speed
  CHARGE = 4.2, // m/s closing run speed before strike begins
  MAKES_ROOM = 4, // m/s an attacker too close to their mark draws back
  LUNGE_REACH = 1.1, // metres short of strike reach where the blow begins
  ACROSS = 1.2, // radians off the horse's nose a stationary rider turns to strike at their flank
  BEHIND = 2.5, // radians past which a target is behind a moving mount
  FLANK_TWIST = 1.1; // max radians trunk turns in the saddle to strike to the side

/**
 * Returns which side (`1` or `-1`) of a rider's heading a target `other` lies on.
 * @param {{ x: number, z: number, yaw: number }} rider Mounted actor.
 * @param {{ x: number, z: number }} other Target actor.
 * @returns {1 | -1} Side sign (`-1` if left/negative turn, `1` otherwise).
 */
export function flankOf(rider, other) {
  return turnBetween(rider.yaw, Math.atan2(other.x - rider.x, other.z - rider.z)) < 0 ? -1 : 1;
}

/**
 * Turns a standing (or passed) mount side-on to a target vector `(bx, bz)` and returns the bearing
 * offset in radians that the rider's trunk twists to meet.
 * @param {{ yaw: number, turn: number, speed: number }} rider Mounted actor.
 * @param {number} bx Bearing X component toward target.
 * @param {number} bz Bearing Z component toward target.
 * @param {number} flank Preferred flank sign (`1` or `-1`).
 * @returns {number} Signed bearing offset in radians.
 */
export function sideOn(rider, bx, bz, flank) {
  const bearing = Math.atan2(bx, bz),
    off = turnBetween(rider.yaw, bearing);
  if (!(rider.speed > RIDE_ON && Math.abs(off) < BEHIND)) rider.turn = bearing - flank * ACROSS;
  return off;
}

/**
 * Creates a zero-allocation melee exchange runner and post-pose weapon contact IK solver.
 * @param {object} options
 * @param {Record<string, object>} options.actors Actor map keyed by id (scanned for nearby foes after a kill).
 * @param {(x: number, z: number, radius: number) => boolean} [options.collide] Obstacle test.
 * @param {(x: number, z: number) => number} [options.groundAt] Ground height sampler for beast leaps.
 * @param {(x: number, y: number, salt: number) => number} options.hash Deterministic `[0, 1)` hash function.
 * @param {Function} [options.reachArm] Two-bone arm IK solver for weapon-on-weapon parry lock.
 * @param {Record<string, object>} [options.cuts] Cut keyframe table.
 * @param {object} [options.trails] Blade trail pool (`acquire`, `push`).
 * @param {(actor: object) => object} [options.fightFx] Fight-state getter.
 * @param {(actor: object, dust?: number, sweat?: number, blood?: number, scorch?: number) => void} [options.addWear] Progressive battle-wear updater.
 * @param {(event: object) => void} [options.onParry] Called at impact on a human parry.
 * @param {(event: object) => void} [options.onHit] Called at impact on a wound, kill, or non-human parry.
 * @param {(event: object) => void} [options.onDodge] Called at impact on a dodged blow.
 * @param {(x: number, y: number, z: number, intensity: number) => void} [options.onScuff] Foot scuff callback.
 * @param {(x: number, z: number) => void} [options.onAlarm] Crowd alarm callback.
 * @param {(x: number, z: number, attacker: object, defender: object) => void} [options.onFlinch] Bystander flinch callback.
 * @param {(rider: object, side: number) => boolean} [options.bringMountDown] Called as a beast kills a rider: brings the horse down
 *   to `side` (1 or -1) and the rider with it, and answers whether it did.
 * @param {(actor: object, x: number, z: number, folds: boolean, side: number) => boolean} [options.bringDown] Brings down whoever
 *   a blow along (x, z) has killed on their feet, and answers whether it did (motion/fights/struck-down.js).
 * @param {(actor: object) => void} [options.onWound] Called for whoever a blow goes into.
 * @param {string} [options.wingedKind] Actor `kind` that performs diving aerial stoops (default `'dragon'`).
 * @returns {{ list: object[], startAttack: Function, updateExchanges: (dt: number) => void, applyMeleeContactIK: () => void, clear: () => void }}
 */
export function createMeleeExchanges({
  actors = {},
  collide = () => false,
  groundAt = () => 0,
  hash,
  reachArm = null,
  cuts = DEFAULT_CUTS,
  trails = null,
  fightFx = defaultFightFx,
  addWear = () => {},
  onParry = null,
  onHit = null,
  onDodge = null,
  onScuff = null,
  onAlarm = null,
  onFlinch = null,
  bringMountDown = null,
  bringDown = null,
  onWound = null,
  wingedKind = 'dragon',
}) {
  const list = [];
  const _pa = new THREE.Vector3(),
    _pb = new THREE.Vector3(),
    _pc = new THREE.Vector3(),
    _wristLocal = new THREE.Vector3(),
    _zeroGrip = new THREE.Vector3(),
    _atkInfo = { x: 0, y: 0, z: 0, scale: 1, weaponLength: 0.9 },
    _defInfo = { x: 0, y: 0, z: 0, scale: 1, weaponLength: 0.9, across: 1, hasShield: false },
    _contactOpts = { cutStyle: 'diagonal', side: 1 },
    _recoil = { jolt: 0, give: 0, torsoLean: 0, torsoTwist: 0, shieldCompression: 0, pushbackSpeed: 0 },
    _recoilOpts = { heavy: false, hasShield: false },
    _wound = { cuts, hit: MELEE_MEET };
  let cutCounter = 0;

  // Where the two weapons meet: told by where the fighters stand and the blow, never by where the blades are just then, so that
  // it stays still while both hands go to it.
  function clashPoint(exchange, attacker, defender, out) {
    const bladeLen = weaponReach(attacker);

    _atkInfo.x = attacker.x;
    _atkInfo.y = attacker.y;
    _atkInfo.z = attacker.z;
    _atkInfo.scale = attacker.group.scale.y || 1;
    _atkInfo.weaponLength = bladeLen;

    _defInfo.x = defender.x;
    _defInfo.y = defender.y;
    _defInfo.z = defender.z;
    _defInfo.scale = defender.group.scale.y || 1;
    _defInfo.weaponLength = weaponReach(defender, 0.55);
    _defInfo.across = acrossOf(defender);
    _defInfo.hasShield = !!defender.shield && !defender.hold?.couched;

    _contactOpts.cutStyle = exchange.cut || 'diagonal';
    _contactOpts.side = exchange.side;
    return solveMeleeContactPoint(out, _atkInfo, _defInfo, _contactOpts);
  }

  function guideWeaponContact(actor, left, contactNode, localX, localY, localZ, target, weight) {
    if (!reachArm || !actor || weight <= 0 || !contactNode) return;
    const arm = left ? actor.armL : actor.armR,
      fore = left ? actor.foreL : actor.foreR,
      wrist = left ? actor.handL : actor.handR;
    if (!arm?.parent || !fore || !wrist) return;
    arm.parent.updateWorldMatrix(true, false);
    arm.updateWorldMatrix(false, true);
    _wristLocal.set(localX, localY, localZ);
    contactNode.localToWorld(_wristLocal);
    wrist.worldToLocal(_wristLocal);
    reachArm(arm, fore, wrist, _wristLocal, _zeroGrip, target, left ? -1 : 1, weight);
  }

  function applyMeleeContactIK() {
    for (let i = 0; i < list.length; i++) {
      const exchange = list[i];
      if (exchange.kind !== 'parry' || exchange.beast || exchange.wing) continue;
      const attacker = exchange.a,
        defender = exchange.d;
      if (!attacker.built || !defender.built || attacker.kind !== 'human' || defender.kind !== 'human' || defender.pose === 'dead')
        continue;
      const rawU = exchange.t / exchange.dur,
        weight = meleeContactWeight(rawU, MELEE_MEET, 0.17, 0.17), // the blow comes there by its own swing, led in at its end
        meets = meleeContactWeight(rawU, MELEE_MEET, 0.2, 0.17); // and the guard goes to meet it, from when it sees it come
      if (meets <= 0.002) continue;

      attacker.chest?.updateWorldMatrix(true, false);
      defender.chest?.updateWorldMatrix(true, false);
      attacker.armR?.updateWorldMatrix(false, true);
      attacker.armL?.updateWorldMatrix(false, true);
      defender.armR?.updateWorldMatrix(false, true);
      defender.armL?.updateWorldMatrix(false, true);

      clashPoint(exchange, attacker, defender, _pc);

      const atkBladeLen = weaponReach(attacker, 0.65),
        atkNode = (exchange.left ? attacker.itemL : attacker.itemR) || (exchange.left ? attacker.handL : attacker.handR);
      guideWeaponContact(
        attacker,
        exchange.left,
        atkNode,
        0,
        0,
        atkNode === attacker.handR || atkNode === attacker.handL ? 0.08 : 0.66 * atkBladeLen,
        _pc,
        weight * 0.86,
      );

      const hasShield = !!defender.shield && !defender.hold?.couched;
      if (hasShield) {
        guideWeaponContact(defender, true, defender.shield, 0, 0.05, 0, _pc, meets * 0.9);
      } else {
        const defBladeLen = weaponReach(defender),
          defNode = defender.itemR || defender.handR;
        guideWeaponContact(defender, false, defNode, 0, 0, defNode === defender.handR ? 0.08 : 0.48 * defBladeLen, _pc, meets * 0.88);
      }
    }
  }

  function startAttack(attacker, defender, kind = 'parry', dur = 1.15) {
    if (!attacker || !defender || attacker.pose === 'dead' || !STRIKE_ENDS.includes(kind)) return null;
    const exchange = {
      a: attacker,
      d: defender,
      kind,
      t: 0,
      dur,
      hit: false,
      hitT: 0,
      beast: attacker.kind !== 'human' && attacker.kind !== wingedKind,
      wing: attacker.kind === wingedKind,
      left: !!(attacker.hold && attacker.hold.both) && hash(list.length, (attacker.x * 7) | 0, 71) > 0.5,
      side: hash((attacker.z * 3) | 0, list.length, 72) > 0.5 ? 1 : -1,
      trail: null,
      cut: attacker.kind === 'human' ? pickCut(attacker, cutCounter++, hash) : null,
      flank: attacker.mount && attacker.kind === 'human' ? flankOf(attacker, defender) : 0,
      guard: defender.mount && defender.kind === 'human' ? flankOf(defender, attacker) : 0,
      apart: standingApart(attacker, defender),
    };
    if (attacker.kind === 'human') attacker.pose = 'guard';
    if (attacker.kind === 'human' && !attacker.mount) {
      const far = Math.hypot(defender.x - attacker.x, defender.z - attacker.z) - strikeReach(attacker, defender, kind) - LUNGE_REACH;
      if (far > 0) exchange.t = -far / CHARGE;
    }
    if (
      defender.kind === 'human' &&
      (defender.pose === 'idle' || defender.pose === 'talk' || defender.pose === 'point') &&
      kind !== 'kill' &&
      kind !== 'hit'
    )
      defender.pose = 'guard';
    if (exchange.beast) {
      const lands = attacker.falls?.standsAt; // still in the air of a leap: the height it comes down to, never the one it is at
      exchange.fy = lands === undefined ? attacker.fixY : lands;
      exchange.x0 = attacker.x;
      exchange.z0 = attacker.z;
      exchange.dur = beastAttackSeconds(dur, Math.hypot(defender.x - attacker.x, defender.z - attacker.z));
    }
    if (exchange.wing) {
      attacker.move = null;
      exchange.x0 = attacker.x;
      exchange.y0 = attacker.y;
      exchange.z0 = attacker.z;
      exchange.dur = Math.max(dur, STOOP_MIN);
    }
    list.push(exchange);
    return exchange;
  }

  function updateExchanges(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const exchange = list[i],
        attacker = exchange.a,
        defender = exchange.d;
      exchange.t += dt;
      if (exchange.t < 0) {
        const gap = Math.hypot(defender.x - attacker.x, defender.z - attacker.z) || 1,
          step = Math.min(dt * CHARGE, Math.max(0, gap - strikeReach(attacker, defender, exchange.kind) - LUNGE_REACH * 0.5));
        attacker.x += ((defender.x - attacker.x) / gap) * step;
        attacker.z += ((defender.z - attacker.z) / gap) * step;
        attacker.turn = Math.atan2(defender.x - attacker.x, defender.z - attacker.z);
        if (step <= 0) exchange.t = 0;
        continue;
      }
      const rawU = exchange.t / exchange.dur,
        heavy = strikesHeavily(attacker),
        isHumanParry = exchange.kind === 'parry' && !exchange.beast && !exchange.wing && defender.kind === 'human',
        u = isHumanParry ? compressHitStopPhase(rawU, exchange.dur, MELEE_MEET, heavy ? 0.062 : 0.052, 0.17) : rawU,
        attackerFx = fightFx(attacker),
        defenderFx = fightFx(defender),
        attackerScale = attacker.group.scale.y,
        defenderScale = defender.group.scale.y;
      attackerFx.busy = defenderFx.busy = true;
      attackerFx.shy = defenderFx.shy = false; // a blow struck or met is a blade's work
      const ddx = defender.x - attacker.x,
        ddz = defender.z - attacker.z,
        dist = Math.hypot(ddx, ddz) || 1,
        nx = ddx / dist,
        nz = ddz / dist,
        kill = exchange.kind === 'kill',
        wound = kill || exchange.kind === 'hit',
        hasShield = !!defender.shield && !defender.hold?.couched;
      let off = 0;
      if (exchange.flank) off = sideOn(attacker, nx, nz, exchange.flank);
      else if (!exchange.wing) {
        turnFighter(attacker, Math.atan2(nx, nz), dt);
      }
      if (exchange.wing) stepWingedStoop(exchange, rawU, wingedKind, fightFx);
      else if (exchange.beast) stepBeastLeap(exchange, attackerFx, rawU, dt, toward(dist, nx, nz), groundAt);
      else {
        const reach = Math.min(exchange.apart, strikeReach(attacker, defender, exchange.kind));
        if (rawU < MELEE_MEET && !(exchange.flank && attacker.speed > RIDE_ON)) {
          const want = dist - reach;
          if (want > 0.02) {
            const pace = Math.min(LUNGE, Math.max(3.2 * (0.4 + rawU * 1.7), want / Math.max(0.04, (MELEE_MEET - rawU) * exchange.dur))),
              st = Math.min(want, dt * pace);
            attacker.x += nx * st;
            attacker.z += nz * st;
          } else if (want < -0.28) {
            attacker.x += nx * want * dt * 4.5;
            attacker.z += nz * want * dt * 4.5;
          }
        } else if (u < MELEE_THRU && exchange.kind === 'dodge') {
          attacker.x += nx * dt * 0.95;
          attacker.z += nz * dt * 0.95;
        } else if (u > MELEE_THRU) {
          attacker.x -= nx * dt * 0.28;
          attacker.z -= nz * dt * 0.28;
        }
        const into =
          Math.min(
            exchange.apart,
            Math.max(BODY_GAP * Math.max(attackerScale, defenderScale), horseGap(attacker, defender), bodiesGap(attacker, defender)),
          ) - dist;
        if (into > 0 && defender.kind === 'human') {
          const back = Math.min(into, dt * MAKES_ROOM);
          attacker.x -= nx * back;
          attacker.z -= nz * back;
        }
        swingBody(attackerFx, exchange.cut, u, isHumanParry, exchange.kind === 'dodge', exchange.left, cuts);
        if (exchange.flank) attackerFx.tw = clamp(attackerFx.tw + acrossOf(attacker) * off, -FLANK_TWIST, FLANK_TWIST);
        if (rawU > 0.28 && rawU < 0.64 && trails) {
          if (!exchange.trail) {
            exchange.trail = trails.acquire();
            if (exchange.trail) {
              exchange.trail.n = 0;
              exchange.trail.life = 0.22;
              exchange.trail.mesh.visible = true;
            }
          }
          const blade = (exchange.left ? attacker.itemL : attacker.itemR) || attacker.handR;
          if (exchange.trail && blade) {
            const L = weaponReach(attacker, 0.5);
            _pa.set(0, 0, 0.58 * L);
            _pb.set(0, 0, L);
            blade.localToWorld(_pa);
            blade.localToWorld(_pb);
            trails.push(exchange.trail, _pa, _pb);
            exchange.trail.life = 0.22;
          }
        }
      }
      let guardOff = 0;
      if (exchange.guard && defender.pose !== 'dead') guardOff = sideOn(defender, -nx, -nz, exchange.guard);
      else if (defender.pose !== 'dead' && !(wound && exchange.hit) && defender.kind !== wingedKind) {
        turnFighter(defender, Math.atan2(-nx, -nz), dt);
      }
      const cut = exchange.cut || 'overhead';
      if (exchange.kind === 'parry' && defender.kind === 'human') {
        const sinceHit = exchange.hit ? exchange.t - exchange.hitT : -1;
        _recoilOpts.heavy = heavy;
        _recoilOpts.hasShield = hasShield;
        sampleMeleeRecoil(_recoil, sinceHit, _recoilOpts);
        parryBody(defenderFx, cut, u, _recoil.jolt, !!defender.hold?.couched, hasShield, cuts, _recoil.give);
        defenderFx.lean += _recoil.torsoLean * 0.25;
        defenderFx.tw += _recoil.torsoTwist * 0.2;
        if (exchange.guard) defenderFx.tw = clamp(defenderFx.tw + acrossOf(defender) * guardOff, -FLANK_TWIST, FLANK_TWIST);
        if (rawU > 0.24 && rawU < MELEE_MEET && !collide(defender.x + nx * 0.55, defender.z + nz * 0.55, 0.35)) {
          defender.x += nx * dt * GIVE_GROUND;
          defender.z += nz * dt * GIVE_GROUND;
        }
        if (exchange.hit && _recoil.pushbackSpeed > 0 && !defender.mount) {
          if (!collide(defender.x + nx * 0.5, defender.z + nz * 0.5, 0.35)) {
            defender.x += nx * dt * _recoil.pushbackSpeed;
            defender.z += nz * dt * _recoil.pushbackSpeed;
          }
        }
      } else if (exchange.kind === 'dodge') {
        const [across, back] = DEFAULT_DODGE_STEP[dodgeOf(cut, cuts)];
        if (rawU > 0.26 && rawU < 0.58) {
          const stepX = -nz * exchange.side * dt * across + nx * dt * back,
            stepZ = nx * exchange.side * dt * across + nz * dt * back;
          if (!collide(defender.x + stepX * 3, defender.z + stepZ * 3, 0.35)) {
            defender.x += stepX;
            defender.z += stepZ;
          }
        }
        if (defender.kind === 'human') dodgeBody(defenderFx, cut, rawU, exchange.side * acrossOf(defender), !!defender.hold?.couched, cuts);
      } else if (wound && exchange.hit && defender.pose !== 'dead' && defender.kind === 'human') {
        _wound.hit = exchange.hitT / exchange.dur;
        woundBody(defenderFx, cut, rawU, exchange.side * acrossOf(defender), _wound);
        const drive = woundDrive(cut, cuts),
          k = rawU < 0.75 ? (exchange.wing ? 4 : 1) : 0;
        defender.x += (nx * drive[9] - nz * exchange.side * drive[10]) * dt * k;
        defender.z += (nz * drive[9] + nx * exchange.side * drive[10]) * dt * k;
      } else if (wound && exchange.hit && defender.pose !== 'dead') {
        defenderFx.lean = -0.4;
        defenderFx.w = 1 - sstep(MELEE_MEET, 1, rawU);
        if (rawU < 0.75) {
          const thrown = exchange.wing ? 6 : 1.5;
          defender.x += nx * dt * thrown;
          defender.z += nz * dt * thrown;
        }
      }
      if (!exchange.hit && rawU >= (exchange.wing ? STOOP_HIT : exchange.beast ? 0.6 : MELEE_MEET)) {
        exchange.hit = true;
        exchange.hitT = exchange.t;
        const aloft = defender.kind === wingedKind,
          y = aloft ? defender.y : defender.y + 1.22 * defenderScale;
        clashPoint(exchange, attacker, defender, _pc);
        const mx = _pc.x,
          my = _pc.y,
          mz = _pc.z;
        if (aloft) defender.jolt = 1;
        addWear(attacker, 0.03, 0.045, 0, 0);
        addWear(defender, 0.035, 0.045, 0, 0);

        if (exchange.kind === 'parry' && defender.kind === 'human') {
          onParry?.(mx, my, mz, defender, nx, nz, heavy, hasShield);
        } else if (wound || exchange.kind === 'parry') {
          addWear(defender, 0.04, 0.03, kill ? 0.62 : 0.38, 0);
          if (!exchange.wing && dist < 2.6) addWear(attacker, 0, 0, kill ? 0.2 : 0.12, 0);
          onHit?.(defender, y, nx, nz, attackerScale, exchange.wing, exchange.beast, heavy, kill, aloft);
          if (wound) onWound?.(defender);
          if (kill) {
            const [forward, kneeHoldSeconds] = deathOf(cut, cuts);
            if (!aloft) {
              defender.forward = exchange.cut ? forward : hash(list.length + i, (defender.x * 5) | 0, 81) > 0.55;
              defender.turn = Math.atan2(-nx, -nz) + (defender.forward ? 1.15 : 0.5) * (exchange.side > 0 ? 1 : -1);
            }
            defenderFx.down = true;
            defender.move = null;
            defender.support = null;
            const folds = !!exchange.cut && forward && !exchange.wing && !exchange.beast;
            if (
              (exchange.beast && defender.mount && bringMountDown?.(defender, exchange.side)) ||
              (defender.kind === 'human' && bringDown?.(defender, nx, nz, folds, exchange.side))
            ) {
              defender.pose = 'dead'; // from now on, though the body is still on its way, its arms from where the blow finds them
            } else if (defender.mount) {
              defender.pose = 'dead';
              defenderFx.landing = true;
            } else if (defender.kind === 'human' && !defender.falls && defender.pose !== 'kneel' && kneeHoldSeconds > 0) {
              defender.pose = 'kneel';
              defenderFx.die = kneeHoldSeconds;
            } else {
              defenderFx.w = 0;
              defender.pose = 'dead';
              defenderFx.landing = true;
            }
          }
        } else onDodge?.(mx, my, mz, defender);
        if (!exchange.wing) onScuff?.(attacker.x, attacker.y, attacker.z, 0.85);
        if (exchange.kind !== 'dodge') {
          onFlinch?.(mx, mz, attacker, defender);
          onAlarm?.(mx, mz);
        }
      }
      if (rawU >= 1) {
        if (kill && attacker.kind === 'human' && attacker.pose === 'guard' && !foeNear(attacker, actors))
          attacker.pose = attacker.support || 'idle';
        attackerFx.w = 0;
        attackerFx.lean = 0;
        if (!wound || defender.pose === 'dead') defenderFx.w = 0;
        if (exchange.beast) attacker.fixY = exchange.fy;
        list.splice(i, 1);
      }
    }
  }

  function clear() {
    for (let i = 0; i < list.length; i++) if (list[i].fy !== undefined) list[i].a.fixY = list[i].fy;
    list.length = 0;
    cutCounter = 0; // each scene's blows fall in the same turn, whatever was played before: its camera foretells them
  }

  return { list, startAttack, updateExchanges, applyMeleeContactIK, clear };
}
