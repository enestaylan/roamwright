/**
 * Places a scene's caption clear of the faces turned to the lens, those who speak first, then the silent and the dead: stays at
 * bottom-centre when free, snaps to a free corner at a cut, or glides once after `holdSeconds` (default 1 s) mid-shot
 * without bouncing back and forth within a shot. Works at desktop and phone sizes and honours reduced motion.
 *
 * Worker-safe and DOM-free: reads plain camera/bone matrices and pixel rectangles, writing into reusable scratch buffers
 * with zero per-frame allocations.
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

/** Every place a caption can take. All but `'top'` lie along the lower edge; a world names those it wants in `places`. */
export const CAPTION_PLACES = Object.freeze(['bottom', 'left', 'right', 'top']);

/** Default thresholds and layout bounds (seconds, pixels, and viewport shares). */
export const CAPTION_PLACE_DEFAULTS = Object.freeze({
  places: Object.freeze(['bottom', 'left', 'right']), // where it may stand; `'top'` too for a world that lets it leave the lower edge
  holdSeconds: 1.0, // continuous cover of a speaking face before moving mid-shot
  quietHoldSeconds: 1.25, // and of the face of one who says nothing, or is dead: whoever walks past behind the words is seen again
  minFacePx: 28, // minimum projected face height in CSS pixels that counts as readable
  facePadRatio: 0.48, // half-box padding around face centre as a share of face height
  edgeMargin: 24, // side inset from safe edge on desktop (px)
  phoneEdgeMargin: 14, // side inset from safe edge on phone (px)
  sideMaxRatio: 0.44, // max width share of screen when placed left or right
  sideMaxPx: 460, // desktop max width in px when placed left or right
  topMaxRatio: 0.72, // max width share when placed higher
  topMaxPx: 640,
  topRatio: 0.095, // how far down `'top'` begins, as a share of the page
  topMinPx: 44,
  bottomPx: 10, // from the page's lower edge to the caption
  playerBottomPx: 48, // and while the player's bar shows under it
  phoneTopPx: 38, // short-page top offset below book label and skip button
  phoneShortSide: 480, // matches @container page (max-height: 480px)
  cutMove: 1.5, // metres camera jump treated as a cut
  cutTurn: 0.26, // radians view jump treated as a cut
  cutSnapWindow: 0.4, // seconds after a cut during which a newly appearing caption snaps cleanly
  faceWorldMeters: 0.23, // approximate height of a human face in metres
  bodyWorldMeters: 1.1, // and of a body as it falls or has just landed
  fallHoldSeconds: 0.1, // seconds of cover before the caption makes room for a fall: it is over before a face's hold is
  headOffsetY: 0.08, // metres above the head joint to the middle of the face
  maxDistance: 50, // metres beyond which a face is too small to care about
});

/**
 * The rules of a caption's places, one for each `data-place` of an element with the class `sc-caption`, and of its way from one to another, which
 * `prefers-reduced-motion: reduce` leaves out. `scene-screen.js` has them in its style; a page of its own markup can take them alone.
 */
export const CAPTION_PLACE_CSS = `
.sc-caption {
  position: absolute;
  left: 50%;
  top: calc(100cqh - var(--sb, 0px) - 10px); /* along the lower edge: bottomPx */
  transform: translate(-50%, -100%);
  width: max-content;
  max-width: min(92cqw, 720px);
}
.sc-caption[data-place='left'] {
  left: calc(var(--sl, 0px) + 24px);
  transform: translate(0, -100%);
  max-width: min(44cqw, 460px);
}
.sc-caption[data-place='right'] {
  left: calc(100cqw - var(--sr, 0px) - 24px);
  transform: translate(-100%, -100%);
  max-width: min(44cqw, 460px);
}
.sc-caption[data-place='top'] {
  top: max(9.5cqh, calc(var(--st, 0px) + 44px));
  transform: translate(-50%, 0);
  max-width: min(72cqw, 640px);
}
@container page (max-height: 480px) {
  .sc-caption[data-place='left'] {
    left: calc(var(--sl, 0px) + 14px);
    max-width: min(46cqw, 400px);
  }
  .sc-caption[data-place='right'] {
    left: calc(100cqw - var(--sr, 0px) - 14px);
    max-width: min(46cqw, 400px);
  }
}
.sc-caption.cap-move {
  transition: opacity 0.28s, left 0.42s ease, top 0.42s ease, transform 0.42s ease;
}
@media (prefers-reduced-motion: reduce) {
  .sc-caption.cap-move {
    transition: none;
  }
}
`;

// What a caption may hide, the worse the higher.
const SILENT = 1,
  SPEAKING = 2,
  FALLING = 3;
const _onScreen = [0, 0],
  _fallScratch = [0, 0, 0, 0, 0, 0, 0, 0, 0];

// Where a point of the world is on the stage, into `_onScreen`; answers how far ahead of the lens, or 0 where it is not in view.
function toScreen(v, projection, x, y, z, width, height, furthest) {
  const cx = v[0] * x + v[4] * y + v[8] * z + v[12],
    cy = v[1] * x + v[5] * y + v[9] * z + v[13],
    cz = v[2] * x + v[6] * y + v[10] * z + v[14],
    ahead = -cz;
  if (ahead <= 0.15 || ahead > furthest) return 0;
  const sx = ((projection[0] * cx + projection[8] * cz) / ahead + 1) * 0.5 * width,
    sy = (1 - (projection[5] * cy + projection[9] * cz) / ahead) * 0.5 * height;
  if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) return 0;
  _onScreen[0] = sx;
  _onScreen[1] = sy;
  return ahead;
}

// The `at`-th entry of the projected faces, at `_onScreen`: made once and used again.
function fillSlot(out, at, id, tall, speaking, turned, falling) {
  const slot = (out[at] ??= { id: '', x: 0, y: 0, tall: 0, speaking: false, turned: false, falling: false });
  slot.id = id || '';
  slot.x = _onScreen[0];
  slot.y = _onScreen[1];
  slot.tall = tall;
  slot.speaking = speaking;
  slot.turned = turned;
  slot.falling = falling;
}

/**
 * Projects active visible scene actors' faces onto stage pixel coordinates with zero per-frame allocations.
 *
 * Each populated entry in `out[0..count-1]` holds `{ id, x, y, tall, speaking, turned, falling }`. Somebody in a fall
 * (`falls.inSight(out)`, motion/people/figure-fall.js) gives three, marked `falling`: where the body is, where it comes down and the
 * top of its way.
 *
 * @param {Array<object>} actors Live actor list.
 * @param {object} camera Perspective camera with `matrixWorld`, `matrixWorldInverse`, `projectionMatrix`.
 * @param {{ width: number, height: number }} screen Stage dimensions in CSS pixels.
 * @param {Array<object>} out Reusable scratch array grown on demand.
 * @param {{ spaceId?: string, inSceneOnly?: boolean, options?: Partial<typeof CAPTION_PLACE_DEFAULTS> }} [cfg]
 * @returns {number} Number of projected faces written into `out`.
 */
export function projectScreenFaces(actors, camera, screen, out, { spaceId = null, inSceneOnly = true, options = {} } = {}) {
  const cfg = options === CAPTION_PLACE_DEFAULTS ? options : { ...CAPTION_PLACE_DEFAULTS, ...options };
  if (!actors || !camera?.matrixWorld?.elements || !camera?.matrixWorldInverse?.elements || !camera?.projectionMatrix?.elements) return 0;
  const elements = camera.matrixWorld.elements,
    v = camera.matrixWorldInverse.elements,
    projection = camera.projectionMatrix.elements;
  const ex = elements[12],
    ey = elements[13],
    ez = elements[14];
  const screenWidth = screen.width || 1,
    screenHeight = screen.height || 1;
  let count = 0;

  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (!a || !a.active || !a.group?.visible) continue;
    if (spaceId !== null && a.space !== undefined && a.space !== spaceId) continue;
    if (inSceneOnly && !a.inScene) continue;
    if (a.falls?.inSight?.(_fallScratch)) {
      const size = cfg.bodyWorldMeters * projection[5] * screenHeight;
      for (let k = 0; k < 9; k += 3) {
        const ahead = toScreen(
          v,
          projection,
          _fallScratch[k],
          _fallScratch[k + 1],
          _fallScratch[k + 2],
          screenWidth,
          screenHeight,
          cfg.maxDistance,
        );
        if (ahead <= 0) continue;
        fillSlot(out, count++, a.id, size / (2 * ahead), true, true, true);
      }
      continue;
    }
    const head = a.head;
    if (!head?.matrixWorld?.elements) continue;
    const he = head.matrixWorld.elements;
    const hx = he[12],
      hy = he[13] + cfg.headOffsetY,
      hz = he[14];
    const ahead = toScreen(v, projection, hx, hy, hz, screenWidth, screenHeight, cfg.maxDistance);
    if (ahead <= 0) continue;
    // +Z column of the head bone faces forward; dot with vector to camera eye > 0 means turned to the lens.
    const turned = he[8] * (ex - he[12]) + he[9] * (ey - he[13]) + he[10] * (ez - he[14]) > 0;
    const tall = (cfg.faceWorldMeters * projection[5] * screenHeight) / (2 * ahead);
    const speaking = !a.unconscious && a.pose !== 'dead' && (a.pose === 'talk' || a.pose === 'sittalk' || (a.speech ?? 0) > 0.25);
    fillSlot(out, count++, a.id, tall, speaking, turned, false);
  }
  return count;
}

/**
 * Computes the stage-pixel rectangle `[left, top, right, bottom]` that a caption occupies in `place`.
 * Writes into `out` (4-number array) with zero allocations.
 *
 * @param {'bottom' | 'left' | 'right' | 'top'} place
 * @param {{ width: number, height: number }} screen
 * @param {{ width: number, height: number }} captionSize
 * @param {number[]} out Four-element scratch `[left, top, right, bottom]`.
 * @param {{ safe?: { top?: number, bottom?: number, left?: number, right?: number }, playerVisible?: boolean,
 *   options?: Partial<typeof CAPTION_PLACE_DEFAULTS> }} [cfg]
 * @returns {number[]} `out`
 */
export function captionSlotRect(place, screen, captionSize, out, { safe = null, playerVisible = false, options = {} } = {}) {
  const settings = options === CAPTION_PLACE_DEFAULTS ? options : { ...CAPTION_PLACE_DEFAULTS, ...options };
  const screenWidth = Math.max(1, screen.width || 1),
    screenHeight = Math.max(1, screen.height || 1);
  const safeTop = safe?.top ?? 0,
    safeBottom = safe?.bottom ?? 0,
    safeLeft = safe?.left ?? 0,
    safeRight = safe?.right ?? 0;
  const phone = screenHeight <= settings.phoneShortSide;
  const edge = phone ? settings.phoneEdgeMargin : settings.edgeMargin;
  const rawW = Math.max(80, captionSize?.width || Math.min(screenWidth * 0.65, 520));
  const rawH = Math.max(28, captionSize?.height || (phone ? 38 : 54));

  const maxW =
    place === 'left' || place === 'right'
      ? Math.min(screenWidth * settings.sideMaxRatio, settings.sideMaxPx, Math.max(120, screenWidth - safeLeft - safeRight - edge * 2))
      : place === 'top'
        ? Math.min(screenWidth * settings.topMaxRatio, settings.topMaxPx, Math.max(160, screenWidth - safeLeft - safeRight - edge * 2))
        : Math.min(screenWidth * 0.92, 720, Math.max(160, screenWidth - safeLeft - safeRight - edge * 2));
  const width = Math.min(rawW, maxW);
  // Conservatively expand height when narrowing a wide caption into a side column so line wrapping stays clear of faces.
  const wrapScale = rawW > maxW ? Math.min(2.2, Math.ceil((rawW / maxW) * 1.15)) : 1;
  const height = Math.min(screenHeight * 0.42, rawH * (wrapScale > 1 ? 1 + (wrapScale - 1) * 0.6 : 1));

  if (place === 'top') {
    const top = phone ? safeTop + settings.phoneTopPx : Math.max(screenHeight * settings.topRatio, safeTop + settings.topMinPx);
    const left = clamp((screenWidth - width) * 0.5, safeLeft + edge, Math.max(safeLeft + edge, screenWidth - safeRight - edge - width));
    out[0] = left;
    out[1] = top;
    out[2] = left + width;
    out[3] = top + height;
    return out;
  }

  const bottomOffset = safeBottom + (playerVisible ? settings.playerBottomPx : settings.bottomPx);
  const bottom = Math.max(height + safeTop + 8, screenHeight - bottomOffset);
  const top = bottom - height;
  let left;
  if (place === 'left') left = safeLeft + edge;
  else if (place === 'right') left = Math.max(safeLeft + edge, screenWidth - safeRight - edge - width);
  else left = clamp((screenWidth - width) * 0.5, safeLeft + edge, Math.max(safeLeft + edge, screenWidth - safeRight - edge - width));
  out[0] = left;
  out[1] = top;
  out[2] = left + width;
  out[3] = bottom;
  return out;
}

/** True when a projected face overlaps rectangle `rect = [left, top, right, bottom]` (with face-height padding). */
function faceOverlapsRect(face, rect, padRatio) {
  const padX = face.tall * padRatio;
  const padY = face.tall * padRatio;
  return face.x + padX > rect[0] && face.x - padX < rect[2] && face.y + padY > rect[1] && face.y - padY < rect[3];
}

function rectsOverlap(a, b) {
  return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
}

const _slotScratch = [0, 0, 0, 0],
  LEFT_FIRST = ['bottom', 'left', 'right', 'top'],
  RIGHT_FIRST = ['bottom', 'right', 'left', 'top'];

/**
 * Picks the best free screen place for the caption given the projected faces, optional title card rect, and excluded places.
 * Prefers `'bottom'` when free and allowed; otherwise prefers the side opposite the speaker (`'left'` or `'right'`), then
 * `'top'` where the world allows it. Where every place hides somebody, the one that hides the least is taken.
 *
 * @param {object} arg
 * @param {{ width: number, height: number }} arg.screen
 * @param {{ width: number, height: number }} [arg.captionSize]
 * @param {Array<object>} arg.faces
 * @param {number} [arg.faceCount]
 * @param {number[] | null} [arg.cardRect] Optional `[left, top, right, bottom]` of the scene title card while shown.
 * @param {object | null} [arg.safe] Safe insets `{ top, bottom, left, right }`.
 * @param {boolean} [arg.playerVisible=false] True when the scene player bar is currently shown on screen.
 * @param {Set<string> | null} [arg.exclude=null] Places already visited in this shot (never moved back to).
 * @param {boolean} [arg.allowBottom=true] Whether `'bottom'` is eligible (true at cuts, false when moving aside from bottom).
 * @param {Partial<typeof CAPTION_PLACE_DEFAULTS>} [arg.options]
 * @returns {'bottom' | 'left' | 'right' | 'top'}
 */
export function chooseCaptionPlace({
  screen,
  captionSize = null,
  faces = [],
  faceCount = faces.length,
  cardRect = null,
  safe = null,
  playerVisible = false,
  exclude = null,
  allowBottom = true,
  options = CAPTION_PLACE_DEFAULTS,
}) {
  const settings = options === CAPTION_PLACE_DEFAULTS ? options : { ...CAPTION_PLACE_DEFAULTS, ...options };
  const screenWidth = Math.max(1, screen.width || 1);

  // Find average horizontal position of speaking turned faces to pick "the other side" first.
  let speakX = 0,
    speakN = 0;
  for (let i = 0; i < faceCount; i++) {
    const f = faces[i];
    if (f.speaking && f.turned && f.tall >= settings.minFacePx) {
      speakX += f.x;
      speakN++;
    }
  }
  const avgX = speakN ? speakX / speakN : screenWidth * 0.5;
  const order = avgX < screenWidth * 0.48 ? RIGHT_FIRST : LEFT_FIRST;

  let bestPlace = 'bottom';
  let bestScore = Infinity;

  for (let projection = 0; projection < order.length; projection++) {
    const cand = order[projection];
    if (exclude?.has(cand) || !settings.places.includes(cand) || (cand === 'bottom' && !allowBottom)) continue;
    const rect = captionSlotRect(cand, screen, captionSize, _slotScratch, { safe, playerVisible, options: settings });
    let penalty = projection * 0.5; // gentle tie-break following preference order
    for (let i = 0; i < faceCount; i++) {
      const face = faces[i];
      if (!face.turned || face.tall < settings.minFacePx) continue;
      if (faceOverlapsRect(face, rect, settings.facePadRatio)) {
        penalty += face.speaking ? 1000 : 100;
      }
    }
    if (cardRect && rectsOverlap(rect, cardRect)) penalty += 40;
    // Slight clearance tie-break away from the speaker when two side slots are equally clear.
    if (speakN && penalty < 100 && (cand === 'left' || cand === 'right')) {
      const cx = (rect[0] + rect[2]) * 0.5;
      penalty -= Math.min(0.4, Math.abs(cx - avgX) / screenWidth);
    }
    if (penalty < bestScore) {
      bestScore = penalty;
      bestPlace = cand;
    }
  }
  return bestPlace;
}

/**
 * Stateful per-shot caption placement controller.
 *
 * - At a camera cut (or when a caption first appears, or a fall begins, within `cutSnapWindow` of a cut), snaps immediately (`animate: false`)
 *   to `'bottom'` if clear, or straight to a free place if a speaking turned face sits behind `'bottom'`.
 * - Mid-shot, if a speaking face turned to the lens lies behind the caption continuously for `holdSeconds` (1 s), or a silent
 *   one for `quietHoldSeconds`, moves once to a free place with `animate: !reducedMotion`.
 * - Never moves back and forth within a shot (at most one mid-shot move, never revisiting an earlier place in the shot).
 *
 * @param {Partial<typeof CAPTION_PLACE_DEFAULTS>} [options]
 * @returns {{ update: (frame: object) => { place: string, animate: boolean, changed: boolean, covered: boolean, dwell: number },
 *   cut: () => void, reset: () => void, detectCameraCut: (camera: object, dt: number) => boolean, readonly place: string }}
 */
export function createCaptionPlacer(options = {}) {
  const settings = { ...CAPTION_PLACE_DEFAULTS, ...options };
  const visited = new Set(['bottom']);
  const rectScratch = [0, 0, 0, 0];
  const result = { place: 'bottom', animate: false, changed: false, covered: false, dwell: 0 };
  const prevEye = [0, 0, 0],
    prevView = [0, 0, 0];
  let place = 'bottom',
    dwell = 0,
    movedInShot = false,
    pendingCut = true,
    sinceCut = 0,
    wasShown = false,
    hasCam = false;

  function cut() {
    pendingCut = true;
    sinceCut = 0;
    dwell = 0;
    movedInShot = false;
    visited.clear();
  }

  function reset() {
    place = 'bottom';
    dwell = 0;
    movedInShot = false;
    pendingCut = true;
    sinceCut = 0;
    wasShown = false;
    hasCam = false;
    visited.clear();
    visited.add('bottom');
  }

  /** Detects camera cuts directly from world matrix jumps/turns so small-room cuts are never missed. */
  function detectCameraCut(camera, dt) {
    const elements = camera?.matrixWorld?.elements;
    if (!elements) return false;
    const ex = elements[12],
      ey = elements[13],
      ez = elements[14];
    const length = Math.hypot(elements[8], elements[9], elements[10]) || 1;
    const vx = -elements[8] / length,
      vy = -elements[9] / length,
      vz = -elements[10] / length;
    let isCut = false;
    if (hasCam) {
      const frames = Math.max(1, (dt || 1 / 30) * 30);
      const went = Math.hypot(ex - prevEye[0], ey - prevEye[1], ez - prevEye[2]);
      const along = clamp(vx * prevView[0] + vy * prevView[1] + vz * prevView[2], -1, 1);
      if (went > settings.cutMove * frames || Math.acos(along) > settings.cutTurn * frames) {
        isCut = true;
        cut();
      }
    }
    prevEye[0] = ex;
    prevEye[1] = ey;
    prevEye[2] = ez;
    prevView[0] = vx;
    prevView[1] = vy;
    prevView[2] = vz;
    hasCam = true;
    return isCut;
  }

  // What lies behind the caption that should not: 0 nothing, 1 the face of one who is silent, 2 a speaking face, 3 somebody who falls.
  function hiddenBehind(faces, faceCount, rect) {
    let hidden = 0;
    for (let i = 0; i < faceCount; i++) {
      const f = faces[i];
      if (f.turned && f.tall >= settings.minFacePx && faceOverlapsRect(f, rect, f.speaking ? settings.facePadRatio : 0))
        hidden = Math.max(hidden, f.falling ? FALLING : f.speaking ? SPEAKING : SILENT);
    }
    return hidden;
  }

  function update({
    dt = 0,
    shown = false,
    screen,
    captionRect = null,
    captionSize = null,
    faces = [],
    faceCount = faces.length,
    cardRect = null,
    safe = null,
    playerVisible = false,
    reducedMotion = false,
  }) {
    const step = Math.max(0, dt || 0);
    sinceCut += step;
    result.changed = false;
    result.animate = false;

    if (!shown) {
      dwell = 0;
      wasShown = false;
      result.place = place;
      result.covered = false;
      result.dwell = 0;
      return result;
    }

    const appearedAtCut = !wasShown && sinceCut <= settings.cutSnapWindow;
    wasShown = true;

    // Mid-shot: measure whether a speaking face turned to the lens lies behind the current caption rect.
    const activeRect = captionRect || captionSlotRect(place, screen, captionSize, rectScratch, { safe, playerVisible, options: settings });
    const hidden = hiddenBehind(faces, faceCount, activeRect),
      covered = hidden > 0;

    // Snap immediately at a cut (or when a caption first fades in right after a cut, or somebody begins to fall right after
    // it): never slides on cuts.
    const atCut = pendingCut || appearedAtCut;
    if (atCut || (hidden === FALLING && !movedInShot && sinceCut <= settings.cutSnapWindow)) {
      pendingCut = false;
      dwell = 0;
      const next = chooseCaptionPlace({
        screen,
        captionSize,
        faces,
        faceCount,
        cardRect,
        safe,
        playerVisible,
        exclude: null,
        allowBottom: true,
        options: settings,
      });
      const changed = next !== place;
      place = next;
      visited.clear();
      visited.add(place);
      movedInShot = !atCut;
      result.place = place;
      result.animate = false;
      result.changed = changed;
      result.covered = false;
      result.dwell = 0;
      return result;
    }

    if (covered) dwell += step;
    else dwell = 0;

    if (
      covered &&
      !movedInShot &&
      dwell >=
        (hidden === FALLING ? settings.fallHoldSeconds : hidden === SPEAKING ? settings.holdSeconds : settings.quietHoldSeconds) - 1e-6
    ) {
      const next = chooseCaptionPlace({
        screen,
        captionSize,
        faces,
        faceCount,
        cardRect,
        safe,
        playerVisible,
        exclude: visited,
        allowBottom: false,
        options: settings,
      });
      // it goes only where it hides less: for somebody silent, where nobody at all is in its way
      const there = captionSlotRect(next, screen, captionSize, rectScratch, { safe, playerVisible, options: settings });
      if (next !== place && hiddenBehind(faces, faceCount, there) < hidden) {
        place = next;
        visited.add(place);
        movedInShot = true;
        dwell = 0;
        result.place = place;
        result.animate = !reducedMotion;
        result.changed = true;
        result.covered = false;
        result.dwell = 0;
        return result;
      }
    }

    result.place = place;
    result.covered = covered;
    result.dwell = dwell;
    return result;
  }

  return {
    update,
    cut,
    reset,
    detectCameraCut,
    get place() {
      return place;
    },
  };
}
