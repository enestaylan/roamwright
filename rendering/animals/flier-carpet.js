/**
 * Multi-LOD instanced carpet swarms (flowing tides of rats, ants, snakes, spiders or other small ground creatures) and
 * stepped stride casting for quadruped swarm creatures so sets raised live never hold a frame.
 *
 * ```js
 * const rat = new THREE.BoxGeometry(0.05, 0.05, 0.2);
 * const rats = createCarpetSwarm({ parent: scene, count: 300, geometry: rat, material, camera });
 * rats.flow(seconds, 0, 0, 0.4, groundAt); // where the swarm's head is, and which way it goes
 * ```
 *
 * @level place
 * @need rats that pour over the ground like a carpet
 * @module
 */

import * as THREE from 'three';
import { canineWork } from '../../geometry/animals/canine-body.js';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { gathered } from '../../geometry/land/grid-gather.js';
import { castBeast } from '../../motion/animals/animal-bearing.js';
import { caninePose } from '../../motion/animals/animal-canine-bearing.js';
import { createCarpetFlight } from '../../motion/animals/flier-carpet-flight.js';
import { buildCanine } from './animal-canine-figure.js';
import { markSharedGeometry } from '../gpu/dispose-meshes.js';
import { createEyeOrigin } from '../batches/eye-origin.js';

/**
 * Default distance LOD levels for a cast quadruped carpet swarm: full skin close up (casting shadows), then progressively
 * grid-gathered meshes further off.
 */
export const CARPET_LEVELS = Object.freeze([
  { from: 0, grid: 0, shadow: true, fine: true },
  { from: 2.5, grid: 0, shadow: true },
  { from: 5, grid: 0.22, shadow: false },
  { from: 9, grid: 0.34, shadow: false },
]);

const STEPS_A_TURN = 60; // of the gallop between two turns of the work: about 2 ms

// The detail the near body is shaped at for `levels`: the finest where one of them is drawn finely.
const bodyDetail = levels => (levels.some(l => l.fine) ? 2 : 0);

/**
 * Generator that bakes a canine/rodent gallop into `moments` still geometries across `levels` LOD grids, yielding after each
 * heavy step (settling, timing, each stride moment, each LOD gather) so callers can give frames back between steps.
 * Stepped or run synchronously, it produces the exact same geometries and stride length.
 *
 * @param {object} options
 * @param {object} options.look Canine/rodent look passed to `canineWork` and `buildCanine`.
 * @param {THREE.Material} options.material Material bound to the temporary rigged mesh during casting.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.options] Animal kit options.
 * @param {number} [options.moments=6] Number of stride phases to bake.
 * @param {number} [options.run=2.3] Gallop speed in leg lengths per second.
 * @param {number} [options.step=1/240] Simulation timestep in seconds.
 * @param {number} [options.settle=720] Simulation steps per settling / timing pass.
 * @param {number} [options.seed=0.37] Actor phase seed.
 * @param {Array<{ from: number, grid: number, shadow: boolean, fine?: boolean }>} [options.levels=CARPET_LEVELS] LOD grid specs.
 * @param {object[] | null} [options.bodies] The animal's two bodies already shaped, as `canineWork` gives them; shaped here if not.
 * @returns {Generator<void, { levels: THREE.BufferGeometry[][], stride: number }, void>}
 */
export function* canineStrideSteps({
  look,
  material,
  options = NO_ANIMAL_OPTIONS,
  moments = 6,
  run = 2.3,
  step = 1 / 240,
  settle = 720,
  seed = 0.37,
  levels = CARPET_LEVELS,
  bodies = null,
}) {
  const hasFine = levels.some(l => l.fine),
    rigSet = buildCanine(look, material, options, bodies ?? (yield* canineWork(look, bodyDetail(levels), options))),
    rig = rigSet.rig,
    bodyFar = rigSet.lo,
    bodyNear = hasFine ? rigSet.hi : bodyFar,
    actor = { rig, pose: 'idle', seed, x: 0, y: 0, z: 0, yaw: 0, group: rigSet.group, fixY: 0, cur: null },
    speed = run * rig.leg * rigSet.group.scale.y,
    framesFar = [],
    framesNear = [];
  rig.ph = seed;
  let t = 0,
    turned = 0;

  const advance = () => {
    const phase = rig.ph;
    actor.z += speed * step;
    t += step;
    rigSet.group.position.z = actor.z;
    caninePose(actor, step, t, null);
    rigSet.group.updateMatrixWorld(true);
    turned += (rig.ph - phase + 1) % 1;
  };

  // runs on for `steps` steps, or until `there`, a frame's share at a time
  function* runOn(steps, there = () => false) {
    for (let i = 0; i < steps && !there(); i++) {
      advance();
      if (i % STEPS_A_TURN === STEPS_A_TURN - 1) yield;
    }
  }

  yield* runOn(settle);
  yield;
  turned = 0;
  yield* runOn(settle);
  yield;
  const stride = (speed * settle * step) / turned;

  for (let k = 0; k < moments; k++) {
    const ahead = () => (rig.ph - k / moments + 1.5) % 1 >= 0.5;
    yield* runOn(2400, () => !ahead());
    yield* runOn(2400, ahead);
    yield;
    framesFar.push(castBeast({ mesh: bodyFar, far: bodyFar.geometry }));
    yield;
    if (hasFine) framesNear.push(castBeast({ mesh: bodyNear, far: bodyNear.geometry }));
    yield;
  }

  const bakedLevels = [];
  for (const level of levels) {
    const src = level.fine ? framesNear : framesFar;
    if (!level.grid) {
      bakedLevels.push(src);
      continue;
    }
    const thinned = [];
    for (const f of src) {
      thinned.push(gathered(f, level.grid));
      yield;
    }
    bakedLevels.push(thinned);
  }
  return { levels: bakedLevels, stride: stride / rigSet.group.scale.y };
}

/**
 * Creates a cached, lazily-baked quadruped stride cast supporting both synchronous `get()` and frame-yielding
 * `inTurns(breathe)` (sharing one in-flight promise so concurrent sets never bake twice).
 *
 * @param {object} config Options forwarded to {@link canineStrideSteps} (`material` may be a getter function).
 * @param {(look: object, detail: number) => Promise<object[]>} [config.shapeBodies] Shapes the animal's two bodies off the page, as
 *   `canineWork(look, detail)` gives them: `inTurns` waits for it, and only runs and bakes on the page.
 * @returns {{ get: () => { levels: THREE.BufferGeometry[][], stride: number }, inTurns: (breathe: () => Promise<void>) => Promise<void> }}
 */
export function createCanineStrideCast(config) {
  let cached = null,
    casting = null;
  const resolveConfig = () => (typeof config.material === 'function' ? { ...config, material: config.material() } : config);
  const keepCast = cast => {
    for (const row of cast.levels) for (const geo of row) markSharedGeometry(geo);
    return (cached = cast);
  };

  function get() {
    if (cached) return cached;
    const steps = canineStrideSteps(resolveConfig());
    for (;;) {
      const { value, done } = steps.next();
      if (done) return keepCast(value);
    }
  }

  async function inTurns(breathe) {
    if (cached) return;
    if (casting) return casting;
    casting = (async () => {
      const { look, levels = CARPET_LEVELS } = config,
        bodies = (await config.shapeBodies?.(look, bodyDetail(levels))) ?? null,
        steps = canineStrideSteps({ ...resolveConfig(), bodies });
      await breathe();
      for (;;) {
        const { value, done } = steps.next();
        if (done) {
          keepCast(value);
          return;
        }
        await breathe();
      }
    })();
    await casting;
  }

  return { get, inTurns };
}

/**
 * The material of a swarm's coats: plain vertex colours, brighter or with a floor under them where deep shade would swallow small beasts.
 *
 * @param {object} [options]
 * @param {number} [options.tint=0xffffff] What their colours are multiplied by, sRGB hex.
 * @param {number} [options.bright=1] And how many times.
 * @param {number} [options.floor=0] The least they show in the dark, sRGB hex.
 * @returns {THREE.MeshLambertMaterial}
 */
export const swarmCoat = ({ tint = 0xffffff, bright = 1, floor = 0 } = {}) =>
  new THREE.MeshLambertMaterial({ vertexColors: true, emissive: floor, color: new THREE.Color(tint).multiplyScalar(bright) });

/**
 * Builds a flowing carpet swarm of `count` creatures backed by one `InstancedMesh` per `(LOD level, stride moment)` inside a
 * hidden `THREE.Group`. Supports both animated multi-LOD stride casts (`run`) and single static creature geometries
 * (`geometry`). Zero per-frame allocations inside `flow`.
 *
 * @param {object} options
 * @param {THREE.Object3D | null} [options.parent=null] Optional parent group to attach the swarm group to.
 * @param {number} options.count Number of creatures in the swarm.
 * @param {{ levels: THREE.BufferGeometry[][], stride: number } | null} [options.run=null] Baked stride levels and stride length.
 * @param {THREE.BufferGeometry | null} [options.geometry=null] Single static geometry (overrides `run` when supplied).
 * @param {THREE.Material} options.material Instanced material shared across all level/moment meshes.
 * @param {{ position: { x: number, y: number, z: number } }} options.camera Camera used to choose each creature's LOD level, and by which the meshes stand.
 * @param {number} [options.size=1] Uniform scale of each creature.
 * @param {number} [options.spread=1] Scales carpet length, width, and creature speed through the carpet.
 * @param {Array<{ from: number, shadow: boolean }>} [options.levels=CARPET_LEVELS] LOD thresholds and shadow flags.
 * @param {(a: number, b: number, salt: number) => number} [options.hash] Deterministic `[0, 1)` 2D hash function.
 * @param {number} [options.length] Base carpet length in metres.
 * @param {number} [options.width] Base carpet width in metres.
 * @param {number} [options.behind] Share of carpet length trailing a lead.
 * @param {[number, number]} [options.pace] Running speed `[base, range]` in metres per second.
 * @param {number} [options.mill] Pace share when the lead stands still.
 * @param {number} [options.swerve] Lateral weave amplitude in metres.
 * @param {number} [options.climbing] Share of climbing creatures.
 * @param {number} [options.climb] Climb lift in metres.
 * @param {boolean | null} [options.castShadow=null] Optional shadow-casting override across all LOD levels (null uses `levels[k].shadow`).
 * @returns {{ mesh: THREE.Group, flow: (t: number, x0: number, z0: number, yaw: number, ground: (x: number, z: number) => number, speed?: number | null) => void, update: Function }}
 */
export function createCarpetSwarm({
  parent = null,
  count,
  run = null,
  geometry = null,
  material,
  camera,
  size = 1,
  spread = 1,
  levels = CARPET_LEVELS,
  hash,
  length,
  width,
  behind,
  pace,
  mill,
  swerve,
  climbing,
  climb,
  castShadow = null,
}) {
  const activeRun = geometry ? { levels: [[geometry]], stride: 1 } : run,
    mesh = new THREE.Group(),
    meshes = activeRun.levels.map((frames, k) =>
      frames.map(geo => {
        const made = new THREE.InstancedMesh(geo, material, count);
        made.frustumCulled = false;
        made.castShadow = castShadow !== null ? castShadow : (levels[k]?.shadow ?? false);
        made.visible = false;
        made.count = 0;
        made.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        made.userData.mirrorBounds = new THREE.Sphere(new THREE.Vector3(), -1);
        mesh.add(made);
        return made;
      }),
    ),
    moments = meshes[0].length,
    reach = meshes.map((_, k) => levels[k]?.from ?? 0),
    matrices = meshes.map(row => row.map(m => m.instanceMatrix.array)),
    counts = meshes.map(() => new Int32Array(moments)),
    all = meshes.flat(),
    origin = createEyeOrigin(), // each creature is put down from by the camera
    boundRadius = Math.hypot((length ?? 14) * spread, (width ?? 7) * spread) * 0.75 + 2,
    flight = createCarpetFlight({
      count,
      spread,
      size,
      stride: activeRun.stride,
      moments,
      reach,
      ...(hash ? { hash } : {}),
      ...(length !== undefined ? { length } : {}),
      ...(width !== undefined ? { width } : {}),
      ...(behind !== undefined ? { behind } : {}),
      ...(pace !== undefined ? { pace } : {}),
      ...(mill !== undefined ? { mill } : {}),
      ...(swerve !== undefined ? { swerve } : {}),
      ...(climbing !== undefined ? { climbing } : {}),
      ...(climb !== undefined ? { climb } : {}),
    });

  mesh.visible = false;
  if (parent) parent.add(mesh);

  function flow(t, x0, z0, yaw, ground, speed = null) {
    origin.stand(mesh, camera.position, all);
    flight.place(t, x0, z0, yaw, ground, origin.eye.x, origin.eye.z, matrices, counts, speed, origin.base);
    const cy = ground(x0, z0) + 1;
    for (let l = 0; l < meshes.length; l++) {
      const row = meshes[l],
        count = counts[l];
      for (let k = 0; k < moments; k++) {
        const mesh = row[k],
          n = count[k];
        mesh.count = n;
        mesh.visible = n > 0;
        const bounds = mesh.userData.mirrorBounds;
        if (n > 0) {
          bounds.center.set(x0, cy, z0);
          bounds.radius = boundRadius;
          mesh.instanceMatrix.clearUpdateRanges();
          mesh.instanceMatrix.addUpdateRange(0, n * 16);
          mesh.instanceMatrix.needsUpdate = true;
        } else {
          bounds.radius = -1;
        }
      }
    }
  }

  return { mesh, flow, update: flow };
}
