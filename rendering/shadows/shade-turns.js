/**
 * The far shadow, the near one and the maps of the open sky by turns, so that no two of these heavy passes fall into one frame: not while
 * the visitor walks, and not in the hidden frames of an arrival, where each has a frame of its own.
 *
 * ```js
 * const page = { arrivalFrame: -1 },
 *   sun = { shadow: { autoUpdate: true, needsUpdate: false } };
 * const followShade = createShadeTurns({
 *   page,
 *   sun,
 *   far: (seconds, { defer }) => !defer, // createFarShadow's update: whether its map is drawn in this frame
 *   sky: (seconds, { defer }) => {}, // createSkyOcclusion's update
 *   isSkyPending: () => false,
 * });
 * followShade(1 / 60); // each frame, once the camera and the light stand
 * ```
 *
 * @level world
 * @need far shadows and the open sky's shade drawn by turns, never two in a frame
 * @module
 */
import { defersFarShadow, defersSky } from '../../runtime/frames/arrival-frames.js';

/**
 * @param {object} options
 * @param {{ arrivalFrame?: number, skyOpenPending?: boolean }} options.page The page's own state: which hidden frame of an arrival it is
 *   (`runtime/frames/arrival-frames.js`). `skyOpenPending` is set to whether the sky's maps are still due.
 * @param {{ shadow: { autoUpdate: boolean, needsUpdate: boolean } }} options.sun The light of the near shadow. Where its map is not drawn in
 *   every frame (`autoUpdate` false), it waits for the far one.
 * @param {(seconds: number, turn: { defer: boolean }) => boolean} options.far Brings the far shadow up to date unless it is put off, and
 *   answers whether its map is drawn in this frame.
 * @param {(seconds: number, turn: { defer: boolean }) => void} options.sky The same for the maps of the open sky.
 * @param {() => boolean} [options.isSkyPending] Whether those are still due.
 * @returns {(seconds: number) => void} Called once a frame.
 */
export function createShadeTurns({ page, sun, far, sky, isSkyPending = () => false }) {
  const farTurn = { defer: false },
    skyTurn = { defer: false };
  return function followShade(seconds) {
    const frame = page.arrivalFrame ?? -1;
    farTurn.defer = defersFarShadow(frame);
    const isFarDrawn = far(seconds, farTurn);
    if (isFarDrawn && !sun.shadow.autoUpdate) sun.shadow.needsUpdate = false;
    skyTurn.defer = isFarDrawn || defersSky(frame);
    sky(seconds, skyTurn);
    page.skyOpenPending = isSkyPending();
  };
}
