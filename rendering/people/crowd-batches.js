/**
 * Instanced crowd batch management: caches crowd materials, warms near-figure shaders ahead of need, orders welded look geometries from a
 * worker pool, bakes distant/remote gait walk textures, and allocates the per-person pose texture and instanced draw/shadow batches. The
 * optional depth pass rejects hidden fragments before the much more expensive colour pass.
 *
 * ```js
 * const { buildBody } = createFigureBuilder(),
 *   { assembleFigure } = createFigureAssembler({ material });
 * const batches = createCrowdBatches({
 *   ...{ scene, crowdPose, buildCrowdLook: createCrowdLookBuilder({ buildBody }) },
 *   buildFigure: (look, seed, near, bodies) => assembleFigure(look, 'human', bodies[0], bodies[1] ?? null),
 * });
 * ```
 *
 * @level place
 * @need thousands of townspeople drawn in a few calls, each with a face and clothes near by
 * @module
 */

import * as THREE from 'three';
import { allCardOnly } from '../../geometry/rooms/card-only.js';
import { disposeView } from '../gpu/dispose-meshes.js';
import { crowdGeometry } from '../../geometry/people/crowd-geometry.js';

import { createHash } from '../../math/numbers/random.js';
import { EYE_R, HEAD } from '../../geometry/bodies/figure-bones.js';
import { heldAt } from '../../motion/people/hand-grasp.js';
import { HABITS } from '../../motion/people/crowd-idle.js';
import { armsOut, crowdBody, habitsClear } from '../../motion/crowds/habits-clear.js';
import { holdsOf } from '../../motion/crowds/held-things.js';

import { peopleOf } from '../../motion/crowds/crowd-kinds.js';

import { atOnce } from '../../runtime/frames/in-steps.js';
import { createWantedLooks } from './crowd-wanted-looks.js';
import { createCrowdDresser, lookSeed } from '../../geometry/people/crowd-dresser.js';
import { DEFAULT_CROWD_HAIR, DEFAULT_CROWD_LOOKS, DEFAULT_CROWD_SKINS } from '../../geometry/people/crowd-looks.js';
import { CROWD_BONES, CROWD_DYE, CROWD_PANTS, hairSwings } from '../../geometry/people/crowd-weld.js';
import { madeOfOthers, toBeSent } from '../../geometry/people/people-look.js';
import { CROWD_POSE_WIDTH } from '../../geometry/people/crowd-own.js';
import { crowdRig } from './crowd-rig.js';
import { drawHeadsIn } from './crowd-heads-shader.js';
import { planCrowdRows, planCrowdRowsAppend } from './crowd-rows.js';
import {
  appendBatchSteps,
  canAppendGroups,
  createLookBatches,
  makeCrowdVariant,
  sendFullPoseRows,
  sendPoseAppendPlan,
} from './crowd-append.js';
import { handSizeOf } from '../../geometry/people/figure-limbs.js';
import { lightCrowdInRooms } from './crowd-room-light.js';
import { onCardOnly } from '../gpu/textures.js';
import { applyCrowdSkinning, flushCrowdBatch } from './crowd-skinning.js';
import { buildFarCrowdBatches } from './crowd-far-batches.js';
import { createCrowdWarmFigure, createFarCrowdWarmFigures } from './crowd-warm.js';
import { bakeCrowdWalks } from './crowd-walks.js';

const defaultHash = createHash(42);

const dyed = look => ({ c1: CROWD_DYE, c2: CROWD_PANTS, shirt: CROWD_DYE, skin: 0xededed, hair: 0x0000ff, ...look });
const seedIn = (looks, i) => looks[i][2] ?? lookSeed(i);
const askedOf = ({ i, look }, looks, kinds) => [toBeSent(dyed(look), kinds), seedIn(looks, i)];
/**
 * What a worker is sent for the body that all of a crowd are drawn as from afar, the first look of its table: for `orderAhead`
 * (runtime/workers/figure-orders.js), so that it is under way before there is a crowd to ask for it.
 *
 * @param {Array<[string, object, number?]>} [looks=DEFAULT_CROWD_LOOKS] The table the crowd is going to be given.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {[look: object, seed: number]}
 */
export const walkerAsked = (looks = DEFAULT_CROWD_LOOKS, kinds) => askedOf({ i: 0, look: looks[0][1] }, looks, kinds);
/**
 * The same for every look of the table, for a crowd all of whom are seen as soon as it is there.
 *
 * @param {Array<[string, object, number?]>} [looks=DEFAULT_CROWD_LOOKS] The table the crowd is going to be given.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {[look: object, seed: number][]} One for each look, in the table's order.
 */
export const looksAsked = (looks = DEFAULT_CROWD_LOOKS, kinds) => looks.map(([, look], i) => askedOf({ i, look }, looks, kinds));

// How those of a look hold themselves (motion/crowds/crowd-pose.js): what is on their back, how far out an arm hangs beside a bag, the habits of their hands.
const ownWays = (look, { figures: [near], stands, habits }, breadth) => ({
  laden: !!look.laden,
  out: look.beside ? armsOut(near, breadth) : null,
  habits: habits ?? habitsClear(HABITS, stands ?? crowdBody(near), breadth, handSizeOf(look)),
});

/**
 * Creates a page-scoped instanced crowd batch manager holding cached crowd materials, pose texture, baked distant walks, lazily raised near
 * look batches, and worker look orders.
 * @param {object} config
 * @param {boolean} [config.releaseWalkPixels=true] - Whether the page lets go of the baked walks once the card has them; not for a world that goes on after a lost context without being raised anew.
 * @param {THREE.Object3D} config.scene Scene receiving instanced crowd meshes.
 * @param {() => THREE.Material} [config.createColourMaterial] Factory returning a fresh base colour material.
 * @param {(() => THREE.Material)|null} [config.createFarMaterial=null] Optional lighter material factory for far walk batches.
 * @param {(look: object, seed: number, near: boolean, bodies: object[]) => object} config.buildFigure Builds a rigged figure.
 * @param {(look: object, seed: number) => { far: object, figures: object[] }} config.buildCrowdLook Synchronous look builder.
 * @param {((look: object, seed: number) => { done: Promise<any>, bodies?: object })|null} [config.orderCrowdLook=null]
 *   Optional worker look orderer.
 * @param {() => number} [config.looksAtOnce] How many looks may be out with the workers at once (crowd-wanted-looks.js).
 * @param {Function} config.crowdPose Crowd poser function used for baking distant walk clips.
 * @param {Array<[string, object]>} [config.looks=DEFAULT_CROWD_LOOKS] Look table `[name, figureLookSpec]`.
 * @param {number[]} [config.skins=DEFAULT_CROWD_SKINS] Default skin hex palette.
 * @param {number} [config.clothRadius=15] Metres within which to distinguish similar outfits on arrival. Zero keeps only the kin rule.
 * @param {number[]} [config.seconds] Second colours of their clothes, where their people have none of their own (`DEFAULT_CROWD_SECOND`).
 * @param {number[]} [config.hair=DEFAULT_CROWD_HAIR] Default hair hex palette.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] Seeded 2D hash for look and palette picking.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [config.kinds] The world's own list of kinds, where a page has more than one world: a crowd's
 *   people (`motion/crowds/crowd-kinds.js`) is read there, or on the page's list.
 * @param {Record<string, string[]>} [config.byRole=DEFAULT_CROWD_ROLES] Civilians' looks by the part they play.
 * @param {string} [config.bearer=DEFAULT_CROWD_BEARER] The bearer's look where a people has none of its own.
 * @param {((group: object, member: object, index: number, pick: Function) => number)|null} [config.pickLook=null] Picks a look, in place of
 *   the peoples' rows.
 * @param {boolean} [config.softHairline=false] Whether hair and brows run out into the skin's own colour, for bodies made so (figure-body.js, `softHairline`).
 * @param {((group: object, member: object, index: number, pick: Function, look: number) => [number, number])|null} [config.pickSkinHair=null]
 *   Optional custom `[skinHex, hairHex]` picker for a people without its own, told the number of the member's look.
 * @param {{ task: (step: Function) => Function } | null} [config.budget=null] Optional shared frame budget pacing look installs.
 * @param {boolean | (() => boolean)} [config.farPress=false] Allocate packed press batches for every member (`getPressFrom`).
 * @param {boolean | (() => boolean)} [config.farMass=false] Allocate minimal distant mass batches for every member (`getMassFrom`).
 * @param {((texture: THREE.Texture) => void) | null} [config.uploadTexture=null] Optional texture uploader for banded pose uploads.
 * @param {() => boolean} [config.warmWhile=() => false] Whether the frames drawn are unseen (a scene's curtain): `refreshWarm()` then draws
 *   the near stand-in for the shader compiler (`createCrowdWarmFigure`).
 * @param {{ value: THREE.Color } | null} [config.roomLight=null] The light of the rooms those `inRoom` are in (crowd-room-light.js).
 * @param {boolean} [config.nearHeads=false] Whether the nearest are given heads of their own (crowd-heads.js), under which the bodies' plain ones are
 *   drawn in.
 * @param {{ orderFirst: () => void, standIn: () => Promise<unknown> } | null} [config.heads=null] Those heads (`crowdHeadsAtFirst`), made ready with the
 *   crowd: `orderWalker` has the first of them made, and from `walkerOrdered` on it hangs unseen in the scene.
 * @param {(() => Promise<unknown>) | null} [config.fetchMaker=null] Fetches what the page makes a body with itself, where that comes later than the page's
 *   first script: `walkerOrdered` waits for it.
 * @param {number} [config.bandBytes] The most bytes of the pose texture sent to the graphics card in one step.
 */
export function createCrowdBatches({
  scene,
  releaseWalkPixels = true,
  createColourMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }),
  createFarMaterial = null,
  buildFigure,
  buildCrowdLook,
  orderCrowdLook = null,
  looksAtOnce = () => Infinity,
  crowdPose,
  looks: table = DEFAULT_CROWD_LOOKS,
  skins = DEFAULT_CROWD_SKINS,
  hair = DEFAULT_CROWD_HAIR,
  seconds,
  hash = defaultHash,
  kinds,
  byRole,
  bearer,
  pickLook = null,
  pickSkinHair = null,
  softHairline = false,
  budget = null,
  farPress = false,
  farMass = false,
  uploadTexture = null,
  bandBytes: defaultBandBytes = 4 << 20,
  warmWhile = () => false,
  clothRadius,
  heads = null,
  nearHeads = !!heads,
  fetchMaker = null,
  roomLight = null,
}) {
  const pressForEveryone = () => (typeof farPress === 'function' ? farPress() : farPress);
  const massForEveryone = () => (typeof farMass === 'function' ? farMass() : farMass);
  const dresser = createCrowdDresser({ looks: table, kinds, byRole, bearer, pickLook }),
    { looks } = dresser, // the table with what the peoples bring to it; it grows as crowds of new ones are planned
    seedOf = i => seedIn(looks, i),
    rowOptions = { dresser, clothRadius, hash, pickSkinHair, skins, hair, seconds, nearHeads },
    resolveBandBytes = () => (typeof defaultBandBytes === 'function' ? defaultBandBytes() : defaultBandBytes),
    crowdRows = (groups, slice) => planCrowdRows(groups, rowOptions, slice);
  let poseTexture = null,
    activeBatches = null,
    showWarm = null,
    held = false;
  const poseU = { value: null },
    farWarmed = new Set(),
    farWarm = [],
    materials = new Map(),
    figures = [],
    walkTextures = [];

  const wanted = createWantedLooks({
    order: orderCrowdLook && (v => orderCrowdLook(...askedOf(v, looks, kinds))),
    isMade: i => !!figures[i],
    getAtOnce: looksAtOnce,
  });

  // The prepass needs only the fronts of a double-sided rig. The full colour draw still writes depth for exposed
  // backs (cloaks, for instance). Keep both sides for the sparse baked silhouettes, where either face can cover a rank.
  function baseMaterial(pass, walk, colourWrites) {
    if (pass === 'distance') return new THREE.MeshDistanceMaterial();
    if (pass !== 'colour') return new THREE.MeshDepthMaterial(); // the shadow map's own depth (r187 reads it natively, unpacked)
    if (colourWrites) return walk && createFarMaterial ? createFarMaterial() : createColourMaterial();
    const colour = materials.get('colour:' + (walk?.uuid ?? '')) ?? materials.get('colour:');
    const side = colour?.side ?? THREE.DoubleSide;
    return new THREE.MeshBasicMaterial({
      colorWrite: false,
      fog: false,
      side: !walk && colour?.depthWrite && side === THREE.DoubleSide ? THREE.FrontSide : side,
    });
  }

  function makeMaterial(pass, walk, colourWrites = true) {
    const distant = !!walk,
      depthOnly = pass === 'colour' && !colourWrites,
      material = baseMaterial(pass, walk, colourWrites),
      compile = material.onBeforeCompile,
      ownKey = material.customProgramCacheKey;
    material.customProgramCacheKey = () =>
      ownKey.call(material) +
      (distant ? ':crowd-walk' : ':crowd-rig') +
      (depthOnly ? ':depth-first' : '') +
      (nearHeads && !walk ? ':near-heads' : '') +
      (softHairline ? ':soft-hairline' : '') +
      (roomLight && pass === 'colour' && !depthOnly ? ':in-rooms' : '');
    material.onBeforeCompile = (shader, r) => {
      compile.call(material, shader, r);
      const depth = pass !== 'colour' || depthOnly;
      applyCrowdSkinning(shader, { poseUniform: poseU, walk, depth, paletteOffset: CROWD_BONES * 3, softHairline });
      if (roomLight && !depth) lightCrowdInRooms(shader, roomLight);
      if (nearHeads && !walk) drawHeadsIn(shader, { paletteOffset: CROWD_BONES * 3 });
    };
    return material;
  }

  function crowdMaterial(pass = 'colour', walk = null, colourWrites = true) {
    const key = pass + ':' + (walk?.uuid ?? '') + (colourWrites ? '' : ':depth-first');
    if (!materials.has(key)) materials.set(key, makeMaterial(pass, walk, colourWrites));
    return materials.get(key);
  }

  // The body all are drawn as from afar, the first of the near heads and what the page makes a body with are made ready together.
  function orderWalker() {
    wanted.send({ i: 0, look: looks[0][1] });
    heads?.orderFirst();
    fetchMaker?.().catch(() => {}); // a failure is told to whoever waits for it
  }
  function walkerOrdered() {
    const { done } = wanted.orderOf(0) ?? {};
    heads?.standIn();
    return fetchMaker ? Promise.all([done, fetchMaker()]) : done;
  }

  function lookFigure(i, look) {
    if (figures[i]) return figures[i];
    const made = wanted.orderOf(i)?.bodies || buildCrowdLook(dyed(look), seedOf(i)),
      figure = buildFigure(dyed(look), seedOf(i), false, [made.far]),
      rig = crowdRig(figure);
    wanted.settle(i);
    if (look.headSize) rig.bones[HEAD].scale.setScalar(look.headSize);
    figure.root.removeFromParent();
    figure.lo.geometry.dispose();
    const hand = rig.boneInverses[14].elements,
      fist = look.fist ? heldAt(figure.sx, 1, look.fist) : null,
      grip = fist && [fist[0] + hand[12], fist[1] + hand[13], hand[14]];
    return (figures[i] = {
      head: figure.head,
      lidA: figure.lidA,
      cloak: figure.cloak,
      tall: look.h || 1,
      rig,
      // (their arrays are only on the card once they were drawn: a crowd raised anew draws views of the same)
      geos: allCardOnly(made.figures.map(arrays => crowdGeometry(arrays))),
      grip,
      clear: figure.armClear,
      own: ownWays(look, made, figure.sx),
      holds: holdsOf(look, figure.sx, rig.sockets[EYE_R]),
    });
  }

  function bakeWalksOnce(fars) {
    if (walkTextures.length >= fars.length) return;
    const missing = fars.slice(walkTextures.length);
    const baked = bakeCrowdWalks(missing, lookFigure(0, looks[0][1]), crowdPose);
    if (releaseWalkPixels) for (const texture of baked) onCardOnly(texture);
    walkTextures.push(...baked);
  }

  const makeLookBatches = (v, batches, capacity) => createLookBatches(scene, figures, v, { batches, capacity, poses: poseU });

  function raiseLook(v, batches) {
    if (v.lod) return;
    const { head, lidA, cloak, rig, grip, clear, own, holds } = lookFigure(v.i, v.look);
    Object.assign(v, {
      head,
      lidA,
      cloak,
      rig,
      grip,
      clear,
      own,
      holds,
      firewood: !!v.look.gear?.includes('firewood'),
      carryBend: v.look.carryBend ?? 0,
      manyArmed: rig.more.length > 0,
      hairSwings: hairSwings(v.look),
      whole: toBeSent(v.look, kinds), // what a near head is made from, by a worker that knows of no people
      ownParts: madeOfOthers(v.look, kinds), // no near head has them: it is a common person's (crowd-heads.js)
    });
    v.lod = makeLookBatches(v, batches, v.size);
  }

  function dropCrowdBatches() {
    if (!activeBatches) return;
    for (const { mesh, first, shadow } of activeBatches.batches) {
      if (shadow) {
        shadow.removeFromParent();
        disposeView(shadow.geometry);
        shadow.dispose();
      }
      if (first) {
        first.removeFromParent();
        first.dispose();
      }
      mesh.removeFromParent();
      disposeView(mesh.geometry);
      mesh.dispose();
    }
    poseTexture?.dispose();
    poseTexture = null;
    poseU.value = null;
    activeBatches = null;
    wanted.clear();
  }

  // What the looks are drawn from, once no crowd will be raised again.
  function letGoLooks() {
    for (const { geos } of Object.values(figures)) for (const geometry of geos) geometry.dispose();
  }

  const holdLooks = on => (held = on);

  // whether somebody in view still stands as the bare walker, their own look being made: a curtain waits for it
  const looksWanted = () => wanted.waits();

  function installLook(v) {
    raiseLook(v, activeBatches.batches);
    wanted.drop(v);
  }

  const pacedInstall = budget ? budget.task(v => installLook(v)) : v => (installLook(v), true);

  function raiseWantedLook() {
    const next = held ? null : wanted.due();
    if (next) pacedInstall(next);
  }

  async function raiseWantedLooks() {
    const [due] = await Promise.all([wanted.allMade(), heads?.standIn()]);
    held = false;
    due.forEach(installLook);
  }

  const sendPoses = (rows, bandBytes = resolveBandBytes()) => sendFullPoseRows(rows, uploadTexture, bandBytes);
  const makeVariant = (i, size, mat, first, casting) =>
    makeCrowdVariant(looks, i, { size, material: mat, first, casting, seed: seedOf(i) });
  // (people with more than two arms need rows of their own in the pose texture: it is planned whole again for them)
  const canAppend = allGroups =>
    canAppendGroups(activeBatches, poseTexture, allGroups) &&
    !activeBatches.manyArmed &&
    !allGroups.slice(activeBatches.groupCount).some(crowd => !crowd.beasts && dresser.dress(crowd).manyArmed);
  const crowdRowsAppend = (newGroups, slice) =>
    planCrowdRowsAppend(newGroups, { ...rowOptions, previous: activeBatches?.groups }, activeBatches?.people ?? 0, slice);
  const sendPoseAppend = (plan, bandBytes = resolveBandBytes()) =>
    sendPoseAppendPlan(activeBatches, poseTexture, plan, uploadTexture, bandBytes);

  // A plan may be abandoned. Only installed rows keep their new dyes, so an
  // append or rebuild will never change a coat halfway through a walk.
  function keepDyes(groups, from, dyes) {
    for (const [member, hex] of dyes) member.c1.setHex(hex);
    for (let i = from; i < groups.length; i++) if (groups[i].tones) groups[i].tones = null;
  }

  function buildCrowdBatches(fars, allGroups, rows = null) {
    rows ??= atOnce(crowdRows(allGroups));
    dropCrowdBatches();
    const { people, fold, data, sizes, members, lookOf, paces, strides, pressCount = 0, manyArmed = false } = rows;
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
    keepDyes(allGroups, 0, rows.dyes);
    for (let row = 0; row < people; row++) {
      const g = members[row];
      g.look = lookOf[row];
      g.row = row;
      g.lod = 0;
      g.dir = g.yaw;
      g.pace = paces[row];
      g.stride = strides[row];
    }
    const height = data.length / (CROWD_POSE_WIDTH * fold * 4);
    poseTexture = rows.texture ?? new THREE.DataTexture(data, CROWD_POSE_WIDTH * fold, height, THREE.RGBAFormat, THREE.FloatType);
    poseU.value = poseTexture;
    const mat = crowdMaterial(),
      first = crowdMaterial('colour', null, false),
      casting = [crowdMaterial('depth'), crowdMaterial('distance')];
    showWarm ??= createCrowdWarmFigure(scene, mat, casting, first);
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
    const farBatches = buildFarCrowdBatches(
      scene,
      { fars, walkTextures, crowdMaterial },
      { people, press: pressCapacity, mass: massCapacity },
      batches,
    );
    // the far tiers' stand-ins: one for each material and pass not warmed by an earlier build
    const showFar = createFarCrowdWarmFigures(scene, Object.values(farBatches), farWarmed);
    if (showFar) farWarm.push(showFar);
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
      manyArmed,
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
    plan ??= atOnce(crowdRowsAppend(allGroups.slice(activeBatches.groupCount)));
    const from = activeBatches.groupCount;
    const next = yield* appendBatchSteps({
      scene,
      activeBatches,
      poseTexture,
      poseU,
      fars,
      allGroups,
      plan,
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
    if (next) {
      keepDyes(allGroups, from, plan.dyes);
      poseTexture = next;
    }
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
    /** Draws the near and far stand-ins for the shader compiler while `config.warmWhile()` holds, hides it otherwise: the updater asks every frame. */
    refreshWarm: () => {
      const on = warmWhile();
      showWarm?.(on);
      for (const show of farWarm) show(on);
    },
    appendCrowdBatches: (fars, allGroups, plan = null) => atOnce(appendCrowdSteps(fars, allGroups, plan)), // at once
    appendCrowdSteps,
    bakeWalksOnce,
    buildCrowdBatches,
    canAppend,
    crowdMaterial,
    crowdRows,
    crowdRowsAppend,
    rowsAtOnce: atOnce,
    sendPoseAppend,
    sendPoses,
    dropCrowdBatches,
    letGoLooks,
    flushCrowdBatch,
    holdLooks,
    looksWanted,
    orderWalker,
    /** The row of a crowd's people by its name; one that nobody has told of is refused. */
    peopleOf: name => peopleOf(name, kinds),
    raiseWantedLook,
    raiseWantedLooks,
    walkerOrdered,
    orderLook: wanted.send,
    wantLook: wanted.want,
  };
}
