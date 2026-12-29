/**
 * Puts the levels of a world to use on the graphics card at hand: a first guess of what it can draw, its frames timed and the level moved
 * until they hold, and the visitor's own pick over it all.
 *
 * ```js
 * const levels = createQualityLevels({ name: 'harbour', desk: { steps: DESK_STEPS }, whole: { ultra: QUALITY_LEVELS.ultra } }),
 *   fit = createLevelFit({ levels, renderer, camera, post, draw: (figures, { name }) => console.log(name, figures.shadow) });
 * fit.startQuality(); // before the first picture
 * fit.settleQuality(); // once the first pictures have been drawn: from here the frames are timed
 * fit.chooseQuality('ultra'); // the visitor's pick, kept for the next visit; null follows the device again
 * ```
 *
 * @level part
 * @need the level of quality that this graphics card holds, and the visitor's own over it
 * @module
 */
import { createDeviceQuality } from '../../runtime/device/device-quality.js';
import { createQualityFit } from '../../runtime/device/quality-fit.js';
import { offerFor } from '../../runtime/device/quality-offer.js';
import { LEVELS, presetOf } from '../../runtime/device/quality-store.js';
import { createGpuTiming } from '../../runtime/frames/gpu-timing.js';
import { createLevelChange } from './level-change.js';
import { createUnseenMoment } from './unseen-moment.js';

/**
 * @param {object} options
 * @param {object} options.levels What {@link runtime/device/quality-levels!createQualityLevels | createQualityLevels} gave.
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {object} options.post The passes over the picture, as `createPostProcessing` tells of them (`on`, `scale`).
 * @param {(figures: object, told: { name: string, was: string, level: string, byItself: boolean }) => void} options.draw Draws with a level's
 *   figures from now on. `name`: its preset; `was`: the one before; `byItself`: the page took it in the middle of a visit, and not the visitor.
 * @param {{ quality: string, builds?: string }} [options.state] Where the preset in use is written: `quality`, and `builds`, the one the world is built
 *   by, which for a level between two presets is the one above, for what is built stays when the level moves.
 * @param {string} [options.held] The level it holds, whatever the device; without it the level fits itself.
 * @param {{ cardBlocks: () => boolean, cardDone: Function }} [options.card] The card's clock, as `createGpuTiming` gives it; one of its own unless given.
 * @param {import('three').PerspectiveCamera} [options.camera] The visitor's: more is then drawn only while it turns, or is cut to another view,
 *   and nobody sees it come.
 * @param {object} [options.cuts] The watch for such cuts, as `createShotCuts` makes it.
 * @param {() => string[]} [options.idle] The names of the parts with nothing to give up where the visitor is now.
 * @param {() => boolean} [options.mayRise] False while no more may be drawn, whatever the frames show.
 * @param {() => boolean} [options.mayChange] False while no change may be seen (a film's first shots).
 * @param {() => void} [options.warm] Told once a level was taken, to make ready what else it draws with.
 * @param {((figures: object, signal: AbortSignal) => Promise<unknown> | null) | null} [options.link] Makes ready what a level is drawn with before it is drawn, as
 *   `createLevelChange` takes it: nothing is timed meanwhile, and a level that is not ready in time is given up for the one in use.
 * @param {(from: object, to: object) => boolean} [options.isAnother] Whether the figures of two levels are drawn with other things, so that `link` is asked.
 * @param {number} [options.linkMs] How long that may take, in milliseconds.
 * @param {((name: string) => void) | null} [options.renew] Loads the page again, by which a level that only the visitor takes is taken and left.
 * @param {(name: string, value: string) => void} [options.emit] Told `quality` with the preset, when a new one is suggested.
 * @param {(kind: string, text: string) => void} [options.noteLog] Writes a line into the diagnostic log.
 * @returns {object} All that `createQualityFit` gives, and: `start()`, which draws at the level held or found; `applyQuality(level, { byItself })`; `deviceQuality()`, the guess, and
 *   `drawnInSoftware()`; `reducedNow()`, in words, what is less than High's now; `timing` for `createFrameLoop`, nothing where the level is held;
 *   `byHand`: the `steps`, where this device `start`s on them, what is `full`, and `use(place, share)`, which draws with any place on them at a share of
 *   each side of the picture's size, for a tool that measures what each gains and loses; `withSize(resize, sizes)` is the same with one step more, the
 *   shares of each side that the world is drawn at, for a device whose levels never give that up.
 */
export function createLevelFit({
  levels,
  renderer,
  post,
  draw,
  state = { quality: 'medium' },
  held,
  card = createGpuTiming(renderer),
  camera,
  cuts,
  idle,
  mayRise,
  mayChange,
  warm = () => {},
  link = null,
  isAnother,
  linkMs,
  renew = null,
  emit = () => {},
  noteLog = () => {},
}) {
  const { device, ladder, store } = levels,
    { deviceQuality, drawnInSoftware } = createDeviceQuality({ renderer, device });
  let chosen = null; // by hand, when the level in use was drawn first
  const change = createLevelChange({
    ...{ link, isAnother, limitMs: linkMs },
    draw(figures, told) {
      chosen = fit.chosenQuality();
      draw(figures, told);
    },
    onWait: isWaiting => fit.holdQualityFor('link', isWaiting),
    onGivenUp({ name, level, builds }) {
      Object.assign(state, { quality: name, builds });
      fit.stayAt(level, chosen);
    },
  });

  function applyQuality(level, { byItself = false } = {}) {
    const name = presetOf(level),
      was = state.quality;
    state.quality = name;
    // what a desk's level between two presets came down from stays built
    state.builds = device.aim === 'performance' || level === name ? name : LEVELS[LEVELS.indexOf(name) + 1];
    change.to(levels.figuresOf(level), { name, was, level, byItself, builds: state.builds });
  }

  const fit = createQualityFit({
    ...{ state, post, store, ladder, applyQuality, idle, mayRise, mayChange, renew, emit, noteLog },
    cardBlocks: card.cardBlocks,
    cardDone: card.cardDone,
    deviceQuality: () => held ?? deviceQuality(),
    isUnseen: camera && createUnseenMoment({ camera, cuts }),
    warmShaders: warm,
    adaptiveResolution: false,
    offers: offerFor(device),
  });

  const byHand = {
    steps: levels.steps,
    start: levels.start,
    full: levels.full,
    use(place, share = 1) {
      const { quality: name } = state,
        figures = levels.figuresAt(place, name);
      change.now(
        { ...figures, drawScale: (figures.drawScale ?? 1) * share },
        { name, was: name, level: name, byItself: false, builds: state.builds },
      );
    },
    withSize(resize, sizes = [1, 0.85]) {
      const whole = { ...levels.full, size: 0 };
      return {
        steps: [...levels.steps, { name: 'size', settings: sizes.map(worldScale => ({ worldScale })) }],
        start: whole,
        full: whole,
        use({ size, ...place }, share = 1) {
          byHand.use(place, share);
          post.scale = sizes[size] * share;
          resize();
        },
      };
    },
  };
  return {
    ...fit,
    applyQuality,
    deviceQuality,
    drawnInSoftware,
    start: () => (held ? applyQuality(held) : fit.startQuality()),
    timing: held ? undefined : { due: fit.probeDue, done: fit.probed },
    reducedNow: () => levels.reduced(fit.levelNow()),
    byHand,
  };
}
