/**
 * Schedules, moves, culls and batches crowds and herds across detail levels.
 * @module
 */

import * as THREE from 'three';
import { FALLEN } from '../../motion/walking/body-poses.js';
import { clamp, TAU } from '../../math/numbers/scalar.js';
import { placeAt, placement } from '../../geometry/builder/placement.js';
import { holdAt } from '../../motion/crowds/crowd-hold.js';
import { headAtHalt, peckAt } from '../../motion/herds/crowd-herd.js';
import { createHoursAway } from '../../motion/crowds/crowd-hours.js';
import { slopeUnder } from '../../motion/animals/beast-slope.js';
import { crowdMotion } from '../../motion/crowds/crowd-pose.js';
import { leadTo } from '../../motion/towns/dogs-on-leads.js';
import { easeHeading, keptOffStage, followRoutine as routineAt } from '../../motion/crowds/crowd-routine.js';
import { trekToWater } from '../../motion/herds/crowd-water.js';
import { CROWD_FAR_FRAMES, CROWD_FAR_SIT, CROWD_FAR_STILL, CROWD_FAR_STILLS } from './crowd-rig.js';
import { poseRowFor, uploadCrowdPoses } from './crowd-rows.js';
import { boundCrowdBatch, openCrowdBatch } from './crowd-batch-bounds.js';
import { createCrowdMinding, gradeAhead, standOnGround, turnPerson } from './crowd-minding.js';
import { createMassPacer, flushCrowdBatch } from './crowd-skinning.js';
import { crowdLens, crowdTier } from './crowd-levels.js';

const MIDDLE = 0.92; // metres to the middle of a person of full size, about which it is looked for in the view

export { registerCrowd, registerCrowdPaced } from './crowd-register.js';
export { crowdLens, crowdLevel } from './crowd-levels.js';

/** Pitch tilt (radians) of a fallen figure at `fall = 1` (face-up) or `-1` (face-down). */
export const CROWD_FALL_TILT = FALLEN.tilt;

const BEAST_TURN = 2.5, // heading ease rate for herd beasts (1/s),
  CURVE_TURN = 12, // and on a way that is a curve itself,
  TURNS_MOST = 1.7, // the most one turns in a second, radians,
  UNSEEN_BEAST = 0.25; // and the seconds undrawn after which it simply faces as it should
const SLOPES2 = 140 ** 2; // squared metres within which a beast is tipped to the slope it stands on
const HERD_AHEAD = 90; // metres beyond draw range to prefetch herd casts while approaching, and to let a herd's buffers go while leaving
const LOOK_AHEAD = 75; // metres within which near look geometries are requested
const REMOTE_FROM = 95;
const REMOTE_EDGE = 5;
const PRESS_FRONT = 18; // metres within which a press-1 front rank promotes to close skinned detail
const PRESS_CLOSE = 11; // metres within which a press-2 deep member promotes from packed press to remote
const FITS_A_FRAME = 60;
const NEAREST = 3; // the finest body's level (`g.lod`)
const _cc = new THREE.Color();

// What someone's eyes are on: who stands about with a telephone in their hand looks at it (crowd-pose.js).
const minds = ({ look, holds }, focus, speed) =>
  holds?.ear && (focus === 'phone' || (focus === 'wait' && speed < 0.2))
    ? 'calls'
    : look?.phone && focus !== 'talk' && speed < 0.2
      ? 'phone'
      : focus;

/**
 * Creates a crowd updater that allocates nothing per frame.
 * @param {object} config The viewer, the clock, the crowds and the numbers a preset sets, which are asked for each frame so that a change
 *   of preset holds at once. `getVisitorSeen()` says whether the camera is a visitor on foot, whom people look at and walk round
 *   (crowd-company.js), and `isBlocked(x, z, space)` whether something stands at a place, so no one steps aside into it. Each new
 *   `getClearing(crowd)` stage `{ x, z, r }` hides members inside it until it clears and they are out of view.
 * @param {THREE.Camera} config.camera The viewer.
 * @param {THREE.WebGLRenderer | null} [config.renderer=null] The renderer, asked whether shadows are on.
 * @param {() => number} config.getTime The clock, seconds.
 * @param {() => ?{ x: number, z: number, speed: number, gust: number }} [config.getWind] The wind where the eye is (motion/weather/wind.js), which their hanging hair
 *   and their cloaks answer; null indoors. Still air by default.
 * @param {() => number} [config.getFrame] The number of the frame.
 * @param {() => boolean} [config.getShadowsEnabled] Whether anything casts shadows now.
 * @param {() => THREE.Vector3} config.getLightDir The direction towards the sun or moon.
 * @param {() => number} [config.getWaterLevel] The height of the water that mirrors, metres.
 * @param {() => number} [config.getShadowRange] How far the near shadow map reaches, metres.
 * @param {() => number} [config.getShadowFar] How far the far one reaches, metres.
 * @param {() => object} config.getSpace The place the visitor is in: its `id`, `ground(x, z)` and colliders.
 * @param {() => number} [config.getCrowdQuality] The share of the people shown, 0 to 1.
 * @param {() => number} [config.getDetailScale] How far out the finer bodies reach, as a share, 0.25 or more.
 * @param {() => number} [config.getMaxLod] The finest body allowed: 3 near, 2 medium, 1 light.
 * @param {() => number} [config.getMaxRigged] The most people with bones of their own in a frame.
 * @param {() => boolean} [config.getStaggerLightPoses] Pose the light bodies by turns, not all each frame.
 * @param {() => number} [config.getRemoteScale] How far out the plainest bodies start, as a share, 0.1 or more.
 * @param {() => number} [config.getLeastRange] Metres to which every crowd is drawn, though its own `range` is less (0).
 * @param {() => boolean} [config.getPressed] Whether who stands deep in a press is drawn in its packed forms; false gives everybody the
 *   body of their distance.
 * @param {() => number} [config.getCastWithin] Metres within which a person throws a shadow.
 * @param {() => number} [config.getPressFrom] Metres from which a packed crowd is drawn with its lighter bodies.
 * @param {() => number} [config.getMassFrom] Metres from which a person is drawn in the farthest batch, that of the mass.
 * @param {() => number} [config.getMassEvery] Every how many frames the mass is laid anew.
 * @param {() => boolean} [config.getDepthFirst] Draw a crowd's depth before its colours, which spares shading what is hidden.
 * @param {object[]} config.crowds The crowds (`registerCrowd`).
 * @param {object} config.batches What draws them (`createCrowdBatches`).
 * @param {object} config.visibility Culls them for the view and its shadows.
 * @param {object} config.alarms What startles them (`createCrowdAlarms`).
 * @param {Function} config.crowdPose Writes one person's pose into its row.
 * @param {Function | null} [config.fitWalk=null] Shortens a walk that something has come to stand in.
 * @param {object | null} [config.herds=null] Draws and moves the crowds that are animals.
 * @param {(hours: string) => number} [config.getAwayShare] The share indoors now of those who keep the hours so named: a crowd's own
 *   (`''` when it names none), and a member's besides, as `'market'` for those who sell and buy (motion/crowds/crowd-hours.js).
 * @param {() => boolean} [config.isTwilight] Whether it is dusk or dawn, when people come and go.
 * @param {() => boolean} [config.isClockTurned] Whether the hour was set by hand, so that everybody is put where they belong at once.
 * @param {(lead: number, trips: number) => number} [config.getWaterShare] How far a herd is on its way to water.
 * @param {(camera: THREE.Camera, view: object) => boolean} [config.shouldReflect] Whether water shows them this frame.
 * @param {(crowd: object) => boolean} [config.isGateOpen] Whether a crowd is out at all.
 * @param {() => object | null} [config.getWatchTarget] Whom everybody near looks at.
 * @param {Function | null} [config.onFootShade=null] Called with each near foot, to lay a contact shadow under it.
 * @param {Function | null} [config.onMemberSeen=null] Called with each person in view who can be named.
 * @param {ReturnType<typeof import('./crowd-heads.js').createCrowdHeads> | null} [config.nearHeads=null] Gives the nearest heads of their own.
 */
export function createCrowdUpdater({
  camera,
  renderer = null,
  getTime,
  getWind = () => null,
  getFrame = () => 0,
  getShadowsEnabled = () => !!renderer?.shadowMap?.enabled,
  getLightDir,
  getWaterLevel = () => 0,
  getShadowRange = () => 120,
  getShadowFar = () => 520,
  getSpace,
  getCrowdQuality = () => 1,
  getDetailScale = () => 1,
  getMaxLod = () => 3,
  getMaxRigged = () => Infinity,
  getStaggerLightPoses = () => false,
  getRemoteScale = () => 1,
  getLeastRange = () => 0,
  getPressed = () => true,
  getCastWithin = () => Infinity,
  getPressFrom = () => Infinity,
  getMassFrom = () => Infinity,
  getMassEvery = () => 1,
  getDepthFirst = () => true,
  crowds,
  batches,
  visibility,
  alarms,
  crowdPose,
  fitWalk = null,
  herds = null,
  getAwayShare = () => 0,
  isTwilight = () => false,
  isClockTurned = () => false,
  getWaterShare = () => 0,
  shouldReflect = () => false,
  isGateOpen = () => true,
  getWatchTarget = () => null,
  getClearing = () => null,
  getVisitorSeen = () => false,
  isBlocked = () => false,
  onFootShade = null,
  onMemberSeen = null,
  nearHeads = null,
}) {
  const view = {
    t: 0,
    dt: 0,
    shadows: false,
    reflect: false,
    posed: 0,
    lens: 1,
    detailInvSq: 1,
    detailMore: 1, // how much further than their own distances the finer bodies reach, 1 at least
    leastRange: 0,
    pressed: true,
    remoteIn: 0,
    remoteOut: 0,
    castWithinSq: Infinity,
    pressFromSq: Infinity,
    massFromSq: Infinity,
  };
  const minding = createCrowdMinding({ isBlocked }),
    { here } = minding;
  const hours = createHoursAway(getAwayShare);
  const motion = crowdMotion();
  motion.regard = here;
  const place = placement();

  let currentSpace = null,
    currentWind = null,
    currentLight = null,
    currentWater = 0,
    currentShadowRange = 120,
    currentShadowFar = 520,
    currentFrame = 0;

  // Packed rows change owners as figures enter or leave the rigged tiers. Remember only last update's light rows.
  const lightOwners = [];
  const massPacer = createMassPacer();
  let staggerLight = false,
    riggedScale = 1,
    poseTextureId = -1,
    poseParity = 0,
    refreshMass = true,
    massPad = 0,
    groupNonMass = false;

  function viewFrame() {
    const eye = camera.position;
    currentSpace = getSpace();
    currentWind = getWind();
    currentLight = getLightDir();
    currentWater = getWaterLevel();
    currentShadowRange = getShadowRange();
    currentShadowFar = getShadowFar();
    currentFrame = getFrame();
    const now = getTime();
    staggerLight = getStaggerLightPoses();
    const textureId = batches.poseTexture?.id;
    if (!staggerLight || textureId !== poseTextureId || now < view.t || now - view.t > 0.05) lightOwners.length = 0;
    else if (lightOwners.length > view.posed) lightOwners.length = view.posed;
    poseTextureId = textureId;
    poseParity ^= 1;
    view.dt = Math.min(0.1, Math.max(0, now - view.t));
    view.t = now;
    view.shadows = getShadowsEnabled();
    view.posed = 0;
    const lens = crowdLens(camera),
      maxRigged = getMaxRigged(),
      detailScale = Math.max(0.25, getDetailScale()) * (Number.isFinite(maxRigged) ? riggedScale : 1),
      remoteScale = Math.max(0.1, getRemoteScale()),
      inside = (REMOTE_FROM - REMOTE_EDGE) * lens * remoteScale,
      outside = (REMOTE_FROM + REMOTE_EDGE) * lens * remoteScale;
    view.lens = lens;
    view.maxLod = clamp(Math.floor(getMaxLod()), 0, 3);
    view.remoteScale = remoteScale;
    view.detailInvSq = 1 / (detailScale * detailScale);
    view.detailMore = Math.max(1, detailScale);
    view.leastRange = getLeastRange();
    view.pressed = getPressed();
    view.remoteIn = inside * inside;
    view.remoteOut = outside * outside;
    const castWithin = getCastWithin() * lens;
    view.castWithinSq = castWithin * castWithin;
    const pressFrom = getPressFrom() * lens;
    view.pressFromSq = pressFrom * pressFrom;
    const massFrom = getMassFrom() * lens;
    view.massFromSq = massFrom * massFrom;
    if (view.shadows) visibility.updateShadowFrame(currentLight, eye.x, currentSpace.ground(eye.x, eye.z), eye.z);
    visibility.updateFrustum(camera);
    view.reflect = shouldReflect(camera, visibility.view);
  }

  // whether a figure at this point is near enough the camera to cast (`getCastWithin`)
  function castsNear(x, y, z) {
    const eye = camera.position;
    return (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 <= view.castWithinSq;
  }

  const rangeOf = crowd => Math.max(crowd.range, view.leastRange);
  const followRoutine = member => routineAt(member, view.t, here, headAtHalt);

  function drawBeast(herd, member) {
    const { x, y, z } = here,
      t = view.t,
      radius = 2.1 * member.s,
      mid = y + 0.8 * member.s,
      casts =
        view.shadows &&
        castsNear(x, mid, z) &&
        visibility.castsShadow(x, mid, z, radius, currentLight, currentShadowRange, currentShadowFar);
    if (!visibility.inView(x, mid, z, radius, view.reflect, casts, currentLight, currentWater)) return;
    member.dir = easeHeading(
      member.dir,
      here.yaw,
      t - member.lastSeen,
      member.curved ? CURVE_TURN : BEAST_TURN,
      UNSEEN_BEAST,
      member.turnsMost || TURNS_MOST,
    );
    member.lastSeen = t;
    const eye = camera.position,
      dx = x - eye.x,
      dy = y - eye.y,
      dz = z - eye.z;
    here.seen = dx * dx + dy * dy + dz * dz;
    if (herd.peck && here.rest === 0 && here.head > 0) here.head = peckAt(t + member.ph, here.head);
    place.x = x;
    place.y = y;
    place.z = z;
    place.s = member.s;
    place.ry = member.dir;
    place.rx =
      here.seen < SLOPES2 * view.detailMore * view.detailMore && member.ground === undefined
        ? slopeUnder(member, here, currentSpace, t)
        : 0;
    here.clock = t;
    herds.herdBeast(herd, place, here, member.c1, member, casts);
  }

  function settleOut(member, wanted, tall = 1) {
    if (member.out >= 0 && !isClockTurned() && !member.remote) {
      const scale = member.s * tall;
      if (visibility.inView(here.x, here.y + MIDDLE * scale, here.z, 0.12 + 1.05 * scale, view.reflect, false, currentLight, currentWater))
        return;
    }
    member.out = wanted ? 1 : 0;
  }

  function drawPerson(member, kind, crowdPress, crowdPressShadow, intermediate) {
    const active = batches.batches,
      { variants, distant, unshadowed, remote, remoteUnshadowed } = active,
      { x, y, z, speed, focus } = here,
      t = view.t,
      eye = camera.position,
      variant = variants[member.look],
      scale = member.s * variant.tall,
      radius = 0.12 + (1.05 + (variant.holds?.reach ?? 0)) * scale,
      press = view.pressed ? crowdPress || member.press : 0,
      casts =
        view.shadows &&
        (press < 2 || (crowdPressShadow && member.pressShadow)) &&
        castsNear(x, y + MIDDLE * scale, z) &&
        visibility.castsShadow(x, y + MIDDLE * scale, z, radius, currentLight, currentShadowRange, currentShadowFar);
    const distanceSquared = (x - eye.x) ** 2 + (y + MIDDLE * scale - eye.y) ** 2 + (z - eye.z) ** 2;
    const pad = active.farMass && distanceSquared > view.massFromSq ? massPad : 0;
    if (!visibility.inView(x, y + MIDDLE * scale, z, radius + pad, view.reflect, casts, currentLight, currentWater)) return;
    const inCamera = visibility.inCamera !== false;
    let batch = null;
    if (press) {
      const pressLens = view.lens * view.remoteScale,
        lens2 = pressLens * pressLens,
        useMass = active.farMass && distanceSquared > view.massFromSq,
        pressBatch = useMass ? active.mass : active.press || remote,
        pressUnshadowed = useMass ? active.massUnshadowed : active.pressUnshadowed || remoteUnshadowed;
      if (press >= 2) {
        member.lod = 0;
        member.remote = true;
        batch =
          distanceSquared > PRESS_CLOSE * PRESS_CLOSE * lens2 ? (casts ? pressBatch : pressUnshadowed) : casts ? remote : remoteUnshadowed;
      } else if (distanceSquared > PRESS_FRONT * PRESS_FRONT * lens2) {
        member.lod = 0;
        member.remote = true;
        batch = casts ? pressBatch : pressUnshadowed;
      }
    }
    if (!batch) {
      member.lod = view.maxLod ? Math.min(view.maxLod, crowdTier(distanceSquared * view.detailInvSq, member.lod, view.lens)) : 0;
      if (!variant.lod) {
        if (view.maxLod && inCamera && (member.lod || distanceSquared < (LOOK_AHEAD * view.lens * view.detailMore) ** 2))
          batches.wantLook(variant, distanceSquared);
        member.lod = 0;
      }
      if (inCamera && member.lod && !member.fall && onFootShade) onFootShade(x, y, z, scale, distanceSquared);
      member.remote = !member.lod && distanceSquared > (member.remote ? view.remoteIn : view.remoteOut);
      batch = member.lod
        ? variant.lod[3 - member.lod]
        : member.remote
          ? active.farMass && distanceSquared > view.massFromSq
            ? casts
              ? active.mass
              : active.massUnshadowed
            : active.farPress && distanceSquared > view.pressFromSq
              ? casts
                ? active.press
                : active.pressUnshadowed
              : casts
                ? remote
                : remoteUnshadowed
          : casts
            ? distant
            : unshadowed;
    }
    const isMass = active.farMass && (batch === active.mass || batch === active.massUnshadowed);
    if (!isMass) groupNonMass = true;
    else if (!refreshMass) return;
    const drawColour = inCamera || !batch.shadowRows;
    turnPerson(member, here, t);
    let phase = (here.travel / member.stride + 0.002 * member.ph + member.steps) % 1;
    if (phase < 0) phase += 1;
    let poseRow;
    if (member.lod) {
      poseRow = poseRowFor(view.posed, variant.manyArmed, active.poseFold);
      // (what lies in the rows between belongs to nobody any more)
      if (variant.manyArmed) for (let row = view.posed; row < poseRow + 2; row++) lightOwners[row] = -1;
      view.posed = poseRow + (variant.manyArmed ? 2 : 1);
      let reuse = false;
      if (staggerLight) {
        reuse = member.lod === 1 && (poseRow & 1) === poseParity && lightOwners[poseRow] === member.row;
        lightOwners[poseRow] = member.lod === 1 ? member.row : -1;
      }
      // Keep integrating the walk. Only grips driving carried objects need an unseen pose.
      if (intermediate && !member.held) {
        if (staggerLight) lightOwners[poseRow] = -1;
      } else if (!reuse) {
        motion.t = t;
        motion.phase = phase;
        motion.speed = speed;
        motion.step = here.step;
        motion.aside = here.aside;
        motion.stepping = member.stepping;
        motion.ground = 0;
        if (speed > 0 && (member.ground === undefined || member.onGround)) motion.ground = gradeAhead(member, here, currentSpace);
        motion.focus = focus;
        motion.x = x;
        motion.z = z;
        motion.yaw = member.dir;
        motion.kind = kind;
        motion.wind = currentWind;
        motion.stage = alarms.stage;
        motion.alarm = alarms.agitationAt(x, z, t);
        motion.start = alarms.startOf(x, z, t, member.ph);
        if (member.leash) leadTo(member, here, scale);
        crowdPose(member, variant, poseRow, motion, batches.poseTexture.image.data);
      }
    } else {
      const still = CROWD_FAR_STILLS.indexOf(focus),
        clip = still >= 0 ? CROWD_FAR_SIT : speed < 0.06 ? 0 : speed < 1 ? 1 : speed < 1.55 ? 2 : speed < 2.3 ? 3 : 4;
      const beat = clip ? (here.step < 0 ? 1 - phase : phase) : ((t * 0.87) / (TAU * 2) + 0.01 * member.ph) % 1;
      poseRow =
        clip === CROWD_FAR_SIT
          ? clip * CROWD_FAR_FRAMES + still * CROWD_FAR_STILL + Math.floor(beat * CROWD_FAR_STILL)
          : clip * CROWD_FAR_FRAMES + Math.floor(beat * CROWD_FAR_FRAMES);
    }
    place.x = x;
    place.y = y + FALLEN.lift * Math.abs(member.fall);
    place.z = z;
    place.s = scale;
    place.ry = member.dir;
    place.rx = -CROWD_FALL_TILT * member.fall;
    if (drawColour) {
      placeAt(batch.mesh.instanceMatrix.array, batch.count * 16, place);
      if (member.held) holdAt(member, place, member.lod > 0, currentFrame);
      batch.rows.array[batch.count * 2] = poseRow;
      batch.rows.array[batch.count * 2 + 1] = member.row;
      if (nearHeads && !variant.ownParts && member.lod === NEAREST && inCamera && !press && !member.fall)
        // (as near as the lens shows them)
        nearHeads.consider(
          member,
          variant,
          poseRow,
          distanceSquared / (view.lens * view.lens),
          minds(variant, focus, speed),
          batch.mesh.instanceMatrix.array,
          batch.count * 16,
        );
      batch.count++;
      boundCrowdBatch(batch, x, y, z, radius, 2.2 * scale);
    }
    if (casts && batch.shadowRows) {
      const si = batch.shadowCount++;
      placeAt(batch.shadow.instanceMatrix.array, si * 16, place);
      batch.shadowRows.array[si * 2] = poseRow;
      batch.shadowRows.array[si * 2 + 1] = member.row;
    }
  }

  /** Prefetches worker look bodies for crowd members whose routine currently lies within `LOOK_AHEAD` of `(x, z)` in `land`. */
  function orderLooksAround(land, x, z) {
    const active = batches.batches,
      variants = active?.variants,
      was = view.t;
    if (!variants) return;
    view.t = getTime();
    const crowdShare = getCrowdQuality();
    for (let group = 0; group < active.groupCount; group++) {
      const crowd = crowds[group];
      if (crowd.space !== land || crowd.beasts || Math.hypot(x - crowd.cx, z - crowd.cz) >= rangeOf(crowd) || !isGateOpen(crowd)) continue;
      const count = Math.ceil(crowd.list.length * crowdShare);
      for (let i = 0; i < count; i++) {
        const member = crowd.list[i],
          press = getPressed() ? member.press || crowd.press || 0 : 0,
          variant = variants[member.look];
        if (press >= 2) continue;
        const reach = press === 1 ? PRESS_FRONT : LOOK_AHEAD * Math.max(1, getDetailScale());
        if (variant && !variant.lod && followRoutine(member) && (here.x - x) ** 2 + (here.z - z) ** 2 < reach * reach)
          batches.orderLook(variant);
      }
    }
    view.t = was;
  }

  /**
   * Updates all active crowds and herds for the current frame and flushes GPU instance/pose buffers.
   * @param {boolean} [intermediate] An unseen step of a seek. Follow with two ordinary steps before drawing.
   */
  function updateCrowds(intermediate = false) {
    const active = batches.batches;
    if (!active) return;
    const { batches: batchList } = active,
      eye = camera.position;
    alarms.expire(getTime());
    const watch = getWatchTarget();
    if (watch) alarms.watch(watch.x, watch.z);
    viewFrame();
    minding.begin(view, eye, currentSpace, getVisitorSeen());
    let fits = FITS_A_FRAME;
    hours.begin();
    const lamping = isTwilight(),
      turned = isClockTurned(),
      crowdShare = getCrowdQuality(),
      massEvery = active.farMass ? Math.max(1, Math.floor(getMassEvery())) : 1;
    let stateSig = (Math.round(crowdShare * 100) << 1) | (lamping ? 1 : 0) | 0;
    let hasUnsettled = false;
    for (let group = 0; group < active.groupCount; group++) {
      const crowd = crowds[group],
        inReg = crowd.space === currentSpace.id && Math.hypot(eye.x - crowd.cx, eye.z - crowd.cz) < rangeOf(crowd) && isGateOpen(crowd),
        first = crowd.list[0];
      if (inReg && first && first.out < 0) hasUnsettled = true;
      stateSig = (stateSig * 31 + (inReg ? 1 : 0) + (first?.role ? first.role.length * 2 : 0)) | 0;
    }
    refreshMass = massPacer(massEvery, camera, active.groupCount, currentSpace.id, stateSig, turned || hasUnsettled);
    massPad = massEvery > 1 ? 14 : 0;
    for (const batch of batchList) {
      if (refreshMass || (batch !== active.mass && batch !== active.massUnshadowed)) openCrowdBatch(batch);
    }
    for (let group = 0; group < active.groupCount; group++) {
      const crowd = crowds[group];
      const distance = crowd.space === currentSpace.id ? Math.hypot(eye.x - crowd.cx, eye.z - crowd.cz) : Infinity;
      const inRegion = distance < rangeOf(crowd) && isGateOpen(crowd);
      if (crowd.herd && distance > rangeOf(crowd) + HERD_AHEAD) crowd.herd = herds.releaseHerd(crowd.herd); // raised again from its casts on the way back
      if (crowd.beasts && !crowd.herd && herds) {
        if (inRegion || (distance < rangeOf(crowd) + HERD_AHEAD && distance < crowd.lastDistance)) herds.orderHerd(crowd.beasts);
        crowd.lastDistance = distance;
        if (!inRegion) continue;
        crowd.herd = herds.raiseHerd(crowd);
        if (!crowd.herd) continue;
      }
      if (crowd.herd) herds.herdBegin(crowd.herd);
      if (!inRegion) {
        if (crowd.herd) herds.herdEnd(crowd.herd);
        crowd.near = false;
        crowd.allMass = false;
        continue;
      }
      const snap = !crowd.near || turned;
      crowd.near = true;
      const count = crowd.beasts ? crowd.list.length : Math.ceil(crowd.list.length * crowdShare), // a herd is whole at every preset
        away = hours.awayOf(crowd.hours),
        clearing = getClearing(crowd);
      if (!refreshMass && crowd.allMass && !crowd.herd && crowd.lastAway === away && crowd.lastClearing === clearing) {
        if (crowd.bodyPlate && onMemberSeen && crowd.bodyPlate.height > 0)
          onMemberSeen(crowd.bodyPlate, crowd.bodyPlate.x, crowd.bodyPlate.y, crowd.bodyPlate.z, crowd.bodyPlate.height);
        continue;
      }
      groupNonMass = false;
      for (let i = 0; i < count; i++) {
        const member = crowd.list[i];
        if (clearing && keptOffStage(member, clearing)) {
          member.out = 0;
          continue;
        }
        const wanted = member.twilight
          ? lamping
          : (member.home === undefined || member.home >= away) && (!member.hours || member.hoursRank >= hours.awayOf(member.hours));
        if (!wanted && member.out === 0) continue;
        if (fitWalk && member.fit !== currentSpace.colliders && fits > 0) {
          fitWalk(member, currentSpace);
          fits--;
        }
        if (!followRoutine(member)) continue;
        if (member.lead >= 0) trekToWater(member, here, view, snap, getWaterShare(member.lead, member.trips));
        const fled =
            !member.steady &&
            (member.ground === undefined || member.onGround) &&
            alarms.alarmed(member) &&
            alarms.flee(member, here, view.t, !crowd.herd),
          pressed =
            member.surge &&
            (member.ground === undefined || member.onGround) &&
            alarms.surging(member) &&
            alarms.pressIn(member, here, view.t);
        if (!fled && !here.speed && !member.role && !member.steady && !crowd.beasts) alarms.watchStage(here);
        minding.mind(crowd.herd, member, snap, fled || pressed);
        if (fled || pressed || member.ground === undefined) standOnGround(member, here, currentSpace);
        else here.y = member.ground;
        if (member.lift) here.y += member.lift;
        const tall = crowd.herd ? 1 : (batches.batches.variants[member.look]?.tall ?? 1);
        // an unsettled member (out -1: new, or a troop's show, hide or issue cue) settles now, wanted or not
        if (member.out < 0 || wanted !== (member.out === 1)) settleOut(member, wanted, tall);
        if (member.out === 0) continue;
        if (crowd.bodyPlate && onMemberSeen && Math.abs(member.fall) < 0.95)
          onMemberSeen(crowd.bodyPlate, here.x, here.y, here.z, 1.85 * member.s * tall);
        if (crowd.herd) drawBeast(crowd.herd, member);
        else drawPerson(member, crowd.kind, crowd.press || 0, crowd.pressShadow !== false, intermediate);
      }
      if (refreshMass) {
        crowd.allMass = active.farMass && !crowd.herd && !groupNonMass && count > 0;
        crowd.lastAway = away;
        crowd.lastClearing = clearing;
      }
      if (crowd.herd) herds.herdEnd(crowd.herd);
    }
    const depthFirst = getDepthFirst();
    for (const batch of batchList) {
      if (!refreshMass && (batch === active.mass || batch === active.massUnshadowed)) continue;
      flushCrowdBatch(batch, depthFirst, view.reflect);
    }
    if (nearHeads && !intermediate && batches.poseTexture) nearHeads.settle(view.t, batches.poseTexture.image.data);
    if (!intermediate && batches.poseTexture) uploadCrowdPoses(renderer, batches.poseTexture, view.posed);
    const maxRigged = getMaxRigged();
    if (!Number.isFinite(maxRigged)) riggedScale = 1;
    else if (view.posed > maxRigged) riggedScale = clamp(riggedScale * Math.sqrt(maxRigged / view.posed), 0.55, 1);
    else if (riggedScale < 1 && view.posed < maxRigged * 0.85) riggedScale = Math.min(1, riggedScale * 1.06);
    batches.raiseWantedLook();
  }

  return { orderLooksAround, updateCrowds };
}
