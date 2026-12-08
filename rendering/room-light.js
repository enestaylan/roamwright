/**
 * The light of an interior built as a space of its own: baked into the vertices of its meshes when it is built
 * (`bakeInteriorLight`: how much of the sky reaches each vertex by the windows, how much of the lamps' and hearths' glow, and
 * how shut-in a corner it is), then blended afresh each frame for the hour (window light against lamp light), so a room keeps
 * its world's hour without ever being lit twice. Dust hangs in its air and shows only where the sun comes in by a window
 * (`createSunbeamMotes`), parted by whoever walks through it.
 * @module
 */

import * as THREE from 'three';
import { prepareInteriorBake } from '../math/interior-bake.js';
import { sstep } from '../math/scalar.js';
import { nextFrame } from '../runtime/frame-yield.js';
import { bakeInteriorLight, bakeInteriorLightAsync } from './interior-bake.js';
import { markStill } from './still-casters.js';
import { createSunbeamMotes } from './sunbeam-motes.js';

const defaultFrameYield = () =>
  typeof requestAnimationFrame === 'function' ? nextFrame() : new Promise(resolve => setTimeout(resolve, 0));
// Cap simultaneous off-thread bake jobs so spawning and running workers never starves the main thread or GPU process.
const DEFAULT_MAX_BAKE_WORKERS = 3;

function createStaggeredWorker(bakeWorker, maxConcurrency, yieldFrame) {
  let active = 0;
  let launched = 0;
  const queue = [];
  const next = () => {
    if (active >= maxConcurrency || !queue.length) return;
    const job = queue.shift();
    active++;
    const start = launched++ > 0 && launched <= maxConcurrency ? yieldFrame() : Promise.resolve();
    start
      .then(() => bakeWorker(job.payload, job.transfer))
      .then(job.resolve, job.reject)
      .finally(() => {
        active--;
        next();
      });
  };
  return (payload, transfer) =>
    new Promise((resolve, reject) => {
      queue.push({ payload, transfer, resolve, reject });
      next();
    });
}

const OPEN_TO_SKY = 60, // metres: a "wall" whose top stands higher than this has no roof over it (a courtyard's, a belfry's)
  DUST_MOTES = 2000, // flakes of dust in one interior's air
  LOWEST_CEILING = 2.2, // metres: no interior is baked shallower than this, whatever low things were laid out in it
  WALKER_HEIGHT = 1.7, // metres: a walker's height where none is given
  STIR_MARGIN = 1.2; // metres beyond the room's box at which a walker still parts its dust

/**
 * The defaults of a room's light: how bright the sky's light through its windows is by day and by night, how much of the sun's
 * own colour comes in with it, how strongly the lamps' and hearths' baked glow shows by day (a little, for warmth) and by night
 * (nearly all there is), how much its darkest corners are lifted, and how bright its dust shows.
 */
export const ROOM_LIGHT = Object.freeze({
  dayWindow: 1.42,
  nightWindow: 0.95,
  sunBounce: 0.72,
  dayLamp: 0.34,
  nightLamp: 0.96,
  shadowLiftScale: 1,
  moteIntensity: 1,
});

// What lifts an interior's darkest corners so they never crush to pure black: a cool breath by day, a warmer one by night.
const LIFT_DAY = new THREE.Color(0.032, 0.035, 0.04),
  LIFT_NIGHT = new THREE.Color(0.052, 0.046, 0.048);
// Reused every frame: nothing is made afresh in a frame.
const _skyTint = new THREE.Color(),
  _sunTint = new THREE.Color(),
  _moteSun = new THREE.Color(),
  _moteFrame = { time: 0, sunDir: null, sunColor: null, intensity: 0 };

/** A room's id as a whole number, so its dust can be seeded from it: the same room always gets the same motes. */
export function seedOfId(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The box a room's light is baked in (world coordinates, as its meshes are): the ground its walls enclose and the height of its
 * ceiling. A wall with no roof over it (a courtyard's, a belfry's) does not count towards it; a room without enclosing walls
 * takes the ground a visitor may walk on instead.
 * @param {object} R - A room laid out with `startRoom`, whose walls have noted where they run.
 * @param {{ ceiling: (x: number, z: number) => number, cx?: number, cz?: number, bx: number, bz: number }} def - The room's
 * ceiling over a point of its frame, and the half extents a visitor may move in round (cx, cz).
 * @returns {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number }} Metres.
 */
export function computeIndoorBounds(R, def) {
  const { O } = R;
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity,
    y1 = 3;
  for (let i = 0; i < R.wallSpans.length; i++) {
    const w = R.wallSpans[i];
    const mx = (w.a[0] + w.b[0]) * 0.5;
    const mz = (w.a[1] + w.b[1]) * 0.5;
    if (def.ceiling(mx, mz) > OPEN_TO_SKY) continue;
    if (w.a[0] < x0) x0 = w.a[0];
    if (w.b[0] < x0) x0 = w.b[0];
    if (w.a[0] > x1) x1 = w.a[0];
    if (w.b[0] > x1) x1 = w.b[0];
    if (w.a[1] < z0) z0 = w.a[1];
    if (w.b[1] < z0) z0 = w.b[1];
    if (w.a[1] > z1) z1 = w.a[1];
    if (w.b[1] > z1) z1 = w.b[1];
    if (w.y1 > y1) y1 = w.y1;
  }
  if (!(x1 > x0 && z1 > z0)) {
    const cx = def.cx ?? 0;
    const cz = def.cz ?? 0;
    x0 = cx - def.bx;
    x1 = cx + def.bx;
    z0 = cz - def.bz;
    z1 = cz + def.bz;
  }
  const midCeil = def.ceiling(0, 0);
  if (Number.isFinite(midCeil) && midCeil > y1) y1 = midCeil;
  if (R.maxTopY > y1 && R.maxTopY < OPEN_TO_SKY) y1 = R.maxTopY;
  return {
    x0: O.x + x0,
    x1: O.x + x1,
    y0: 0,
    y1: Math.max(LOWEST_CEILING, y1),
    z0: O.z + z0,
    z1: O.z + z1,
  };
}

function attachBakedMesh(geometry, material, parent, { castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  if (castShadow) markStill(mesh);
  parent.add(mesh);
  return mesh;
}

/**
 * Makes the mesh of a finished geometry with the room's light baked into its vertices, and adds it to a group. The mesh stands
 * still, so its shadow is marked to be kept rather than redrawn (`markStill`).
 * @param {THREE.BufferGeometry} geometry
 * @param {THREE.Material} material - A material patched to read the baked light (`patchInteriorMaterial`).
 * @param {THREE.Object3D} parent
 * @param {object} bakeConfig - As `bakeInteriorLight` takes it: `{ bounds, occluders, windows, lamps, releaseOnUpload }`.
 * @param {{ castShadow?: boolean, receiveShadow?: boolean, bake?: boolean }} [options] - With `bake` false the geometry is meshed
 * as it is (glass, a stain on the floor), for a set meshed part by part with only some parts lit this way.
 * @returns {THREE.Mesh}
 */
export function bakedLightMesh(geometry, material, parent, bakeConfig, { castShadow = true, receiveShadow = true, bake = true } = {}) {
  if (bake) bakeInteriorLight(geometry, bakeConfig);
  return attachBakedMesh(geometry, material, parent, { castShadow, receiveShadow });
}

/**
 * Asynchronous form of {@link bakedLightMesh}: bakes light via `bakeConfig.bakeWorker` or main-thread time-slicing
 * without holding a frame, then attaches the static mesh to `parent`.
 * @param {THREE.BufferGeometry} geometry
 * @param {THREE.Material} material
 * @param {THREE.Object3D} parent
 * @param {object} bakeConfig - As `bakeInteriorLightAsync` takes it.
 * @param {{ castShadow?: boolean, receiveShadow?: boolean, bake?: boolean }} [options]
 * @returns {Promise<THREE.Mesh>}
 */
export async function bakedLightMeshAsync(
  geometry,
  material,
  parent,
  bakeConfig,
  { castShadow = true, receiveShadow = true, bake = true } = {},
) {
  if (bake) await bakeInteriorLightAsync(geometry, bakeConfig);
  return attachBakedMesh(geometry, material, parent, { castShadow, receiveShadow });
}

/**
 * Meshes a geometry builder with the room's light baked in (`bakedLightMesh`), and lets the builder's arrays go.
 * @returns {THREE.Mesh|null} The mesh, or null for a builder with nothing in it (released all the same).
 */
export function meshWithBakedLight(gb, material, parent, bakeConfig, shadow = true) {
  if (!gb.count) {
    gb.release();
    return null;
  }
  const geometry = gb.build();
  gb.release();
  return bakedLightMesh(geometry, material, parent, bakeConfig, { castShadow: shadow });
}

/**
 * Asynchronous form of {@link meshWithBakedLight}: builds and releases `gb`, bakes its interior light without
 * holding a frame (`bakeInteriorLightAsync`), and attaches the resulting mesh to `parent`.
 * @returns {Promise<THREE.Mesh|null>}
 */
export async function meshWithBakedLightAsync(gb, material, parent, bakeConfig, shadow = true) {
  if (!gb.count) {
    gb.release();
    return null;
  }
  const geometry = gb.build();
  gb.release();
  return bakedLightMeshAsync(geometry, material, parent, bakeConfig, { castShadow: shadow });
}

/**
 * Bakes and attaches a batch of room surface builders or geometries without holding a frame.
 * Extracts geometry buffers up front, yields once so preceding room layout sits in its own frame,
 * bakes all lit surfaces in parallel when `bakeConfig.bakeWorker` is given (or time-sliced with one
 * shared packed context on the main thread), and attaches the finished meshes to `parent` in input order.
 *
 * @param {Array<{ gb?: object, geometry?: THREE.BufferGeometry, material: THREE.Material, shadow?: boolean, castShadow?: boolean, receiveShadow?: boolean, bake?: boolean, onMesh?: (mesh: THREE.Mesh) => void }>} entries
 * @param {THREE.Object3D} parent
 * @param {object} bakeConfig - Options accepted by {@link bakeInteriorLightAsync}.
 * @returns {Promise<THREE.Mesh[]>} Attached meshes in input order.
 */
export async function bakeRoomMeshesAsync(entries, parent, bakeConfig = {}) {
  const prepared = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    let geometry = entry.geometry ?? null;
    if (entry.gb) {
      if (!entry.gb.count) {
        entry.gb.release();
        continue;
      }
      geometry = entry.gb.build();
      entry.gb.release();
    }
    if (!geometry) continue;
    prepared.push({
      geometry,
      material: entry.material,
      castShadow: entry.castShadow ?? entry.shadow ?? true,
      receiveShadow: entry.receiveShadow ?? true,
      bake: entry.bake ?? true,
      onMesh: entry.onMesh,
    });
  }
  if (!prepared.length) return [];

  const yieldFrame = bakeConfig.yieldFrame ?? defaultFrameYield;
  await yieldFrame();

  const lit = prepared.filter(item => item.bake);
  if (lit.length) {
    if (typeof bakeConfig.bakeWorker === 'function') {
      const limit = Math.max(1, Math.floor(bakeConfig.maxConcurrency ?? DEFAULT_MAX_BAKE_WORKERS));
      const throttledWorker = createStaggeredWorker(bakeConfig.bakeWorker, limit, yieldFrame);
      const workerConfig = { ...bakeConfig, bakeWorker: throttledWorker, yieldFrame };
      await Promise.all(lit.map(item => bakeInteriorLightAsync(item.geometry, workerConfig)));
    } else {
      const context = bakeConfig.context ?? prepareInteriorBake(bakeConfig);
      for (let i = 0; i < lit.length; i++) {
        await bakeInteriorLightAsync(lit[i].geometry, { ...bakeConfig, context, yieldFrame });
        if (i + 1 < lit.length) await yieldFrame();
      }
    }
  }

  const meshes = [];
  for (let i = 0; i < prepared.length; i++) {
    const item = prepared[i];
    const mesh = attachBakedMesh(item.geometry, item.material, parent, item);
    item.onMesh?.(mesh);
    meshes.push(mesh);
  }
  return meshes;
}

// The same box, shrunk in from its walls, its floor and its ceiling by the given distances (metres).
function insetBounds(bounds, inset, topInset = inset) {
  return {
    x0: bounds.x0 + inset,
    x1: bounds.x1 - inset,
    y0: bounds.y0 + inset,
    y1: bounds.y1 - topInset,
    z0: bounds.z0 + inset,
    z1: bounds.z1 - inset,
  };
}

/**
 * The light of one interior as it runs: the uniforms its materials read, the dust in its air (none for a room without a window:
 * no sunbeam would show it), and the box within which walkers stir that dust.
 * @param {object} o
 * @param {string} o.id - The interior's id (`spaceId` of the runtime: whose walkers stir its dust).
 * @param {object} o.bounds - The box its light was baked in.
 * @param {object} o.uniforms - The uniforms its materials read (`createInteriorLightUniforms`).
 * @param {object[]} [o.windows] - Its windows and `occluders` as the bake took them, for the sunbeams the dust shows in.
 * @param {number} [o.seed] - The dust's seed (`seedOfId` of the room's id is a good one).
 * @param {object} [o.stirBounds] - Where walkers stir its dust (the light's box if not given).
 * @param {{ value: number }} [o.pointScale] - The page's shared point-scale uniform for the dust's sprites.
 * @param {number} [o.dayWindow] - And the rest of {@link ROOM_LIGHT}, for an interior that departs from it.
 * @returns {object} The runtime, which `updateRoomLight` takes each frame (its `motes`, if any, has `points` to add to the room's group).
 */
export function createRoomLightRuntime({
  id,
  bounds,
  uniforms,
  windows = [],
  occluders = [],
  seed = 9137,
  stirBounds = bounds,
  pointScale,
  ...tuning
}) {
  const air = insetBounds(bounds, 0.12, 0.12),
    roomy = air.x1 > air.x0 && air.z1 > air.z0;
  const motes =
    windows.length && roomy ? createSunbeamMotes({ bounds: air, windows, occluders, count: DUST_MOTES, seed, pointScale }) : null;
  return { ...ROOM_LIGHT, ...tuning, spaceId: id, bounds: stirBounds, uniforms, motes };
}

/**
 * A walker parts an interior's dust before them, if they are in or near its box.
 * @param {object} runtime - As `createRoomLightRuntime` makes it.
 * @param {number} x - Where the walker stands (world, metres; y their feet).
 * @param {number} yaw - Which way they face (radians), and `forward` and `side` their speed along and across it (m/s).
 * @param {number} [height] - Their height, metres (1.7).
 */
export function stirRoomDust(runtime, x, y, z, yaw, forward, side, height) {
  const { motes, bounds } = runtime;
  if (!motes) return;
  if (x < bounds.x0 - STIR_MARGIN || x > bounds.x1 + STIR_MARGIN || z < bounds.z0 - STIR_MARGIN || z > bounds.z1 + STIR_MARGIN) return;
  const sinY = Math.sin(yaw),
    cosY = Math.cos(yaw);
  motes.disturbAt(x, y + (height || WALKER_HEIGHT) * 0.55, z, sinY * forward + cosY * side, 0, cosY * forward - sinY * side);
}

/**
 * Each frame (and on arriving in the interior): blends the baked window light against the baked lamp light for the hour, lets
 * the lamps breathe a little as flames do, and moves the dust with the sun and with whoever is in the room.
 * @param {object} runtime - As `createRoomLightRuntime` makes it.
 * @param {number} dt - Seconds since the last frame.
 * @param {object} sky - The world's light now: `day` (0 night to 1 day), `dusk` (0 to 1), `wet` and `dust` (how much rain and
 * blown dust dim the sun, 0 to 1), `nightSky` (the light of the night sky as a share of a clear moonlit night's), `horizon` and
 * `zenith` (the sky's colours), `sunColor`, `sunDir` (a unit vector towards the sun) and `time` (the page's clock, seconds).
 * @param {(runtime: object) => void} [stir] - Called before the dust moves, for the world to part it with its walkers
 * (`stirRoomDust`, or `runtime.motes.disturbAt`).
 */
export function updateRoomLight(runtime, dt, sky, stir) {
  const { uniforms, motes, dayWindow, nightWindow, sunBounce, dayLamp, nightLamp, shadowLiftScale, moteIntensity } = runtime;
  const day = sky.day,
    nightShare = 1 - day;

  // the sky's light by the windows: the horizon's colour towards the zenith by day, a faint blue moonlight by night
  _skyTint
    .copy(sky.horizon)
    .lerp(sky.zenith, 0.38)
    .multiplyScalar(dayWindow * day);
  const moonFill = nightWindow * nightShare * sky.nightSky;
  _skyTint.r += 0.11 * moonFill;
  _skyTint.g += 0.15 * moonFill;
  _skyTint.b += 0.27 * moonFill;
  uniforms.uWindowSky.value.copy(_skyTint);

  // and the sun's own light where it falls in, gone under thick cloud, rain or dust
  _sunTint.copy(sky.sunColor).multiplyScalar(sunBounce * sstep(-0.04, 0.28, sky.sunDir.y) * (1 - 0.75 * sky.wet) * (1 - 0.55 * sky.dust));
  uniforms.uWindowSun.value.copy(_sunTint);

  // the lamps' glow breathes a little, as flames do, and is nearly all the light there is at night
  const breath = 1 + 0.032 * Math.sin(sky.time * 3.1) * Math.cos(sky.time * 1.85);
  uniforms.uLampGlow.value = (dayLamp + (nightLamp - dayLamp) * (1 - day * 0.82)) * breath;
  uniforms.uShadowLift.value.copy(LIFT_DAY).lerp(LIFT_NIGHT, nightShare).multiplyScalar(shadowLiftScale);
  uniforms.uSunDir.value.copy(sky.sunDir);

  if (!motes) return;
  stir?.(runtime);

  // the dust shows only while the sun is up enough to throw a beam in; by night its light is nothing, and it draws no gleam
  const inSun = sstep(0.01, 0.11, sky.sunDir.y) * (1 - 0.8 * sky.wet) * (1 - 0.5 * sky.dust) * moteIntensity;
  _moteSun.copy(sky.sunColor).multiplyScalar(1.35 + 0.55 * sky.dusk);
  _moteFrame.time = sky.time;
  _moteFrame.sunDir = sky.sunDir;
  _moteFrame.sunColor = _moteSun;
  _moteFrame.intensity = inSun;
  motes.update(dt, _moteFrame);
}
