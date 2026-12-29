/**
 * Generic first-person world input bindings: touch virtual joystick + look drag + tap picking,
 * mouse drag + Pointer Lock with release cooldown + double-click escape, keyboard movement key
 * tracking with double-Space flight toggle, and press-and-hold vertical flight buttons.
 *
 * ```js
 * const keys = new Set(), // what is pressed, read by whoever moves the visitor
 *   controls = createWorldControls({
 *     canvas,
 *     keys,
 *     pad: { x: 0, y: 0, up: 0, joyId: -1, lookId: -1 },
 *     isPlaying: () => true,
 *     look: (across, up) => console.log('turned by', across, up),
 *     onTap: (x, y) => console.log('pressed at', x, y),
 *   });
 * controls.dispose();
 * ```
 *
 * Worker-safe: all DOM targets and browser hosts enter via parameters.
 * @level world
 * @need walking and looking by keys, mouse or thumb
 * @module
 */

import { listensUntil } from '../pages/events.js';
import { isInField } from '../pages/key-table.js';
import { PAGE_BUTTONS_CSS, PAGE_ICONS, iconHtml } from '../pages/page-buttons.js';
import { addPageStyle, pageElement, themed, themedShare } from '../pages/page-theme.js';

/** The style of what a touched screen has for them: the stick under the thumb, the ring that says where, and the two buttons to rise and sink. */
export const TOUCH_CONTROLS_CSS = /* @__PURE__ */ (() => `
.vc-stick {
  position: absolute;
  z-index: 3;
  width: 112px;
  height: 112px;
  margin: -56px 0 0 -56px;
  border: 1px solid ${themedShare('text', 28)};
  border-radius: 50%;
  background: rgba(9, 17, 21, 0.3);
  pointer-events: none;
}
.vc-stick i {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 46px;
  height: 46px;
  margin: -23px 0 0 -23px;
  border: 1px solid ${themed('accent')};
  border-radius: 50%;
  background: ${themedShare('accent', 40)};
}
.vc-hint {
  display: none;
  position: absolute;
  left: calc(var(--sl, 0px) + 74px); /* clear of the column of buttons */
  bottom: calc(var(--sb, 0px) + 34px);
  width: 96px;
  height: 96px;
  border: 1px dashed ${themedShare('text', 25)};
  border-radius: 50%;
  pointer-events: none;
}
body.touch .vc-hint {
  display: block;
}
.vc-lift {
  position: absolute;
  z-index: 3;
  right: calc(var(--sr, 0px) + 14px);
  bottom: calc(var(--sb, 0px) + 90px);
  display: flex;
  flex-direction: column;
  gap: 8px;
  touch-action: none;
}
.vc-stick[hidden],
.vc-lift[hidden] {
  display: none;
}
/* room beneath a small map at the page's corner on a low page */
@container page (max-height: 480px) {
  .vc-lift {
    bottom: calc(var(--sb, 0px) + 14px);
  }
}
`)();

/**
 * Makes what a thumb holds on a touched screen: the stick, and the two buttons that rise and sink. A desk, with its keys, does without.
 *
 * @param {Document} doc
 * @param {HTMLElement} root What they are put into.
 * @returns {{ stick: HTMLElement, knob: HTMLElement, hint: HTMLElement, lift: HTMLElement, rise: HTMLElement, sink: HTMLElement }} The stick and its
 *   knob, `hint`, the ring where the thumb finds it, and `lift`, which holds the two buttons; the stick and the lift are hidden until shown.
 */
export function createTouchParts(doc, root) {
  addPageStyle(doc, 'vc-style', TOUCH_CONTROLS_CSS);
  addPageStyle(doc, 'pb-style', PAGE_BUTTONS_CSS);
  const button = (icon, label) => {
    const element = pageElement(doc, 'button', { className: 'pb-button', type: 'button', 'aria-label': label });
    element.innerHTML = iconHtml(icon);
    return element;
  };
  const knob = pageElement(doc, 'i'),
    stick = pageElement(doc, 'div', { className: 'vc-stick', hidden: true }, knob),
    hint = pageElement(doc, 'div', { className: 'vc-hint' }),
    [rise, sink] = [button(PAGE_ICONS.up, 'Rise'), button(PAGE_ICONS.down, 'Sink')],
    lift = pageElement(doc, 'div', { className: 'vc-lift', hidden: true }, rise, sink);
  root.append(hint, stick, lift);
  return { stick, knob, hint, lift, rise, sink };
}

const DEFAULT_TAP = Object.freeze({ ms: 300, px: 10 });
const DEFAULT_DOUBLE = Object.freeze({ ms: 350, px: 8 });
const DEFAULT_LOCK_COOLDOWN_MS = 1600;
const DEFAULT_DOUBLE_SPACE_MS = 320;
const DEFAULT_JOY_RADIUS = 50;

/**
 * Binds touch, mouse, pointer-lock, and keyboard movement controls for exploring a 3D world.
 * World-specific hotkeys remain in the caller's `onKeyDown` callback.
 *
 * @param {object} options
 * @param {HTMLElement} options.canvas Primary world canvas receiving pointer events.
 * @param {Set<string>} options.keys Mutable set of currently pressed `KeyboardEvent.code` values.
 * @param {object} options.pad Mutable pointer/joystick pad state (`joyId`, `lookId`, `x0`, `y0`, `x`, `y`, `up`, `lx`, `ly`, `downX`, `downY`, `downT`, `joyT`, `mouseDown`, `lockFail`).
 * @param {() => boolean} options.isPlaying Returns true when world movement/look input is active.
 * @param {(dx: number, dy: number, sensitivity: number) => void} options.look Applies look delta to the camera/player.
 * @param {(x: number, y: number) => void} [options.onTap] Called on tap or unlocked/locked click on the world.
 * @param {() => void} [options.onDoubleClick] Called on a left-button mouse double-click on the world.
 * @param {(event: WheelEvent) => void} [options.onWheel] Hears the wheel over the world, as to bring what the visitor flies as nearer; it may keep the page from scrolling (`preventDefault`).
 * @param {(event: KeyboardEvent) => boolean | void} [options.onKeyDown] The world's own keys (`press` of `runtime/pages/key-table.js`): with `true` the key was one of them and moves nobody. It hears none that is pressed in a field.
 * @param {() => boolean} [options.canDoubleSpace] Returns true when double-pressing Space should call `onDoubleSpace`.
 * @param {() => void} [options.onDoubleSpace] Called on rapid double-press of Space (e.g. take off / land).
 * @param {(event: PointerEvent) => boolean} [options.isDoubleClickTarget] Tests whether a pointerdown target participates in double-click escape (defaults to `e.target === canvas`).
 * @param {(locked: boolean) => void} [options.onPointerLockChange] Called when canvas pointer lock toggles.
 * @param {(event: PointerEvent) => { x: number, y: number }} [options.pointerPoint] Event coordinates in the stage frame.
 * @param {() => { width: number, height: number }} [options.viewportSize] Live stage dimensions in CSS pixels.
 * @param {{ container?: HTMLElement | null, knob?: HTMLElement | null, hint?: HTMLElement | null, maxRadius?: number }} [options.joystick]
 * @param {{ up?: HTMLElement | null, down?: HTMLElement | null }} [options.flyButtons]
 * @param {{ ms: number, px: number }} [options.tap]
 * @param {{ ms: number, px: number }} [options.doubleClick]
 * @param {number} [options.lockCooldownMs=1600]
 * @param {number} [options.doubleSpaceMs=320]
 * @param {object} [options.host=globalThis]
 * @returns {{ dispose: () => void, resetDoubleSpace: () => void }}
 */
export function createWorldControls({
  canvas,
  keys,
  pad,
  isPlaying,
  look,
  onTap = () => {},
  onDoubleClick = () => {},
  onWheel,
  onKeyDown,
  canDoubleSpace = () => false,
  onDoubleSpace,
  isDoubleClickTarget = e => e.target === canvas,
  onPointerLockChange = () => {},
  pointerPoint = e => ({ x: e.clientX, y: e.clientY }),
  viewportSize = () => ({ width: canvas.clientWidth || 1, height: canvas.clientHeight || 1 }),
  joystick = {},
  flyButtons = {},
  tap = DEFAULT_TAP,
  doubleClick = DEFAULT_DOUBLE,
  lockCooldownMs = DEFAULT_LOCK_COOLDOWN_MS,
  doubleSpaceMs = DEFAULT_DOUBLE_SPACE_MS,
  host = globalThis,
}) {
  const win = host.window ?? host;
  const doc = host.document;
  const perf = host.performance ?? globalThis.performance;
  const joyMax = joystick.maxRadius ?? DEFAULT_JOY_RADIUS;
  const cleanups = [];

  let spaceAt = -Infinity;
  let lockFreed = -1e9;
  const lastClick = { t: -1e9, x: 0, y: 0 };

  const on = listensUntil(cleanups);

  const isTap = (pt, t, x, y) => perf.now() - t < tap.ms && Math.hypot(pt.x - x, pt.y - y) < tap.px;

  function lockRefused() {
    if (perf.now() - lockFreed > lockCooldownMs) pad.lockFail = true;
  }

  function noteClick(event) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (!isDoubleClickTarget(event)) return;
    const point = pointerPoint(event);
    const locked = doc?.pointerLockElement === canvas;
    const near = locked || Math.hypot(point.x - lastClick.x, point.y - lastClick.y) < doubleClick.px;
    if (perf.now() - lastClick.t < doubleClick.ms && near) {
      lastClick.t = -1e9;
      onDoubleClick();
      event.stopPropagation();
      return;
    }
    lastClick.t = perf.now();
    lastClick.x = point.x;
    lastClick.y = point.y;
  }

  on(win, 'keydown', event => {
    if (isInField(event)) {
      if (event.key === 'Enter' && event.target.type === 'search') event.target.blur(); // the search is asked: the keys are the world's again
      return;
    }
    if (onKeyDown?.(event) === true) return;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return; // held down: it is in `keys`, and no second press
    keys.add(event.code);
    if (event.code === 'Space' && onDoubleSpace && canDoubleSpace()) {
      if (event.timeStamp - spaceAt < doubleSpaceMs) {
        spaceAt = -Infinity;
        onDoubleSpace(event);
      } else {
        spaceAt = event.timeStamp;
      }
    }
  });
  on(win, 'keyup', e => keys.delete(e.code));
  on(win, 'pointerdown', noteClick, true);
  on(win, 'blur', () => keys.clear());
  on(canvas, 'contextmenu', e => e.preventDefault());
  if (onWheel) on(canvas, 'wheel', event => isPlaying() && onWheel(event), { passive: false });

  on(canvas, 'pointerdown', event => {
    if (!isPlaying()) return;
    const point = pointerPoint(event);
    const viewport = viewportSize();
    if (event.pointerType === 'touch') {
      if (pad.joyId < 0 && point.x < viewport.width * 0.42 && point.y > viewport.height * 0.32) {
        pad.joyId = event.pointerId;
        pad.x0 = point.x;
        pad.y0 = point.y;
        pad.x = pad.y = 0;
        pad.joyT = perf.now();
        if (joystick.container) {
          joystick.container.hidden = false;
          joystick.container.style.left = point.x + 'px';
          joystick.container.style.top = point.y + 'px';
        }
        if (joystick.knob) joystick.knob.style.transform = '';
        if (joystick.hint) joystick.hint.style.display = 'none';
      } else if (pad.lookId < 0) {
        pad.lookId = event.pointerId;
        pad.lx = point.x;
        pad.ly = point.y;
        pad.downX = point.x;
        pad.downY = point.y;
        pad.downT = perf.now();
      }
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {}
    } else {
      pad.mouseDown = true;
      pad.lx = point.x;
      pad.ly = point.y;
      pad.downX = point.x;
      pad.downY = point.y;
      pad.downT = perf.now();
      if (doc?.pointerLockElement === canvas) {
        onTap(viewport.width / 2, viewport.height / 2);
      } else if (!pad.lockFail && canvas.requestPointerLock) {
        try {
          const p = canvas.requestPointerLock();
          if (p && p.catch) p.catch(lockRefused);
        } catch {
          lockRefused();
        }
      }
    }
  });

  on(canvas, 'pointermove', event => {
    const point = pointerPoint(event);
    if (event.pointerType === 'touch') {
      if (event.pointerId === pad.joyId) {
        let dx = point.x - pad.x0;
        let dy = point.y - pad.y0;
        const len = Math.hypot(dx, dy);
        if (len > joyMax) {
          dx *= joyMax / len;
          dy *= joyMax / len;
        }
        pad.x = dx / joyMax;
        pad.y = dy / joyMax;
        if (joystick.knob) joystick.knob.style.transform = `translate(${dx}px,${dy}px)`;
      } else if (event.pointerId === pad.lookId) {
        if (isPlaying()) look(point.x - pad.lx, point.y - pad.ly, 0.0052);
        pad.lx = point.x;
        pad.ly = point.y;
      }
    } else if (isPlaying()) {
      if (doc?.pointerLockElement === canvas) {
        look(event.movementX, event.movementY, 0.0023);
      } else if (pad.mouseDown) {
        look(point.x - pad.lx, point.y - pad.ly, 0.0042);
        pad.lx = point.x;
        pad.ly = point.y;
      }
    }
  });

  const end = event => {
    const point = pointerPoint(event);
    if (event.pointerType === 'touch') {
      if (event.pointerId === pad.joyId) {
        pad.joyId = -1;
        pad.x = pad.y = 0;
        if (joystick.container) joystick.container.hidden = true;
        if (isTap(point, pad.joyT, pad.x0, pad.y0)) onTap(point.x, point.y);
      } else if (event.pointerId === pad.lookId) {
        pad.lookId = -1;
        if (isTap(point, pad.downT, pad.downX, pad.downY)) onTap(point.x, point.y);
      }
    } else {
      if (
        pad.mouseDown &&
        doc?.pointerLockElement !== canvas &&
        perf.now() - pad.downT < tap.ms &&
        Math.hypot(point.x - pad.downX, point.y - pad.downY) < 6 &&
        pad.lockFail
      ) {
        onTap(point.x, point.y);
      }
      pad.mouseDown = false;
    }
  };
  on(canvas, 'pointerup', end);
  on(canvas, 'pointercancel', end);

  on(doc, 'pointerlockchange', () => {
    const locked = doc.pointerLockElement === canvas;
    onPointerLockChange(locked);
    if (!doc.pointerLockElement) lockFreed = perf.now();
  });
  on(doc, 'pointerlockerror', lockRefused);

  const bindHold = (element, value) => {
    if (!element) return;
    on(element, 'pointerdown', e => {
      pad.up = value;
      e.preventDefault();
    });
    const release = () => {
      pad.up = 0;
    };
    on(element, 'pointerup', release);
    on(element, 'pointerleave', release);
    on(element, 'pointercancel', release);
  };
  bindHold(flyButtons.up, 1);
  bindHold(flyButtons.down, -1);

  return {
    resetDoubleSpace() {
      spaceAt = -Infinity;
    },
    dispose() {
      for (const off of cleanups) off();
      cleanups.length = 0;
    },
  };
}
