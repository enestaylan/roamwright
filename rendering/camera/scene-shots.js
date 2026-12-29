/**
 * Scene camera driver and shot helpers: samples scripted tracks (including actor-carried `camOn`
 * origins), protects headroom on tight master lenses, computes continuous gallop ground tremor,
 * applies narrow-screen pullback, drives stage lights, depth-of-field, shadow focus, and cut events.
 *
 * ```js
 * const shots = createSceneShots({ camera, getSpace: () => ({ id: 'world', ground: groundAt }) });
 * const film = { A: { x: 0, y: 0, z: 0 }, t: 0, p: new THREE.Vector3(), l: new THREE.Vector3(), rig: camera.clone(), blend: 1 };
 * shots.shoot(film, { cam: [[0, 0, 4, 1.7, 0, 0, 1.5]] }, 0); // from second 0: where it stands from the scene's middle, and what it looks at
 * ```
 *
 * @level world
 * @need a film's camera that follows the shots I wrote for a scene
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';
import { createCameraImpulse, createCameraTrackSampler } from './camera-track.js';
import { MASTER_HEADROOM_NEAR, keepOverGround, masterFloors, masterLongLens, protectMasterHeadroom, swayMaster } from './master-framing.js';
import { createNarrowFraming } from './stage-lights.js';
import { actorHeadTop as defaultHeadTop } from './scene-coverage.js';
import { createShotSight } from './shot-sight.js';

const STAGE_ASPECT = 1.5,
  SHADOW_SPAN = 2.5,
  SHADOW_ROOM = 8,
  SHADOW_LEAST = 24,
  GALLOP_TREMOR_DIST = 11.5;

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
 * Resolves the world origin for a scene's camera keys: either the scene anchor `anchor`, or the
 * horizontal position of an active actor named by `ev.camOn` (for cameras carried aboard moving boats/carts).
 * @param {object} ev Scene event record with optional `camOn` actor id.
 * @param {{ x: number, y: number, z: number }} anchor Scene anchor.
 * @param {Record<string, object>} actors Actor table by id.
 * @param {{ x: number, y: number, z: number }} out Scratch origin object written when carried.
 * @param {(actor: object) => { x: number, z: number }} [carriedAhead] How far what carries the actor has moved since the actor last did.
 * @returns {{ x: number, y: number, z: number }} Effective track origin.
 */
export function trackOrigin(ev, anchor, actors, out, carriedAhead = null) {
  const a = ev.camOn && actors[ev.camOn];
  if (!a || !a.active) return anchor;
  const ahead = carriedAhead?.(a);
  out.x = a.x + (ahead?.x ?? 0);
  out.y = anchor.y;
  out.z = a.z + (ahead?.z ?? 0);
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
 * @param {Record<string, () => import('three').Vector3>} [options.targets] What a camera row may look at by name in place of a point, each where it
 *   is now (`{ '@ship': () => ship.position }`): what moves across the sky or the sea by itself.
 * @param {Function} [options.coverShot] Automatic closer-shot selector (`(ev, t, p, l, trackState) => fov`).
 * @param {(x: number, y: number, z: number) => boolean} [options.lensBlocked] Blocked-lens check for narrow pullback.
 * @param {(actor: object) => number} [options.actorHeadTop] Crown height sampler.
 * @param {() => { update: Function, overcast: Function }} [options.makeStageLights] Makes the lights of the stage (`createStageLights`), once, for the first shot.
 * @param {{ update: Function }} [options.practicalFlame] Optional practical-flame tracker.
 * @param {(reach: number, frame: number, opts: object) => void} [options.focusOn] Optional depth-of-field focus updater.
 * @param {{ x: number, z: number, r: number, frame: number }} [options.shadowFocus] The record the sun's shadow box is tightened by on closer shots: about where, how
 *   wide, and in which frame it was asked for.
 * @param {() => void} [options.dropHistory] Clears temporal anti-aliasing history on camera cuts.
 * @param {() => void} [options.onCut] Called once the camera lands on a new cut.
 * @param {(actor: object) => { x: number, z: number }} [options.carriedAhead] How far the platform under an actor has moved since
 * the actor last travelled (the figures' `carriedAhead`): a camera that rides with the actor then keeps step with the platform however uneven the frames.
 * @param {number} [options.stageAspect] Reference framing aspect ratio (default `1.5`).
 * @param {object | null} [options.shotSight] Optional sight-line controller (`createShotSight`) or options object (`scene`, `renderer`, `crowds`, `resolveAnchor`, `heightAt`, `plantAround`, `getPropObject`, `bounds`) that steps blocked scripted shots cleanly aside.
 * @returns {{ shoot: (director: object, ev: object, dt: number) => void, overcast: (share: number) => void, triggerImpulse: (event: object) => void, clearImpulse: () => void, sight: object | null }}
 *   `overcast(share)` greys the stage's moonlight as cloud covers it, from 0 to 1.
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
  targets = {},
  coverShot = () => 0,
  lensBlocked = () => false,
  actorHeadTop = defaultHeadTop,
  makeStageLights = null,
  practicalFlame = null,
  focusOn = null,
  shadowFocus = null,
  dropHistory = null,
  onCut = null,
  carriedAhead = null,
  stageAspect = STAGE_ASPECT,
  shotSight = null,
}) {
  function resolveNamedTarget(name, out) {
    if (!targets[name]) throw new Error(`Unknown camera target ${name}: there is ${Object.keys(targets).join(', ') || 'none'}`);
    out.copy(targets[name]());
  }
  let stageLights = null,
    covered = 0; // the share of the sky that is clouded over

  const frameNarrow = createNarrowFraming({ blocked: lensBlocked, stageAspect }),
    cameraImpulse = createCameraImpulse(),
    sampleTrack = createCameraTrackSampler(resolveNamedTarget),
    sight =
      shotSight && typeof shotSight.adjust === 'function'
        ? shotSight
        : shotSight
          ? createShotSight({
              camera,
              actorList,
              actors,
              getSpace,
              getBaseFov,
              resolveNamedTarget,
              lensBlocked,
              actorHeadTop,
              ...shotSight,
            })
          : null,
    _trackState = {
      namedTarget: null,
      explicitLens: false,
      lowShot: false,
      keepHeadroom: true,
      framed: false,
      sinceCut: Infinity,
      speed: 0,
    },
    _carried = { x: 0, y: 0, z: 0 };

  function triggerImpulse(event) {
    if (!event) return;
    const dist = event.x !== undefined && event.z !== undefined ? Math.hypot(event.x - camera.position.x, event.z - camera.position.z) : 0;
    cameraImpulse.trigger(event.strength ?? 0.55, dist);
  }

  function clearImpulse() {
    cameraImpulse.clear();
    sight?.clear();
  }

  function overcast(share) {
    covered = share;
    stageLights?.overcast(share);
  }

  function shoot(playback, scene, dt) {
    const space = getSpace(),
      baseFov = getBaseFov(),
      keyLens = sampleTrack(
        scene.cam,
        playback.t,
        trackOrigin(scene, playback.A, actors, _carried, carriedAhead),
        playback.p,
        playback.l,
        _trackState,
      );
    swayMaster(playback.p, playback.t);
    const longLens = masterLongLens(baseFov, keyLens, playback.t),
      narrow = camera.aspect < stageAspect;
    const closer = coverShot(scene, playback.t, playback.p, playback.l, _trackState);
    const appliedFov = closer || (narrow ? frameNarrow(playback, longLens, dt, baseFov, wideFov, camera.aspect) : baseFov - longLens);
    setFov(appliedFov);
    if (sight && playback.sight !== sight) playback.sight = sight; // for the tools that ask what became of each shot
    if (!closer) {
      const floors = masterFloors(scene, space, _trackState.lowShot);
      keepOverGround(playback.p, playback.l, floors, space.ground);
      if (sight && sight.adjust(playback, scene, playback.p, playback.l)) keepOverGround(playback.p, playback.l, floors, space.ground);
      if (_trackState.keepHeadroom) protectMasterHeadroom(playback.p, playback.l, appliedFov, actorList);
    } else sight?.lookAhead(playback, scene);
    cameraImpulse.setTremor(gallopTremorLevel(playback.p, actorList));
    cameraImpulse.apply(dt, playback.p, playback.l);
    playback.rig.position.copy(playback.p);
    playback.rig.lookAt(playback.l);
    const day = getDay(),
      frame = getFrame();
    practicalFlame?.update(playback.l, space.id, !!space.indoors, day, getElapsed());
    if (!stageLights && makeStageLights) {
      stageLights = makeStageLights();
      stageLights.overcast(covered);
    }
    const jumped = stageLights ? stageLights.update(playback.p, playback.l, !!closer, day, dt, actorList) : false;
    if (jumped) dropHistory?.();
    const reach = playback.p.distanceTo(playback.l);
    if (closer) {
      focusOn?.(reach, frame, { dt, snap: jumped, strength: 1 });
      if (shadowFocus) {
        shadowFocus.x = playback.l.x;
        shadowFocus.z = playback.l.z;
        shadowFocus.r = Math.max(SHADOW_LEAST, reach * SHADOW_SPAN + SHADOW_ROOM);
        shadowFocus.frame = frame;
      }
    } else if (reach < MASTER_HEADROOM_NEAR) {
      focusOn?.(reach, frame, { dt, snap: jumped, strength: 0.46 * sstep(MASTER_HEADROOM_NEAR, 3.0, reach) });
    }
    if (playback.blend < 1) {
      playback.blend = Math.min(1, playback.blend + dt / 1.9);
      const e = playback.blend * playback.blend * (3 - 2 * playback.blend);
      camera.position.lerpVectors(playback.fromPos, playback.p, e);
      camera.quaternion.slerpQuaternions(playback.fromQuat, playback.rig.quaternion, e);
    } else {
      camera.position.copy(playback.p);
      camera.quaternion.copy(playback.rig.quaternion);
    }
    if (jumped) onCut?.();
  }

  return { shoot, overcast, triggerImpulse, clearImpulse, sight };
}
