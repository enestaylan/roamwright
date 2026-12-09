/**
 * Instanced arrow/javelin volley pool bound to `createVolleyState`, warming its shader
 * asynchronously before drawing and firing optional impact-dust and launch-foley callbacks
 * with zero per-frame allocations.
 * @module
 */

import * as THREE from 'three';
import { geometryView } from '../geometry/builder.js';
import { TRS } from '../geometry/primitives.js';
import { TROOP_VOLLEY_DEFAULTS, createVolleyState } from '../motion/troop-volleys.js';

const _shaftColor = new THREE.Color(0xcab58a);
const _darkShaftColor = new THREE.Color(0x9a8260);
const VOLLEY_IMPACT_DIST2 = 115 * 115;

/**
 * Builds an instanced arrow/javelin volley pool bound to `createVolleyState`.
 *
 * @param {object} config
 * @param {THREE.Object3D} config.group Parent group receiving the instanced volley mesh.
 * @param {() => THREE.Material} [config.material] Tinted material factory for volley shafts.
 * @param {(mesh: THREE.Object3D) => Promise<void>} [config.warmShaders] Async shader warmer.
 * @param {(x: number, y: number, z: number, radius: number, nearOnly?: boolean, casts?: boolean) => boolean} [config.inView] Frustum visibility check.
 * @param {{ position: { x: number, z: number } }} [config.camera] Camera for impact-dust distance gating.
 * @param {() => number} [config.getFxShare] Returns `[0, 1]` particle-effect budget share.
 * @param {((x: number, y: number, z: number, count: number, size: number, speed: number) => void)|null} [config.onDust] Optional dust puff callback.
 * @param {((x: number, y: number, z: number, count: number) => void)|null} [config.onVolley] Optional volley audio callback.
 * @param {number} [config.pool=96] Maximum simultaneous projectiles.
 * @param {number} [config.gravity=16.5] Arc gravity (m/s^2).
 * @param {number} [config.speed=24] Nominal horizontal flight speed (m/s).
 * @param {number} [config.stick=1.6] Seconds a landed shaft stays visible.
 * @param {number} [config.saddle=1.2] Mounted shooter height offset (metres).
 * @param {number} [config.unseen=-1] Hidden `home` sentinel.
 * @param {string} [config.meshName='host-volleys'] Mesh name assigned to the instanced volley pool.
 * @returns {{ mesh: THREE.InstancedMesh, reset: () => void, launch: Function, loose: Function, draw: Function }}
 */
export function createTroopVolleys({
  group,
  material = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  warmShaders = () => Promise.resolve(),
  inView = () => true,
  camera = { position: { x: 0, z: 0 } },
  getFxShare = () => 1,
  onDust = null,
  onVolley = null,
  pool = TROOP_VOLLEY_DEFAULTS.pool,
  gravity = TROOP_VOLLEY_DEFAULTS.gravity,
  speed = TROOP_VOLLEY_DEFAULTS.speed,
  stick = TROOP_VOLLEY_DEFAULTS.stick,
  saddle = 1.2,
  unseen = -1,
  meshName = 'host-volleys',
}) {
  const shaft = new THREE.CylinderGeometry(0.02, 0.026, 1.32, 4);
  const posAttr = shaft.attributes.position;
  // Orient along +Z (flight axis) with dark steel tip, weathered shaft, and pale fletching.
  shaft.rotateX(Math.PI / 2);
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const z = posAttr.getZ(i);
    if (z > 0.45) {
      colors[i * 3] = 0.25;
      colors[i * 3 + 1] = 0.27;
      colors[i * 3 + 2] = 0.3;
    } else if (z < -0.35) {
      colors[i * 3] = 0.98;
      colors[i * 3 + 1] = 0.95;
      colors[i * 3 + 2] = 0.88;
    } else {
      colors[i * 3] = 0.32;
      colors[i * 3 + 1] = 0.24;
      colors[i * 3 + 2] = 0.16;
    }
  }
  shaft.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.InstancedMesh(geometryView(shaft), material(), pool);
  mesh.name = meshName;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.count = 0;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, _shaftColor);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);

  let ready = false;
  warmShaders(mesh).then(() => (ready = true));

  const state = createVolleyState({ pool, gravity, speed, stick, saddle, unseen });
  let curGround = null,
    curCamX = 0,
    curCamZ = 0;

  function handleImpact(i, x, _y, z) {
    if ((i & 3) === 0 && getFxShare() > 0 && onDust) {
      const d2 = (x - curCamX) * (x - curCamX) + (z - curCamZ) * (z - curCamZ);
      if (d2 < VOLLEY_IMPACT_DIST2) onDust(x, curGround(x, z) + 0.08, z, 1, 0.55, 0.65);
    }
  }

  function handleDraw(i, px, py, pz, yaw, pitch, length) {
    if (!inView(px, py, pz, 1.2, false, false)) return;
    mesh.setMatrixAt(mesh.count, TRS(px, py, pz, 1, 1, length, yaw, pitch, 0)); // a quarrel is a short arrow
    mesh.setColorAt(mesh.count++, (i & 1) === 0 ? _shaftColor : _darkShaftColor);
  }

  return {
    mesh,
    reset() {
      state.reset();
      mesh.count = 0;
      mesh.visible = false;
    },
    launch(fromTroop, toTroop, spaceOrGround, t, rng) {
      if (!ready) return;
      const groundAt = typeof spaceOrGround === 'function' ? spaceOrGround : spaceOrGround.ground;
      const res = state.launch(fromTroop, toTroop, groundAt, t, rng);
      if (res.fired > 0 && onVolley) onVolley(res.x, res.y, res.z, res.fired);
    },
    /**
     * Looses one volley on command (`createVolleyState().loose`): each shooter one shaft at a target of its own, struck
     * targets told when theirs arrives. Loosed even before the shafts' shader is warm, so those struck still fall.
     */
    loose(shooters, targets, spaceOrGround, t, rng, options, onStrike) {
      const groundAt = typeof spaceOrGround === 'function' ? spaceOrGround : spaceOrGround.ground;
      const res = state.loose(shooters, targets, groundAt, t, rng, options, onStrike);
      if (res.fired > 0 && onVolley) onVolley(res.x, res.y, res.z, res.fired);
      return res.fired;
    },
    draw(t, spaceOrGround) {
      if (!ready || !state.getLiveCount()) {
        if (mesh.visible) {
          mesh.count = 0;
          mesh.visible = false;
        }
        return;
      }
      mesh.count = 0;
      curGround = typeof spaceOrGround === 'function' ? spaceOrGround : spaceOrGround.ground;
      curCamX = camera.position.x;
      curCamZ = camera.position.z;
      state.sample(t, handleImpact, handleDraw);
      mesh.visible = mesh.count > 0;
      if (mesh.count > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
