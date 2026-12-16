/**
 * Crowd registration and per-frame crowd update loop: frustum/shadow/reflection culling,
 * smooth LOD promotion, baked-vs-posed crowd batching, herd casting and drawing, daily hour
 * and market schedules, alarm flight, water treks, collider fitting, and zero-allocation updates.
 * @module
 */

import * as THREE from 'three';
import { clamp, TAU } from '../math/scalar.js';
import { placeAt, placement } from '../geometry/placement.js';
import { holdAt } from '../motion/crowd-hold.js';
import { headAtHalt, peckAt } from '../motion/crowd-herd.js';
import { crowdMotion } from '../motion/crowd-pose.js';
import { easeHeading, followRoutine as routineAt, routeNear } from '../motion/crowd-routine.js';
import { trekToWater } from '../motion/crowd-water.js';
import { CROWD_FAR_FRAMES, CROWD_FAR_SIT, CROWD_FAR_STILL, CROWD_FAR_STILLS } from './crowd-rig.js';
import { uploadCrowdPoses } from './crowd-rows.js';
import { createMassPacer, flushCrowdBatch } from './crowd-skinning.js';
import { crowdLens, crowdTier } from './crowd-levels.js';

export { registerCrowd, registerCrowdPaced } from './crowd-register.js';
export { crowdLens, crowdLevel } from './crowd-levels.js';

/** Pitch tilt (radians) of a fallen figure at `fall = 1` (face-up) or `-1` (face-down). */
export const CROWD_FALL_TILT = 1.5;

const BEAST_TURN = 2.5; // heading ease rate for herd beasts (1/s)
const PERSON_TURN = 11; // heading ease rate for people (1/s)
const HERD_AHEAD = 90; // metres beyond draw range to prefetch herd casts while approaching
const LOOK_AHEAD = 75; // metres within which near look geometries are requested
const REMOTE_FROM = 95;
const REMOTE_EDGE = 5;
const PRESS_FRONT = 18; // metres within which a press-1 front rank promotes to close skinned detail
const PRESS_CLOSE = 11; // metres within which a press-2 deep member promotes from packed press to remote
const FITS_A_FRAME = 60;
const _cc = new THREE.Color();

/**
 * Creates a zero-allocation per-frame crowd updater bound to a world's camera, renderer,
 * clock, spaces, batches, visibility tester, alarms, poser, and herd renderer.
 *
 * @param {object} config Dependencies, LOD/culling getters (`getMassFrom`, `getMassEvery`, etc.), and crowd registries.
 *   `getClearing(crowd)` may give a stage `{ x, z, r }` (a new object for each stage) that keeps that crowd off it: whoever's
 *   routine comes within `r` metres of it is out at once while it stands, and comes back only out of view once it is gone.
 */
export function createCrowdUpdater({
  camera,
  renderer = null,
  getTime,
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
  getMarketAway = () => 0,
  isTwilight = () => false,
  isClockTurned = () => false,
  getWaterShare = () => 0,
  shouldReflect = () => false,
  isGateOpen = () => true,
  getWatchTarget = () => null,
  getClearing = () => null,
  onFootShade = null,
  onMemberSeen = null,
}) {
  const view = {
    t: 0,
    dt: 0,
    shadows: false,
    reflect: false,
    posed: 0,
    lens: 1,
    detailInvSq: 1,
    remoteIn: 0,
    remoteOut: 0,
    castWithinSq: Infinity,
    pressFromSq: Infinity,
    massFromSq: Infinity,
  };
  const here = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, travel: 0, head: 0, rest: 0, seen: 0, focus: undefined };
  const motion = crowdMotion();
  const place = placement();

  let currentSpace = null,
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
    const cp = camera.position;
    currentSpace = getSpace();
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
      detailScale = clamp(getDetailScale(), 0.25, 2) * (Number.isFinite(maxRigged) ? riggedScale : 1),
      remoteScale = clamp(getRemoteScale(), 0.1, 2),
      inside = (REMOTE_FROM - REMOTE_EDGE) * lens * remoteScale,
      outside = (REMOTE_FROM + REMOTE_EDGE) * lens * remoteScale;
    view.lens = lens;
    view.maxLod = clamp(Math.floor(getMaxLod()), 0, 3);
    view.remoteScale = remoteScale;
    view.detailInvSq = 1 / (detailScale * detailScale);
    view.remoteIn = inside * inside;
    view.remoteOut = outside * outside;
    const castWithin = getCastWithin() * lens;
    view.castWithinSq = castWithin * castWithin;
    const pressFrom = getPressFrom() * lens;
    view.pressFromSq = pressFrom * pressFrom;
    const massFrom = getMassFrom() * lens;
    view.massFromSq = massFrom * massFrom;
    if (view.shadows) visibility.updateShadowFrame(currentLight, cp.x, currentSpace.ground(cp.x, cp.z), cp.z);
    visibility.updateFrustum(camera);
    view.reflect = shouldReflect(camera, visibility.view);
  }

  // whether a figure at this point is near enough the camera to cast (`getCastWithin`)
  function castsNear(x, y, z) {
    const cp = camera.position;
    return (x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2 <= view.castWithinSq;
  }

  const followRoutine = g => routineAt(g, view.t, here, headAtHalt);
  // Whether a member's routine crosses the stage kept clear, asked once per member and stage.
  const keptOff = (g, stage) => {
    if (g.clearing !== stage) {
      g.clearing = stage;
      g.cleared = routeNear(g, stage.x, stage.z, stage.r);
    }
    return g.cleared;
  };

  function drawBeast(herd, g) {
    const { x, y, z } = here,
      t = view.t,
      radius = 2.1 * g.s,
      mid = y + 0.8 * g.s,
      casts =
        view.shadows &&
        castsNear(x, mid, z) &&
        visibility.castsShadow(x, mid, z, radius, currentLight, currentShadowRange, currentShadowFar);
    if (!visibility.inView(x, mid, z, radius, view.reflect, casts, currentLight, currentWater)) return;
    g.dir = easeHeading(g.dir, here.yaw, t - g.lastSeen, BEAST_TURN);
    g.lastSeen = t;
    const cp = camera.position,
      dx = x - cp.x,
      dy = y - cp.y,
      dz = z - cp.z;
    here.seen = dx * dx + dy * dy + dz * dz;
    if (herd.peck && here.rest === 0 && here.head > 0) here.head = peckAt(t + g.ph, here.head);
    place.x = x;
    place.y = y;
    place.z = z;
    place.s = g.s;
    place.ry = g.dir;
    place.rx = 0;
    g.lod = herds.herdBeast(herd, place, here, g.c1, g.lod, casts);
  }

  function settleOut(g, wanted) {
    const scale = g.s * batches.batches.variants[g.look].tall;
    if (
      g.out >= 0 &&
      !isClockTurned() &&
      !g.remote &&
      visibility.inView(here.x, here.y + 0.92 * scale, here.z, 0.12 + 1.05 * scale, view.reflect, false, currentLight, currentWater)
    )
      return;
    g.out = wanted ? 1 : 0;
  }

  function standOnGround(g) {
    if (here.x !== g.gx || here.z !== g.gz || currentSpace !== g.gs) {
      g.gx = here.x;
      g.gz = here.z;
      g.gs = currentSpace;
      g.gy = currentSpace.ground(here.x, here.z);
    }
    here.y = g.gy;
  }

  function gradeAhead(g) {
    const dx = Math.sin(g.dir) * 0.4,
      dz = Math.cos(g.dir) * 0.4;
    motion.ground = clamp((currentSpace.ground(here.x + dx, here.z + dz) - currentSpace.ground(here.x - dx, here.z - dz)) / 0.8, -0.8, 0.8);
  }

  function drawPerson(g, kind, crowdPress = 0, crowdPressShadow = true) {
    const b = batches.batches,
      { variants, distant, unshadowed, remote, remoteUnshadowed } = b,
      { x, y, z, speed, focus } = here,
      t = view.t,
      cp = camera.position,
      variant = variants[g.look],
      scale = g.s * variant.tall,
      radius = 0.12 + 1.05 * scale,
      press = crowdPress || g.press,
      casts =
        view.shadows &&
        (press < 2 || (crowdPressShadow && g.pressShadow)) &&
        castsNear(x, y + 0.92 * scale, z) &&
        visibility.castsShadow(x, y + 0.92 * scale, z, radius, currentLight, currentShadowRange, currentShadowFar);
    const d2 = (x - cp.x) ** 2 + (y + 0.92 * scale - cp.y) ** 2 + (z - cp.z) ** 2;
    const pad = b.farMass && d2 > view.massFromSq ? massPad : 0;
    if (!visibility.inView(x, y + 0.92 * scale, z, radius + pad, view.reflect, casts, currentLight, currentWater)) return;
    const inCamera = visibility.inCamera !== false;
    let batch = null;
    if (press) {
      const pressLens = view.lens * view.remoteScale,
        lens2 = pressLens * pressLens,
        useMass = b.farMass && d2 > view.massFromSq,
        pressBatch = useMass ? b.mass : b.press || remote,
        pressUnshadowed = useMass ? b.massUnshadowed : b.pressUnshadowed || remoteUnshadowed;
      if (press >= 2) {
        g.lod = 0;
        g.remote = true;
        batch = d2 > PRESS_CLOSE * PRESS_CLOSE * lens2 ? (casts ? pressBatch : pressUnshadowed) : casts ? remote : remoteUnshadowed;
      } else if (d2 > PRESS_FRONT * PRESS_FRONT * lens2) {
        g.lod = 0;
        g.remote = true;
        batch = casts ? pressBatch : pressUnshadowed;
      }
    }
    if (!batch) {
      g.lod = view.maxLod ? Math.min(view.maxLod, crowdTier(d2 * view.detailInvSq, g.lod, view.lens)) : 0;
      if (!variant.lod) {
        if (view.maxLod && inCamera && (g.lod || d2 < LOOK_AHEAD * LOOK_AHEAD * view.lens * view.lens)) batches.wantLook(variant);
        g.lod = 0;
      }
      if (inCamera && g.lod && !g.fall && onFootShade) onFootShade(x, y, z, scale, d2);
      g.remote = !g.lod && d2 > (g.remote ? view.remoteIn : view.remoteOut);
      batch = g.lod
        ? variant.lod[3 - g.lod]
        : g.remote
          ? b.farMass && d2 > view.massFromSq
            ? casts
              ? b.mass
              : b.massUnshadowed
            : b.farPress && d2 > view.pressFromSq
              ? casts
                ? b.press
                : b.pressUnshadowed
              : casts
                ? remote
                : remoteUnshadowed
          : casts
            ? distant
            : unshadowed;
    }
    const isMass = b.farMass && (batch === b.mass || batch === b.massUnshadowed);
    if (!isMass) groupNonMass = true;
    else if (!refreshMass) return;
    const drawColour = inCamera || !batch.shadowRows;
    g.dir = easeHeading(g.dir, here.yaw, t - g.lastSeen, PERSON_TURN);
    g.lastSeen = t;
    let phase = (here.travel / g.stride + 0.002 * g.ph) % 1;
    if (phase < 0) phase += 1;
    let poseRow;
    if (g.lod) {
      poseRow = view.posed++;
      let reuse = false;
      if (staggerLight) {
        reuse = g.lod === 1 && (poseRow & 1) === poseParity && lightOwners[poseRow] === g.row;
        lightOwners[poseRow] = g.lod === 1 ? g.row : -1;
      }
      if (!reuse) {
        motion.t = t;
        motion.phase = phase;
        motion.speed = speed;
        motion.ground = 0;
        if (speed > 0 && (g.ground === undefined || g.onGround)) gradeAhead(g);
        motion.focus = focus;
        motion.x = x;
        motion.z = z;
        motion.yaw = g.dir;
        motion.kind = kind;
        motion.stage = alarms.stage;
        motion.alarm = alarms.agitationAt(x, z, t);
        crowdPose(g, variant, poseRow, motion, batches.poseTexture.image.data);
      }
    } else {
      const still = CROWD_FAR_STILLS.indexOf(focus),
        clip = still >= 0 ? CROWD_FAR_SIT : speed < 0.06 ? 0 : speed < 1 ? 1 : speed < 1.55 ? 2 : speed < 2.3 ? 3 : 4;
      const beat = clip ? phase : ((t * 0.87) / (TAU * 2) + 0.01 * g.ph) % 1;
      poseRow =
        clip === CROWD_FAR_SIT
          ? clip * CROWD_FAR_FRAMES + still * CROWD_FAR_STILL + Math.floor(beat * CROWD_FAR_STILL)
          : clip * CROWD_FAR_FRAMES + Math.floor(beat * CROWD_FAR_FRAMES);
    }
    place.x = x;
    place.y = y + 0.14 * Math.abs(g.fall);
    place.z = z;
    place.s = scale;
    place.ry = g.dir;
    place.rx = -CROWD_FALL_TILT * g.fall;
    if (drawColour) {
      placeAt(batch.mesh.instanceMatrix.array, batch.count * 16, place);
      if (g.held) holdAt(g, place, g.lod > 0, currentFrame);
      batch.rows.array[batch.count * 2] = poseRow;
      batch.rows.array[batch.count * 2 + 1] = g.row;
      batch.count++;
      if (x - radius < batch.minX) batch.minX = x - radius;
      if (x + radius > batch.maxX) batch.maxX = x + radius;
      if (y - 0.25 < batch.minY) batch.minY = y - 0.25;
      if (y + 2.2 * scale > batch.maxY) batch.maxY = y + 2.2 * scale;
      if (z - radius < batch.minZ) batch.minZ = z - radius;
      if (z + radius > batch.maxZ) batch.maxZ = z + radius;
    }
    if (casts && batch.shadowRows) {
      const si = batch.shadowCount++;
      placeAt(batch.shadow.instanceMatrix.array, si * 16, place);
      batch.shadowRows.array[si * 2] = poseRow;
      batch.shadowRows.array[si * 2 + 1] = g.row;
    }
  }

  /**
   * Prefetches worker look bodies for crowd members whose routine currently lies within `LOOK_AHEAD` of `(x, z)` in `land`.
   */
  function orderLooksAround(land, x, z) {
    const active = batches.batches,
      variants = active?.variants,
      was = view.t;
    if (!variants) return;
    view.t = getTime();
    const crowdShare = getCrowdQuality();
    for (let group = 0; group < active.groupCount; group++) {
      const c = crowds[group];
      if (c.space !== land || c.beasts || Math.hypot(x - c.cx, z - c.cz) >= c.range || !isGateOpen(c)) continue;
      const count = Math.ceil(c.list.length * crowdShare);
      for (let i = 0; i < count; i++) {
        const g = c.list[i],
          press = g.press || c.press || 0,
          variant = variants[g.look];
        if (press >= 2) continue;
        const reach = press === 1 ? PRESS_FRONT : LOOK_AHEAD;
        if (variant && !variant.lod && followRoutine(g) && (here.x - x) ** 2 + (here.z - z) ** 2 < reach * reach)
          batches.orderLook(variant);
      }
    }
    view.t = was;
  }

  /**
   * Updates all active crowds and herds for the current frame and flushes GPU instance/pose buffers.
   */
  function updateCrowds() {
    const active = batches.batches;
    if (!active) return;
    const { batches: batchList } = active,
      cp = camera.position;
    const now = getTime();
    alarms.expire(now);
    const watch = getWatchTarget();
    if (watch) alarms.watch(watch.x, watch.z);
    viewFrame();
    let fits = FITS_A_FRAME;
    const marketGone = getMarketAway(),
      lamping = isTwilight(),
      turned = isClockTurned(),
      crowdShare = getCrowdQuality(),
      massEvery = active.farMass ? Math.max(1, Math.floor(getMassEvery())) : 1;
    let stateSig = (Math.round(crowdShare * 100) << 1) | (lamping ? 1 : 0) | 0;
    let hasUnsettled = false;
    for (let group = 0; group < active.groupCount; group++) {
      const c = crowds[group],
        inReg = c.space === currentSpace.id && Math.hypot(cp.x - c.cx, cp.z - c.cz) < c.range && isGateOpen(c),
        first = c.list[0];
      if (inReg && first && first.out < 0) hasUnsettled = true;
      stateSig = (stateSig * 31 + (inReg ? 1 : 0) + (first?.role ? first.role.length * 2 : 0)) | 0;
    }
    refreshMass = massPacer(massEvery, camera, active.groupCount, currentSpace.id, stateSig, turned || hasUnsettled);
    massPad = massEvery > 1 ? 14 : 0;
    for (const batch of batchList) {
      if (!refreshMass && (batch === active.mass || batch === active.massUnshadowed)) continue;
      batch.count = 0;
      batch.shadowCount = 0;
      batch.minX = batch.minY = batch.minZ = Infinity;
      batch.maxX = batch.maxY = batch.maxZ = -Infinity;
    }
    for (let group = 0; group < active.groupCount; group++) {
      const c = crowds[group];
      const distance = c.space === currentSpace.id ? Math.hypot(cp.x - c.cx, cp.z - c.cz) : Infinity;
      const inRegion = distance < c.range && isGateOpen(c);
      if (c.beasts && !c.herd && herds) {
        if (inRegion || (distance < c.range + HERD_AHEAD && distance < c.lastDistance)) herds.orderHerd(c.beasts);
        c.lastDistance = distance;
        if (!inRegion) continue;
        c.herd = herds.raiseHerd(c);
        if (!c.herd) continue;
      }
      if (c.herd) herds.herdBegin(c.herd);
      if (!inRegion) {
        if (c.herd) herds.herdEnd(c.herd);
        c.near = false;
        c.allMass = false;
        continue;
      }
      const snap = !c.near || turned;
      c.near = true;
      const count = Math.ceil(c.list.length * crowdShare),
        away = getAwayShare(c),
        clearing = getClearing(c);
      if (!refreshMass && c.allMass && !c.herd && c.lastAway === away && c.lastClearing === clearing) {
        if (c.bodyPlate && onMemberSeen && c.bodyPlate.height > 0)
          onMemberSeen(c.bodyPlate, c.bodyPlate.x, c.bodyPlate.y, c.bodyPlate.z, c.bodyPlate.height);
        continue;
      }
      groupNonMass = false;
      for (let i = 0; i < count; i++) {
        const g = c.list[i];
        if (clearing && keptOff(g, clearing)) {
          g.out = 0;
          continue;
        }
        const wanted = g.twilight ? lamping : (g.home === undefined || g.home >= away) && (g.market < 0 || g.market >= marketGone);
        if (!wanted && g.out === 0) continue;
        if (fitWalk && g.fit !== currentSpace.colliders && fits > 0) {
          fitWalk(g, currentSpace);
          fits--;
        }
        if (!followRoutine(g)) continue;
        if (g.lead >= 0) trekToWater(g, here, view.dt, snap, getWaterShare(g.lead, g.trips));
        const fled = !g.steady && (g.ground === undefined || g.onGround) && alarms.alarmed(g) && alarms.flee(g, here, view.t),
          pressed = g.surge && (g.ground === undefined || g.onGround) && alarms.surging(g) && alarms.pressIn(g, here, view.t);
        if (!fled && !here.speed && !g.role && !g.steady && !c.beasts) alarms.watchStage(here);
        if (fled || pressed || g.ground === undefined) standOnGround(g);
        else here.y = g.ground;
        if (g.lift) here.y += g.lift;
        // an unsettled member (out -1: new, or a troop's show, hide or issue cue) settles now, wanted or not
        if (g.out < 0 || wanted !== (g.out === 1)) settleOut(g, wanted);
        if (g.out === 0) continue;
        if (c.bodyPlate && onMemberSeen && Math.abs(g.fall) < 0.95)
          onMemberSeen(c.bodyPlate, here.x, here.y, here.z, 1.85 * g.s * batches.batches.variants[g.look].tall);
        if (c.herd) drawBeast(c.herd, g);
        else drawPerson(g, c.kind, c.press || 0, c.pressShadow !== false);
      }
      if (refreshMass) {
        c.allMass = active.farMass && !c.herd && !groupNonMass && count > 0;
        c.lastAway = away;
        c.lastClearing = clearing;
      }
      if (c.herd) herds.herdEnd(c.herd);
    }
    const depthFirst = getDepthFirst();
    for (const batch of batchList) {
      if (!refreshMass && (batch === active.mass || batch === active.massUnshadowed)) continue;
      flushCrowdBatch(batch, depthFirst, view.reflect);
    }
    if (batches.poseTexture) uploadCrowdPoses(renderer, batches.poseTexture, view.posed);
    const maxRigged = getMaxRigged();
    if (!Number.isFinite(maxRigged)) riggedScale = 1;
    else if (view.posed > maxRigged) riggedScale = clamp(riggedScale * Math.sqrt(maxRigged / view.posed), 0.55, 1);
    else if (riggedScale < 1 && view.posed < maxRigged * 0.85) riggedScale = Math.min(1, riggedScale * 1.06);
    batches.raiseWantedLook();
  }

  return { orderLooksAround, updateCrowds };
}
