/**
 * Melee exchange choreography: single blows (human cuts, mounted flank strikes, beast leaps, and
 * winged stoops), steel-on-steel hit-stop compression, defender recoil and pushback, blade trails,
 * and post-pose contact IK locking weapons and shields at the shared clash point.
 * @module
 */

import * as THREE from 'three';
import { clamp, sstep } from '../math/scalar.js';
import { compressHitStopPhase, meleeContactWeight, sampleMeleeRecoil, solveMeleeContactPoint } from './melee-contact.js';
import { turnBetween } from './figure-locomotion.js';
import {
  DEFAULT_CUTS,
  DEFAULT_CUT_STYLES,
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
import { BODY_GAP, DEFAULT_WEAPON_LENGTHS, horseGap, strikeReach } from './melee-reach.js';
import { fightFx as defaultFightFx } from './melee-state.js';
import { STOOP_HIT, stepBeastLeap, stepWingedStoop } from './melee-exchange-creatures.js';

const GIVE_GROUND = 0.42, // m/s defender yields while bracing before impact
  STOOP_MIN = 2.4, // minimum seconds for a winged stoop
  LUNGE = 4.6, // m/s maximum lunge closing speed
  CHARGE = 4.2, // m/s closing run speed before strike begins
  LUNGE_REACH = 1.1, // metres short of strike reach where the blow begins
  RIDE_ON = 1.5, // m/s above which a mounted rider continues past rather than turning the mount
  ACROSS = 1.2, // radians off the horse's nose a stationary rider turns to strike at their flank
  BEHIND = 2.5, // radians past which a target is behind a moving mount
  FLANK_TWIST = 1.1, // max radians trunk turns in the saddle to strike to the side
  FOE_NEAR = 5; // metres within which another armed fighter keeps the victor on guard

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
 * @param {Record<string, number>} [options.weaponLengths] Effective blade/shaft length per weapon key.
 * @param {Record<string, readonly string[]>} [options.cutStyles] Cut preferences per weapon key.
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
 * @param {(fightState: object, mount: object, side: number) => void} [options.onFellMount] Called when a beast brings down a rider's mount.
 * @param {string} [options.wingedKind] Actor `kind` that performs diving aerial stoops (default `'dragon'`).
 * @returns {{ list: object[], startAttack: Function, updateExchanges: (dt: number) => void, applyMeleeContactIK: () => void, clear: () => void }}
 */
export function createMeleeExchanges({
  actors = {},
  collide = () => false,
  groundAt = () => 0,
  hash,
  reachArm = null,
  weaponLengths = DEFAULT_WEAPON_LENGTHS,
  cutStyles = DEFAULT_CUT_STYLES,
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
  onFellMount = null,
  wingedKind = 'dragon',
}) {
  const list = [];
  const _pa = new THREE.Vector3(),
    _pb = new THREE.Vector3(),
    _pc = new THREE.Vector3(),
    _wristLocal = new THREE.Vector3(),
    _zeroGrip = new THREE.Vector3(),
    _atkInfo = { x: 0, y: 0, z: 0, scale: 1, weaponLength: 0.9 },
    _defInfo = { x: 0, y: 0, z: 0, scale: 1, weaponLength: 0.9, hasShield: false },
    _contactOpts = { cutStyle: 'diagonal', side: 1, attackerWeaponPoint: null, defenderGuardPoint: null },
    _recoil = { jolt: 0, torsoLean: 0, torsoTwist: 0, shieldCompression: 0, pushbackSpeed: 0 },
    _recoilOpts = { heavy: false, hasShield: false };
  let cutCounter = 0;

  function isHeavyStrike(a) {
    const item = a.def.look?.item;
    return (weaponLengths[item] || 0.6) >= 1.15 || item === 'axe';
  }

  function clashPoint(E, a, d, out) {
    if (E.hasClash) return out.set(E.cx, E.cy, E.cz);
    const blade = (E.left ? a.itemL : a.itemR) || a.handR,
      bladeLen = weaponLengths[a.def.look?.item] || 0.6,
      guard = d.shield || d.itemR || d.handR;

    _atkInfo.x = a.x;
    _atkInfo.y = a.y;
    _atkInfo.z = a.z;
    _atkInfo.scale = a.group.scale.y || 1;
    _atkInfo.weaponLength = bladeLen;

    _defInfo.x = d.x;
    _defInfo.y = d.y;
    _defInfo.z = d.z;
    _defInfo.scale = d.group.scale.y || 1;
    _defInfo.weaponLength = weaponLengths[d.def.look?.item] || 0.55;
    _defInfo.hasShield = !!d.shield && d.def.look?.item !== 'spear';

    _contactOpts.cutStyle = E.cut || 'diagonal';
    _contactOpts.side = E.side;
    if (blade && guard) {
      _pa.set(0, 0, blade === a.handR ? 0.1 : 0.72 * bladeLen);
      blade.localToWorld(_pa);
      if (d.shield) {
        _pb.set(0, 0.04, 0);
        d.shield.localToWorld(_pb);
      } else {
        _pb.set(0, 0, guard === d.handR ? 0.1 : 0.52 * _defInfo.weaponLength);
        guard.localToWorld(_pb);
      }
      _contactOpts.attackerWeaponPoint = _pa;
      _contactOpts.defenderGuardPoint = _pb;
    } else {
      _contactOpts.attackerWeaponPoint = null;
      _contactOpts.defenderGuardPoint = null;
    }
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
      const E = list[i];
      if (E.kind !== 'parry' || E.beast || E.wing) continue;
      const a = E.a,
        d = E.d;
      if (!a.built || !d.built || a.kind !== 'human' || d.kind !== 'human' || d.pose === 'dead') continue;
      const rawU = E.t / E.dur,
        weight = meleeContactWeight(rawU, MELEE_MEET, 0.13, 0.17);
      if (weight <= 0.002) {
        E.hasClash = false;
        continue;
      }

      a.chest?.updateWorldMatrix(true, false);
      d.chest?.updateWorldMatrix(true, false);
      a.armR?.updateWorldMatrix(false, true);
      a.armL?.updateWorldMatrix(false, true);
      d.armR?.updateWorldMatrix(false, true);
      d.armL?.updateWorldMatrix(false, true);

      E.hasClash = false;
      clashPoint(E, a, d, _pc);
      E.cx = _pc.x;
      E.cy = _pc.y;
      E.cz = _pc.z;
      E.hasClash = true;

      const atkBladeLen = weaponLengths[a.def.look?.item] || 0.65,
        atkNode = (E.left ? a.itemL : a.itemR) || (E.left ? a.handL : a.handR);
      guideWeaponContact(
        a,
        E.left,
        atkNode,
        0,
        0,
        atkNode === a.handR || atkNode === a.handL ? 0.08 : 0.66 * atkBladeLen,
        _pc,
        weight * 0.86,
      );

      const hasShield = !!d.shield && d.def.look?.item !== 'spear';
      if (hasShield) {
        guideWeaponContact(d, true, d.shield, 0, 0.05, 0, _pc, weight * 0.9);
      } else {
        const defBladeLen = weaponLengths[d.def.look?.item] || 0.6,
          defNode = d.itemR || d.handR;
        guideWeaponContact(d, false, defNode, 0, 0, defNode === d.handR ? 0.08 : 0.48 * defBladeLen, _pc, weight * 0.88);
      }
    }
  }

  function foeNear(a) {
    for (const id in actors) {
      const o = actors[id];
      if (o === a || !o.active || !o.inScene || o.space !== a.space || o.pose === 'dead') continue;
      if ((o.pose === 'guard' || o.pose === 'strike' || o.kind !== 'human') && Math.hypot(o.x - a.x, o.z - a.z) < FOE_NEAR) return true;
    }
    return false;
  }

  function startAttack(a, d, kind = 'parry', dur = 1.15) {
    if (!a || !d || a.pose === 'dead') return null;
    const E = {
      a,
      d,
      kind,
      t: 0,
      dur,
      hit: false,
      hitT: 0,
      hasClash: false,
      cx: 0,
      cy: 0,
      cz: 0,
      beast: a.kind !== 'human' && a.kind !== wingedKind,
      wing: a.kind === wingedKind,
      left: !!(a.hold && a.hold.both) && hash(list.length, (a.x * 7) | 0, 71) > 0.5,
      side: hash((a.z * 3) | 0, list.length, 72) > 0.5 ? 1 : -1,
      trail: null,
      cut: a.kind === 'human' ? pickCut(a, cutCounter++, hash, cutStyles) : null,
      flank: a.mount && a.kind === 'human' ? flankOf(a, d) : 0,
      guard: d.mount && d.kind === 'human' ? flankOf(d, a) : 0,
    };
    if (a.kind === 'human') a.pose = 'guard';
    if (a.kind === 'human' && !a.mount) {
      const far = Math.hypot(d.x - a.x, d.z - a.z) - strikeReach(a, d, kind, weaponLengths) - LUNGE_REACH;
      if (far > 0) E.t = -far / CHARGE;
    }
    if (d.kind === 'human' && (d.pose === 'idle' || d.pose === 'talk' || d.pose === 'point') && kind !== 'kill' && kind !== 'hit')
      d.pose = 'guard';
    if (E.beast) {
      E.fy = a.fixY;
      E.x0 = a.x;
      E.z0 = a.z;
      E.dur = Math.max(dur, 0.95);
    }
    if (E.wing) {
      a.move = null;
      E.x0 = a.x;
      E.y0 = a.y;
      E.z0 = a.z;
      E.dur = Math.max(dur, STOOP_MIN);
    }
    list.push(E);
    return E;
  }

  function updateExchanges(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const E = list[i],
        a = E.a,
        d = E.d;
      E.t += dt;
      if (E.t < 0) {
        const gap = Math.hypot(d.x - a.x, d.z - a.z) || 1,
          step = Math.min(dt * CHARGE, Math.max(0, gap - strikeReach(a, d, E.kind, weaponLengths) - LUNGE_REACH * 0.5));
        a.x += ((d.x - a.x) / gap) * step;
        a.z += ((d.z - a.z) / gap) * step;
        a.turn = Math.atan2(d.x - a.x, d.z - a.z);
        if (step <= 0) E.t = 0;
        continue;
      }
      const rawU = E.t / E.dur,
        heavy = isHeavyStrike(a),
        isHumanParry = E.kind === 'parry' && !E.beast && !E.wing && d.kind === 'human',
        u = isHumanParry ? compressHitStopPhase(rawU, E.dur, MELEE_MEET, heavy ? 0.062 : 0.052, 0.17) : rawU,
        fa = fightFx(a),
        fd = fightFx(d),
        ha = a.group.scale.y,
        hd = d.group.scale.y;
      fa.busy = fd.busy = true;
      fa.shy = fd.shy = false; // a blow struck or met is a blade's work
      const ddx = d.x - a.x,
        ddz = d.z - a.z,
        dist = Math.hypot(ddx, ddz) || 1,
        nx = ddx / dist,
        nz = ddz / dist,
        kill = E.kind === 'kill',
        wound = kill || E.kind === 'hit',
        hasShield = !!d.shield && d.def.look?.item !== 'spear';
      let off = 0;
      if (E.flank) off = sideOn(a, nx, nz, E.flank);
      else if (!E.wing) {
        a.yaw = Math.atan2(nx, nz);
        a.turn = NaN;
      }
      if (E.wing) stepWingedStoop(E, rawU, wingedKind, fightFx);
      else if (E.beast) stepBeastLeap(E, fa, rawU, dt, dist, nx, nz, ha, groundAt);
      else {
        const reach = strikeReach(a, d, E.kind, weaponLengths);
        if (rawU < MELEE_MEET && !(E.flank && a.speed > RIDE_ON)) {
          const want = dist - reach;
          if (want > 0.02) {
            const pace = Math.min(LUNGE, Math.max(3.2 * (0.4 + rawU * 1.7), want / Math.max(0.04, (MELEE_MEET - rawU) * E.dur))),
              st = Math.min(want, dt * pace);
            a.x += nx * st;
            a.z += nz * st;
          } else if (want < -0.28) {
            a.x += nx * want * dt * 4.5;
            a.z += nz * want * dt * 4.5;
          }
        } else if (u < MELEE_THRU && E.kind === 'dodge') {
          a.x += nx * dt * 0.95;
          a.z += nz * dt * 0.95;
        } else if (u > MELEE_THRU) {
          a.x -= nx * dt * 0.28;
          a.z -= nz * dt * 0.28;
        }
        const into = Math.max(BODY_GAP * Math.max(ha, hd), horseGap(a, d)) - dist;
        if (into > 0 && d.kind === 'human') {
          a.x -= nx * into;
          a.z -= nz * into;
        }
        swingBody(fa, E.cut, u, isHumanParry, E.kind === 'dodge', E.left, cuts);
        if (E.flank) fa.tw = clamp(fa.tw + off, -FLANK_TWIST, FLANK_TWIST);
        if (rawU > 0.28 && rawU < 0.64 && trails) {
          if (!E.trail) {
            E.trail = trails.acquire();
            if (E.trail) {
              E.trail.n = 0;
              E.trail.life = 0.22;
              E.trail.mesh.visible = true;
            }
          }
          const blade = (E.left ? a.itemL : a.itemR) || a.handR;
          if (E.trail && blade) {
            const L = weaponLengths[a.def.look.item] || 0.5;
            _pa.set(0, 0, 0.58 * L);
            _pb.set(0, 0, L);
            blade.localToWorld(_pa);
            blade.localToWorld(_pb);
            trails.push(E.trail, _pa, _pb);
            E.trail.life = 0.22;
          }
        }
      }
      let guardOff = 0;
      if (E.guard && d.pose !== 'dead') guardOff = sideOn(d, -nx, -nz, E.guard);
      else if (d.pose !== 'dead' && !(wound && E.hit) && d.kind !== wingedKind) {
        d.yaw = Math.atan2(-nx, -nz);
        d.turn = NaN;
      }
      const cut = E.cut || 'overhead';
      if (E.kind === 'parry' && d.kind === 'human') {
        const sinceHit = E.hit ? E.t - E.hitT : -1;
        _recoilOpts.heavy = heavy;
        _recoilOpts.hasShield = hasShield;
        sampleMeleeRecoil(_recoil, sinceHit, _recoilOpts);
        parryBody(fd, cut, u, _recoil.jolt, d.def.look?.item === 'spear', hasShield, cuts);
        fd.lean += _recoil.torsoLean * 0.25;
        fd.tw += _recoil.torsoTwist * 0.2;
        if (E.guard) fd.tw = clamp(fd.tw + guardOff, -FLANK_TWIST, FLANK_TWIST);
        if (rawU > 0.24 && rawU < MELEE_MEET && !collide(d.x + nx * 0.55, d.z + nz * 0.55, 0.35)) {
          d.x += nx * dt * GIVE_GROUND;
          d.z += nz * dt * GIVE_GROUND;
        }
        if (E.hit && _recoil.pushbackSpeed > 0 && !d.mount) {
          if (!collide(d.x + nx * 0.5, d.z + nz * 0.5, 0.35)) {
            d.x += nx * dt * _recoil.pushbackSpeed;
            d.z += nz * dt * _recoil.pushbackSpeed;
          }
        }
      } else if (E.kind === 'dodge') {
        const [across, back] = DEFAULT_DODGE_STEP[dodgeOf(cut, cuts)];
        if (rawU > 0.26 && rawU < 0.58) {
          const stepX = -nz * E.side * dt * across + nx * dt * back,
            stepZ = nx * E.side * dt * across + nz * dt * back;
          if (!collide(d.x + stepX * 3, d.z + stepZ * 3, 0.35)) {
            d.x += stepX;
            d.z += stepZ;
          }
        }
        if (d.kind === 'human') dodgeBody(fd, cut, rawU, E.side, d.def.look?.item === 'spear', cuts);
      } else if (wound && E.hit && d.pose !== 'dead' && d.kind === 'human') {
        woundBody(fd, cut, rawU, E.side, cuts);
        const drive = woundDrive(cut, cuts),
          k = rawU < 0.75 ? (E.wing ? 4 : 1) : 0;
        d.x += (nx * drive[9] - nz * E.side * drive[10]) * dt * k;
        d.z += (nz * drive[9] + nx * E.side * drive[10]) * dt * k;
      } else if (wound && E.hit && d.pose !== 'dead') {
        fd.lean = -0.4;
        fd.w = 1 - sstep(MELEE_MEET, 1, rawU);
        if (rawU < 0.75) {
          const thrown = E.wing ? 6 : 1.5;
          d.x += nx * dt * thrown;
          d.z += nz * dt * thrown;
        }
      }
      if (!E.hit && rawU >= (E.wing ? STOOP_HIT : E.beast ? 0.6 : MELEE_MEET)) {
        E.hit = true;
        E.hitT = E.t;
        const aloft = d.kind === wingedKind,
          y = aloft ? d.y : d.y + 1.22 * hd;
        clashPoint(E, a, d, _pc);
        const mx = _pc.x,
          my = _pc.y,
          mz = _pc.z;
        if (aloft) d.jolt = 1;
        addWear(a, 0.03, 0.045, 0, 0);
        addWear(d, 0.035, 0.045, 0, 0);

        if (E.kind === 'parry' && d.kind === 'human') {
          onParry?.(mx, my, mz, d, nx, nz, heavy, hasShield);
        } else if (wound || E.kind === 'parry') {
          addWear(d, 0.04, 0.03, kill ? 0.62 : 0.38, 0);
          if (!E.wing && dist < 2.6) addWear(a, 0, 0, kill ? 0.2 : 0.12, 0);
          onHit?.(d, y, nx, nz, ha, E.wing, E.beast, heavy, kill, aloft);
          if (kill) {
            const [forward, kneeHoldSeconds] = deathOf(cut, cuts);
            if (!aloft) {
              d.forward = E.cut ? forward : hash(list.length + i, (d.x * 5) | 0, 81) > 0.55;
              d.turn = Math.atan2(-nx, -nz) + (d.forward ? 1.15 : 0.5) * (E.side > 0 ? 1 : -1);
            }
            fd.down = true;
            d.move = null;
            if (d.mount) {
              d.pose = 'dead';
              fd.landing = true;
              if (E.beast) onFellMount?.(fd, d.mount, E.side);
            } else if (d.kind === 'human' && d.pose !== 'kneel' && kneeHoldSeconds > 0) {
              d.pose = 'kneel';
              fd.die = kneeHoldSeconds;
            } else {
              fd.w = 0;
              d.pose = 'dead';
              fd.landing = true;
            }
          }
        } else {
          onDodge?.(mx, my, mz, d);
        }
        if (!E.wing) onScuff?.(a.x, a.y, a.z, 0.85);
        if (E.kind !== 'dodge') {
          onFlinch?.(mx, mz, a, d);
          onAlarm?.(mx, mz);
        }
      }
      if (rawU >= 1) {
        if (kill && a.kind === 'human' && a.pose === 'guard' && !foeNear(a)) a.pose = 'idle';
        fa.w = 0;
        fa.lean = 0;
        if (!wound || d.pose === 'dead') fd.w = 0;
        if (E.beast) a.fixY = E.fy;
        list.splice(i, 1);
      }
    }
  }

  function clear() {
    for (let i = 0; i < list.length; i++) if (list[i].fy !== undefined) list[i].a.fixY = list[i].fy;
    list.length = 0;
  }

  return { list, startAttack, updateExchanges, applyMeleeContactIK, clear };
}
