/**
 * Places a scene's caption clear of the faces turned to the lens, those who speak first, then the silent and the dead: stays at
 * bottom-centre when free, snaps to a free corner at a cut, or glides once after `holdSeconds` (default 1 s) mid-shot
 * without bouncing back and forth within a shot. Works at desktop and phone sizes and honours reduced motion.
 *
 * Worker-safe and DOM-free: reads plain camera/bone matrices and pixel rectangles, writing into reusable scratch buffers
 * with zero per-frame allocations.
 *
 * ```js
 * const placer = createCaptionPlacer();
 * const { place } = placer.update({ screen: { width: 1280, height: 720 }, captionSize: { width: 500, height: 90 }, faces: [{ x: 640, y: 640, tall: 120 }], time: 0 });
 * ```
 *
 * @level world
 * @need a film's caption that never lies over a face
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { CAPTION_PLACE_DEFAULTS, captionSlotRect, faceOverlapsRect, chooseCaptionPlace } from './caption-slots.js';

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
