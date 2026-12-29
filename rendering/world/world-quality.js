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
import { sizeShadowMap } from '../picture/picture-quality.js';
import { createDeviceQuality, resolveDevicePresets } from '../../runtime/device/device-quality.js';
import { readDevice } from '../../runtime/device/device.js';
import { createGpuTiming } from '../../runtime/frames/gpu-timing.js';
import { createQualityFit } from '../../runtime/device/quality-fit.js';
import { offerFor } from '../../runtime/device/quality-offer.js';
import { createLevelFigures } from '../../runtime/device/quality-ladder.js';
import { BY_HAND, LEVELS, createQualityStore, presetOf } from '../../runtime/device/quality-store.js';
import { createWholeLadder } from '../../runtime/device/whole-ladder.js';
import { createUnseenMoment } from '../picture/unseen-moment.js';

/**
 * The parts of a desk's picture that Automatic gives up and back one at a time, as `createWholeLadder` takes them: each with its
 * settings from High's by Medium's ({@link DESK_MEDIUM}) to Low's, and what a step down gains and loses by the desk's table of
 * docs/quality.md. A desk keeps the screen's own size at every level: less of it is seen at once. What is marked `last` goes at Low itself, after
 * all else: how many people are about, the sun's shadows, and the passes over the picture.
 *
 * `post`, `taa` and `samples`: the passes over the picture and how its edges are smoothed; `contact`: the shadows in corners; `shadow`: the side
 * of the sun's shadow map in texels, 0 for none, and `range`: how far round the visitor it reaches; `clouds`: a level of `CLOUD_LEVELS`;
 * `detail`: how far out people keep their detail, 1 as on High; `crowd`: the share of the people shown; `rain`: the share of its streaks;
 * `occlusion`: whether what stands close is shaded at all; `every` and `nightEvery`: the frames between two drawings of the sun's shadows,
 * `glowEvery` and `eyeEvery`: of the glow and of the eye's getting used to the light, 1 for each frame; `reach`: how far out a town's houses and vehicles
 * keep their finer forms, times what they say, Infinity for all of them in full; `mirror`: whether a wet street shows the town again.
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
      { shadow: 768, range: 40, every: 4, nightEvery: 12 },
      { shadow: 0, range: 85, every: 1, nightEvery: 1 },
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
  reach: 'more',
  mirror: 'on',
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
/**
 * The parts of a phone's picture that Automatic gives up and back one at a time, as {@link DESK_STEPS} of a desk's: each with its settings from
 * High's by Medium's ({@link PHONE_MEDIUM}) to Low's, and what a step down gains and loses by the table of docs/quality.md. `screen`: the share of each side
 * of the device's limit the page is drawn at (`PICTURE_LIMITS`); `world`: the share of that the scene is drawn at before it is made larger; `fog`: how near the haze closes the view, as `setFogFar` of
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
      { screen: 0.75, world: 0.65 },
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
      { shadow: 2048, range: 85, every: 1, nightEvery: 1 },
      { shadow: 1024, range: 40, every: 2, nightEvery: 6 },
      { shadow: 768, range: 28, every: 4, nightEvery: 12 },
      { shadow: 512, range: 18, every: 6, nightEvery: 18 },
      { shadow: 0, range: 85, every: 1, nightEvery: 1 },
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
 * @param {string} [options.level] The level it holds, whatever the device; without it the level fits itself.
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
 * @param {(level: object) => (Promise<void> | null)} [options.warm] Links what a level is drawn with where its programs are others than those in use
 *   (`createLevelPrograms`): the picture stays at the level it has until then. Null where nothing is shown yet.
 * @param {(level: object, name: string) => void} [options.onLevel] What else is to follow the level.
 * @param {(name: string) => void} [options.onChange] Told of the level drawn at and of a new suggestion.
 * @returns {object} `start()`, `settle()`, `rest()` after a resize; `timing` for `createFrameLoop`; `getName()`, `getLevel()` with its figures, and `levelNow()`, which
 *   names a ladder's too;
 *   `suggestedQuality()`, `recommendedQuality()`, `chosenQuality()`, `chooseQuality(name | null)` and `reducedNow()`, for `qualitySetting`; `cardTime()`; `hold(who, held)`;
 *   `store`; `byHand`: the steps of the ladder, where this device `start`s on them and what is `full`, and `use(place, share)`, which draws with any place on them, for a tool
 *   that measures what each gains and loses (`createWorldTable`).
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
  warm = () => null,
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
    parts = createWholeLadder({ ...aimed, steps, ...rest, medium: { ...aimed.medium, ...rest.medium } }),
    onLadder = Object.fromEntries(LEVELS.map(each => [each, parts.figuresOf(each)])),
    // a part of the world's own that has no word on the levels taken by hand is there at its fullest
    whole = Object.assign({}, ...more.map(({ settings }) => settings[0])),
    base = Object.fromEntries(
      names.map(each => [each, BY_HAND.includes(each) ? { ...whole, ...QUALITY_LEVELS[each] } : QUALITY_LEVELS[each]]),
    ),
    presets = resolveDevicePresets(over(over(base, onLadder), levels), device, over(onLadder, phone)),
    ladder = own ? parts : null,
    state = { quality: level ?? 'medium' },
    { sun, shadowCfg, fitShadowCamera, setFogFar } = sky.cycle,
    { post } = picture,
    { cardBlocks, cardDone } = createGpuTiming(renderer),
    { deviceQuality } = createDeviceQuality({ renderer, device }),
    store = createQualityStore(name, { device, levels: ladder?.names });
  const figuresOf = createLevelFigures(presets, ladder);
  let drawn = null, // the figures in use
    asked = 0; // of the changes, the newest: one that waited for its programs is passed over by a later one

  function apply(to) {
    const preset = (state.quality = presetOf(to));
    const now = figuresOf(to),
      mine = ++asked,
      linking = drawn && programsOf(drawn) !== programsOf(now) ? warm(now) : null;
    if (linking)
      linking.then(() => {
        if (mine !== asked) return;
        draw(now, preset);
        fit.rest(); // the frames before were another level's
      });
    else draw(now, preset);
    onChange(preset);
  }
  // Draws with these figures, those of a level or of any place on the ladder.
  function draw(now, preset) {
    drawn = now;
    sizeShadowMap(sun, now.shadow);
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
  }

  const fit = createQualityFit({
    state,
    post,
    cardBlocks,
    cardDone,
    store,
    ladder,
    idle: () => [...(sun.castShadow ? [] : ['shadow']), ...(idle?.() ?? [])],
    isUnseen: camera && createUnseenMoment({ camera }),
    deviceQuality: () => level ?? deviceQuality(),
    applyQuality: apply,
    setDrawScale: () => {},
    warmShaders() {},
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
    byHand: {
      steps,
      start: parts.placeOf(device.aim === 'performance' ? 'medium' : 'high'),
      full: parts.placeOf('high'),
      use(place, share = 1) {
        asked++;
        const now = Object.assign({}, presets.high, ...steps.map(({ name: part, settings }) => settings[place[part]]));
        draw({ ...now, screen: (now.screen ?? 1) * share }, state.quality);
      },
    },
  };
}
