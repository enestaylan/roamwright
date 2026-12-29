/**
 * Holds an even rate on a phone that is a little short of sixty frames at its level: the world is drawn smaller inside the picture, down to
 * the least its level allows, and where even that is uneven every other refresh is drawn.
 *
 * ```js
 * const pace = createLevelPace({ levels, fit, post, state, figures, resize, noteLog: console.log });
 * if (pace.frame(performance.now())) console.log('this refresh is drawn'); // asked at each refresh
 * pace.presetChanged(); // after each change of the level
 * ```
 *
 * @level part
 * @need an even rate of frames at any level of quality
 * @module
 */
import { createSteadyFrames } from '../../runtime/frames/steady-frames.js';

/**
 * @param {object} options
 * @param {object} options.levels What `createQualityLevels` gave: how a preset grows back is its `paceRecovery`, as `getRecovery` of
 *   {@link runtime/frames/steady-frames!createSteadyFrames | createSteadyFrames} gives it.
 * @param {object} options.fit What `createLevelFit` gave; it steps nothing down while a smaller world can still mend the rate.
 * @param {object} options.post The passes over the picture, which draw the world at `scale`.
 * @param {{ quality: string, mode?: string }} options.state The preset in use, and what the page is doing.
 * @param {{ worldScale: number, worldLeast: number }} options.figures The share of each side of the picture that the level draws the world at, and the
 *   least: a level whose two are the same is never drawn smaller, only held at half the rate.
 * @param {() => void} options.resize Sizes the picture again.
 * @param {(mode?: string) => boolean} [options.judged] In which modes the rate is watched.
 * @param {(kind: string, text: string) => void} [options.noteLog] Writes a line into the diagnostic log.
 * @returns {object} What `createSteadyFrames` gives. A desk and a tablet draw every refresh at their own size.
 */
export function createLevelPace({ levels, fit, post, state, figures, resize, judged = () => true, noteLog = () => {} }) {
  const size = () => figures.worldScale;
  function note(what, scale, shown) {
    const at = `(${Math.round(shown)} frames shown`,
      card = fit.cardTime()?.toFixed(1) ?? '?';
    if (what === 'scale')
      noteLog(
        'note',
        `world drawn at ${scale.toFixed(2)} of each side, ${post.drawn.join(' x ')} ${at} before, the card's frame ${card} ms) at ${state.quality}`,
      );
    else if (what === 'halved') noteLog('note', `frames held at half the rate: the full one was not kept ${at}) at ${state.quality}`);
    else noteLog('note', `drawing every refresh again ${at}) at ${state.quality}`);
  }
  return createSteadyFrames({
    active: () => levels.device.aim === 'performance',
    mode: () => state.mode,
    judged,
    note,
    getRecovery: () => levels.presets[state.quality]?.paceRecovery,
    ownScale: size,
    leastScale: () => (post.on ? figures.worldLeast : size()), // where nothing upscales the world it keeps its own size
    setScale(scale) {
      post.scale = scale;
      resize();
    },
    holdFit: held => fit.holdQualityFor('pace', held), // it never frees a preset that a measurement holds
  });
}
