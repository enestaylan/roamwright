/**
 * Which of a crowd's draws a person is in this frame (crowd-update.js): one of the near ones, bent bone by bone, by how close they are; a
 * light one far off; or, in a press or a great mass, that of the whole press.
 *
 * @level place
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { CROWD_FAR_FRAMES, CROWD_FAR_SIT, CROWD_FAR_STILL, CROWD_FAR_STILLS } from './crowd-rig.js';
import { crowdTier } from './crowd-levels.js';

/** Metres within which near look geometries are requested. */
export const LOOK_AHEAD = 75;
/** Metres within which a press-1 front rank promotes to close skinned detail. */
export const PRESS_FRONT = 18;
const REMOTE_FROM = 95, // metres from which a person is one of the light draw,
  REMOTE_EDGE = 5; // and how far this side of it and past it they stay in the draw they are in
const PRESS_CLOSE = 11; // metres within which a press-2 deep member promotes from packed press to remote

/**
 * What a frame knows of how it looks at its crowds, filled anew for each.
 *
 * @returns {object} The time and its step, whether there are shadows and a mirror, how many are posed, and the lens with the squared
 *   distances that follow from it.
 */
export const crowdView = () => ({
  t: 0,
  dt: 0,
  shadows: false,
  reflect: false,
  posed: 0,
  lens: 1,
  detailInvSq: 1,
  detailMore: 1, // how much further than their own distances the finer bodies reach, 1 at least
  leastRange: 0, // metres to which every crowd is drawn, though its own range is less
  pressed: true, // whether who stands deep in a press is drawn in its packed form
  remoteIn: 0,
  remoteOut: 0,
  castWithinSq: Infinity,
  pressFromSq: Infinity,
  massFromSq: Infinity,
  met: 0, // how many near ones the camera has before it,
  awaited: 0, // and how many of them have no body of their own yet
  standIns: true, // whether one who is near, and whose own body is not made yet, stands there in the body all have from afar
});

/**
 * Works out how far off a frame's light draw begins, by its lens and by how much of the distance the quality keeps.
 *
 * @param {ReturnType<typeof crowdView>} view Its `lens` and `remoteScale` told; `remoteIn` and `remoteOut` are set, metres squared.
 */
export function remoteEdge(view) {
  const inside = (REMOTE_FROM - REMOTE_EDGE) * view.lens * view.remoteScale,
    outside = (REMOTE_FROM + REMOTE_EDGE) * view.lens * view.remoteScale;
  view.remoteIn = inside * inside;
  view.remoteOut = outside * outside;
}

/**
 * Makes the choice of a person's draw for a crowd's batches.
 *
 * @param {object} batches The crowd's draws (`createCrowdBatches`).
 * @param {ReturnType<typeof crowdView>} view What the frame knows; read at each call.
 * @param {object | null} [heads] The nearest heads selected last frame. Their necks and hands fit only the finest body.
 * @returns {(member: object, variant: object, press: number, casts: boolean, distanceSquared: number, inCamera: boolean) => object} The
 *   batch, or null for one who is not to be seen yet. It settles `member.lod` and `member.remote`, counts who is `met` and who of them is `awaited` in the view, and asks for the near look of one who comes close.
 */
export function createTierChoice(batches, view, heads = null) {
  return function batchOf(member, variant, press, casts, distanceSquared, inCamera) {
    const active = batches.batches,
      { distant, unshadowed, remote, remoteUnshadowed } = active;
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
      const fitted = heads && inCamera && !press && !member.fall && view.maxLod === 3 && heads.needsBody(member);
      member.lod = fitted
        ? 3
        : view.maxLod
          ? Math.min(view.maxLod, crowdTier(distanceSquared * view.detailInvSq, member.lod, view.lens))
          : 0;
      if (inCamera && member.lod) {
        view.met++;
        if (!variant.lod) view.awaited++;
      }
      if (!variant.lod) {
        if (view.maxLod && inCamera && (member.lod || distanceSquared < (LOOK_AHEAD * view.lens * view.detailMore) ** 2))
          batches.wantLook(variant, distanceSquared);
        const isNear = member.lod > 0;
        member.lod = 0;
        if (isNear && !view.standIns) return null;
      }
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
    return batch;
  };
}

/**
 * The row of the kept poses for one far off.
 *
 * @param {string} focus What they are at.
 * @param {number} speed Metres a second.
 * @param {number} phase How far they are through their stride, 0 to 1.
 * @param {number} idle How far through the breath of one who stands, in whole breaths.
 * @returns {number}
 */
export function farPoseRow(focus, speed, phase, idle) {
  const still = CROWD_FAR_STILLS.indexOf(focus),
    clip = still >= 0 ? CROWD_FAR_SIT : speed < 0.06 ? 0 : speed < 1 ? 1 : speed < 1.55 ? 2 : speed < 2.3 ? 3 : 4;
  const beat = clip ? phase : idle % 1;
  return clip === CROWD_FAR_SIT
    ? clip * CROWD_FAR_FRAMES + still * CROWD_FAR_STILL + Math.floor(beat * CROWD_FAR_STILL)
    : clip * CROWD_FAR_FRAMES + Math.floor(beat * CROWD_FAR_FRAMES);
}

/**
 * How far out people are posed joint by joint in the next frame, where a page allows only so many of them.
 *
 * @param {number} scale The share of the usual distance in this frame.
 * @param {number} posed How many were posed so in it.
 * @param {number} most How many there may be; Infinity for as many as there are.
 * @returns {number} 0.55 to 1: at once less where there were too many, and slowly more again.
 */
export function riggedScaleAfter(scale, posed, most) {
  if (!Number.isFinite(most)) return 1;
  if (posed > most) return clamp(scale * Math.sqrt(most / posed), 0.55, 1);
  return scale < 1 && posed < most * 0.85 ? Math.min(1, scale * 1.06) : scale;
}
