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
import { programsOf } from '../loading/level-programs.js';
import { createPictureQuality } from '../picture/picture-quality.js';
import { createLevelFit } from '../picture/level-fit.js';
import { readDevice } from '../../runtime/device/device.js';
import { createQualityLevels } from '../../runtime/device/quality-levels.js';
import { createWholeLadder } from '../../runtime/device/whole-ladder.js';

/**
 * The parts of a desk's picture that Automatic gives up and back one at a time, as `createWholeLadder` takes them: each with its
 * settings from High's by Medium's ({@link DESK_MEDIUM}) to Low's, and what a step down gains and loses by the desk's table of
 * docs/quality.md. A desk keeps the screen's own size at every level: less of it is seen at once. What is marked `last` goes at Low itself, after
 * all else: how many people are about, the sun's shadows, and the passes over the picture.
 *
 * `post`, `taa` and `samples`: the passes over the picture and how its edges are smoothed; `contact`: the shadows in corners; `shadow`: the side
 * of the sun's shadow map in texels, 0 for none, and `range`: how far round the visitor it reaches; `clouds`: a level of `CLOUD_LEVELS`;
 * `detail`: how far out people keep their detail, 1 as on High; `crowd`: the share of the people shown; `rain`: the share of its streaks;
 * `aoEnabled`: whether what stands close is shaded at all; `shadowEvery` and `shadowNightEvery`: the frames between two drawings of the sun's shadows,
 * `bloomEvery` and `eyeEvery`: of the glow and of the eye's getting used to the light, 1 for each frame; `reach`: how far out a town's houses and vehicles
 * keep their finer forms, times what they say, Infinity for all of them in full; `mirror`: whether a wet street shows the town again.
 */
export const DESK_STEPS = Object.freeze([
  {
    name: 'glow',
    words: 'glow',
    settings: [
      { bloomEvery: 1, eyeEvery: 1 },
      { bloomEvery: 2, eyeEvery: 4 },
    ],
    down: [{ card: 3.46, script: 0.67, memory: 0, loss: 0.46 }],
  },
  {
    name: 'shadow',
    words: 'shadows',
    settings: [
      { shadow: 2048, range: 85, shadowEvery: 1, shadowNightEvery: 1 },
      { shadow: 2048, range: 85, shadowEvery: 2, shadowNightEvery: 4 },
      { shadow: 1024, range: 68, shadowEvery: 2, shadowNightEvery: 4 },
      { shadow: 768, range: 40, shadowEvery: 4, shadowNightEvery: 12 },
      { shadow: 0, range: 85, shadowEvery: 1, shadowNightEvery: 1 },
    ],
    down: [
      { card: 1.03, script: 0, memory: 0, loss: 0.12 },
      { card: 0, script: 0.52, memory: 24, loss: 1.3 },
      { card: 0.4, script: 0.4, memory: 7, loss: 1.1 },
      { card: 0.6, script: 0.6, memory: 5, loss: 1.66, last: true },
    ],
  },
  {
    name: 'corners',
    words: 'shade in corners',
    settings: [
      { contact: 1.4, aoEnabled: true },
      { contact: 0, aoEnabled: true },
      { contact: 0, aoEnabled: false },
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
      { clouds: 'low', rain: 0.5 },
    ],
    down: [
      { card: 0, script: 0, memory: 14, loss: 0.42 },
      { card: 0.3, script: 0, memory: 10, loss: 0.15 },
    ],
  },
  {
    name: 'people',
    words: 'people far off',
    settings: [{ detail: 1 }, { detail: 0.72 }],
    down: [{ card: 0.2, script: 0.2, memory: 0, loss: 2.51 }],
  },
  {
    name: 'mirror',
    words: 'reflections',
    settings: [{ mirror: true }, { mirror: false }],
    down: [{ card: 1.69, script: 2.01, memory: 5.9, loss: 0.74 }],
  },
  {
    name: 'houses',
    words: 'houses far off',
    settings: [{ reach: 1 }, { reach: 0.6 }],
    down: [{ card: 0.68, script: 0.2, memory: 0, loss: 2.62 }],
  },
  {
    name: 'crowd',
    words: 'people about',
    settings: [{ crowd: 1 }, { crowd: 0.5 }],
    down: [{ card: 0.4, script: 1.2, memory: 0, loss: 4.95, last: true }],
  },
  {
    name: 'passes',
    words: 'soft edges and glow',
    settings: [
      { post: true, taa: true },
      { post: false, taa: false },
    ],
    down: [{ card: 4, script: 0.8, memory: 90, loss: 20.16, last: true }],
  },
]);
/** Where a desk's Medium stands on the parts that go on below it. */
export const DESK_MEDIUM = Object.freeze({ shadow: 2, air: 1, people: 0, houses: 0, crowd: 0, passes: 0 });
/** What a frame at a desk's Medium cost the card and the script, in milliseconds, where the gains of {@link DESK_STEPS} were measured. */
export const DESK_FRAME = Object.freeze({ card: 14.64, script: 6.5 });
const deskFigures = createWholeLadder({ steps: DESK_STEPS, medium: DESK_MEDIUM }).figuresOf;

/**
 * What each level changes: Low, Medium and High on a desk are three places on its ladder ({@link DESK_STEPS}). `ultra` holds nothing back that the eye can
 * see, whatever a frame then costs: it is written out whole, never laid over another, and only the visitor's own choice takes it
 * (docs/quality.md).
 */
export const QUALITY_LEVELS = Object.freeze({
  low: deskFigures('low'),
  medium: deskFigures('medium'),
  high: deskFigures('high'),
  ultra: {
    post: true,
    taa: true,
    crowd: 1,
    detail: 16,
    reach: Infinity,
    mirror: true,
    bloomEvery: 1,
    eyeEvery: 1,
    shadow: 8192,
    range: 240,
    shadowEvery: 1,
    shadowNightEvery: 1,
    contact: 1.4,
    aoEnabled: true,
    clouds: 'ultra',
    rain: 1,
    drawScale: 1,
    worldScale: 1,
    fogFar: null,
  },
});
const CLOUDS = ['low', 'medium', 'high', 'ultra'];
/** For each figure of a level, which way of it shows more, as `levelFaults` of runtime/device/level-faults.js asks. A world with figures of its own adds theirs. */
export const QUALITY_FULLER = Object.freeze({
  post: 'on',
  taa: 'on',
  crowd: 'more',
  detail: 'more',
  reach: 'more',
  mirror: 'on',
  bloomEvery: 'less',
  eyeEvery: 'less',
  shadow: 'more',
  range: 'more',
  shadowEvery: 'less',
  shadowNightEvery: 'less',
  contact: 'more',
  aoEnabled: 'on',
  clouds: (one, other) => CLOUDS.indexOf(one) >= CLOUDS.indexOf(other),
  rain: 'more',
  drawScale: 'more',
  worldScale: 'more',
  fogFar: 'off', // a haze that closes the view
});
/**
 * The parts of a phone's picture that Automatic gives up and back one at a time, as {@link DESK_STEPS} of a desk's: each with its settings from
 * High's by Medium's ({@link PHONE_MEDIUM}) to Low's, and what a step down gains and loses by the table of docs/quality.md. `drawScale`: the share of each side
 * of the device's limit the page is drawn at (`PICTURE_LIMITS`); `worldScale`: the share of that the scene is drawn at before it is made larger; `fogFar`: how near the haze closes the view, as `setFogFar` of
 * `createDayCycle` takes it.
 */
export const PHONE_STEPS = Object.freeze([
  {
    name: 'size',
    words: 'size of the picture',
    settings: [
      { drawScale: 1, worldScale: 1 },
      { drawScale: 1, worldScale: 0.8 },
      { drawScale: 0.75, worldScale: 1 },
      { drawScale: 0.75, worldScale: 0.8 },
      { drawScale: 0.75, worldScale: 0.65 },
    ],
    down: [
      { card: 0.48, script: 0.09, memory: 18.7, loss: 5.16 },
      { card: 0.15, script: 0.08, memory: 4, loss: 0.67 },
      { card: 0.17, script: 0, memory: 10.5, loss: 2.28 },
      { card: 0.18, script: 0.06, memory: 6.3, loss: 1.2 },
    ],
  },
  {
    name: 'shadow',
    words: 'shadows',
    settings: [
      { shadow: 2048, range: 85, shadowEvery: 1, shadowNightEvery: 1 },
      { shadow: 1024, range: 40, shadowEvery: 2, shadowNightEvery: 6 },
      { shadow: 768, range: 28, shadowEvery: 4, shadowNightEvery: 12 },
      { shadow: 512, range: 18, shadowEvery: 6, shadowNightEvery: 18 },
      { shadow: 0, range: 85, shadowEvery: 1, shadowNightEvery: 1 },
    ],
    down: [
      { card: 0.13, script: 0.28, memory: 24, loss: 1.46 },
      { card: 0, script: 0, memory: 3.5, loss: 0.23 },
      { card: 0.05, script: 0.1, memory: 1.2, loss: 1.57 },
      { card: 0.05, script: 0.15, memory: 1, loss: 1.7, last: true },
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
    settings: [{ fogFar: null }, { fogFar: { extinction: 2.5, min: 1800, groundMin: 1100, nightMax: 450, max: 5000 } }],
    down: [{ card: 0.34, script: 0.16, memory: 0, loss: 4.05 }],
  },
  {
    name: 'air',
    words: 'glow, clouds and rain',
    settings: [
      { clouds: 'high', rain: 1, bloomEvery: 1, eyeEvery: 1 },
      { clouds: 'low', rain: 0.5, bloomEvery: 4, eyeEvery: 4 },
    ],
    down: [{ card: 0.47, script: 0, memory: 24.9, loss: 0.96 }],
  },
  {
    name: 'mirror',
    words: 'reflections',
    settings: [{ mirror: true }, { mirror: false }],
    down: [{ card: 0.51, script: 0.41, memory: 0.7, loss: 0.84 }],
  },
  {
    name: 'houses',
    words: 'houses far off',
    settings: [{ reach: 1 }, { reach: 0.7 }, { reach: 0.45 }],
    down: [
      { card: 0.1, script: 0.11, memory: 0, loss: 0.65 },
      { card: 0.1, script: 0.1, memory: 0, loss: 0.25 },
    ],
  },
  {
    name: 'crowd',
    words: 'people about',
    settings: [{ crowd: 1 }, { crowd: 0.5 }],
    down: [{ card: 0.1, script: 0.6, memory: 0, loss: 5, last: true }],
  },
  {
    name: 'passes',
    words: 'soft edges and glow',
    settings: [
      { post: true, taa: true },
      { post: false, taa: false },
    ],
    down: [{ card: 0.5, script: 0.2, memory: 30, loss: 18.44, last: true }],
  },
]);
/** Where a phone's Medium stands on the parts that go on below it. */
export const PHONE_MEDIUM = Object.freeze({ size: 3, shadow: 2, houses: 1, crowd: 0, passes: 0 });
/** What a frame at Medium cost the card and the script, in milliseconds, where the gains of {@link PHONE_STEPS} were measured. */
export const PHONE_FRAME = Object.freeze({ card: 1.66, script: 2.42 });

// What the ladder of each aim is made of. `opensWithin`: the megabytes over Medium that a phone's page may open with.
const PARTS = {
  performance: { steps: PHONE_STEPS, medium: PHONE_MEDIUM, frame: PHONE_FRAME, opensWithin: 60 },
  quality: { steps: DESK_STEPS, medium: DESK_MEDIUM, frame: DESK_FRAME },
};

/**
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {object} options.sky What `createWorldSky` gave: its shadows, haze, clouds and rain follow the level.
 * @param {object} options.picture What `createWorldPicture` gave.
 * @param {(share: number) => void} [options.resize] Sizes the picture again, at this share of each side of the device's limit.
 * @param {string} [options.name='world'] Under which the visitor's choice is kept in the browser.
 * @param {string} [options.level] The level it holds, whatever the device, unless the page's address names one (`?quality=`); without it the level fits itself.
 * @param {string} [options.opens] The level it opens on at a desk until the visitor chooses another, or Automatic; a phone opens on what suits it.
 * @param {Record<string, object>} [options.levels] Over {@link QUALITY_LEVELS}, level by level.
 * @param {Record<string, object>} [options.phone] The same on a phone, over what its ladder gives ({@link PHONE_STEPS}).
 * @param {{ steps?: object[], medium?: Record<string, number>, order?: string[], pin?: Record<string, number>, opensWithin?: number } | false} [options.ladder] How
 *   Automatic goes between Low and High, one part of the picture at a time. `steps`: parts of the world's own, with what each
 *   gains and loses, or others in place of those of {@link PHONE_STEPS} and {@link DESK_STEPS} by the same name; their figures come to `onLevel`. `medium`: where Medium stands on
 *   them, their last setting unless said. `order`: the
 *   parts to give back first; `pin`: the setting a part keeps; `opensWithin`: the megabytes over Medium a page may open with; false for the three levels alone.
 * @param {import('three').PerspectiveCamera} [options.camera] The visitor's: more is then drawn only while it turns, or is cut to another
 *   view, and nobody sees it come.
 * @param {() => string[]} [options.idle] The names of the parts with nothing to give up where the visitor is now, but for the shadows, which are left out by themselves where the sun throws none.
 * @param {import('../../runtime/device/device.js').Device} [options.device] What it is shown on, as `readDevice` tells it; read from the browser unless given.
 * @param {(name: string) => void} [options.renew] Loads the page again, by which the level that holds nothing back is taken and left
 *   (`createQualityFit`); without it the level changes where it is.
 * @param {() => void} [options.warm] Told once a level was taken, to make ready what else it draws with.
 * @param {(level: object, signal: AbortSignal) => (Promise<void> | null)} [options.link] Links what a level is drawn with where its programs are others than those in
 *   use (`createLevelPrograms`): the picture stays at the level it has until then, and for good if that takes too long (`createLevelChange`). Null where nothing is shown yet.
 * @param {(level: object, name: string) => void} [options.onLevel] What else is to follow the level.
 * @param {(name: string) => void} [options.onChange] Told of the level drawn at and of a new suggestion.
 * @returns {object} `start()`, `settle()`, `rest()` after a resize; `timing` for `createFrameLoop`; `getName()`, `getLevel()` with its figures, and `levelNow()`, which
 *   names a ladder's too;
 *   `suggestedQuality()`, `recommendedQuality()`, `chosenQuality()`, `chooseQuality(name | null)` and `reducedNow()`, for `qualitySetting`; `cardTime()`; `hold(who, held)`;
 *   `store`; `byHand`, as `createLevelFit` gives it, for a tool that measures what each part gains and loses (`createWorldTable`).
 * @throws {TypeError} In one line, for a level that is not there.
 */
export function createWorldQuality({
  renderer,
  sky,
  picture,
  resize = () => {},
  name = 'world',
  level,
  opens,
  levels: own = {},
  phone = {},
  ladder = {},
  camera,
  idle,
  device = readDevice(),
  renew = null,
  warm = () => {},
  link = null,
  onLevel = () => {},
  onChange = () => {},
}) {
  const names = Object.keys(QUALITY_LEVELS);
  for (const given of [level, opens, ...Object.keys(own), ...Object.keys(phone)].filter(Boolean))
    if (!names.includes(given)) throw new TypeError(`createWorldQuality: there is no level "${given}", only: ${names.join(', ')}`);
  const { steps: more = [], ...rest } = ladder || {},
    aimed = PARTS[device.aim],
    parts = {
      ...aimed,
      ...rest,
      steps: [
        ...aimed.steps.map(step => more.find(({ name: same }) => same === step.name) ?? step),
        ...more.filter(({ name: added }) => !aimed.steps.some(step => step.name === added)),
      ],
      medium: { ...aimed.medium, ...rest.medium },
    },
    // a part of the world's own that has no word on the level taken by hand is there at its fullest
    whole = { ultra: Object.assign({}, ...more.map(({ settings }) => settings[0]), QUALITY_LEVELS.ultra) };
  const levels = createQualityLevels({
    ...{ name, device, opens, whole, levels: own, onPhone: phone, inSteps: !!ladder },
    ...(device.aim === 'performance' ? { desk: PARTS.quality, phone: parts } : { desk: parts }),
  });

  const held = levels.store.asked() ? undefined : level,
    state = { quality: held ?? 'medium' },
    { sun, shadowCfg, fitShadowCamera, setFogFar } = sky.cycle,
    { post } = picture;
  let drawn = null, // the figures in use
    share = 1;
  const look = createPictureQuality({
    ...{ figures: {}, taken: [], camera, sun, shadows: shadowCfg, post, sized: true },
    apply: {
      fogFar: setFogFar,
      clouds: sky.setClouds,
      drawScale: to => (share = to),
      resize: () => resize(share),
      passes: figures => picture.use(figures, globalThis.devicePixelRatio || 1),
      fitShadow() {
        sun.shadow.needsUpdate = true;
        fitShadowCamera();
      },
    },
  });
  const fit = createLevelFit({
    ...{ levels, renderer, post, state, camera, warm, link, renew, held },
    isAnother: (from, to) => programsOf(from) !== programsOf(to),
    idle: () => [...(sun.castShadow ? [] : ['shadow']), ...(idle?.() ?? [])],
    draw(figures, { name: preset }) {
      drawn = figures;
      look.draw(figures);
      sky.setRain(figures.rain);
      onLevel(figures, preset);
      onChange(preset);
    },
    emit: (_, to) => onChange(to),
  });

  return {
    start: fit.start,
    settle() {
      if (!held) fit.settleQuality();
    },
    rest: fit.rest,
    timing: fit.timing,
    getName: () => state.quality,
    levelNow: fit.levelNow,
    getLevel: () => drawn ?? levels.presets[state.quality],
    suggestedQuality: fit.suggestedQuality,
    recommendedQuality: fit.recommendedQuality,
    chosenQuality: fit.chosenQuality,
    chooseQuality: fit.chooseQuality,
    reducedNow: fit.reducedNow,
    cardTime: fit.cardTime,
    hold: fit.holdQualityFor,
    store: levels.store,
    byHand: fit.byHand,
  };
}
