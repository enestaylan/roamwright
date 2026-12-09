/**
 * Troop director rendering binding: raises scene hosts into instanced crowd batches, mounts,
 * herds, wagons, carried standards, and ballistic volley shafts, stepping formations and effects
 * each frame with zero per-frame allocations.
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../math/random.js';
import { clamp } from '../math/scalar.js';
import {
  TROOP_ARMED_KINDS,
  TROOP_DUST_DEFAULTS,
  TROOP_RANGED_NAME,
  TROOP_SADDLE,
  TROOP_SEEN_FROM,
  TROOP_TEAM,
  TROOP_UNSEEN,
  musterTroop,
  refreshTroopOpponents,
  standTroop,
  stepTroopMember,
} from '../motion/troop-director.js';
import { applyTroopCue } from '../motion/troop-cues.js';
import { TROOP_VOLLEY_DEFAULTS } from '../motion/troop-volleys.js';
import { createTroopVolleys } from './troop-volleys.js';

const _tint = new THREE.Color();

/**
 * Creates a troop director bound to a world's crowd batches, mounts, herds, wagons, standards,
 * camera, clock, visibility checks, and effect/foley hooks.
 *
 * @param {object} config
 * @param {number} [config.seed=1] World seed used to derive deterministic per-set troop and volley PRNGs.
 * @param {{ position: { x: number, z: number } }} config.camera Active camera for sight, LOD and dust range checks.
 * @param {() => number} config.getTime Returns elapsed simulation time in seconds.
 * @param {() => boolean} [config.getShadowsEnabled] Returns true when directional sun shadows are enabled.
 * @param {() => number} [config.getCrowdShare] Returns `[0, 1]` quality multiplier for visible mounted/beast counts.
 * @param {() => number} [config.getFxShare] Returns `[0, 1]` particle-effect budget share.
 * @param {(x: number, y: number, z: number, r: number, nearOnly?: boolean, casts?: boolean) => boolean} [config.inView] Frustum visibility predicate.
 * @param {(x: number, y: number, z: number, r: number) => boolean} [config.shadowCasts] Shadow-frustum inclusion predicate.
 * @param {(list: object[], tones: number[], cx: number, cz: number, near: number, kind: string, bodyId: string|undefined, spaceId: string) => object} config.addCrowd Registers a human troop into crowd batches.
 * @param {(list: object[], tones: number[], cx: number, cz: number, near: number, kind: string, bodyId: string|undefined, spaceId: string, breathe?: () => Promise<unknown>) => Promise<object>} [config.addCrowdPaced] Optional async frame-paced crowd registrar used by `raiseHostPaced`.
 * @param {(bodyId: string|undefined, troop: object) => [number, number]|null|undefined} [config.standardOf] Resolves `[fieldHex, edgeHex]` for a troop's standard.
 * @param {(mesh: THREE.Object3D) => Promise<void>} [config.warmShaders] Async shader warmer for volley meshes.
 * @param {() => THREE.Material} [config.volleyMaterial] Tinted material factory for volley shafts.
 * @param {((group: THREE.Object3D, n: number, lances: number) => object)|null} [config.makeMounts] Horse and lance instancing builder (`createTroopMounts`).
 * @param {((group: THREE.Object3D, n: number) => object)|null} [config.makeHerd] Cattle/ox instancing builder (`createTroopMounts`).
 * @param {((group: THREE.Object3D, n: number, rng: () => number) => object)|null} [config.makeWagons] Wagon instancing builder (`createTroopMounts`).
 * @param {((group: THREE.Object3D, troops: object[]) => object)|null} [config.makeStandards] Carried standard builder (`createTroopStandards`).
 * @param {Record<string, (group: THREE.Object3D, n: number) => { begin: Function, beast: Function, end: Function, ready?: Function }>} [config.beastKinds]
 *   A world's own beasts, by the name a troop's `beast` gives (a brood of war-beasts, a pack): each makes the host's
 *   instances of its kind (`createFrameBeasts`) and draws one with `beast(x, y, z, yaw, speed, travel, tint, size, casts)`.
 * @param {((x: number, y: number, z: number, puffs: number, size: number, speed: number) => void)|null} [config.onDust] Localized battle/fall dust callback.
 * @param {((x: number, y: number, z: number, count: number) => void)|null} [config.onVolley] Volley launch foley callback.
 * @param {((x: number, y: number, z: number, intensity: number) => void)|null} [config.onClash] Ongoing scrimmage battle-din foley callback.
 * @param {Set<string>} [config.armedKinds] Crowd kinds defaulting to `'ready'` stance.
 * @param {RegExp} [config.rangedPattern] Pattern identifying ranged troop names.
 * @param {number} [config.seenFrom=900] Default sight distance in metres for a raised host.
 * @param {number} [config.saddle=1.2] Mounted rider seat height in metres.
 * @param {{ ahead: number, apart: number }} [config.team] Wagon ox-team offsets in metres.
 * @param {number} [config.unseen=-1] Hidden `home` sentinel.
 * @returns {{ raiseHost: Function, cue: Function, resetHost: Function, resetAll: Function, releaseSpace: Function, hostTroop: Function, getHost: Function }}
 */
export function createTroopDirector({
  seed = 1,
  camera,
  getTime,
  getShadowsEnabled = () => true,
  getCrowdShare = () => 1,
  getFxShare = () => 1,
  inView = () => true,
  shadowCasts = () => true,
  addCrowd,
  addCrowdPaced = null,
  standardOf = (_bodyId, troop) => troop?.spec?.standard || null,
  warmShaders = () => Promise.resolve(),
  volleyMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  makeMounts = null,
  makeHerd = null,
  makeWagons = null,
  makeStandards = null,
  beastKinds = {},
  onDust = null,
  onVolley = null,
  onClash = null,
  armedKinds = TROOP_ARMED_KINDS,
  rangedPattern = TROOP_RANGED_NAME,
  seenFrom = TROOP_SEEN_FROM,
  saddle = TROOP_SADDLE,
  team = TROOP_TEAM,
  unseen = TROOP_UNSEEN,
}) {
  const hosts = new Map();
  const dustViewDist = TROOP_DUST_DEFAULTS.viewDist;
  const dustViewDist2 = dustViewDist * dustViewDist;
  const fallDustDist2 = TROOP_DUST_DEFAULTS.fallDist * TROOP_DUST_DEFAULTS.fallDist;
  const volleyViewDist2 = TROOP_VOLLEY_DEFAULTS.viewDist * TROOP_VOLLEY_DEFAULTS.viewDist;
  const clashFoleyInterval = TROOP_DUST_DEFAULTS.clashFoleyInterval;
  const standOptions = { saddle, armedKinds, unseen };
  const cueOptions = { armedKinds, unseen };

  function buildHostState(sp, setId, entries) {
    const rng = mulberry32(seed * 131 + setId.length * 17 + setId.charCodeAt(0)),
      volleyRng = mulberry32(seed * 197 + setId.length * 31 + setId.charCodeAt(0)),
      host = { troops: {}, opponentsDirty: true, spaceId: sp.id },
      troops = [],
      bodies = new Set();
    let cx = 0,
      cz = 0,
      riders = 0,
      lancers = 0,
      cattle = 0,
      wagons = 0;
    const own = {}; // how many of each of the world's own beast kinds the host holds

    for (let ei = 0; ei < entries.length; ei++) {
      const entry = entries[ei];
      const ox = entry.originX,
        oz = entry.originZ;
      cx = ox;
      cz = oz;
      for (const name in entry.troops) {
        const spec = entry.troops[name],
          face = spec.face || [spec.at[0], spec.at[1] + 1],
          hasStandard = !spec.beast && !!standardOf(spec.body, { spec }),
          mustered = musterTroop(spec, rng, { hasStandard }),
          troop = {
            name,
            spec,
            list: mustered.list,
            wide: mustered.wide,
            loose: mustered.loose,
            halfWidth: mustered.halfWidth,
            ranks: mustered.ranks,
            files: mustered.files,
            rankNorms: mustered.rankNorms,
            edgeNorms: mustered.edgeNorms,
            ranged: rangedPattern.test(name),
            at: { x: ox + spec.at[0], z: oz + spec.at[1] },
            yaw: Math.atan2(face[0] - spec.at[0], face[1] - spec.at[1]),
            facing: 0,
            cx: 0,
            cz: 0,
            busy: false,
            fighting: false,
            visible: !spec.hide,
            engageDepth: 0,
            volleyTarget: null,
            nextVolleyAt: 0,
            nextDustAt: 0,
            dustCursor: 0,
            phase: rng() * 6.28,
          };
        host.troops[name] = troop;
        troops.push(troop);
        if (!spec.beast && spec.body) bodies.add(spec.body);
        if (spec.mounted || spec.beast === 'horse') riders += spec.n;
        if (spec.lance) lancers += spec.n;
        if (spec.beast === 'cattle') cattle += spec.n;
        if (beastKinds[spec.beast]) own[spec.beast] = (own[spec.beast] || 0) + spec.n;
        if (spec.beast === 'wagon') {
          wagons += spec.n;
          cattle += spec.n * 2;
        }
      }
    }
    return { rng, volleyRng, host, troops, bodies, cx, cz, riders, lancers, cattle, wagons, own };
  }

  function standOneTroop(troop, sp, cx, cz, near) {
    standTroop(troop, standOptions);
    if (!troop.spec.beast) {
      addCrowd(troop.list, troop.spec.tones, cx, cz, near, troop.spec.kind, troop.spec.body, sp.id);
    } else {
      for (let j = 0; j < troop.list.length; j++) {
        troop.list[j].c1 = _tint.setHex(troop.spec.tones[troop.list[j].coat % troop.spec.tones.length]).clone();
      }
    }
  }

  function raiseHost(sp, setId, entries, near = seenFrom) {
    const state = buildHostState(sp, setId, entries);
    const { rng, troops, cx, cz, riders, lancers, cattle, wagons } = state;
    for (let i = 0; i < troops.length; i++) standOneTroop(troops[i], sp, cx, cz, near);
    const group = new THREE.Group();
    sp.group.add(group);
    const mounts = riders && makeMounts ? makeMounts(group, riders, lancers) : null,
      herd = cattle && makeHerd ? makeHerd(group, cattle) : null,
      train = wagons && makeWagons ? makeWagons(group, wagons, rng) : null,
      standards = makeStandards ? makeStandards(group, troops) : null,
      kinds = {};
    for (const kind in state.own) kinds[kind] = beastKinds[kind](group, state.own[kind]);
    return finishHost(sp, setId, near, state, group, mounts, herd, train, standards, kinds);
  }

  /**
   * Async, frame-paced counterpart to `raiseHost` that yields via `breathe` between troop registrations
   * and mount/herd/wagon/standard builds so large hosts never hold a frame during lazy set raises.
   * Preserves identical RNG consumption and output geometry as `raiseHost`.
   */
  async function standOneTroopPaced(troop, sp, cx, cz, near, breathe) {
    standTroop(troop, standOptions);
    await breathe();
    if (!troop.spec.beast) {
      if (addCrowdPaced) await addCrowdPaced(troop.list, troop.spec.tones, cx, cz, near, troop.spec.kind, troop.spec.body, sp.id, breathe);
      else addCrowd(troop.list, troop.spec.tones, cx, cz, near, troop.spec.kind, troop.spec.body, sp.id);
    } else {
      for (let j = 0; j < troop.list.length; j++) {
        troop.list[j].c1 = _tint.setHex(troop.spec.tones[troop.list[j].coat % troop.spec.tones.length]).clone();
      }
    }
  }

  async function raiseHostPaced(sp, setId, entries, near = seenFrom, breathe = async () => {}) {
    const state = buildHostState(sp, setId, entries);
    await breathe();
    const { rng, troops, cx, cz, riders, lancers, cattle, wagons } = state;
    for (let i = 0; i < troops.length; i++) {
      await standOneTroopPaced(troops[i], sp, cx, cz, near, breathe);
      await breathe();
    }
    const group = new THREE.Group();
    const mounts = riders && makeMounts ? makeMounts(group, riders, lancers) : null;
    if (mounts) await breathe();
    const herd = cattle && makeHerd ? makeHerd(group, cattle) : null;
    if (herd) await breathe();
    const train = wagons && makeWagons ? makeWagons(group, wagons, rng) : null;
    if (train) await breathe();
    const standards = makeStandards ? makeStandards(group, troops) : null;
    await breathe();
    const kinds = {};
    for (const kind in state.own) {
      kinds[kind] = beastKinds[kind](group, state.own[kind]);
      await breathe();
    }
    sp.group.add(group);
    await breathe();
    return finishHost(sp, setId, near, state, group, mounts, herd, train, standards, kinds);
  }

  function finishHost(sp, setId, near, state, group, mounts, herd, train, standards, kinds) {
    const { volleyRng, host, troops, bodies, cx, cz } = state,
      ownKinds = Object.values(kinds);
    const volleys =
        bodies.size >= 2
          ? createTroopVolleys({
              group,
              material: volleyMaterial,
              warmShaders,
              inView,
              camera,
              getFxShare,
              onDust,
              onVolley,
              saddle,
              unseen,
            })
          : null,
      // Hold mounted riders unseen until their horses' shaders compile so nobody floats in midair.
      heldBack = mounts ? troops.flatMap(troop => (troop.spec.mounted ? troop.list.filter(g => g.home === undefined) : [])) : [];
    for (let i = 0; i < heldBack.length; i++) heldBack[i].home = unseen;

    hosts.set(setId, host);
    host.reset = () => {
      for (let i = 0; i < troops.length; i++) standTroop(troops[i], standOptions);
      volleys?.reset();
      host.opponentsDirty = true;
    };
    // A volley loosed on command (`[s, 'cue', set, 'loose', shooters, targets, options]`): each shooting troop's members one
    // shaft each at members of the target troops, who fall as their shafts arrive unless `options.kill` is false.
    const looseTargets = [],
      strike = (member, at) => {
        member.fallAt = at;
      };
    host.loose = (step, t) => {
      if (!volleys) return;
      const shooting = Array.isArray(step[4]) ? step[4] : [step[4]],
        into = Array.isArray(step[5]) ? step[5] : [step[5]],
        options = step[6] || {};
      looseTargets.length = 0;
      for (let i = 0; i < into.length; i++) {
        const target = host.troops[into[i]];
        if (target?.visible) for (let k = 0; k < target.list.length; k++) looseTargets.push(target.list[k]);
      }
      for (let i = 0; i < shooting.length; i++) {
        const troop = host.troops[shooting[i]];
        if (troop?.visible) volleys.loose(troop.list, looseTargets, sp, t, volleyRng, options, options.kill === false ? null : strike);
      }
      for (let i = 0; i < into.length; i++) if (host.troops[into[i]]) host.troops[into[i]].busy = true;
      host.opponentsDirty = true;
    };

    let wasSeen = false,
      nextClashFoleyAt = 0,
      frameNearCamera = false;

    function handleFallLand(x, z) {
      if (frameNearCamera && getFxShare() > 0 && onDust) {
        const dx = x - camera.position.x,
          dz = z - camera.position.z;
        if (dx * dx + dz * dz < fallDustDist2) onDust(x, sp.ground(x, z) + 0.1, z, 2, 0.75, 0.7);
      }
    }

    return dt => {
      const t = getTime(),
        camX = camera.position.x,
        camZ = camera.position.z,
        seen = Math.hypot(camX - cx, camZ - cz) < near;
      if (!seen && !wasSeen) return;
      wasSeen = seen;
      if (heldBack.length && mounts.ready()) {
        for (let i = 0; i < heldBack.length; i++)
          if (heldBack[i].home === unseen) {
            heldBack[i].home = undefined;
            heldBack[i].out = -1;
          }
        heldBack.length = 0;
      }
      if (host.opponentsDirty) {
        refreshTroopOpponents(troops);
        host.opponentsDirty = false;
      }
      mounts?.begin();
      herd?.begin();
      train?.begin();
      for (let k = 0; k < ownKinds.length; k++) ownKinds[k].begin();
      let clashX = 0,
        clashZ = 0,
        clashWeight = 0;
      frameNearCamera = Math.hypot(camX - cx, camZ - cz) < dustViewDist + 140;
      const shadowsOn = getShadowsEnabled(),
        fxShare = getFxShare(),
        crowdShare = getCrowdShare();

      for (let ti = 0; ti < troops.length; ti++) {
        const troop = troops[ti],
          { spec, list } = troop;
        let speedSum = 0,
          movingCount = 0;
        if (troop.busy) {
          let busy = false;
          const engageDepth = troop.engageDepth;
          for (let i = 0; i < list.length; i++) {
            const g = list[i];
            if (stepTroopMember(g, t, dt, engageDepth, handleFallLand)) busy = true;
            if (g.speed > 0.5 && !g.fall) {
              speedSum += g.speed;
              movingCount++;
            }
          }
          troop.busy = busy;
          if (troop.fighting) {
            clashX += troop.cx * list.length;
            clashZ += troop.cz * list.length;
            clashWeight += list.length;
          }
        }
        // Localized kicked-up battle dust under charging mounts, rushing infantry, and active scrimmage lines.
        if (seen && fxShare > 0 && onDust && troop.visible && t >= troop.nextDustAt) {
          const avgSpeed = movingCount > 0 ? speedSum / movingCount : 0;
          const dusty = troop.fighting || (spec.mounted && avgSpeed > 2.4) || avgSpeed > 2.1;
          if (dusty) {
            troop.nextDustAt = t + (spec.mounted ? 0.14 : 0.18) + (ti % 3) * 0.03;
            const span = troop.fighting ? Math.min(list.length, troop.wide * 2) : list.length;
            if (span > 0) {
              troop.dustCursor = (troop.dustCursor + 7) % span;
              const g = list[troop.dustCursor];
              if (g && !g.fall && g.home !== unseen) {
                const dx = g.ax - camX,
                  dz = g.az - camZ;
                if (dx * dx + dz * dz < dustViewDist2) {
                  const y = sp.ground(g.ax, g.az);
                  if (inView(g.ax, y + 1, g.az, 3, false, false)) {
                    const puffs = spec.mounted ? 4 : 3,
                      puffSize = spec.mounted ? 2.5 : troop.fighting ? 2.1 : 1.75,
                      puffSpeed = spec.mounted ? 1.85 : 1.35;
                    onDust(g.ax, y + 0.16, g.az, puffs, puffSize, puffSpeed);
                  }
                }
              }
            }
          }
        }
        // Procedural arrow/javelin volleys arcing between opposing ranks or skirmishers.
        if (seen && volleys && troop.volleyTarget && troop.visible && t >= troop.nextVolleyAt) {
          const dx = troop.cx - camX,
            dz = troop.cz - camZ;
          if (dx * dx + dz * dz < volleyViewDist2) {
            volleys.launch(troop, troop.volleyTarget, sp, t, volleyRng);
          }
          troop.nextVolleyAt = t + (troop.ranged ? 1.35 : 1.9) + volleyRng() * 1.1;
        }
        if (!seen || !(spec.mounted || spec.beast)) continue;
        const count = Math.ceil(list.length * crowdShare);
        for (let i = 0; i < count; i++) {
          const g = list[i];
          if (g.home === unseen) continue;
          if (g.ax !== g.hgx || g.az !== g.hgz) {
            g.hgx = g.ax;
            g.hgz = g.az;
            g.hy = sp.ground(g.ax, g.az);
          }
          const y = g.hy,
            casts = shadowsOn && shadowCasts(g.ax, y + 1, g.az, 2.6);
          if (!inView(g.ax, y + 1, g.az, 2.6, false, casts)) continue;
          const own = kinds[spec.beast];
          if (own) own.beast(g.ax, y, g.az, g.yaw, g.speed, g.travel, g.c1, g.s, casts);
          else if (spec.beast === 'cattle') herd?.beast(g.ax, y, g.az, g.yaw, g.speed, g.travel, g.c1, g.s, casts);
          else if (spec.beast === 'wagon') {
            const fx = Math.sin(g.yaw),
              fz = Math.cos(g.yaw);
            train?.wagon(g.ax, y, g.az, g.yaw, g.travel, casts);
            for (let side = -1; side <= 1; side += 2) {
              const ox = g.ax + fx * team.ahead + fz * team.apart * side,
                oz = g.az + fz * team.ahead - fx * team.apart * side;
              herd?.beast(ox, sp.ground(ox, oz), oz, g.yaw, g.speed, g.travel + side * 0.3, g.c1, 1, casts);
            }
          } else if (mounts) {
            mounts.horse(g.ax, y, g.az, g.yaw, g.speed, g.travel + g.ph, g.coat, g.s, g.fall || 0, casts);
            if (spec.mounted) {
              g.lift = saddle * (1 - 0.8 * Math.abs(g.fall || 0)) + mounts.seat.rise;
              g.rock = mounts.seat.lean;
            }
            if (spec.lance && !g.fall) mounts.lance(g.ax, y + g.lift, g.az, g.yaw, g.speed, casts);
          }
        }
      }
      if (seen && clashWeight > 0 && t >= nextClashFoleyAt) {
        nextClashFoleyAt = t + clashFoleyInterval;
        if (onClash) {
          const mx = clashX / clashWeight,
            mz = clashZ / clashWeight;
          onClash(mx, sp.ground(mx, mz) + 1.4, mz, clamp(clashWeight / 160, 0.25, 1));
        }
      }
      mounts?.end();
      herd?.end();
      train?.end();
      for (let k = 0; k < ownKinds.length; k++) ownKinds[k].end();
      if (seen) {
        standards?.draw(sp);
        volleys?.draw(t, sp);
      }
    };
  }

  // A scene's cue to a host's troops (motion/troop-cues.js); a volley loosed on command needs the host's shafts, so it is
  // loosed here.
  function cue(setId, step, anchor) {
    const host = hosts.get(setId);
    if (!host) return;
    if (step[3] === 'loose') host.loose(step, getTime());
    else applyTroopCue(host, step, anchor, getTime(), cueOptions);
  }

  function resetHost(setId) {
    hosts.get(setId)?.reset();
  }

  function resetAll() {
    for (const host of hosts.values()) host.reset();
  }

  // The space disposes the host's meshes; its troop and mount records must not stay reachable here after that.
  function releaseSpace(spaceId) {
    for (const [setId, host] of hosts) if (host.spaceId === spaceId) hosts.delete(setId);
  }

  const hostTroop = (setId, name) => hosts.get(setId)?.troops[name]?.list;
  const getHost = setId => hosts.get(setId) ?? null;

  return { raiseHost, raiseHostPaced, cue, resetHost, resetAll, releaseSpace, hostTroop, getHost };
}
