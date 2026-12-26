/**
 * A scene player's bar: play and pause, ten seconds back and forward, a scrubber showing the scene's length and where it
 * stands (a click or a drag to any moment), and the time. Mouse, touch and pen through pointer events; keys through
 * `handleKey`, which the host calls from its own key handler (Space, the left and right arrows, Home).
 *
 * The bar asks the host for the clock and tells it what was chosen; it never seeks itself (see `scene-seek.js`). A drag
 * previews the moment under the finger and asks for one seek when it is let go, since a seek may take a moment.
 * While playing and left alone for `idleSeconds` the bar gets the class `idle` (its style fades it out); the pointer moved or
 * pressed anywhere on the page, and any key the host hands over, bring it back. Given `ready`, the bar is hidden until the scene stands
 * ready and again when it ends, and hears no key meanwhile.
 *
 * DOM elements enter through `root` and `createElement`; nothing is read from the layout each frame, and `update` writes to
 * the page only when the shown second or the scrubber's place changes. Class names are prefixed `spb-`; `scene-player-style.js`
 * dresses them in the page's look.
 *
 * ```js
 * let second = 0,
 *   isPaused = false;
 * const bar = createScenePlayerBar({
 *   root: panel,
 *   duration: () => 90,
 *   time: () => second,
 *   paused: () => isPaused,
 *   onToggle: () => (isPaused = !isPaused),
 *   onSeek: to => (second = to),
 * });
 * bar.update(1 / 60); // each frame
 * ```
 *
 * @level page
 * @need play, pause and a scrubber under a film
 * @module
 */
import { formatSceneTime } from './scene-seek.js';

const PLACE_STEP = 0.001; // the least share of the length the scrubber moves by before it is redrawn

/**
 * Builds a scene player's bar into `root` (emptied first).
 *
 * @param {object} options
 * @param {HTMLElement} options.root The bar's container, `spb-bar` for its style; it gets the classes `paused`, `seeking`, `idle` and `dragging`.
 * @param {() => number} options.duration The scene's length in seconds.
 * @param {() => number} options.time The scene's current second.
 * @param {() => boolean} options.paused Whether the scene is paused.
 * @param {() => void} options.onToggle Pause, or play on.
 * @param {(seconds: number) => void} options.onSeek Go to this second.
 * @param {(() => boolean)|null} [options.ready=null] Whether a scene stands ready: the bar shows itself by it. Without it the host does.
 * @param {() => boolean} [options.seeking] Whether a seek is under way (the scrubber then shows its target).
 * @param {() => number | null} [options.target] The second a running seek is going to.
 * @param {() => boolean} [options.turned] True when the host rotates the page 90 degrees clockwise.
 * @param {number} [options.nudge=10] Seconds the back and forward buttons and the arrow keys move by.
 * @param {number} [options.idleSeconds=3] Seconds of no activity, while playing, before the bar is `idle`.
 * @param {{ play?: string, pause?: string, back?: string, forward?: string, scrub?: string }} [options.labels] Accessible
 *   names (English by default; `back` and `forward` may hold `{n}` for the seconds).
 * @param {(tag: string) => HTMLElement} [options.createElement] Element factory (defaults to `document.createElement`).
 * @param {object} [options.host=globalThis] The browser's window, whose pointer wakes the bar.
 * @returns {{ update: (dt: number) => void, handleKey: (event: KeyboardEvent) => boolean, wake: () => void,
 *   reset: () => void, dispose: () => void, readonly dragging: boolean }}
 */
export function createScenePlayerBar({
  root,
  duration,
  time,
  paused,
  onToggle,
  onSeek,
  ready = null,
  seeking = () => false,
  target = () => null,
  turned = () => false,
  nudge = 10,
  idleSeconds = 3,
  labels = {},
  createElement = tag => document.createElement(tag),
  host = globalThis,
}) {
  const name = {
    play: 'Play',
    pause: 'Pause',
    back: 'Back {n} seconds',
    forward: 'Forward {n} seconds',
    scrub: 'Scene time',
    ...labels,
  };
  const make = (tag, cls, text) => {
    const element = createElement(tag);
    element.className = cls;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const button = (cls, label, text) => {
    const button = make('button', 'spb-btn ' + cls, text);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.title = label;
    return button;
  };
  const play = button('spb-play', name.pause),
    back = button('spb-back', name.back.replace('{n}', nudge), '−' + nudge),
    forward = button('spb-fwd', name.forward.replace('{n}', nudge), '+' + nudge),
    nowText = make('span', 'spb-now', '0:00'),
    track = make('div', 'spb-track'),
    fill = make('div', 'spb-fill'),
    knob = make('div', 'spb-knob'),
    lenText = make('span', 'spb-len', '0:00');
  track.setAttribute('role', 'slider');
  track.setAttribute('aria-label', name.scrub);
  track.setAttribute('aria-valuemin', '0');
  track.tabIndex = -1; // the host's keys move it; it is not a stop of its own for the tab key
  track.append(fill, knob);
  root.textContent = '';
  root.append(play, back, forward, nowText, track, lenText);

  let shownSecond = -1,
    shownLength = -1,
    shownPlace = -1,
    shownPaused = null,
    shownSeeking = null,
    idle = 0,
    isIdle = false,
    isShown = !ready,
    drag = null; // { id, share } while a pointer holds the scrubber

  const length = () => Math.max(0, duration() || 0);
  const nudgeBy = seconds => onSeek(Math.min(Math.max(0, (target() ?? time()) + seconds), length()));
  const shareAt = event => {
    const r = track.getBoundingClientRect();
    const share = turned() ? (event.clientY - r.top) / (r.height || 1) : (event.clientX - r.left) / (r.width || 1);
    return Math.min(Math.max(share, 0), 1);
  };
  const setClass = (cls, on) => root.classList.toggle(cls, on);

  function wake() {
    idle = 0;
    if (isIdle) setClass('idle', (isIdle = false));
  }

  function draw(share, seconds) {
    if (Math.abs(share - shownPlace) >= PLACE_STEP || (share !== shownPlace && (share === 0 || share === 1))) {
      shownPlace = share;
      fill.style.transform = 'scaleX(' + share.toFixed(4) + ')';
      knob.style.left = (share * 100).toFixed(2) + '%';
    }
    const second = Math.floor(seconds);
    if (second !== shownSecond) {
      shownSecond = second;
      nowText.textContent = formatSceneTime(second);
      track.setAttribute('aria-valuenow', String(second));
      track.setAttribute('aria-valuetext', formatSceneTime(second));
    }
  }

  // Forgets what was drawn (a new scene), so the next `update` writes everything afresh.
  function reset() {
    shownSecond = shownLength = shownPlace = -1;
    shownPaused = shownSeeking = null;
    drag = null;
    setClass('dragging', false);
    wake();
  }

  function update(dt = 0) {
    if (ready && ready() !== isShown) {
      isShown = !isShown;
      root.hidden = !isShown;
      if (isShown) reset();
    }
    if (!isShown) return;
    const len = length(),
      held = !!paused(),
      busy = !!seeking();
    if (Math.floor(len) !== shownLength) {
      shownLength = Math.floor(len);
      lenText.textContent = formatSceneTime(len);
      track.setAttribute('aria-valuemax', String(shownLength));
    }
    if (held !== shownPaused) {
      shownPaused = held;
      setClass('paused', held);
      const label = held ? name.play : name.pause;
      play.setAttribute('aria-label', label);
      play.title = label;
    }
    if (busy !== shownSeeking) setClass('seeking', (shownSeeking = busy));
    const seconds = drag ? drag.share * len : busy ? (target() ?? time()) : time();
    draw(len > 0 ? Math.min(Math.max(seconds / len, 0), 1) : 0, Math.min(Math.max(seconds, 0), len));
    if (held || drag || busy) wake();
    else if (!isIdle && (idle += dt) >= idleSeconds) setClass('idle', (isIdle = true));
  }

  function handleKey(event) {
    if (!isShown) return false;
    const code = event.code;
    if (code === 'Space' || code === 'KeyK') onToggle();
    else if (code === 'ArrowLeft') nudgeBy(-nudge);
    else if (code === 'ArrowRight') nudgeBy(nudge);
    else if (code === 'Home') onSeek(0);
    else return false;
    event.preventDefault?.();
    wake();
    return true;
  }

  const listeners = [];
  const listen = (el, type, fn, options) => {
    el.addEventListener(type, fn, options);
    listeners.push([el, type, fn]);
  };
  root.hidden = !isShown;
  const stir = () => isShown && wake();
  if (host.addEventListener) for (const type of ['pointermove', 'pointerdown']) listen(host, type, stir, { passive: true });
  // a button that was clicked keeps no focus, so that the Space after it pauses the scene once and does not click the button again as well
  listen(root, 'click', event => event.detail && event.target.blur?.());
  listen(play, 'click', () => {
    onToggle();
    wake();
  });
  listen(back, 'click', () => {
    nudgeBy(-nudge);
    wake();
  });
  listen(forward, 'click', () => {
    nudgeBy(nudge);
    wake();
  });
  listen(track, 'pointerdown', event => {
    if (event.button > 0) return;
    event.preventDefault?.();
    drag = { id: event.pointerId, share: shareAt(event) };
    track.setPointerCapture?.(event.pointerId);
    setClass('dragging', true);
    wake();
  });
  listen(track, 'pointermove', e => {
    if (drag && e.pointerId === drag.id) drag.share = shareAt(e);
  });
  const release = commit => event => {
    if (!drag || event.pointerId !== drag.id) return;
    const share = commit ? shareAt(event) : null;
    drag = null;
    track.releasePointerCapture?.(event.pointerId);
    setClass('dragging', false);
    if (share !== null) onSeek(share * length());
  };
  listen(track, 'pointerup', release(true));
  listen(track, 'pointercancel', release(false));
  listen(track, 'lostpointercapture', release(false));

  return {
    update,
    handleKey,
    wake,
    reset,
    dispose() {
      for (const [el, type, fn] of listeners) el.removeEventListener(type, fn);
      listeners.length = 0;
      root.textContent = '';
    },
    get dragging() {
      return drag !== null;
    },
  };
}
