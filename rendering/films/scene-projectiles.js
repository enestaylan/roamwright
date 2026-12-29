/**
 * Pre-allocated instanced ballistic projectile pool for arrows, crossbow quarrels, and thrown
 * knives: arcs under gravity and wind, emits flight glints, shudders on impact, and remains
 * lodged in moving actors, shields, or ground with zero playback allocations.
 *
 * ```js
 * const missiles = createProjectilePool({ scene, groundAt, resolvePos: (spec, out) => out.set(...spec) });
 * missiles.launch('quarrel', [-3, 1.6, 0], [3, 1.6, 0], 0.4); // from, to, and how long it flies
 * missiles.update(dt);
 * ```
 *
 * @level world
 * @need arrows, quarrels and thrown knives that fly in a film and stick where they land
 * @module
 */

import * as THREE from 'three';
import { whiteInstanceColor } from '../../geometry/builder/instance-color.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { namedActor, placeGiven } from '../../runtime/films/scene-script.js';
import { evaluateBallisticLodge, sampleBallisticFlight, solveBallisticLodge } from '../../motion/physics/ballistic-arc.js';
import { buildArrowGeometry, buildKnifeGeometry, buildQuarrelGeometry } from '../../geometry/props/projectile-shapes.js';
import { addFigureWound } from '../materials/figure-wounds.js';
import { GRAVITY } from '../../motion/physics/free-fall.js';

/** The shafts and blades that fly, and lodge where they strike. */
export const PROJECTILE_KINDS = Object.freeze(['arrow', 'quarrel', 'knife']);

const SHUDDER_SECONDS = 0.28,
  HIDDEN_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0),
  X_AXIS = new THREE.Vector3(1, 0, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  ARCHER_ROLE = /archer|bowman/i;

/**
 * Creates a pre-allocated instanced projectile pool for arrows, quarrels, and thrown knives.
 * Slot `0` of each `InstancedMesh` stays hidden at zero scale so startup shader warm-up compiles
 * the instanced program before any shot is fired.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.scene Scene receiving the instanced projectile meshes.
 * @param {() => THREE.Material | null} [options.getMaterial] Returns the shared instanced material (defaults to vertex-coloured
 *   standard wood material).
 * @param {object} [options.shapes] Optional unit shapes table passed to projectile geometry builders.
 * @param {Record<string, object>} [options.actors] Actor map keyed by id.
 * @param {(spec: any, out: THREE.Vector3) => THREE.Vector3} [options.resolvePos] Resolves a non-actor position specification into
 *   `out`.
 * @param {(x: number, z: number) => number} [options.groundAt] Ground height sampler.
 * @param {{ x: number, z: number, speed: number }} [options.wind] Live wind vector and speed.
 * @param {(x: number, y: number, salt: number) => number} [options.hash] Deterministic `[0, 1)` hash for impact scatter.
 * @param {(pos: THREE.Vector3, dir: THREE.Vector3, dt: number) => void} [options.onGlint] Optional per-frame flight glint emitter.
 * @param {(pos: THREE.Vector3, target: object) => void} [options.onShieldHit] Called when a projectile lodges in a raised shield.
 * @param {(pos: THREE.Vector3, target: object) => void} [options.onBodyHit] Called when a projectile lodges in an actor's body (the
 *   blood of the wound it makes is already placed on the figure, `addFigureWound`).
 * @param {(pos: THREE.Vector3) => void} [options.onGroundHit] Called when a projectile strikes ground or scenery.
 * @param {number} [options.maxPerKind] Capacity per projectile kind (default `32`).
 * @param {number} [options.layer] Render layer assigned to pool meshes (default `1`).
 * @param {(mesh: THREE.InstancedMesh) => void} [options.tinted] Called with each mesh whose copies have a colour each.
 * @returns {{ ensure: () => void, launch: Function, routeShortBeam: Function, update: (dt: number) => void, clear: () => void,
 *   dispose: () => void, pools: Record<string, object> }}
 */
export function createProjectilePool({
  scene,
  getMaterial = null,
  shapes = null,
  actors = {},
  resolvePos = placeGiven,
  groundAt = () => 0,
  wind = { x: 0, z: 0, speed: 0 },
  hash = (a, b, s) => Math.abs(Math.sin(a * 12.9898 + b * 78.233 + s * 37.719)) % 1,
  onGlint = null,
  onShieldHit = null,
  onBodyHit = null,
  onGroundHit = null,
  maxPerKind = 32,
  layer = 1,
  tinted = false,
} = {}) {
  const _to = new THREE.Vector3(),
    _pos = new THREE.Vector3(),
    _dir = new THREE.Vector3(),
    _quat = new THREE.Quaternion(),
    _spin = new THREE.Quaternion(),
    _scale = new THREE.Vector3(1, 1, 1),
    _mat = new THREE.Matrix4(),
    _flightOpts = { gravity: GRAVITY, windX: 0, windZ: 0, windDrag: 0.08 };

  let poolsReady = false,
    shotCounter = 0,
    ownedMaterial = null;

  const pools = Object.fromEntries(PROJECTILE_KINDS.map(kind => [kind, { mesh: null, cursor: 1, used: 1 }]));

  const activeProjectiles = [];
  const freeRecords = [];
  for (let i = 0; i < maxPerKind * 3; i++) {
    freeRecords.push({
      kind: 'quarrel',
      slot: 1,
      fromSpec: null,
      toSpec: null,
      from: new THREE.Vector3(),
      targetOffset: new THREE.Vector3(),
      localPos: new THREE.Vector3(),
      localDir: new THREE.Vector3(0, 0, 1),
      targetActor: null,
      targetObject: null,
      delay: 0,
      elapsed: 0,
      dur: 0.25,
      gravity: GRAVITY,
      spinTurns: 0,
      launched: false,
      landed: false,
      hidden: false,
      sinceImpact: 0,
    });
  }

  function makePoolMesh(geo, material) {
    const mesh = new THREE.InstancedMesh(geo, material, maxPerKind + 1);
    if (tinted) whiteInstanceColor(mesh);
    mesh.setMatrixAt(0, HIDDEN_MATRIX);
    mesh.count = 1;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (layer != null) mesh.layers.set(layer);
    scene?.add(mesh);
    return mesh;
  }

  function ensure() {
    if (poolsReady) return;
    const material = getMaterial
      ? getMaterial()
      : (ownedMaterial ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    if (!material) return;
    poolsReady = true;
    pools.arrow.mesh = makePoolMesh(buildArrowGeometry(shapes), material);
    pools.quarrel.mesh = makePoolMesh(buildQuarrelGeometry(shapes), material);
    pools.knife.mesh = makePoolMesh(buildKnifeGeometry(shapes), material);
  }

  const actorOf = spec => namedActor(actors, spec);

  function resolveLaunchOrigin(kind, fromSpec, toPos, out) {
    const caster = actorOf(fromSpec);
    if (!caster) return resolvePos(fromSpec, out);
    if (caster.pose !== 'dead') {
      const scale = caster.group.scale.y || 1;
      if (kind === 'arrow' && caster.handL) {
        caster.handL.updateWorldMatrix(true, false);
        return caster.handL.getWorldPosition(out);
      }
      if (kind === 'quarrel' && caster.handR) {
        caster.handR.updateWorldMatrix(true, false);
        caster.handR.getWorldPosition(out);
        const dx = toPos.x - out.x,
          dz = toPos.z - out.z,
          distance = Math.hypot(dx, dz) || 1;
        out.x += (dx / distance) * 0.34 * scale;
        out.y += 0.04 * scale;
        out.z += (dz / distance) * 0.34 * scale;
        return out;
      }
      if (caster.handR) {
        caster.handR.updateWorldMatrix(true, false);
        return caster.handR.getWorldPosition(out);
      }
      const dx = toPos.x - caster.x,
        dz = toPos.z - caster.z,
        d = Math.hypot(dx, dz) || 1;
      return out.set(caster.x + (dx / d) * 0.38 * scale, caster.y + 1.34 * scale, caster.z + (dz / d) * 0.38 * scale);
    }
    return resolvePos(fromSpec, out);
  }

  function resolveImpactPoint(record, out) {
    const target = record.targetActor;
    if (target) {
      if (target.shield && target.pose === 'guard') {
        target.shield.updateWorldMatrix(true, false);
        out.copy(record.targetOffset);
        return target.shield.localToWorld(out);
      }
      const scale = target.group.scale.y || 1,
        sitting = target.pose === 'sit' || target.pose === 'sittalk',
        struckY = sitting ? 1.06 * scale : 1.32 * scale,
        toShooterX = record.from.x - target.x,
        toShooterZ = record.from.z - target.z,
        horiz = Math.hypot(toShooterX, toShooterZ) || 1,
        surfaceRadius = (sitting ? 0.11 : 0.16) * scale,
        acrossX = -toShooterZ / horiz,
        acrossZ = toShooterX / horiz;
      return out.set(
        target.x + (toShooterX / horiz) * surfaceRadius + acrossX * record.targetOffset.x * scale,
        target.y + struckY + record.targetOffset.y * scale,
        target.z + (toShooterZ / horiz) * surfaceRadius + acrossZ * record.targetOffset.x * scale,
      );
    }
    resolvePos(record.toSpec, out);
    const groundY = groundAt(out.x, out.z);
    if (out.y < groundY + 0.03) out.y = groundY + 0.03;
    return out;
  }

  function selectLodgeObject(target) {
    if (!target) return null;
    if (target.shield && target.pose === 'guard') return target.shield;
    if (target.pose === 'sit' || target.pose === 'sittalk') return target.head || target.chest || target.group;
    return target.chest || target.pelvis || target.group;
  }

  function allocateSlot(kind) {
    const pool = pools[kind];
    const slot = pool.cursor;
    pool.cursor = slot >= maxPerKind ? 1 : slot + 1;
    if (slot + 1 > pool.used) pool.used = slot + 1;
    for (let i = activeProjectiles.length - 1; i >= 0; i--) {
      const existing = activeProjectiles[i];
      if (existing.kind === kind && existing.slot === slot) {
        activeProjectiles.splice(i, 1);
        freeRecords.push(existing);
        break;
      }
    }
    return slot;
  }

  function writeProjectileMatrix(kind, slot, pos, dir, spinAngle, shudderAngle) {
    const pool = pools[kind];
    if (!pool.mesh) return;
    _quat.setFromUnitVectors(Z_AXIS, dir);
    if (spinAngle !== 0 || shudderAngle !== 0) {
      _quat.multiply(_spin.setFromAxisAngle(X_AXIS, spinAngle + shudderAngle));
    }
    pool.mesh.setMatrixAt(slot, _mat.compose(pos, _quat, _scale));
    pool.mesh.count = pool.used;
    pool.mesh.instanceMatrix.needsUpdate = true;
  }

  function launch(kind, fromSpec, toSpec, dur = 0.24, delay = 0) {
    ensure();
    const rec = freeRecords.pop();
    if (!rec) return false;
    const seed = shotCounter++;
    rec.kind = kind;
    rec.slot = allocateSlot(kind);
    rec.fromSpec = fromSpec;
    rec.toSpec = toSpec;
    rec.targetActor = actorOf(toSpec);
    rec.targetObject = null;
    rec.delay = Math.max(0, delay);
    rec.elapsed = 0;
    rec.dur = clamp(dur || 0.24, 0.12, 1.8);
    rec.launched = false;
    rec.landed = false;
    rec.hidden = false;
    rec.sinceImpact = 0;

    if (rec.targetActor?.shield && rec.targetActor.pose === 'guard') {
      rec.targetOffset.set((hash(seed, 3, 41) - 0.5) * 0.22, 0.04, (hash(seed, 7, 43) - 0.5) * 0.22);
    } else {
      rec.targetOffset.set((hash(seed, 5, 47) - 0.5) * 0.08, (hash(seed, 11, 53) - 0.5) * 0.08, 0);
    }

    if (rec.targetActor) _to.set(rec.targetActor.x, rec.targetActor.y + 1.2, rec.targetActor.z);
    else resolvePos(toSpec, _to);
    resolveLaunchOrigin(kind, fromSpec, _to, rec.from);
    resolveImpactPoint(rec, _to);

    const distance = rec.from.distanceTo(_to),
      minLoft = clamp(distance * (kind === 'arrow' ? 0.032 : kind === 'knife' ? 0.018 : 0.02), 0.04, 3.6);
    rec.gravity = Math.max(GRAVITY, (8 * minLoft) / (rec.dur * rec.dur));
    rec.spinTurns = kind === 'knife' ? Math.max(1, Math.round(distance / 5.5)) : 0;

    if (rec.delay === 0) {
      rec.launched = true;
      _flightOpts.gravity = rec.gravity;
      _flightOpts.windX = wind.x * wind.speed;
      _flightOpts.windZ = wind.z * wind.speed;
      sampleBallisticFlight(_pos, _dir, rec.from, _to, 0, rec.dur, _flightOpts);
      writeProjectileMatrix(kind, rec.slot, _pos, _dir, 0, 0);
    }
    activeProjectiles.push(rec);
    return true;
  }

  function routeShortBeam(fromSpec, toSpec, dur) {
    if (dur > 0.75) return false;
    const caster = actorOf(fromSpec);
    if (!caster) {
      return Array.isArray(fromSpec) ? launch('quarrel', fromSpec, toSpec, dur) : false;
    }
    const shoots = caster.hold?.shoots;
    if (shoots === 'arrow' || caster.pose === 'shoot' || ARCHER_ROLE.test(caster.def.role || '')) {
      return launch('arrow', fromSpec, toSpec, dur);
    }
    if (shoots === 'quarrel' || caster.pose === 'aim') {
      return launch('quarrel', fromSpec, toSpec, dur);
    }
    if (shoots === 'knife' && actorOf(toSpec)) {
      return launch('knife', fromSpec, toSpec, dur);
    }
    return false;
  }

  function onImpact(rec, impactPos, impactDir) {
    const target = rec.targetActor;
    rec.targetObject = selectLodgeObject(target);
    if (rec.targetObject) rec.targetObject.updateWorldMatrix(true, false);
    const penetration = rec.kind === 'knife' ? 0.035 : rec.targetObject === target?.shield ? 0.03 : 0.035;
    solveBallisticLodge(rec.localPos, rec.localDir, {
      worldImpact: impactPos,
      worldDirection: impactDir,
      targetMatrixWorld: rec.targetObject?.matrixWorld ?? null,
      penetrationMeters: penetration,
    });

    if (target) {
      if (rec.targetObject === target.shield) onShieldHit?.(impactPos, target);
      else {
        addFigureWound(target, impactPos.x, impactPos.y, impactPos.z);
        onBodyHit?.(impactPos, target);
      }
      return;
    }
    onGroundHit?.(impactPos);
  }

  function update(dt) {
    ensure();
    if (!activeProjectiles.length) return;
    _flightOpts.windX = wind.x * wind.speed;
    _flightOpts.windZ = wind.z * wind.speed;

    for (let i = 0; i < activeProjectiles.length; i++) {
      const rec = activeProjectiles[i];
      if (rec.delay > 0) {
        rec.delay -= dt;
        if (rec.delay > 0) continue;
        rec.elapsed = -rec.delay;
        rec.delay = 0;
        if (rec.targetActor) _to.set(rec.targetActor.x, rec.targetActor.y + 1.2, rec.targetActor.z);
        else resolvePos(rec.toSpec, _to);
        resolveLaunchOrigin(rec.kind, rec.fromSpec, _to, rec.from);
        rec.launched = true;
      } else {
        rec.elapsed += dt;
      }

      if (!rec.landed) {
        const u = clamp(rec.elapsed / rec.dur, 0, 1);
        resolveImpactPoint(rec, _to);
        _flightOpts.gravity = rec.gravity;
        sampleBallisticFlight(_pos, _dir, rec.from, _to, u, rec.dur, _flightOpts);
        const spinAngle = rec.spinTurns ? rec.spinTurns * TAU * u : 0;
        writeProjectileMatrix(rec.kind, rec.slot, _pos, _dir, spinAngle, 0);
        if (u < 1) {
          onGlint?.(_pos, _dir, dt);
          continue;
        }
        rec.landed = true;
        rec.sinceImpact = 0;
        onImpact(rec, _pos, _dir);
      } else {
        rec.sinceImpact += dt;
      }

      const tg = rec.targetActor;
      if (tg && (!tg.active || !tg.group.visible)) {
        if (!rec.hidden) {
          rec.hidden = true;
          pools[rec.kind].mesh?.setMatrixAt(rec.slot, HIDDEN_MATRIX);
          if (pools[rec.kind].mesh) pools[rec.kind].mesh.instanceMatrix.needsUpdate = true;
        }
        continue;
      }
      if (rec.hidden) rec.hidden = false;

      if (!rec.targetObject && rec.sinceImpact > SHUDDER_SECONDS) continue;
      if (rec.targetObject) rec.targetObject.updateWorldMatrix(true, false);
      evaluateBallisticLodge(_pos, _dir, rec.localPos, rec.localDir, rec.targetObject?.matrixWorld ?? null);
      const shudder = rec.sinceImpact < SHUDDER_SECONDS ? Math.exp(-rec.sinceImpact * 14) * Math.sin(rec.sinceImpact * 58) * 0.045 : 0;
      writeProjectileMatrix(rec.kind, rec.slot, _pos, _dir, 0, shudder);
    }
  }

  function clear() {
    for (let i = activeProjectiles.length - 1; i >= 0; i--) {
      freeRecords.push(activeProjectiles[i]);
    }
    activeProjectiles.length = 0;
    for (const kind in pools) {
      const pool = pools[kind];
      if (!pool.mesh) continue;
      for (let s = 1; s < pool.used; s++) pool.mesh.setMatrixAt(s, HIDDEN_MATRIX);
      pool.cursor = 1;
      pool.used = 1;
      pool.mesh.count = 1;
      pool.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    clear();
    for (const kind in pools) {
      const mesh = pools[kind].mesh;
      if (!mesh) continue;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      pools[kind].mesh = null;
    }
    if (ownedMaterial) {
      ownedMaterial.dispose();
      ownedMaterial = null;
    }
    poolsReady = false;
  }

  return { ensure, launch, routeShortBeam, update, clear, dispose, pools };
}
