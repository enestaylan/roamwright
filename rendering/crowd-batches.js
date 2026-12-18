/**
 * Instanced crowd batch management: caches crowd materials, warms near-figure shaders ahead of need,
 * orders welded look geometries from a worker pool, bakes distant/remote gait walk textures,
 * and allocates the per-person pose texture and instanced draw/shadow batches. Every batch draws its depth alone
 * before its colour, so that no crowd fragment another surface hides is ever shaded.
 * @module
 */

import * as THREE from 'three';
import { clamp, TAU } from '../math/scalar.js';
import { createHash } from '../math/random.js';
import { SHOULDERS } from '../motion/figure-bones.js';
import { GRIP_U, GRIP_V } from '../motion/figure-fingers.js';
import { CrowdFigure } from '../motion/crowd-figure.js';
import { BEARER_POLE } from '../motion/crowd-hold.js';
import { crowdMotion } from '../motion/crowd-pose.js';
import { pending } from '../runtime/figure-orders.js';
import { carriesFirewood, FIREWOOD } from '../geometry/crowd-dress.js';
import { CROWD_BONES, CROWD_DYE, CROWD_PANTS } from '../geometry/crowd-weld.js';
import {
  CROWD_FAR_FRAMES,
  CROWD_FAR_SIT,
  CROWD_FAR_SPEEDS,
  CROWD_FAR_STILL,
  CROWD_FAR_STILLS,
  CROWD_POSE_WIDTH,
  crowdGeometry,
  crowdRig,
} from './crowd-rig.js';
import { CROWD_POSE_ROWS, foldOf, planCrowdRows, planCrowdRowsAppend, rowsAtOnce } from './crowd-rows.js';
import {
  appendBatchSteps,
  canAppendGroups,
  createLookBatches,
  makeCrowdVariant,
  sendFullPoseRows,
  sendPoseAppendPlan,
} from './crowd-append.js';
import { onCardOnly } from './textures.js';
import { applyCrowdSkinning, bakeCrowdFrame, buildFarCrowdBatches, createCrowdBatch, flushCrowdBatch } from './crowd-skinning.js';
import { createLookPicker, DEFAULT_BEARERS, DEFAULT_BY_ROLE, DEFAULT_SOLDIER_BEARER, DEFAULT_UNIFORMS } from './crowd-look-picker.js';

const defaultHash = createHash(42);

export { CROWD_POSE_ROWS, foldOf };
export { createLookPicker, DEFAULT_BEARERS, DEFAULT_BY_ROLE, DEFAULT_SOLDIER_BEARER, DEFAULT_UNIFORMS };

/** Default human skin tone palette (sRGB hex) for instanced crowds. */
export const DEFAULT_CROWD_SKINS = Object.freeze([0xebb99b, 0xd6a784, 0xbd8a65, 0xa16b4d, 0x895440, 0x673c2b, 0xc09179]);

/** Default hair colour palette (sRGB hex) for instanced crowds. */
export const DEFAULT_CROWD_HAIR = Object.freeze([0x211914, 0x36251b, 0x593e2a, 0x292321, 0x71492b, 0x9c8b7c, 0x76412a]);

/**
 * Default generic crowd looks: `[kindName, figureLookSpec]`. Index 0 (`walker`) supplies the
 * skeleton used to bake the shared distant and remote walk clips.
 */
export const DEFAULT_CROWD_LOOKS = Object.freeze([
  ['walker', { garb: 'tunic', hairStyle: 'parted' }],
  ['apron', { garb: 'tunic', fem: true, hairStyle: 'bun' }],
  ['hood', { garb: 'tunic', hood: CROWD_DYE, cloak: 0xd500d5, beard: true, w: 1.08 }],
  ['basket', { garb: 'gown', fem: true, hairStyle: 'plait' }],
  ['sack', { garb: 'tunic', hairStyle: 'curly', age: 0.6, w: 1.1 }],
  ['cap', { garb: 'tunic', hairStyle: 'cropped', beard: true }],
  ['soldier', { garb: 'armor', helm: true, hairStyle: 'cropped', w: 1.06 }],
  ['fur', { garb: 'fur', fur: 0xc000c0, hairStyle: 'tail', beard: true }],
  ['fete', { garb: 'gown', fem: true, hairStyle: 'bob', cloak: 0xb800b8 }],
  ['trooper', { garb: 'armor', helm: true, hairStyle: 'cropped', w: 1.06 }],
  ['raider', { garb: 'robe', hood: CROWD_DYE, beard: true, w: 1.02 }],
  ['soldier bearer', { garb: 'armor', helm: true, hairStyle: 'cropped', w: 1.06, fist: BEARER_POLE }],
  ['raider bearer', { garb: 'robe', hood: CROWD_DYE, beard: true, w: 1.02, fist: BEARER_POLE }],
  ['fur bearer', { garb: 'fur', fur: 0xc000c0, hairStyle: 'tail', beard: true, fist: BEARER_POLE }],
  ['sapper', { garb: 'leather', helm: true, hairStyle: 'cropped', beard: true, w: 1.04, fist: FIREWOOD.r }],
]);

const ONE_TRIANGLE = {
  position: new Float32Array(9),
  normal: new Int8Array(9),
  color: new Uint8Array(9),
  aPalette: new Uint8Array(3),
  aTag: new Uint8Array(3),
  aJoints: new Uint8Array(6),
  aWeight: new Uint8Array(3),
  index: new Uint16Array([0, 1, 2]),
};

/**
 * Bakes all distant/remote gait clips (`CROWD_FAR_SPEEDS`) plus the packed still poses
 * (`CROWD_FAR_STILLS`) into one `THREE.DataTexture` per geometry in `geos`.
 *
 * @param {THREE.BufferGeometry[]} geos Far figure geometries (typically `[distant, remote]`).
 * @param {object} variant Built walker variant (`{ head, lidA, cloak, rig, clear, tall? }`); `tall` is the look's height scale.
 * @param {Function} crowdPose Poser function writing a pose row into a `Float32Array`.
 * @returns {THREE.DataTexture[]}
 */
export function bakeCrowdWalks(geos, variant, crowdPose) {
  const height = CROWD_FAR_FRAMES * (CROWD_FAR_SIT + 1),
    walks = geos.map(geo => ({ geo, vertices: new Float32Array(geo.attributes.position.count * height * 4), k: 0 })),
    bones = new Float32Array(CROWD_POSE_WIDTH * 4);
  const sample = new CrowdFigure({ ph: 0, look: 0, s: 1, stride: 1 }),
    motion = crowdMotion(),
    tall = variant.tall || 1;
  for (const speed of [...CROWD_FAR_SPEEDS, -1]) {
    const sit = speed < 0;
    sample.stride = clamp(0.66 + 0.34 * Math.max(0, speed), 0.84, 1.37) * tall;
    motion.speed = sit ? 0 : speed;
    for (let f = 0; f < CROWD_FAR_FRAMES; f++) {
      const phase = sit ? (f % CROWD_FAR_STILL) / CROWD_FAR_STILL : f / CROWD_FAR_FRAMES;
      motion.focus = sit ? CROWD_FAR_STILLS[Math.min(Math.floor(f / CROWD_FAR_STILL), CROWD_FAR_STILLS.length - 1)] : undefined;
      motion.t = (phase * TAU * 2) / 0.87;
      motion.phase = phase;
      crowdPose(sample, variant, 0, motion, bones);
      for (const walk of walks) bakeCrowdFrame(walk, bones);
    }
  }
  return walks.map(({ geo, vertices }) => {
    const texture = new THREE.DataTexture(vertices, geo.attributes.position.count, height, THREE.RGBAFormat, THREE.FloatType);
    texture.needsUpdate = true;
    return texture;
  });
}

/**
 * Creates a page-scoped instanced crowd batch manager holding cached crowd materials, pose texture,
 * baked distant walks, lazily raised near look batches, and worker look orders.
 *
 * @param {object} config
 * @param {boolean} [config.releaseWalkPixels=false] - Drop baked gait pixels on upload when the renderer recreates on context loss.
 * @param {THREE.Object3D} config.scene Scene receiving instanced crowd meshes.
 * @param {() => THREE.Material} [config.createColourMaterial] Factory returning a fresh base colour material.
 * @param {(() => THREE.Material)|null} [config.createFarMaterial=null] Optional lighter material factory for far walk batches.
 * @param {(look: object, seed: number, near: boolean, bodies: object[]) => object} config.buildFigure Builds a rigged figure.
 * @param {(look: object, seed: number, kind: string) => { far: object, figures: object[] }} config.buildCrowdLook Synchronous look builder.
 * @param {((look: object, seed: number, kind: string) => { done: Promise<any>, bodies?: object })|null} [config.orderCrowdLook=null] Optional worker look orderer.
 * @param {Function} config.crowdPose Crowd poser function used for baking distant walk clips.
 * @param {Array<[string, object]>} [config.looks=DEFAULT_CROWD_LOOKS] Look table `[kindName, figureLookSpec]`.
 * @param {number[]} [config.skins=DEFAULT_CROWD_SKINS] Default skin hex palette.
 * @param {number[]} [config.hair=DEFAULT_CROWD_HAIR] Default hair hex palette.
 * @param {Record<string, { skins?: number[], hair?: number[] }>|null} [config.palettesByKind=null] Optional per-kind palette overrides.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] Seeded 2D hash for look and palette picking.
 * @param {Record<string, number[]>} [config.uniforms=DEFAULT_UNIFORMS] Uniformed look index lists keyed by crowd kind.
 * @param {Record<string, number>} [config.bearers=DEFAULT_BEARERS] Bearer look indices keyed by crowd kind.
 * @param {number} [config.soldierBearer=DEFAULT_SOLDIER_BEARER] Fallback bearer look index.
 * @param {Record<string, number[]>} [config.byRole=DEFAULT_BY_ROLE] Civilian look index pools keyed by member role.
 * @param {((group: object, member: object, index: number, pick: Function) => number)|null} [config.pickLook=null] Optional custom look picker.
 * @param {((group: object, member: object, index: number, pick: Function) => [number, number])|null} [config.pickSkinHair=null] Optional custom `[skinHex, hairHex]` picker.
 * @param {(kind: string) => boolean} [config.hasFirewood=carriesFirewood] Predicate for whether a look carries firewood.
 * @param {(kind: string) => number} [config.carryBendOf] Forearm bend (radians) for left-hand carried items.
 * @param {{ task: (step: Function) => Function } | null} [config.budget=null] Optional shared frame budget pacing look installs.
 * @param {boolean | (() => boolean)} [config.farPress=false] Allocate packed press batches for every member (`getPressFrom`).
 * @param {boolean | (() => boolean)} [config.farMass=false] Allocate minimal distant mass batches for every member (`getMassFrom`).
 * @param {((texture: THREE.Texture) => void) | null} [config.uploadTexture=null] Optional texture uploader for banded pose uploads.
 * @param {() => boolean} [config.warmWhile=() => false] Whether frames are drawn that nobody sees (behind a loading screen or a
 *   curtain): while it holds, the near crowd's stand-in for the shader compiler is drawn as one zero-area figure, so those frames
 *   build the card's pipelines for every pass a near figure draws in (its colour, its depth first, its shadows) rather than the
 *   first frame a near crowd is seen in; once a frame is drawn while it does not hold, the stand-in is hidden for good.
 */
export function createCrowdBatches({
  scene,
  releaseWalkPixels = false,
  createColourMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }),
  createFarMaterial = null,
  buildFigure,
  buildCrowdLook,
  orderCrowdLook = null,
  crowdPose,
  looks = DEFAULT_CROWD_LOOKS,
  skins = DEFAULT_CROWD_SKINS,
  hair = DEFAULT_CROWD_HAIR,
  palettesByKind = null,
  hash = defaultHash,
  uniforms = DEFAULT_UNIFORMS,
  bearers = DEFAULT_BEARERS,
  soldierBearer = DEFAULT_SOLDIER_BEARER,
  byRole = DEFAULT_BY_ROLE,
  pickLook = null,
  pickSkinHair = null,
  hasFirewood = carriesFirewood,
  carryBendOf = kind => (kind === 'basket' ? -0.68 : kind === 'sack' ? -0.16 : 0),
  budget = null,
  farPress = false,
  farMass = false,
  uploadTexture = null,
  bandBytes: defaultBandBytes = 4 << 20,
  warmWhile = () => false,
}) {
  const pressForEveryone = () => (typeof farPress === 'function' ? farPress() : farPress);
  const massForEveryone = () => (typeof farMass === 'function' ? farMass() : farMass);
  const resolveLook = pickLook ?? createLookPicker({ uniforms, bearers, soldierBearer, byRole }),
    rowOptions = { looks, resolveLook, hash, palettesByKind, pickSkinHair, skins, hair },
    resolveBandBytes = () => (typeof defaultBandBytes === 'function' ? defaultBandBytes() : defaultBandBytes),
    crowdRows = (groups, slice) => planCrowdRows(groups, rowOptions, slice);
  let poseTexture = null,
    activeBatches = null,
    warmFigure = null,
    held = false;
  const poseU = { value: null },
    materials = new Map(),
    figures = [],
    orders = [],
    walkTextures = [],
    wanted = new Set();

  const dyed = look => ({ c1: CROWD_DYE, c2: CROWD_PANTS, shirt: CROWD_DYE, skin: 0xededed, hair: 0x0000e7, ...look });
  const lookSeed = i => 481 + i * 29;

  // The material a pass starts from. A batch's depth drawn first (`colourWrites` false) is depth alone, in the colour
  // material's side: the same skinning transform (applyCrowdSkinning's depth path, its gl_Position invariant) puts its Z
  // where the colour draw's falls to the bit, with none of the colour draw's fragment work.
  function baseMaterial(pass, walk, colourWrites) {
    if (pass === 'distance') return new THREE.MeshDistanceMaterial();
    if (pass !== 'colour') return new THREE.MeshDepthMaterial(); // the shadow map's own depth (r187 reads it natively, unpacked)
    if (colourWrites) return walk && createFarMaterial ? createFarMaterial() : createColourMaterial();
    const side = materials.get('colour:' + (walk?.uuid ?? ''))?.side ?? materials.get('colour:')?.side ?? THREE.DoubleSide;
    return new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, side });
  }

  function makeMaterial(pass, walk, colourWrites = true) {
    const distant = !!walk,
      depthOnly = pass === 'colour' && !colourWrites,
      m = baseMaterial(pass, walk, colourWrites),
      compile = m.onBeforeCompile,
      ownKey = m.customProgramCacheKey;
    m.customProgramCacheKey = () => ownKey.call(m) + (distant ? ':crowd-walk' : ':crowd-rig') + (depthOnly ? ':depth-first' : '');
    m.onBeforeCompile = (shader, r) => {
      compile.call(m, shader, r);
      applyCrowdSkinning(shader, { poseUniform: poseU, walk, depth: pass !== 'colour' || depthOnly, paletteOffset: CROWD_BONES * 3 });
    };
    return m;
  }

  function crowdMaterial(pass = 'colour', walk = null, colourWrites = true) {
    const key = pass + ':' + (walk?.uuid ?? '') + (colourWrites ? '' : ':depth-first');
    if (!materials.has(key)) materials.set(key, makeMaterial(pass, walk, colourWrites));
    return materials.get(key);
  }

  function warmFor(mat, casting, first) {
    const name = 'Crowd near, for the shader compiler',
      { mesh, first: firstMesh } = createCrowdBatch(scene, crowdGeometry(ONE_TRIANGLE), 1, mat, casting, name, true, first);
    const shown = [mesh, firstMesh].filter(Boolean);
    for (const one of shown) {
      one.count = 1; // its one figure: the zero-area triangle at the identity matrix
      one.visible = warmWhile();
    }
    if (mesh.visible)
      mesh.onAfterRender = () => {
        if (warmWhile()) return;
        for (const one of shown) one.visible = false;
      };
    return mesh;
  }

  function orderLook(v) {
    if (!orderCrowdLook) return;
    if (!figures[v.i] && !orders[v.i]) orders[v.i] = orderCrowdLook(dyed(v.look), lookSeed(v.i), looks[v.i][0]);
  }

  const orderWalker = () => orderLook({ i: 0, look: looks[0][1] });
  const walkerOrdered = () => orders[0]?.done;

  function lookFigure(i, kind, look) {
    if (figures[i]) return figures[i];
    const made = orders[i]?.bodies || buildCrowdLook(dyed(look), lookSeed(i), kind),
      f = buildFigure(dyed(look), lookSeed(i), false, [made.far]),
      rig = crowdRig(f);
    orders[i] = null;
    f.root.removeFromParent();
    f.lo.geometry.dispose();
    const hand = rig.boneInverses[14].elements,
      grip = look.fist ? [f.sx - GRIP_U - look.fist + hand[12], SHOULDERS + GRIP_V + 0.95 * look.fist + hand[13], hand[14]] : null;
    return (figures[i] = {
      head: f.head,
      lidA: f.lidA,
      cloak: f.cloak,
      tall: look.h || 1,
      rig,
      geos: made.figures.map(crowdGeometry),
      grip,
      clear: f.armClear,
    });
  }

  function bakeWalksOnce(fars) {
    if (walkTextures.length >= fars.length) return;
    const missing = fars.slice(walkTextures.length);
    const baked = bakeCrowdWalks(missing, lookFigure(0, ...looks[0]), crowdPose);
    if (releaseWalkPixels) for (const texture of baked) onCardOnly(texture);
    walkTextures.push(...baked);
  }

  const makeLookBatches = (v, batches, capacity) => createLookBatches(scene, figures, v, batches, capacity);

  function raiseLook(v, batches) {
    if (v.lod) return;
    const { head, lidA, cloak, rig, grip, clear } = lookFigure(v.i, v.kind, v.look);
    Object.assign(v, {
      head,
      lidA,
      cloak,
      rig,
      grip,
      clear,
      firewood: hasFirewood(v.kind),
      carryBend: carryBendOf(v.kind),
    });
    v.lod = makeLookBatches(v, batches, v.size);
  }

  function dropCrowdBatches() {
    if (!activeBatches) return;
    for (const { mesh, first, shadow } of activeBatches.batches) {
      if (shadow) {
        shadow.removeFromParent();
        shadow.geometry.dispose();
        shadow.dispose();
      }
      if (first) {
        first.removeFromParent();
        first.dispose();
      }
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    poseTexture?.dispose();
    poseTexture = null;
    poseU.value = null;
    activeBatches = null;
    wanted.clear();
  }

  const holdLooks = on => (held = on);

  function wantLook(v) {
    if (wanted.has(v)) return;
    wanted.add(v);
    orderLook(v);
  }

  function installLook(v) {
    raiseLook(v, activeBatches.batches);
    wanted.delete(v);
  }

  const pacedInstall = budget ? budget.task(v => installLook(v)) : v => (installLook(v), true);

  function raiseWantedLook() {
    if (held) return;
    for (const v of wanted) {
      if (pending(orders[v.i])) continue;
      pacedInstall(v);
      return;
    }
  }

  async function raiseWantedLooks() {
    const due = [...wanted];
    for (const v of due) orderLook(v);
    await Promise.all(due.map(v => orders[v.i]?.done));
    held = false;
    for (const v of due) if (wanted.has(v)) installLook(v);
  }

  const sendPoses = (rows, bandBytes = resolveBandBytes()) => sendFullPoseRows(rows, uploadTexture, bandBytes);
  const makeVariant = (i, size, mat, first, casting) => makeCrowdVariant(looks, i, size, mat, first, casting);
  const canAppend = allGroups => canAppendGroups(activeBatches, poseTexture, allGroups);
  const crowdRowsAppend = (newGroups, slice) => planCrowdRowsAppend(newGroups, rowOptions, activeBatches?.people ?? 0, slice);
  const sendPoseAppend = (plan, bandBytes = resolveBandBytes()) =>
    sendPoseAppendPlan(activeBatches, poseTexture, plan, uploadTexture, bandBytes);

  function buildCrowdBatches(fars, allGroups, rows = null) {
    rows ??= rowsAtOnce(crowdRows(allGroups));
    dropCrowdBatches();
    const { people, fold, data, sizes, members, lookOf, paces, strides, pressCount = 0 } = rows;
    if (!people) {
      // Standalone realms with no human crowds skip pose textures, walk baking and the 9 crowd shader programs.
      activeBatches = {
        groupCount: allGroups.length,
        groups: allGroups.slice(),
        people: 0,
        pressCount: 0,
        sizes: Uint32Array.from(sizes),
        poseCapacity: 0,
        poseCapacityRows: 0,
        poseFold: 1,
        hasPress: false,
        farPress: false,
        hasMass: false,
        farMass: false,
        variants: looks.map(() => null),
        batches: [],
      };
      return activeBatches;
    }
    for (let row = 0; row < people; row++) {
      const g = members[row];
      g.look = lookOf[row];
      g.row = row;
      g.lod = 0;
      g.dir = g.yaw;
      g.pace = paces[row];
      g.stride = strides[row];
    }
    const height = Math.ceil(people / fold);
    poseTexture = rows.texture ?? new THREE.DataTexture(data, CROWD_POSE_WIDTH * fold, height, THREE.RGBAFormat, THREE.FloatType);
    poseU.value = poseTexture;
    const mat = crowdMaterial(),
      first = crowdMaterial('colour', null, false),
      casting = [crowdMaterial('depth'), crowdMaterial('distance')];
    warmFigure ??= warmFor(mat, casting, first);
    const batches = [],
      variants = looks.map((_entry, i) => (sizes[i] || !i ? makeVariant(i, sizes[i], mat, first, casting) : null));
    for (const v of variants) if (v && (!v.i || figures[v.i])) raiseLook(v, batches);
    const everyone = pressForEveryone(),
      massEveryone = massForEveryone(),
      pressCapacity = everyone ? people : pressCount,
      massCapacity = massEveryone ? people : 0,
      hasPress = fars.length > 2 && pressCapacity > 0,
      hasMass = fars.length > 3 && massCapacity > 0;
    bakeWalksOnce(hasMass ? fars : hasPress ? fars.slice(0, 3) : fars.slice(0, 2));
    const farBatches = buildFarCrowdBatches(scene, fars, walkTextures, people, pressCapacity, crowdMaterial, batches, massCapacity);
    if (!rows.sent) poseTexture.needsUpdate = true;
    activeBatches = {
      groupCount: allGroups.length,
      groups: allGroups.slice(),
      people,
      pressCount,
      sizes: Uint32Array.from(sizes),
      poseCapacity: fold * height,
      poseCapacityRows: height,
      poseFold: fold,
      hasPress,
      farPress: everyone && hasPress,
      hasMass,
      farMass: massEveryone && hasMass,
      mat,
      first,
      casting,
      variants,
      ...farBatches,
      batches,
    };
    return activeBatches;
  }

  // `allGroups`' new groups appended a step at a time (appendBatchSteps); null if the batches changed meanwhile (plan again)
  function* appendCrowdSteps(fars, allGroups, plan = null) {
    if (!canAppend(allGroups)) return buildCrowdBatches(fars, allGroups);
    plan ??= rowsAtOnce(crowdRowsAppend(allGroups.slice(activeBatches.groupCount)));
    const next = yield* appendBatchSteps({
      scene,
      activeBatches,
      poseTexture,
      poseU,
      fars,
      allGroups,
      plan,
      looks,
      figures,
      walkTextures,
      uploadTexture,
      bandBytes: resolveBandBytes(),
      bakeWalksOnce,
      crowdMaterial,
      makeVariant,
      makeLookBatches,
      raiseLook,
      current: () => activeBatches,
    });
    if (next) poseTexture = next;
    return next && activeBatches;
  }
  return {
    get batches() {
      return activeBatches;
    },
    setBatches(b) {
      activeBatches = b;
    },
    get poseTexture() {
      return poseTexture;
    },
    /** Whether the next build allocates the press batches for every member (`config.farPress`). */
    get farPress() {
      return pressForEveryone();
    },
    /** Whether the next build allocates the minimal distant mass batches for every member (`config.farMass`). */
    get farMass() {
      return massForEveryone();
    },
    appendCrowdBatches: (fars, allGroups, plan = null) => rowsAtOnce(appendCrowdSteps(fars, allGroups, plan)), // at once
    appendCrowdSteps,
    bakeWalksOnce,
    buildCrowdBatches,
    canAppend,
    crowdMaterial,
    crowdRows,
    crowdRowsAppend,
    rowsAtOnce,
    sendPoseAppend,
    sendPoses,
    dropCrowdBatches,
    flushCrowdBatch,
    holdLooks,
    orderLook,
    orderWalker,
    raiseWantedLook,
    raiseWantedLooks,
    walkerOrdered,
    wantLook,
  };
}
