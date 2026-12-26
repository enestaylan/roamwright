/**
 * Responsive viewport framing for mobile and tablet worlds: landscape rotation fallback when a
 * mobile browser cannot lock orientation, safe-area inset deduplication, visual-viewport virtual
 * keyboard adjustment, pinch/double-tap zoom suppression, scroll preservation across turns, and
 * fullscreen toggling. Worker-safe: all browser objects enter via parameters.
 *
 * ```js
 * const view = { rot: false, width: 0, height: 0 }, // kept by the frame, read by whoever draws
 *   stage = createStageFrame({ view, isTouch: true, onResize: () => console.log(view.width, view.height) });
 * stage.fit(); // by itself too, whenever the window changes
 * stage.dispose(); // when the world is taken off the page
 * ```
 *
 * @level page
 * @need a page that fits a phone held either way, and goes full screen
 * @module
 */

import { listensUntil } from './events.js';

const TURN_SETTLE = [0, 150, 500];
const INSET_SLACK = 8;
const SIDE_CHECK_MS = 1000;
const LAYOUT_SLACK = 1;
const TYPING_ROOM = 240;
const TURN_HOLD_MS = 900;
const PHONE_SHAPE = 1.35; // no phone's window is nearer to a square, unless half of it has not turned yet

/**
 * Creates a stage viewport controller that keeps the game frame sized to the visible window on
 * desktop, tablet, and phone browsers.
 *
 * @param {object} options
 * @param {{ rot: boolean, width: number, height: number }} options.view Shared mutable view metrics (`rot`, `width`, `height`).
 * @param {boolean} [options.isPhone=false]
 * @param {boolean} [options.isTouch=false]
 * @param {() => void} [options.onResize] Called after every layout fit (for example to resize the renderer).
 * @param {(turned: boolean) => void} [options.onTurnChange] Called when landscape rotation state changes.
 * @param {(full: boolean) => void} [options.onFullScreenChange] Called when fullscreen state changes.
 * @param {(onChange: () => void) => (() => void)} [options.watchDensity] Optional pixel-density watcher (e.g. `watchPixelDensity`).
 * @param {object} [options.host=globalThis] Host exposing `window`, `document`, `screen`, `performance`, `getComputedStyle`, `setTimeout`, `clearTimeout`, `setInterval`, `clearInterval`.
 * @returns {{ fit: () => void, refit: () => void, fullScreenElement: () => Element | null,
 *   requestFullScreen: () => Promise<boolean>, toggleFullScreen: (onUnavailable?: () => void) => void, dispose: () => void }}
 */
export function createStageFrame({
  view,
  isPhone = false,
  isTouch = false,
  onResize = () => {},
  onTurnChange = () => {},
  onFullScreenChange = () => {},
  watchDensity,
  host = globalThis,
}) {
  const win = host.window ?? host;
  const doc = host.document;
  const body = doc?.body;
  const root = doc?.documentElement;
  const perf = host.performance ?? globalThis.performance;
  const cleanups = [];

  let insetProbe = null;
  const scrolled = new Map();
  let turnUntil = 0;
  let editFrame = null;
  let endEditing = 0;

  if (body) body.classList.toggle('phone', isPhone);

  const on = listensUntil(cleanups);

  function layoutStale() {
    if (!root) return false;
    return Math.abs(root.clientWidth - view.width) > LAYOUT_SLACK || Math.abs(root.clientHeight - view.height) > LAYOUT_SLACK;
  }

  function frameToWindow(editing) {
    if (!body) return;
    const framed = isTouch && !view.rot && (!isPhone || editing || layoutStale());
    body.classList.toggle('framed', framed);
    body.style.width = view.rot ? view.height + 'px' : framed ? view.width + 'px' : '';
    body.style.height = view.rot ? view.width + 'px' : framed ? view.height + 'px' : '';
  }

  function fitSafeArea() {
    if (!isPhone || !doc || !body) return;
    if (!insetProbe) {
      insetProbe = doc.createElement('div');
      insetProbe.style.cssText =
        'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      body.append(insetProbe);
    }
    const wide = view.width;
    const high = view.height;
    const reported = win.getComputedStyle ? win.getComputedStyle(insetProbe) : host.getComputedStyle(insetProbe);
    const ends = wide > high ? [reported.paddingLeft, reported.paddingRight] : [reported.paddingTop, reported.paddingBottom];
    const inset = Math.max(parseFloat(ends[0]) || 0, parseFloat(ends[1]) || 0);
    const scr = win.screen ?? host.screen;
    const short = Math.max(scr.width, scr.height) - Math.max(wide, high);
    body.classList.toggle('side-clear', inset > 0 && short >= 2 * inset - INSET_SLACK);
  }

  const typingField = () => doc?.activeElement?.matches?.('input[type="search"], input[type="text"], textarea');

  function fitKeyboard(hasEditFrame) {
    if (!body) return;
    const viewport = win.visualViewport;
    const top = hasEditFrame && viewport ? Math.max(0, viewport.offsetTop) : 0;
    const bottom = hasEditFrame && viewport ? Math.max(0, view.height - viewport.height - top) : 0;
    body.style.setProperty('--kb-top', Math.round(top) + 'px');
    body.style.setProperty('--kb', Math.round(bottom) + 'px');
    body.classList.toggle('typing', top + bottom > 0 && viewport.height < TYPING_ROOM);
  }

  function noteScroll(e) {
    if (perf.now() > turnUntil && e.target?.nodeType === 1) scrolled.set(e.target, e.target.scrollTop);
  }

  function keepScroll() {
    turnUntil = perf.now() + TURN_HOLD_MS;
    for (const [scroller, top] of scrolled) {
      if (!scroller.isConnected) scrolled.delete(scroller);
      else if (scroller.scrollTop !== top) scroller.scrollTop = top;
    }
  }

  const fullScreenElement = () => doc?.fullscreenElement || doc?.webkitFullscreenElement || null;

  function requestFullScreen() {
    if (!doc || !root) return Promise.resolve(false);
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!request || !(doc.fullscreenEnabled || doc.webkitFullscreenEnabled)) return Promise.resolve(false);
    try {
      return Promise.resolve(request.call(root)).then(
        () => {
          if (isPhone) (win.screen ?? host.screen)?.orientation?.lock?.('landscape')?.catch?.(() => {});
          return true;
        },
        () => false,
      );
    } catch {
      return Promise.resolve(false);
    }
  }

  function toggleFullScreen(onUnavailable) {
    if (fullScreenElement()) (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
    else {
      requestFullScreen().then(given => {
        if (!given) onUnavailable?.();
      });
    }
  }

  if (isTouch && doc) {
    const prevent = e => e.preventDefault();
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) on(doc, type, prevent, { passive: false });
    on(
      doc,
      'touchmove',
      e => {
        if (e.touches.length > 1) e.preventDefault();
      },
      { passive: false },
    );
  }

  const visual = win.visualViewport;
  const tabletViewport = isTouch && !isPhone ? visual : null;
  const shapeOf = (wide, high) => Math.max(wide, high) / Math.max(1, Math.min(wide, high));
  // As a phone is turned, its window can go on telling the old width beside the new height; the page's own layout is right by then.
  const isHalfTurned = () =>
    isPhone &&
    !!root?.clientWidth &&
    shapeOf(win.innerWidth, win.innerHeight) < PHONE_SHAPE &&
    shapeOf(root.clientWidth, root.clientHeight) >= PHONE_SHAPE;
  const frameWidth = () => Math.round(tabletViewport?.width || (isHalfTurned() ? root.clientWidth : win.innerWidth));
  const frameHeight = () => Math.round(tabletViewport?.height || (isHalfTurned() ? root.clientHeight : win.innerHeight));

  function fit() {
    const wide = editFrame?.wide ?? frameWidth();
    const high = editFrame?.high ?? frameHeight();
    const turn = isPhone && (editFrame?.turn ?? high > wide);
    const turned = turn !== view.rot;
    if (!editFrame) win.scrollTo?.(0, 0);
    view.width = wide;
    view.height = high;
    if (turned) {
      view.rot = turn;
      body?.classList.toggle('turned', turn);
      onTurnChange(turn);
    }
    frameToWindow(!!editFrame);
    fitSafeArea();
    if (isPhone) fitKeyboard(!!editFrame);
    onResize();
    if (turned) {
      keepScroll();
      for (const wait of TURN_SETTLE) host.setTimeout(keepScroll, wait);
    }
  }

  function refit() {
    if (editFrame) {
      fitKeyboard(true);
      return;
    }
    if (
      frameWidth() !== view.width ||
      frameHeight() !== view.height ||
      (isPhone && !view.rot && layoutStale() !== !!body?.classList.contains('framed'))
    ) {
      fit();
    } else {
      fitSafeArea();
    }
  }

  fit();
  if (isTouch) {
    const interval = host.setInterval(refit, SIDE_CHECK_MS);
    cleanups.push(() => host.clearInterval(interval));
  }
  if (isPhone) {
    on(visual, 'scroll', refit);
    on(doc, 'focusin', () => {
      if (!typingField()) return;
      host.clearTimeout(endEditing);
      editFrame ??= { wide: view.width, high: view.height, turn: view.rot };
      frameToWindow(true);
      fitKeyboard(true);
    });
    on(doc, 'focusout', () => {
      if (!editFrame) return;
      endEditing = host.setTimeout(() => {
        if (typingField()) return;
        editFrame = null;
        fit();
      }, 350);
    });
    on(doc, 'scroll', noteScroll, true);
  }
  on(visual, 'resize', refit);
  on(win, 'resize', refit);
  if (watchDensity) {
    const stop = watchDensity(onResize);
    if (typeof stop === 'function') cleanups.push(stop);
  }
  on(win, 'orientationchange', () => {
    turnUntil = perf.now() + TURN_HOLD_MS;
    if (editFrame) {
      host.clearTimeout(endEditing);
      editFrame = null;
      if (typingField()) doc.activeElement.blur();
    }
    for (const wait of TURN_SETTLE) host.setTimeout(fit, wait);
  });
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
    on(doc, ev, () => {
      onFullScreenChange(!!fullScreenElement());
      refit();
    });
  }

  return {
    fit,
    refit,
    fullScreenElement,
    requestFullScreen,
    toggleFullScreen,
    dispose() {
      host.clearTimeout(endEditing);
      for (const off of cleanups) off();
      cleanups.length = 0;
      insetProbe?.remove?.();
      insetProbe = null;
    },
  };
}
