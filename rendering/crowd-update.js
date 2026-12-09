/**
 * Crowd registration and per-frame crowd update loop: frustum/shadow/reflection culling,
 * smooth LOD promotion, baked-vs-posed crowd batching, herd casting and drawing, daily hour
 * and market schedules, alarm flight, water treks, collider fitting, and zero-allocation updates.
 * @module
 */

import * as THREE from 'three';
import { clamp, TAU } from '../math/scalar.js';
import { createHash } from '../math/random.js';
import { placeAt, placement } from '../geometry/placement.js';
import { CrowdFigure } from '../motion/crowd-figure.js';
import { holdAt } from '../motion/crowd-hold.js';
import { headAtHalt, peckAt } from '../motion/crowd-herd.js';
import { crowdMotion } from '../motion/crowd-pose.js';
import { easeHeading, followRoutine as routineAt } from '../motion/crowd-routine.js';
import { trekToWater } from '../motion/crowd-water.js';
import { CROWD_FAR_FRAMES, CROWD_FAR_SIT, CROWD_FAR_STILL, CROWD_FAR_STILLS, CROWD_POSE_WIDTH } from './crowd-rig.js';
import { flushCrowdBatch } from './crowd-skinning.js';
import { detailLevel, detailLens } from './detail-range.js';

/** Pitch tilt (radians) of a fallen figure at `fall = 1` (face-up) or `-1` (face-down). */
export const CROWD_FALL_TILT = 1.5;

const BEAST_TURN = 2.5; // heading ease rate for herd beasts (1/s)
const PERSON_TURN = 11; // heading ease rate for people (1/s)
const NEAR = [15.3, 16.5];
const MEDIUM = [25, 27];
const LIGHT = [39, 41];
const NEAR_LENS_CAP = 1.5;
const MEDIUM_LENS_CAP = 1.85;
const HERD_AHEAD = 90; // metres beyond draw range to prefetch herd casts while approaching
const LOOK_AHEAD = 75; // metres within which near look geometries are requested
const REMOTE_FROM = 95;
const REMOTE_EDGE = 5;
const PRESS_FRONT = 18; // metres within which a press-1 front rank promotes to close skinned detail
const PRESS_CLOSE = 11; // metres within which a press-2 deep member promotes from packed press to remote
const REFERENCE_FOV = 68;
const FITS_A_FRAME = 60;
const POSE_ROW_COMPONENTS = CROWD_POSE_WIDTH * 4; // floats in one row of the RGBA float pose texture
const GROUND_UNKNOWN = { gx: NaN, gz: NaN, gy: 0, gs: null };
const _cc = new THREE.Color();
const defaultHash = createHash(42);

/**
 * Normalizes a list of plain crowd member records into monomorphic `CrowdFigure` instances,
 * assigns seeded tints from `tones`, caches static ground heights via `groundAt`, and appends
 * the resulting crowd group to `crowds`.
 *
 * @param {object[]} crowds Target crowd list.
 * @param {object[]} list Plain crowd member descriptors (mutated in place into `CrowdFigure`s).
 * @param {number[]} tones sRGB hex cloth/coat palette.
 * @param {number} cx Group centre X (metres).
 * @param {number} cz Group centre Z (metres).
 * @param {number} range Active draw radius around `(cx, cz)` (metres).
 * @param {string} kind Crowd kind identifier (`'city'`, `'camp'`, `'herd'`, etc.).
 * @param {object} [options]
 * @param {object|null} [options.beasts=null] Herd look descriptor (`herdLook`), or `null` for people.
 * @param {string} [options.space='world'] Space identifier containing this crowd.
 * @param {((spaceId: string, x: number, z: number) => number)|null} [options.groundAt=null] Ground height sampler for static standers.
 * @param {(x: number, y: number, salt?: number) => number} [options.hash] Seeded 2D hash for tint selection.
 * @param {number} [options.press=0] Group-wide press depth tier (`0` open, `1` front gathering rank, `2` deep packed press).
 * @param {boolean} [options.pressShadow=true] Whether group members cast shadows when rendered in the packed press tier.
 * @param {string} [options.uniform=kind] Whose uniformed looks they wear (`createLookPicker`), keeping their kind's bearing.
 * @returns {object} Registered crowd record.
 */
function initCrowdMembers(list, tones, from, to, { space, groundAt, hash }) {
  for (let i = from; i < to; i++) {
    Object.assign(list[i], GROUND_UNKNOWN);
    const t = tones[(hash(i, 5, 31) * tones.length) | 0],
      k = 0.8 + hash(i, 9, 32) * 0.4;
    const dye = _cc.setHex(t).multiplyScalar(k);
    const g = (list[i] = new CrowdFigure(list[i]));
    g.c1 = dye.clone();
    g.dx = g.bx - g.ax;
    g.dz = g.bz - g.az;
    g.len = Math.hypot(g.dx, g.dz);
    g.pathYaw = Math.atan2(g.dx, g.dz);
    if (g.ground === undefined && !g.sp && !g.legs && !g.r && groundAt) {
      g.ground = groundAt(space, g.ax, g.az);
      g.onGround = true;
    }
  }
}

function makeCrowdEntry(list, cx, cz, range, kind, { beasts, space, press, pressShadow, uniform }) {
  return {
    list,
    beasts,
    herd: null,
    lastDistance: 0,
    cx,
    cz,
    range,
    kind,
    uniform,
    festival: kind === 'fete',
    space,
    hours: '',
    near: false,
    press,
    pressShadow,
  };
}

export function registerCrowd(
  crowds,
  list,
  tones,
  cx,
  cz,
  range,
  kind,
  { beasts = null, space = 'world', groundAt = null, hash = defaultHash, press = 0, pressShadow = true, uniform = kind } = {},
) {
  initCrowdMembers(list, tones, 0, list.length, { space, groundAt, hash });
  const crowd = makeCrowdEntry(list, cx, cz, range, kind, { beasts, space, press, pressShadow, uniform });
  crowds.push(crowd);
  return crowd;
}

/**
 * Async, frame-paced counterpart to {@link registerCrowd} that initializes members (including terrain height queries)
 * `slice` at a time with `breathe()` between slices so large armies never stall a frame during lazy set raises.
 *
 * @param {object[]} crowds Target crowd list.
 * @param {object[]} list Crowd member specs (mutated into `CrowdFigure` instances).
 * @param {number[]} tones Linear/hex garment tones.
 * @param {number} cx Crowd center X in metres.
 * @param {number} cz Crowd center Z in metres.
 * @param {number} range Visibility radius in metres.
 * @param {string} kind Crowd role/kind.
 * @param {object} [options] Same options as {@link registerCrowd}.
 * @param {() => Promise<unknown>} [breathe] Frame-yield callback.
 * @param {number} [slice=1000] Members initialized between `breathe()` checks.
 * @returns {Promise<object>} The registered crowd entry.
 */
export async function registerCrowdPaced(
  crowds,
  list,
  tones,
  cx,
  cz,
  range,
  kind,
  { beasts = null, space = 'world', groundAt = null, hash = defaultHash, press = 0, pressShadow = true, uniform = kind } = {},
  breathe = async () => {},
  slice = 1000,
) {
  const step = Math.max(1, slice | 0);
  for (let i = 0; i < list.length; i += step) {
    initCrowdMembers(list, tones, i, Math.min(list.length, i + step), { space, groundAt, hash });
    if (i + step < list.length) await breathe();
  }
  const crowd = makeCrowdEntry(list, cx, cz, range, kind, { beasts, space, press, pressShadow, uniform });
  crowds.push(crowd);
  return crowd;
}

/**
 * Creates a zero-allocation per-frame crowd updater bound to a world's camera, renderer,
 * clock, spaces, batches, visibility tester, alarms, poser, and herd renderer.
 *
 * @param {object} config
 * @param {THREE.PerspectiveCamera} config.camera Active camera.
 * @param {{ shadowMap?: { enabled: boolean }, properties?: { get: (texture: object) => object } }} [config.renderer] Renderer: asked
 *   whether its shadow map is on, and whether the card holds the pose texture yet. A renderer that does not say (or none at
 *   all) has the pose texture sent whole, as it always was.
 * @param {() => number} config.getTime Returns elapsed clock time in seconds.
 * @param {() => number} [config.getFrame] Returns current frame counter.
 * @param {() => boolean} [config.getShadowsEnabled] Returns true when directional shadows are active.
 * @param {() => { x: number, y: number, z: number }} config.getLightDir Returns unit direction toward the directional light.
 * @param {() => number} [config.getWaterLevel] Returns water surface height Y (metres).
 * @param {() => number} [config.getShadowRange] Returns shadow frustum half-extent (metres).
 * @param {() => number} [config.getShadowFar] Returns shadow frustum far depth (metres).
 * @param {() => { id: string, ground: (x: number, z: number) => number, colliders?: number }} config.getSpace Returns active space.
 * @param {() => number} [config.getCrowdQuality] Returns crowd density multiplier `(0, 1]`.
 * @param {() => number} [config.getDetailScale] Optional multiplier scaling near/medium/light LOD handover distances (defaults to `1`).
 * @param {() => boolean} [config.getDepthFirst] Optional predicate controlling whether crowd depth-first prepass meshes draw (defaults to `true`).
 * @param {object[]} config.crowds Registered crowd groups array.
 * @param {ReturnType<import('./crowd-batches.js').createCrowdBatches>} config.batches Batch manager.
 * @param {ReturnType<import('./crowd-visibility.js').createCrowdVisibility>} config.visibility Frustum/shadow visibility helper.
 * @param {ReturnType<import('../motion/crowd-alarms.js').createCrowdAlarms>} config.alarms Alarm and stage watch helper.
 * @param {Function} config.crowdPose Crowd poser function.
 * @param {((g: object, sp: object) => void)|null} [config.fitWalk=null] Collider walk-fit function (`createWalkFit`).
 * @param {{ orderHerd: Function, raiseHerd: Function, herdBegin: Function, herdBeast: Function, herdEnd: Function }|null} [config.herds=null] Herd manager.
 * @param {(crowd: object) => number} [config.getAwayShare] Share `[0, 1]` of crowd members indoors at the current hour.
 * @param {() => number} [config.getMarketAway] Share `[0, 1]` of market workers absent at the current hour.
 * @param {() => boolean} [config.isTwilight] True during twilight windows (when twilight crews are active).
 * @param {() => boolean} [config.isClockTurned] True on a frame where the time-of-day clock jumped.
 * @param {(lead: number, trips: number) => number} [config.getWaterShare] Current herd water-trek share `[0, 1]`.
 * @param {(camera: THREE.Camera, view: THREE.Frustum) => boolean} [config.shouldReflect] True when planar reflection may show crowds.
 * @param {(crowd: object) => boolean} [config.isGateOpen] Optional gate predicate for conditional crowds (e.g. festivals).
 * @param {() => { x: number, z: number }|null} [config.getWatchTarget] Optional active focal target that crowds turn to watch.
 * @param {((x: number, y: number, z: number, s: number, d2: number) => void)|null} [config.onFootShade=null] Optional contact shadow callback for nearby people.
 * @param {((plate: any, x: number, y: number, z: number, r: number) => void)|null} [config.onMemberSeen=null] Optional nameplate/label visibility callback.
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
  onFootShade = null,
  onMemberSeen = null,
}) {
  const view = { t: 0, dt: 0, shadows: false, reflect: false, posed: 0, lens: 1, detailInvSq: 1, remoteIn: 0, remoteOut: 0 };
  const here = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, travel: 0, head: 0, rest: 0, seen: 0, focus: undefined };
  const motion = crowdMotion();
  const place = placement();

  let currentSpace = null,
    currentLight = null,
    currentWater = 0,
    currentShadowRange = 120,
    currentShadowFar = 520,
    currentFrame = 0;

  function viewFrame() {
    const cp = camera.position;
    currentSpace = getSpace();
    currentLight = getLightDir();
    currentWater = getWaterLevel();
    currentShadowRange = getShadowRange();
    currentShadowFar = getShadowFar();
    currentFrame = getFrame();
    const now = getTime();
    view.dt = Math.min(0.1, Math.max(0, now - view.t));
    view.t = now;
    view.shadows = getShadowsEnabled();
    view.posed = 0;
    const lens = detailLens(camera, REFERENCE_FOV),
      detailScale = clamp(getDetailScale(), 0.25, 2),
      inside = (REMOTE_FROM - REMOTE_EDGE) * lens,
      outside = (REMOTE_FROM + REMOTE_EDGE) * lens;
    view.lens = lens;
    view.detailInvSq = 1 / (detailScale * detailScale);
    view.remoteIn = inside * inside;
    view.remoteOut = outside * outside;
    if (view.shadows) visibility.updateShadowFrame(currentLight, cp.x, currentSpace.ground(cp.x, cp.z), cp.z);
    visibility.updateFrustum(camera);
    view.reflect = shouldReflect(camera, visibility.view);
  }

  const followRoutine = g => routineAt(g, view.t, here, headAtHalt);

  function drawBeast(herd, g) {
    const { x, y, z } = here,
      t = view.t,
      radius = 2.1 * g.s,
      mid = y + 0.8 * g.s,
      casts = view.shadows && visibility.castsShadow(x, mid, z, radius, currentLight, currentShadowRange, currentShadowFar);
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
        visibility.castsShadow(x, y + 0.92 * scale, z, radius, currentLight, currentShadowRange, currentShadowFar);
    if (!visibility.inView(x, y + 0.92 * scale, z, radius, view.reflect, casts, currentLight, currentWater)) return;
    const inCamera = visibility.inCamera !== false;
    const d2 = (x - cp.x) ** 2 + (y + 0.92 * scale - cp.y) ** 2 + (z - cp.z) ** 2;
    let batch = null;
    if (press) {
      const lens2 = view.lens * view.lens,
        pressBatch = b.press || remote,
        pressUnshadowed = b.pressUnshadowed || remoteUnshadowed;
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
      g.lod = detailLevel(d2 * view.detailInvSq, g.lod, view.lens, NEAR, MEDIUM, LIGHT, NEAR_LENS_CAP, MEDIUM_LENS_CAP);
      if (!variant.lod) {
        if (inCamera && (g.lod || d2 < LOOK_AHEAD * LOOK_AHEAD * view.lens * view.lens)) batches.wantLook(variant);
        g.lod = 0;
      }
      if (inCamera && g.lod && !g.fall && onFootShade) onFootShade(x, y, z, scale, d2);
      g.remote = !g.lod && d2 > (g.remote ? view.remoteIn : view.remoteOut);
      batch = g.lod ? variant.lod[3 - g.lod] : g.remote ? (casts ? remote : remoteUnshadowed) : casts ? distant : unshadowed;
    }
    const drawColour = inCamera || !batch.shadowRows;
    g.dir = easeHeading(g.dir, here.yaw, t - g.lastSeen, PERSON_TURN);
    g.lastSeen = t;
    let phase = (here.travel / g.stride + 0.002 * g.ph) % 1;
    if (phase < 0) phase += 1;
    let poseRow;
    if (g.lod) {
      poseRow = view.posed++;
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

  // Asks for the first `posed` rows of the pose texture to be uploaded: the rows the figures posed this frame were written
  // to, from the first. The rest (everyone's tints, the rows of people far away or out of view) is not sent.
  //
  // Three.js uploads a data texture in one call, as high as its image says it is, and each update range as a call of its own,
  // one a row. So the image is told it is `posed` rows tall, and the block goes up in one call. The card keeps the whole
  // texture. It is made when the texture is first drawn and made again if the context is restored, both as high as the image
  // then says: until the card holds the texture (it does not yet, or no longer), the image says every row.
  function uploadPoses(posed) {
    const texture = batches.poseTexture,
      image = texture.image;
    const fold = image.width / CROWD_POSE_WIDTH; // members' rows to a row of texels (crowd-batches.js, foldOf)
    if (renderer?.properties?.get(texture).__webglTexture) {
      if (!posed) return; // on the card, and nothing to send
      const posedRows = Math.ceil(posed / fold);
      if (texture.updateRanges.length > 0) {
        const rowFloats = POSE_ROW_COMPONENTS * fold;
        for (let r = 0; r < posedRows; r++) texture.addUpdateRange(r * rowFloats, rowFloats);
      } else {
        image.height = posedRows;
      }
    } else {
      const rows = image.data.length / (POSE_ROW_COMPONENTS * fold);
      if (!posed && image.height === rows) return; // nothing to send, and the image already says every row
      image.height = rows;
    }
    texture.needsUpdate = true;
  }

  /**
   * Updates all active crowds and herds for the current frame and flushes GPU instance/pose buffers.
   */
  function updateCrowds() {
    const active = batches.batches;
    if (!active) return;
    const { batches: batchList } = active,
      cp = camera.position;
    for (const batch of batchList) {
      batch.count = 0;
      batch.shadowCount = 0;
    }
    const now = getTime();
    alarms.expire(now);
    const watch = getWatchTarget();
    if (watch) alarms.watch(watch.x, watch.z);
    viewFrame();
    let fits = FITS_A_FRAME;
    const marketGone = getMarketAway(),
      lamping = isTwilight(),
      turned = isClockTurned(),
      crowdShare = getCrowdQuality();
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
        continue;
      }
      const snap = !c.near || turned;
      c.near = true;
      const count = Math.ceil(c.list.length * crowdShare),
        away = getAwayShare(c);
      for (let i = 0; i < count; i++) {
        const g = c.list[i],
          wanted = g.twilight ? lamping : (g.home === undefined || g.home >= away) && (g.market < 0 || g.market >= marketGone);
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
      if (c.herd) herds.herdEnd(c.herd);
    }
    const depthFirst = getDepthFirst();
    for (const batch of batchList) flushCrowdBatch(batch, depthFirst);
    uploadPoses(view.posed);
    batches.raiseWantedLook();
  }

  return { orderLooksAround, updateCrowds };
}
