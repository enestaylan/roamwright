/**
 * High-level crowd system facade wiring figure assembly, instanced crowd batches, pose texture,
 * herd skins and rendering, street beasts, frustum visibility, alarms, and per-frame updating
 * from one call.
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { farCrowdFigure } from '../geometry/crowd-far.js';
import { createCrowdLookBuilder } from '../geometry/crowd-look.js';
import { createFigureBuilder } from '../geometry/figure-body.js';
import { createCrowdAlarms } from '../motion/crowd-alarms.js';
import { createStreetBeasts } from '../motion/crowd-beasts.js';
import { createCrowdPoser } from '../motion/crowd-pose.js';
import { createCrowdBatches } from './crowd-batches.js';
import { createHerdRenderer, createHerdSkins } from './crowd-herd.js';
import { createCrowdUpdater, registerCrowd } from './crowd-update.js';
import { createCrowdVisibility } from './crowd-visibility.js';
import { createFigureAssembler } from './figure-skeleton.js';

/**
 * Wires figure builders, instanced crowd batches, pose texture, herd skins, ambient street beasts,
 * frustum/shadow visibility, alarms, and the per-frame crowd updater from one call.
 *
 * When `getTime` and `getLightDir` are supplied, the updater is created immediately and available
 * through `updater`, `updateCrowds()`, and `orderLooksAround()`. Callers that create lights later
 * may call `createUpdater({ getTime, getFrame, getLightDir, ... })` afterward.
 *
 * @param {object} config
 * @param {THREE.Object3D} config.scene Scene or world group receiving instanced crowd and herd meshes.
 * @param {THREE.PerspectiveCamera} config.camera Active camera for frustum culling and LOD promotion.
 * @param {THREE.WebGLRenderer|null} [config.renderer=null] Optional renderer for shadow-map checks.
 * @param {(x: number, z: number) => number} [config.groundAt] Ground height sampler (metres); defaults to flat `0`.
 * @param {{ worldSpace: object, steer?: Function }|null} [config.spaceKit=null] Optional space kit from `createSpaces` supplying `worldSpace` and `steer`.
 * @param {object|null} [config.space=null] Optional active space record (`{ id, ground }`); defaults to `spaceKit.worldSpace` or `{ id: 'world', ground: groundAt }`.
 * @param {() => object} [config.getSpace] Returns the active space each frame; overrides `space`.
 * @param {Function} [config.steer] Steering helper for alarm flight; defaults to `spaceKit?.steer`.
 * @param {object[]} [config.crowds] Optional existing crowd array to populate.
 * @param {() => THREE.Material} [config.figureMaterial] Material factory for assembled figure rigs.
 * @param {() => THREE.Material} [config.createColourMaterial] Base colour material factory for instanced crowd batches.
 * @param {() => THREE.Material} [config.herdMaterial] Material factory for instanced herd meshes.
 * @param {Function} [config.buildFigure] Custom figure builder overriding the default `createFigureBuilder` + `createFigureAssembler`.
 * @param {Function} [config.buildCrowdLook] Custom synchronous crowd-look builder.
 * @param {Function|null} [config.orderCrowdLook=null] Optional worker look orderer.
 * @param {Function} [config.crowdPose] Custom crowd poser; defaults to `createCrowdPoser()`.
 * @param {object} [config.herdSkins] Custom herd skin registry; defaults to `createHerdSkins()`.
 * @param {object} [config.herdRenderer] Custom herd renderer; defaults to `createHerdRenderer(...)`.
 * @param {object} [config.visibility] Custom visibility tester; defaults to `createCrowdVisibility()`.
 * @param {object} [config.alarms] Custom alarm controller; defaults to `createCrowdAlarms({ steer })`.
 * @param {Array<[string, object]>} [config.looks] Crowd look table forwarded to `createCrowdBatches`.
 * @param {number[]} [config.skins] Skin tone hex palette forwarded to `createCrowdBatches`.
 * @param {number[]} [config.hair] Hair tone hex palette forwarded to `createCrowdBatches`.
 * @param {Record<string, { skins?: number[], hair?: number[] }>|null} [config.palettesByKind] Per-crowd-kind skin/hair overrides forwarded to `createCrowdBatches`.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] Seeded 2D hash forwarded to `createCrowdBatches` and `registerCrowd`.
 * @param {Record<string, number[]>} [config.uniforms] Uniform look lists forwarded to `createCrowdBatches`.
 * @param {Record<string, number>} [config.bearers] Bearer look indices forwarded to `createCrowdBatches`.
 * @param {number} [config.soldierBearer] Fallback bearer look index forwarded to `createCrowdBatches`.
 * @param {Record<string, number[]>} [config.byRole] Role look pools forwarded to `createCrowdBatches`.
 * @param {Function} [config.pickLook] Custom look picker forwarded to `createCrowdBatches`.
 * @param {Function|null} [config.pickSkinHair] Custom skin/hair picker forwarded to `createCrowdBatches`.
 * @param {Function} [config.hasFirewood] Firewood predicate forwarded to `createCrowdBatches`.
 * @param {Function} [config.carryBendOf] Carry-bend resolver forwarded to `createCrowdBatches`.
 * @param {Record<string, object>} [config.beastKinds] Custom street-beast kind table forwarded to `createStreetBeasts`.
 * @param {() => number} [config.getTime] Optional elapsed time source (seconds) to wire the updater immediately.
 * @param {() => number} [config.getFrame] Optional frame counter source.
 * @param {() => { x: number, y: number, z: number }} [config.getLightDir] Optional directional light vector source.
 * @param {() => boolean} [config.getShadowsEnabled] Optional shadow-enabled predicate.
 * @param {number} [config.shadowRange=120] Default shadow frustum half-extent (metres).
 * @param {number} [config.shadowFar=320] Default shadow frustum far depth (metres).
 * @param {object} [config.updaterOptions] Additional options forwarded to `createCrowdUpdater`.
 * @returns {object} Crowd system handle with `crowds`, `addCrowd`, `batches`, `poseTexture`, `herdSkins`, `herdRenderer`, `streetBeasts`, `beastsAbout`, `alarms`, `visibility`, `crowdPose`, `build`, `createUpdater`, `updater`, `updateCrowds`, `orderLooksAround`, and `dispose`.
 */
export function createCrowdSystem({
  scene,
  camera,
  renderer = null,
  groundAt = () => 0,
  spaceKit = null,
  space = null,
  getSpace = null,
  steer = spaceKit?.steer,
  crowds = [],
  figureMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }),
  createColourMaterial,
  herdMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  buildFigure = null,
  buildCrowdLook = null,
  orderCrowdLook = null,
  crowdPose = createCrowdPoser(),
  herdSkins = createHerdSkins(),
  herdRenderer = null,
  visibility = createCrowdVisibility(),
  alarms = null,
  looks,
  skins,
  hair,
  palettesByKind,
  hash,
  uniforms,
  bearers,
  soldierBearer,
  byRole,
  pickLook,
  pickSkinHair,
  hasFirewood,
  carryBendOf,
  beastKinds,
  getTime = null,
  getFrame = () => 0,
  getLightDir = null,
  getShadowsEnabled = () => (renderer ? !!renderer.shadowMap?.enabled : true),
  shadowRange = 120,
  shadowFar = 320,
  updaterOptions = {},
}) {
  const defaultSpace = space ?? spaceKit?.worldSpace ?? { id: 'world', ground: groundAt };
  const resolveSpace = getSpace ?? (() => defaultSpace);

  let figureBuilder = buildFigure;
  let lookBuilder = buildCrowdLook;
  if (!figureBuilder || !lookBuilder) {
    const { buildBody, kit } = createFigureBuilder();
    if (!figureBuilder) {
      const { assembleFigure } = createFigureAssembler({ material: figureMaterial, holds: kit.holds });
      figureBuilder = (look, lookSeed, _near, bodies) => {
        const far = bodies?.[0] || buildBody(look, lookSeed, 1);
        return assembleFigure(look, 'human', { ...far, geo: geometryOf(far.parts) }, null);
      };
    }
    if (!lookBuilder) lookBuilder = createCrowdLookBuilder({ buildBody });
  }

  const batchConfig = {
    scene,
    buildFigure: figureBuilder,
    buildCrowdLook: lookBuilder,
    orderCrowdLook,
    crowdPose,
  };
  if (createColourMaterial) batchConfig.createColourMaterial = createColourMaterial;
  if (looks) batchConfig.looks = looks;
  if (skins) batchConfig.skins = skins;
  if (hair) batchConfig.hair = hair;
  if (palettesByKind) batchConfig.palettesByKind = palettesByKind;
  if (hash) batchConfig.hash = hash;
  if (uniforms) batchConfig.uniforms = uniforms;
  if (bearers) batchConfig.bearers = bearers;
  if (soldierBearer !== undefined) batchConfig.soldierBearer = soldierBearer;
  if (byRole) batchConfig.byRole = byRole;
  if (pickLook) batchConfig.pickLook = pickLook;
  if (pickSkinHair) batchConfig.pickSkinHair = pickSkinHair;
  if (hasFirewood) batchConfig.hasFirewood = hasFirewood;
  if (carryBendOf) batchConfig.carryBendOf = carryBendOf;

  const batches = createCrowdBatches(batchConfig);
  const resolvedHerdRenderer =
    herdRenderer ??
    createHerdRenderer({
      scene,
      material: herdMaterial,
      herdPoses: herdSkins.herdPoses,
    });
  const resolvedAlarms = alarms ?? createCrowdAlarms(steer ? { steer } : {});

  const groundForCrowd = (_spaceId, x, z) => groundAt(x, z);
  function addCrowd(list, tones, cx, cz, range, kind, beasts = null, sp = defaultSpace.id, options = undefined) {
    return registerCrowd(crowds, list, tones, cx, cz, range, kind, {
      beasts,
      space: sp,
      groundAt: groundForCrowd,
      ...(hash ? { hash } : {}),
      ...options,
    });
  }

  const { streetBeasts, beastsAbout } = createStreetBeasts({
    addCrowd,
    herdLook: herdSkins.herdLook,
    ...(beastKinds ? { kinds: beastKinds } : {}),
  });

  function build(fars = [farCrowdFigure('distant'), farCrowdFigure('remote'), farCrowdFigure('press')]) {
    return batches.buildCrowdBatches(fars, crowds);
  }

  let activeUpdater = null;
  function createUpdater(overrides = {}) {
    const {
      shadowRange: range = shadowRange,
      shadowFar: far = shadowFar,
      getShadowRange = () => range,
      getShadowFar = () => far,
      ...rest
    } = overrides;
    activeUpdater = createCrowdUpdater({
      camera,
      renderer,
      getTime,
      getFrame,
      getShadowsEnabled,
      getLightDir,
      getShadowRange,
      getShadowFar,
      getSpace: resolveSpace,
      crowds,
      batches,
      visibility,
      alarms: resolvedAlarms,
      crowdPose,
      herds: { ...resolvedHerdRenderer, orderHerd: herdSkins.orderHerd },
      ...updaterOptions,
      ...rest,
    });
    return activeUpdater;
  }

  if (getTime && getLightDir) createUpdater();

  function updateCrowds() {
    if (activeUpdater) activeUpdater.updateCrowds();
  }

  function orderLooksAround(land, x, z) {
    if (activeUpdater) activeUpdater.orderLooksAround(land, x, z);
  }

  function dispose() {
    batches.dropCrowdBatches();
  }

  return {
    crowds,
    addCrowd,
    batches,
    get poseTexture() {
      return batches.poseTexture;
    },
    herdSkins,
    herdRenderer: resolvedHerdRenderer,
    streetBeasts,
    beastsAbout,
    alarms: resolvedAlarms,
    visibility,
    crowdPose,
    build,
    createUpdater,
    get updater() {
      return activeUpdater;
    },
    updateCrowds,
    orderLooksAround,
    dispose,
  };
}
