/**
 * High-level crowd system facade wiring figure assembly, instanced crowd batches, pose texture,
 * herd skins and rendering, street beasts, frustum visibility, alarms, and per-frame updating
 * from one call.
 *
 * When a crowd arrives, people wearing the same cut within `clothRadius` metres (default 15)
 * draw distinct shades from their own crowd’s `tones` where possible. A fixed colour or a single
 * dye stays as given. Hidden reservations take no part. People keep their clothes as they move.
 * Set `clothRadius` to zero to distinguish only members of the same party.
 *
 * ```js
 * const crowds = createCrowdSystem({ scene, camera, renderer, clothRadius: 12, getTime: () => seconds, getLightDir: () => new THREE.Vector3(0, 1, 0) });
 * const porter = { ...walkRound([{ x: 0, z: 0, w: 2 }, { x: 30, z: 0 }], 1.2), role: 'carry' };
 * crowds.addCrowd([porter], { tones: [0x8c4b3a, 0x385f91], x: 0, z: 0, range: 200, kind: 'city' });
 * crowds.build();
 * crowds.updateCrowds(); // once a frame
 * ```
 *
 * @level place
 * @need a crowd: many people, drawn for what a few would cost
 * @module
 */

import * as THREE from 'three';
import { farCrowdFigure } from '../../geometry/people/crowd-far.js';
import { createCrowdLookBuilder } from '../../geometry/people/crowd-look.js';
import { createFigureBuilder } from '../../geometry/people/figure-body.js';
import { putParts } from '../../geometry/people/person-parts.js';
import { createCrowdAlarms } from '../../motion/crowds/crowd-alarms.js';
import { createStreetBeasts } from '../../motion/herds/crowd-beasts.js';
import { comersOf } from '../../motion/visitor/world-comers.js';
import { createCrowdPoser } from '../../motion/crowds/crowd-pose.js';
import { createCrowdBatches } from './crowd-batches.js';
import { createHerdRenderer, createHerdSkins } from '../animals/crowd-herd.js';
import { createCrowdHeads } from './crowd-heads.js';
import { createNearWalkers } from './near-walkers.js';
import { createThingsAtHand } from './things-at-hand.js';
import { createCrowdUpdater } from './crowd-update.js';
import { registerCrowd } from './crowd-register.js';
import { createCrowdVisibility } from './crowd-visibility.js';
import { createFigureMaker } from './figure-maker.js';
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
 * @param {(mesh: THREE.InstancedMesh) => Promise<unknown>} [config.warmHerds] Readies the card for a kind of beast before the first is shown.
 * @param {Function} [config.buildFigure] Custom figure builder overriding the default `createFigureBuilder` + `createFigureAssembler`.
 * @param {Function} [config.buildCrowdLook] Custom synchronous crowd-look builder.
 * @param {Function|null} [config.orderCrowdLook=null] Optional worker look orderer.
 * @param {() => number} [config.looksAtOnce] How many looks may be out with the workers at once, forwarded to `createCrowdBatches`.
 * @param {Function} [config.crowdPose] Custom crowd poser; defaults to `createCrowdPoser({ kinds })`.
 * @param {object} [config.herdSkins] Custom herd skin registry; defaults to `createHerdSkins()`.
 * @param {object} [config.herdRenderer] Custom herd renderer; defaults to `createHerdRenderer(...)`.
 * @param {object} [config.visibility] Custom visibility tester; defaults to `createCrowdVisibility()`.
 * @param {object} [config.alarms] Custom alarm controller; defaults to `createCrowdAlarms({ steer })`.
 * @param {Array<[string, object]>} [config.looks] Crowd look table forwarded to `createCrowdBatches`.
 * @param {number} [config.clothRadius=15] Metres within which to distinguish similar outfits on arrival. Zero leaves kin only.
 * @param {number[]} [config.seconds] Second colours of their clothes, forwarded to `createCrowdBatches`.
 * @param {number[]} [config.skins] Skin tone hex palette forwarded to `createCrowdBatches`.
 * @param {number[]} [config.hair] Hair tone hex palette forwarded to `createCrowdBatches`.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] Seeded 2D hash forwarded to `createCrowdBatches` and `registerCrowd`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [config.kinds] The world's own list of kinds, where a page has more than one world: its peoples
 *   (`motion/crowds/crowd-kinds.js`), what they carry and the creatures of its streets.
 * @param {Record<string, string[]>} [config.byRole] Civilians' looks by the part they play, forwarded to `createCrowdBatches`.
 * @param {string} [config.bearer] Name of the default bearer's look forwarded to `createCrowdBatches`.
 * @param {Function} [config.pickLook] Custom look picker forwarded to `createCrowdBatches`.
 * @param {Function|null} [config.pickSkinHair] Custom skin/hair picker forwarded to `createCrowdBatches`.
 * @param {boolean} [config.softHairline=false] Whether hair and brows run out into the skin's own colour, forwarded to `createCrowdBatches`.
 * @param {() => number} [config.getTime] Optional elapsed time source (seconds) to wire the updater immediately.
 * @param {() => number} [config.getFrame] Optional frame counter source.
 * @param {() => { x: number, y: number, z: number }} [config.getLightDir] Optional directional light vector source.
 * @param {() => boolean} [config.getShadowsEnabled] Optional shadow-enabled predicate.
 * @param {number} [config.shadowRange=120] Default shadow frustum half-extent (metres).
 * @param {number} [config.shadowFar=320] Default shadow frustum far depth (metres).
 * @param {() => THREE.Material} [config.createThingMaterial] Makes what the books, laptops and bags of those who rest are drawn with (`createThingsAtHand`).
 * @param {object} [config.updaterOptions] Additional options forwarded to `createCrowdUpdater`.
 * @param {Function} [config.createFarMaterial] Makes the material of those too far off for bones of their own, forwarded to `createCrowdBatches`.
 * @param {{ value: THREE.Color } | null} [config.roomLight=null] The light of the rooms those `inRoom` are in (crowd-room-light.js); without it nobody is lit by any.
 * @param {object | null} [config.nearHeads=null] Gives the few nearest the eye the head a known person has: `createMaterials` and `order`, and `count`,
 *   `whole` and `within` if others than usual are wanted (`createCrowdHeads`); everybody within `whole` metres while `getDetailScale` is over 1. Left out, everybody keeps their body's plain one.
 * @returns {object} Crowd system handle with `crowds`, `near` (who walks near the lens, `createNearWalkers`), `addCrowd`, `batches`, `poseTexture`, `herdSkins`, `herdRenderer`, `streetBeasts`, `beastsAbout`, `beastsLed`, `beastsAtRest`, `alarms`, `visibility`, `crowdPose`, `build`, `heads`, `createUpdater`, `updater`, `updateCrowds`, `inSight` (the share of those near before the camera in the last frame who stood there as themselves, 0 to 1), `orderLooksAround`, and `dispose`.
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
  createFarMaterial,
  herdMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  buildFigure = null,
  buildCrowdLook = null,
  orderCrowdLook = null,
  looksAtOnce,
  kinds,
  crowdPose = createCrowdPoser({ kinds }), // (after `kinds`, which it reads)
  herdSkins = createHerdSkins(),
  herdRenderer = null,
  warmHerds,
  visibility = createCrowdVisibility(),
  alarms = null,
  looks,
  skins,
  hair,
  seconds,
  clothRadius,
  hash,
  byRole,
  bearer,
  pickLook,
  pickSkinHair,
  softHairline,
  getTime = null,
  getFrame = () => 0,
  getLightDir = null,
  getShadowsEnabled = () => (renderer ? !!renderer.shadowMap?.enabled : true),
  shadowRange = 120,
  shadowFar = 320,
  createThingMaterial,
  updaterOptions = {},
  nearHeads = null,
  roomLight = null,
}) {
  const defaultSpace = space ?? spaceKit?.worldSpace ?? { id: 'world', ground: groundAt };
  const resolveSpace = getSpace ?? (() => defaultSpace);

  let figureBuilder = buildFigure;
  let lookBuilder = buildCrowdLook;
  if (!figureBuilder || !lookBuilder) {
    const { buildBody } = createFigureBuilder({ kinds, putParts });
    if (!figureBuilder) {
      const { assembleFigure } = createFigureAssembler({ material: figureMaterial, kinds });
      figureBuilder = createFigureMaker({ buildBody, assembleFigure }).buildFigure;
    }
    if (!lookBuilder) lookBuilder = createCrowdLookBuilder({ buildBody, kinds });
  }

  const batchConfig = {
    scene,
    clothRadius,
    buildFigure: figureBuilder,
    buildCrowdLook: lookBuilder,
    orderCrowdLook,
    looksAtOnce,
    crowdPose,
  };
  if (createColourMaterial) batchConfig.createColourMaterial = createColourMaterial;
  if (createFarMaterial) batchConfig.createFarMaterial = createFarMaterial;
  if (looks) batchConfig.looks = looks;
  if (skins) batchConfig.skins = skins;
  if (hair) batchConfig.hair = hair;
  if (seconds) batchConfig.seconds = seconds;
  if (hash) batchConfig.hash = hash;
  if (kinds) batchConfig.kinds = kinds;
  if (byRole) batchConfig.byRole = byRole;
  if (bearer) batchConfig.bearer = bearer;
  if (pickLook) batchConfig.pickLook = pickLook;
  if (pickSkinHair) batchConfig.pickSkinHair = pickSkinHair;
  if (softHairline) batchConfig.softHairline = true;

  let getDetailScale = updaterOptions.getDetailScale ?? (() => 1);
  // a level that shows people whole from farther off than usual holds nothing back
  // (heads are a thing of their own or nothing: whoever holds the crowd asks `heads?.…` of it)
  const getCount = () => (getDetailScale() > 1 ? Infinity : nearHeads.count),
    heads = nearHeads ? createCrowdHeads({ scene, roomLight, getCount, ...nearHeads }) : null;
  if (roomLight) batchConfig.roomLight = roomLight;
  batchConfig.nearHeads = !!heads;
  const batches = createCrowdBatches(batchConfig);
  const resolvedHerdRenderer =
    herdRenderer ??
    createHerdRenderer({
      scene,
      material: herdMaterial,
      herdPoses: herdSkins.herdPoses,
      warmShaders: warmHerds,
    });
  const resolvedAlarms = alarms ?? createCrowdAlarms(steer ? { steer } : {});

  const groundForCrowd = (_spaceId, x, z) => groundAt(x, z);
  const addCrowd = (list, { beasts = null, space: home = defaultSpace.id, ...told }) =>
    registerCrowd(crowds, list, {
      ...(hash ? { hash } : {}),
      groundAt: groundForCrowd,
      people: beasts ? null : batches.peopleOf(told.kind),
      beasts,
      space: home,
      ...told,
    });

  const { streetBeasts, beastsAbout, beastsLed, beastsAtRest } = createStreetBeasts({
    addCrowd,
    herdLook: herdSkins.herdLook,
    kinds,
  });

  function build(fars = [farCrowdFigure('distant'), farCrowdFigure('remote'), farCrowdFigure('press')]) {
    return batches.buildCrowdBatches(fars, crowds);
  }

  const near = createNearWalkers(),
    things = createThingsAtHand({ parent: scene, createMaterial: createThingMaterial });
  let activeUpdater = null;
  function createUpdater(overrides = {}) {
    const {
      shadowRange: range = shadowRange,
      shadowFar: far = shadowFar,
      getShadowRange = () => range,
      getShadowFar = () => far,
      ...rest
    } = overrides;
    getDetailScale = rest.getDetailScale ?? getDetailScale;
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
      nearHeads: heads,
      things,
      near,
      places: comersOf(scene)?.places,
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

  const inSight = () => activeUpdater?.inSight() ?? 1;

  function dispose() {
    heads?.dispose();
    things.dispose();
    batches.dropCrowdBatches();
    batches.letGoLooks?.();
  }

  return {
    crowds,
    near,
    addCrowd,
    batches,
    heads,
    get poseTexture() {
      return batches.poseTexture;
    },
    herdSkins,
    herdRenderer: resolvedHerdRenderer,
    streetBeasts,
    beastsAbout,
    beastsLed,
    beastsAtRest,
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
    inSight,
    dispose,
  };
}
