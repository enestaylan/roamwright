/**
 * A sampled district, with two particle batches and a bounded set of ground pools.
 *
 * ```js
 * const house = { standing: new THREE.Mesh(geometry, material), height: 6 };
 * const sites = [{ x: 0, z: 0, y: 0, h: 6, size: 6, ignite: 0, fuel: 1 }];
 * const fire = createDistrictFire({ parent: scene, sites, plan: planDistrictFire(sites), apply: (_, state) => applyFireDamage(house, state) });
 * fire.sample(20); // twenty seconds after it broke out
 * ```
 *
 * @level place
 * @need a town that burns house by house as the wind carries the fire
 * @module
 */
import * as THREE from 'three';
import { createHash } from '../../math/numbers/random.js';
import { sampleDistrictFire } from '../../runtime/towns/district-fire.js';
import { createFirePools } from '../light/fire-pools.js';
import { createParticleEmitters } from './particle-emitters.js';
import { createParticleSystem } from './particles.js';

function source(place, site, ground) {
  const base = site.y ?? ground(place.x, place.z);
  const span = site.size ?? Math.min(site.w ?? 6, site.d ?? 6);
  return {
    x: place.x,
    z: place.z,
    base,
    span,
    height: site.h ?? 0,
    resident: true,
    type: 'smoke',
    rate: 0,
    y: base,
    size: span,
    heat: 0,
    thin: 0,
    hot: 0,
    soot: 0,
    halo: 0,
    sparks: 0.3,
    pool: {
      x: place.x,
      z: place.z,
      base,
      y: base + 2,
      r: 1,
      g: 0.25,
      b: 0.05,
      power: 6,
      on: 0,
      share: 0,
      pool: 1,
      poolR: span * 2,
      score: 0,
    },
  };
}

// Keep the nearest lit pools without sorting the street or resizing the array.
function offer(pools, count, pool, score) {
  let i = count;
  while (i > 0 && pools[i - 1].score < score) {
    if (i < pools.length) pools[i] = pools[i - 1];
    i--;
  }
  if (i < pools.length) {
    pool.score = score;
    pools[i] = pool;
  }
  return Math.min(count + 1, pools.length);
}

/**
 * Bind a plan to effects in world coordinates. Call sample(seconds, night, eyeX, eyeZ)
 * on a seek or while it returns true. Night is 0–1. With no active events, resume at
 * nextChange. setResident(index, false) drops local lighting and structure updates but
 * retains the distant plume. Sample again after streaming a cell in or out.
 * The apply callback receives a borrowed sample, never retain it. The caller owns
 * house meshes and may pass columns to createSmokeShadows in its daylight update.
 * dispose releases only this district's resources.
 * @param {object} options
 * @param {THREE.Object3D} options.parent
 * @param {object[]} options.plan From planDistrictFire.
 * @param {object[]} options.sites Same order, optional y (ground), h (eaves), size (or w and d) in metres.
 * @param {Function} [options.ground]
 * @param {Function} [options.apply]
 * @param {number} [options.maxPools]
 * @param {number} [options.seed]
 * @param {boolean} [options.direct] Draw directly to the screen.
 * @param {THREE.Texture} [options.noiseTexture] Shared particle noise, owned by caller.
 * @param {object} [options.colors] Emitter palette.
 */
export function createDistrictFire({
  parent,
  plan,
  sites,
  ground = () => 0,
  apply,
  maxPools = 16,
  seed = 1,
  direct = true,
  noiseTexture,
  colors,
}) {
  if (sites.length !== plan.length || !Number.isInteger(maxPools) || maxPools < 0) throw new RangeError('Invalid district or pool budget');
  const columns = plan.map((p, i) => source(p, sites[i], ground));
  const group = new THREE.Group();
  parent.add(group);
  // At peak the rising column pulls low air towards the burning core.
  let centerX = 0,
    centerZ = 0,
    weight = 0;
  for (const building of plan)
    if (Number.isFinite(building.start)) {
      centerX += building.x * building.charge;
      centerZ += building.z * building.charge;
      weight += building.charge;
    }
  if (weight) {
    centerX /= weight;
    centerZ /= weight;
  }
  const hash = createHash(seed);
  let index = 0,
    slot = 0,
    draw = 0,
    birth = 0,
    time = 0;
  const random = () => hash(index, slot, draw++);
  const fx = createParticleSystem({
    scene: group,
    pointScale: { value: 1 },
    elapsed: () => birth,
    random,
    noiseTexture,
    wind: [0, 0],
    sceneDepth: { uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2() }, uSoft: { value: 0 } },
    alphaOrder: 3,
    additiveOrder: 4,
  });
  const { spawn, fxU } = fx;
  const tongues = 7,
    puffs = 8;
  const sources = Math.max(1, plan.filter(p => Number.isFinite(p.start)).length);
  const flames = fx.makeParticles(sources * tongues * 2, true);
  const smoke = fx.makeParticles(sources * puffs, false);
  flames.pts.visible = smoke.pts.visible = false;
  // Reconstruct a fixed set of staggered particles at absolute ages. No catch-up
  // ticks or shared random stream, even on a cold visit in the middle of a fire.
  function put(batch) {
    const place = plan[index];
    const phase = (time - place.start) / spawn.life + hash(index, slot, -1);
    const age = (phase - Math.floor(phase)) * spawn.life;
    birth = time - age;
    if (birth < place.start) {
      // Match the writer's seed draw and optional fields, so a skipped tongue
      // never changes which sparks and halos come after it.
      draw++;
      spawn.e1 = NaN;
      spawn.e2 = spawn.e3 = 0;
      return;
    }
    const drift = batch === smoke ? 1.4 : 0.35;
    const pull = (state.heat * drift) / Math.max(24, Math.hypot(centerX - place.x, centerZ - place.z));
    spawn.vx += place.windX * drift + (centerX - place.x) * pull;
    spawn.vz += place.windZ * drift + (centerZ - place.z) * pull;
    fx.pSpawn(batch);
  }
  const emit = createParticleEmitters({ spawn, put, random, colors });
  const pools = new Array(Math.min(maxPools, sources));
  const light = createFirePools({ parent: group, most: pools.length, flicker: (s, t) => 0.92 + 0.08 * Math.sin(9 * t + s.x) });
  if (pools.length) light.build();
  const state = {};
  let nextChange = Infinity,
    parkedFrom = Infinity,
    disposed = false;

  function sample(seconds, night = 1, eyeX = 0, eyeZ = 0) {
    if (disposed || (seconds >= parkedFrom && seconds < nextChange)) return false;
    time = seconds;
    fxU.uTime.value = time;
    fxU.uSkyC.value.setScalar(1.2 - 1.12 * night);
    fxU.uSunC.value.setScalar(1.6 - 1.5 * night);
    fxU.uGndC.value.setRGB(0.4, 0.28, 0.22);
    fx.pReset(smoke);
    fx.pReset(flames);
    nextChange = Infinity;
    parkedFrom = -Infinity;
    let active = false,
      count = 0;
    for (index = 0; index < plan.length; index++) {
      const building = plan[index],
        column = columns[index];
      sampleDistrictFire(building, time, state);
      if (column.resident && apply) apply(index, state);
      column.rate = 0;
      if (building.start > time) nextChange = Math.min(nextChange, building.start);
      else if (building.cold <= time) parkedFrom = Math.max(parkedFrom, building.cold);
      if (building.collapse > time) nextChange = Math.min(nextChange, building.collapse);
      else if (building.collapse + 1 <= time) parkedFrom = Math.max(parkedFrom, building.collapse + 1);
      if (!state.active) continue;
      active = true;
      column.y = column.base + column.height * (1 - 0.62 * state.loss);
      if (state.heat > 0) {
        column.size = column.span * (0.53 + 0.23 * state.heat + 0.32 * state.flare);
        column.hot = state.heat * (0.19 + 0.17 * state.flare);
        for (slot = 0; slot < tongues; slot++) {
          draw = 0;
          emit.fire(column, flames, smoke);
        }
      }
      column.size = column.span * (0.86 + 0.72 * state.smoke);
      column.thin = state.smoke * 1.4;
      column.heat = state.glow * 0.31;
      column.rate = state.smoke * 3;
      if (state.smoke > 0)
        for (slot = tongues; slot < tongues + puffs; slot++) {
          draw = 0;
          emit.smoke(column, smoke);
        }
      if (pools.length && column.resident && state.glow > 0 && night > 0) {
        const dx = column.x - eyeX,
          dz = column.z - eyeZ;
        column.pool.on = state.glow;
        count = offer(pools, count, column.pool, state.glow / (25 + dx * dx + dz * dz));
      }
    }
    if (active) parkedFrom = Infinity;
    birth = time;
    fx.pFlush(smoke, true);
    fx.pFlush(flames, true);
    if (pools.length) {
      light.lay(pools, ground, count);
      light.shade(pools, night, time, direct);
    }
    group.visible = active;
    return active;
  }

  function setResident(i, resident) {
    columns[i].resident = resident;
    parkedFrom = Infinity;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const mesh of group.children) {
      mesh.dispose?.();
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    if (!noiseTexture) fxU.uNoise.value.dispose();
    group.clear();
  }
  return {
    sample,
    setResident,
    columns,
    dispose,
    get nextChange() {
      return nextChange;
    },
  };
}

/**
 * Apply a sample to one resident block's alternatives. The standing building
 * sinks and pitches into the exposed shell. Meshes use parcel-local origins at
 * street level with +Z out the door. Leave glass absent for unfused sites.
 * @param {object} block
 * @param {THREE.Object3D} block.standing
 * @param {THREE.Object3D} [block.after] Exposed shell, required only if planned to fall.
 * @param {THREE.Color} [block.tint] White material multiplier unique to this standing mesh.
 * @param {THREE.Object3D} [block.glass]
 * @param {number} block.height Full height including ridge.
 * @param {object} state Result of sampleDistrictFire.
 */
export function applyFireDamage(block, state) {
  const standing = block.standing;
  const loss = state.loss;
  if (block.tint) block.tint.setScalar(1 - 0.63 * state.scorch);
  if (block.after) block.after.visible = state.debris;
  if (block.glass) block.glass.visible = state.glass;
  standing.visible = loss < 1;
  standing.position.y = loss ? -loss * block.height : 0;
  standing.rotation.x = loss ? -loss * 0.22 : 0;
}
