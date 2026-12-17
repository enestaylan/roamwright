/**
 * Scene camera driver and shot helpers: samples scripted tracks (including actor-carried `camOn`
 * origins), protects headroom on tight master lenses, computes continuous gallop ground tremor,
 * applies narrow-screen pullback, drives stage lights, depth-of-field, shadow focus, and cut events.
 * @module
 */

import { clamp, sstep } from '../math/scalar.js';
import { createCameraImpulse, createCameraTrackSampler } from './camera-track.js';
import { ensureHeadroom } from './stage-framing.js';
import { createNarrowFraming } from './stage-lights.js';
import { actorHeadTop as defaultHeadTop } from './scene-coverage.js';

const STAGE_ASPECT = 1.5,
  SHADOW_SPAN = 2.5,
  SHADOW_ROOM = 8,
  SHADOW_LEAST = 24,
  MASTER_HEADROOM_NEAR = 6.2,
  MASTER_AIM_RADIUS = 1.3,
  GALLOP_TREMOR_DIST = 11.5,
  DEFAULT_LENS_FLOOR = 1.45,
  DEFAULT_AIM_FLOOR = 0.9,
  LOW_SHOT_FLOOR = 0.4;

/**
 * Computes continuous ground tremor in `[0, 1]` from mounted actors galloping past `lensPos`.
 * @param {{ x: number, z: number }} lensPos Current camera world position.
 * @param {object[]} actorList Live actor array.
 * @param {number} [maxDist] Maximum audible/felt gallop distance in metres (default `11.5`).
 * @param {number} [minSpeed] Minimum mount speed in m/s that causes tremor (default `4.2`).
 * @param {number} [speedSpan] Speed range in m/s over which tremor saturates (default `5.5`).
 * @returns {number} Peak tremor level in `[0, 1]`.
 */
export function gallopTremorLevel(lensPos, actorList, maxDist = GALLOP_TREMOR_DIST, minSpeed = 4.2, speedSpan = 5.5) {
  let tremor = 0;
  for (let i = 0; i < actorList.length; i++) {
    const a = actorList[i];
    if (!a.active || !a.mount || a.speed < minSpeed) continue;
    const d = Math.hypot(a.x - lensPos.x, a.z - lensPos.z);
    if (d < maxDist) {
      tremor = Math.max(tremor, clamp((a.speed - minSpeed) / speedSpan, 0, 1) * (1 - d / maxDist));
    }
  }
  return tremor;
}

/**
 * Lifts aim `l.y` when needed so close master shots on narrowed lenses do not crop the top of
 * an aimed character's head.
 * @param {import('three').Vector3} p Camera world position.
 * @param {import('three').Vector3} l Camera aim position (mutated in place).
 * @param {number} fov Applied vertical field of view in degrees.
 * @param {object[]} actorList Live actor array.
 * @param {(actor: object) => number} [headTopOf] Head crown height helper.
 * @param {string[]} [skipKinds] Actor kinds excluded from headroom adjustment (default `['dragon', 'raven']`).
 */
export function protectMasterHeadroom(p, l, fov, actorList, headTopOf = defaultHeadTop, skipKinds = ['dragon', 'raven']) {
  if (p.distanceTo(l) > MASTER_HEADROOM_NEAR) return;
  let highestTop = -Infinity;
  for (let i = 0; i < actorList.length; i++) {
    const a = actorList[i];
    if (!a.active || !a.inScene || skipKinds.includes(a.kind)) continue;
    if (Math.hypot(a.x - l.x, a.z - l.z) > MASTER_AIM_RADIUS || Math.abs(a.y + a.height * 0.5 - l.y) > a.height) continue;
    const top = headTopOf(a);
    if (top > highestTop) highestTop = top;
  }
  if (highestTop > -Infinity) ensureHeadroom(p, l, highestTop, fov, 0.09, 0.55);
}

/**
 * Resolves the world origin for a scene's camera keys: either the scene anchor `anchor`, or the
 * horizontal position of an active actor named by `ev.camOn` (for cameras carried aboard moving boats/carts).
 * @param {object} ev Scene event record with optional `camOn` actor id.
 * @param {{ x: number, y: number, z: number }} anchor Scene anchor.
 * @param {Record<string, object>} actors Actor table by id.
 * @param {{ x: number, y: number, z: number }} out Scratch origin object written when carried.
 * @returns {{ x: number, y: number, z: number }} Effective track origin.
 */
export function trackOrigin(ev, anchor, actors, out) {
  const a = ev.camOn && actors[ev.camOn];
  if (!a || !a.active) return anchor;
  out.x = a.x;
  out.y = anchor.y;
  out.z = a.z;
  return out;
}

/**
 * Creates a complete per-frame scene camera and stage-light controller.
 * A scene can set `lensFloor` and `aimFloor` in metres above ground for its scripted shots, and
 * individual camera rows marked `'low'` (at index 9) lower both defaults to 0.4 m for that shot. A row whose flags at index 9
 * hold `headroom: false` keeps its written aim on a close shot, never lifted for a standing head near it
 * (`protectMasterHeadroom`): for a close shot of someone lying down with others standing by.
 * Spaces with `lowLens` leave both heights free unless the scene specifies a floor.
 * @param {object} options
 * @param {import('three').PerspectiveCamera} options.camera Active viewport camera.
 * @param {object[]} options.actorList Live actor array.
 * @param {Record<string, object>} options.actors Actor table by id.
 * @param {() => number} options.getBaseFov Returns base vertical FOV in degrees.
 * @param {number} [options.wideFov] Wide reference FOV for narrow-screen pullback (default `58`).
 * @param {(fov: number) => void} options.setFov Applies vertical FOV to the camera/viewport.
 * @param {() => object} options.getSpace Returns the active space (`id`, `indoors`, `lowLens`, `ground`).
 * @param {() => number} options.getDay Returns daylight share in `[0, 1]`.
 * @param {() => number} options.getElapsed Returns elapsed time in seconds.
 * @param {() => number} options.getFrame Returns current frame counter.
 * @param {(name: string, out: import('three').Vector3) => void} [options.resolveNamedTarget] Resolves named track targets (e.g. `'@…'`).
 * @param {Function} [options.coverShot] Automatic closer-shot selector (`(ev, t, p, l, trackState) => fov`).
 * @param {(x: number, y: number, z: number) => boolean} [options.lensBlocked] Blocked-lens check for narrow pullback.
 * @param {(actor: object) => number} [options.actorHeadTop] Crown height sampler.
 * @param {() => { update: Function }} [options.getStageLights] Returns the scene stage-lights rig.
 * @param {{ update: Function }} [options.practicalFlame] Optional practical-flame tracker.
 * @param {(reach: number, frame: number, opts: object) => void} [options.focusOn] Optional depth-of-field focus updater.
 * @param {(x: number, z: number, radius: number, frame: number) => void} [options.setShadowFocus] Tightens the sun shadow box on closer shots.
 * @param {() => void} [options.dropHistory] Clears temporal anti-aliasing history on camera cuts.
 * @param {() => void} [options.onCut] Called once the camera lands on a new cut.
 * @param {number} [options.stageAspect] Reference framing aspect ratio (default `1.5`).
 * @returns {{ shoot: (director: object, ev: object, dt: number) => void, triggerImpulse: (event: object) => void, clearImpulse: () => void }}
 */
export function createSceneShots({
  camera,
  actorList = [],
  actors = {},
  getBaseFov = () => 58,
  wideFov = 58,
  setFov = () => {},
  getSpace,
  getDay = () => 1,
  getElapsed = () => 0,
  getFrame = () => 0,
  resolveNamedTarget,
  coverShot = () => 0,
  lensBlocked = () => false,
  actorHeadTop = defaultHeadTop,
  getStageLights = null,
  practicalFlame = null,
  focusOn = null,
  setShadowFocus = null,
  dropHistory = null,
  onCut = null,
  stageAspect = STAGE_ASPECT,
}) {
  const frameNarrow = createNarrowFraming({ blocked: lensBlocked, stageAspect }),
    cameraImpulse = createCameraImpulse(),
    sampleTrack = createCameraTrackSampler(resolveNamedTarget),
    _trackState = { namedTarget: null, explicitLens: false, lowShot: false, keepHeadroom: true, sinceCut: Infinity, speed: 0 },
    _carried = { x: 0, y: 0, z: 0 };

  function triggerImpulse(event) {
    if (!event) return;
    const dist = event.x !== undefined && event.z !== undefined ? Math.hypot(event.x - camera.position.x, event.z - camera.position.z) : 0;
    cameraImpulse.trigger(event.strength ?? 0.55, dist);
  }

  function clearImpulse() {
    cameraImpulse.clear();
  }

  function shoot(d, ev, dt) {
    const sp = getSpace(),
      baseFov = getBaseFov(),
      keyLens = sampleTrack(ev.cam, d.t, trackOrigin(ev, d.A, actors, _carried), d.p, d.l, _trackState);
    d.p.x += Math.sin(d.t * 0.31) * 0.16;
    d.p.y += Math.sin(d.t * 0.23 + 1) * 0.1;
    const longLens = keyLens ? baseFov - keyLens : (11 + 2.5 * Math.sin(d.t * 0.19)) * sstep(0, 3.5, d.t),
      narrow = camera.aspect < stageAspect;
    const closer = coverShot(ev, d.t, d.p, d.l, _trackState);
    const appliedFov = closer || (narrow ? frameNarrow(d, longLens, dt, baseFov, wideFov, camera.aspect) : baseFov - longLens);
    setFov(appliedFov);
    if (!closer) {
      if (!sp.lowLens || ev.lensFloor !== undefined) {
        const floor = sp.ground(d.p.x, d.p.z) + (ev.lensFloor ?? (_trackState.lowShot ? LOW_SHOT_FLOOR : DEFAULT_LENS_FLOOR));
        if (d.p.y < floor) d.p.y = floor;
      }
      if (!sp.lowLens || ev.aimFloor !== undefined) {
        const aim = sp.ground(d.l.x, d.l.z) + (ev.aimFloor ?? (_trackState.lowShot ? LOW_SHOT_FLOOR : DEFAULT_AIM_FLOOR));
        if (d.l.y < aim && d.l.y > aim - 12) d.l.y = aim;
      }
      if (_trackState.keepHeadroom) protectMasterHeadroom(d.p, d.l, appliedFov, actorList, actorHeadTop);
    }
    cameraImpulse.setTremor(gallopTremorLevel(d.p, actorList));
    cameraImpulse.apply(dt, d.p, d.l);
    d.rig.position.copy(d.p);
    d.rig.lookAt(d.l);
    const day = getDay(),
      frame = getFrame();
    practicalFlame?.update(d.l, sp.id, !!sp.indoors, day, getElapsed());
    const jumped = getStageLights ? getStageLights().update(d.p, d.l, !!closer, day, dt, actorList) : false;
    if (jumped) dropHistory?.();
    const reach = d.p.distanceTo(d.l);
    if (closer) {
      focusOn?.(reach, frame, { dt, snap: jumped, strength: 1 });
      setShadowFocus?.(d.l.x, d.l.z, Math.max(SHADOW_LEAST, reach * SHADOW_SPAN + SHADOW_ROOM), frame);
    } else if (reach < MASTER_HEADROOM_NEAR) {
      focusOn?.(reach, frame, { dt, snap: jumped, strength: 0.46 * sstep(MASTER_HEADROOM_NEAR, 3.0, reach) });
    }
    if (d.blend < 1) {
      d.blend = Math.min(1, d.blend + dt / 1.9);
      const e = d.blend * d.blend * (3 - 2 * d.blend);
      camera.position.lerpVectors(d.fromPos, d.p, e);
      camera.quaternion.slerpQuaternions(d.fromQuat, d.rig.quaternion, e);
    } else {
      camera.position.copy(d.p);
      camera.quaternion.copy(d.rig.quaternion);
    }
    if (jumped) onCut?.();
  }

  return { shoot, triggerImpulse, clearImpulse };
}
