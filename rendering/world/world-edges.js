/**
 * What stands at the edges of the view of every world: the compass and the name of the place at its head, the column of buttons at its left, the
 * small map and the quality at its right with the box of numbers under them, the stick and the buttons to rise and sink by, the keys in a corner,
 * and a short message at its foot. The markup and the style are `runtime/visitor/hud-markup.js`; this joins them to a world.
 *
 * ```js
 * const edges = layWorldEdges({ doc: document, mount: document.body, buttons: hudButtons({ has: ['map', 'fly', 'metrics'] }) });
 * edges.at('b-map').addEventListener('click', () => map.toggle());
 * const live = joinWorldEdges(edges, { spaces, camera, places, visitor, sky, quality });
 * live.update(1 / 60); // each frame
 * live.say('The last boat goes at dusk.');
 * ```
 *
 * @level page
 * @need the compass, the name of the place, the quality, the numbers and a message round the view of a world
 * @module
 */
import { createPerfBox } from '../measure/perf-box.js';
import { belongsInAir } from '../../motion/solids/spaces.js';
import { DEFAULT_PLACE_KINDS, bearingOf, createWhereabouts, distanceText, roundedDistance } from '../../runtime/maps/whereabouts.js';
import { createHudFrame } from '../../runtime/pages/hud-frame.js';
import { PAGE_BUTTONS_CSS } from '../../runtime/pages/page-buttons.js';
import { addPageStyle } from '../../runtime/pages/page-theme.js';
import { createCompassStrip } from '../../runtime/visitor/compass-strip.js';
import { HUD_CSS, HUD_OVER_HTML, hudHtml } from '../../runtime/visitor/hud-markup.js';
import { createQualityLines } from '../../runtime/visitor/quality-lines.js';
import {
  createBoxSwitch,
  createDaySwitch,
  createFlySwitch,
  createScreenSwitch,
  createSoundSwitch,
} from '../../runtime/visitor/visitor-switches.js';

const EYES = 1.7, // metres from a visitor's feet
  HIGH_UP = 4; // metres over whatever is beneath: from there one stays on the wing

/**
 * Lays the edges into the page, hidden until the visitor is in.
 *
 * @param {object} options
 * @param {Document} options.doc
 * @param {HTMLElement} options.mount
 * @param {ReadonlyArray<object>} options.buttons The column: what `hudButtons` gave, and rows of the world's own.
 * @param {object} [options.words={}] Over `HUD_WORDS`.
 * @returns {{ element: HTMLElement, at: (id: string) => HTMLElement, dispose: () => void }} `at` finds a part by its id, as the head of
 *   `hud-markup.js` names them.
 */
export function layWorldEdges({ doc, mount, buttons, words = {} }) {
  addPageStyle(doc, 'pb-style', PAGE_BUTTONS_CSS);
  addPageStyle(doc, 'hd-style', HUD_CSS);
  const holder = doc.createElement('div');
  holder.innerHTML = hudHtml({ buttons, words, hasTouch: false }) + HUD_OVER_HTML;
  const parts = [...holder.children],
    found = new Map();
  mount.append(...parts);
  return {
    element: parts[0],
    at(id) {
      if (!found.has(id)) found.set(id, parts.find(part => part.id === id) ?? mount.querySelector(`#${id}`));
      return found.get(id);
    },
    dispose() {
      for (const part of parts) part.remove();
    },
  };
}

/**
 * Joins the edges to a world.
 *
 * @param {ReturnType<typeof layWorldEdges>} edges
 * @param {object} options
 * @param {object} options.spaces A `createSpaces`.
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {ReadonlyArray<object>} [options.places=[]] What the compass marks and where one is measured from: rows of `PLACE_FIELDS`.
 * @param {Record<string, object>} [options.kinds] Over `DEFAULT_PLACE_KINDS`: how far each kind of place gives its name and is marked.
 * @param {object | null} [options.visitor=null] A `createWalkAndFly`.
 * @param {object | null} [options.sky=null] A `createWorldSky`.
 * @param {object | null} [options.quality=null] A `createWorldQuality`.
 * @param {object | null} [options.sound=null] A `createWorldSound`.
 * @param {object | null} [options.frame=null] A `createStageFrame`, which can fill the screen.
 * @param {() => object} [options.measureMemory] Bytes, for the box of numbers (`estimateMemory`).
 * @param {() => number} [options.workerCount] How many workers there are, for the same.
 * @param {(isShown: boolean) => void} [options.onNumbers] The box was shown or hidden.
 * @param {{ fly?: object, day?: object, full?: object, quality?: object }} [options.words={}] Over `FLY_WORDS`, `DAY_SWITCH_WORDS`, `SCREEN_SWITCH_WORDS` and `QUALITY_LINES`.
 * @param {object} [options.host=globalThis]
 * @returns {{ update: (seconds: number) => void, say: (words: string, seconds?: number) => void, fly: { toggle: () => boolean, show: () => void }, day:
 *   { toggle: () => boolean } | null, numbers: { toggle: () => void, isShown: () => boolean }, sound: { toggle: () => void } | null, full:
 *   { toggle: () => void, show: (isFull: boolean) => void } | null, readOut: (sample: object) => void, tellQuality: (level: string) => void,
 *   dispose: () => void }} `readOut` hands the box what a frame loop reads (`onReadout`); `tellQuality` writes the lines of the quality anew.
 */
export function joinWorldEdges(
  { at },
  {
    spaces,
    camera,
    places = [],
    kinds = DEFAULT_PLACE_KINDS,
    visitor = null,
    sky = null,
    quality = null,
    sound = null,
    frame: stageFrame = null,
    measureMemory = () => null,
    workerCount = () => 0,
    onNumbers = () => {},
    words = {},
    host = globalThis,
  },
) {
  // a place that names no space of its own lies on the land that the world opens with
  const tracker = createWhereabouts({
      ...{ getLocations: () => places, getSpace: () => spaces.space, kinds },
      defaultSpaceId: spaces.space.id,
    }),
    eye = { x: 0, z: 0, yaw: 0 },
    seen = camera.position.clone();
  function look() {
    camera.getWorldDirection(seen);
    eye.x = camera.position.x;
    eye.z = camera.position.z;
    eye.yaw = Math.atan2(-seen.x, -seen.z);
    return eye;
  }
  const strip = createCompassStrip({
    getStrip: () => at('compass-strip'),
    getContainer: () => at('compass'),
    getLocations: () => places,
    getCamera: look,
    kindOf: tracker.kindOf,
    placeOf(place, out) {
      if (!tracker.placeOf(place)) return false;
      out.x = tracker.placeAt.x;
      out.z = tracker.placeAt.z;
      return true;
    },
    bearingOf,
    roundDistance: roundedDistance,
    formatDistance: distanceText,
    createElement: tag => host.document.createElement(tag),
  });
  strip.build();
  const frame = createHudFrame({
    getLocName: () => at('loc-at'),
    getLocWay: () => at('loc-way'),
    getToast: () => at('toast'),
    updateCompass: strip.update,
    readWhereabouts: () => (tracker.update(camera.position.x, camera.position.z) ? tracker.where : null),
  });

  const fly = visitor
      ? createFlySwitch({
          isFlying: () => visitor.going() === 'fly',
          turn: on => visitor.begin(on),
          mayWalk: () => !belongsInAir(spaces.space, visitor.player, EYES, HIGH_UP, spaces.overhead),
          tell: frame.toast,
          button: at('b-fly'),
          words: words.fly,
        })
      : null,
    day = sky?.turnTo
      ? createDaySwitch({
          hourOf: () => sky.getHour() / 24,
          turnTo: hour => sky.turnTo(hour * 24),
          tell: frame.toast,
          button: at('b-time'),
          words: words.day,
        })
      : null,
    box = createPerfBox({ canvas: () => null, textElement: () => at('debug-t'), measureMemory, workerCount, page: host }),
    writeQuality = quality?.recommendedQuality ? createQualityLines({ at, quality, words: words.quality }) : null;
  at('quality').hidden = !writeQuality;
  const numbers = createBoxSwitch({ box: at('debug'), button: at('b-metrics'), onTurn: onNumbers });
  return {
    fly,
    day,
    numbers,
    sound: sound && createSoundSwitch({ sound, button: at('b-sound') }),
    full: stageFrame && createScreenSwitch({ frame: stageFrame, tell: frame.toast, button: at('b-full'), words: words.full }),
    say: frame.toast,
    update: frame.update,
    readOut(sample) {
      if (sky) at('b-time')?.classList.toggle('night', sky.env.day < 0.5);
      if (numbers.isShown()) box.show(sample);
    },
    tellQuality: level => writeQuality?.(level),
    dispose: box.dispose,
  };
}
