/**
 * Keeps the words under a film clear of its people's faces: it reads where the caption stands on the page, who faces the lens and what else
 * lies over the picture, asks `createCaptionPlacer` (`runtime/films/caption-place.js`) for the place, and moves the caption there, at once at a
 * cut and gliding within a shot.
 *
 * ```js
 * const captions = createCaptionKeeper({ caption: () => document.querySelector('#caption'), camera, people: () => [] });
 * captions.update(1 / 60); // each frame of a film
 * captions.cut(); // when its camera cuts
 * ```
 *
 * The place is told to the page as `data-place` (`bottom`, `left`, `right`, `top`), with the class `cap-move` while it glides and
 * `cap-snap` for the frame in which it jumps; the page's own style does the rest.
 *
 * @level page
 * @need a film's caption that never lies over a face
 * @module
 */
import { createCaptionPlacer } from './caption-place.js';
import { CAPTION_PLACE_DEFAULTS, projectScreenFaces } from './caption-slots.js';

const READ_EVERY = 0.15; // seconds between two looks at where the page has laid the caption, while nothing changes
const FIRST_SCREEN = [1280, 720]; // pixels, until the page has been measured

/**
 * @param {object} options
 * @param {() => HTMLElement | null} options.caption The element with the words; the class `on` says that they are shown.
 * @param {object} options.camera The film's lens.
 * @param {() => ArrayLike<object>} options.people Everyone who may be in the picture, as `projectScreenFaces` reads them.
 * @param {() => string | null} [options.spaceId] The space the film plays in.
 * @param {() => HTMLElement | null} [options.card] A card over the picture, or null where none is shown now; the class `out` says it is going.
 * @param {() => HTMLElement | null} [options.bar] The player's bar, which takes the caption's room while it can be seen (neither `hidden` nor
 *   of the class `idle`).
 * @param {() => { width: number, height: number }} [options.screen] The picture's size in pixels.
 * @param {(element: HTMLElement) => { left: number, top: number, width: number, height: number }} [options.rectOf] Where an element lies,
 *   for a page that is turned or moved.
 * @param {Partial<typeof CAPTION_PLACE_DEFAULTS>} [options.place] For `createCaptionPlacer`.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ update: (seconds: number) => void, cut: () => void, reset: () => void }} `update` makes no new object.
 */
export function createCaptionKeeper({
  caption,
  camera,
  people,
  spaceId = () => null,
  card = () => null,
  bar = () => null,
  screen = null,
  rectOf = element => element.getBoundingClientRect(),
  place = {},
  host = globalThis,
}) {
  const settings = Object.keys(place).length ? { ...CAPTION_PLACE_DEFAULTS, ...place } : CAPTION_PLACE_DEFAULTS, // itself, so that no frame copies it
    placer = createCaptionPlacer(place),
    stillness = host.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null,
    faces = [],
    faceOptions = { spaceId: null, inSceneOnly: true, options: settings },
    size = { width: FIRST_SCREEN[0], height: FIRST_SCREEN[1] },
    captionSize = { width: 0, height: 0 },
    captionSides = [0, 0, 0, 0],
    cardSides = [0, 0, 0, 0],
    safe = { top: 0, bottom: 0, left: 0, right: 0 },
    seen = { width: 0, height: 0, text: '', isBarShown: false, place: 'bottom' },
    frame = {
      dt: 0,
      shown: false,
      screen: size,
      captionRect: null,
      captionSize: null,
      faces,
      faceCount: 0,
      cardRect: null,
      safe,
      playerVisible: false,
      reducedMotion: false,
    };
  let sinceRead = READ_EVERY,
    isSnapping = false;

  // The part of the screen a phone's notch and corners take, from the page's own style (runtime/pages/stage-frame.js).
  function readSafeEdges() {
    const { body } = host.document;
    if (!body || !host.getComputedStyle) return;
    const style = host.getComputedStyle(body),
      edge = name => parseFloat(style.getPropertyValue(name)) || 0;
    safe.top = edge('--st');
    safe.bottom = edge('--sb');
    safe.left = edge('--sl');
    safe.right = edge('--sr');
  }
  // Writes an element's left, top, right and bottom into `out`, and gives it; null for one that has no size.
  function sidesOf(element, out) {
    const rect = rectOf(element);
    if (!(rect.width > 0 && rect.height > 0)) return null;
    out[0] = rect.left;
    out[1] = rect.top;
    out[2] = rect.left + rect.width;
    out[3] = rect.top + rect.height;
    return out;
  }
  function lay(element, where, isGliding) {
    element.classList.toggle('cap-move', isGliding);
    element.classList.toggle('cap-snap', !isGliding);
    isSnapping = !isGliding;
    element.dataset.place = where;
  }
  function measureScreen() {
    if (screen) Object.assign(size, screen());
    else {
      size.width = host.innerWidth ?? size.width;
      size.height = host.innerHeight ?? size.height;
    }
    if (size.width === seen.width && size.height === seen.height) return;
    seen.width = size.width;
    seen.height = size.height;
    readSafeEdges();
    sinceRead = READ_EVERY;
  }

  return {
    cut() {
      placer.cut();
      sinceRead = READ_EVERY;
    },
    reset() {
      placer.reset();
      sinceRead = READ_EVERY;
      seen.text = '';
      seen.place = 'bottom';
      isSnapping = false;
      const element = caption();
      if (!element) return;
      element.classList.remove('cap-move', 'cap-snap');
      element.dataset.place = 'bottom';
    },
    update(seconds) {
      const element = caption();
      if (!element) return;
      if (isSnapping) {
        element.classList.remove('cap-snap');
        isSnapping = false;
      }
      measureScreen();
      camera.updateMatrixWorld(); // the frame is drawn after this: the faces are projected from where all stand now
      placer.detectCameraCut(camera, seconds);

      const text = element.textContent || '',
        player = bar();
      frame.dt = seconds;
      frame.shown = element.classList.contains('on') && text.length > 0;
      frame.playerVisible = !!player && !player.hidden && !player.classList.contains('idle');
      if (text !== seen.text || frame.playerVisible !== seen.isBarShown) {
        seen.text = text;
        seen.isBarShown = frame.playerVisible;
        sinceRead = READ_EVERY;
      }
      sinceRead += seconds;
      if (frame.shown && sinceRead >= READ_EVERY && sidesOf(element, captionSides)) {
        captionSize.width = captionSides[2] - captionSides[0];
        captionSize.height = captionSides[3] - captionSides[1];
        sinceRead = 0;
      }
      const isMeasured = captionSize.width > 0 && captionSize.height > 0;
      frame.captionSize = isMeasured ? captionSize : null;
      frame.captionRect = frame.shown && isMeasured ? captionSides : null;
      const over = card();
      frame.cardRect = over && !over.classList.contains('out') ? sidesOf(over, cardSides) : null;

      const who = people();
      for (let i = 0; i < who.length; i++) {
        const one = who[i];
        if (one?.active && one.inScene && one.group?.visible) one.group.updateWorldMatrix(true, true);
      }
      faceOptions.spaceId = spaceId();
      frame.faceCount = projectScreenFaces(who, camera, size, faces, faceOptions);
      frame.reducedMotion = !!stillness?.matches;

      const found = placer.update(frame);
      if (!found.changed && found.place === seen.place) return;
      seen.place = found.place;
      lay(element, found.place, found.animate);
      sinceRead = READ_EVERY;
    },
  };
}
