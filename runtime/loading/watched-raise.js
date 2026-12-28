/**
 * Raises things in a world that is being drawn and tells of each that held a frame: it begins on a frame of its own, the frames drawn while it
 * rises are watched, and the longest is told with its name when anyone would have seen it.
 *
 * ```js
 * const raise = createWatchedRaise({ isDrawn: () => true, onHeld: (id, ms) => console.log(`${id} held a frame for ${ms} ms`) });
 * await raise('the mill', async () => {});
 * ```
 *
 * @level place
 * @need find what holds a frame as it is built in a drawn world
 * @module
 */
import { nextFrame, painted, watchFrames } from '../frames/frame-yield.js';

/** A frame this long while something is raised is a hitch its builder owes a breath for, milliseconds. */
export const HELD_FRAME_MS = 40;

/**
 * Makes one.
 *
 * @param {object} world
 * @param {() => boolean} world.isDrawn Whether the visitor's frames show the world now (no title, no hidden page).
 * @param {() => boolean} [world.isUnseen] Whether they are drawn behind a closed curtain, where a held frame is seen by nobody.
 * @param {() => boolean} [world.isSettling] Whether a long job has only just ended (the ground's bake): the first raise after it then gives the
 *   page a painted frame more, for what that job leaves to be cleared away.
 * @param {(id: string, ms: number) => void} world.onHeld Told of each that held a frame.
 * @param {number} [world.heldMs=40] {@link HELD_FRAME_MS}.
 * @param {{ nextFrame: () => Promise<void>, painted: () => Promise<void>, watchFrames: () => () => number }} [world.frames] The page's frames.
 * @returns {(id: string, raise: () => Promise<any>) => Promise<void>} Raises one.
 */
export function createWatchedRaise({
  isDrawn,
  isUnseen = () => false,
  isSettling = () => false,
  onHeld,
  heldMs = HELD_FRAME_MS,
  frames = { nextFrame, painted, watchFrames },
}) {
  let isSettled = false;

  async function cleanFrame() {
    await frames.nextFrame();
    if (isSettled || !isSettling()) return;
    isSettled = true;
    await frames.painted();
    await frames.nextFrame();
  }

  return async (id, raise) => {
    if (isDrawn()) await cleanFrame();
    const longest = isDrawn() && !isUnseen() ? frames.watchFrames() : null;
    try {
      await raise();
    } finally {
      const held = longest?.() ?? 0;
      if (held > heldMs) onHeld(id, Math.round(held));
    }
  };
}
