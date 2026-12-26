/**
 * How finely a world is drawn on the device it is shown on: three levels with everything they change, a first guess from the device, the
 * frames timed on its graphics card and the level moved until they hold, and the visitor's own choice, kept for the next visit.
 *
 * ```js
 * const quality = createWorldQuality({ renderer, sky, picture, resize, name: 'harbour' });
 * quality.start(); // before the first picture
 * quality.settle(); // once the first pictures have been drawn: from here the frames are timed
 * const loop = createFrameLoop({ step, render, fit: quality.timing });
 * ```
 *
 * @level part
 * @need quality for phone and desk that fits itself to the device
 * @module
 */
import { createDeviceQuality, resolveDevicePresets } from '../../runtime/device/device-quality.js';
import { readDevice } from '../../runtime/device/device.js';
import { createGpuTiming } from '../../runtime/frames/gpu-timing.js';
import { createQualityFit, offerFor } from '../../runtime/device/quality-fit.js';
import { createLevelFigures, createQualityLadder } from '../../runtime/device/quality-ladder.js';
import { BY_HAND, LEVELS, createQualityStore, presetOf } from '../../runtime/device/quality-store.js';
import { createUnseenMoment } from '../picture/unseen-moment.js';

/**
 * The parts of a desk's picture that Automatic gives up and back one at a time, as `createQualityLadder` takes them: each with its
 * settings from High's to Medium's, and what a step down gains and loses by the desk's table of docs/quality.md. A desk keeps the
 * screen's own size and its people whole at every level: less of the first is seen at once, and less of the second gained nothing in the two cities where it was timed.
 * The rest as in {@link QUALITY_LEVELS}.
 */
export const DESK_STEPS = Object.freeze([
  {
    name: 'glow',
    words: 'glow',
    settings: [
      { glowEvery: 1, eyeEvery: 1 },
      { glowEvery: 2, eyeEvery: 4 },
    ],
    down: [{ card: 3.46, script: 0.67, memory: 0, loss: 0.46 }],
  },
  {
    name: 'shadow',
    words: 'shadows',
    settings: [
      { shadow: 2048, range: 85, every: 1, nightEvery: 1 },
      { shadow: 2048, range: 85, every: 2, nightEvery: 4 },
      { shadow: 1024, range: 68, every: 2, nightEvery: 4 },
    ],
    down: [
      { card: 1.03, script: 0, memory: 0, loss: 0.12 },
      { card: 0, script: 0.52, memory: 24, loss: 1.3 },
    ],
  },
  {
    name: 'corners',
    words: 'shade in corners',
    settings: [
      { contact: 1.4, occlusion: true },
      { contact: 0, occlusion: true },
      { contact: 0, occlusion: false },
    ],
    down: [
      { card: 0.82, script: 0, memory: 0, loss: 0.23 },
      { card: 0.7, script: 0.65, memory: 0, loss: 2.36 },
    ],
  },
  {
    name: 'air',
    words: 'clouds and rain',
    settings: [
      { clouds: 'high', rain: 1 },
      { clouds: 'medium', rain: 0.8 },
    ],
    down: [{ card: 0, script: 0, memory: 14, loss: 0.42 }],
  },
]);
/** What a frame at a desk's Medium cost the card and the script, in milliseconds, where the gains of {@link DESK_STEPS} were measured. */
export const DESK_FRAME = Object.freeze({ card: 14.64, script: 6.5 });
const deskFigures = createQualityLadder({ steps: DESK_STEPS }).figuresOf;

/**
 * What each level changes. `post`, `taa` and `samples`: the passes over the picture and how its edges are smoothed; `contact`: the
 * shadows in corners; `shadow`: the side of the sun's shadow map in texels, 0 for none, and `range`: how far round the visitor it
 * reaches; `clouds`: a level of `CLOUD_LEVELS`; `detail`: how far out people keep their detail, 1 the farthest; `crowd`: the
 * share of the people shown; `rain`: the share of its streaks; `occlusion`: whether what stands close is shaded at all; `every` and
 * `nightEvery`: the frames between two drawings of the sun's shadows, `glowEvery` and `eyeEvery`: of the glow and of the eye's getting used
 * to the light, 1 for each frame. `ultra` holds nothing back that the eye can see, whatever a frame then costs: it is written out whole, never
 * laid over another, and only the visitor's own choice takes it (docs/quality.md).
 */
export const QUALITY_LEVELS = Object.freeze({
  low: { post: false, contact: 0, shadow: 0, range: 85, clouds: 'low', detail: 0.72, crowd: 0.5, rain: 0.5 },
  medium: { post: true, taa: true, crowd: 1, detail: 1, ...deskFigures('medium') },
  high: { post: true, taa: true, crowd: 1, detail: 1, ...deskFigures('high') },
  ultra: {
    post: true,
    taa: true,
    crowd: 1,
    detail: 16,
    glowEvery: 1,
    eyeEvery: 1,
    shadow: 8192,
    range: 240,
    every: 1,
    nightEvery: 1,
    contact: 1.4,
    occlusion: true,
    clouds: 'ultra',
    rain: 1,
    screen: 1,
    world: 1,
    fog: null,
  },
});
const CLOUDS = ['low', 'medium', 'high', 'ultra'];
/** For each figure of a level, which way of it shows more, as `levelFaults` of runtime/device/level-faults.js asks. A world with figures of its own adds theirs. */
export const QUALITY_FULLER = Object.freeze({
  post: 'on',
  taa: 'on',
  crowd: 'more',
  detail: 'more',
  glowEvery: 'less',
  eyeEvery: 'less',
  shadow: 'more',
  range: 'more',
  every: 'less',
  nightEvery: 'less',
  contact: 'more',
  occlusion: 'on',
  clouds: (one, other) => CLOUDS.indexOf(one) >= CLOUDS.indexOf(other),
  rain: 'more',
  screen: 'more',
  world: 'more',
  fog: 'off', // a haze that closes the view
});
/** What is otherwise on a phone, level by level; its Medium is where the last settings of {@link PHONE_STEPS} stand. */
export const PHONE_LEVELS = Object.freeze({ low: { screen: 0.75, world: 0.8 } });
/**
 * The parts of a phone's picture that Automatic gives up and back one at a time, as `createQualityLadder` takes them: each with its
 * settings from High's to Medium's, and what a step down gains and loses by the table of docs/quality.md. `screen`: the share of the
 * screen's own texels the page is drawn at; `world`: the share of that the scene is drawn at before it is made larger; `fog`: how near the haze closes the view, as `setFogFar` of
 * `createDayCycle` takes it.
 */
export const PHONE_STEPS = Object.freeze([
  {
    name: 'size',
    words: 'size of the picture',
    settings: [
      { screen: 1, world: 1 },
      { screen: 1, world: 0.8 },
      { screen: 0.75, world: 1 },
      { screen: 0.75, world: 0.8 },
    ],
    down: [
      { card: 0.48, script: 0.09, memory: 18.7, loss: 5.16 },
      { card: 0.15, script: 0.08, memory: 4, loss: 0.67 },
      { card: 0.17, script: 0, memory: 10.5, loss: 2.28 },
    ],
  },
  {
    name: 'shadow',
    words: 'shadows',
    settings: [
      { shadow: 2048, range: 85, every: 1, nightEvery: 1 },
      { shadow: 1024, range: 40, every: 2, nightEvery: 6 },
      { shadow: 768, range: 28, every: 4, nightEvery: 12 },
    ],
    down: [
      { card: 0.13, script: 0.28, memory: 24, loss: 1.46 },
      { card: 0, script: 0, memory: 3.5, loss: 0.23 },
    ],
  },
  {
    name: 'corners',
    words: 'shade in corners',
    settings: [{ contact: 1.4 }, { contact: 0 }],
    down: [{ card: 0.01, script: 0.16, memory: 0, loss: 1.32 }],
  },
  {
    name: 'people',
    words: 'people far off',
    settings: [{ detail: 1 }, { detail: 0.52 }],
    down: [{ card: 0.17, script: 0.2, memory: 0, loss: 1.34 }],
  },
  {
    name: 'distance',
    words: 'the far distance',
    settings: [{ fog: null }, { fog: { extinction: 2.5, min: 1800, groundMin: 1100, nightMax: 450, max: 5000 } }],
    down: [{ card: 0.34, script: 0.16, memory: 0, loss: 4.05 }],
  },
  {
    name: 'air',
    words: 'glow, clouds and rain',
    settings: [
      { clouds: 'high', rain: 1, glowEvery: 1, eyeEvery: 1 },
      { clouds: 'low', rain: 0.5, glowEvery: 4, eyeEvery: 4 },
    ],
    down: [{ card: 0.47, script: 0, memory: 24.9, loss: 0.96 }],
  },
]);
/** What a frame at Medium cost the card and the script, in milliseconds, where the gains of {@link PHONE_STEPS} were measured. */
export const PHONE_FRAME = Object.freeze({ card: 1.66, script: 2.42 });

// What the ladder of each aim is made of. `opensWithin`: the megabytes over Medium that a phone's page may open with.
const PARTS = {
  performance: { steps: PHONE_STEPS, frame: PHONE_FRAME, opensWithin: 60 },
  quality: { steps: DESK_STEPS, frame: DESK_FRAME },
};

/**
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {object} options.sky What `createWorldSky` gave: its shadows, haze, clouds and rain follow the level.
 * @param {object} options.picture What `createWorldPicture` gave.
 * @param {(share: number) => void} [options.resize] Sizes the picture again, at this share of the screen's own texels.
 * @param {string} [options.name='world'] Under which the visitor's choice is kept in the browser.
 * @param {string} [options.level] The level it holds, whatever the device; without it the level fits itself.
 * @param {Record<string, object>} [options.levels] Over {@link QUALITY_LEVELS}, level by level.
 * @param {Record<string, object>} [options.phone] Over {@link PHONE_LEVELS}, level by level.
 * @param {{ steps?: object[], order?: string[], pin?: Record<string, number>, opensWithin?: number } | false} [options.ladder] How
 *   Automatic goes between Medium and High, one part of the picture at a time. `steps`: parts of the world's own, with what each
 *   gains and loses, or others in place of those of {@link PHONE_STEPS} and {@link DESK_STEPS} by the same name; their figures come to `onLevel`. `order`: the
 *   parts to give back first; `pin`: the setting a part keeps; `opensWithin`: the megabytes over Medium a page may open with; false for the three levels alone.
 * @param {import('three').PerspectiveCamera} [options.camera] The visitor's: more is then drawn only while it turns, or is cut to another
 *   view, and nobody sees it come.
 * @param {() => string[]} [options.idle] The names of the parts with nothing to give up where the visitor is now.
 * @param {import('../../runtime/device/device.js').Device} [options.device] What it is shown on, as `readDevice` tells it; read from the browser unless given.
 * @param {(name: string) => void} [options.renew] Loads the page again, by which the level that holds nothing back is taken and left
 *   (`createQualityFit`); without it the level changes where it is.
 * @param {() => void} [options.warm] Compiles what a new level draws with, before it is drawn.
 * @param {(level: object, name: string) => void} [options.onLevel] What else is to follow the level.
 * @param {(name: string) => void} [options.onChange] Told of the level drawn at and of a new suggestion.
 * @returns {object} `start()`, `settle()`, `rest()` after a resize; `timing` for `createFrameLoop`; `getName()`, `getLevel()` with its figures, and `levelNow()`, which
 *   names a ladder's too;
 *   `suggestedQuality()`, `recommendedQuality()`, `chosenQuality()`, `chooseQuality(name | null)` and `reducedNow()`, for `qualitySetting`; `cardTime()`; `hold(who, held)`;
 *   `store`.
 * @throws {TypeError} In one line, for a level that is not there.
 */
export function createWorldQuality({
  renderer,
  sky,
  picture,
  resize = () => {},
  name = 'world',
  level,
  levels = {},
  phone = {},
  ladder: own = {},
  camera,
  idle,
  device = readDevice(),
  renew = null,
  warm = () => {},
  onLevel = () => {},
  onChange = () => {},
}) {
  const names = Object.keys(QUALITY_LEVELS);
  for (const given of [...(level ? [level] : []), ...Object.keys(levels), ...Object.keys(phone)])
    if (!names.includes(given)) throw new TypeError(`createWorldQuality: there is no level "${given}", only: ${names.join(', ')}`);
  const over = (under, more) => Object.fromEntries(names.map(each => [each, { ...under[each], ...more[each] }])),
    { steps: more = [], ...rest } = own || {},
    aimed = PARTS[device.aim],
    steps = [
      ...aimed.steps.map(step => more.find(({ name: same }) => same === step.name) ?? step),
      ...more.filter(({ name: added }) => !aimed.steps.some(step => step.name === added)),
    ],
    parts = createQualityLadder({ ...aimed, steps, ...rest }),
    onLadder = Object.fromEntries(LEVELS.map(each => [each, parts.figuresOf(each)])),
    // a part of the world's own that has no word on the levels taken by hand is there at its fullest
    whole = Object.assign({}, ...more.map(({ settings }) => settings[0])),
    base = Object.fromEntries(
      names.map(each => [each, BY_HAND.includes(each) ? { ...whole, ...QUALITY_LEVELS[each] } : QUALITY_LEVELS[each]]),
    ),
    presets = resolveDevicePresets(over(over(base, onLadder), levels), device, over(over(PHONE_LEVELS, onLadder), phone)),
    ladder = own ? parts : null,
    state = { quality: level ?? 'medium' },
    { sun, shadowCfg, fitShadowCamera, setFogFar } = sky.cycle,
    { post } = picture,
    { cardBlocks, cardDone } = createGpuTiming(renderer),
    { deviceQuality } = createDeviceQuality({ renderer, device }),
    store = createQualityStore(name, { device, levels: ladder?.names });
  const figuresOf = createLevelFigures(presets, ladder);
  let drawn = null; // the figures in use

  function apply(to) {
    const preset = (state.quality = presetOf(to)),
      now = (drawn = figuresOf(to));
    sun.castShadow = now.shadow > 0;
    if (now.shadow && sun.shadow.mapSize.x !== now.shadow) {
      sun.shadow.mapSize.set(now.shadow, now.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    shadowCfg.range = now.range;
    shadowCfg.every = now.every ?? 1;
    shadowCfg.nightEvery = now.nightEvery ?? shadowCfg.every;
    sun.shadow.autoUpdate = shadowCfg.every === 1;
    sun.shadow.needsUpdate = true;
    fitShadowCamera();
    setFogFar(now.fog ?? null);
    sky.setClouds(now.clouds);
    sky.setRain(now.rain);
    post.scale = now.world ?? 1;
    post.bloomEvery = now.glowEvery ?? 1;
    post.eyeEvery = now.eyeEvery ?? 1;
    post.aoEnabled = now.occlusion !== false;
    picture.use(now, globalThis.devicePixelRatio || 1);
    resize(now.screen ?? 1);
    onLevel(now, preset);
    onChange(preset);
  }

  const fit = createQualityFit({
    state,
    post,
    cardBlocks,
    cardDone,
    store,
    ladder,
    idle,
    isUnseen: camera && createUnseenMoment({ camera }),
    deviceQuality: () => level ?? deviceQuality(),
    applyQuality: apply,
    setDrawScale: () => {},
    warmShaders: warm,
    emit: (_, to) => onChange(to),
    noteLog: () => {},
    adaptiveResolution: false,
    byHand: BY_HAND,
    renew,
    offers: offerFor(device),
  });

  return {
    start() {
      if (level) apply(level);
      else fit.startQuality();
    },
    settle() {
      if (!level) fit.settleQuality();
    },
    rest: fit.rest,
    timing: level ? undefined : { due: fit.probeDue, done: fit.probed },
    getName: () => state.quality,
    levelNow: fit.levelNow,
    getLevel: () => drawn ?? presets[state.quality],
    suggestedQuality: fit.suggestedQuality,
    recommendedQuality: fit.recommendedQuality,
    chosenQuality: fit.chosenQuality,
    chooseQuality: fit.chooseQuality,
    reducedNow: () => parts.reduced(fit.levelNow()),
    cardTime: fit.cardTime,
    hold: fit.holdQualityFor,
    store,
  };
}
