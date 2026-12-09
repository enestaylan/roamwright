/**
 * Instanced crowd batch management: caches crowd materials, warms near-figure shaders ahead of need,
 * orders welded look geometries from a worker pool, bakes distant/remote gait walk textures,
 * and allocates the per-person pose texture and instanced draw/shadow batches. Every batch draws its depth alone
 * before its colour, so that no crowd fragment another surface hides is ever shaded.
 * @module
 */

import * as THREE from 'three';
import { geometryView } from '../geometry/builder.js';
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
import { onCardOnly } from './textures.js';
import {
  applyCrowdSkinning,
  bakeCrowdFrame,
  buildFarCrowdBatches,
  castCrowdShadow,
  createCrowdBatch,
  createFarCrowdPair,
  flushCrowdBatch,
  growCrowdBatch,
  growCrowdCapacity,
} from './crowd-skinning.js';

const defaultHash = createHash(42);

export { CROWD_POSE_ROWS, foldOf };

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

/** Default bearer look indices by crowd kind. */
export const DEFAULT_BEARERS = Object.freeze({ raider: 12, mob: 12, plain: 13 });
/** Default soldier bearer look index. */
export const DEFAULT_SOLDIER_BEARER = 11;
/** Default uniformed look index lists by crowd kind. */
export const DEFAULT_UNIFORMS = Object.freeze({ trooper: [9], raider: [10] });
/** Default civilian look index pools by crowd member role. */
export const DEFAULT_BY_ROLE = Object.freeze({
  well: [1, 2, 3, 5],
  sell: [1, 1, 1, 5],
  buy: [3, 3, 1, 2],
  talk: [0, 2, 3, 5],
  wait: [0, 2, 5],
  carry: [4],
});
const LEVELS = [' near', ' medium', ' light'];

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
 * Creates a crowd look picker from generic or world-extended uniform, bearer, and role tables.
 *
 * @param {object} [options]
 * @param {Record<string, number[]>} [options.uniforms=DEFAULT_UNIFORMS] Uniformed look index lists keyed by crowd kind.
 * @param {Record<string, number>} [options.bearers=DEFAULT_BEARERS] Bearer look indices keyed by crowd kind.
 * @param {number} [options.soldierBearer=DEFAULT_SOLDIER_BEARER] Fallback bearer look index for kinds absent from `bearers`.
 * @param {Record<string, number[]>} [options.byRole=DEFAULT_BY_ROLE] Civilian look index pools keyed by member role.
 * @returns {(group: object, member: object, index: number, pick: Function) => number}
 */
export function createLookPicker({
  uniforms = DEFAULT_UNIFORMS,
  bearers = DEFAULT_BEARERS,
  soldierBearer = DEFAULT_SOLDIER_BEARER,
  byRole = DEFAULT_BY_ROLE,
} = {}) {
  return function pickLook(group, member, index, pick) {
    const choices =
      uniforms[group.kind] ||
      (group.kind === 'camp' || group.kind === 'guard'
        ? [6]
        : group.kind === 'sappers'
          ? [14]
          : group.kind === 'plain'
            ? [7]
            : group.festival
              ? [8, 8, 0, 5]
              : group.kind === 'mob'
                ? [0, 1, 2, 3, 4, 5]
                : byRole[member.role] || [0, 2, 3, 5]);
    return member.held ? (bearers[group.kind] ?? soldierBearer) : pick(index, 38, choices);
  };
}

/**
 * Creates a page-scoped instanced crowd batch manager holding cached crowd materials, pose texture,
 * baked distant walks, lazily raised near look batches, and worker look orders. Each batch draws its depth first
 * (`createCrowdBatch`): the colour material with its writes off, one material for the rigged levels and one per walk.
 *
 * @param {object} config
 * @param {boolean} [config.releaseWalkPixels=false] - Drop baked gait pixels on upload when the world recreates its renderer on context loss.
 * @param {THREE.Object3D} config.scene Scene receiving instanced crowd meshes.
 * @param {() => THREE.Material} [config.createColourMaterial] Factory returning a fresh base colour material to patch with crowd skinning.
 * @param {(look: object, seed: number, near: boolean, bodies: object[]) => object} config.buildFigure Builds a rigged figure from its far body.
 * @param {(look: object, seed: number, kind: string) => { far: object, figures: object[] }} config.buildCrowdLook Synchronous crowd-look builder.
 * @param {((look: object, seed: number, kind: string) => { done: Promise<any>, bodies?: object })|null} [config.orderCrowdLook=null] Optional worker look orderer.
 * @param {Function} config.crowdPose Crowd poser function used for baking distant walk clips.
 * @param {Array<[string, object]>} [config.looks=DEFAULT_CROWD_LOOKS] Look table `[kindName, figureLookSpec]`; a look's `h` scales every member wearing it.
 * @param {number[]} [config.skins=DEFAULT_CROWD_SKINS] Default skin hex palette.
 * @param {number[]} [config.hair=DEFAULT_CROWD_HAIR] Default hair hex palette.
 * @param {Record<string, { skins?: number[], hair?: number[] }>|null} [config.palettesByKind=null] Optional per-crowd-kind skin/hair palette overrides.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] Seeded 2D hash for look and palette picking.
 * @param {Record<string, number[]>} [config.uniforms=DEFAULT_UNIFORMS] Uniformed look index lists keyed by crowd kind (used when `pickLook` is omitted).
 * @param {Record<string, number>} [config.bearers=DEFAULT_BEARERS] Bearer look indices keyed by crowd kind (used when `pickLook` is omitted).
 * @param {number} [config.soldierBearer=DEFAULT_SOLDIER_BEARER] Fallback bearer look index (used when `pickLook` is omitted).
 * @param {Record<string, number[]>} [config.byRole=DEFAULT_BY_ROLE] Civilian look index pools keyed by member role (used when `pickLook` is omitted).
 * @param {((group: object, member: object, index: number, pick: Function) => number)|null} [config.pickLook=null] Optional custom look picker overriding table-based lookup.
 * @param {((group: object, member: object, index: number, pick: Function) => [number, number])|null} [config.pickSkinHair=null] Optional custom `[skinHex, hairHex]` picker overriding `palettesByKind`/`skins`/`hair`.
 * @param {(kind: string) => boolean} [config.hasFirewood=carriesFirewood] Predicate for whether a look carries firewood.
 * @param {(kind: string) => number} [config.carryBendOf] Forearm bend (radians) for left-hand carried items (`0` if none).
 * @param {{ task: (step: Function) => Function } | null} [config.budget=null] Optional shared frame budget (`createFrameBudget`) pacing look installations.
 * @param {((texture: THREE.Texture) => void) | null} [config.uploadTexture=null] Sends a texture to the card now (the renderer's
 *   `initTexture`): with it, `sendPoses` sends a planned pose texture a band of rows at a time before the batches are swapped.
 */
export function createCrowdBatches({
  scene,
  releaseWalkPixels = false,
  createColourMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }),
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
  uploadTexture = null,
  bandBytes: defaultBandBytes = 4 << 20,
}) {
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

  function makeMaterial(pass, walk, colourWrites = true) {
    const distant = !!walk,
      depth = pass !== 'colour';
    const m = depth
      ? pass === 'distance'
        ? new THREE.MeshDistanceMaterial()
        : new THREE.MeshDepthMaterial() // the shadow map's own depth (r187 reads it natively, unpacked)
      : createColourMaterial();
    if (!colourWrites) m.colorWrite = false;
    const compile = m.onBeforeCompile,
      key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => key + (distant ? ':crowd-walk' : ':crowd-rig');
    m.onBeforeCompile = (shader, r) => {
      compile.call(m, shader, r);
      applyCrowdSkinning(shader, { poseUniform: poseU, walk, depth, paletteOffset: CROWD_BONES * 3 });
    };
    return m;
  }

  // A colour material that writes no colour (`colourWrites` false) draws a batch's depth alone, first: the same program, so
  // the depth is the colour draw's own, and no program is compiled or warmed for it.
  function crowdMaterial(pass = 'colour', walk = null, colourWrites = true) {
    const key = pass + ':' + (walk?.uuid ?? '') + (colourWrites ? '' : ':depth-first');
    if (!materials.has(key)) materials.set(key, makeMaterial(pass, walk, colourWrites));
    return materials.get(key);
  }

  function warmFor(mat, casting) {
    const { mesh } = createCrowdBatch(scene, crowdGeometry(ONE_TRIANGLE), 1, mat, casting, 'Crowd near, for the shader compiler');
    mesh.visible = false;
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

  function makeLookBatches(v, batches, capacity) {
    const { geos } = figures[v.i];
    return capacity
      ? geos.map((geo, level) => {
          const batch = createCrowdBatch(
            scene,
            geometryView(geo),
            capacity,
            v.mat,
            v.casting,
            'Crowd ' + v.kind + LEVELS[level],
            false,
            v.first,
          );
          castCrowdShadow(scene, batch, geometryView(geos[2]), v.casting, capacity);
          batches.push(batch);
          return batch;
        })
      : [];
  }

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
    poseTexture.dispose();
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

  function writeAppendTints(data, startRow, tints, addedPeople) {
    for (let k = 0; k < addedPeople; k++) {
      const src = k * 12,
        dst = ((startRow + k) * CROWD_POSE_WIDTH + CROWD_BONES * 3) * 4;
      for (let j = 0; j < 12; j++) data[dst + j] = tints[src + j];
    }
  }

  // Sends contiguous texel rows [yStart, yEndExclusive) of a pose texture in `bandBytes` slices.
  function* sendPoseRows(texture, yStart, yEndExclusive, capacityRows, bandBytes = resolveBandBytes()) {
    if (!uploadTexture || yStart >= yEndExclusive) return;
    const width = texture.image.width,
      rowFloats = width * 4,
      band = Math.max(1, Math.floor(bandBytes / (rowFloats * 4)));
    for (let y = yStart; y < yEndExclusive; y += band) {
      const rowsInBand = Math.min(yEndExclusive - y, band);
      if (uploadTexture.bandUpload) {
        texture.image.height = capacityRows;
        uploadTexture(texture, y, rowsInBand);
      } else {
        for (let r = y; r < y + rowsInBand; r++) texture.addUpdateRange(r * rowFloats, rowFloats);
        texture.needsUpdate = true;
        uploadTexture(texture);
      }
      yield y;
    }
  }

  // A plan's pose texture, made and sent to the card `bandBytes` of rows at a time while the batches standing still draw (yields
  // after each band): sent at once, by the frame that first drew it, a land's tens of thousands came to some 30 MB and held it
  // 50-80 ms. Without `uploadTexture` it is only made, and goes up with the first frame that draws it.
  function* sendPoses(rows, bandBytes = resolveBandBytes()) {
    const width = CROWD_POSE_WIDTH * rows.fold,
      height = Math.ceil(rows.people / rows.fold);
    rows.texture = new THREE.DataTexture(rows.data, width, height, THREE.RGBAFormat, THREE.FloatType);
    if (!uploadTexture) return;
    yield* sendPoseRows(rows.texture, 0, height, height, bandBytes);
    rows.sent = true;
  }

  function makeVariant(i, size, mat, first, casting) {
    const [kind, look] = looks[i];
    return {
      i,
      kind,
      look,
      tall: look.h || 1,
      size,
      mat,
      first,
      casting,
      lod: null,
      head: null,
      lidA: 0,
      cloak: null,
      rig: null,
      grip: null,
      firewood: false,
      carryBend: 0,
    };
  }

  function canAppend(allGroups) {
    if (!activeBatches || !poseTexture || allGroups.length <= activeBatches.groupCount) return false;
    const prev = activeBatches.groups;
    if (!prev || prev.length !== activeBatches.groupCount) return false;
    for (let i = 0; i < prev.length; i++) if (prev[i] !== allGroups[i]) return false;
    return true;
  }

  function crowdRowsAppend(newGroups, slice) {
    return planCrowdRowsAppend(newGroups, rowOptions, activeBatches?.people ?? 0, slice);
  }

  // Prepares and sends only the pose-texture rows needed for an incremental append plan. When the current pose texture
  // already has enough reserved capacity, tints are written directly into its tail and only the touched texel rows are
  // uploaded; otherwise a grown texture preserves all existing rows verbatim and streams up in bands.
  function* sendPoseAppend(plan, bandBytes = resolveBandBytes()) {
    if (!activeBatches || !poseTexture || plan.addedPeople === 0) return;
    const { startRow, addedPeople, totalPeople, tints } = plan;
    if (totalPeople <= activeBatches.poseCapacity) {
      writeAppendTints(poseTexture.image.data, startRow, tints, addedPeople);
      plan.written = true;
      if (!uploadTexture) return;
      const fold = activeBatches.poseFold,
        y0 = Math.floor(startRow / fold),
        y1 = Math.floor((totalPeople - 1) / fold) + 1;
      yield* sendPoseRows(poseTexture, y0, y1, activeBatches.poseCapacityRows, bandBytes);
      plan.sent = true;
      return;
    }
    const newCap = growCrowdCapacity(activeBatches.poseCapacity, totalPeople),
      newFold = foldOf(newCap),
      newRows = Math.ceil(newCap / newFold),
      newData = new Float32Array(CROWD_POSE_WIDTH * newFold * newRows * 4);
    if (startRow > 0) newData.set(poseTexture.image.data.subarray(0, startRow * CROWD_POSE_WIDTH * 4));
    writeAppendTints(newData, startRow, tints, addedPeople);
    plan.texture = new THREE.DataTexture(newData, CROWD_POSE_WIDTH * newFold, newRows, THREE.RGBAFormat, THREE.FloatType);
    plan.fold = newFold;
    plan.poseCapacity = newFold * newRows;
    plan.poseCapacityRows = newRows;
    if (!uploadTexture) return;
    const populatedRows = Math.ceil(totalPeople / newFold);
    yield* sendPoseRows(plan.texture, 0, populatedRows, newRows, bandBytes);
    plan.sent = true;
  }

  function buildCrowdBatches(fars, allGroups, rows = null) {
    rows ??= rowsAtOnce(crowdRows(allGroups));
    dropCrowdBatches();
    const { people, fold, data, sizes, members, lookOf, paces, strides, pressCount = 0 } = rows;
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
    warmFigure ??= warmFor(mat, casting);
    const batches = [],
      variants = looks.map((_entry, i) => (sizes[i] || !i ? makeVariant(i, sizes[i], mat, first, casting) : null));
    for (const v of variants) if (v && (!v.i || figures[v.i])) raiseLook(v, batches);
    const hasPress = fars.length > 2 && pressCount > 0;
    bakeWalksOnce(hasPress ? fars : fars.slice(0, 2));
    const farBatches = buildFarCrowdBatches(scene, fars, walkTextures, people, pressCount, crowdMaterial, batches);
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
      mat,
      first,
      casting,
      variants,
      ...farBatches,
      batches,
    };
    return activeBatches;
  }

  // Appends newly registered crowd groups onto existing batches in place: existing members keep their rows and poses,
  // existing InstancedMeshes are reused whenever their capacity suffices, and only overflowed batches grow.
  function appendCrowdBatches(fars, allGroups, plan = null) {
    if (!canAppend(allGroups)) return buildCrowdBatches(fars, allGroups);
    plan ??= rowsAtOnce(crowdRowsAppend(allGroups.slice(activeBatches.groupCount)));
    const { startRow, addedPeople, totalPeople, addedSizes, members, lookOf, paces, strides, tints, addedPressCount } = plan;
    for (let k = 0; k < addedPeople; k++) {
      const g = members[k];
      g.look = lookOf[k];
      g.row = startRow + k;
      g.lod = 0;
      g.dir = g.yaw;
      g.pace = paces[k];
      g.stride = strides[k];
    }
    if (addedPeople > 0) {
      if (plan.texture) {
        poseTexture.dispose();
        poseTexture = plan.texture;
        poseU.value = poseTexture;
        activeBatches.poseCapacity = plan.poseCapacity;
        activeBatches.poseCapacityRows = plan.poseCapacityRows;
        activeBatches.poseFold = plan.fold;
        if (!plan.sent) poseTexture.needsUpdate = true;
      } else if (totalPeople <= activeBatches.poseCapacity) {
        if (!plan.written) writeAppendTints(poseTexture.image.data, startRow, tints, addedPeople);
        if (!plan.sent) {
          if (uploadTexture) {
            const fold = activeBatches.poseFold,
              y0 = Math.floor(startRow / fold),
              y1 = Math.floor((totalPeople - 1) / fold) + 1;
            for (const _band of sendPoseRows(poseTexture, y0, y1, activeBatches.poseCapacityRows)) {
              // drain synchronously when appendCrowdBatches is called without prior pacing
            }
          } else {
            poseTexture.image.height = activeBatches.poseCapacityRows;
            poseTexture.clearUpdateRanges();
            poseTexture.needsUpdate = true;
          }
        }
      } else {
        const newCap = growCrowdCapacity(activeBatches.poseCapacity, totalPeople),
          newFold = foldOf(newCap),
          newRows = Math.ceil(newCap / newFold),
          newData = new Float32Array(CROWD_POSE_WIDTH * newFold * newRows * 4);
        if (startRow > 0) newData.set(poseTexture.image.data.subarray(0, startRow * CROWD_POSE_WIDTH * 4));
        writeAppendTints(newData, startRow, tints, addedPeople);
        poseTexture.dispose();
        poseTexture = new THREE.DataTexture(newData, CROWD_POSE_WIDTH * newFold, newRows, THREE.RGBAFormat, THREE.FloatType);
        poseTexture.needsUpdate = true;
        poseU.value = poseTexture;
        activeBatches.poseCapacity = newFold * newRows;
        activeBatches.poseCapacityRows = newRows;
        activeBatches.poseFold = newFold;
      }
    }

    activeBatches.people = totalPeople;
    if (totalPeople > activeBatches.distant.capacity) {
      const nextFarCap = growCrowdCapacity(activeBatches.distant.capacity, totalPeople);
      growCrowdBatch(scene, activeBatches.distant, nextFarCap);
      growCrowdBatch(scene, activeBatches.unshadowed, nextFarCap);
      growCrowdBatch(scene, activeBatches.remote, nextFarCap);
      growCrowdBatch(scene, activeBatches.remoteUnshadowed, nextFarCap);
    }

    activeBatches.pressCount += addedPressCount;
    if (activeBatches.pressCount > 0 && fars.length > 2) {
      if (!activeBatches.hasPress) {
        bakeWalksOnce(fars);
        const pressCap = growCrowdCapacity(0, activeBatches.pressCount);
        const [pressUnshadowed, press] = createFarCrowdPair(scene, fars[2], walkTextures[2], pressCap, crowdMaterial, 'Crowd press', false);
        activeBatches.press = press;
        activeBatches.pressUnshadowed = pressUnshadowed;
        activeBatches.batches.push(press, pressUnshadowed);
        activeBatches.hasPress = true;
      } else if (activeBatches.pressCount > activeBatches.press.capacity) {
        const nextPressCap = growCrowdCapacity(activeBatches.press.capacity, activeBatches.pressCount);
        growCrowdBatch(scene, activeBatches.press, nextPressCap);
        growCrowdBatch(scene, activeBatches.pressUnshadowed, nextPressCap);
      }
    }

    for (let i = 0; i < looks.length; i++) {
      if (!addedSizes[i]) continue;
      activeBatches.sizes[i] += addedSizes[i];
      let v = activeBatches.variants[i];
      if (!v) {
        v = makeVariant(i, activeBatches.sizes[i], activeBatches.mat, activeBatches.first, activeBatches.casting);
        activeBatches.variants[i] = v;
        if (figures[i]) raiseLook(v, activeBatches.batches);
        continue;
      }
      v.size = activeBatches.sizes[i];
      if (v.lod) {
        if (!v.lod.length) {
          v.lod = makeLookBatches(v, activeBatches.batches, growCrowdCapacity(0, v.size, { minHeadroom: 64, maxHeadroom: 1024 }));
        } else if (v.size > v.lod[0].capacity) {
          const nextLookCap = growCrowdCapacity(v.lod[0].capacity, v.size, { minHeadroom: 64, maxHeadroom: 1024 });
          for (const batch of v.lod) growCrowdBatch(scene, batch, nextLookCap);
        }
      }
    }

    activeBatches.groupCount = allGroups.length;
    activeBatches.groups = allGroups.slice();
    return activeBatches;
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
    appendCrowdBatches,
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
